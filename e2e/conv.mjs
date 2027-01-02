// Finishing a won game, Step A (docs/specs/2026-12-16-converting.md, e2e tests 8-12): the lesson, drill D (punish right, wrong, "Nothing" on a real punishment,
// a tempting and a plain control, a new-game item with "Checking...", the prefetch, a timeout), the hold goal (pass, fail with the floor and no Undo, a drop above the floor,
// a rook ending, the boss), the loose-piece line of the game review, Today's rows and the weak spot; phone and computer, English and Hebrew.
// Needs CT_BACKUP (the private backup). Shots: conv-lesson, pun-ask, pun-wrong, pun-control, hold-play, hold-fail, conv-review, conv-today (suffixed -phone / -computer) in e2e/shots/.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/conv.mjs      (CT_ONLY=phone-en,computer-he picks variants)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, hebrewSweep, planBlock } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const openReviewAt = async (page, rid, ply) => { await go(page, `game-${rid}-${ply + 1}`, 1500); await page.waitForSelector('#rv-coach .rvhead', { state: 'attached', timeout: 20000 }).catch(() => {}); await sleep(600); const m = await page.$('.rvmorefold:not([open]) > #rv-more'); if (m) { await m.evaluate(b => window.scrollBy(0, b.getBoundingClientRect().top - window.innerHeight * 0.7)); await sleep(300); await m.click(); await sleep(300); } }; // the review of one move: the coach box, with More opened (scrolled to just above the bottom bar first, as he would, as in e2e/threats.mjs: with the longer coach texts it sat under the phone's fixed bottom bar, and the board stays on top)
const text = page => page.evaluate(() => document.querySelector('#view')?.innerText || '');
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
const play = (page, from, to) => page.evaluate(([f, t]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t);
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: 'q' }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [from, to]);
const playUci = (page, u) => play(page, u.slice(0, 2), u.slice(2, 4));
async function leftover(page, where, sink, ign) { for (const s of await visibleEnglish(page, ign)) sink.push(`${where}: ${s}`); }
const asked = page => waitFor(page, () => !!document.body.dataset.pun && !!document.querySelector('#nothing'), 20000);
const answered = page => waitFor(page, () => !!document.querySelector('#nx'), 15000);

// the lesson, end to end: shows, finds (a wrong move first), picks (a wrong option first)
async function lesson(page, { shots = '', onStep = null } = {}) {
  await go(page, 'lesson-finish', 1500);
  await waitFor(page, () => !!document.querySelector('#cnext'), 60000);
  const seen = { find: 0, show: 0, pick: 0, demo: 0, wrongPick: false, wrongFind: false };
  for (let k = 0; k < 80; k++) {
    if (await page.$('#prac')) break;
    if (onStep) await onStep(k, page);
    if (await page.$('#qopts')) {
      seen.pick++;
      const btns = await page.$$('#qopts button');
      if (!seen.wrongPick && btns.length > 2) {
        const right = await page.evaluate(() => window.__ct.step.options.map(o => o.ok));
        const order = await page.$$eval('#qopts button', bs => bs.map(b => +b.dataset.k));
        const wrongAt = order.findIndex(kk => !right[kk]);
        if (wrongAt >= 0) { await btns[wrongAt].click(); await sleep(250); seen.wrongPick = /Not quite/.test(await text(page)); }
      }
      for (const b of await page.$$('#qopts button')) { if (await page.$eval('#cnext', e => !e.disabled)) break; await b.click(); await sleep(250); }
      await sleep(200); await page.click('#cnext'); await sleep(350); continue;
    }
    if (await page.$('#chint')) {
      seen.find++;
      const info = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'), st = window.__ct.step, c = new Chess(st.fen), m = c.move(st.accept[0]); const acc = st.accept.map(a => { const x = new Chess(st.fen).move(a); return x.from + x.to; }); return { good: m.from + m.to, wrong: new Chess(st.fen).moves({ verbose: true }).map(x => x.from + x.to).find(u => !acc.includes(u)) }; });
      if (!seen.wrongFind) { await playUci(page, info.wrong);
        // the reason arrives from the engine and takes the place of "X is not it" (a step with its own words is left, the next one is tried)
        seen.wrongFind = await page.waitForFunction(() => { const t = document.querySelector('#msg.bad')?.textContent || ''; return /Look again\./.test(t) && !/is not it/.test(t) && /[a-h][1-8]|O-O/.test(t); }, null, { timeout: 8000 }).then(() => true, () => false); }
      await playUci(page, info.good); await sleep(700);
    } else { seen.show++; if (await page.$('.demo')) seen.demo++; if (shots && seen.demo === 2 && !seen.shot) { seen.shot = true; await sleep(300); await shot(page, `conv-lesson-${shots}`); } }
    await page.click('#cnext'); await sleep(350);
  }
  return seen;
}

// ---- the dev helpers in the page ----
// items to ask, by name, built from his games (a punish item, one with a loose piece, a tempting control, a plain control, and a few more punish items)
async function prepare(page) {
  return page.evaluate(async () => {
    const C = await import('/js/conv.js'), ct = window.__ct, S = ct.S;
    await ct.ensureConvOk(); const P = ct.convPoolNow(), out = { ids: {} };
    const take = (name, it) => { if (it) { window.__e2e = window.__e2e || {}; window.__e2e[name] = it; out.ids[name] = it.id; } };
    const pun = P.punish.filter(x => ct.convRecSync(x));
    take('loose', pun.find(x => x.loose)); take('plain1', pun.find(x => !x.loose)); take('punA', pun.filter(x => !x.loose)[1] || pun[2]);
    take('punB', pun.filter(x => !x.loose)[2] || pun[3]); take('punC', pun.filter(x => !x.loose)[3] || pun[4]);
    for (const kind of ['t', 'p']) for (const c of P.byTempt[kind]) { const it = C.controlItem(c.g, c.ply); if (it && !!it.tempt === (kind === 't')) { take(kind === 't' ? 'tempt' : 'plainC', it); break; } }
    out.counts = { punish: P.punish.length, t: P.byTempt.t.length, p: P.byTempt.p.length, open: P.open.length };
    return out;
  });
}
const runList = (page, names) => page.evaluate(names => { const ct = window.__ct, list = names.map(n => window.__e2e[n]); ct.punRun({ list, title: 'Punish his mistake', close: 'tr-mine', again: () => {} }); }, names);
const recOf = (page, name) => page.evaluate(n => window.__ct.convRecSync(window.__e2e[n]), name);
const showMe = async page => { if (await page.$('#more')) { await page.click('#more'); await sleep(400); } };
const wrongMoveOf = (page, name) => page.evaluate(n => { const it = window.__e2e[n], rec = window.__ct.convRecSync(it), tb = window.__tb; const listed = new Set(rec.lines.map(l => l.uci.slice(0, 4)));
  const m = tb.chess.moves({ verbose: true }).find(x => !listed.has(x.from + x.to) && !(it.tempt && x.from + x.to === it.tempt.slice(0, 4))); return m.from + m.to + (m.promotion || ''); }, name);

