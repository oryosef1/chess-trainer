// Opening sparring v2 (docs/specs/2026-12-18-sparring.md, acceptance tests 11-18 and 20), with the private backup (CT_BACKUP) in memory mode.
// phone-en runs every flow; computer and Hebrew run the screens (picker, a round, a slip, a play-out verdict, the summary) and the no-English sweep.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/spar.mjs      (CT_ONLY=phone-en,phone-he picks devices)
// Shots: e2e/shots/spar-picker-*, spar-group-*, spar-round-phone, spar-slip-phone, spar-playout-phone, spar-verdict-*, spar-summary-*.
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, startBlock, planBlock, alapinOn } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (!m) return 'illegal';
  if (m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: m.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);
const plyOf = fen => { const f = fen.split(' '); return (parseInt(f[5], 10) - 1) * 2 + (f[1] === 'b' ? 1 : 0); };
const posOf = fen => fen.split(' ').slice(0, 3).join(' ');
const uciOf = m => m.from + m.to + (m.promotion || '');
const HE = /[֐-׿]/;
const tap = async (page, sel, phone) => { await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(page, 200); if (phone) await page.tap(sel); else await page.click(sel); };
const sparState = page => page.evaluate(() => { const s = window.__ct.spar; return s ? { scope: s.scope, fmt: s.fmt, round: s.round, total: s.total, target: s.target, done: !!s.done } : null; });

