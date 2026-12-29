// Calculation and blunder checks (docs/specs/2026-12-16-calculation.md, e2e tests 4-6): the lesson, drill A (right, wrong, "safe" on a blunder),
// drill B (one missed capture shown), the checklist, the warm-up and the review line; phone and computer, English and Hebrew.
// Needs CT_BACKUP (the private backup). Shots: calc-lesson, drill-a-ask, drill-a-wrong, drill-b-missed (suffixed -phone / -computer) in e2e/shots/.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/calc.mjs      (CT_ONLY=phone-en,computer-he picks variants)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, startBlock, planBlock, barClick } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const openReviewAt = async (page, rid, ply) => { await go(page, `game-${rid}-${ply + 1}`, 1500); await page.waitForSelector('#rv-coach .rvhead', { state: 'attached', timeout: 20000 }).catch(() => {}); await sleep(600); const m = await page.$('.rvmorefold:not([open]) > #rv-more'); if (m) { await m.click(); await sleep(300); } }; // the review of one move: the coach box, with More opened
const text = page => page.evaluate(() => document.querySelector('#view')?.innerText || '');
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
// play a move through the board's own handler, the way a tap or drag would
// (a promotion would open the piece dialog: it is played as a queen straight through the board's move callback)
const play = (page, from, to) => page.evaluate(([f, t]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t);
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: 'q' }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [from, to]);
const playUci = (page, u) => play(page, u.slice(0, 2), u.slice(2, 4));
// a real tap on a square of the board (the calculation puzzle's board takes taps, not moves: it stays still while the line is entered)
async function tapSq(page, sq) {
  const pt = await page.evaluate(sq => {
    document.querySelector('#b').scrollIntoView({ block: 'center' });
    const r = document.querySelector('#b svg').getBoundingClientRect(), black = window.__tb.orient === 'b';
    let f = 'abcdefgh'.indexOf(sq[0]), k = +sq[1] - 1; if (black) { f = 7 - f; k = 7 - k; }
    return { x: r.left + (f + 0.5) * r.width / 8, y: r.top + (7 - k + 0.5) * r.height / 8 };
  }, sq);
  await page.mouse.click(pt.x, pt.y); await sleep(120);
}
const tapUci = async (page, u) => { await tapSq(page, u.slice(0, 2)); await tapSq(page, u.slice(2, 4)); };
// what the board shows (cm-chessboard's own position, the piece placement) and the calculation line the app holds
const shown = page => page.evaluate(() => window.__tb.cb.getPosition());
const calcLine = page => page.evaluate(() => { const L = __ct.calcLine; return { start: L.startFen, sol: L.sol, entered: [...L.entered], peeked: L.peeked(), seq: document.querySelector('#seq')?.textContent || '', viewing: window.__tb.viewing }; });

// what drill A is asking: the item (bcAsk leaves it in __ct.bcAsking, with the replies it accepts) and a wrong move for the opponent
// (legal, not accepted, and for a puzzle item not a mate in one either: those are accepted too)
const askInfo = page => page.evaluate(async () => {
  const { Chess } = await import('/lib/chess.js');
  const id = document.body.dataset.bc, it = __ct.bcAsking;
  if (!it || it.id !== id) return { id, kind: null };
  const fen = window.__tb.fen(), good = (it.accepted || []).map(u => u.slice(0, 4));
  const mates = m => { const c = new Chess(fen); c.move(m); return c.isCheckmate(); };
  const wrong = new Chess(fen).moves({ verbose: true }).filter(m => !good.includes(m.from + m.to) && !(it.src === 'pz' && mates(m))).map(m => m.from + m.to)[0];
  return { id, kind: it.kind, src: it.src || 'game', answer: it.answer, wrong, tempt: it.tempt, fen, prompt: document.querySelector('#prompt')?.textContent || '', why: document.querySelector('#why')?.textContent || '' };
});
const settled = page => waitFor(page, () => !!document.querySelector('#nx') && !!document.querySelector('#msg.ok, #msg.bad'), 15000);

// the English that is still showing in Hebrew mode (names and moves ignored)
async function leftover(page, where, sink, ign) {   // (: their tasks are checked too)
  for (const s of await visibleEnglish(page, ign)) sink.push(`${where}: ${s}`);
}

