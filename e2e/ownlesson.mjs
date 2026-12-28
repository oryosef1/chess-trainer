// Learning lines he brought (docs/specs/2026-12-27-own-openings.md, step 3): the chapter as the goal, a lesson of a line with no quiz, plan or
// explanation from start to end, his notes as plain text, the engine's one sentence on a weak move (the engine stood in for with
// window.__ct.retrySearch), no position looked at twice, the way to change the move and back. Every study here is made up.
//   CT_E2E=ownlesson node e2e/run.mjs   (CT_ONLY=phone-en picks devices; CT_SHOTS=<dir> saves the screens)
import { Chess } from '../lib/chess.js';
import { launch, errors, visibleEnglish, noHorizontalScroll, tapMore, openFold } from './helpers.mjs';

const DEVICES = [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['wide-en', false, 'en']];
const sleep = ms => new Promise(r => setTimeout(r, ms));

const MARK = 'Quillon';
const HOSTILE = '<img src=x onerror=window.__pwn=1>';
const tags = chapter => `[Event "${MARK} study: ${chapter}"]\n[ChapterName "${chapter}"]\n[Orientation "white"]\n\n`;
const STUDY = [
  tags(`${MARK} italian`) + `1. e4 {Take the centre. [%eval 0.2] [%clk 0:10:00]} e5 {Black answers in kind.} 2. Nf3 {${HOSTILE} Attack the pawn on e5 at once, and keep the king safe: there is no hurry to do anything else with the queen side pieces yet.} Nc6 3. Bc4 {[%csl Gf7][%cal Gc4f7] Aim at f7.} Bc5 (3... Nf6 4. d3) 4. a3 *`,
  tags(`${MARK} rare`) + '1. e4 h6 2. a3 a6 3. h3 *', // (no built-in line has a word for these)
].join('\n\n');
const fenAfter = moves => { const c = new Chess(); for (const m of moves.split(' ')) c.move(m); return c.fen(); };
const BEFORE = fenAfter('e4 e5 Nf3 Nc6 Bc4 Bc5'), AFTER = fenAfter('e4 e5 Nf3 Nc6 Bc4 Bc5 a3');

