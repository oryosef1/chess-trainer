// The coach teaches a line he does not know, in a coached game (docs/specs/2026-12-29-coach-teaches.md). A new profile with the starter repertoire,
// phone and computer, English and Hebrew.
//   1. a new move is shown before he has to guess it (the move, a green arrow, its reason; the clock waits), the engine stays in the line, and at its
//      end the line is learned: the same marker, move cards and day count as after the lesson of the same line. A move he knows is not shown again.
//   2. he leaves early: the line is not learned, the moves he was shown keep their cards, and the lesson goes on after them
//   3. a reload in the middle: the game goes on with the same line, and it ends learned
//   4. after the book the menu offers "Show me a move"; the move made after asking is not checked (the same blunder without asking is) and is
//      not one of the end screen's swings
//   5. a line reached by another move order is taught there (no &fresh: the dev profile's trees, no cards)
//   6. the engine fails after a taught move: Retry shows the move again
//   7. the turn that says "Line learned" asks no threat question
//   CT_E2E=coachteach npm run e2e   (CT_ONLY=phone-en picks one, CT_SHOTS=dir keeps the screenshots elsewhere)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from '../lib/chess.js';
import { launch, errors, noHorizontalScroll, visibleEnglish, SHOTS } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const NEW = /^(New move|מסע חדש):/;

const booted = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
const state = page => page.evaluate(() => {
  const q = s => document.querySelector(s)?.textContent || '';
  return { prompt: q('#prompt'), msg: q('#msg'), why: q('#teachwhy'), learned: q('#linelearned'), arrow: !!document.querySelector('.ar-good'), running: !!document.querySelector('#ckMe.run'), fen: window.__tb?.fen(), on: !!window.__tb?.inputOn };
});
const move = (page, fen, san) => { const m = new Chess(fen).move(san); return page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]); };
// his turn: the board waits, on a position other than `not`
const myTurn = (page, not = '') => page.waitForFunction(f => window.__tb?.inputOn && window.__tb.fen() !== f && !/^…/.test(document.querySelector('#prompt')?.textContent || '…'), not, { timeout: 60000 });
// what learning leaves behind: the line markers, the move cards (their times apart) and the day's new moves
const learnState = page => page.evaluate(() => {
  const c = window.__ct, strip = o => JSON.parse(JSON.stringify(o, (k, v) => (/^(at|learnedAt|t|added)$/.test(k) ? undefined : v)));
  const cards = {};
  for (const T of c.allTrees()) for (const [id, card] of Object.entries(c.cardsOf(T))) cards[`${T.key}:${id}`] = strip(card);
  return { marks: Object.entries(c.S.deck).filter(([k]) => k.startsWith('k-')).map(([k, v]) => [k, strip(v)]).sort(), cards: Object.entries(cards).sort(), newMoves: c.daily().newMoves || 0 };
});
const lineOf = (page, id) => page.evaluate(id => { for (const T of window.__ct.allTrees()) { const P = T.P.find(x => x.id === id); if (P) return { id, name: P.name, moves: P.moves.split(' ') }; } return null; }, id);
const saved = page => page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('coachSave:')); return k ? JSON.parse(localStorage.getItem(k)) : null; });
// Hebrew wraps moves in isolates and translates a line's name: its moves are what both languages show
const bare = t => t.replace(/[\u2066-\u2069\u200e\u200f]/g, ''), movesIn = name => name.split(': ').pop();
const plyOf = fen => { const f = fen.split(' '); return (Number(f[5]) - 1) * 2 + (f[1] === 'b' ? 1 : 0); };