// the lesson, end to end. -> the lesson ended on the summary and the practice button
async function lesson(page, { shots = '', onStep = null } = {}) {
  await go(page, 'lesson-bcheck', 1200);
  const seen = { find: 0, show: 0, pick: 0, wrongFirst: false };
  for (let k = 0; k < 40; k++) {
    if (await page.$('#prac')) break;
    if (onStep) await onStep(k, page);
    if (await page.$('#qopts')) {
      seen.pick++;
      await page.click('#qopts button[data-k="0"]'); // option 0 is the right one in the lesson (the screen shuffles the order)
      await sleep(250); await page.click('#cnext'); await sleep(350); continue;
    }
    if (await page.$('#chint')) {
      seen.find++;
      const info = await page.evaluate(async () => {
        const { goodMoves, fensOf } = await import('/js/core.js'), { Chess } = await import('/lib/chess.js');
        const fen = window.__tb.fen(), P = __ct.bcPoolNow();
        const it = P.blunders.find(x => { const g = __ct.S.byId[x.gameId]; return fensOf(g)[x.ply + 1] === fen; });
        const g = __ct.S.byId[it.gameId], good = goodMoves(g.ev[it.ply + 1], g.color === 'w' ? 'b' : 'w');
        const wrong = new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to).filter(u => !good.map(v => v.slice(0, 4)).includes(u))[0];
        return { good: good[0], wrong, swing: it.swing };
      });
      if (shots && seen.find === 1) await shot(page, `calc-lesson-${shots}`);
      if (!seen.wrongFirst && info.wrong) { await playUci(page, info.wrong);
        // the reason arrives from the engine and takes the place of "X is not it" (a step with its own words is left, the next one is tried)
        seen.wrongFirst = await page.waitForFunction(() => { const t = document.querySelector('#msg.bad')?.textContent || ''; return /Look again\./.test(t) && !/is not it/.test(t) && /[a-h][1-8]|O-O/.test(t); }, null, { timeout: 8000 }).then(() => true, () => false); }
      await playUci(page, info.good); await sleep(700);
    } else if (await page.$('.demo')) seen.show++; else seen.show++;
    await page.click('#cnext'); await sleep(350);
  }
  return seen;
}