// ---- the hold goal ----
const ready = page => waitFor(page, () => !!document.body.dataset.poReady, 40000);
// the engine's first move for the side to move, and its best reply seeded for the opponent (window.__ct.fixedReply), so the run is deterministic
const bestPlan = page => page.evaluate(async () => {
  const { search } = await import('/js/engine.js'), { Chess } = await import('/lib/chess.js'), tb = window.__tb, fen = tb.chess.fen();
  const mine = await search(fen, { nodes: 120000, multipv: 1 }), u = mine.l[0].pv[0], c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
  let rep = null; if (!c.isGameOver()) { const r2 = await search(c.fen(), { nodes: 120000, multipv: 1 }); rep = r2.l[0] && r2.l[0].pv[0]; }
  window.__ct.fixedReply = rep ? [rep] : []; return { u, over: c.isGameOver() };
});
async function startHold(page, k) {
  for (let tries = 0; tries < 3; tries++) { // the page can be slow on a loaded machine: set the hash again when the list is not there after 20 s
    await go(page, tries ? 'today' : 'convert', 600); await go(page, 'convert', 1200);
    if (await waitFor(page, k2 => !!document.querySelector(`[data-k="${k2}"]`), 20000, k)) break;
  }
  await page.click(`[data-k="${k}"]`);
  return waitFor(page, () => !!document.body.dataset.poReady && /You start at|אתה מתחיל/.test(document.querySelector('#holdinfo')?.textContent || ''), 40000);
}
// every legal move of the side to move, with its win chance for that side (MultiPV as wide as the engine allows)
const allMoves = page => page.evaluate(async () => {
  const { search } = await import('/js/engine.js'), { winFor } = await import('/js/core.js'), tb = window.__tb, fen = tb.chess.fen(), me = tb.chess.turn();
  const r = await search(fen, { nodes: 90000, multipv: 40 }); return r.l.map(l => ({ uci: l.pv[0], win: winFor(l, me) }));
});
// his chances after `uci` as the hold judges them: the search the app runs on his turn (120k nodes, MultiPV levelMpv(level()) in js/app.js)
const appWinAfter = (page, uci) => page.evaluate(async uci => {
  const { search } = await import('/js/engine.js'), { winFor } = await import('/js/core.js'), { Chess } = await import('/lib/chess.js'), SP = await import('/js/spar.js');
  const tb = window.__tb, me = tb.chess.turn(), c = new Chess(tb.chess.fen()); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
  const lv = window.__ct.S.meta.oppLevel || '1800', mpv = lv === 'full' ? 1 : lv === 'club' ? SP.MULTIPV : 5; // LEVELS: 1500, 1800 and 2100 have a window (MultiPV 5)
  const r = await search(c.fen(), { nodes: 120000, multipv: mpv }); return r.l.length ? winFor(r.l[0], me) : null;
}, uci);
export async function holdSection(page, { full, heavy, sfx, tag, check, scroll, he }) {
  const cands = await page.evaluate(() => window.__ct.convertCandidates().map((x, i) => ({ i, cp: x.cp, id: x.id })));
  const near = c => cands.slice().sort((a, b) => Math.abs(a.cp - c) - Math.abs(b.cp - c))[0];
  check(cands.length >= 3, tag('convert candidates: ' + cands.length));
  // the pass: the engine's first move ten times (three positions at +3, +4 and +5 on the computer; one elsewhere)
  for (const c of heavy ? [near(300), near(400), near(500)] : [near(400)]) {
    const before = await page.evaluate(() => (window.__ct.daily().convert || 0));
    check(await startHold(page, c.i), tag('the hold starts: ' + c.id));
    if (full && c === near(400) && !heavy) { await he('hold start'); }
    let ok = true;
    for (let k = 1; k <= 10 && ok; k++) {
      ok = await ready(page); if (!ok) break;
      const p = await bestPlan(page); await playUci(page, p.u); await sleep(300);
      if (k < 10) ok = await waitFor(page, k2 => new RegExp(`Move ${k2} of 10|מסע ${k2} מתוך 10`).test(document.querySelector('#holdinfo')?.textContent || ''), 40000, k);
    }
    const done = await waitFor(page, () => /kept the win for 10 moves/.test(document.querySelector('#msg')?.textContent || '') || /שמרת על הניצחון/.test(document.querySelector('#msg')?.textContent || ''), 40000);
    check(/Move 10 of 10|מסע 10 מתוך 10/.test(await page.evaluate(() => document.querySelector('#holdinfo')?.textContent || '')), tag('the info line says move 10 of 10 after the pass'));
    check(done, tag(`ten engine moves pass the hold at ${c.cp}: ${(await text(page)).slice(0, 160).replace(/\n/g, ' ')}`));
    const mains = await page.evaluate(() => [...document.querySelectorAll('#view button')].filter(b => b.checkVisibility() && !b.closest('.topbar') && (!b.className || b.classList.contains('acc'))).map(b => b.id || b.textContent.trim()));
    check(mains.join() === 'exit', tag(`one main button after the pass: ${mains.join(', ')}`));
    const after = await page.evaluate(id => ({ conv: (window.__ct.S.meta.converted || []).includes(id), n: (window.__ct.daily().convert || 0) }), c.id);
    check(after.conv && after.n === before + 1, tag(`a pass counts the position and the day: ${JSON.stringify(after)} (was ${before})`));
    if (full) { check(/Keep playing to finish it/.test(await text(page)), tag('the pass offers the second stage')); }
    await he('hold pass'); await scroll('hold pass');
  }
  // the fail: the worst move ends the attempt at once with the floor shown and no Undo
  const worst = near(400), convN = await page.evaluate(() => (window.__ct.S.meta.converted || []).length);
  check(await startHold(page, worst.i), tag('the hold starts for the fail'));
  check(await page.evaluate(() => !!document.querySelector('#exit.alt')), tag('Back is the quiet button while the position is being played'));
  await ready(page);
  const moves = await allMoves(page), w0 = moves[0].win;
  check(!(await page.$('#undo')) && !!(await page.$('#restart')), tag('no Undo in hold mode, Restart stays'));
  if (full) check(/There is no takeback/.test(await text(page)), tag('the hold says there is no takeback'));
  await playUci(page, moves[moves.length - 1].uci);
  check(await waitFor(page, () => /below the minimum of|מתחת למינימום/.test(document.querySelector('#msg')?.textContent || ''), 40000), tag('a blunder below the floor ends the attempt at once'));
  { const t = await text(page); if (full) check(/Your chances fell to \d+%, below the minimum of \d+%\. Your last move was /.test(t), tag('the fail shows the floor: ' + t.slice(0, 200).replace(/\n/g, ' ')));
    // why the move was bad, his line on the board, what was better, and the position before it again (practice: it does not count)
    const w = await page.evaluate(() => ({ boxes: [...document.querySelectorAll('#help .helpbox')].map(b => b.innerText), bad: !!document.querySelector('#demoBad .dn'), good: !!document.querySelector('#demoGood .dn'), moves: document.querySelector('#pmoves').textContent }));
    check(w.boxes.length === 2 && w.boxes[0].split('\n').filter(Boolean).length >= 2 && w.bad && w.good, tag('the fail says why the move is bad and what was better: ' + JSON.stringify(w).slice(0, 500)));
    if (full) { check(/doesn't work/.test(w.boxes[0]) && /was better/.test(w.boxes[1]), tag('its two headings: ' + w.boxes.join(' / ').slice(0, 300))); console.log('  hold fail: ' + w.boxes.join(' // ').replace(/\n+/g, ' | ')); }
    check(!(await page.$('#undo')), tag('still no Undo after the fail')); check((await page.evaluate(() => (window.__ct.S.meta.converted || []).length)) === convN, tag('a fail does not count'));
    await he('hold fail'); await scroll('hold fail'); if (full) { await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `hold-fail-${sfx}`); }
    await page.click('#holdretry'); await ready(page);
    const r = await page.evaluate(() => ({ help: document.querySelector('#help').innerText, info: document.querySelector('#holdinfo').textContent, moves: document.querySelectorAll('#restart[disabled]').length, turn: window.__tb.chess.turn() }));
    check(!r.help && r.moves === 1 && /practice|אימון/.test(r.info), tag('Go back: the position before the move, as practice: ' + JSON.stringify(r))); await he('hold retry');
    check((await page.evaluate(() => (window.__ct.S.meta.converted || []).length)) === convN, tag('nothing is counted by going back')); }
  void w0;
  // a drop of 8 or more that stays above the floor does not end it
  let cont = false;
  // only a start above 83% has the clamped floor of 75, so only there can a drop of 8 or more stay above it.
  // The app's own numbers decide (window.__ct.lastHold: its start, its floor and his chances after the move, from the search it runs then).
  // The wide MultiPV-40 estimate alone was off by up to 7 points on the lite engine (every e2e page runs lite since perf: no service worker,
  // a first visit), and even the app's own search repeated beforehand reads 2 to 4 points higher than the app's (a warm hash searches deeper).
  // The wide estimate also moves with what was searched before (the same move read 71 in one run and 67 in another), so its window is wide.
  // So: candidates are pre-checked with that search (appWinAfter), up to eight are played per position, every decision must follow the floor
  // alone, and one move must drop 8 or more by the app's numbers and still continue. The app reads 2 to 6 points above the pre-check, so the ones
  // tried first are those the pre-check puts at the floor itself (aimed 4 above it, every move tried dropped 5 to 7.9 on some runs).
  const tried = [];
  for (const c of cands.filter(x => x.cp >= 440).sort((x, y) => y.cp - x.cp).slice(0, 8)) { // (it stops at the first position that has one)
    if (cont) break;
    await startHold(page, c.i); await ready(page);
    const [start, floor] = ((await page.evaluate(() => document.querySelector('#holdinfo')?.textContent || '')).match(/\d+(?=%)/g) || []).map(Number);
    if (!(start - 8 >= floor)) continue;
    const ms = await allMoves(page), tgt = Math.min(floor + 1, start - 9), pool = [];
    for (const x of ms.filter(y => y.win >= floor - 10 && y.win <= start - 3).sort((a, b) => Math.abs(a.win - tgt) - Math.abs(b.win - tgt)).slice(0, 18)) {
      const v = await appWinAfter(page, x.uci); if (v !== null && v >= floor - 3 && v <= start - 6) pool.push({ ...x, v });
    }
    pool.sort((a, b) => Math.abs(a.v - tgt) - Math.abs(b.v - tgt));
    for (const [k, m] of pool.slice(0, 8).entries()) {
      if (k) { await startHold(page, c.i); await ready(page); }
      await page.evaluate(() => { delete window.__ct.lastHold; });
      await playUci(page, m.uci);
      await waitFor(page, () => !!window.__ct.lastHold, 40000);
      const H = await page.evaluate(() => window.__ct.lastHold || null);
      tried.push({ cp: c.cp, uci: m.uci, pre: Math.round(m.v), ...(H ? { w: H.w, floor: H.floor, start: Math.round(H.start), st: H.st } : { none: true }) });
      check(!!H && (H.st === 'fail') === (H.w < H.floor), tag('the hold decides by the floor alone: ' + JSON.stringify(H)));
      if (!H || H.st !== 'continue' || H.start - H.w < 8) continue;
      cont = await waitFor(page, () => /Move 1 of 10|מסע 1 מתוך/.test(document.querySelector('#holdinfo')?.textContent || ''), 40000);
      const t = await text(page);
      check(cont && !/below the minimum/.test(t), tag(`a drop of ${Math.round(H.start - H.w)} points above the floor (${H.floor}: ${H.w}% after ${m.uci}) continues: ${t.slice(0, 120).replace(/\n/g, ' ')}`));
      if (cont) { await ready(page); await he('hold play'); await scroll('hold play'); if (full) { await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `hold-play-${sfx}`); } }
      break;
    }
  }
  check(cont, tag('found a position with a move that drops 8 or more and stays above the floor: ' + JSON.stringify(tried)));
  // a rook-ending convert position starts as hold; the boss keeps its +6-or-mate goal
  const ri = await page.evaluate(async () => (await (await fetch('data/rookend.json')).json()).findIndex(x => x.goal === 'convert'));
  await go(page, `rookend-${ri}`, 1500);
  check(await waitFor(page, () => /You start at|אתה מתחיל/.test(document.querySelector('#holdinfo')?.textContent || ''), 40000), tag('a rook-ending convert position starts as the hold goal'));
  if (full) check(/Keep the win for 10 moves/.test(await text(page)) && !/Reach \+6 or mate/.test(await text(page)), tag('the rook ending says keep the win for 10 moves'));
  check((await page.textContent('#prompt')) === '', tag('the title says the goal: no second goal line under the board'));
  check(!(await page.$('#undo')), tag('no Undo in the rook ending')); await he('rook ending'); await scroll('rook ending');
  check(!/without dropping below|בלי לרדת מתחת/.test(await page.evaluate(() => document.querySelector('#view .note:not(#holdinfo)')?.textContent || '')), tag('the rook ending states the 10-move goal once, not again in the tips'));
  await go(page, 'boss', 1500);
  { const t = await text(page); if (/No boss today/.test(t)) console.log('conv: no boss today in this backup'); else { if (full) check(/Checkmate him or reach \+6 to win/.test(t), tag('the boss still says reach +6 or mate')); check(await waitFor(page, () => !!document.querySelector('#undo'), 40000), tag('the boss keeps Undo')); } }
}

