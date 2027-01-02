// Fixes lane "learn": the learning screens and the openings flow (bug hunt L1-L7, L10, L11, OP-1, OP-5, OP-8, OP-9, D2, D8, D9).
// Needs CT_BACKUP (the private backup).   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/fixlearn.mjs
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, openApp, loadBackup, errors } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, h, wait = 1200) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const text = page => page.evaluate(() => document.querySelector('#view')?.innerText || '');
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
const playUci = (page, u) => page.evaluate(([f, t]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t);
  if (!m) return 'illegal';
  if (m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: 'q' }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4)]);
const sanToUci = (page, fen, san) => page.evaluate(async ([f, s]) => { const { Chess } = await import('/lib/chess.js'); const m = new Chess(f).move(s); return m.from + m.to + (m.promotion || ''); }, [fen, san]);
const posOnly = f => f.split(' ').slice(0, 4).join(' ');

export async function fixlearn({ url, browser }) {
  const failures = [];
  const check = (ok, msg) => { if (!ok) { failures.push(msg); console.log('FAIL ' + msg); } else console.log('ok   ' + msg); };
  const BACKUP = process.env.CT_BACKUP;
  if (!BACKUP || !existsSync(BACKUP)) { console.log('fixlearn: CT_BACKUP is not set'); return 1; }
  const biniFile = join(tmpdir(), 'ct-fixlearn-bini.json');
  { const d = JSON.parse(readFileSync(BACKUP, 'utf8')); d.meta.ccUser = 'bi-p'; writeFileSync(biniFile, JSON.stringify(d)); }

  const session = async (opts, body, file = BACKUP) => {
    const { page, close } = await launch({ baseURL: url, browser, ...opts });
    const errs = errors(page);
    try { await openApp(page, 'today'); await loadBackup(page, file); await body(page); check(errs.list.length === 0, 'no console errors: ' + [...new Set(errs.list)].slice(0, 3).join(' | ')); }
    catch (e) { failures.push('crashed: ' + e.message.split('\n').slice(0, 3).join(' / ')); console.log('FAIL crashed', e.message.split('\n').slice(0, 3).join(' / ')); }
    await close();
  };

  /* ---------- master games (L1, L4) ---------- */
  await session({}, async page => {
    // L1: an accepted move that is not the master's: the board goes on from the game, not from the guess
    const pick = await page.evaluate(async () => { const all = await (await fetch('data/models.json')).json(); for (let i = 0; i < all.length; i++) { const x = all[i].moments.find(m => m.accept.some(u => u !== m.uci)); if (x) return { i, ply: x.ply, uci: x.uci, alt: x.accept.find(u => u !== x.uci), san: all[i].san }; } return null; });
    check(!!pick, 'L1: a master game with an accepted alternative exists');
    await go(page, 'model-' + pick.i, 1800);
    for (let n = 0; n < 40; n++) {
      await page.click('#nextq'); await sleep(700);
      const k = await page.$$eval('#lm span', e => e.length);
      if (k === pick.ply) break;
      const mom = await page.evaluate(async ([i, k]) => (await (await fetch('data/models.json')).json())[i].moments.find(m => m.ply === k), [pick.i, k]);
      await playUci(page, mom.uci); await sleep(1100);
    }
    check(await page.$$eval('#lm span', e => e.length) === pick.ply, 'L1: reached the moment with the alternative');
    await playUci(page, pick.alt); await sleep(1800);
    const fen = await page.evaluate(() => window.__tb.fen());
    const want = await page.evaluate(async ([san, ply]) => { const { Chess } = await import('/lib/chess.js'); const c = new Chess(); for (let i = 0; i <= ply; i++) c.move(san[i]); return c.fen(); }, [pick.san, pick.ply]);
    check(/works too/.test(await text(page)), 'L1: told "that works too"');
    check(posOnly(fen) === posOnly(want), `L1: the board shows the master's move (${posOnly(fen)} vs ${posOnly(want)})`);

    // L4: step back over answered moments and ask again: nothing is asked or counted twice
    await go(page, 'models', 800);
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('ctAt:') && k.includes('model:')) localStorage.removeItem(k); });   // (L1 may have left this game half played: it would go on from there)
    await go(page, 'model-0', 1800);
    const M = await page.evaluate(async () => (await (await fetch('data/models.json')).json())[0]);
    let back = 0, answered = 0;
    for (let n = 0; n < 60; n++) {
      if ((await page.textContent('#nextq')) === 'All master games') break;
      await page.click('#nextq'); await sleep(700);
      if ((await page.textContent('#nextq')) === 'All master games') break;
      const k = await page.$$eval('#lm span', e => e.length);
      const mom = M.moments.find(m => m.ply === k);
      if (!mom || !/what did/.test(await page.textContent('#prompt'))) continue;
      await playUci(page, mom.uci); answered++; await sleep(1100);
      if (back < 2) { back++; await page.click('#back'); await sleep(500); await page.click('#back'); await sleep(500); }
    }
    const end = await page.textContent('#msg');
    check(answered === M.moments.length, `L4: each key moment was asked once (${answered} of ${M.moments.length})`);
    check(new RegExp(`found ${M.moments.length} of ${M.moments.length} key`).test(end), 'L4: the end says ' + end);
    check(await page.evaluate(() => window.__ct.S.meta.models[0]) === M.moments.length, 'L4: the saved count is the number of moments');
  });

  /* ---------- course lessons (L2, L3, L6) ---------- */
  await session({}, async page => {
    const step = () => page.evaluate(() => { const st = window.__ct.step; return { t: st.t, fen: st.fen, accept: st.accept || null, hintSq: st.hintSq || null }; });
    const solve = async st => { await playUci(page, await sanToUci(page, st.fen, st.accept[0])); await waitFor(page, () => !document.querySelector('#cnext').disabled, 8000); };
    const pickRight = async () => { const k = await page.evaluate(() => window.__ct.step.options.findIndex(o => o.ok)); await page.click(`#qopts [data-k="${k}"]`); await sleep(300); };
    const next = async () => { await page.click('#cnext'); await sleep(500); };
    const toFind = async () => { for (let n = 0; n < 6; n++) { const st = await step(); if (st.t === 'find') return st; await next(); } return null; };

    // L2: both find steps solved with Hint count as questions
    await go(page, 'lesson-cbishops', 1500);
    for (let n = 0; n < 8; n++) {
      const st = await step();
      if (st.t === 'find') { await page.click('#chint'); await solve(st); }
      else if (st.t === 'pick') await pickRight();
      await next();
      if (st.t === 'sum') break;
    }
    let t = await text(page);
    check(/1 of 3 solved/.test(t) && /Not solid yet/.test(t), 'L2: hinted steps count: ' + (t.match(/\d+ of \d+ solved/) || [''])[0]);

    // L3: Back then Next and solving again does not score the step twice
    await go(page, 'lessons', 500); await go(page, 'lesson-cbishops', 1500);
    await toFind(); const st1 = await step(); await solve(st1);
    for (let r = 0; r < 2; r++) {
      await page.click('#cprev'); await sleep(500); await next();               // back to the show step, forward to the find step again
      await solve(await step());
    }
    await next();
    for (let n = 0; n < 8; n++) {
      const st = await step();
      if (st.t === 'find') await solve(st); else if (st.t === 'pick') await pickRight();
      await next();
      if (st.t === 'sum') break;
    }
    t = await text(page);
    check(/3 of 3 solved/.test(t), 'L3: back and forward scores each step once: ' + (t.match(/\d+ of \d+ solved/) || [''])[0]);

    // L6: after two wrong tries the green arrow is on the board; the hint squares stay after a wrong move
    await go(page, 'lessons', 500); await go(page, 'lesson-cbishops', 1500);
    const f = await toFind();
    const wrongs = await page.evaluate(async ([fen, acc]) => { const { Chess } = await import('/lib/chess.js'); const a = new Chess(fen).move(acc[0]); return new Chess(fen).moves({ verbose: true }).filter(m => m.from + m.to !== a.from + a.to).map(m => m.from + m.to).slice(0, 2); }, [f.fen, f.accept]);
    await page.click('#chint'); await sleep(200);
    await playUci(page, wrongs[0]); await sleep(900);
    const own = await page.evaluate(() => !!window.__ct.step.wrong);
    if (!own) check(await waitFor(page, () => /[a-h][1-8]/.test(document.querySelector('#msg').textContent) && !/is not it/.test(document.querySelector('#msg').textContent), 30000), 'L6: a wrong move is told why: ' + await page.textContent('#msg'));
    // the reason and the retry cue are two sentences on the screen, so the cue needs Hebrew of its own
    check(await page.evaluate(async () => { const I = await import('/js/i18n.js'); await I.loadHe(); return I.hasHebrew('Look again.'); }), 'L6: "Look again." has Hebrew on its own');
    const marks1 = await page.evaluate(() => window.__tb.el.querySelectorAll('.marker-hint, .mk-hint, .marker').length);
    check(marks1 > 0, 'L6: the hint squares are still marked after a wrong move (' + marks1 + ')');
    await playUci(page, wrongs[1]);   // the engine judges it first (at most about 3 s)
    check(await waitFor(page, () => /Play \S+ \(green arrow\)\./.test(document.body.innerText), 8000), 'L6: the message asks him to play the move on the green arrow: ' + await page.textContent('#msg'));
    check(await page.$eval('#chint', e => e.disabled), 'L6: the move is shown, so Hint is off');
    check(await page.$$eval('.ar-good', e => e.length) > 0, 'L6: the green arrow is on the board');
  });

  /* ---------- the threat lesson: a missed threat is shown with what it does ---------- */
  await session({ phone: true }, async page => {
    await go(page, 'lesson-threats', 2200);
    await page.click('#start'); await sleep(900);
    const said = [];
    const give = async () => { await page.click('#hintb'); await sleep(200); await page.click('#hintb'); await waitFor(page, () => !!document.querySelector('#show') && /[a-h][1-8]/.test(document.querySelector('#say').textContent), 8000); return page.textContent('#say'); };
    for (let n = 0; n < 8 && await page.$('#hintb'); n++) {
      said.push(await give()); await page.click('#s2'); await sleep(400);
      await give(); await page.click('#nx'); await sleep(700);
    }
    const does = said.filter(t => /takes your|gives check|attacks your|is checkmate/.test(t));
    check(said.length >= 8 && does.length >= said.length / 2, 'a missed threat says what it does: ' + JSON.stringify(said));
  });

  /* ---------- positional lessons (L7) and the second profile (L5) ---------- */
  await session({}, async page => {
    await go(page, 'lesson-openfiles', 2200);
    const exFen = await page.evaluate(() => window.__tb.fen());
    await page.click('#start'); await sleep(900);
    const fens = [], told = [];
    for (let n = 0; n < 10; n++) {
      const cnt = await page.textContent('.topbar .cnt').catch(() => null); if (!cnt) break;
      fens.push(await page.evaluate(() => window.__tb.fen()));
      // give up on every one: a wrong move, then another, then the answer is shown
      const mv = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'); const c = new Chess(window.__tb.fen()); const m = c.moves({ verbose: true }); return m.map(x => x.from + x.to); });
      // (a good move that is not the lesson's gets "is good too" and does not use a try: then it takes a third move)
      for (let t = 0; t < 3 && !(await page.$('#nx')); t++) { await playUci(page, mv[t * 7 % mv.length]); await sleep(1500); }
      if (!await waitFor(page, () => !!document.querySelector('#nx'), 30000)) break;
      // the second wrong move keeps its own reason beside the move that was right (a move the lesson accepts ends it at once)
      const end = await page.textContent('#msg'); if (/The move was/.test(end)) told.push(end);
      await page.click('#nx'); await sleep(600);
    }
    check(fens.length >= 5, 'L7: the lesson asked ' + fens.length + ' positions');
    check(told.length && told.filter(m => !/^The move was/.test(m)).length >= told.length / 2, 'L7: a second wrong move still says why it is wrong: ' + JSON.stringify(told.slice(0, 3)));
    check(!fens.some(f => posOnly(f) === posOnly(exFen)), 'L7: the intro example is not one of the graded questions');
  });
  await session({ phone: true }, async page => {
    check(await page.evaluate(() => window.__ct.S.meta.ccUser) === 'bi-p', 'L5: this is the second profile');
    await go(page, 'lesson-openfiles', 2200);
    let t = await text(page);
    check(!/your game against|your own games/i.test(t), 'L5: the intro does not call the owner\'s games his: ' + t.replace(/\n+/g, ' | ').slice(0, 160));
    await page.click('#start'); await sleep(900);
    t = await text(page);
    check(!/Your game against|your own games/i.test(t), 'L5: a question does not either: ' + t.replace(/\n+/g, ' | ').slice(0, 160));
    await go(page, 'rookend', 1800);
    t = await text(page);
    check(!/Your game against/.test(t), 'L5: the rook endings list does not either');
  }, biniFile);

  /* ---------- Rush (L10) and the puzzle header (L11) ---------- */
  await session({}, async page => {
    await go(page, 'rush', 800);
    const before = await page.evaluate(() => ({ runs: (window.__ct.S.meta.rush || {}).runs || 0, d: window.__ct.daily().rush || 0 }));
    await page.click('[data-m="r3"]'); await sleep(2000);
    await page.click('#quit'); await sleep(800);
    const after = await page.evaluate(() => ({ runs: (window.__ct.S.meta.rush || {}).runs || 0, d: window.__ct.daily().rush || 0 }));
    check(after.runs === before.runs && after.d === before.d, `L10: a run left at once is not counted (${JSON.stringify(before)} -> ${JSON.stringify(after)})`);
    await page.click('#again'); await sleep(2500);
    await page.click('#quit'); await sleep(800);
    const again = await page.evaluate(() => ({ runs: (window.__ct.S.meta.rush || {}).runs || 0, d: window.__ct.daily().rush || 0 }));
    check(again.runs === before.runs, 'L10: still not counted the second time');

    await go(page, 'tactics', 600);
    await go(page, 'patterns', 800);
    await page.click('[data-t]'); await sleep(2500);
    const head0 = await page.textContent('.topbar .tt small');
    const moves = await page.evaluate(() => { const p = window.__ct.PZ.byId(document.body.dataset.puzzle); return p && p.moves; });
    if (moves) {
      await sleep(1000);
      for (let k = 1; k < moves.length; k += 2) { await playUci(page, moves[k]); await sleep(1300); }
      await waitFor(page, () => !!document.querySelector('#nx'), 8000);
      const head1 = await page.textContent('.topbar .tt small'), msg = await page.evaluate(() => [...document.querySelectorAll('#msg, #bsmall')].map(e => e.textContent).join(' ')); // (the rating change is in the small line)
      const shown = +head1.replace(/\D/g, ''), was = +head0.replace(/\D/g, '');
      const delta = +((msg.match(/Rating ([+-]?\d+)/) || [])[1] || 0);
      check(/Rating/.test(msg) && shown === was + delta, `L11: the header rating follows the result (${head0} -> ${head1}, message "${msg}")`);
    } else check(false, 'L11: could not find the puzzle');
  });

  /* ---------- openings (OP-1, OP-5, OP-8, OP-9) ---------- */
  await session({}, async page => {
    // OP-1: a surprise of a tree that is switched off is neither due nor asked
    const r = await page.evaluate(() => {
      const ct = window.__ct, off = Object.keys(ct.TREES).find(k => ct.TREES[k].off);
      ct.S.deck['sur-fx-test'] = { id: 'sur-fx-test', kind: 'sur', fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1', his: '1.d4', book: '1.e4', tree: off, gameId: 'x', opp: 'fx', lastUci: 'd2d4', due: '2000-01-01', step: -1, reps: 0, lapses: 0 };
      const due = ct.surDue().some(x => x.id === 'sur-fx-test');
      delete ct.S.deck['sur-fx-test'];
      return { off, due };
    });
    check(!!r.off && !r.due, `OP-1: a surprise of the switched-off tree (${r.off}) is not due`);

    // OP-8 (sparring v2, docs/specs/2026-12-18-sparring.md test 19): an unlearned line offers "Learn this line, then spar it", never Train.
    // The Dragon has no line learned in the backup: every line of it is offered that way (nothing blocks learning).
    await go(page, 'spar', 1500);
    const op8 = await page.evaluate(() => {
      const t = document.querySelector('details.sptree[data-t="dragon"]'); if (!t) return null;
      t.open = true; for (const d of t.querySelectorAll('details')) d.open = true;
      const btns = [...t.querySelectorAll('[data-learn]')];
      return { n: btns.length, lines: window.__ct.TREES.dragon.P.filter(P => !window.__ct.pieceItem(P)).length, bad: btns.filter(b => b.disabled || b.textContent !== 'Learn this line, then spar it').map(b => b.textContent), train: /\bTrain\b/.test(t.innerText) };
    });
    check(!!op8 && op8.n === op8.lines && op8.n > 0 && !op8.bad.length && !op8.train, 'OP-8: an unlearned line offers Learn this line, then spar it, never Train: ' + JSON.stringify(op8));

    // OP-9: a game that ended at 1.d4 did not follow the line to its end
    const m9 = await page.evaluate(() => window.__ct.caroMatch({ id: 'fx-op9', san: ['d4'], color: 'b', uci: ['d2d4'] }));
    check(!m9 || m9.who !== 'end' || m9.short === true, 'OP-9: a one-move game is "short", not "followed to the end": ' + JSON.stringify(m9 && { who: m9.who, short: m9.short, L: m9.L }));

    // OP-5: the review counter moves with each answer
    await go(page, 'white', 1500);
    await page.evaluate(() => document.querySelector('#rev').click());
    const posOf = f => f.split(' ').slice(0, 3).join(' ');
    const seen = [];
    for (let n = 0; n < 4; n++) {
      if (!await waitFor(page, () => !!document.querySelector('#hint') && window.__tb && window.__tb.inputOn, 15000)) break;
      await sleep(300);
      const st = await page.evaluate(() => ({ fen: window.__tb.fen(), cnt: document.querySelector('.topbar .cnt')?.textContent, bar: document.querySelector('.topbar .progress i')?.style.width }));
      seen.push(st.cnt + ' ' + st.bar);
      const san = await page.evaluate(pos => { const T = window.__ct.TREES.white, reg = window.__ct.regOf(T), { today, now } = window.__ct.nowCtx(); const ids = (reg.byPos.get(pos) || []); const due = ids.filter(id => window.__ct.CD.isDue(window.__ct.cardsOf(T)[id] || { due: '9999' }, today, now)); return reg.cards.get((due[0] || ids[0])).san; }, posOf(st.fen));
      await playUci(page, await sanToUci(page, st.fen, san)); await sleep(900);
      if (await page.$('#nx')) { await page.click('#nx'); await sleep(500); }
    }
    const nums = seen.map(s => +(s.match(/^(\d+) \//) || [])[1]);
    check(nums.length >= 3 && nums[1] > nums[0] && nums[2] > nums[1], 'OP-5: the counter goes up with each answer: ' + seen.join(' ; '));
  });

  /* ---------- drills (D2, D8, D9) ---------- */
  await session({}, async page => {
    const bc = await page.evaluate(() => window.__ct.bossCandidates().map(x => x.e.wb));
    check(bc.length > 0 && bc.every(w => w < 88), `D2: no boss starts at +6 or more (${bc.length} candidates, max ${Math.max(...bc)}%)`);
    await go(page, 'boss', 2500);
    const t = await text(page);
    check(!/Boss beaten/.test(t), 'D2: the boss is not beaten before the first move');

    // D8: the missed-positions end screen
    await go(page, 'deck', 2500);
    for (let n = 0; n < 40; n++) {
      if (await page.$('#backtoday')) break;
      if (await page.$('#hint')) { await page.click('#hint'); await page.click('#hint'); await sleep(900); } // (the second tap shows the answer)
      const b = await page.$('#cont, #actions button:last-child, #nx, #next'); if (b) { await b.click().catch(() => {}); await sleep(700); } else await sleep(500);
    }
    const end = await text(page);
    check(/Most of these were/.test(end) ? !/Most of these were [A-Z]/.test(end) : true, 'D8: lower case mid-sentence: ' + (end.match(/Most of these were[^.]*/) || ['(no such line)'])[0]);
  });
  await session({}, async page => {
    await page.setViewportSize({ width: 3440, height: 1440 });
    await go(page, 'calc', 3000);
    const r = await page.evaluate(() => { const seen = [...document.querySelectorAll('#prompt, #msg')].filter(e => e.textContent.trim() && e.getClientRects().length); return { fs: seen.length ? Math.min(...seen.map(e => parseFloat(getComputedStyle(e).fontSize))) : 0, over: document.documentElement.scrollHeight - innerHeight }; });
    check(r.fs >= 18, 'D9: the text beside the board is ' + r.fs + 'px on 3440x1440');
    check(r.over <= 1, 'D9: the page does not scroll (' + r.over + 'px over)');
  });

  console.log(failures.length ? `fixlearn: ${failures.length} failed` : 'fixlearn: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await fixlearn({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