export async function calc({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('calc: CT_BACKUP not set or not found, skipped'); return 0; }
  const failures = [], rows = [], englishLeft = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const ign = opponentNames();
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const full = lang === 'en'; // the whole walk runs in English; Hebrew visits the same screens and looks for English
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page), sfx = phone ? 'phone' : 'computer', t0 = Date.now(), tag = s => `${name}: ${s}`;
    const row = { variant: name };
    const he = async where => { if (lang === 'he') await leftover(page, `${name} ${where}`, englishLeft, ign); };
    const scroll = async where => { if (phone) { const s = await noHorizontalScroll(page); check(s.ok, tag(`horizontal scroll at ${where}: ${s.scrollWidth}>${s.clientWidth}`)); } };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      check(await page.evaluate(() => document.documentElement.lang) === lang, tag('page language'));

      /* the Calculation screen shows the three new rows, the counts exist and the saved data still has its defaults */
      await go(page, 'tr-calc', 1000); await he('calc screen'); await scroll('calc screen');
      const calcTxt = await text(page);
      if (full) for (const t of ['The blunder check', 'Is it safe?', 'Forcing moves first']) check(calcTxt.includes(t), tag(`the Calculation screen shows "${t}"`));
      const counts = await page.evaluate(() => ({ ...__ct.bcCounts(), drill: __ct.drillState(), solvedOk: Number.isFinite(__ct.S.meta.calc.solved || 0) }));
      check(counts.blunders >= 20, tag(`drill A has at least 20 blunder items in the backup's games, got ${counts.blunders}`));
      check(counts.pool === counts.blunders + counts.safeCandidates && counts.due >= 0, tag('bcCounts has due and pool'));
      check(counts.drill.rating >= 700, tag('the drill rating has a default'));
      row.blunders = counts.blunders; row.safeCand = counts.safeCandidates;

      // (His threats moved the backup's old "Find his reply" items to their owners, some of them into drill A's deck and due: they wait, so the practice session after the lesson is the new mix)
      await page.evaluate(() => { const t = __ct.addDays(__ct.localDate(), 5); for (const d of Object.values(__ct.S.deck)) if (d.kind === 'bc') d.due = t; });
      /* the lesson */
      const L = await lesson(page, { shots: full ? sfx : '', onStep: async k => { await he(`lesson step ${k}`); await scroll(`lesson step ${k}`); } });
      check(L.find === 3 && L.pick === 2, tag(`the lesson has 3 worked examples and 2 questions, got ${JSON.stringify(L)}`));
      if (full) check(L.wrongFirst, tag('a wrong answer in a worked example says why'));
      await he('lesson summary'); await scroll('lesson summary');
      check(!!(await page.$('#prac')), tag('the lesson ends with the practice button'));
      if (full) check(/Practise: Is it safe\?/.test(await text(page)), tag('the practice button says so'));
      await page.click('#prac'); await sleep(1000);
      check(await waitFor(page, () => !!document.body.dataset.bc, 30000), tag('the practice button opens drill A'));   // (it loads the puzzles first: its unsafe items come from them)

      /* drill A: ask 10 (and the ones he gets wrong once more) */
      const plan = { blunder: ['right', 'wrong', 'safe', 'right', 'right'], safe: ['safe', 'tap', 'safe', 'safe', 'tap'] }, used = { blunder: 0, safe: 0 };
      const done = { rightBlunder: 0, wrongBlunder: 0, safeOnBlunder: 0, safeRight: 0, safeWrong: 0 };
      const before = await page.evaluate(() => ({ ...__ct.drillState(), at: Date.now() }));
      const first = {}; let asked = 0, askShot = false, wrongShot = false, lastCnt = '', pzAsked = 0, ownUnsafe = 0, safeAsked = 0;
      for (let q = 0; q < 30; q++) {
        if (!await waitFor(page, () => !!document.body.dataset.bc && !!document.querySelector('#safe') || !!document.querySelector('#again'), 20000)) { failures.push(tag('drill A: no question and no end screen')); break; }
        if (await page.$('#again')) break;
        const info = await askInfo(page), cnt = await page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent || '');
        if (!check(!!info.kind, tag(`drill A: the item asked is known (${info.id})`))) break;
        lastCnt = cnt; asked++;
        if (!first[info.id]) { if (info.src === 'pz') pzAsked++; else if (info.kind === 'blunder') ownUnsafe++; else safeAsked++; }
        if (info.src === 'pz' && !first.pzShot) {
          first.pzShot = true; await he('drill A puzzle item'); await scroll('drill A puzzle item');
          if (full) { check(/^Is it safe to play \S+\?$/.test(info.prompt), tag('a puzzle item asks "Is it safe to play X?": ' + info.prompt)); check(/another player's game/.test(info.why), tag('a puzzle item says where it is from')); await shot(page, `drill-a-puzzle-${sfx}`); }
        }
        let how = first[info.id] ? 'repeat' : plan[info.kind][used[info.kind]++ % plan[info.kind].length];
        if (!info.wrong && (how === 'wrong' || how === 'tap')) how = 'safe'; // every legal reply is a good one: nothing wrong to play
        first[info.id] = true;
        if (!askShot && info.kind === 'blunder') { askShot = true; await he('drill A ask'); await scroll('drill A ask'); if (full) await shot(page, `drill-a-ask-${sfx}`); if (full) check(await page.evaluate(() => document.querySelector('#prompt').getBoundingClientRect().bottom <= document.querySelector('#msg').getBoundingClientRect().top + 1), tag('the question stands above the instruction')); if (full) check(await page.$$eval('.ar-warn', e => e.length) >= 1, tag('the arrow for "You want to play X" is drawn')); }
        if (how === 'right' && info.kind === 'blunder') { await playUci(page, info.answer); done.rightBlunder++; }
        else if (how === 'wrong') { await playUci(page, info.wrong); done.wrongBlunder++; }
        else if (how === 'safe' && info.kind === 'blunder') { await page.click('#safe'); done.safeOnBlunder++; }
        else if (how === 'safe') { await page.click('#safe'); done.safeRight++; }
        else if (how === 'tap') { await playUci(page, info.wrong); done.safeWrong++; }
        else if (info.kind === 'safe') await page.click('#safe'); // a repeat
        else { await playUci(page, info.answer); done.rightBlunder++; }
        check(await settled(page), tag(`drill A: no answer shown for ${info.kind} (${how})`));
        const said = await page.evaluate(() => document.querySelector('#say')?.textContent || '');
        // (the "wrong" move is only one the stored lines do not hold: the engine may find it as good as the best. Then the next one is asked for a wrong answer)
        if (how === 'wrong' && / is good too\. Another good move here is /.test(said)) { how = 'other'; done.wrongBlunder--; used.blunder--; first.others = (first.others || 0) + 1; }
        if (info.kind === 'blunder' && how !== 'right' && how !== 'other') { first.misses = (first.misses || 0) + 1; if (await page.$('#why > .lead')) first.leads = (first.leads || 0) + 1; }
        // after a right "safe" no arrow lies on the board until "Show me" draws it with the story that explains it
        const arrows = () => page.evaluate(() => document.querySelectorAll('#b g.arrow').length);
        const quietSafe = info.kind === 'safe' && how !== 'tap' && !!(await page.$('#more'));
        if (quietSafe) { await sleep(400); first.quiet = (first.quiet || 0) + 1; const n = await arrows(); if (n) first.loud = (first.loud || 0) + 1; }
        if (await page.$('#more')) await page.click('#more'); // "Show me": the rows under the one sentence
        if (quietSafe && await waitFor(page, () => document.querySelectorAll('#b g.arrow').length > 0, 4000)) first.drawn = (first.drawn || 0) + 1;
        if (full && info.kind === 'blunder') {
          await waitFor(page, () => !!document.querySelector('#why .demo'), 8000);
          const o = await page.evaluate(() => ({ dt: document.querySelector('#why .dt')?.textContent || '', box: [...document.querySelectorAll('#why .bmore p')].map(p => p.textContent).join('\n'), lead: !!document.querySelector('#why > .lead.once')?.getClientRects().length }));
          check(!o.dt && !/^His reply \S+ is /m.test(o.box) && !o.lead, tag(`drill A answer opened says nothing twice: ${JSON.stringify(o)}`));
        }
        if (!first['he' + info.kind + how]) { first['he' + info.kind + how] = true; await he(`drill A answer ${info.kind} ${how}`); await scroll(`drill A answer ${info.kind} ${how}`); }
        const msg = said;
        if (full) {
          // (playUci always takes a queen: when the stored reply promotes to something else, the queen is the other good reply)
          const want = info.kind === 'blunder' ? (how === 'safe' ? /It was not safe/ : how === 'wrong' ? /Not his best reply/ : how === 'other' ? / is good too\. Another good move here is / : /[rbn]$/.test(info.answer.slice(4)) ? / is good too\. Another good move here is / : /^His best reply is/) : (how === 'safe' ? /^It is safe/ : /It was safe/);
          if (!first[info.id + 'seen']) { first[info.id + 'seen'] = true; check(want.test(msg), tag(`drill A ${info.kind} ${how}: message "${msg}"`)); }
        }
        if (!wrongShot && (how === 'wrong' || how === 'safe') && info.kind === 'blunder') { wrongShot = true; await he('drill A wrong'); await scroll('drill A wrong'); if (full) await shot(page, `drill-a-wrong-${sfx}`); }
        if (how !== 'right' && how !== 'other' && info.kind === 'blunder' && !first.comes) { first.comes = true; if (full) check(/comes back at the end/.test(await text(page)), tag('a miss says it comes back')); }
        if (info.kind === 'safe' && !first.safeShot) { first.safeShot = true; await sleep(300); if (full) await shot(page, `drill-a-safe-reveal-${sfx}`); }
        await page.click('#nx'); await sleep(450);
      }
      check(first.quiet > 0 && !first.loud && first.drawn === first.quiet, tag(`drill A, a right "safe": no arrow before "Show me", one after (${first.quiet || 0} answers, ${first.loud || 0} with an arrow before, ${first.drawn || 0} after)`));
      row.asked = asked; row.pz = pzAsked;
      check((first.others || 0) <= 1, tag(`drill A: a move the stored lines do not hold is wrong but for a rare one (${first.others || 0} were as good)`));
      check(!first.misses || first.leads > 0, tag(`drill A: what his reply does is said without "Show me" (${first.leads || 0} of ${first.misses || 0} misses)`));
      check(asked > 10, tag(`the misses came back at the end (asked ${asked}, counter ${lastCnt})`));
      // learning review 2026-12-17: the unsafe half is mostly from Lichess puzzles (at most 2 of his own blunders), the safe half from his games
      check(pzAsked >= 3 && ownUnsafe <= 2 && safeAsked >= 4, tag(`drill A mixes puzzle items with his own: ${pzAsked} puzzle, ${ownUnsafe} own unsafe, ${safeAsked} safe`));
      if (full) check(/^In your last \d+ games, your move let him win material or mate \d+\.\d times a game\./.test(await page.evaluate(() => document.querySelector('#replyrate')?.textContent || '')), tag('the end screen says how often his move let the opponent win material or mate'));
      await he('drill A end'); await scroll('drill A end');
      const end = await text(page); if (full) check(/of 10 right/.test(end) && /Drill rating/.test(end), tag('the end screen: ' + end.slice(0, 100).replace(/\n/g, ' ')));
      const after = await page.evaluate(t0 => { const D = __ct.drillState(), bc = Object.values(__ct.S.deck).filter(x => x.kind === 'bc'), pz = bc.filter(x => x.pid), seen = __ct.puzState().seen; return { D: { ...D }, n: bc.length, lapsed: bc.filter(x => x.lapses > 0 && x.last >= t0).length, today: __ct.localDate(), tomorrow: __ct.addDays(__ct.localDate(), 1), due: bc.filter(x => x.lapses > 0 && x.last >= t0).map(x => x.due),
        pz: pz.length, pzOk: pz.every(x => /^bc-pz-/.test(x.id) && !x.gameId && seen.includes(x.pid)), pzRetired: pz.filter(x => x.retired).every(x => x.lapses === 0 || x.reps > 0), pzRightRetired: pz.filter(x => !x.lapses).every(x => x.retired) }; }, before.at);
      check(after.n >= 8 && after.D.games > before.games, tag(`drill A saved its items and moved the rating: ${JSON.stringify(after.D)}, ${after.n} items`));
      check(after.pz >= 3 && after.pzOk, tag(`puzzle items are saved by puzzle id and are never served as tactics puzzles: ${after.pz}`));
      check(after.pzRightRetired, tag('a puzzle item answered right leaves the drill; a missed one stays on the ladder'));
      // (of this session: an older miss that moved into this drill was put 5 days off above)
      check(after.lapsed >= 2 && after.due.every(d => d === after.tomorrow), tag('wrong answers are due tomorrow'));
      row.rating = `${before.rating}->${after.D.rating}`;

      /* drill B: tap all but one of the checks and captures, see the missed one */
      await go(page, 'bforce', 500);
      if (!await waitFor(page, () => !!document.querySelector('#bdone'), 60000)) failures.push(tag('drill B did not open'));
      else {
        await he('drill B'); await scroll('drill B');
        const fen = await page.evaluate(() => window.__tb.fen());
        const pairs = await page.evaluate(async fen => (await import('/js/forcing.js')).forcingPairs(fen), fen);
        check(pairs.length >= 2, tag('drill B position has several forcing moves'));
        const skip = pairs[pairs.length - 1];
        for (const q of pairs.slice(0, -1)) { await play(page, q.slice(0, 2), q.slice(2, 4)); await sleep(500); }
        // a move that is neither a check nor a capture is told so and not counted
        if (full) {
          const quiet = await page.evaluate(async ([fen, pairs]) => { const { Chess } = await import('/lib/chess.js'); return new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to).find(u => !pairs.includes(u)); }, [fen, pairs]);
          if (quiet) { await play(page, quiet.slice(0, 2), quiet.slice(2, 4)); await sleep(500); check(/is not a check or a capture/.test(await text(page)), tag('a quiet move is not counted in drill B')); }
        }
        await page.click('#bdone'); await sleep(900);
        if (await page.$('#more')) await page.click('#more'); // "Show me": the missed moves, under the one sentence
        const t = await text(page);
        if (full) check(new RegExp(`You found ${pairs.length - 1} of ${pairs.length}`).test(t) && /You missed .*\. It is a (check|capture)/.test(t), tag('drill B shows the one missed move: ' + t.slice(0, 160).replace(/\n/g, ' ')));
        check((await page.$$eval('.ar-warn', e => e.length)) >= 1 || skip, tag('the missed move has an arrow'));
        await he('drill B missed'); await scroll('drill B missed'); if (full) await shot(page, `drill-b-missed-${sfx}`);
        await page.click('#bsolve'); await sleep(1500);
        check(!!(await page.$('#hintb')) && !!(await page.$('#prompt')), tag('step 2 of drill B is a normal puzzle'));
        await he('drill B puzzle'); await scroll('drill B puzzle');
      }

      /* one task on the calculation screen: the checklist and how it works are rows of the "..." menu */
      await page.evaluate(() => { __ct.S.meta.calc.solved = 3; });
      await go(page, 'calc', 3000);
      if (await waitFor(page, () => !!document.querySelector('#seq'), 40000)) {
        if (full) {
          check(!/List your checks and captures first/.test(await text(page)) && !!(await page.$('#chk')) && !!(await page.$('#how')), tag('the checklist is not in the way of the question: it is in the menu'));
          await barClick(page, '#chk'); check(/List your checks and captures first/.test(await text(page)), tag('"Before you move" shows the checklist'));
          await barClick(page, '#how'); check(/The pieces stay still/.test(await text(page)) && !!(await page.$('#frozenhelp')), tag('"How it works" says why the pieces stay still'));
        }
        await he('calc puzzle'); await scroll('calc puzzle menu');
        await go(page, 'today', 600); await go(page, 'calc', 3000); await waitFor(page, () => !!document.querySelector('#seq'), 40000);
        /* the line in the head (learning review 2026-12-17): the board stays still while the line is entered by taps; Peek shows the line's
           position for 3 s and gives half credit; a line solved without a peek gets full credit */
        await waitFor(page, () => !!window.__tb && window.__tb.fen() === __ct.calcLine.startFen && __ct.calcLine.ready(), 10000);
        const L0 = await calcLine(page), start = L0.start.split(' ')[0];
        check(await shown(page) === start, tag('the calculation board shows the start position'));
        const empty = await page.evaluate(() => { for (const f of 'abcdefgh') for (let k = 1; k <= 8; k++) if (!window.__tb.chess.get(f + k)) return f + k; return null; });
        if (empty) { await tapSq(page, empty); if (full) check(/no piece of the side to move stands there/.test(await text(page)), tag('a tap on an empty square says so')); }
        await tapUci(page, L0.sol[0]);
        let L1 = await calcLine(page);
        check(L1.entered.length === 1 && L1.entered[0] === L0.sol[0] && L1.seq.length > 1, tag(`a tapped move is listed (${L1.seq})`));
        check(await shown(page) === start && await page.evaluate(() => window.__tb.fen()) === L0.start, tag('the board stays still after the first move'));
        if (L0.sol.length > 1) {
          await tapUci(page, L0.sol[1]); L1 = await calcLine(page);
          check(L1.entered.length === 2 && await shown(page) === start, tag('his reply is listed and the board stays still'));
        }
        await barClick(page, '#peek'); await sleep(400);
        const lineEnd = await page.evaluate(async e => { const { lineFen } = await import('/js/calcline.js'); return lineFen(__ct.calcLine.startFen, e).split(' ')[0]; }, L1.entered);
        check(await page.evaluate(() => window.__tb.viewing) && await shown(page) === lineEnd, tag('Peek shows the position after the line'));
        if (full) check(/A peek gives half credit/.test(await text(page)), tag('Peek says it gives half credit'));
        await he('calc peek'); await scroll('calc peek');
        if (full) await shot(page, `calc-peek-${sfx}`);
        await sleep(3300);
        check(!(await page.evaluate(() => window.__tb.viewing)) && await shown(page) === start, tag('after 3 s the board is back at the start'));
        for (const u of L0.sol.slice(L1.entered.length)) await tapUci(page, u);
        const r0 = await page.evaluate(id => { const C = __ct.S.meta.calc, p = __ct.PZ.byId(id), replay = __ct.puzState().seen.includes(id) || !!__ct.S.deck['c-' + id] || !!__ct.S.deck['z-' + id]; return { r: C.rating, g: C.games, full: replay ? 0 : __ct.PZ.rate(C.rating, C.games, p.rating, true) - C.rating, solved: C.solved || 0, id }; }, await page.evaluate(() => document.body.dataset.puzzle));
        await page.click('#check'); await sleep(500);
        if (await page.$('#bcok')) { await page.click('#bcok'); await sleep(500); }
        check(await waitFor(page, () => !!document.querySelector('#nx'), 20000), tag('the peeked line is checked'));
        const r1 = await page.evaluate(id => ({ r: __ct.S.meta.calc.rating, solved: __ct.S.meta.calc.solved || 0, item: __ct.S.deck['c-' + id] || null, msg: document.querySelector('#say')?.textContent || '' }), r0.id);
        check(r1.r - r0.r === Math.trunc(r0.full / 2), tag(`a peek gives half the rating gain: ${r1.r - r0.r} of ${r0.full}`));
        check(r1.solved === r0.solved && !!r1.item && r1.item.due === await page.evaluate(() => __ct.addDays(__ct.localDate(), 1)), tag('a peeked line is not counted solved and comes back tomorrow'));
        if (full) check(/with a peek: half credit/.test(r1.msg), tag('the message says half credit: ' + r1.msg));
        await he('calc peek result'); if (full) await shot(page, `calc-peek-result-${sfx}`);
        // the next puzzle, solved in the head without a peek: full credit
        await page.click('#nx'); await waitFor(page, () => !!document.querySelector('#seq') && !!window.__tb && window.__tb.fen() === __ct.calcLine.startFen && __ct.calcLine.ready(), 20000); await sleep(300);
        const M0 = await calcLine(page), s0 = await page.evaluate(id => { const C = __ct.S.meta.calc, p = __ct.PZ.byId(id), replay = __ct.puzState().seen.includes(id) || !!__ct.S.deck['c-' + id] || !!__ct.S.deck['z-' + id]; return { r: C.rating, full: replay ? 0 : __ct.PZ.rate(C.rating, C.games, p.rating, true) - C.rating }; }, await page.evaluate(() => document.body.dataset.puzzle));
        for (const u of M0.sol) await tapUci(page, u);
        check(await shown(page) === M0.start.split(' ')[0], tag('the board stays still for the whole line'));
        await page.click('#check'); await sleep(500);
        if (await page.$('#bcok')) { await page.click('#bcok'); await sleep(500); }
        check(await waitFor(page, () => !!document.querySelector('#nx'), 20000), tag('the line is checked'));
        const m1 = await page.evaluate(() => ({ r: __ct.S.meta.calc.rating, msg: document.querySelector('#say')?.textContent || '' }));
        check(m1.r - s0.r === s0.full, tag(`no peek: the full rating gain ${m1.r - s0.r} of ${s0.full}`));
        if (full) check(/^You saw the whole line!/.test(m1.msg), tag('the message: ' + m1.msg));
        // a bad first move: the sentence says what is wrong with it (not only which move was right), and it is drawn red
        await page.click('#nx'); await waitFor(page, () => !!document.querySelector('#seq') && !!window.__tb && window.__tb.fen() === __ct.calcLine.startFen && __ct.calcLine.ready(), 20000); await sleep(300);
        const bad = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'), fen = __ct.calcLine.startFen, c = new Chess(fen), them = c.turn() === 'w' ? 'b' : 'w', V = { q: 5, r: 4, b: 3, n: 3, p: 1, k: 0 };
          const all = c.moves({ verbose: true }).filter(m => m.from + m.to !== __ct.calcLine.sol[0].slice(0, 4) && !m.promotion && !/[+#]/.test(m.san) && !m.captured);
          const m = all.filter(m => new Chess(m.after).isAttacked(m.to, them)).sort((a, b) => V[b.piece] - V[a.piece])[0] || all[0]; // a piece put en prise, else (the puzzle has none) any other quiet move
          return m ? m.from + m.to : null; });
        if (bad) {
          await tapUci(page, bad); await page.click('#check'); await sleep(500);
          if (await page.$('#bcok')) { await page.click('#bcok'); await sleep(500); }
          check(await waitFor(page, () => !!document.querySelector('#nx'), 40000), tag('the bad move is checked'));
          await waitFor(page, () => !!document.querySelector('#b .ar-bad'), 10000);
          const w = await page.evaluate(() => ({ msg: document.querySelector('#msg').textContent, say: document.querySelector('#say').textContent, red: !!document.querySelector('#b .ar-bad') }));
          check(/Not this|לא זה/.test(w.msg) && /[a-h][1-8]/.test(w.say) && !/^The right move is/.test(w.say) && w.red, tag('a bad first move is told why, and drawn red: ' + JSON.stringify(w)));
        } else failures.push(tag('no bad move to try on the calculation puzzle'));
      } else failures.push(tag('the calculation puzzle did not open'));

      /* the review line: "The blunder check finds it" on a blunder drill A would accept (found by the game's own ids) */
      if (full) {
        const where = await page.evaluate(() => { const it = __ct.bcPoolNow().blunders[0], g = __ct.S.byId[it.gameId]; return { rid: g.rid || g.id, ply: it.ply }; });
        await openReviewAt(page, where.rid, where.ply);
        check(!!(await page.$('#rv-coach .rvhead')), tag('the review coach box is there'));
        if (await page.$('#rv-coach .rvhead')) { check(/The blunder check finds it: his reply/.test(await text(page)), tag('the game review shows "The blunder check finds it"')); await shot(page, `review-line-${sfx}`); }
        else failures.push(tag('the review screen did not open'));
      }

      /* the warm-up uses blunder-check items once 10 exist */
      if (full) {
        await page.evaluate(() => { const P = __ct.bcPoolNow(); for (const it of P.blunders.slice(0, 12)) if (!__ct.S.deck[it.id]) __ct.S.deck[it.id] = { id: it.id, kind: 'bc', gameId: it.gameId, ply: it.ply, due: __ct.localDate(), step: -1, reps: 0, lapses: 0 }; });
        await go(page, 'warmup', 1500);
        check(await waitFor(page, () => !!document.body.dataset.bc && !!document.querySelector('#safe'), 8000), tag('the warm-up asks blunder-check items'));
      }
      /* the day plan: due blunder checks sit in the Calculation block, after the due calc items, and starting the block opens drill A */
      // no weekly weak spot here: a must-do opens its block first (His threats' 'ignored' spot is a Calculation must-do), and this test is about the block's own order
      await page.evaluate(() => __ct.forceSpots([]));
      {
        const n = await page.evaluate(() => { const P = __ct.bcPoolNow(); for (const it of P.blunders.slice(20, 32)) __ct.S.deck[it.id] = { id: it.id, kind: 'bc', gameId: it.gameId, ply: it.ply, due: __ct.localDate(), step: -1, reps: 0, lapses: 0 }; return __ct.dueItems('bc').filter(d => __ct.S.byId[d.gameId]).length; });
        const ms = await page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 20; i++) __ct.bcCounts; return 0; });
        void ms;
        await go(page, 'train', 600); await go(page, 'today', 1800);
        const calcIds = async () => Object.fromEntries((await planBlock(page, 'calc') || []).map(x => [x.id, x]));   // (the plan behind Today's Tactics)
        const e1 = await calcIds();
        if (full) check(e1.bc?.n === n, tag('the Calculation block holds the ' + n + ' due blunder checks: ' + JSON.stringify(e1.bc)));
        await he('today with blunder checks'); await scroll('today');
        if (full) await shot(page, `today-calc-block-${sfx}`);
        const cost = await page.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 50; i++) __ct.dueItems('bc').filter(d => __ct.S.byId[d.gameId]).length; return (performance.now() - t0) / 50; });
        row.bcDueMs = Math.round(cost * 100) / 100;
        check(cost < 5, tag(`counting due blunder checks on Today is cheap (${cost} ms)`));
        if (await startBlock(page, 'calc')) { await sleep(1500); check(await waitFor(page, () => /bcdrill/.test(location.hash) && !!document.body.dataset.bc, 8000), tag('starting the Calculation block opens drill A with the due items (drill A is first in the block)')); }
        else failures.push(tag('no Calculation block on Today'));
        /* with nothing due: the lesson row first (once), then one new drill A session a day, in that order */
        await page.evaluate(() => { const t = __ct.addDays(__ct.localDate(), 5); for (const d of Object.values(__ct.S.deck)) if (d.kind === 'bc') d.due = t; delete __ct.S.deck['l-bcheck']; __ct.daily().bcNew = false;
          // (the lesson is put before a player who needs it or has started it, js/app.js bcWanted: here it is marked as started)
          __ct.S.meta.lessonAt = { ...__ct.S.meta.lessonAt, bcheck: { step: 1, by: {} } }; });
        await go(page, 'train', 600); await go(page, 'today', 1800);
        const e2 = await calcIds();
        if (full) check(e2.bclesson?.n === 1 && e2.bcnew?.n > 0 && !e2.bc?.n, tag('the Calculation block holds the lesson and the new drill A items: ' + JSON.stringify([e2.bc, e2.bclesson, e2.bcnew])));
        const order = await page.evaluate(() => (__ct.lastPlan.blocks.find(b => b.id === 'calc') || { entries: [] }).entries.map(e => e.id).join(','));
        check(order === 'bc,bclesson,bcnew,thrlesson,thr,thrnew,rc,rcnew,bforce,calc,swaplesson,swap,swapnew,calcnew', tag('the Calculation block order (drill A first, His threats after its new row, then drill B): ' + order));
        await he('today lesson and new rows'); await scroll('today 2');
        if (full) await shot(page, `today-calc-block2-${sfx}`);
        await startBlock(page, 'calc'); await sleep(1200);
        check(await page.evaluate(() => location.hash === '#lesson-bcheck'), tag('starting the block opens the lesson first'));
        await page.evaluate(() => { __ct.S.deck['l-bcheck'] = { id: 'l-bcheck', kind: 'lesson', lesson: 'bcheck', due: __ct.addDays(__ct.localDate(), 3), step: 1, reps: 1, lapses: 0 }; });
        await go(page, 'train', 600); await go(page, 'today', 1800);
        await startBlock(page, 'calc'); await sleep(1500);
        check(await waitFor(page, () => /bcdrill-new/.test(location.hash) && !!document.body.dataset.bc, 8000), tag('then it opens a new drill A session'));
        check(await page.evaluate(() => !!__ct.daily().bcNew), tag('the new session is counted for today'));
        await go(page, 'train', 600); await go(page, 'today', 1800);
        check(!(await calcIds()).bcnew?.n, tag('after that session the new items are gone for today'));
        /* drill B "Forcing moves first": 5 a day in the Calculation block, after drill A; starting the block opens a session of 5 */
        // His threats comes between drill A and drill B: its day is done here (10 answered), so the block goes on to drill B
        await page.evaluate(() => { __ct.daily().bforce = 0; __ct.daily().thr = 10; __ct.daily().rc = 5; __ct.S.deck['l-histhreats'] = { id: 'l-histhreats', kind: 'lesson', lesson: 'histhreats', due: __ct.addDays(__ct.localDate(), 3), step: 1, reps: 1, lapses: 0 }; });
        await go(page, 'train', 600); await go(page, 'today', 1800);
        const bfe = await page.evaluate(() => (__ct.lastPlan.blocks.find(b => b.id === 'calc') || { entries: [] }).entries.find(e => e.id === 'bforce'));
        check(!!bfe && bfe.n === 5 && bfe.planned > 0, tag('drill B is planned: ' + JSON.stringify(bfe && { n: bfe.n, planned: bfe.planned })));
        if (full) check((await calcIds()).bforce?.planned > 0, tag('the Calculation block plans "Forcing moves first"'));
        await he('today drill B row');
        await startBlock(page, 'calc'); await sleep(1500);
        check(await waitFor(page, () => /^#bforce-\d/.test(location.hash) && !!document.querySelector('#bdone'), 30000), tag('starting the block opens drill B'));
        check(/^1 \/ [2-5]$/.test(await page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent || '')), tag('drill B from the plan is a session of several puzzles'));
        await page.click('#bdone'); await sleep(600);
        check(await page.evaluate(() => __ct.daily().bforce) === 1, tag('a drill B puzzle is counted for today'));
        await go(page, 'train', 600); await go(page, 'today', 1800);
        check(await page.evaluate(() => (__ct.lastPlan.blocks.find(b => b.id === 'calc') || { entries: [] }).entries.find(e => e.id === 'bforce').n) === 4, tag('4 drill B puzzles left today'));
      }
      /* must-do positions (learning review 2026-12-17): fixed only after right answers on two different days; a miss goes on the Missed positions ladder */
      if (full) {
        const fx = await page.evaluate(() => {
          const { S } = __ct, kinds = ['hung', 'ignored', 'missed'];
          let k = null, L = []; for (const x of kinds) { L = __ct.focusList(x, { today: true }); if (L.length >= 2) { k = x; break; } }
          if (!k) return null;
          const [a, b] = L, before = __ct.focusList(k).length, today = __ct.localDate(), yest = __ct.addDays(today, -1);
          __ct.focusGraded(a.g, a.e, a.key, true);
          const r1 = { fixed: (S.meta.fzFixed || []).includes(a.key), waits: !__ct.focusList(k, { today: true }).some(x => x.key === a.key), stays: __ct.focusList(k).some(x => x.key === a.key) };
          S.meta.fzRight[a.key].days = [yest]; __ct.focusGraded(a.g, a.e, a.key, true);
          const r2 = { fixed: (S.meta.fzFixed || []).includes(a.key), gone: !__ct.focusList(k).some(x => x.key === a.key) };
          const pid = `p-${b.g.id}-${b.e.ply}`, had = !!S.deck[pid]; __ct.focusGraded(b.g, b.e, b.key, false);
          const p = S.deck[pid];
          return { k, before, r1, r2, miss: { had, held: !!p || !!S.deck[`bc-${b.g.id}-${b.e.ply}`] || __ct.punServes(b.g, b.e), due: p ? p.due : null, tomorrow: __ct.addDays(today, 1), right: (S.meta.fzRight[b.key] || { days: [] }).days.length } };
        });
        if (fx) {
          check(!fx.r1.fixed && fx.r1.waits && fx.r1.stays, tag('one right answer does not fix a must-do position: it waits for another day ' + JSON.stringify(fx.r1)));
          check(fx.r2.fixed && fx.r2.gone, tag('a right answer on a later day fixes it ' + JSON.stringify(fx.r2)));
          check(fx.miss.held && (fx.miss.due === null || fx.miss.due === fx.miss.tomorrow) && fx.miss.right === 0, tag('a missed must-do position is on a review ladder, due tomorrow ' + JSON.stringify(fx.miss)));
        } else console.log(tag('no two must-do positions of one kind in this backup: the two-day rule check is skipped'));
      }
      if (lang === 'he') check(await page.evaluate(() => document.documentElement.dir === 'rtl' || document.documentElement.classList.contains('rtl')), tag('Hebrew is right to left'));
      check(errs.list.length === 0, tag('console errors: ' + [...new Set(errs.list)].slice(0, 4).join(' | ')));
      row.seconds = Math.round((Date.now() - t0) / 1000);
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 3).join(' / '))); try { await shot(page, `calc-crash-${name}`); } catch (e2) { /* none */ } }
    await close();
    rows.push(row);
  }
  const uniq = [...new Set(englishLeft)];
  check(uniq.length === 0, `English left in the Hebrew sweep (${uniq.length}): ` + uniq.slice(0, 12).join(' || '));
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('calc: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await calc({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