export async function ownlesson({ url, browser }) {
  let fails = 0;
  const check = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ownlesson: ${name}${ok ? '' : '  <= ' + String(info).slice(0, 500)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, shots = process.env.CT_SHOTS || null;

  for (const [dev, phone, lang] of DEVICES) {
    if (only && !only.includes(dev)) continue;
    const en = lang === 'en';
    const d = await launch({ phone, lang, baseURL: url, browser }), page = d.page, errs = errors(page);
    const go = async (h, ms = 1200) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); };
    const tap = async sel => { await page.waitForSelector(sel, { timeout: 30000 }); await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(200); if (phone) await page.tap(sel); else await page.click(sel); await sleep(400); };
    const snap = async name => { if (shots) await page.screenshot({ path: `${shots}/ownlesson-${dev}-${name}.png` }); };
    const fine = async (what, root = '#view') => {
      const s = await noHorizontalScroll(page);
      check(`${dev} ${what}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`);
      const bad = await page.evaluate(() => ({ ran: window.__pwn || 0, imgs: document.querySelectorAll('img[src="x"], [onerror]').length }));
      check(`${dev} ${what}: a note with HTML in it is only text`, !bad.ran && !bad.imgs, JSON.stringify(bad));
      if (en) return;
      await sleep(300);
      const left = (await visibleEnglish(page, [MARK, `${MARK} italian`, `${MARK} rare`], root)).filter(x => !/^[\w-]+$/.test(x));
      check(`${dev} ${what}: no English left`, !left.length, JSON.stringify(left.slice(0, 6)));
    };
    const state = () => page.evaluate(() => { const r = window.__ct && window.__ct.line; return r ? { k: r.k(), round: r.round(), moves: r.moves, asked: r.asked, id: r.id, on: !!window.__tb.inputOn } : null; });
    const why = () => page.evaluate(() => document.querySelector('#view #why')?.innerText.replace(/\s+/g, ' ').trim() || '');
    const notes = () => page.$$eval('#view #why .ownnote span[data-notr]', a => a.map(x => x.textContent));
    const mv = async san => {
      const fen = await page.evaluate(() => window.__tb.fen()), m = new Chess(fen).move(san);
      await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]); await sleep(500);
    };
    // waits until he is asked a move (or the lesson has ended) -> the state, or null at the end
    const turn = async () => {
      for (let i = 0; i < 200; i++) {
        if (await page.$('#view #nx')) return null;
        const s = await state();
        if (s && s.on && s.k < s.moves.length && s.k % 2 === 0) { await sleep(400); const t = await state(); if (t && t.on && t.k === s.k && t.round === s.round) return t; }
        await sleep(150);
      }
      throw new Error('no move was asked');
    };
    // plays a lesson to its end; at(state) is called each time a move is asked, before it is played
    const lesson = async at => {
      for (let i = 0; i < 40; i++) {
        const s = await turn();
        if (!s) return;
        if (at) await at(s);
        await mv(s.moves[s.k]);
      }
      throw new Error('the lesson did not end');
    };
    try {
      await page.goto(`${url}/?dev&fresh#openings`);
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 90000 });
      await sleep(1200);
      // the engine: 4.a3 is weak (its own 4.c3 keeps 57%, a3 leaves 39%), everything else is fine
      await page.evaluate(async ([before, after]) => {
        const { Chess } = await import('/lib/chess.js'), pos = f => f.split(' ').slice(0, 3).join(' ');
        window.__asked = [];
        window.__ct.retrySearch = async (f, o) => {
          // a typed move being graded (the line's move and his, named in `only`): his is clearly worse; no look at a line's move
          if (o && o.only) return { l: o.only.map((u, i) => ({ t: 'cp', v: i ? -300 : 30, dp: 16, pv: [u] })) };
          window.__asked.push(pos(f));
          const m = new Chess(f).moves({ verbose: true })[0], weak = pos(f) === pos(before);
          return { l: [{ t: 'cp', v: weak ? 80 : pos(f) === pos(after) ? -120 : 30, dp: 10, pv: [weak ? 'c2c3' : m.from + m.to] }] };
        };
      }, [BEFORE, AFTER]);
      errs.clear();

      await openFold(page, 'opmore'); await tapMore(page, '#ownimport'); await page.waitForSelector('#ownsheet #oitext', { timeout: 30000 });
      await page.fill('#oitext', STUDY); await tap('#oicheck'); await page.waitForSelector('#ownsheet #oiadd', { state: 'attached', timeout: 90000 }); await sleep(500);
      await tap('#oistart [data-v="off"]'); await tap('#oiadd'); await tap('#ownx'); await sleep(900); // (two chapters do not cover the starter lines: Keep is preselected)

      // the chapter is the goal
      const text = () => page.evaluate(() => document.querySelector('#view').innerText.replace(/\s+/g, ' '));
      await go('openings'); await snap('openings');
      check(`${dev} Openings names the chapter and how far he is in it`, !en || (await text()).includes(`${MARK} italian: 0 of 2 lines learned`), (await text()).slice(0, 400));
      await fine('Openings');
      const { route, lineRoute } = await page.evaluate(() => ({ route: window.__ct.TREES.white.route, lineRoute: window.__ct.TREES.white.line }));
      const ids = await page.evaluate(() => Object.fromEntries(window.__ct.TREES.white.P.map(P => [P.moves, P.id])));
      await go(route, 1500); await snap('opening'); await fine('the opening page');
      check(`${dev} and so does the opening's page`, !en || (await text()).includes(`${MARK} italian: 0 of 2 lines learned`), (await text()).slice(0, 400));

      await tap('#view #learn');
      await page.waitForFunction(() => !!window.__ct.line, null, { timeout: 30000 });
      const first = await state();
      check(`${dev} no games: the first line of the file comes first`, first.moves.join(' ') === 'e4 e5 Nf3 Nc6 Bc4 Bc5 a3', first.moves.join(' '));

      // the guided round
      const seen = {};
      let wrong = false;
      await lesson(async s => {
        if (s.round === 'guided') {
          seen[s.k] = { why: await why(), notes: await notes() };
          await snap(`learn-${s.k}`); await fine(`move ${s.k / 2 + 1}`);
          if (s.k === 6) {
            const btn = await page.$$eval('#view #why [data-chg]', a => a.map(b => b.textContent));
            check(`${dev} the weak move: the warning offers to change it`, btn.length === 1, JSON.stringify(btn));
            await tap('#view #why [data-chg]'); await page.waitForSelector('#anaview', { timeout: 30000 }); await sleep(1500); await snap('change');
            await page.evaluate(() => history.back()); await sleep(1500);
            const back = await state();
            check(`${dev} back from the board: the lesson is where it was`, !(await page.$('#anaview')) && back && back.k === 6 && back.on, JSON.stringify(back));
          }
        } else if (!wrong && s.k === 0) {
          wrong = true;
          await mv('d4'); await sleep(900);
          await snap('wrong'); await fine('a wrong move from memory');
          await tap('#view #more'); await sleep(500);
          const box = await page.evaluate(() => document.querySelector('#view .bsheet, #view')?.innerText.replace(/\s+/g, ' ') || '');
          check(`${dev} after a wrong move "Show me" has his note`, box.includes('Take the centre.'), box.slice(0, 400));
          await snap('showme'); await fine('Show me');
          await turn();
        }
      });
      // (1.e4 is a move the built-in lines play too, so it keeps their sentence)
      check(`${dev} move 1: his note without the engine marks`, (!en || seen[0].why.endsWith('Your note: Take the centre.')) && !seen[0].why.includes('%') && seen[0].notes.join('|') === 'Take the centre.', JSON.stringify(seen[0]));
      check(`${dev} move 2: the note on the reply, then the note on the move, HTML as letters`, seen[2].notes.length === 2 && seen[2].notes[0] === 'Black answers in kind.' && seen[2].notes[1].startsWith(`${HOSTILE} Attack`) && (!en || seen[2].why.includes('Your note on 1...e5:')), JSON.stringify(seen[2]));
      check(`${dev} move 3: a note of the file with marks has only its words`, seen[4].notes.join('|') === 'Aim at f7.', JSON.stringify(seen[4]));
      check(`${dev} move 4: the engine's one sentence, with both numbers`, !en || seen[6].why.startsWith('Your line plays 4.a3. The engine prefers 4.c3 to your 4.a3: 57% against 39%.'), JSON.stringify(seen[6]));
      check(`${dev} no warning on the other moves`, [0, 2, 4].every(k => !/engine|המנוע/.test(seen[k].why)), JSON.stringify(seen));
      await snap('ended'); await fine('the end of the lesson');
      await tap('#view #nx');
      await page.waitForSelector('#view #more', { timeout: 30000 }); await sleep(800);
      await snap('done'); await fine('done');
      const goal = await page.evaluate(() => document.querySelector('#view #goal')?.innerText || '');
      check(`${dev} done: the chapter is the goal, one of two`, en ? goal === `${MARK} italian: 1 of 2 lines learned` : goal.includes(`${MARK} italian`), goal);

      // the next line of the chapter: nothing is looked at twice
      await page.evaluate(() => { delete window.__ct.line; });
      await tap('#view #more');
      await page.waitForFunction(() => !!window.__ct.line, null, { timeout: 30000 });
      const second = await state();
      check(`${dev} then the chapter's other line`, second.moves.join(' ') === 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3', second.moves.join(' '));
      await lesson(async s => { if (s.round === 'guided') { await snap(`second-${s.k}`); await fine(`second line, move ${s.k / 2 + 1}`); } });
      // a line of another chapter with nothing written for it: no note, no quiz, no plan; from start to end it says only what is certain
      await tap('#view #nx');
      await page.waitForSelector('#view #more', { timeout: 30000 }); await sleep(800);
      await page.evaluate(() => { delete window.__ct.line; });
      await tap('#view #more');
      await page.waitForFunction(() => !!window.__ct.line, null, { timeout: 30000 });
      const third = await state(), bare = {};
      check(`${dev} then the next chapter`, third.moves.join(' ') === 'e4 h6 a3 a6 h3', third.moves.join(' '));
      await lesson(async s => { if (s.round === 'guided') { bare[s.k] = await why(); await snap(`bare-${s.k}`); await fine(`bare line, move ${s.k / 2 + 1}`); } });
      check(`${dev} a move with nothing written for it says which move the line plays`, !en || (bare[2] === 'Your line plays 2.a3.' && bare[4] === 'Your line plays 3.h3.'), JSON.stringify(bare));
      await snap('bare-ended'); await fine('the end of the bare lesson');
      await tap('#view #nx');
      await page.waitForSelector('#view #more, #view .panel', { timeout: 30000 }); await sleep(800);
      await snap('bare-done'); await fine('the bare line done');
      check(`${dev} a chapter of one line names no goal`, !(await page.$('#view #goal')), await text());
      const asked = await page.evaluate(() => window.__asked);
      check(`${dev} no position was looked at twice`, asked.length > 4 && new Set(asked).size === asked.length, `${asked.length} asked, ${new Set(asked).size} positions`);

      // the line's page keeps the warning
      await go('openings', 600); await go(`${lineRoute}-${ids['e4 e5 Nf3 Nc6 Bc4 Bc5 a3']}`, 1500);
      await snap('linepage'); await fine('the line page');
      check(`${dev} the line's page says it too`, !!(await page.$('#view #why [data-chg]')) && (!en || (await why()).includes('The engine prefers 4.c3 to your 4.a3')), await why());

      // the same moves again with one new comment: the note can be added on its own, and undone on its own
      const noteDocs = () => page.evaluate(() => JSON.stringify(Object.values(window.__ct.S.deck).filter(x => x.kind === 'ownnote')));
      await go('openings'); await openFold(page, 'opmore'); await tapMore(page, '#ownimport'); await page.waitForSelector('#ownsheet #oitext', { timeout: 30000 });
      await page.fill('#oitext', STUDY.replace('4. a3 *', '4. a3 {A quiet move, said later.} *')); await tap('#oicheck');
      await page.waitForSelector('#ownsheet #oiadd', { state: 'attached', timeout: 90000 }); await sleep(700); await snap('again'); await fine('the same lines again', '#ownsheet');
      const offer = await page.evaluate(() => [document.querySelector('#ownsheet .sh b').textContent, document.querySelector('#ownsheet #oiadd').hidden ? '' : document.querySelector('#ownsheet #oiadd').textContent]);
      check(`${dev} lines that are his already: the note alone is offered`, !en || offer.join('|') === 'These lines are already yours.|Add 1 note', JSON.stringify(offer));
      await tap('#oiadd'); await sleep(600); await snap('noteadded'); await fine('a note added', '#ownsheet');
      check(`${dev} and added`, (await noteDocs()).includes('A quiet move, said later.'), await noteDocs());
      await tap('#ownundo'); await sleep(900);
      const rest = await noteDocs();
      check(`${dev} its Undo takes that note alone`, !rest.includes('A quiet move') && rest.includes('Take the centre.'), rest.slice(0, 300));

      // Undo of the import takes the notes with it
      await go('openings'); await openFold(page, 'opmore'); await tapMore(page, '#ownlist'); await sleep(900);
      for (let i = 0; i < 6 && await page.$('#ownrows [data-u="0"]'); i++) await tap('#ownrows [data-u="0"]');
      const kept = await page.evaluate(() => JSON.stringify(Object.values(window.__ct.S.deck).filter(x => x.kind === 'ownnote')));
      check(`${dev} after Undo no note is kept`, !kept.includes('Take the centre') && !kept.includes('onerror'), kept.slice(0, 300));
      check(`${dev} no page or console error`, errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(`${dev} the walk ran`, false, e.message.split('\n')[0]); await snap('broke'); }
    await d.close();
  }
  return fails;
}