export async function coachteach({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), fails = [], dir = process.env.CT_SHOTS || SHOTS;
  mkdirSync(dir, { recursive: true });
  for (const [dev, phone, lang] of [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['desk-en', false, 'en'], ['desk-he', false, 'he']]) {
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    const check = (ok, what, detail = '') => { if (!ok) fails.push(`${dev} ${what}: ${String(detail).slice(0, 400)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${what}${ok ? '' : ': ' + String(detail).slice(0, 400)}`); return ok; };
    const sessions = [];
    // init: a script run before the app's own; fresh: a new profile with the starter repertoire
    const open = async ({ init, fresh = true } = {}) => {
      const L = await launch({ phone, lang, baseURL: url, browser });
      if (init) await L.page.addInitScript(init);
      await L.page.context().route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort()); // no outside service from a test
      L.errs = errors(L.page); sessions.push(L);
      await L.page.goto(`${url}/?dev${fresh ? '&fresh' : ''}#play`); await booted(L.page); await sleep(900);
      return L.page;
    };
    const shot = async (page, name) => {
      await sleep(400); await page.screenshot({ path: join(dir, `coachteach-${dev}-${name}.png`) });
      check((await noHorizontalScroll(page)).ok, `${name}: no sideways scroll`);
      // (the menu's sub line of a timed coach game has no Hebrew yet; it is not this feature's)
    if (lang === 'he') { const en = (await visibleEnglish(page)).filter(x => !/^[\w-]+$/.test(x) && !/engine about \d+ · /.test(x)); check(!en.length, `${name}: no English left`, JSON.stringify(en.slice(0, 5))); }
    };
    const start = async (page, color = 'w', clock = true) => {
      await page.waitForSelector('#go', { timeout: 30000 });
      await page.click(`.chips[data-g="color"] [data-v="${color}"]`);
      if (clock) await page.click('.chips[data-g="clock"] [data-v]:not([data-v="off"])');
      await page.click('#go'); await myTurn(page);
    };
    // play the moves he is shown until the line is learned, or until he has played `stop` of them. -> the plies taught
    const follow = async (page, { stop = 99, line = null } = {}) => {
      const taught = [];
      for (let n = 0; n < 30 && taught.length < stop; n++) {
        const s = await state(page);
        if (s.learned || !NEW.test(s.prompt)) break;
        const ply = plyOf(s.fen), san = s.prompt.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(NEW, '').trim().replace(/^\d+\.+/, '').replace(/\.$/, ''); // (Hebrew wraps a move in isolates)
        if (line) check(line.moves[ply] === san, `the move shown at ply ${ply} is the line's`, `${san} / ${line.moves[ply]}`);
        check(!!s.why && s.arrow && !s.running, `ply ${ply}: the reason, the arrow, the clock waiting`, JSON.stringify(s));
        await move(page, s.fen, san); taught.push(ply);
        await myTurn(page, s.fen);
      }
      return taught;
    };
    const resign = async page => { await page.click('#resign'); await page.click('#resign'); await page.waitForSelector('#again', { timeout: 20000 }); await sleep(500); };

    try {
      /* 1. the whole line */
      const page = await open();
      await start(page);
      const s0 = await state(page), before = await learnState(page);
      check(!(await page.$('#showme')), 'in the book the menu offers no move');
      check(NEW.test(s0.prompt) && /1\.\u2069?[a-hNBRQKO]/.test(s0.prompt), 'his first move is new: it is shown', s0.prompt);
      await shot(page, '1-new-move');
      check(!before.marks.length && !before.cards.length, 'a new profile has no card', JSON.stringify(before).slice(0, 200));
      await follow(page, { stop: 1 });
      const id = (await saved(page))?.teach, line = id && await lineOf(page, id);
      check(!!line && line.moves.length >= 5, 'the game keeps the line being taught', id);
      const one = await learnState(page);
      check(one.cards.length === 1 && !one.marks.length && one.newMoves === 1, 'the move he played has its card; the line is not learned yet', JSON.stringify(one).slice(0, 300));
      await shot(page, '2-second-new-move');
      await follow(page, { line });
      const sEnd = await state(page), after = await learnState(page);
      check(/Line learned:|למדת וריאנט:/.test(sEnd.learned) && bare(sEnd.learned).includes(movesIn(line.name)), 'at its end the coach says the line is learned', sEnd.learned);
      check(after.marks.some(([k]) => k === 'k-' + id), 'the line is marked', JSON.stringify(after.marks));
      // the book goes on into a longer line: its next move is shown, its reason above what was just learned
      const order = await page.evaluate(() => { const w = document.querySelector('#teachwhy'), l = document.querySelector('#linelearned'); return !w || (!!(w.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING) && w.getBoundingClientRect().bottom <= document.querySelector('#gact').getBoundingClientRect().top + (innerWidth < 760 ? 0 : innerHeight)); });
      check(order, 'the reason of the next new move is above the learned line, in sight', sEnd.why);
      await shot(page, '3-line-learned');
      await resign(page);
      const end = await page.evaluate(() => ({ done: document.querySelector('#learnedhere')?.textContent || '', met: document.querySelector('#learnmet')?.closest('.row').previousElementSibling.textContent || '' }));
      check(bare(end.done).includes(movesIn(line.name)) && !bare(end.met).includes(movesIn(line.name)), 'the end screen lists it as learned, not as met', JSON.stringify(end));
      await shot(page, '4-end');
      // a new game: what he knows now he has to find himself
      await page.click('#again'); await sleep(900); await start(page);
      const again = await state(page);
      check(!NEW.test(again.prompt) && !again.why && !again.arrow, 'a move he knows is not shown', again.prompt);
      await move(page, again.fen, line.moves[0]); await myTurn(page, again.fen);
      await resign(page);

      /* the same line in the openings lesson leaves the same things behind */
      const lesson = await open();
      await lesson.evaluate(id => { const c = window.__ct; for (const T of c.allTrees()) { const P = T.P.find(x => x.id === id); if (P) return c.startLearn(P); } }, id);
      for (let i = 0; i < 200 && !(await lesson.$('#nx')); i++) {
        if (await lesson.$('#qopts')) { for (const b of await lesson.$$('#qopts button')) { if (await lesson.$('#qnext, #nx')) break; await b.click().catch(() => {}); await sleep(150); } if (await lesson.$('#qnext')) await lesson.click('#qnext'); await sleep(300); continue; }
        if (await lesson.$('#go2')) { await lesson.click('#go2'); await sleep(300); continue; }
        const at = await lesson.evaluate(() => { const r = window.__ct.line, tb = window.__tb; return tb?.inputOn && r ? { fen: tb.fen(), san: r.moves[r.k()] } : null; });
        if (at) await move(lesson, at.fen, at.san).catch(() => {});
        await sleep(400);
      }
      check(!!(await lesson.$('#nx')), 'the lesson of the line ends');
      const real = await learnState(lesson);
      check(JSON.stringify(real.marks) === JSON.stringify(after.marks), 'the same line markers as the lesson', `${JSON.stringify(real.marks)} / ${JSON.stringify(after.marks)}`);
      check(JSON.stringify(real.cards) === JSON.stringify(after.cards), 'the same move cards as the lesson', `${JSON.stringify(real.cards)} / ${JSON.stringify(after.cards)}`);
      check(real.newMoves === after.newMoves, 'the same count of new moves today', `${real.newMoves} / ${after.newMoves}`);

      /* 2. he leaves early */
      const early = await open();
      await start(early);
      await follow(early, { stop: 2 });
      await resign(early);
      const left = await learnState(early), first = await early.evaluate(() => window.__ct.S.meta.learnFirst || []);
      check(!left.marks.length, 'left early: the line is not learned', JSON.stringify(left.marks));
      check(left.cards.length === 2, 'the two moves he was shown keep their cards', JSON.stringify(left.cards));
      check(first.includes(id), 'the line is first in his openings queue', JSON.stringify(first));
      const end2 = await early.evaluate(() => ({ done: !!document.querySelector('#learnedhere'), met: !!document.querySelector('#learnmet') }));
      check(!end2.done && end2.met, 'the end screen offers to learn it', JSON.stringify(end2));
      check(!(await state(early)).arrow, 'no arrow stays on the board after the game');
      await shot(early, '5-left-early');
      await early.click('#learnmet');
      await early.waitForFunction(() => window.__ct.line && window.__tb?.inputOn, null, { timeout: 30000 });
      const from = await early.evaluate(() => ({ newFirst: window.__ct.line.newFirst, k: window.__ct.line.k() }));
      check(from.newFirst === 4, 'the lesson goes on after the moves he was shown', JSON.stringify(from));

      /* 3. a reload in the middle */
      const re = await open();
      await start(re, 'w', false);
      await follow(re, { stop: 2 });
      const mid = await state(re);
      await re.reload(); await booted(re); await sleep(900);
      await re.click('#resume'); await myTurn(re);
      const back = await state(re);
      check(back.prompt === mid.prompt && back.why === mid.why && back.arrow, 'after a reload the same new move is shown', `${mid.prompt} / ${back.prompt}`);
      await follow(re, { line });
      const s3 = await state(re), done = await learnState(re);
      check(!!s3.learned && done.marks.some(([k]) => k === 'k-' + id), 'and the line ends learned', s3.learned || s3.prompt);
      await re.click('#resign'); await re.click('#resign'); await re.waitForSelector('#again', { timeout: 20000 });

      /* after the book: 1.d4 e5 2.dxe5 Nc6 is no line of his, and 3.Qd4 gives the queen away */
      const out = await open();
      await start(out); // (a game with one move made: it writes the save that the next one replaces)
      const o0 = await state(out);
      await move(out, o0.fen, 'e4'); await myTurn(out, o0.fen);
      await out.evaluate(() => {
        const k = Object.keys(localStorage).find(x => x.startsWith('coachSave:'));
        localStorage.setItem(k, JSON.stringify({ color: 'w', mode: 'coached', routine: false, clock: '900+10', sans: ['d4', 'e5', 'dxe5', 'Nc6'], myTime: 600000, hisTime: 600000, at: Date.now() }));
      });
      await out.reload(); await booted(out); await sleep(900);
      await out.click('#resume'); await myTurn(out);
      const o = await state(out);
      await move(out, o.fen, 'Qd4');
      await out.waitForSelector('#retry', { timeout: 60000 });
      check(true, 'a queen given away without asking is stopped');
      await out.click('#retry'); await myTurn(out);
      await out.click('.topbar .tmb');
      check(!!(await out.$('.tsheet #showme svg.ico path')), 'out of the book the menu offers a move, with an icon like the other rows');
      await shot(out, '7-menu');
      await out.click('#showme'); await sleep(300);
      const h = await out.evaluate(() => ({ prompt: document.querySelector('#prompt')?.textContent || '', why: document.querySelector('#hintwhy')?.textContent || '', arrow: !!document.querySelector('.ar-good'), running: !!document.querySelector('#ckMe.run') }));
      check(/^(Best move|המסע הטוב ביותר):/.test(h.prompt) && !!h.why && h.arrow && !h.running, 'the move, an arrow, one sentence; the clock waits', JSON.stringify(h));
      await shot(out, '8-shown');
      const at = await state(out);
      await move(out, at.fen, 'Qd4'); await myTurn(out, at.fen);
      check(!(await out.$('#retry')) && !(await out.$('#keepit')), 'the move made after asking is not checked');
      await resign(out);
      check(!(await out.$('[data-sw]')), 'and it is not one of the biggest swings');

      /* another move order: a Smith-Morra reached with 6.Bc4 before 5.Nxc3 */
      const other = await open({ fresh: false });
      const resumeAs = async (page, color, sans) => {
        await page.click(`.chips[data-g="color"] [data-v="${color}"]`); await page.click('#go'); await page.waitForFunction(() => window.__tb?.inputOn, null, { timeout: 60000 });
        await page.evaluate(([color, sans]) => {
          const k = Object.keys(localStorage).find(x => x.startsWith('coachSave:')) || 'coachSave:';
          localStorage.setItem(k, JSON.stringify({ color, mode: 'coached', routine: false, clock: '900+10', sans, myTime: 600000, hisTime: 600000, at: Date.now() }));
        }, [color, sans]);
        await page.reload(); await booted(page); await sleep(900);
        await page.click('#resume'); await myTurn(page);
      };
      await resumeAs(other, 'b', 'e4 c5 d4 cxd4 c3 dxc3 Bc4 e6 Nxc3 Nc6 Nf3 d6 O-O Nf6 Qe2'.split(' '));
      const t = await state(other);
      check(NEW.test(t.prompt) && /8\.\.\.\u2069?Be7/.test(t.prompt) && !!t.why && t.arrow && !t.running, 'another move order: the new move is shown with its reason', JSON.stringify(t));
      await shot(other, '9-other-order');

      /* the engine fails after a taught move */
      const dead = await open({ init: () => {
        const post = Worker.prototype.postMessage; // (dead: every position it is given is a mate, so no move comes back)
        Worker.prototype.postMessage = function (m, ...r) { return post.call(this, window.__dead && /^position /.test(m) ? 'position fen rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3' : m, ...r); };
      } });
      await start(dead);
      await follow(dead, { stop: 1 });
      const d0 = await state(dead);
      await dead.evaluate(() => { window.__dead = true; });
      await move(dead, d0.fen, bare(d0.prompt).replace(NEW, '').trim().replace(/^\d+\.+/, '').replace(/\.$/, ''));
      await dead.waitForSelector('#eretry', { timeout: 90000 });
      await dead.evaluate(() => { window.__dead = false; });
      await dead.click('#eretry'); await myTurn(dead);
      const d1 = await state(dead);
      check(d1.prompt === d0.prompt && d1.why === d0.why && d1.arrow && !d1.running, 'after a Retry the new move is shown again', `${JSON.stringify(d0)} / ${JSON.stringify(d1)}`);
      await follow(dead, { stop: 1 });
      check((await learnState(dead)).cards.length === 2, 'and the game goes on');

      /* the turn that says the line is learned asks nothing else (the dice would ask a threat question on every turn out of the book) */
      const quiet = await open({ init: () => { Math.random = () => 0.05; } });
      await start(quiet);
      await follow(quiet);
      const q = await state(quiet);
      check(!!q.learned && !(await quiet.$('#nothing')), 'the learned line stays on the screen, with no question over it', JSON.stringify(q));

      /* as Black: a game resumed at his first move */
      const black = await open();
      await black.evaluate(() => {
        const who = window.__ct.S && Object.keys(localStorage).find(k => k.startsWith('coachSave:'));
        if (who) localStorage.removeItem(who);
      });
      await black.click('.chips[data-g="color"] [data-v="b"]'); await black.click('#go');
      await black.waitForFunction(() => window.__tb?.inputOn, null, { timeout: 60000 });
      await black.evaluate(() => {
        const k = Object.keys(localStorage).find(x => x.startsWith('coachSave:')) || 'coachSave:';
        localStorage.setItem(k, JSON.stringify({ color: 'b', mode: 'coached', routine: false, clock: null, sans: ['e4'], myTime: 0, hisTime: 0, at: Date.now() }));
      });
      await black.reload(); await booted(black); await sleep(900);
      await black.click('#resume'); await myTurn(black);
      const b = await state(black);
      check(NEW.test(b.prompt) && /1\.\.\./.test(b.prompt), 'as Black his reply to 1.e4 is shown', b.prompt);
      await shot(black, '6-black');
    } catch (e) { check(false, 'the run', e.stack || e); }
    for (const L of sessions) { check(!L.errs.list.length, 'no page errors', L.errs.list.slice(0, 3).join(' | ')); await L.close(); }
  }
  if (!given) await browser.close();
  return fails.length;
}
