// The ▶ step onto the LAST move animates like every other step (Or 2026-12-20: "the last move doesn't animate, the piece just appears").
// The cause: ▶ onto the live position went through Board.unview(), which set the live position with animate=false. Here the board is sampled
// every frame around a real tap: the pieces must pass through at least one position between "before" and "after", not jump.
// Line learning (phone): play 4 moves, ◀ (a look back), ▶ back onto the live move. Review (phone): ▶ one step in the middle, ▶ onto the last
// position, ◀ off it. Needs CT_BACKUP. Motion on (?dev&motion): the glide runs under webdriver only then.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=navanim npm run e2e
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const uciOf = m => m.from + m.to + (m.promotion || '');
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: m.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);
const playSan = (page, fen, san) => playUci(page, uciOf(new Chess(fen).move(san)));

// Tap `sel`, sampling the pieces' places each frame for 900 ms. -> { states: distinct arrangements seen, mid: arrangements other than the first and the last, frames }
async function sampleTap(page, sel) {
  await page.evaluate(() => {
    const S = window.__samp = { sigs: [], on: true };
    const sig = () => [...document.querySelectorAll('#b svg g[data-piece], #b svg .pieces use.piece')].map(e => { const r = e.getBoundingClientRect(); return `${Math.round(r.left * 2) / 2},${Math.round(r.top * 2) / 2}`; }).sort().join('|');
    (function loop() { if (!S.on) return; S.sigs.push(sig()); requestAnimationFrame(loop); })();
  });
  await sleep(page, 120);
  await page.tap(sel);
  await sleep(page, 900);
  return page.evaluate(() => {
    const S = window.__samp; S.on = false; const s = S.sigs, first = s[0], last = s[s.length - 1], seen = [];
    for (const x of s) if (!seen.includes(x)) seen.push(x);
    return { frames: s.length, states: seen.length, mid: seen.filter(x => x !== first && x !== last).length, moved: first !== last };
  });
}

export async function navanim({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('navanim: CT_BACKUP not set or not found, skipped'); return 0; }
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 140) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };
  const dev = 'phone';
  const { page, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser }); const errs = errors(page);
  try {
    await openApp(page, 'today', { motion: true }); await loadBackup(page, backup);
    const glide = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--glide')) || 160);
    console.log('glide', glide, 'ms');

    /* ---------- a tree line: ◀ then ▶ back onto the live (last) move ---------- */
    await page.evaluate(() => { const t = __ct.CD.addDays(__ct.nowCtx().today, 1); for (const T of __ct.activeTrees()) for (const c of Object.values(__ct.cardsOf(T))) { c.due = t; delete c.at; } __ct.daily().newMoves = 0; });
    const pk = await page.evaluate(() => { const learned = P => !!P && !!__ct.pieceItem(P); for (const T of __ct.activeTrees()) { const P = T.P.find(P => !learned(P) && P.requires.length && P.requires.every(r => learned(T.P.find(x => x.id === r))) && P.from >= 6 && P.moves.split(' ').length >= P.from + 4); if (P) return { id: P.id, line: T.line, moves: P.moves.split(' ') }; } return null; });
    check(dev, 'an unlearned line exists in the backup', !!pk, '');
    if (pk) {
      await go(page, 'openings', 600); await go(page, `${pk.line}-${pk.id}`, 1200); await page.tap('#rev'); await sleep(page, 300);
      await waitFor(page, () => !!(window.__ct.line && window.__tb), 10000);
      const L = () => page.evaluate(() => ({ k: window.__ct.line.k(), fen: window.__tb.fen(), input: window.__tb.inputOn }));
      const answerQuiz = async () => { for (let g = 0; g < 8 && (await page.$('#qopts')) && !(await page.$('#qnext')); g++) { for (const b of await page.$$('#qopts button:not([disabled])')) { if (await page.$('#qnext')) break; await b.click().catch(() => {}); await sleep(page, 150); } } if (await page.$('#qnext')) { await page.click('#qnext'); await sleep(page, 300); } };
      for (let g = 0; g < 80; g++) { if (await page.$('#qopts')) { await answerQuiz(); continue; } const st = await L(); if (!st.input) { await sleep(page, 150); continue; } if (st.k >= 4) break; await playSan(page, st.fen, pk.moves[st.k]); await sleep(page, 350); }
      await sleep(page, 900);
      await page.evaluate(() => window.scrollTo(0, 0));
      const back = await sampleTap(page, '#nprev');
      check(dev, 'line: ◀ onto the move before animates (passes through a position between)', back.moved && back.mid >= 1, JSON.stringify(back));
      await sleep(page, 400);
      const fwd = await sampleTap(page, '#nnext');
      const after = await page.evaluate(() => ({ viewing: window.__tb.viewing, input: window.__tb.inputOn }));
      check(dev, 'line: ▶ back onto the LAST (live) move animates the same way, then the board takes his move again', fwd.moved && fwd.mid >= 1 && !after.viewing, JSON.stringify({ ...fwd, ...after }));
    }

    /* ---------- the game review: ▶ in the middle, ▶ onto the last position, ◀ off it ---------- */
    const rid = await page.evaluate(() => { const g = window.__ct.S.games.find(g => window.__ct.S.imported.has(g.id) && g.san.length >= 14 && g.san.length <= 60); return g ? { rid: g.rid, n: g.san.length } : null; });
    check(dev, 'a game of his own to review exists', !!rid, '');
    if (rid) {
      await go(page, `game-${rid.rid}-6`, 3000); await page.evaluate(() => window.scrollTo(0, 0));
      const hasNav = await waitFor(page, () => !!document.querySelector('#nextm') && !!window.__tb, 10000);
      check(dev, 'review: the step-through opens at a move', hasNav, '');
      if (hasNav) {
        await sleep(page, 800);
        const mid = await sampleTap(page, '#nextm');
        check(dev, 'review: ▶ in the middle of the game animates', mid.moved && mid.mid >= 1, JSON.stringify(mid));
        await go(page, `game-${rid.rid}-${rid.n - 1}`, 2500); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 800);
        const end = await sampleTap(page, '#nextm');
        check(dev, 'review: ▶ onto the LAST position of the game animates', end.moved && end.mid >= 1, JSON.stringify(end));
        await sleep(page, 400);
        const off = await sampleTap(page, '#prev');
        check(dev, 'review: ◀ off the last position animates', off.moved && off.mid >= 1, JSON.stringify(off));
      }
    }
    /* ---------- the analysis board: ◀ and ▶ back onto the last move he played ---------- */
    await go(page, 'analysis', 1800);
    for (const [f, t] of [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3']]) { await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [f, t]); await sleep(page, 700); }
    await page.evaluate(() => window.scrollTo(0, 0));
    const aback = await sampleTap(page, '#aprev'); await sleep(page, 300);
    const afwd = await sampleTap(page, '#anext');
    check(dev, 'analysis: ◀ animates', aback.moved && aback.mid >= 1, JSON.stringify(aback));
    check(dev, 'analysis: ▶ onto the last move animates', afwd.moved && afwd.mid >= 1, JSON.stringify(afwd));
    check(dev, 'no page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
  } catch (e) { check(dev, 'no crash', false, String(e.stack || e).slice(0, 300)); }
  await close();
  console.table(rows);
  if (fails.length) { console.log('FAILED:'); for (const f of fails) console.log('  ' + f); }
  return fails.length;
}