// Plays the current round's line to its end: his moves are the target's (a wrong legal move at his move number slipAt).
// -> { slip: { card, lapses0, lapses1, arrow, why } | null }
async function playLine(page, { slipAt = -1, onSlip = null } = {}) {
  let mine = 0; const out = { slip: null };
  for (let guard = 0; guard < 120; guard++) {
    const st = await page.evaluate(() => ({ input: !!(window.__tb && window.__tb.inputOn), fen: window.__tb && window.__tb.fen(), end: !!document.querySelector('#playon') || (!!document.querySelector('#act #nx')), cont: !!document.querySelector('#cont'), t: window.__ct.spar && window.__ct.spar.target }));
    if (st.end) return out;
    if (st.cont) { await page.click('#cont'); await sleep(page, 500); if (out.slip && out.slip.under === undefined) out.slip.under = await page.evaluate(() => ((document.querySelector('#msg')?.textContent || '') + (document.querySelector('#why')?.textContent || '')).trim()); continue; }
    if (!st.input) { await sleep(page, 150); continue; }
    const ply = plyOf(st.fen), right = st.t.moves.split(' ')[ply];
    if (mine === slipAt) {
      const c = new Chess(st.fen), bad = c.moves({ verbose: true }).filter(m => m.san !== right && !m.captured && !/[+#]/.test(m.san)).sort((a, b) => (a.san < b.san ? -1 : 1))[0];
      const card = await page.evaluate(([pos, san, tk]) => { const T = window.__ct.TREES[tk], id = window.__ct.CD.cardIdAt(window.__ct.regOf(T), pos, san), c = window.__ct.cardsOf(T)[id]; return { id, lapses: c ? c.lapses || 0 : null }; }, [posOf(st.fen), right, st.t.tree]);
      await playUci(page, uciOf(bad)); await waitFor(page, () => !!document.querySelector('#cont'), 8000); await sleep(page, 300);
      const seen = await page.evaluate(() => ({ arrow: !!document.querySelector('#b .ar-good'), why: document.querySelector('#why')?.innerText || '', msg: document.querySelector('#msg')?.textContent || '' }));
      const l1 = await page.evaluate(([id, tk]) => { const c = window.__ct.cardsOf(window.__ct.TREES[tk])[id]; return c ? c.lapses || 0 : null; }, [card.id, st.t.tree]);
      out.slip = { card: card.id, lapses0: card.lapses, lapses1: l1, arrow: seen.arrow, why: seen.why, msg: seen.msg, right, played: bad.san };
      if (onSlip) await onSlip(out.slip);
      mine++; continue;
    }
    await playUci(page, uciOf(new Chess(st.fen).move(right))); await sleep(page, 350);
    mine++;
  }
  throw new Error('the line did not end');
}
// his play-out moves: the first legal move by SAN order (it makes mistakes); the engine's replies seeded the same way (__ct.fixedReply)
async function playOutMoves(page, n) {
  let done = 0;
  for (let k = 0; k < n; k++) {
    const ok = await waitFor(page, () => document.body.dataset.poReady === '1' || !!document.querySelector('#spverdict') || /stopped/.test(document.querySelector('#msg')?.className || ''), 150000);
    if (!ok) throw new Error('the play-out did not come back to his move');
    if (await page.$('#spverdict')) break;
    const fen = await page.evaluate(() => window.__tb.fen()), c = new Chess(fen);
    const m = c.moves({ verbose: true }).sort((a, b) => (a.san < b.san ? -1 : 1))[0]; c.move(m);
    const r = c.isGameOver() ? null : c.moves({ verbose: true }).sort((a, b) => (a.san < b.san ? -1 : 1))[0];
    await page.evaluate(u => { window.__ct.fixedReply = u ? [u] : []; }, r ? uciOf(r) : null);
    await playUci(page, uciOf(m)); done++;
    await sleep(page, 300);
  }
  return done;
}
const watchChecking = page => page.evaluate(() => { window.__sawChecking = false; window.__sawBar = false; const o = new MutationObserver(() => { const m = document.querySelector('#msg'); if (m && /Checking your move|Only move, well found/.test(m.textContent)) window.__sawChecking = true; if (document.querySelector('#evw, #undo, [data-lv]')) window.__sawBar = true; }); o.observe(document.body, { subtree: true, childList: true, characterData: true }); window.__chkObs = o; });

export async function spar({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('spar: CT_BACKUP is not set'); return 1; }
  const biniFile = join(tmpdir(), 'ct-spar-bini.json');
  { const d = JSON.parse(readFileSync(backup, 'utf8')); d.meta.ccUser = 'bi-p'; writeFileSync(biniFile, JSON.stringify(d)); }
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name.slice(0, 70), ok: ok ? 'yes' : 'NO', info: String(info).replace(/\n/g, ' | ').slice(0, 100) }); if (!ok) fails.push(`${dev} ${name}: ${String(info).replace(/\n/g, ' | ').slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).replace(/\n/g, ' | ').slice(0, 200)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const ign = opponentNames();
  const noEnglish = async (dev, where, page, root = 'body') => { const e = await visibleEnglish(page, ign, root); check(dev, `no English: ${where}`, e.length === 0, e.join(' | ')); };
  const parts = process.env.CT_SPAR ? process.env.CT_SPAR.split(',') : null; // CT_SPAR=main,plan,bini,screens runs just those parts
  const session = async ({ phone, lang, file = backup, part }, body) => {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`;
    if ((only && !only.includes(dev)) || (parts && !parts.includes(part))) return;
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    try { await openApp(page, 'today'); await loadBackup(page, file); await alapinOn(page); errs.clear(); await body(page, dev, phone, lang === 'en'); }
    catch (e) { check(dev, 'ran without crashing', false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `spar-crash-${dev}`).catch(() => {}); }
    check(dev, 'no console errors', errs.list.length === 0, [...new Set(errs.list)].slice(0, 3).join(' | '));
    await close();
  };
  // the picker: the first screen, the White Sicilian group
  const picker = async (page, dev, phone, en) => {
    const sfx = dev.replace('-en', '').replace('-he', '-he');
    await go(page, 'spar', 2500);
    const p = await page.evaluate(() => ({ fmt: document.querySelectorAll('[data-fmt]').length, all: !!document.querySelector('[data-sc="all"]'), trees: [...document.querySelectorAll('details.sptree')].map(d => ({ t: d.dataset.t, open: d.open })) }));
    // his 4 repertoire trees, the Open Sicilian (2026-12-22) right after White with 1.e4
    check(dev, '11. the first screen: the format toggle, Everything and 4 closed trees', p.fmt === 2 && p.all && p.trees.length === 4 && p.trees[0].t === 'white' && p.trees[1].t === 'najdorf' && p.trees.every(t => !t.open), JSON.stringify(p));
    if (phone) { const s = await noHorizontalScroll(page); check(dev, 'picker: no sideways scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
    await shot(page, `spar-picker-${sfx}`);
    if (!en) await noEnglish(dev, 'picker', page);
    // White, then its Sicilian group
    await page.evaluate(() => { document.querySelector('details.sptree[data-t="white"]').open = true; }); await sleep(page, 200);
    const gi = await page.evaluate(() => 'white-g' + window.__ct.SP.groupsOf(window.__ct.TREES.white).findIndex(g => /Sicilian/.test(g)));
    await page.evaluate(g => { const d = document.querySelector(`details[data-g="${g}"]`); d.open = true; d.querySelector('details.splearn').open = true; d.scrollIntoView({ block: 'start' }); }, gi); await sleep(page, 300);
    const g = await page.evaluate(g => { const d = document.querySelector(`details[data-g="${g}"]`); return { learned: [...d.querySelectorAll(':scope > .list > button[data-sc*="-p-"]')].length, toLearn: d.querySelector('details.splearn summary').textContent.trim(), learnBtns: d.querySelectorAll('[data-learn]').length, train: /Train\b/.test(d.innerText) }; }, gi);
    check(dev, '11. White → Sicilian: 7 learned rows and "12 lines to learn"', g.learned === 7 && (en ? g.toLearn === '12 lines to learn' : /12/.test(g.toLearn) && HE.test(g.toLearn)) && g.learnBtns === 12, JSON.stringify(g));
    check(dev, '19. an unlearned line offers Learn this line, then spar it, never Train', g.learnBtns === 12 && !g.train);
    if (phone) { const s = await noHorizontalScroll(page); check(dev, 'group: no sideways scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
    await shot(page, `spar-group-${sfx}`);
    if (!en) await noEnglish(dev, 'the group open', page);
    return gi;
  };

  /* ---------- phone, English: every flow ---------- */
  await session({ phone: true, lang: 'en', part: 'main' }, async (page, dev, phone) => {
    const lf0 = await page.evaluate(() => JSON.stringify(window.__ct.S.meta.learnFirst || []));
    const gi = await picker(page, dev, phone, true);
    // 11. the group row in Recall: every target begins 1.e4 c5 2.c3
    await page.click('[data-fmt="recall"]'); await sleep(page, 200);
    await page.evaluate(g => document.querySelector(`button[data-sc="${g}"]`).click(), gi); await sleep(page, 1500);
    const q = await page.evaluate(() => { const s = window.__ct.spar; return { fmt: s.fmt, scope: s.scope, total: s.total, q: s.sess.queue.map(t => ({ id: t.P.id, moves: t.P.moves, sp: t.startPly })) }; });
    check(dev, '11. the group row starts Recall on that group', q.fmt === 'recall' && q.scope === gi && q.total === 10, JSON.stringify({ fmt: q.fmt, scope: q.scope, total: q.total }));
    check(dev, '11. every target begins 1.e4 c5 2.c3 (1.e4 set, he is asked 2.c3)', q.q.every(t => t.moves.startsWith('e4 c5 c3') && t.sp === 1), JSON.stringify(q.q.slice(0, 3)));
    check(dev, '11. no target twice before every one has come once', new Set(q.q.slice(0, 7).map(t => t.id)).size === 7, q.q.map(t => t.id).join(','));
    const prompt = await page.textContent('#prompt');
    check(dev, '11. the prompt lists the set-up moves', /^After 1\.e4: play your line\.$/.test(prompt), prompt);

    // 13 + 15. a Recall session on one line (2 rounds): a slip in the first, clean in the second; the summary; Again: the slipped lines
    await page.evaluate(() => window.__ct.S.meta.spar && (window.__ct.S.meta.spar.last = { scope: 'white', fmt: 'recall' }));
    await go(page, 'spar-white-p-w-al-d5', 1500);
    let st = await sparState(page);
    check(dev, '17. #spar-white-p-w-al-d5 starts that line at once, in the remembered format', st && st.scope === 'white-p-w-al-d5' && st.fmt === 'recall' && st.total === 2 && st.target.id === 'w-al-d5', JSON.stringify(st));
    const xp0 = await page.evaluate(() => (window.__ct.S.meta.xp || {}).total || 0);
    const r1 = await playLine(page, { slipAt: 1, onSlip: async () => { await shot(page, 'spar-slip-phone'); } });
    const s1 = r1.slip;
    check(dev, '13. "Play it and go on" takes the red message and the reason away with it', s1 && s1.under === '', s1 && s1.under);
    check(dev, '13. a wrong move shows the green arrow and the reason', !!s1 && s1.arrow && /Not .+\. Your line: .+\./.test(s1.msg) && s1.why.length > 20, JSON.stringify(s1));
    check(dev, "13. that card's lapses go up by exactly 1", !!s1 && s1.lapses0 != null && s1.lapses1 === s1.lapses0 + 1, JSON.stringify(s1 && { a: s1.lapses0, b: s1.lapses1 }));
    let msg = await page.textContent('#msg');
    check(dev, '13. the line ends with its slips, its name and the plan', /^1 slip · /.test(msg) && /The plan from here/.test(await page.textContent('#why')), msg);
    await page.click('#nx'); await sleep(page, 900);
    await shot(page, 'spar-round-phone');
    await playLine(page);
    msg = await page.textContent('#msg');
    check(dev, '13. playing the target\'s moves ends "Clean" with the plan', /^Clean · /.test(msg) && /The plan from here/.test(await page.textContent('#why')), msg);
    await page.click('#nx'); await sleep(page, 1200);
    const sum = await page.evaluate(() => ({ rows: [...document.querySelectorAll('#sprows [data-r]')].map(r => r.innerText.replace(/\n/g, ' / ')), head: document.querySelector('.hero h2')?.textContent, again: !!document.querySelector('#spslip'), log: (window.__ct.S.meta.spar.log || []).slice(-1)[0], scopes: window.__ct.daily().sparScopes || [], xp: (window.__ct.S.meta.xp || {}).total || 0, lines: window.__ct.S.meta.spar.lines['w-al-d5'] }));
    check(dev, '15. the summary rows match the session', sum.rows.length === 2 && /Slip: 3\.\S+ \(you played 3\.\S+\)/.test(sum.rows[0]) && /Clean/.test(sum.rows[1]) && sum.head === '1 of 2 lines clean', JSON.stringify(sum.rows) + ' ' + sum.head);
    check(dev, '15. XP is added (3 per clean line)', sum.xp === xp0 + 3, `${xp0} -> ${sum.xp}`);
    check(dev, '15. S.meta.spar.log and daily().sparScopes hold the session', sum.log && sum.log.scope === 'white-p-w-al-d5' && sum.log.lines === 2 && sum.log.clean === 1 && sum.scopes.includes('white-p-w-al-d5'), JSON.stringify(sum.log) + ' ' + JSON.stringify(sum.scopes));
    check(dev, "15. the line's own record", sum.lines && sum.lines.n === 2 && sum.lines.clean === 1 && sum.lines.slips === 0, JSON.stringify(sum.lines));
    await page.click('#sprows [data-r="0"]'); await sleep(page, 900);
    check(dev, '15. tapping a row shows that slip on a small board', await page.evaluate(() => !document.querySelector('#spshow').hidden && !!document.querySelector('#spshow .ar-good') && !!document.querySelector('#spshow .ar-bad')));
    await shot(page, 'spar-summary-phone');
    await page.click('#spslip'); await sleep(page, 1500);
    st = await sparState(page);
    check(dev, '15. Again: the slipped lines replays exactly those (Recall)', st && st.fmt === 'recall' && st.total === 1 && st.target.id === 'w-al-d5', JSON.stringify(st));

    // 14. Spar on one line: the line, then 10 moves against "Like your opponents"
    await page.evaluate(() => { window.__ct.S.meta.spar.last = { scope: 'white', fmt: 'spar' }; });
    await go(page, 'spar-white-p-w-al-nf6', 1500);
    st = await sparState(page);
    check(dev, '14. a Spar session of one line is 2 rounds', st && st.fmt === 'spar' && st.total === 2 && st.target.id === 'w-al-nf6', JSON.stringify(st));
    await playLine(page);
    check(dev, '14. at the line end: Play on', !!(await page.$('#playon')));
    await watchChecking(page);
    await page.click('#playon');
    await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
    const po = await page.evaluate(() => ({ count: document.querySelector('#pocount')?.textContent, bar: !!document.querySelector('#evw'), undo: !!document.querySelector('#undo'), chips: !!document.querySelector('[data-lv]'), btns: [...document.querySelectorAll('#actions button')].map(b => b.textContent) }));
    check(dev, '14. the play-out: no eval bar, no chips, no Undo; the only button is Stop here', !po.bar && !po.undo && !po.chips && po.btns.join() === 'Stop here', JSON.stringify(po));
    check(dev, '14. "Move 1 of 10 · like your opponents"', po.count === 'Move 1 of 10 · like your opponents', po.count);
    await shot(page, 'spar-playout-phone');
    const played = await playOutMoves(page, 10);
    await waitFor(page, () => !!document.querySelector('#spverdict'), 240000);
    await waitFor(page, () => !!document.querySelector('#b .ar-bad'), 8000); // the worst move's position is drawn after the panel
    const v = await page.evaluate(() => { const s = window.__ct.spar.sess, r = s.rounds[s.i]; return { msg: document.querySelector('#msg')?.textContent, worst: document.querySelector('#spworst')?.innerText || '', vs: r.verdict && { sentence: r.verdict.sentence, myMoves: r.verdict.myMoves, mistakes: r.verdict.mistakes.map(e => e.text), top: r.verdict.mistakes.slice().sort((a, b) => b.loss - a.loss)[0] }, arrows: !!document.querySelector('#b .ar-bad') && !!document.querySelector('#b .ar-good'), saw: window.__sawChecking, bar: window.__sawBar, btns: [...document.querySelectorAll('#act button')].map(b => b.id), stopShown: getComputedStyle(document.querySelector('#actions')).display !== 'none' }; });
    check(dev, '14. 10 moves were played', played === 10 && v.vs && v.vs.myMoves === 10, JSON.stringify({ played, my: v.vs && v.vs.myMoves }));
    check(dev, '14. "Checking your move…" never appears, nor the eval bar or Undo', !v.saw && !v.bar, JSON.stringify({ saw: v.saw, bar: v.bar }));
    check(dev, '14. the verdict names his mistakes', v.vs && v.msg === v.vs.sentence && /mistake/.test(v.msg) && v.vs.mistakes.length > 0, v.msg);
    check(dev, '14. the worst move (after its recheck) on the board with red and green arrows, and why', v.vs && v.vs.top && v.worst.includes(v.vs.top.text) && /\(red\) instead of .+ \(green\)/.test(v.worst) && v.arrows, JSON.stringify({ top: v.vs && v.vs.top && v.vs.top.text, arrows: v.arrows }) + ' ' + v.worst.slice(0, 80));
    check(dev, '14. the buttons: Keep playing, Analyse, Next line (and no Stop here)', v.btns.includes('spkeep') && v.btns.includes('spana') && v.btns.includes('nx') && !v.stopShown, v.btns.join() + ' stop shown: ' + v.stopShown);
    await page.evaluate(() => document.querySelector('#spverdict').scrollIntoView({ block: 'center' })); await sleep(page, 300);
    await shot(page, 'spar-verdict-phone');
    // Analyse: the whole game from move 1, at the worst move, the opening panel names the opening; Back returns here
    const want = await page.evaluate(() => { const s = window.__ct.spar.sess, r = s.rounds[s.i], w = r.verdict.mistakes.slice().sort((a, b) => b.loss - a.loss)[0]; return { ply: r.record.startPly + w.i + 1, n: r.ucis.length + r.record.plies.length }; });
    await page.click('#spana');
    await waitFor(page, () => location.hash === '#analysis' && document.querySelectorAll('#mv button').length > 10, 30000); await sleep(page, 2500);
    const an = await page.evaluate(() => ({ first: document.querySelector('#mv button')?.textContent.trim(), n: document.querySelectorAll('#mv button').length, cur: +(document.querySelector('#mv .cur')?.dataset.i || -1), opening: document.querySelector('#opening')?.innerText || '' }));
    check(dev, '14. Analyse: the move list starts at 1.e4, the whole game', /^1\.\s*e4/.test(an.first) && an.n === want.n, JSON.stringify(an));
    check(dev, '14. Analyse: at the worst move\'s ply', an.cur === want.ply, `${an.cur} vs ${want.ply}`);
    check(dev, '14. Analyse: the opening panel names the opening', /Sicilian/.test(an.opening), an.opening);
    await page.click('.topbar .x'); await sleep(page, 2000);
    check(dev, '14. Back returns to the sparring verdict', await page.evaluate(() => location.hash === '#spar' && !!document.querySelector('#spverdict') && !!document.querySelector('#nx')), await page.evaluate(() => location.hash));
    // Keep playing goes past move 10 (on the restored screen it is not offered: back to the live one by a new session is not needed here)
    await go(page, 'spar-white-p-w-al-nf6', 1500);
    await playLine(page); await page.click('#playon');
    await playOutMoves(page, 10);
    await waitFor(page, () => !!document.querySelector('#spkeep'), 240000);
    await page.click('#spkeep');
    await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
    const k11 = await page.textContent('#pocount');
    await playOutMoves(page, 1);
    await waitFor(page, () => document.body.dataset.poReady === '1' || !!document.querySelector('#spverdict'), 150000);
    if (await page.$('#exit')) await page.click('#exit');
    await waitFor(page, () => !!document.querySelector('#spverdict') || /stopped/i.test(document.querySelector('#prompt')?.textContent || ''), 240000);
    const my2 = await page.evaluate(() => { const s = window.__ct.spar.sess; return s.rounds[s.i].verdict && s.rounds[s.i].verdict.myMoves; });
    check(dev, '14. Keep playing goes past move 10', /^Move 11 · like your opponents$/.test(k11) && my2 >= 11, `${k11} · ${my2} moves`);
    // round 2: stopped at once is not a play-out
    const xp1 = await page.evaluate(() => (window.__ct.S.meta.xp || {}).total || 0);
    await page.click('#nx'); await sleep(page, 900);
    await playLine(page); await page.click('#playon');
    await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
    await page.click('#exit'); await sleep(page, 800);
    await page.click('#nx'); await sleep(page, 1200);
    const sum2 = await page.evaluate(() => ({ head: document.querySelector('.hero h2')?.textContent, rows: [...document.querySelectorAll('#sprows [data-r]')].map(r => r.innerText.replace(/\n/g, ' / ')), mist: window.__ct.spar.sess.rounds.map(r => r.verdict ? r.verdict.mistakes.length : null), xp: (window.__ct.S.meta.xp || {}).total || 0 }));
    const good = sum2.mist.filter(m => m === 0).length;
    check(dev, '15. the Spar summary: lines clean · the play-outs, one row per line', sum2.rows.length === 2 && /^2 of 2 lines clean · /.test(sum2.head) && sum2.rows.every(r => /mistake|Not played out/.test(r)), JSON.stringify(sum2));
    check(dev, '15. XP: 3 per clean line, 5 per play-out without a mistake', sum2.xp === xp1 + 6 + 5 * good, `${xp1} -> ${sum2.xp}`);

    const lf1 = await page.evaluate(() => JSON.stringify(window.__ct.S.meta.learnFirst || []));
    check(dev, '12. S.meta.learnFirst is never changed by any sparring step (sessions)', lf0 === lf1, `${lf0} -> ${lf1}`);
  });

  /* ---------- phone, English: learn, then spar (12) and the links (17) ---------- */
  await session({ phone: true, lang: 'en', part: 'learn' }, async (page, dev) => {
    const lf0 = await page.evaluate(() => JSON.stringify(window.__ct.S.meta.learnFirst || []));
    let st;
    // 12. Learn this line, then spar it: the Dragon "Main line" group, ad-nc3 (ad-start, ad-nf3, ad-trunk, ad-nc3: 6 new moves)
    await go(page, 'openings', 800); await go(page, 'spar', 2000);
    await page.evaluate(() => { const t = document.querySelector('details.sptree[data-t="dragon"]'); t.open = true; const g = t.querySelector('details[data-g="dragon-g1"]'); g.open = true; g.querySelector('details.splearn').open = true; }); await sleep(page, 300);
    const lrow = await page.evaluate(() => document.querySelector('[data-un="ad-nc3"]')?.innerText || '');
    const lbtn = await page.evaluate(() => document.querySelector('[data-learn="ad-nc3"]')?.textContent || '');
    check(dev, '12. "Learn this line, then spar it" says "6 new moves"', /6 new moves/.test(lrow) && lbtn === 'Learn this line, then spar it', lrow + ' / ' + lbtn);
    const nc3 = 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6'.split(' ');
    await page.click('[data-learn="ad-nc3"]'); await sleep(page, 1200);
    const learned = [];
    for (let i = 0, t0 = Date.now(); i < 1500 && Date.now() - t0 < 600000; i++) {
      const s = await page.evaluate(() => ({ spar: !!(window.__ct.spar && window.__ct.spar.target && window.__ct.spar.target.id === 'ad-nc3' && !window.__ct.spar.done && location.hash.startsWith('#spar')), learned: ['ad-start', 'ad-nf3', 'ad-trunk', 'ad-nc3'].filter(id => window.__ct.S.deck['k-' + id]), input: !!(window.__tb && window.__tb.inputOn), fen: window.__tb && window.__tb.fen() }));
      learned.splice(0, learned.length, ...s.learned);
      if (s.spar && s.learned.length === 4) break;
      // his move first (an answered question keeps its Continue on screen while the board waits); then the learn flow's buttons, clicked in the page
      if (s.input && s.fen.split(' ')[1] === 'b') { // only on his own turn, once the board has settled (the flow plays White's moves by itself)
        await sleep(page, 300);
        // from memory, the start of the line plays itself up to its first new move of his (piece(): newFirst), while the board can still take input
        const again = await page.evaluate(() => { const t = document.querySelector('.topbar .tt b')?.textContent, P = window.__ct.TREES.dragon.P.find(p => p.name === t); let nf = P ? P.from : 0; while (P && nf % 2 !== 1) nf++; return { input: !!(window.__tb && window.__tb.inputOn), fen: window.__tb && window.__tb.fen(), memory: /memory/i.test(document.querySelector('#phase')?.textContent || ''), nf }; });
        const ply = plyOf(s.fen), san = nc3[ply];
        if (again.input && again.fen === s.fen && san && (!again.memory || ply >= again.nf)) { await playUci(page, uciOf(new Chess(s.fen).move(san))); await sleep(page, 450); continue; }
      }
      const btn = await page.evaluate(() => {
        const qn = document.querySelector('#qnext'); if (qn) { qn.click(); qn.remove(); return 'qnext'; } // (it stays on screen after its click)
        const q = [...document.querySelectorAll('#qopts button:not([disabled])')]; if (q.length) { q[0].click(); return 'qopt'; }
        for (const id of ['#go2', '#nx']) if (document.querySelector(id)) { document.querySelector(id).click(); return id; }
        return null;
      });
      if (btn) { await sleep(page, 400); continue; }
      await sleep(page, 250);
    }
    st = await sparState(page);
    if (!(st && st.target.id === 'ad-nc3')) { await shot(page, 'spar-learn-debug'); console.log('learn flow stopped at: ' + (await page.evaluate(() => (document.querySelector('#view')?.innerText || '').slice(0, 400))).replace(/\n/g, ' / ')); }
    check(dev, '12. it runs the learn flow for ad-start → ad-nc3, then 2 Spar rounds of ad-nc3', learned.length === 4 && st && st.fmt === 'spar' && st.total === 2 && st.target.id === 'ad-nc3' && st.scope === 'dragon-p-ad-nc3', JSON.stringify({ learned, st }));
    // with the Dragon cards due, the button still offers the line and starts it
    await go(page, 'openings', 800);
    const nDue = await page.evaluate(() => { const T = window.__ct.TREES.dragon, m = window.__ct.cardsOf(T), today = window.__ct.nowCtx().today; for (const c of Object.values(m)) { c.due = today; delete c.at; } return window.__ct.treeDue(T).length; });
    await go(page, 'openings', 600); await go(page, 'spar', 1800);
    await page.evaluate(() => { const t = document.querySelector('details.sptree[data-t="dragon"]'); t.open = true; const g = t.querySelector('details[data-g="dragon-g1"]'); g.open = true; g.querySelector('details.splearn').open = true; }); await sleep(page, 300);
    // (ad-bb3, 7.Bc4 O-O 8.Bb3 a5: the next main line after ad-nc3; it was ad-bc4 before the Dragon's 7.Bc4 lines were renamed in 4f39f2e)
    const fix = await page.evaluate(() => document.querySelector('[data-learn="ad-bb3"]')?.textContent || '');
    check(dev, `12. with ${nDue} Dragon moves due the button still offers the line`, nDue > 0 && fix === 'Learn this line, then spar it', fix);
    await page.click('[data-learn="ad-bb3"]'); await sleep(page, 1500);
    check(dev, '12. it teaches that line', await page.evaluate(() => !!document.querySelector('.panel.bs') && !document.querySelector('.lblock') && !/Opening moves/.test(document.querySelector('.topbar')?.textContent || '')), await page.evaluate(() => document.querySelector('.topbar')?.textContent || ''));
    // 17. links: #spar-dragon-g1; the tree screen's group Spar button; the line screen's Spar it
    await page.evaluate(() => { const T = window.__ct.TREES.dragon, m = window.__ct.cardsOf(T); for (const c of Object.values(m)) c.due = '2099-01-01'; });
    await go(page, 'spar-dragon-g1', 1800);
    st = await sparState(page);
    check(dev, '17. #spar-dragon-g1 starts that group', st && st.scope === 'dragon-g1' && st.target.id === 'ad-nc3', JSON.stringify(st));
    await go(page, 'white', 2000);
    const gb = await page.evaluate(() => { const gi = window.__ct.SP.groupsOf(window.__ct.TREES.white).findIndex(g => /Sicilian/.test(g)), b = document.querySelector(`[data-spar="white-g${gi}"]`); if (!b) return null; const d = b.closest('details'), before = d.open; b.click(); return { id: b.dataset.spar, before, after: d.open, n: document.querySelectorAll('[data-spar]').length }; });
    await sleep(page, 1800);
    st = await sparState(page);
    check(dev, "17. the tree screen's group Spar button starts its group", !!gb && st && st.scope === gb.id && /^#spar/.test(await page.evaluate(() => location.hash)), JSON.stringify({ gb, st }));
    check(dev, '17. its tap does not open or close the group', !!gb && gb.before === gb.after, JSON.stringify(gb));
    await go(page, 'whiteline-w-al-d6', 1800);
    await page.click('#sparit'); await sleep(page, 1800);
    st = await sparState(page);
    check(dev, "17. the line screen's Spar it starts its line", st && st.scope === 'white-p-w-al-d6' && st.target.id === 'w-al-d6', JSON.stringify(st));
    const lf1 = await page.evaluate(() => JSON.stringify(window.__ct.S.meta.learnFirst || []));
    check(dev, '12. S.meta.learnFirst is never changed by any sparring step', lf0 === lf1, `${lf0} -> ${lf1}`);
  });

  /* ---------- phone, English: the day plan (16) ---------- */
  await session({ phone: true, lang: 'en', part: 'plan' }, async (page, dev) => {
    // no weak spot this week, nothing due: the Openings block holds the sparring entry
    await page.evaluate(() => { const c = window.__ct; c.forceSpots([]); c.S.meta.focus = null; const d = c.daily(); d.spar = 0; d.sparScopes = []; for (const T of c.activeTrees()) for (const x of Object.values(c.cardsOf(T))) x.due = '2099-01-01'; for (const x of Object.values(c.S.deck)) if (x.kind === 'sur') x.due = '2099-01-01'; c.S.meta.dayHours = 5; });
    await go(page, 'train', 800); await go(page, 'today', 2500); // (the address must change, or Today is not drawn again)
    const row = await planBlock(page, 'openings') || [];   // (the plan behind Today's Openings)
    const si = row.findIndex(e => e.id === 'spar'), ni = row.findIndex(e => e.id === 'new');
    check(dev, '16. the Openings part holds the sparring entry before New moves', si >= 0 && row[si].planned > 0 && (ni < 0 || si < ni), JSON.stringify(row));
    await shot(page, 'spar-plan-phone');
    await startBlock(page, 'openings'); await sleep(page, 1800);
    let st = await sparState(page);
    check(dev, '16. a tap starts a Spar session of 3 lines', st && st.fmt === 'spar' && st.total === 3, JSON.stringify(st));
    // the op: weak spot becomes the sparring must-do; the plain entry is hidden
    await page.evaluate(() => { window.__ct.forceSpots([{ key: 'op:white:e4 c5', n: 12, sc: 0.42 }]); window.__ct.S.meta.focus = null; });
    await go(page, 'train', 800); await go(page, 'today', 2500); // (the address must change, or Today is not drawn again)
    const t = await planBlock(page, 'openings') || [];
    const label = await page.evaluate(() => window.__ct.focusSpots().find(s => s.key === 'op:white:e4 c5')?.task.label || '');
    check(dev, '16. the must-do: "White with 1.e4: spar your lines after 1.e4 c5"', t.some(e => e.must) && label === 'White with 1.e4: spar your lines after 1.e4 c5', JSON.stringify([t, label]));
    check(dev, '16. the plain sparring entry is hidden', !t.some(e => e.id === 'spar' && e.planned > 0), JSON.stringify(t));
    // grading one White card does not mark it done; finishing the Sicilian session does
    const one = await page.evaluate(() => { const c = window.__ct, T = c.TREES.white, m = c.cardsOf(T), id = Object.keys(m)[0]; m[id].last = Date.now(); const x = c.focusSpots().find(s => s.key === 'op:white:e4 c5'); return { done: c.focusDone(x), scope: x.task.scopeId, spar: x.task.spar }; });
    check(dev, '16. grading one White card does not mark the must-do done', one.spar && one.done === 0, JSON.stringify(one));
    await startBlock(page, 'openings'); await sleep(page, 1800);
    st = await sparState(page);
    check(dev, '16. the must-do starts a Spar session of the Sicilian group', st && st.fmt === 'spar' && st.scope === one.scope && st.total === 3, JSON.stringify(st));
    for (let r = 0; r < 3; r++) {
      await playLine(page); await page.click('#playon');
      await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
      await page.click('#exit'); await sleep(page, 700); await page.click('#nx'); await sleep(page, 1200);
    }
    const after = await page.evaluate(() => { const c = window.__ct, x = c.focusSpots().find(s => s.key === 'op:white:e4 c5'); return { done: c.focusDone(x), scopes: c.daily().sparScopes, spar: c.daily().spar }; });
    check(dev, '16. finishing the Sicilian session marks it done (and counts as the day\'s sparring)', after.done === 1 && after.spar === 1, JSON.stringify(after));
    await go(page, 'train', 800); await go(page, 'today', 2500); // (the address must change, or Today is not drawn again)
    const t2 = await planBlock(page, 'openings') || [];
    check(dev, '16. the must-do is done: it is not planned again', !t2.some(e => e.must && e.planned > 0), JSON.stringify(t2));
  });

  /* ---------- phone, English: the second profile (18) ---------- */
  await session({ phone: true, lang: 'en', file: biniFile, part: 'bini' }, async (page, dev) => {
    await go(page, 'spar', 2000);
    const trees = await page.evaluate(() => [...document.querySelectorAll('details.sptree')].map(d => ({ t: d.dataset.t, name: d.querySelector('summary b').textContent, groups: [...d.querySelectorAll('details[data-g] > summary b')].map(b => b.textContent) })));
    const w = trees.find(x => x.t === 'white'), d = trees.find(x => x.t === 'd');
    check(dev, "18. the second profile's picker lists its trees and groups", trees.length === 3 && w && w.groups.includes('Against the Sicilian (2.Nf3)') && d && d.name === 'Grunfeld and the rest' && d.groups.length >= 5, JSON.stringify(trees.map(x => [x.t, x.name, x.groups.length])));
    // learn two Grünfeld lines in memory, then a Recall session on his Grünfeld
    const got = await page.evaluate(() => { const c = window.__ct, T = c.TREES.d, P = T.P.find(p => p.requires.length === 1 && T.P.find(q => q.id === p.requires[0]).requires.length === 0); const chain = c.learnChain(T, P); for (const Q of chain) c.S.deck['k-' + Q.id] = { id: 'k-' + Q.id, kind: 'caro2', piece: Q.id, due: '2099-01-01', step: 0, reps: 1, lapses: 0, learnedAt: Date.now() - 864e5 }; c.ensureCards(); return chain.map(Q => Q.id); });
    await page.evaluate(() => { window.__ct.S.meta.spar = { last: { scope: 'd', fmt: 'recall' }, lines: {}, log: [] }; });
    await go(page, 'spar-d', 1500);
    const st = await sparState(page);
    check(dev, "18. a Recall session runs on his Grünfeld", st && st.scope === 'd' && st.fmt === 'recall' && st.total >= 1, JSON.stringify({ got, st }));
    for (let r = 0; r < (st ? st.total : 0); r++) { await playLine(page); await page.click('#nx'); await sleep(page, 1200); }
    const end = await page.evaluate(() => document.querySelector('.hero h2')?.textContent || '');
    check(dev, "18. ...to its summary", new RegExp(`^${st && st.total} of ${st && st.total} lines clean$`).test(end), end);
  });

  /* ---------- a check that cannot be made: every move shown is neither a slip nor a clean line ---------- */
  await session({ phone: true, lang: 'en', part: 'slow' }, async (page, dev) => {
    await page.evaluate(() => { window.__ct.retrySearch = async () => { throw new Error('dead'); }; window.__ct.S.meta.spar = { lines: { 'w-al-d5': { n: 4, clean: 3, at: 1, slips: 1 } }, log: [], last: { scope: 'white', fmt: 'recall' } }; });
    const xp0 = await page.evaluate(() => (window.__ct.S.meta.xp || {}).total || 0);
    await go(page, 'spar-white-p-w-al-d5', 1500);
    const ends = [];
    for (let r = 0; r < 2; r++) {
      for (let guard = 0; guard < 60; guard++) {
        if (await page.$('#act #nx')) break;
        if (await page.$('#cont')) { await page.click('#cont'); await sleep(page, 700); continue; }
        if (await page.$('#checkshow')) { await page.click('#checkshow'); await sleep(page, 500); continue; }
        const st = await page.evaluate(() => ({ input: !!(window.__tb && window.__tb.inputOn), fen: window.__tb && window.__tb.fen(), t: window.__ct.spar && window.__ct.spar.target }));
        if (!st.input) { await sleep(page, 200); continue; }
        const right = st.t.moves.split(' ')[plyOf(st.fen)];
        const bad = new Chess(st.fen).moves({ verbose: true }).filter(m => m.san !== right && !m.captured && !/[+#]/.test(m.san)).sort((a, b) => (a.san < b.san ? -1 : 1))[0];
        await playUci(page, uciOf(bad)); await sleep(page, 800);
      }
      ends.push(await page.textContent('#msg'));
      await page.click('#nx'); await sleep(page, 1200);
    }
    const sum = await page.evaluate(() => ({ head: document.querySelector('.hero h2')?.textContent || '', body: document.body.innerText, tags: [...document.querySelectorAll('#sprows .tag')].map(t => t.textContent), line: window.__ct.S.meta.spar.lines['w-al-d5'], log: window.__ct.S.meta.spar.log.slice(-1)[0], xp: (window.__ct.S.meta.xp || {}).total || 0 }));
    check(dev, 'shown moves: the line ends saying so, not "Clean"', ends.length === 2 && ends.every(m => /moves? shown · /.test(m) && !/Clean/.test(m)), ends.join(' | '));
    check(dev, 'shown moves: the summary calls nothing clean or from memory', sum.head === '2 lines with moves shown' && sum.tags.length === 2 && sum.tags.every(t => /shown/.test(t)) && !/from memory|lines? clean/.test(sum.body), sum.head + ' ' + sum.tags.join());
    check(dev, "shown moves: the line's record is as it was, no XP", JSON.stringify(sum.line) === JSON.stringify({ n: 4, clean: 3, at: 1, slips: 1 }) && sum.xp === xp0 && sum.log.clean === 0 && sum.log.shown === 2, JSON.stringify([sum.line, sum.log, sum.xp - xp0]));
    await shot(page, 'spar-shown-phone');
  });

  /* ---------- a line with a slip and a move shown counts as a slip: only a line with no slip is said to count neither way ---------- */
  for (const lang of ['en', 'he']) await session({ phone: true, lang, part: 'slow' }, async (page, dev, phone, en) => {
    await page.evaluate(() => { window.__ct.S.meta.spar = { lines: {}, log: [], last: { scope: 'white', fmt: 'recall' } }; });
    await go(page, 'spar-white-p-w-al-d5', 1500);
    const ends = [];
    // at his first moves of each round: 'slip' (the engine judges a poor move) or 'shown' (no engine: "Show me"); then the line's moves
    for (const plan of [['slip', 'shown'], ['shown']]) {
      let mine = 0;
      for (let guard = 0; guard < 200; guard++) {
        if (await page.$('#act #nx')) break;
        if (await page.$('#cont')) { await page.click('#cont'); await sleep(page, 700); continue; }
        if (await page.$('#checkshow')) { await page.click('#checkshow'); await sleep(page, 500); continue; }
        const st = await page.evaluate(() => ({ input: !!(window.__tb && window.__tb.inputOn), fen: window.__tb && window.__tb.fen(), t: window.__ct.spar && window.__ct.spar.target }));
        if (!st.input) { await sleep(page, 200); continue; }
        const right = st.t.moves.split(' ')[plyOf(st.fen)], how = plan[mine++];
        if (!how) { await playUci(page, uciOf(new Chess(st.fen).move(right))); await sleep(page, 350); continue; }
        const bad = new Chess(st.fen).moves({ verbose: true }).filter(m => m.san !== right && !m.captured && !/[+#]/.test(m.san)).sort((a, b) => (a.san < b.san ? -1 : 1))[0];
        await page.evaluate(dead => { if (dead) window.__ct.retrySearch = async () => { throw new Error('dead'); }; else delete window.__ct.retrySearch; }, how === 'shown');
        await playUci(page, uciOf(bad)); await waitFor(page, () => !!document.querySelector('#cont, #checkshow'), 20000);
      }
      ends.push(await page.textContent('#msg'));
      await page.click('#nx'); await sleep(page, 1200);
    }
    const sum = await page.evaluate(() => ({ head: document.querySelector('.hero h2')?.textContent || '', body: document.querySelector('#view').innerText, tags: [...document.querySelectorAll('#sprows .tag')].map(t => t.textContent), log: window.__ct.S.meta.spar.log.slice(-1)[0] }));
    check(dev, 'a slip and a shown move: the line is a slip, the other one only shown', sum.log.slips === 1 && sum.log.shown === 1 && sum.log.clean === 0 && (en ? /^1 slip · /.test(ends[0]) && /^One move shown · /.test(ends[1]) : ends.length === 2), JSON.stringify([sum.log, ends]));
    check(dev, '"counted neither way" is said of a line with no slip only', en ? sum.body.includes('A line with no slip, where a move was shown before yours could be checked, is counted neither way.') && !sum.body.includes('could be checked, the line is counted') : /וריאנט בלי מעידה/.test(sum.body), sum.body);
    if (en) check(dev, 'one judged line is said in the singular', sum.head === 'One line with a slip · One line with a move shown', sum.head);
    else await noEnglish(dev, 'the summary with a slip and a shown move', page, '.hero');
    await shot(page, `spar-mix-${dev}`);
  });

  /* ---------- the other devices: the screens, and no English in Hebrew ---------- */
  for (const [phone, lang] of [[false, 'en'], [true, 'he'], [false, 'he']]) await session({ phone, lang, part: 'screens' }, async (page, dev, ph, en) => {
    const sfx = (phone ? 'phone' : 'computer') + (en ? '' : '-he');
    await picker(page, dev, ph, en);
    if (!phone && !en) return; // computer-he: the picker and the group
    // a Recall round with a slip, then the summary
    await page.evaluate(() => { window.__ct.S.meta.spar = { ...(window.__ct.S.meta.spar || {}), last: { scope: 'white', fmt: 'recall' } }; });
    await go(page, 'spar-white-p-w-al-d5', 1500);
    await waitFor(page, () => !!(window.__tb && window.__tb.inputOn), 15000);
    if (!en) await noEnglish(dev, 'a round', page);
    const r1 = await playLine(page, { slipAt: 1, onSlip: async () => { if (!en) await noEnglish(dev, 'a slip', page); if (!en) await shot(page, `spar-slip-${sfx}`); } });
    check(dev, '13. the slip shows the arrow and the reason', !!r1.slip && r1.slip.arrow);
    if (!en) await noEnglish(dev, 'the line end', page);
    if (phone) await page.evaluate(() => { window.__ct.spar.sess.fmt = 'spar'; }); // the verdict too: the second round is Spar (2 moves, then Stop here)
    await page.click('#nx'); await sleep(page, 900);
    await playLine(page);
    if (phone && await page.$('#playon')) {
      await page.click('#playon'); await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
      await noEnglish(dev, 'the play-out', page);
      await playOutMoves(page, 2);
      await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
      await page.click('#exit');
      await waitFor(page, () => !!document.querySelector('#spverdict'), 240000);
      await page.evaluate(() => document.querySelector('#spverdict').scrollIntoView({ block: 'center' })); await sleep(page, 400);
      await shot(page, `spar-verdict-${sfx}`);
      await noEnglish(dev, 'the verdict', page);
      const s = await noHorizontalScroll(page); check(dev, 'verdict: no sideways scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`);
    }
    await page.click('#nx'); await sleep(page, 1200);
    check(dev, '15. the summary', await page.evaluate(() => document.querySelectorAll('#sprows [data-r]').length === 2));
    await page.click('#sprows [data-r="0"]'); await sleep(page, 900);
    await shot(page, `spar-summary-${sfx}`);
    if (!en) await noEnglish(dev, 'the summary', page);
    if (phone) { const s = await noHorizontalScroll(page); check(dev, 'summary: no sideways scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
  });

  console.table(rows.filter(r => r.ok !== 'yes').length ? rows.filter(r => r.ok !== 'yes') : rows.slice(-5));
  console.log(fails.length ? `spar: ${fails.length} failed\n` + fails.join('\n') : `spar: all ${rows.length} checks passed`);
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await spar({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