// Drill D with an empty own pool (docs/specs/2026-12-16-converting.md, "Puzzle punishments")
async function puzzleSection(page, { full, sfx, tag, check, he, scroll }) {
  const SRC = /A position from another player's game|עמדה ממשחק של שחקן אחר|From your game|מהמשחק שלך/;
  await page.evaluate(async () => {
    const ct = window.__ct, S = ct.S; await ct.ensureConvOk();
    for (const id of Object.keys(S.deck)) if (id.startsWith('pun-')) delete S.deck[id];
    for (const k of Object.keys(localStorage)) if (k.startsWith('ctAt:') && k.includes(':pun:')) localStorage.removeItem(k); // (no session kept from the sections above)
    for (const it of ct.convPoolNow().punish) S.deck[it.id] = { id: it.id, kind: 'pun', gameId: it.gameId, ply: it.ply, due: '2099-01-01', step: 3, reps: 3, lapses: 0 };
    S.deck['l-finish'] = { id: 'l-finish', kind: 'lesson', lesson: 'finish', due: '2099-01-01', step: 1, reps: 1, lapses: 0 }; ct.daily().punNew = false; ct.daily().pun = 0;
  });
  await go(page, 'train', 600); await go(page, 'today', 2000);
  const offered = await page.evaluate(() => window.__ct.lastPlan.blocks.flatMap(b => b.entries).find(e => e.id === 'punnew')?.n || 0);
  check(offered > 0, tag('Today still offers new punishments with none of his own left: ' + offered));
  await go(page, 'pundrill', 1500);
  const seenAsked = [];
  for (let k = 0; k < 6; k++) {
    if (!check(await asked(page), tag(`puzzle fill: question ${k + 1} is asked (before it: ${JSON.stringify(seenAsked)}): ${(await text(page)).slice(0, 80).replace(/\n/g, ' ')}`))) return;
    await sleep(500);
    const it = await page.evaluate(() => { const x = window.__ct.asking, r = window.__ct.convRecSync(x); return { id: x.id, kind: x.kind, src: x.src || '', pid: x.pid || '', best: r.lines[0].uci }; });
    seenAsked.push(it);
    check(!SRC.test(await text(page)), tag(`the question does not say where the position is from (it would say whether there is a punishment): ${it.id}`));
    await he(`puzzle ask ${k}`); await scroll(`puzzle ask ${k}`);
    if (it.src === 'pz' && !seenAsked.shot) { seenAsked.shot = true; await shot(page, `pun-pz-ask-${sfx}`); }
    const miss = it.src === 'pz' && !seenAsked.missed; // the first puzzle position is answered "Nothing": it stays due
    if (miss) seenAsked.missed = it.id;
    if (it.kind === 'control' || miss) await page.click('#nothing'); else await playUci(page, it.best);
    check(await answered(page), tag('puzzle fill: answered ' + it.id)); await sleep(700);
    const small = await page.evaluate(() => document.querySelector('#bsmall')?.textContent || '');
    check(it.src === 'pz' ? /another player|שחקן אחר/.test(small) : /From your game|מהמשחק שלך/.test(small), tag(`after the answer it says where the position is from (${it.src || 'own'}): ${small}`));
    await he(`puzzle answer ${k}`); await scroll(`puzzle answer ${k}`);
    if (it.src === 'pz') it.kept = await page.evaluate(x => { const S = window.__ct.S, c = S.deck[x.id]; return { retired: !!(c && c.retired), card: !!c, seen: S.meta.puz.seen.includes(x.pid) }; }, it); // (asked here, at once: the reload below starts from the backup again)
    if (miss) { await page.evaluate(() => window.scrollTo(0, 0)); await sleep(1500); await shot(page, `pun-pz-wrong-${sfx}`); }
    if (k === 1) { // a reload keeps the session: the same next position
      await page.click('#nx'); check(await asked(page), tag('the third question')); const id = await page.evaluate(() => document.body.dataset.pun);
      await page.reload(); await page.waitForFunction(() => window.__boot === '', null, { timeout: 30000 }); await sleep(1500);
      if (await page.evaluate(() => !window.__ct?.asking)) await go(page, 'pundrill', 1500);
      check(await asked(page), tag('after a reload the drill asks again')); const id2 = await page.evaluate(() => document.body.dataset.pun);
      check(id2 === id, tag(`after a reload: the same position (${id} then ${id2})`));
      continue;
    }
    await page.click('#nx'); await sleep(900);
  }
  const pz = seenAsked.filter(x => x.src === 'pz'), ctl = seenAsked.filter(x => x.kind === 'control');
  check(pz.length === 4 && ctl.length === 2 && new Set(seenAsked.map(x => x.id)).size === 6, tag(`4 punishments from puzzles and 2 quiet positions from his games: ${JSON.stringify(seenAsked)}`));
  check(pz.every(x => /^pun-pz~[^-]+-1$/.test(x.id)), tag('puzzle ids: ' + pz.map(x => x.id).join(' ')));
  if (seenAsked.missed) { check(await asked(page), tag('the missed puzzle position comes back')); check(await page.evaluate(() => document.body.dataset.pun) === seenAsked.missed, tag('it is the missed one')); await playUci(page, pz[0].best); await answered(page); await sleep(400); await page.click('#nx'); await sleep(900); }
  check(pz.every(x => x.kept.card && x.kept.seen), tag('each puzzle position has a card and is a seen puzzle: ' + JSON.stringify(pz.map(x => x.kept))));
  check(pz.every(x => x.kept.retired === (x.id !== seenAsked.missed)), tag('a right one is not asked again, the missed one stays: ' + JSON.stringify(pz.map(x => [x.id, x.kept.retired]))));
  const next = await page.evaluate(() => window.__ct.punPick(6).map(x => x.id)), after = await page.evaluate(ids => ids.filter(x => window.__ct.S.deck[x.id]?.retired).map(x => x.id), pz);
  check(!next.some(id => after.includes(id)), tag('no puzzle position he got right comes again: ' + next.join(' ')));
  if (full) check(/of \d+ right/.test(await text(page)), tag('the puzzle session ends: ' + (await text(page)).slice(0, 80).replace(/\n/g, ' ')));
  await he('puzzle end'); await scroll('puzzle end');
}

