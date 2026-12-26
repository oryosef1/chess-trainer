// "Analyze from here" (README): the top bar's analysis button on the screens where he learns or practises moves, the analysis board at the
// position as shown (moves from move 1, the screen's orientation, the opening named, the engine on), and Back to the same place: the same
// move, the same slips, the board waiting for the same move, nothing graded. Tree line mid-round (piece), a card session (pieceRun), a sparring
// round, a puzzle (no button while unanswered), the A key and Esc on a computer. Phone and computer, English and Hebrew. With the private backup.
// Steppers (phone, English): ◀ ▶ of a step-through keep the page where it is (2026-12-18: a tap on next must not scroll the page up).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/run.mjs   (CT_E2E=analyzehere; CT_AH=line,cards,spar,puzzle,steppers; CT_ONLY=phone-en)
// Shots: analyzehere-line-phone[-he], analyzehere-board-phone[-he], analyzehere-back-phone[-he], analyzehere-*-computer*.
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, barClick, openRvMore } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const pos4 = fen => String(fen).split(' ').slice(0, 4).join(' ');
const uciOf = m => m.from + m.to + (m.promotion || '');
const fenAfter = (sans, start) => { const c = new Chess(start); for (const m of sans) c.move(m); return c.fen(); };
// a move through the board's own input; a promotion straight to its piece (the board's picker would wait for a tap)
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: m.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);
const playSan = async (page, fen, san) => playUci(page, uciOf(new Chess(fen).move(san)));
const tap = async (page, sel, phone) => { if (phone) await page.tap(sel); else await page.click(sel); };
const HE = /[֐-׿]/;
// The chip-tap flicker (seen 2026-12-18): what happens while he taps the played moves. watch() starts counting in the page: the board node,
// new piece <use> elements drawn from the external sprite file (each one fetched the file again and drew nothing until it came: the
// piece flicker: the sprites are inlined now, e2e/flicker.mjs), frames with a piece missing, layout shifts, the chips' row.
// (ls: the layout shift score as CLS counts it, without the shifts right after a tap; lsAll: all of them; moved: how far the chips' row moved)
// (vp: the row's place on the screen, not on the page: where the browser keeps it by scrolling as the text above it changes, the review)
const watch = (page, anchor = null, vp = false) => page.evaluate(([anchor, vp]) => {
  const W = window.__fw = { vp, b: document.querySelector('#view #b'), svg: document.querySelector('#view #b svg'), ext: 0, frames: 0, missing: 0, ls: 0, lsAll: 0, lsList: [], y: scrollY, on: true, lo: Infinity, hi: -Infinity, anchor };
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) for (const u of n.matches('use') ? [n] : n.querySelectorAll ? n.querySelectorAll('use') : []) if (!(u.getAttribute('href') || '').startsWith('#')) W.ext++; }).observe(W.b, { childList: true, subtree: true });
  new PerformanceObserver(l => { for (const e of l.getEntries()) { W.lsAll += e.value; if (!e.hadRecentInput) W.ls += e.value; W.lsList.push(`${e.value.toFixed(4)}${e.hadRecentInput ? 'r' : ''}:${e.sources.map(x => x.node ? String(x.node.id || x.node.className || x.node.nodeName).slice(0, 20) : '?').join('+')}`); } }).observe({ type: 'layout-shift', buffered: false });
  const pieces = fen => fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length;
  (function loop() {
    if (!W.on) return; W.frames++;
    const us = [...document.querySelectorAll('#view #b .pieces use.piece, #view #b g[data-piece] > use')], tb = window.__tb, want = tb ? pieces(tb.fen()) : 0;
    let blank = 0; for (const u of us) { try { if (!u.getBBox().width) blank++; } catch (e) { blank++; } }
    if (blank || (tb && us.length < want - 1)) W.missing++;
    if (W.anchor) { const a = document.querySelector(W.anchor); if (a) { const t = a.getBoundingClientRect().top + (W.vp ? 0 : scrollY); W.lo = Math.min(W.lo, t); W.hi = Math.max(W.hi, t); } }
    requestAnimationFrame(loop);
  })();
}, [anchor, vp]);
const unwatch = page => page.evaluate(() => { const W = window.__fw; W.on = false; return { same: W.b === document.querySelector('#view #b') && W.svg === document.querySelector('#view #b svg'), ext: W.ext, frames: W.frames, missing: W.missing, ls: +W.ls.toFixed(4), lsAll: +W.lsAll.toFixed(4), lsList: W.lsList.slice(0, 8), dy: Math.round(scrollY - W.y), moved: W.anchor ? Math.round(W.hi - W.lo) : 0 }; });
// where a1 is on a board (root: '#view' or '#anaview'): right/top halves
const a1At = (page, root) => page.evaluate(r => { const sv = document.querySelector(`${r} #b svg`), q = document.querySelector(`${r} #b rect[data-square="a1"]`); if (!sv || !q) return null; const b = sv.getBoundingClientRect(), a = q.getBoundingClientRect(); return { right: a.left + a.width / 2 > b.left + b.width / 2, top: a.top + a.height / 2 < b.top + b.height / 2 }; }, root);
const turned = (c0, c1) => !!c0 && !!c1 && c0.right !== c1.right && c0.top !== c1.top;
const flipBtnSt = (page, root = '#view') => page.evaluate(r => { const b = document.querySelector(`${r} .topbar .flip`); return b ? { shown: !b.hidden && (b.getClientRects().length > 0 || (!!b.closest('.tmenu') && b.closest('.topbar').querySelector('.tmb').getClientRects().length > 0)), title: b.title, key: b.getAttribute('aria-keyshortcuts') } : null; }, root);
// a tap (phone) or a click (computer) on a square of the board, where it is drawn
const tapSq = async (page, root, sq, phone) => { const p = await page.evaluate(([r, s]) => { const q = document.querySelector(`${r} #b rect[data-square="${s}"]`).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, [root, sq]); if (phone) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); };
// the button on the screen (not the analysis board's)
const anaBtn = page => page.evaluate(() => { const b = document.querySelector('#view .topbar .ana'); return b ? { shown: !b.hidden && (b.getClientRects().length > 0 || (!!b.closest('.tmenu') && b.closest('.topbar').querySelector('.tmb').getClientRects().length > 0)), title: b.title, aria: b.getAttribute('aria-label'), key: b.getAttribute('aria-keyshortcuts') } : null; });
const anaSt = page => page.evaluate(() => {
  const ov = document.querySelector('#anaview');
  return { open: !!ov, viewHidden: document.querySelector('#view').hidden, fen: window.__tb && window.__tb.fen(), orient: window.__tb && window.__tb.orient,
    moves: ov ? ov.querySelectorAll('#mv button').length : -1, cur: ov ? +(ov.querySelector('#mv .cur')?.dataset.i || 0) : -1,
    name: ov ? (ov.querySelector('.opnname b')?.textContent || '') : '', lines: ov ? ov.querySelectorAll('#lines [data-l]').length : 0, evt: ov ? ov.querySelector('#evt')?.textContent || '' : '',
    title: ov ? ov.querySelector('.topbar .tt b')?.textContent || '' : '' };
});
async function openAna(page, how) {
  if (how === 'key') await page.keyboard.press('a'); else await barClick(page, '#view .topbar .ana', { tap: how === 'tap' });
  return waitFor(page, () => !!document.querySelector('#anaview #b svg') && document.querySelectorAll('#anaview #mv button').length >= 0, 10000);
}
async function backAna(page, how, phone) {
  if (how === 'history') await page.evaluate(() => history.back());
  else if (how === 'esc') await page.keyboard.press('Escape');
  else await tap(page, '#anaview .topbar .x', phone);
  const ok = await waitFor(page, () => !document.querySelector('#anaview') && !document.querySelector('#view').hidden, 8000);
  await sleep(page, 400); return ok;
}