export async function conv({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('conv: CT_BACKUP not set or not found, skipped'); return 0; }
  const failures = [], rows = [], englishLeft = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const ign = [...opponentNames()];
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const full = lang === 'en', heavy = name === 'computer-en';
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page), sfx = phone ? 'phone' : 'computer', t0 = Date.now(), tag = s => `${name}: ${s}`;
    const row = { variant: name };
    const he = async where => { if (lang === 'he') await leftover(page, `${name} ${where}`, englishLeft, ign); };
    const scroll = async where => { if (phone) { const s = await noHorizontalScroll(page); check(s.ok, tag(`horizontal scroll at ${where}: ${s.scrollWidth}>${s.clientWidth}`)); } };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      await page.evaluate(() => window.__ct.ensureConvOk());
      for (const n of await page.evaluate(() => [...new Set(window.__ct.S.games.map(g => String(g.opp || '').toLowerCase()).filter(Boolean))])) if (!ign.includes(n)) ign.push(n); // opponents of the backup are names, not English

      /* the lesson */
      const L = await lesson(page, { shots: full ? sfx : '', onStep: async k => { await he(`lesson step ${k}`); await scroll(`lesson step ${k}`); } });
      row.lesson = JSON.stringify(L);
      check(L.show >= 9 && L.pick >= 3 && L.find >= 8 && L.demo >= 8, tag(`the lesson has the five ideas with examples, finds and questions: ${JSON.stringify(L)}`));
      if (full) check(L.wrongPick && L.wrongFind, tag('wrong answers in the lesson are told'));
      await he('lesson summary'); await scroll('lesson summary');
      check(!!(await page.$('#prac')), tag('the lesson ends with the practice button'));
      if (full) check(/Practise: Punish his mistake/.test(await text(page)), tag('the practice button says so'));
      await page.click('#prac'); await sleep(1200);
      check(await waitFor(page, () => /pundrill/.test(location.hash), 15000), tag('the practice button opens drill D: ' + await page.evaluate(() => location.hash)));
      check(await page.evaluate(() => !!window.__ct.S.deck['l-finish']), tag('the lesson was saved as done'));
      await sleep(1500);

      /* drill D */
      const P = await prepare(page);
      row.pool = JSON.stringify(P.counts);
      check(P.counts.punish >= 15 && P.counts.t >= 30 && P.counts.p >= 30, tag('the pool: ' + JSON.stringify(P.counts)));
      const ids = P.ids; check(ids.loose && ids.plain1 && ids.punA && ids.tempt && ids.plainC, tag('the test items exist: ' + JSON.stringify(ids)));
      // right: the best move
      await runList(page, ['punA']);
      check(await asked(page), tag('drill D asks a question'));
      await he('drill D ask'); await scroll('drill D ask');
      if (full) { await shot(page, `pun-ask-${sfx}`); check(await page.$$eval('.ar-warn', e => e.length) >= 1, tag('his last move is an arrow')); check(/He just played .*Is there a punishment/.test(await text(page)), tag('the prompt')); check(/Nothing to punish/.test(await text(page)), tag('the Nothing button')); }
      const recA = await recOf(page, 'punA');
      await playUci(page, recA.lines[0].uci);
      check(await answered(page), tag('a right punishment is answered'));
      // a right answer is told what the move wins on the board (js/punwin.js proofSays)
      { const t = await text(page), msg = (await page.textContent('#msg')).replace(/\s+/g, ' ').trim(), fact = await page.evaluate(async () => {
          const P = await import('/js/punwin.js'), C = await import('/js/conv.js'), { T } = await import('/js/convtext.js'), ct = window.__ct, it = window.__e2e.punA;
          const g = ct.S.games.find(x => x.id === it.gameId), proof = C.punShown(g, it.ply, ct.convRecSync(it));
          return proof ? P.proofSays(T, window.__tbFen, proof, P.creditFor(g, it.ply)).right : null;
        }, await page.evaluate(async () => { const { fensOf } = await import('/js/core.js'), it = window.__e2e.punA; window.__tbFen = fensOf(window.__ct.S.games.find(x => x.id === it.gameId))[it.ply]; }));
        if (full) check(/Right/.test(msg) && !!fact && t.includes(fact) && !/punishes it|comes back/.test(t), tag(`right: ${t.slice(0, 200).replace(/\n/g, ' ')} (proof: ${fact})`)); }
      await he('drill D right'); await scroll('drill D right');
      await page.click('#nx'); await sleep(900);
      // wrong, on a piece he left loose: the answer with what it wins, the cost, the line on the board; then it comes back
      await runList(page, ['loose']);
      await asked(page);
      const rating0 = await page.evaluate(() => window.__ct.punState().rating);
      await playUci(page, await wrongMoveOf(page, 'loose'));
      check(await answered(page), tag('a wrong move is answered')); await sleep(800); await showMe(page);
      { const t = await text(page);
        if (full) {
          check(/Not this/.test(t) && /The punishment: \S+\. It (wins|is|forces) |His last move left the .* on [a-h][1-8] loose: /.test(t), tag('wrong: the answer and what it wins: ' + t.slice(0, 200).replace(/\n/g, ' ')));
          check(/In the game you played .*: your chances fell from \d+% to \d+%/.test(t), tag('wrong: the cost of his move'));
          check(/comes back at the end/.test(t), tag('wrong: says it comes back'));
        }
        check(!!(await page.$('.demo')), tag('wrong: the best line is on the board')); }
      const rating1 = await page.evaluate(() => window.__ct.punState().rating); check(rating1 < rating0, tag(`the rating fell (${rating0} to ${rating1})`));
      await he('drill D wrong'); await scroll('drill D wrong'); if (full) { await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `pun-wrong-${sfx}`); }
      await page.click('#nx'); await sleep(1100);
      check(await asked(page), tag('the miss comes back at the end as an ordinary question'));
      { const r = await recOf(page, 'loose'); await playUci(page, r.lines[0].uci); check(await answered(page), tag('the replay is answered')); }
      check(await page.evaluate(() => window.__ct.punState().rating) === rating1, tag('the replay does not move the rating'));
      await page.click('#nx'); await sleep(900); await he('drill D end');
      check(/of 1 right/.test(await text(page)) || /1/.test(await text(page)), tag('the session ends: ' + (await text(page)).slice(0, 60).replace(/\n/g, ' ')));
      // "Nothing to punish" on a real punishment costs more (K x 1.5)
      { const ex = await page.evaluate(async () => { const ct = window.__ct, it = window.__e2e.punB, D = ct.punState(), { drillRate } = await import('/js/bc.js'), { convRating } = await import('/js/conv.js');
          return { r: D.rating, games: D.games, exp15: drillRate(D.rating, D.games, convRating(it), false, 1.5), exp1: drillRate(D.rating, D.games, convRating(it), false, 1) }; });
        await runList(page, ['punB']); await asked(page); await page.click('#nothing'); await answered(page); await showMe(page);
        const t = await text(page), r2 = await page.evaluate(() => window.__ct.punState().rating);
        if (full) check(/Not this/.test(t) && /The punishment: \S+\. It (wins|is|forces) /.test(t), tag('Nothing on a punishment: ' + t.slice(0, 120).replace(/\n/g, ' ')));
        check(r2 === ex.exp15 && ex.exp15 < ex.exp1, tag(`Nothing on a punishment costs K x 1.5: ${ex.r} to ${r2}, expected ${ex.exp15} (plain wrong ${ex.exp1})`));
        await he('drill D nothing'); await scroll('drill D nothing'); }
      // controls: a tempting one right by the button, wrong by the capture; a plain one right by the button and by a move
      await runList(page, ['tempt']); await asked(page);
      await page.click('#nothing'); check(await answered(page), tag('Nothing on a control is answered')); await sleep(800); await showMe(page);
      { const t = await text(page);
        if (full) { check(/Right/.test(t) && /There was nothing to punish/.test(t), tag('control right: ' + t.slice(0, 160).replace(/\n/g, ' ')));
          check(/looks tempting, but it does not pay/.test(t) && /takes (his|your)/.test(t) && /would drop your chances from \d+% to \d+%/.test(t), tag('control right: the tempting capture and why it fails: ' + t.slice(0, 400).replace(/\n/g, ' ')));
          check(/His last move was not a mistake: your chances stayed about the same/.test(t), tag('control right: his last move was not a mistake')); }
        await he('control right'); await scroll('control right'); if (full) { await page.evaluate(() => window.scrollTo(0, 0)); await sleep(2400); await shot(page, `pun-control-${sfx}`); } }
      await page.click('#nx'); await sleep(900);
      await runList(page, ['tempt']); await asked(page);
      { const u = await page.evaluate(() => window.__e2e.tempt.tempt); await playUci(page, u); check(await answered(page), tag('the tempting capture is answered'));
        check(await waitFor(page, () => !!document.querySelector('#why > .lead') && /[a-h][1-8]/.test(document.querySelector('#why > .lead').textContent), 30000), tag('the tempting capture: why it is wrong is said without "Show me"'));
        await showMe(page);
        const t = await text(page); if (full) check(/is the tempting capture, and it is not the move/.test(t) && /looks tempting, but it does not pay/.test(t), tag('control wrong by the capture: ' + t.slice(0, 200).replace(/\n/g, ' ')));
        await he('control wrong'); await scroll('control wrong'); }
      await page.click('#nx'); await sleep(1000); // the miss comes back
      await runList(page, ['plainC']); await asked(page);
      await page.click('#nothing'); check(await answered(page), tag('Nothing on a plain control is answered'));
      if (full) check(/There was nothing to punish/.test(await text(page)), tag('plain control right by the button'));
      await page.click('#nx'); await sleep(900);
      await runList(page, ['plainC']); await asked(page);
      { const r = await recOf(page, 'plainC'); await playUci(page, r.lines[0].uci); check(await answered(page), tag('plain control: a sound move is answered'));
        if (full) check(/is a sound move/.test(await text(page)), tag('plain control right by a move')); }
      await page.click('#nx'); await sleep(700);

      /* a game the file has not seen: checked before it is shown, the next one while he solves; one that cannot be used never appears */
      const live = await page.evaluate(async () => {
        const ct = window.__ct, C = await import('/js/conv.js'), { legalCount } = C, ok = await ct.ensureConvOk(), P = ct.convPoolNow(), { fensOf, winFor } = await import('/js/core.js');
        const cpOf = (w, me) => { const x = Math.max(0.5, Math.min(99.5, w)), cp = -Math.log(2 / ((x - 50) / 50 + 1) - 1) / 0.00368208; return me === 'w' ? cp : -cp; };
        const fakes = [];
        for (const it of P.punish) {
          const rec = ok.items[it.id]; if (!rec || fakes.length >= 5) continue;
          const g = ct.S.byId[it.gameId], me = g.color, mk = rec.lines.map((l, i) => ({ t: 'c', v: Math.round(cpOf(l.win, me)), pv: i ? [l.uci] : (l.pv || [l.uci]) }));
          const lines = mk.map(l => ({ uci: l.pv[0], win: Math.round(winFor(l, me) * 10) / 10 })); lines[0].pv = mk[0].pv;
          const aft = g.ev[it.ply + 1], v = C.recordOk(it, { top: lines[0].win, lines }, { legalN: legalCount(fensOf(g)[it.ply]), mineWin: aft && aft.l.length ? winFor(aft.l[0], me) : null });
          if (v.ok) fakes.push({ it, mk, rec });
        }
        window.__fakes = fakes; fakes.forEach((f, i) => { window.__e2e['live' + (i + 1)] = f.it; });
        return fakes.map(f => f.it.id);
      });
      check(live.length === 5, tag('five punish items to test the live path: ' + live.length));
      if (live.length === 5) {
        await page.evaluate(async () => {
          const ct = window.__ct, ok = await ct.ensureConvOk(); ct.convCalls = [];
          for (const f of window.__fakes) { delete ok.items[f.it.id]; ok.cov.delete(f.it.gameId); }
          ct.convSearchFn = async fen => { ct.convCalls.push(fen); await new Promise(r => setTimeout(r, 1200)); const cur = window.__fakes[ct.convCalls.length - 1]; return { b: null, l: cur.mk }; };
        });
        await runList(page, ['live1', 'live2']);
        check(await waitFor(page, () => /Checking|בודק/.test(document.querySelector('#msg')?.textContent || ''), 5000), tag('a new game shows Checking…'));
        if (full) check(/The engine is getting the position ready/.test(await text(page)), tag('Checking… says what happens'));
        check(await page.evaluate(() => !document.querySelector('#view .board') && document.querySelector('.topbar .cnt')?.textContent === '1 / 2'), tag('no position is shown before it is checked'));
        await he('checking');
        check(await asked(page), tag('the live item is asked after the search'));
        const calls0 = await page.evaluate(() => window.__ct.convCalls.length); check(calls0 === 2, tag('the next item is searched while he solves this one: ' + calls0));
        const rec = await page.evaluate(() => window.__ct.convRecSync(window.__e2e.live1)); check(!!rec && !!(await page.evaluate(() => window.__ct.S.meta.convOk[window.__e2e.live1.id])), tag('the live record is stored once in S.meta.convOk'));
        await playUci(page, rec.lines[0].uci); await answered(page); await sleep(500);
                await page.click('#nx'); await sleep(300);
        check(await waitFor(page, () => !!document.body.dataset.pun, 8000), tag('the second live item is asked'));
      }
      // the second one fails the check (no move stands out): it is never shown, another takes its place and the count stays
      await page.evaluate(async () => {
        const ct = window.__ct, { fensOf } = await import('/js/core.js'), fen = f => fensOf(ct.S.byId[f.it.gameId])[f.it.ply];
        const [, , a, b] = window.__fakes;
        ct.convSearchFn = async p => { await new Promise(r => setTimeout(r, 300)); return { b: null, l: p === fen(b) ? b.mk.map(l => ({ t: 'c', v: 0, pv: l.pv })) : p === fen(a) ? a.mk : [] }; };
      });
      await runList(page, ['live3', 'live4']);
      check(await asked(page), tag('the first of the pair is asked'));
      { await sleep(1200); // (the next one has been checked by now, and failed)
        const r = await recOf(page, 'live3'); await playUci(page, r.lines[0].uci); await answered(page); await sleep(400);
        await page.click('#nx'); await sleep(900);
        const st = await page.evaluate(() => ({ cnt: document.querySelector('.topbar .cnt')?.textContent, id: document.body.dataset.pun, bad: window.__e2e.live4.id, asked: !!document.querySelector('#nothing') }));
        check(st.asked && st.cnt === '2 / 2' && st.id !== st.bad, tag('a position that fails the check is replaced, the count stays: ' + JSON.stringify(st))); }
      // a timeout: the search never answers, so after the limit a position that is ready takes its place; nothing is recorded
      await page.evaluate(() => { const ct = window.__ct; ct.convTimeout = 700; ct.convSearchFn = () => new Promise(() => {}); });
      await runList(page, ['live5']);
      check(await waitFor(page, () => /Checking|בודק/.test(document.querySelector('#msg')?.textContent || ''), 5000), tag('the slow item shows Checking…'));
      check(await asked(page), tag('after the limit another position is asked'));
      { const st = await page.evaluate(() => ({ cnt: document.querySelector('.topbar .cnt')?.textContent, other: document.body.dataset.pun !== window.__e2e.live5.id, stored: !!window.__ct.S.meta.convOk && !!window.__ct.S.meta.convOk[window.__e2e.live5.id], bad: (window.__ct.S.meta.convBad || []).includes(window.__e2e.live5.id) }));
        check(st.cnt === '1 / 1' && st.other && !st.stored && !st.bad, tag('the slow one is not shown and not recorded: ' + JSON.stringify(st))); await he('timeout'); }
      await page.evaluate(() => { const ct = window.__ct; delete ct.convSearchFn; delete ct.convTimeout; });

      /* the hold goal */
      await holdSection(page, { full, heavy, sfx, tag, check, scroll, he, errs });

      /* the game review: the loose-piece line on a missed and a hung event */
      const evs = await page.evaluate(async () => { const { looseOf } = await import('/js/conv.js'), { fensOf } = await import('/js/core.js'), S = window.__ct.S, out = {};
        for (const g of S.games) for (const e of S.cls[g.id].events) { if (!e.oppJustBlundered || !(e.ply > 0)) continue; const lo = looseOf(fensOf(g)[e.ply], g.uci[e.ply - 1], e.best); if (!lo) continue; if (lo.uci.slice(0, 4) === e.best.slice(0, 4)) { if (!out[e.kind]) out[e.kind] = { rid: g.rid || g.id, ply: e.ply, san: lo.san, sq: lo.square, mine: e.san, took: (e.uci || g.uci[e.ply]).slice(2, 4) === lo.uci.slice(2, 4) }; } else if (!out.skip) out.skip = { rid: g.rid || g.id, ply: e.ply, san: lo.san }; }
        return out; });
      row.review = JSON.stringify(Object.keys(evs));
      check(!!evs.missed, tag('a missed event with a loose piece exists')); check(!!evs.skip, tag('an event whose loose capture is not the answer exists: ' + Object.keys(evs)));
      if (evs.skip) { // the loose-piece line is left out when its capture is not the answer (it would point away from it)
        await openReviewAt(page, evs.skip.rid, evs.skip.ply);
        check(!!(await page.$('#rv-coach .rvhead')), tag('the review coach box opens for the skipped event'));
        { const t = await text(page); check(!/His last move (left the .* on [a-h][1-8] loose: |lets you win material on)|Take the [a-z]+ on [a-h][1-8] with \S+, not with /.test(t), tag('no loose-piece line when its capture is not the answer: ' + t.slice(0, 200).replace(/\n/g, ' '))); }
      }
      for (const kind of ['missed', ...Object.keys(evs).filter(k => k !== 'missed' && k !== 'skip').slice(0, 1)]) {
        const w = evs[kind]; if (!w) continue;
        await openReviewAt(page, w.rid, w.ply);
        if (await page.$('#rv-coach .rvhead')) {
          const t = await text(page);
          // where his own move took on that very square with another man, "left loose" would say he did not see it: the line names the right taker (js/explain.js)
          const line = w.took ? t.replace(/\s+/g, ' ').includes(`on ${w.sq} with ${w.san}, not with ${w.mine}.`) : /His last move (left the .* on [a-h][1-8] loose: |lets you win material on [a-h][1-8]: )/.test(t);
          if (full) check(line && /The "Punish his mistake" drill trains this/.test(t), tag(`the review of a ${kind} event shows the loose-piece line: ` + t.slice(0, 260).replace(/\n/g, ' ')));
          if (full && kind === 'missed') check(!/was a mistake, and .* punishes it/.test(t), tag('the old missed sentence is skipped when the loose line is there'));
          check(!!(await page.$('#punprac')), tag('the review has the practise button'));
          await he(`review ${kind}`); await scroll(`review ${kind}`); if (full && kind === 'missed') { await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `conv-review-${sfx}`); }
        } else failures.push(tag(`the review of the ${kind} event did not open`));
      }

      /* Today: the rows in order, and the weak spot launches the drill */
      await page.evaluate(() => { const S = window.__ct.S; delete S.deck['l-finish']; window.__ct.daily().punNew = false; });
      await go(page, 'train', 600); await go(page, 'today', 2000);
      const warm = async () => Object.fromEntries((await planBlock(page, 'games') || []).map(x => [x.id, x]));   // (the plan behind Today's Warm-up)
      const later = async () => Object.fromEntries((await planBlock(page, 'lesson') || []).map(x => [x.id, x]));   // (Learn 2's lessons)
      const e1 = await warm(), l1 = await later();
      if (full) check(!e1.convlesson && l1.convlesson?.n === 1 && !e1.punnew?.n, tag('the lesson is in Learn 2, not in the warm-up, and no new item comes before it: ' + JSON.stringify([e1.convlesson, l1.convlesson, e1.punnew])));
      // drill D items already due before the six below: His threats moved the old "Find his reply" items to their owners with their schedules (refMig)
      const punBefore = await page.evaluate(() => ((window.__ct.lastPlan.blocks.find(b => b.id === 'games') || { entries: [] }).entries.find(e => e.id === 'pun') || { n: 0 }).n);
      await page.evaluate(() => { const S = window.__ct.S, d = window.__ct.localDate(); S.deck['l-finish'] = { id: 'l-finish', kind: 'lesson', lesson: 'finish', due: window.__ct.addDays(d, 3), step: 1, reps: 1, lapses: 0 };
        const P = window.__ct.convPoolNow(); let k = 0; for (const it of P.punish) { if (k >= 6) break; if (!S.deck[it.id]) { S.deck[it.id] = { id: it.id, kind: 'pun', gameId: it.gameId, ply: it.ply, due: d, step: -1, reps: 0, lapses: 0 }; k++; } } window.__ct.daily().punNew = false; });
      await go(page, 'train', 600); await go(page, 'today', 2000);
      const e2 = await warm(), order = await page.evaluate(() => (window.__ct.lastPlan.blocks.find(b => b.id === 'games') || { entries: [] }).entries.filter(e => !e.must).map(e => e.id).join(','));
      const l2 = await later();
      if (full) check(e2.pun?.n === punBefore + 6 && e2.punnew?.n > 0 && !l2.convlesson?.n, tag(`the warm-up holds the due (${punBefore} + 6) and the new items: ` + JSON.stringify([e2.pun, e2.punnew, l2.convlesson])));
      // no "reply": His threats took "Find his reply" out of the day (its items moved to their owners, js/threat.js refMoves); reviews are the games steps now
      check(order === 'slow,pun,punnew,pos', tag('the games block order (without the must-dos, which open the block): ' + order));
      await he('today'); await scroll('today'); if (full) await shot(page, `conv-today-${sfx}`);
      { // the old lessons never come due as their own row, and finishing the new one retires them
        const r = await page.evaluate(() => { const ct = window.__ct, S = ct.S, d = ct.localDate(); for (const id of ['ctrades', 'simplify']) S.deck['l-' + id] = { id: 'l-' + id, kind: 'lesson', lesson: id, due: d, step: 1, reps: 1, lapses: 0 };
          const before = ct.lessonDue().map(L => L.id); return { before }; });
        check(!r.before.includes('ctrades') && !r.before.includes('simplify'), tag('old lessons are not a due row: ' + r.before));
        const r2 = await page.evaluate(() => { const ct = window.__ct, S = ct.S; delete S.deck['l-finish']; return null; }); void r2;
        await go(page, 'lesson-finish', 1500); await waitFor(page, () => !!document.querySelector('#cnext'), 60000);
        const r3 = await page.evaluate(async () => { const ct = window.__ct, S = ct.S; const L = { id: 'finish', name: 'x', practice: 'pundrill' }; ct.lessonFinish(L, 8, 8); return { retired: ['l-ctrades', 'l-simplify'].map(id => !!S.deck[id].retired), due: ct.lessonDue().map(x => x.id) }; });
        check(r3.retired.every(Boolean) && !r3.due.includes('ctrades') && !r3.due.includes('simplify') && !r3.due.includes('finish'), tag('finishing retires the old lessons: ' + JSON.stringify(r3)));
        await page.evaluate(() => { const S = window.__ct.S; delete S.deck['l-finish']; delete S.deck['l-ctrades']; delete S.deck['l-simplify']; });
      }
      // Changed 2026-12-19 (docs/specs/2026-12-19-one-truth.md D4): the weak spot counts its costly moves (js/stats.js kindCounts), the rule of every kind
      const ws = await page.evaluate(() => { const S = window.__ct.S; return { has: window.__ct.weakSpots().some(x => x.key === 'punish'), n: window.__ct.SX.kindCounts(S.games.slice(0, 40), S.cls).punish || 0 }; });
      check(ws.n < 3 || ws.has, tag(`the weak spot shows with ${ws.n} events: ${ws.has}`));
      if (ws.has) {
        await page.evaluate(() => { const x = window.__ct.weakSpots().find(y => y.key === 'punish'); x.task.start(); });
        check(await waitFor(page, () => /pundrill-fz/.test(location.hash) || !!document.body.dataset.pun, 10000), tag('the weak spot launches the drill'));
        await sleep(1200); await he('weak spot drill'); await scroll('weak spot drill');
      }
      /* none of his own to ask (all asked, none due): the session is filled from puzzles, the controls still from his games */
      await puzzleSection(page, { full, sfx, tag, check, he, scroll });
      await go(page, 'tr-mine', 900); await he('my games hub'); await scroll('my games hub');
      if (full) check(/Punish his mistake/.test(await text(page)) && /Hold the won position/.test(await text(page)), tag('the hub shows the drill and the hold tile'));
      if (lang === 'he') {
        const found = await hebrewSweep(page, ['today', 'train', 'lessons', 'convert', 'rookend', 'tr-mine', 'tr-calc'], { wait: 900 });
        for (const [s, rs] of found) englishLeft.push(`${name} sweep [${[...rs].join(',')}]: ${s}`);
        check(await page.evaluate(() => document.documentElement.dir === 'rtl' || document.documentElement.classList.contains('rtl')), tag('Hebrew is right to left'));
      }
      check(errs.list.length === 0, tag('console errors: ' + [...new Set(errs.list)].slice(0, 4).join(' | ')));
      row.seconds = Math.round((Date.now() - t0) / 1000);
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 3).join(' / ') + ' at ' + ((e.stack || '').match(/e2e\/\w+\.mjs:\d+/g) || []).join(' < '))); try { await shot(page, `conv-crash-${name}`); } catch (e2) { /* none */ } }
    try { await close(); } catch (e) { /* closed */ }
    rows.push(row);
  }
  { const uniq = [...new Set(englishLeft)].filter(x => !/ vs [^,]+(, \d{4})?$/.test(x) && !ign.some(n => x.toLowerCase().includes(n))); /* master game titles and opponent names are not English sentences */ check(uniq.length === 0, `English left in the Hebrew sweep (${uniq.length}): ` + uniq.slice(0, 12).join(' || ')); }
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('conv: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await conv({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