export async function analyzehere({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('analyzehere: CT_BACKUP is not set'); return 1; }
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name.slice(0, 74), ok: ok ? 'yes' : 'NO' }); if (!ok) fails.push(`${dev} ${name}: ${String(info).replace(/\n/g, ' | ').slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).replace(/\n/g, ' | ').slice(0, 260)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, parts = process.env.CT_AH ? process.env.CT_AH.split(',') : null;
  const want = p => !parts || parts.includes(p);
  const ign = opponentNames();

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, en = lang === 'en', sfx = `${phone ? 'phone' : 'computer'}${en ? '' : '-he'}`;
    if (only && !only.includes(dev)) continue;
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    // every sprite and image request (the pieces', the marks' and arrows', the pictures): none may come while he taps through moves
    const art = []; page.on('request', r => { const u = r.url(); if (u.includes('/pieces/') || u.includes('/img/') || u.includes('cm-assets/extensions')) art.push(u.split('/').slice(-2).join('/')); });
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();

      /* ---------- 1. a tree line mid-round (piece(): the guided round) ---------- */
      if (want('line')) {
        // nothing due and the day's new moves free, so Learn it opens the line
        await page.evaluate(() => { const t = __ct.CD.addDays(__ct.nowCtx().today, 1); for (const T of __ct.activeTrees()) for (const c of Object.values(__ct.cardsOf(T))) { c.due = t; delete c.at; } __ct.daily().newMoves = 0; });
        const pick = await page.evaluate(() => {
          const learned = P => !!P && !!__ct.pieceItem(P);
          for (const T of __ct.activeTrees().slice().sort((a, b) => (a.side === 'b' ? 0 : 1) - (b.side === 'b' ? 0 : 1))) {
            const P = T.P.find(P => !learned(P) && P.requires.length && P.requires.every(r => learned(T.P.find(x => x.id === r))) && P.from >= 6 && P.moves.split(' ').length >= P.from + 4);
            if (P) return { tree: T.key, id: P.id, line: T.line, side: T.side, moves: P.moves.split(' '), from: P.from, name: P.name };
          }
          return null;
        });
        if (!pick) throw new Error('no unlearned line to learn');
        await go(page, `${pick.line}-${pick.id}`, 1200);
        await tap(page, '#rev', phone);
        await waitFor(page, () => !!(window.__ct.line && window.__tb), 10000);
        // play his moves (and answer the question) up to a few moves into the new part, then one wrong move: a slip
        const target = Math.min(pick.from + 3, pick.moves.length - 2);
        let quizSeen = null;
        for (let g = 0; g < 200; g++) {
          const st = await page.evaluate(() => ({ k: window.__ct.line.k(), input: window.__tb.inputOn, fen: window.__tb.fen(), quiz: !!document.querySelector('#qopts') && !document.querySelector('#qnext'), qnext: !!document.querySelector('#qnext') }));
          if (st.quiz) { if (quizSeen === null) { await sleep(page, 300); quizSeen = await anaBtn(page); if (!(await page.$('#qnext'))) { await page.evaluate(() => document.querySelector('#view .topbar .ana')?.click()); await sleep(page, 400); quizSeen.opened = !!(await page.$('#anaview')); } } for (const b of await page.$$('#qopts button:not([disabled])')) { if (await page.$('#qnext')) break; await b.click().catch(() => {}); await sleep(page, 150); } continue; }
          if (st.qnext) { await page.click('#qnext'); await sleep(page, 300); continue; }
          if (!st.input) { await sleep(page, 150); continue; }
          if (st.k >= target && st.fen.split(' ')[1] === pick.side) break;
          await playSan(page, st.fen, pick.moves[st.k]); await sleep(page, 350);
        }
        if (quizSeen) check(dev, 'line: no button while the question is open (and it does not open)', !quizSeen.shown && !quizSeen.opened, JSON.stringify(quizSeen));
        let s0 = await page.evaluate(() => ({ k: window.__ct.line.k(), fen: window.__tb.fen() }));
        const legal = new Chess(s0.fen).moves({ verbose: true }).filter(m => m.san !== pick.moves[s0.k] && !m.captured).sort((a, b) => (a.san < b.san ? 1 : -1));
        // (a wrong move is first asked of the engine, "Checking…" with the board shut: the next one only once that verdict is in, so it is one slip)
        for (const m of legal) { await playUci(page, uciOf(m)); await sleep(page, 700); await waitFor(page, () => window.__ct.line.errors() > 0 || window.__tb.inputOn, 30000); if (await page.evaluate(() => window.__ct.line.errors() > 0)) break; }
        await waitFor(page, () => window.__tb.inputOn, 6000);
        const before = await page.evaluate(() => ({ k: window.__ct.line.k(), errors: window.__ct.line.errors(), round: window.__ct.line.round(), fen: window.__tb.fen(), input: window.__tb.inputOn, msg: document.querySelector('#msg').textContent }));
        check(dev, 'line: mid-round with a slip, the board waits for his move', before.errors === 1 && before.input && before.k >= pick.from, JSON.stringify(before));
        const b0 = await anaBtn(page);
        check(dev, 'line: the analysis button in the top bar, titled Analyze from here', b0 && b0.shown && b0.title === (en ? 'Analyze from here' : 'נתח מכאן') && b0.aria === b0.title && (phone || b0.key === 'A'), JSON.stringify(b0));
        if (phone) { const s = await noHorizontalScroll(page); check(dev, 'line: no sideways scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
        await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `analyzehere-line-${sfx}`);
        // open it
        const opened = await openAna(page, phone ? 'tap' : 'click');
        await waitFor(page, () => !!document.querySelector('#anaview .opnname b'), 15000);
        await waitFor(page, () => document.querySelectorAll('#anaview #lines [data-l]').length > 0, 90000);
        const a = await anaSt(page), wantFen = fenAfter(pick.moves.slice(0, before.k));
        check(dev, 'line: the analysis board opens over the screen (the screen hidden, not gone)', opened && a.open && a.viewHidden && (await page.$('#view .topbar')) !== null, JSON.stringify(a));
        check(dev, 'line: at the position shown, with the moves from move 1, his orientation', pos4(a.fen) === pos4(wantFen) && a.moves === before.k && a.cur === before.k && a.orient === pick.side, JSON.stringify({ ...a, wantFen, k: before.k }));
        check(dev, 'line: the opening named, the engine on', a.name.length > 2 && a.lines > 0, JSON.stringify({ name: a.name, lines: a.lines, evt: a.evt }));
        check(dev, 'line: the analysis board has no analysis button of its own', !(await page.evaluate(() => { const b = document.querySelector('#anaview .topbar .ana'); return b && !b.hidden; })));
        if (!en) check(dev, 'line: the analysis board in Hebrew', HE.test(a.title), a.title);
        { // Flip on the analysis board: the top bar's button (F on a computer) turns it, and back
          const o0 = await a1At(page, '#anaview'), fs = await flipBtnSt(page, '#anaview');
          if (phone) await barClick(page, '#anaview .topbar .flip', { tap: true }); else await page.keyboard.press('f');
          await sleep(page, 700); const o1 = await a1At(page, '#anaview');
          const eb = await page.evaluate(() => ({ bdown: document.querySelector('#anaview .evalbar').classList.contains('bdown'), orient: window.__tb.orient }));
          check(dev, `flip: the analysis board turns (${phone ? 'its Flip button' : 'F'}), its eval bar with it`, fs && fs.shown && turned(o0, o1) && eb.bdown === (eb.orient === 'b'), JSON.stringify({ fs, o0, o1, eb }));
          await page.click('#anaview #aflip'); await sleep(page, 500);
        }
        if (phone) { const s = await noHorizontalScroll(page); check(dev, 'analysis board: no sideways scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
        await shot(page, `analyzehere-board-${sfx}`);
        // the steps of the analysis board's ▶ keep the page where it is (phone, English: the stepper checks)
        if (phone && en && want('steppers')) {
          for (let i = 0; i < 3; i++) { await page.click('#anaview #aprev'); await sleep(page, 250); }
          await sleep(page, 800);
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await sleep(page, 500);
          const y0 = await page.evaluate(() => window.scrollY);
          for (let i = 0; i < 3; i++) { await page.tap('#anaview #anext'); await sleep(page, 700); }
          const y1 = await page.evaluate(() => window.scrollY), vis = await page.evaluate(() => { const r = document.querySelector('#anaview #anext').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
          check(dev, `stepper: the analysis board's ▶ x3 keeps the page (scrollY ${y0} -> ${y1})`, Math.abs(y1 - y0) <= 4 && vis && y0 > 0, `${y0} -> ${y1} visible ${vis}`);
          await page.evaluate(k => document.querySelector(`#anaview #mv button[data-i="${k}"]`)?.click(), before.k); await sleep(page, 400);
        }
        // Back: the phone's Back (history) on a phone, the top bar's back on a computer
        const closed = await backAna(page, phone ? 'history' : 'topbar', phone);
        const after = await page.evaluate(() => ({ k: window.__ct.line.k(), errors: window.__ct.line.errors(), round: window.__ct.line.round(), fen: window.__tb.fen(), input: window.__tb.inputOn, msg: document.querySelector('#msg').textContent }));
        check(dev, `line: ${phone ? 'Back' : 'the top bar back'} returns to the same move, the same slip, the board waiting`, closed && JSON.stringify(after) === JSON.stringify(before), JSON.stringify({ before, after }));
        check(dev, 'line: the button is there again', (await anaBtn(page))?.shown);
        await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `analyzehere-back-${sfx}`);
        if (!phone) {
          await page.keyboard.press('a');
          const ka = await waitFor(page, () => !!document.querySelector('#anaview #b svg'), 8000);
          await sleep(page, 600);
          // the screen under it takes no keys: an arrow steps the analysis, not the line's move browser
          await page.keyboard.press('ArrowLeft'); await sleep(page, 400);
          const kcur = (await anaSt(page)).cur;
          const kb = await backAna(page, 'esc', phone);
          const after2 = await page.evaluate(() => ({ k: window.__ct.line.k(), errors: window.__ct.line.errors(), round: window.__ct.line.round(), fen: window.__tb.fen(), input: window.__tb.inputOn, msg: document.querySelector('#msg').textContent }));
          check(dev, 'line: A opens it, ← steps the analysis board, Esc comes back to the same move', ka && kb && kcur === before.k - 1 && JSON.stringify(after2) === JSON.stringify(before), JSON.stringify({ ka, kb, kcur, after2 }));
        }
        // the round goes on from there: the right move is taken, not a restarted round
        await playSan(page, before.fen, pick.moves[before.k]);
        const on = await waitFor(page, k => window.__ct.line.k() > k, 8000, before.k);
        const rr = await page.evaluate(() => ({ k: window.__ct.line.k(), errors: window.__ct.line.errors(), round: window.__ct.line.round() }));
        check(dev, 'line: the round goes on from the same move (not restarted)', on && rr.round === before.round && rr.errors === before.errors, JSON.stringify(rr));
        // Flip on the line: the board turns (White's a1 to the top right), a move is still entered right by taps on the squares, F on a computer
        if (!(await waitFor(page, () => window.__tb.inputOn, 8000)) && (await page.$('#go2'))) { await page.click('#go2'); await waitFor(page, () => window.__tb.inputOn, 15000); }
        const fs = await flipBtnSt(page), c0 = await a1At(page, '#view');
        check(dev, 'flip: the Flip board button in the top bar, its title', fs && fs.shown && fs.title === (en ? 'Flip board' : 'הפוך לוח') && (phone || fs.key === 'F'), JSON.stringify(fs));
        if (phone) await barClick(page, '#view .topbar .flip', { tap: true }); else await page.keyboard.press('f');
        await sleep(page, 700);
        const c1 = await a1At(page, '#view');
        check(dev, `flip: ${phone ? 'the button' : 'F'} turns the line's board (a1 to the other corner${pick.side === 'w' ? ', the top right' : ''})`, turned(c0, c1) && (pick.side !== 'w' || (c1.right && c1.top)) && await page.evaluate(() => window.__tb.inputOn), JSON.stringify({ c0, c1 }));
        await page.evaluate(() => window.scrollTo(0, 0)); if (phone) await shot(page, `flip-line-${sfx}`);
        if (phone) { // the top bar at 360 px: the "..." button beside the title; its menu lists the three actions; no sideways scroll
          // (before the move by taps: that one may be the line's last, and while the line's question is coming the analysis button is rightly gone)
          await page.setViewportSize({ width: 360, height: 780 }); await sleep(page, 600);
          await page.click('#view .topbar .tmb');
          const tb = await page.evaluate(() => { const t = document.querySelector('#view .topbar .tt b').getBoundingClientRect(), m = document.querySelector('#view .topbar .tmb').getBoundingClientRect(), el = [...document.querySelectorAll('#view .topbar .ana, #view .topbar .flip, #view .topbar .bsz')].filter(b => b.getClientRects().length), ic = el.map(b => b.getBoundingClientRect()); return { icons: ic.length, which: el.map(b => b.classList[0]), round: window.__ct.line.round(), k: window.__ct.line.k(), quiz: !!document.querySelector('#qopts'), ok: [m, ...ic].every(r => r.right <= innerWidth + 1 && r.left >= 0), clear: document.documentElement.dir === 'rtl' ? m.right <= t.left + 1 : m.left >= t.right - 1 }; });
          await page.keyboard.press('Escape');
          const sc = await noHorizontalScroll(page);
          check(dev, 'flip: the top bar at 360 px holds the menu beside the title, and the menu its three actions', tb.icons === 3 && tb.ok && tb.clear && sc.ok, JSON.stringify({ tb, sc: sc.ok }));
          await shot(page, `flip-topbar-360${en ? '' : '-he'}`);
          await page.setViewportSize({ width: 390, height: 844 }); await sleep(page, 400);
        }
        { const st = await page.evaluate(() => ({ k: window.__ct.line.k(), fen: window.__tb.fen() })), m = new Chess(st.fen).move(pick.moves[st.k]);
          await tapSq(page, '#view', m.from, phone); await sleep(page, 300); await tapSq(page, '#view', m.to, phone);
          const mv = await waitFor(page, k => window.__ct.line.k() !== k && !/^Not this/.test(document.querySelector('#msg').textContent), 6000, st.k); // (the last move ends the round: k goes back to its start)
          const dbg = mv ? null : await page.evaluate(() => ({ k: window.__ct.line.k(), fen: window.__tb.fen(), input: window.__tb.inputOn, held: window.__tb.held, sel: document.querySelectorAll('#view #b .mk-sel').length, msg: document.querySelector('#msg').textContent, y: window.scrollY, top: document.querySelector('#view #b').getBoundingClientRect().top }));
          check(dev, 'flip: a move by taps on the turned board is taken (the right square)', mv, JSON.stringify({ st, san: m.san, dbg })); }
      }

      /* ---------- 1b. ◀ ▶ under the board on a tree line; no flicker (2026-12-18) ---------- */
      if (want('lineui')) {
        await page.evaluate(() => { const t = __ct.CD.addDays(__ct.nowCtx().today, 1); for (const T of __ct.activeTrees()) for (const c of Object.values(__ct.cardsOf(T))) { c.due = t; delete c.at; } __ct.daily().newMoves = 0; });
        const pk = await page.evaluate(() => { const learned = P => !!P && !!__ct.pieceItem(P); for (const T of __ct.activeTrees()) { const P = T.P.find(P => !learned(P) && P.requires.length && P.requires.every(r => learned(T.P.find(x => x.id === r))) && P.from >= 6 && P.moves.split(' ').length >= P.from + 4); if (P) return { tree: T.key, id: P.id, line: T.line, side: T.side, moves: P.moves.split(' ') }; } return null; });
        await go(page, 'openings', 600);
        // (part 1 may have left this same line part way, which the app keeps for a day and goes on from: these checks start it guided, from move 1)
        await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('ctAt:')) localStorage.removeItem(k); });
        await go(page, `${pk.line}-${pk.id}`, 1200); await tap(page, '#rev', phone);
        await waitFor(page, () => !!(window.__ct.line && window.__tb), 10000);
        const L = () => page.evaluate(() => ({ k: window.__ct.line.k(), errors: window.__ct.line.errors(), round: window.__ct.line.round(), fen: window.__tb.fen(), input: window.__tb.inputOn, shown: window.__tb.cb.getPosition(), viewing: window.__tb.viewing, now: !!document.querySelector('#lm span.now'),
          nav: [...document.querySelectorAll('#bnav button')].map(b => ({ id: b.id, off: b.disabled, hidden: b.hidden, w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) })) }));
        const navB = (st, id) => st.nav.find(b => b.id === id);
        const press = async (id, key) => { if (!phone && key) await page.keyboard.press(key); else if (!(await page.$eval('#' + id, b => b.disabled))) await tap(page, '#' + id, phone); await sleep(page, 650); }; // (a disabled button takes no tap)
        const answerQuiz = async () => { for (let g = 0; g < 8 && (await page.$('#qopts')) && !(await page.$('#qnext')); g++) { for (const b of await page.$$('#qopts button:not([disabled])')) { if (await page.$('#qnext')) break; await b.click().catch(() => {}); await sleep(page, 150); } } if (await page.$('#qnext')) { await page.click('#qnext'); await sleep(page, 300); } };
        // play his moves (the start he knows, then the new ones) up to 4 moves in
        for (let g = 0; g < 80; g++) { if (await page.$('#qopts')) { await answerQuiz(); continue; } const st = await L(); if (!st.input) { await sleep(page, 150); continue; } if (st.k >= 4) break; await playSan(page, st.fen, pk.moves[st.k]); await sleep(page, 350); }
        let a = await L();
        check(dev, 'lineui: ◀ ▶ |◀ ▶| under the board, 44 px, ▶ ready to show the next move, the current chip marked', a.nav.length === 5 && a.nav.filter(b => b.id !== 'nnow').every(b => b.w >= 44 && b.h >= 44) && !navB(a, 'nprev').off && !navB(a, 'nnext').off && navB(a, 'nlast').off && navB(a, 'nnow').hidden && a.now && a.input, JSON.stringify(a.nav));
        await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `lineui-${phone ? 'phone' : 'computer'}${en ? '' : '-he'}`);
        // ◀ twice: the position two moves back, read-only; the round's move and slips untouched
        await press('nprev', 'ArrowLeft'); await press('nprev', 'ArrowLeft');
        let b = await L();
        check(dev, `lineui: ◀ ◀ ${phone ? '' : '(←) '}shows the position 2 moves back, the round untouched, "Back to the current move" shown`, b.viewing && pos4(b.shown + ' w - -').split(' ')[0] === fenAfter(pk.moves.slice(0, a.k - 2)).split(' ')[0] && b.k === a.k && b.errors === a.errors && !b.input && !navB(b, 'nnow').hidden && b.now, JSON.stringify({ k: b.k, shown: b.shown, nav: b.nav.map(x => x.id + (x.off ? '-' : '+') + (x.hidden ? 'h' : '')).join(' ') }));
        if (phone && en) await shot(page, 'lineui-browse-phone');
        await press('nnext', 'ArrowRight');
        b = await L();
        check(dev, 'lineui: ▶ steps forward one move while browsing', b.viewing && b.shown.split(' ')[0] === fenAfter(pk.moves.slice(0, a.k - 1)).split(' ')[0], b.shown);
        await tap(page, '#nnow', phone); await sleep(page, 600);
        b = await L();
        check(dev, 'lineui: "Back to the current move" returns to the live position, his move waited for', !b.viewing && b.input && b.k === a.k && b.fen === a.fen && navB(b, 'nnow').hidden, JSON.stringify({ k: b.k, input: b.input }));
        if (!phone) {
          await page.keyboard.press('Home'); await sleep(page, 600); const h = await L();
          await page.keyboard.press('End'); await sleep(page, 600); const e = await L();
          check(dev, 'lineui: Home shows the start position, End the live one', h.viewing && h.shown.split(' ')[0] === new Chess().fen().split(' ')[0] && !e.viewing && e.input, JSON.stringify({ h: h.shown, e: e.viewing }));
        }
        // the chips tapped back and forth: no flicker (the same board node, no sprite or image request, no layout shift, no scroll)
        if (phone) {
          await waitFor(page, () => window.__tb.inputOn, 5000); const n0 = art.length; await watch(page, '#lm');
          const nk = (await L()).k;
          for (const n of [1, 3, 0, Math.max(0, nk - 2), 2, Math.max(0, nk - 3)]) { await page.tap(`#lm span[data-n="${n}"]`); await sleep(page, 650); }
          const w = await unwatch(page);
          check(dev, `flicker: 6 chip taps on a tree line: the same board, no external <use>, no sprite or image request, no missing piece, the chips still, layout shift ${w.ls} (${w.lsAll} with the taps'), scroll ${w.dy}`, w.same && w.ext === 0 && art.length === n0 && w.missing === 0 && w.moved === 0 && w.ls < 0.01 && w.dy === 0, JSON.stringify({ ...w, req: art.slice(n0) }));
          await tap(page, '#nnow', phone); await sleep(page, 600);
        }
        // ▶ on the live position in the learn step plays the next move for him; walk on with ▶ (each move drawn without a missing piece)
        a = await L();
        await press('nnext', 'ArrowRight'); await waitFor(page, k => window.__ct.line.k() > k, 6000, a.k);
        b = await L();
        check(dev, 'lineui: in the learn step ▶ plays the next move of the line for him (no slip)', b.k > a.k && b.errors === a.errors && b.round === 'guided', JSON.stringify({ a: a.k, b: b.k, round: b.round }));
        // on to the from-memory step with ▶ (the whole line), then ▶ stops at his move
        for (let g = 0; g < 80; g++) {
          if (await page.$('#qopts')) { await answerQuiz(); continue; }
          const st = await L(); if (st.round !== 'guided') break;
          if (await page.$('#go2')) break;
          if (st.input && !navB(st, 'nnext').off) { await tap(page, '#nnext', phone); await sleep(page, 400); } else await sleep(page, 200);
        }
        if (await page.$('#go2')) { await page.click('#go2'); await sleep(page, 500); }
        await waitFor(page, () => window.__ct.line.round() === 'memory' && window.__tb.inputOn, 20000);
        a = await L();
        check(dev, 'lineui: ▶ walked the whole learn step to the from-memory step', a.round === 'memory' && a.input, JSON.stringify({ round: a.round, k: a.k }));
        check(dev, 'lineui: from memory ▶ stops at his move (it never shows it)', navB(a, 'nnext').off && navB(a, 'nlast').off, JSON.stringify(a.nav));
        if (a.k > 0) { await press('nprev', 'ArrowLeft'); await press('nnext', 'ArrowRight'); await press('nnext', 'ArrowRight'); b = await L(); check(dev, 'lineui: from memory ◀ then ▶ ▶ comes back to his move and no further', !b.viewing && b.k === a.k && b.input && b.fen === a.fen, JSON.stringify({ k: b.k, viewing: b.viewing })); }
      }

      /* ---------- 2. a card session (pieceRun) ---------- */
      if (want('cards')) {
        const tree = await page.evaluate(() => {
          const t = __ct.nowCtx().today, T = __ct.activeTrees().slice().sort((a, b) => Object.keys(__ct.cardsOf(b)).length - Object.keys(__ct.cardsOf(a)).length)[0], m = __ct.cardsOf(T), later = __ct.CD.addDays(t, 30); // the tree with the most cards
          for (const X of __ct.activeTrees()) for (const c of Object.values(__ct.cardsOf(X))) { c.due = later; delete c.at; }
          // a few cards a few moves deep come due
          const reg = __ct.regOf(T), ids = Object.keys(m).filter(id => reg.cards.has(id)).sort();
          let n = 0; for (const id of ids) { if (n >= 3) break; m[id].due = t; n++; }
          return T.key;
        });
        await page.evaluate(k => { location.hash = 'openings'; }, tree); await sleep(page, 800);
        await page.evaluate(k => window.__ct.reviewMoves({ treeKeys: [k] }), tree);
        const asked = await waitFor(page, () => !!window.__ct.run && !!document.querySelector('#hint') && window.__tb.inputOn, 20000);
        check(dev, 'cards: a card session asks a move', asked);
        const s0 = await page.evaluate(() => ({ fen: window.__tb.fen(), k: window.__ct.run.k(), tree: window.__ct.run.tree }));
        const here = await page.evaluate(([fen, tk]) => { const T = __ct.TREES[tk], reg = __ct.regOf(T); return (reg.byPos.get(__ct.CD.posKey(fen)) || []).map(id => reg.cards.get(id).san); }, [s0.fen, s0.tree]);
        const bad = new Chess(s0.fen).moves({ verbose: true }).filter(m => !here.includes(m.san) && !m.captured && !/[+#]/.test(m.san)).sort((a, b) => (a.san < b.san ? 1 : -1))[0];
        await playUci(page, uciOf(bad)); await waitFor(page, () => !!document.querySelector('#msg.bad') && window.__tb.inputOn, 8000); await sleep(page, 300);
        const snap = () => page.evaluate(() => { const r = window.__ct.run, T = window.__ct.TREES[r.tree]; return { k: r.k(), slipped: r.slipped(), slips: r.sess.slips.length, answered: r.sess.answered, right: r.sess.right, fen: window.__tb.fen(), input: window.__tb.inputOn, show: !!document.querySelector('#hint'), cnt: document.querySelector('#view .topbar .cnt')?.textContent || '', card: JSON.stringify(__ct.cardsOf(T)[r.id()] || null) }; });
        const before = await snap();
        check(dev, 'cards: a slip counted, the board waiting for the same move', before.slipped && before.slips === 1 && before.input, JSON.stringify(before));
        const opened = await openAna(page, phone ? 'tap' : 'key');
        await waitFor(page, () => !!document.querySelector('#anaview #evt') && document.querySelector('#anaview #evt').textContent !== '…', 60000);
        const a = await anaSt(page);
        check(dev, `cards: ${phone ? 'the button' : 'A'} opens the analysis board at the card, the moves from move 1`, opened && pos4(a.fen) === pos4(before.fen) && a.moves === before.k && a.cur === before.k, JSON.stringify({ a, k: before.k }));
        if (phone) await shot(page, `analyzehere-board-cards-${sfx}`);
        const closed = await backAna(page, phone ? 'topbar' : 'history', phone);
        const after = await snap();
        check(dev, `cards: ${phone ? 'the top bar back' : 'Back'} returns to the same card, the same slip, nothing graded`, closed && JSON.stringify(after) === JSON.stringify(before), JSON.stringify({ before, after }));
        { // ◀ ▶ on a card: ◀ looks back, ▶ comes back and stops at the move he is asked (never shows it); nothing graded
          const offOf = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#bnav button')].map(b => [b.id, b.disabled])));
          const o0 = await offOf();
          if (phone) await page.tap('#nprev'); else await page.keyboard.press('ArrowLeft'); await sleep(page, 650);
          const v = await page.evaluate(() => window.__tb.viewing);
          if (phone) await page.tap('#nnext'); else await page.keyboard.press('ArrowRight'); await sleep(page, 650);
          const o1 = await offOf(), c1 = await snap();
          check(dev, 'cards: ◀ looks back, ▶ comes back to the card and stops there, nothing graded', v && o0.nnext && !o0.nprev && o1.nnext && JSON.stringify(c1) === JSON.stringify(before), JSON.stringify({ v, o0, o1 }));
          if (phone && await page.$('#lm span.done')) {
            const n0 = art.length, done = await page.evaluate(() => [...document.querySelectorAll('#lm span.done')].map(x => +x.dataset.n)); await watch(page, '#lm');
            for (const n of [done[0], done[done.length - 1], done[0], done[Math.floor(done.length / 2)], done[done.length - 1], done[0]]) { await page.tap(`#lm span[data-n="${n}"]`); await sleep(page, 650); }
            const w = await unwatch(page);
            check(dev, `flicker: 6 chip taps on a card: the same board, no external <use>, no sprite or image request, no missing piece, the chips still, layout shift ${w.ls} (${w.lsAll} with the taps'), scroll ${w.dy}`, w.same && w.ext === 0 && art.length === n0 && w.missing === 0 && w.moved === 0 && w.ls < 0.01 && w.dy === 0, JSON.stringify({ ...w, req: art.slice(n0) }));
          }
        }
      }

      /* ---------- 3. a sparring round ---------- */
      if (want('spar')) {
        await go(page, 'spar', 2000);
        await page.evaluate(() => document.querySelector('[data-sc="all"]')?.click());
        const ok = await waitFor(page, () => !!window.__ct.spar && window.__tb && window.__tb.inputOn, 20000);
        check(dev, 'spar: a round waits for his move', ok);
        // a few of his moves first, so the position has an opening name
        for (let g = 0; g < 40; g++) {
          const st = await page.evaluate(() => { const s = window.__ct.spar, r = s.sess.rounds[s.round]; return { n: r.ucis.length, input: window.__tb.inputOn, fen: window.__tb.fen(), right: s.target.moves.split(' ')[r.ucis.length] }; });
          if (st.input && st.n >= 4) break;
          if (!st.input || !st.right) { await sleep(page, 200); continue; }
          await playSan(page, st.fen, st.right); await sleep(page, 500);
        }
        await waitFor(page, () => window.__tb.inputOn, 10000);
        const snap = () => page.evaluate(() => { const s = window.__ct.spar, r = s.sess.rounds[s.round]; return { round: s.round, ucis: r.ucis.join(' '), slips: r.slips.length, fen: window.__tb.fen(), input: window.__tb.inputOn, target: s.target.id }; });
        // (first, on positions the engine has not seen: a quick Back)
        const before0 = await snap();
        // a quick Back: the analysis board's searches are dropped, so the engine is free for the round at once (its labels would take seconds)
        await openAna(page, phone ? 'tap' : 'click'); const busy = await waitFor(page, () => !!window.__ct.engineWaiting().running, 5000); await sleep(page, 150);
        await page.evaluate(() => history.back()); await waitFor(page, () => !document.querySelector('#anaview'), 5000);
        const idle = busy && await waitFor(page, () => { const w = window.__ct.engineWaiting(); return w.screen === 0 && !w.running; }, 300);
        await sleep(page, 400);
        check(dev, `spar: after a quick Back the engine is free at once (within 300 ms), the round's own searches untouched`, idle && JSON.stringify(await snap()) === JSON.stringify(before0), JSON.stringify({ busy, idle }));
        const before = await snap();
        const opened = await openAna(page, phone ? 'tap' : 'click');
        await waitFor(page, () => !!document.querySelector('#anaview .opnname b'), 15000);
        await waitFor(page, () => !!document.querySelector('#anaview #evt') && document.querySelector('#anaview #evt').textContent !== '…', 60000);
        const a = await anaSt(page), n = before.ucis ? before.ucis.split(' ').length : 0;
        check(dev, 'spar: the analysis board at the round\'s position, its moves from move 1, the opening named', opened && pos4(a.fen) === pos4(before.fen) && a.moves === n && a.name.length > 2, JSON.stringify({ a, n }));
        const closed = await backAna(page, phone ? 'history' : 'topbar', phone);
        const after = await snap();
        check(dev, 'spar: Back returns to the same round and move, the board waiting', closed && JSON.stringify(after) === JSON.stringify(before), JSON.stringify({ before, after }));
        // Forward into the closed analysis board: nothing happens (the round stays, still waiting)
        await page.evaluate(() => history.forward()); await sleep(page, 900);
        const fw = await snap();
        check(dev, 'spar: browser Forward into the closed analysis board is nothing (the round stays)', !(await page.$('#anaview')) && JSON.stringify(fw) === JSON.stringify(before), JSON.stringify(fw));
        const right = await page.evaluate(() => { const s = window.__ct.spar; return s.target.moves.split(' ')[s.sess.rounds[s.round].ucis.length]; });
        if (right) { await playSan(page, before.fen, right); const on = await waitFor(page, n => window.__ct.spar.sess.rounds[window.__ct.spar.round].ucis.length > n, 8000, n); check(dev, 'spar: the round goes on from there', on); }
      }

      /* ---------- 4. a puzzle: no button while it is unanswered, then the solved position ---------- */
      if (want('puzzle')) {
        await page.evaluate(() => { window.__ct.PREF.auto = true; }); // after a first-try solve the next puzzle starts by itself (1.3 s): not while he analyses it
        await go(page, 'tr-tactics', 1200); await page.click('[data-act="mix"]');
        await page.waitForFunction(() => document.body.dataset.puzzle && window.__tb && window.__tb.inputOn, null, { timeout: 60000 });
        await sleep(page, 400);
        const b0 = await anaBtn(page);
        check(dev, 'puzzle: no analysis button while it is unanswered', b0 && !b0.shown, JSON.stringify(b0));
        if (!phone) { await page.keyboard.press('a'); await sleep(page, 600); check(dev, 'puzzle: A does nothing while it is unanswered', !(await page.$('#anaview'))); }
        const pid = await page.evaluate(() => document.body.dataset.puzzle), p = await page.evaluate(id => window.__ct.PZ.byId(id), pid);
        for (let i = 1; i < p.moves.length; i += 2) {
          await waitFor(page, () => window.__tb.inputOn, 10000);
          await playUci(page, p.moves[i]); await sleep(page, 300);
          if (await page.$('#nx')) break;
        }
        const solved = await waitFor(page, () => !!document.querySelector('#nx'), 10000); await sleep(page, 300);
        if (!solved) console.log('  puzzle not solved:', pid, JSON.stringify(p.moves), await page.evaluate(() => document.querySelector('#msg')?.textContent));
        const solvedFen = await page.evaluate(() => window.__tb.fen());
        const b1 = await anaBtn(page);
        check(dev, 'puzzle: the button once it is solved', b1 && b1.shown, JSON.stringify(b1));
        const opened = await openAna(page, phone ? 'tap' : 'key');
        await waitFor(page, () => !!document.querySelector('#anaview #evt') && document.querySelector('#anaview #evt').textContent !== '…', 60000);
        // (a puzzle that ends in mate has its "Checkmate" at once, as the board turns; its moves are drawn when the board has turned: wait for them, then check them)
        await waitFor(page, n => document.querySelectorAll('#anaview #mv button').length >= n, 10000, p.moves.length);
        const a = await anaSt(page);
        check(dev, 'puzzle: the analysis board at the solved position, the puzzle\'s moves', opened && pos4(a.fen) === pos4(solvedFen) && a.moves === p.moves.length, JSON.stringify({ a, n: p.moves.length }));
        await sleep(page, 1500); // past the advance's 1.3 s, with the analysis board open
        const stayed = await page.evaluate(id => document.body.dataset.puzzle === id && !!document.querySelector('#anaview'), pid);
        const closed = await backAna(page, 'history', phone);
        check(dev, 'puzzle: Back returns to the solved puzzle (Next puzzle waiting; Auto waited while the board was open)', stayed && closed && (await page.evaluate(id => document.body.dataset.puzzle === id && !!document.querySelector('#nx'), pid)));
        const adv = await waitFor(page, id => document.body.dataset.puzzle && document.body.dataset.puzzle !== id, 4000, pid);
        check(dev, 'puzzle: with Auto on, the next puzzle comes after Back (the advance is not lost)', adv);
        await page.evaluate(() => { window.__ct.PREF.auto = false; });
        // Flip in a drill: it lasts across its puzzles, and a new drill (another page) starts in its own orientation
        await waitFor(page, () => window.__tb && window.__tb.inputOn, 15000);
        const meOf = () => page.evaluate(() => { const p = window.__ct.PZ.byId(document.body.dataset.puzzle), c = p.fen.split(' ')[1]; return { id: p.id, me: c === 'w' ? 'b' : 'w', orient: window.__tb.orient, moves: p.moves }; });
        const q0 = await meOf();
        await barClick(page, '#view .topbar .flip', { tap: phone });
        await sleep(page, 700);
        const q1 = await meOf();
        for (let i = 1; i < q1.moves.length; i += 2) { await waitFor(page, () => window.__tb.inputOn, 10000); await playUci(page, q1.moves[i]); await sleep(page, 300); if (await page.$('#nx')) break; }
        await waitFor(page, () => !!document.querySelector('#nx'), 10000); await page.click('#nx');
        await waitFor(page, id => document.body.dataset.puzzle !== id && window.__tb && window.__tb.inputOn, 15000, q1.id);
        const q2 = await meOf();
        check(dev, 'flip: in a drill the next puzzle comes turned too', q0.orient === q0.me && q1.orient !== q1.me && q2.id !== q1.id && q2.orient !== q2.me, JSON.stringify({ q0, q1: q1.orient, q2: [q2.id, q2.me, q2.orient] }));
        await go(page, 'train', 1000); await go(page, 'tr-tactics', 1200); await page.click('[data-act="mix"]'); // (the drill keeps the address it was started from)
        await page.waitForFunction(() => document.body.dataset.puzzle && window.__tb && window.__tb.inputOn, null, { timeout: 60000 });
        const q3 = await meOf();
        check(dev, 'flip: leaving the drill turns it back (a new drill in its own orientation)', q3.orient === q3.me, JSON.stringify(q3));
      }

      /* ---------- 5. Flip on the game review ---------- */
      if (want('flip')) {
        const rid = await page.evaluate(() => window.__ct.S.games[0].rid);
        await go(page, 'game-' + rid + '-full', 2500); await page.click('#rv-start'); await sleep(page, 1500);
        await page.evaluate(() => document.querySelector('#rv-next:not([hidden])')?.click()); await sleep(page, 1200); // a key moment: its badge on the board
        if (phone) { // the review's move list tapped back and forth: no flicker
          await openRvMore(page); // (on a phone the move list is under More)
          await page.evaluate(() => { const m = document.querySelector('#mv'), top = (document.querySelector('#view .topbar')?.offsetHeight || 0) + (document.querySelector('#view .boardwrap')?.offsetHeight || 0); window.scrollTo(0, m.getBoundingClientRect().top + scrollY - top - 20); }); await sleep(page, 500);
          const nmv = await page.evaluate(() => document.querySelectorAll('#mv button').length), taps = [3, 8, 2, 10, 5, 12].map(x => Math.min(x, nmv));
          const n0 = art.length; await watch(page, '#mv', true);
          for (const i of taps) { await page.tap(`#mv button[data-i="${i}"]`); await sleep(page, 650); }
          const w = await unwatch(page);
          check(dev, `flicker: 6 move taps in the review: the same board, no external <use>, no sprite or image request, no missing piece, the move list still on screen (the page keeps it: scroll ${w.dy}), layout shift ${w.ls} (${w.lsAll} with the taps')`, w.same && w.ext === 0 && art.length === n0 && w.missing === 0 && w.moved <= 2 && w.ls < 0.01, JSON.stringify({ ...w, req: art.slice(n0) }));
          await page.evaluate(() => document.querySelector('#rv-next:not([hidden])')?.click()); await sleep(page, 1000);
        }
        const badgeSq = () => page.evaluate(() => { const b = document.querySelector('#b .rvbadge'); if (!b) return null; const q = b.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2; for (const r of document.querySelectorAll('#b rect[data-square]')) { const a = r.getBoundingClientRect(); if (x >= a.left && x <= a.right && y >= a.top && y <= a.bottom) return r.dataset.square; } return '?'; });
        const evSide = () => page.evaluate(() => ({ flip: document.querySelector('#view .rvwrap').classList.contains('rvflip'), orient: window.__tb.orient }));
        const e0 = await evSide();
        const r0 = await a1At(page, '#view'), fs = await flipBtnSt(page), s0 = await badgeSq();
        await barClick(page, '#view .topbar .flip', { tap: phone });
        await sleep(page, 800);
        const r1 = await a1At(page, '#view');
        const s1 = await badgeSq(), e1 = await evSide();
        check(dev, 'flip: the review\'s eval bar turns with the board (White\'s part on White\'s side)', e0.flip === (e0.orient === 'b') && e1.flip === (e1.orient === 'b') && e0.flip !== e1.flip, JSON.stringify({ e0, e1 }));
        check(dev, 'flip: the review\'s board turns, its badge stays on its square', fs && fs.shown && turned(r0, r1) && s0 !== '?' && s0 === s1, JSON.stringify({ fs, r0, r1, s0, s1 }));
        await page.evaluate(() => window.scrollTo(0, 0)); if (!phone && en) await shot(page, 'flip-review-computer');
        if (!phone) { await page.keyboard.press('f'); await sleep(page, 800); const r2 = await a1At(page, '#view'); check(dev, 'flip: F turns the review back', turned(r1, r2), JSON.stringify({ r1, r2 })); }
      }

      if (!en) { const t = await visibleEnglish(page, ign, '#view'); check(dev, 'no English on the screen after the round trips', !t.some(x => /Analy[sz]e from here/.test(x)), t.slice(0, 3).join(' | ')); }
      check(dev, 'no console errors', errs.list.length === 0, [...new Set(errs.list)].slice(0, 3).join(' | '));
    } catch (e) { check(dev, 'ran without crashing', false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `analyzehere-crash-${dev}`).catch(() => {}); }
    await close();
  }

  /* ---------- steppers keep the page where it is (phone 390x844, English) ---------- */
  if (want('steppers') && (!only || only.includes('phone-en'))) {
    const dev = 'phone-en';
    const { page, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser });
    const errs = errors(page);
    // scroll the stepper into view, press ▶ three times: the page stays put (a few px) and the stepper stays in view
    // (a stepper in the fixed bottom bar is always in view: the page is scrolled to its end first, where a shrinking page would jump)
    const stepper = async (name, sel, btn, { bar = false, mayFit = false } = {}) => { // mayFit: the target may be in view with the page at its top, so there is nothing to scroll
      const has = await waitFor(page, s => !!document.querySelector(s), 8000, sel);
      if (!has) return check(dev, `stepper: ${name}`, false, `no ${sel}`);
      // in view = below the sticky top bar and board (as a finger sees it), above the bottom bar
      if (bar) await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      else { await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 500); } // (a phone's review pins the board at 60% while the panel is scrolled down: measure and scroll from the top, with the board at full size)
      if (!bar) await page.evaluate(s => { const top = (document.querySelector('#view .topbar')?.offsetHeight || 0) + (document.querySelector('#view .boardwrap')?.offsetHeight || 0); window.scrollTo(0, document.querySelector(s).getBoundingClientRect().top + window.scrollY - top - 24); }, sel);
      await sleep(page, 600);
      const y0 = await page.evaluate(() => window.scrollY);
      for (let i = 0; i < 3; i++) { await page.tap(btn); await sleep(page, 800); }
      const r = await page.evaluate(([s, bar]) => { const b = document.querySelector(s).getBoundingClientRect(), bw = document.querySelector('#view .boardwrap')?.getBoundingClientRect(); return { y: window.scrollY, inView: b.top >= (bar || !bw ? 0 : bw.bottom - 2) && b.bottom <= innerHeight }; }, [sel, bar]);
      check(dev, `stepper: ${name} ▶ x3 keeps the page (scrollY ${y0} -> ${r.y})`, Math.abs(r.y - y0) <= 4 && r.inView && (bar || mayFit || y0 > 0), JSON.stringify({ y0, ...r }));
    };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
      // the line page's trap (a screenshot: Yugoslav 8.Bc4 Qb6)
      const tp = await page.evaluate(() => { for (const T of __ct.activeTrees()) { const P = T.P.find(P => P.trap); if (P) return `${T.line}-${P.id}`; } return null; });
      if (tp) { await go(page, tp, 1500); await page.evaluate(() => { const d = document.querySelector('#lmore'); if (d) d.open = true; }); /* the trap sits behind "More" */ await sleep(page, 500); await stepper('the line page\'s trap', '#trap .demo', '#trap .demo .dn'); }
      else check(dev, 'stepper: a line with a trap', false, 'none found');
      // a lesson's shown line (a course step)
      await go(page, 'lesson-cvancura', 1800);
      await stepper('a lesson step\'s line', '#demo .demo', '#demo .demo .dn');
      // the game review's step-through
      const rid = await page.evaluate(() => window.__ct.S.games[0].rid);
      await go(page, 'game-' + rid + '-full', 2500); await page.click('#rv-start'); await sleep(page, 1500);
      await stepper('the game review step-through', '#nextm', '#nextm', { bar: true });
      // a key moment's line in the review (the same step-through as the trap's)
      await page.evaluate(() => document.querySelector('#rv-next:not([hidden])')?.click()); await sleep(page, 1200);
      if (await page.evaluate(() => { const b = document.querySelector('#rv-line'); return !!b && !b.hidden; })) { await barClick(page, '#rv-line', { tap: true }); await sleep(page, 800); await stepper('a key moment\'s line in the review (the ▶ under the board steps it: finding 14)', '#rv-linebox .demo', '#nextm', { mayFit: true }); }
      else console.log('  (no key moment with a line in the first game: that check is skipped)');
      // a master game
      await go(page, 'model-0', 2000);
      await stepper('a master game', '#fwd', '#fwd', { bar: true });
      check(dev, 'steppers: no console errors', errs.list.length === 0, [...new Set(errs.list)].slice(0, 3).join(' | '));
    } catch (e) { check(dev, 'steppers ran without crashing', false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, 'analyzehere-crash-steppers').catch(() => {}); }
    await close();
  }

  console.table(rows);
  if (fails.length) console.log('FAILED:\n' + fails.join('\n'));
  return fails.length;
}
