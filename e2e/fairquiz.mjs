// One verdict for a move, and quizzes that teach (js/openfair.js, js/truth.js askMarks; js/app.js piece, learnDone, sparRound).
//   1. the learning question: before the answer only the squares it names are marked; all of them after it; a move that is fine is "Also good"
//   2. the plan: asked first, one tap, then the text as the one explanation, and Next
//   3. a finished line: "Learn the next one" goes on in the same opening; with none left the button names the opening it goes to
//   4. Play it out: his fine move is said to be fine, is no slip, and the line's move is played
//   5. a slow or dead engine, in the learning run, the line's question and Play it out: a move that was not judged is never "Not this"; "Show me"
//      comes after 3 s, the verdict still arrives; with no engine it says it couldn't check, nothing is counted
// Phone, English and Hebrew.   CT_BACKUP=... CT_E2E=fairquiz node e2e/run.mjs   (CT_ONLY=phone-en picks one)
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const play = (page, fen, san) => { const m = new Chess(fen).move(san); return page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const marks = page => page.evaluate(() => [...new Set([...document.querySelectorAll('#b .mk-hint')].map(e => e.closest('[data-square]').getAttribute('data-square')))].sort());
const text = (page, sel) => page.evaluate(s => document.querySelector(s)?.textContent || '', sel);

// plays the line on the screen up to the next thing that waits for him: a question, the plan, or the result
async function drive(page) {
  for (let n = 0; n < 600; n++) {
    const s = await page.evaluate(() => {
      const l = window.__ct.line, q = document.querySelector('#qopts');
      const next = ['#go2', '#qnext'].find(x => document.querySelector(x));
      if (q) return { stop: q.dataset.plan ? 'plan' : 'quiz' };
      if (document.querySelector('#more, #totree')) return { stop: 'end' };
      if (next) return { click: next };
      if (document.querySelector('#nx')) return { click: '#nx' };
      return window.__tb?.inputOn && l && l.k() < l.moves.length ? { fen: window.__tb.fen(), san: l.moves[l.k()] } : {};
    });
    if (s.stop) return s.stop;
    if (s.click) { await page.click(s.click).catch(() => {}); await sleep(250); } else if (s.san) { await play(page, s.fen, s.san); await sleep(250); } else await sleep(200);
  }
  return 'stuck';
}

export async function fairquiz({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('fairquiz: no CT_BACKUP, skipped'); return 0; }
  const fails = [];
  const check = (where, name, ok, info = '') => { if (!ok) fails.push(`${where} ${name}: ${String(info).replace(/\n/g, ' | ').slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${where} ${name}${ok ? '' : ': ' + String(info).replace(/\n/g, ' | ').slice(0, 300)}`); return ok; };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;

  for (const lang of ['en', 'he']) {
    const where = `phone-${lang}`;
    if (only && !only.includes(where)) continue;
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    await page.route(/api\.chess\.com|lichess/, r => r.abort());
    const errs = errors(page), ign = opponentNames();
    const sweep = async what => {
      const sc = await noHorizontalScroll(page); check(where, `${what}: no horizontal scroll`, sc.ok, `${sc.scrollWidth}>${sc.clientWidth}`);
      if (lang === 'he') { await sleep(500); const en = (await visibleEnglish(page, ign)).filter(x => !/^[\w-]+$/.test(x)); check(where, `${what}: no English left`, !en.length, JSON.stringify(en.slice(0, 6))); }
      await shot(page, `fairquiz-${what.replace(/\W+/g, '-')}-${lang}`);
    };
    try {
      await openApp(page, 'today');
      await loadBackup(page, backup);
      // the engine's stand-in: every other move is as good as the line's
      const judge = () => page.evaluate(() => { window.__ct.retrySearch = async (f, o) => ({ l: (o.only || []).map(u => ({ t: 'cp', v: 0, dp: o.depth, pv: [u] })) }); });
      await judge();
      const start = (key, id) => page.evaluate(([key, id]) => { const T = __ct.TREES[key]; __ct.startLearn(T.P.find(p => p.id === id)); }, [key, id]);
      const pieceWhere = test => page.evaluate(src => { const f = new Function('p', `return ${src}`); for (const [key, T] of Object.entries(__ct.TREES)) for (const p of T.P) if (p.moves && f(p)) return { key, id: p.id, quiz: p.quiz, plan: p.plan, moves: p.moves }; return null; }, test);

      // 1. a question whose marks would give the answer away (the Najdorf's "Bc4, watching d5")
      const marked = await pieceWhere("p.quiz && (p.quiz.mark || []).length && p.quiz.mark.every(s => !p.quiz.q.includes(s)) && !p.quiz.fine && (p.id.startsWith('nj-'))");
      check(where, 'a Najdorf line whose question has marks of its own', !!marked);
      await start(marked.key, marked.id);
      let at = await drive(page);
      check(where, '1. its question is asked', at === 'quiz', at);
      const before = await marks(page);
      check(where, '1. before the answer no square is marked', !before.length, JSON.stringify(before));
      await sweep('question');
      const right = await page.evaluate(([san, Q]) => [...document.querySelectorAll('#qopts button')].findIndex(b => { const o = Q.options.find(o => o.san === san); return o && b.textContent.replace(/[⁦-⁩]/g, '') === o.t; }), [marked.quiz.before, marked.quiz]);
      if (lang === 'en') {
        await page.locator('#qopts button').nth(right).click(); await sleep(600);
        check(where, '1. after the answer the marks are there', (await marks(page)).join() === [...marked.quiz.mark].sort().join(), JSON.stringify([await marks(page), marked.quiz.mark]));
      }

      const gambit = async () => { await page.evaluate(() => { location.hash = 'evans'; }); await sleep(900); if (await page.$('#gstart')) { await page.click('#gstart'); await sleep(900); } };
      // 2. the plan, at the end of a finished Evans line; 3. "Learn the next one" stays in the Evans
      const evans = await page.evaluate(() => { const p = __ct.TREES.evans.P.find(p => p.quiz && p.plan); return { id: p.id, plan: p.plan, n: __ct.TREES.evans.P.length }; });
      await openApp(page, 'today'); await loadBackup(page, backup); await judge(); await gambit();
      await start('evans', evans.id);
      at = await drive(page);
      if (at === 'quiz') { for (let n = 0; n < 4 && !(await page.$('#qnext')); n++) { await page.locator('#qopts button:not([hidden])').first().click(); await sleep(600); } await page.click('#qnext'); at = await drive(page); }
      check(where, '2. the plan is asked at the end of the line', at === 'plan', at);
      const asked = await page.evaluate(() => ({ why: document.querySelector('#why').textContent, n: document.querySelectorAll('#qopts button').length }));
      check(where, '2. its text is not shown before the answer', asked.n === evans.plan.options.length && !(await page.$('#why .helpbox')) && !(await page.$('#nx')), JSON.stringify(asked));
      await sweep('plan asked');
      await page.locator('#qopts button').first().click(); await sleep(800);
      const after = await page.evaluate(() => ({ box: document.querySelector('#why .helpbox')?.textContent || '', opts: !!document.querySelector('#qopts'), next: !!document.querySelector('#nx'), msg: document.querySelector('#msg').textContent }));
      check(where, '2. one tap: the word, the text and Next, right or wrong', after.box.length > 20 && !after.opts && after.next && !!after.msg, JSON.stringify(after));
      await sweep('plan answered');
      await page.click('#nx'); await sleep(1200);
      const more = await text(page, '#more');
      await sweep('line done');
      await page.click('#more'); await sleep(1500);
      const nextTree = await page.evaluate(() => window.__ct.line && window.__ct.line.tree);
      check(where, '3. "Learn the next one" goes on in the Evans', nextTree === 'evans', JSON.stringify([nextTree, more]));

      // 3b. the last line of its opening: the button names the one it goes to
      await openApp(page, 'today'); await loadBackup(page, backup); await judge(); await gambit();
      await page.evaluate(last => { for (const p of __ct.TREES.evans.P) if (p.id !== last) __ct.S.deck['k-' + p.id] = { id: 'k-' + p.id, kind: 'caro2', piece: p.id, due: '2099-01-01', step: -1, reps: 0, lapses: 0, learnedAt: Date.now() }; }, evans.id);
      await start('evans', evans.id);
      at = await drive(page);
      if (at === 'quiz') { for (let n = 0; n < 4 && !(await page.$('#qnext')); n++) { await page.locator('#qopts button:not([hidden])').first().click(); await sleep(600); } await page.click('#qnext'); at = await drive(page); }
      await page.locator('#qopts button').first().click(); await sleep(800); await page.click('#nx'); await sleep(1200);
      const named = await text(page, '#more');
      check(where, '3. no Evans line left: the button names the opening', named !== more && /:/.test(named), JSON.stringify([more, named]));
      await sweep('opening done');

      // 4. Play it out: ...O-O where the line has ...c5 (the Grunfeld with 7.Bc4)
      await openApp(page, 'today'); await loadBackup(page, backup); await judge();
      const g = await pieceWhere("p.id === 'd-gr-bc4' || p.id === 'gd-gr-bc4'");
      check(where, 'the 7.Bc4 line is there', !!g);
      await page.evaluate(([key, id]) => { for (const p of __ct.TREES[key].P) __ct.S.deck['k-' + p.id] ||= { id: 'k-' + p.id, kind: 'caro2', piece: p.id, due: '2099-01-01', step: -1, reps: 0, lapses: 0, learnedAt: Date.now() }; __ct.S.spSeen = id; }, [g.key, g.id]);
      await page.evaluate(h => { location.hash = h; }, `spar-${g.key}-p-${g.id}`); await sleep(1800);
      const moves = g.moves.split(' '), ply = moves.indexOf('c5', 12);
      let said = '', on = false;
      for (let n = 0; n < 300 && !said; n++) {
        const s = await page.evaluate(() => ({ cont: !!document.querySelector('#cont'), input: !!window.__tb?.inputOn, fen: window.__tb?.fen(), id: window.__ct.spar?.target?.id, moves: window.__ct.spar?.target?.moves }));
        if (s.cont) { await page.click('#cont'); await sleep(400); continue; }
        if (await page.$('#act #nx')) { await page.click('#act #nx'); await sleep(600); continue; }
        if (!s.input) { await sleep(200); continue; }
        const c = new Chess(s.fen), i = (c.moveNumber() - 1) * 2 + (c.turn() === 'w' ? 0 : 1);
        if (i === ply && s.moves.split(' ')[i] === 'c5') { await play(page, s.fen, 'O-O'); on = true; await sleep(1500); said = await page.evaluate(() => document.querySelector('#view').innerText.replace(/\n/g, ' ')); break; }
        await play(page, s.fen, s.moves.split(' ')[i]); await sleep(250);
      }
      check(where, '4. the move in question was reached', on, await page.evaluate(() => JSON.stringify({ id: window.__ct.spar?.target?.id, fen: window.__tb?.fen(), view: document.querySelector('#view').innerText.slice(0, 200) })));
      const fineWords = lang === 'he' ? /גם/ : /O-O.{0,6}is fine too\. Your line plays .{0,4}c5/;
      check(where, '4. "O-O is fine too", no slip', fineWords.test(said.replace(/[⁦-⁩]/g, '')) && !(await page.$('#b .ar-bad')), said.slice(0, 250));
      await sweep('play it out');

      // 5. a slow engine (his other move is as good, but the answer takes 5 s), and one that fails every time
      const slow = () => page.evaluate(() => { window.__ct.asked = 0; window.__ct.retrySearch = async (f, o) => { window.__ct.asked++; await new Promise(r => setTimeout(r, 5000)); return { l: (o.only || []).map(u => ({ t: 'cp', v: 0, dp: o.depth, pv: [u] })) }; }; });
      const dead = () => page.evaluate(() => { window.__ct.asked = 0; window.__ct.retrySearch = async () => { window.__ct.asked++; throw new Error('no engine'); }; });
      const unsure = lang === 'he' ? /לא הצלחתי|לא ניתן|לבדוק/ : /Couldn't check that move/, miss = /Not this|לא זה/;
      const msg = () => text(page, '#msg');
      const learning = async (avoid = null) => { // the first move asked in a line new to him, and another legal move there (a move once called good stays good for the visit, js/openfair.js)
        await openApp(page, 'today'); await loadBackup(page, backup);
        await page.evaluate(() => { __ct.startLearn(__ct.TREES.caro.P[0]); });
        await waitFor(page, () => window.__ct.line && window.__tb?.inputOn);
        const s = await page.evaluate(() => ({ fen: window.__tb.fen(), san: window.__ct.line.moves[window.__ct.line.k()] }));
        return { ...s, other: new Chess(s.fen).moves().find(m => m !== s.san && m !== avoid && !/[+#]/.test(m) && !/^O/.test(m)) };
      };
      let l = await learning(); await slow(); await play(page, l.fen, l.other);
      check(where, '5. learning, slow: "Show me" while the engine looks', await waitFor(page, () => !!document.querySelector('#checkshow'), 4500) && !miss.test(await msg()), await msg());
      check(where, '5. learning, slow: the verdict still comes, no miss', await waitFor(page, () => window.__tb.inputOn && !document.querySelector('#checkshow'), 9000) && !miss.test(await msg()) && await page.evaluate(() => window.__ct.line.errors()) === 0, await msg());
      l = await learning(l.other); await dead(); await play(page, l.fen, l.other);
      check(where, '5. learning, no engine: couldn\'t check, "Show me", no miss', await waitFor(page, () => !!document.querySelector('#checkshow'), 8000) && unsure.test(await msg()) && await page.evaluate(() => window.__ct.line.errors()) === 0, await msg());
      await sweep('learning not checked');
      await page.click('#checkshow'); await sleep(500);
      check(where, '5. learning: "Show me" shows the move, still no miss', !!(await page.$('#b .ar-good')) && await page.evaluate(() => window.__ct.line.errors()) === 0, await msg());

      // the line's question: an option that is a move, with no engine to tell
      let tried = false;
      const quizzed = await page.evaluate(() => { const out = []; for (const [key, T] of Object.entries(__ct.TREES)) for (const p of T.P) if (p.moves && p.quiz && p.quiz.options.some(o => !o.ok && o.san)) out.push({ key, id: p.id, quiz: p.quiz }); return out.slice(0, 8); });
      for (const q of quizzed) {
        await openApp(page, 'today'); await loadBackup(page, backup); await judge(); await start(q.key, q.id);
        if (await drive(page) !== 'quiz') continue;
        const texts = await page.$$eval('#qopts button', bs => bs.map(b => b.textContent.replace(/[\u2066-\u2069]/g, '')));
        const i = lang === 'he' ? -1 : texts.findIndex(t => { const o = q.quiz.options.find(o => o.t === t); return o && !o.ok && o.san; });
        const tries = i >= 0 ? [i] : texts.map((_, n) => n);
        for (const n of tries) {
          await dead(); await page.locator('#qopts button').nth(n).click(); await sleep(900);
          if (await page.evaluate(() => window.__ct.asked > 0)) { tried = true; break; }
          if (await page.$('#qnext') || lang === 'en') break;
        }
        if (!tried) continue;
        check(where, '5. question, no engine: couldn\'t check, the option stays', unsure.test(await msg()) && !!(await page.$('#checkshow')) && await page.$$eval('#qopts button', bs => bs.every(b => !b.hidden || b.dataset.was)), await msg());
        await sweep('question not checked');
        await page.click('#checkshow'); await sleep(600);
        check(where, '5. question: "Show me" answers it and gives Next', !!(await page.$('#qnext')) && !miss.test(await msg()), await msg());
        break;
      }
      check(where, '5. a question with a move the engine is asked about was found', tried);

      // Play it out: another move at the same place, with no engine (a new visit: a move once called good stays good for the visit)
      await page.reload(); await openApp(page, 'today'); await loadBackup(page, backup); await dead();
      await page.evaluate(([key, id]) => { for (const p of __ct.TREES[key].P) __ct.S.deck['k-' + p.id] ||= { id: 'k-' + p.id, kind: 'caro2', piece: p.id, due: '2099-01-01', step: -1, reps: 0, lapses: 0, learnedAt: Date.now() }; __ct.S.spSeen = id; }, [g.key, g.id]);
      await page.evaluate(h => { location.hash = h; }, `spar-${g.key}-p-${g.id}`); await sleep(1800);
      let reached = false;
      for (let n = 0; n < 300 && !reached; n++) {
        const s = await page.evaluate(() => ({ cont: !!document.querySelector('#cont'), input: !!window.__tb?.inputOn, fen: window.__tb?.fen(), moves: window.__ct.spar?.target?.moves }));
        if (s.cont) { await page.click('#cont'); await sleep(400); continue; }
        if (await page.$('#act #nx')) { await page.click('#act #nx'); await sleep(600); continue; }
        if (!s.input) { await sleep(200); continue; }
        const c = new Chess(s.fen), i = (c.moveNumber() - 1) * 2 + (c.turn() === 'w' ? 0 : 1);
        if (i === ply && s.moves.split(' ')[i] === 'c5') { await play(page, s.fen, 'h6'); reached = true; break; } // (h6, not O-O: only the engine can tell about it)
        await play(page, s.fen, s.moves.split(' ')[i]); await sleep(250);
      }
      check(where, '5. Play it out, no engine: couldn\'t check, "Show me", no slip', reached && await waitFor(page, () => !!document.querySelector('#checkshow'), 8000) && unsure.test(await msg()) && !(await page.$('#b .ar-bad')), await msg());
      await page.click('#checkshow').catch(() => {}); await sleep(800);
      check(where, '5. Play it out: "Show me" shows the line\'s move and the way on', !!(await page.$('#b .ar-good')) && !!(await page.$('#act button')), await msg());
      await sweep('play it out not checked');
      // 6. a surprise with no engine for his move: "Show me" answers it, and nothing is graded
      await page.reload(); await openApp(page, 'today'); await loadBackup(page, backup); await dead();
      await page.evaluate(() => {
        const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', g = __ct.S.games.find(x => x.san.length > 20);
        for (const k of Object.keys(__ct.S.deck)) if (__ct.S.deck[k].kind === 'sur') delete __ct.S.deck[k];
        __ct.S.deck['sur-fq'] = { id: 'sur-fq', kind: 'sur', fen, his: '1.e4', book: '1.d4', tree: 'dragon', gameId: g.id, opp: 'Someone', lastUci: 'e2e4', mine: null, due: '2000-01-01', step: -1, reps: 0, lapses: 0,
          best: [{ uci: 'c7c5', w: 50, pv: ['c7c5'], ev: '+0.20' }, { uci: 'e7e5', w: 49, pv: ['e7e5'], ev: '+0.20' }] };
        __ct.S.surScanned = true; location.hash = 'surprise';
      });
      const card = () => page.evaluate(() => JSON.stringify(__ct.S.deck['sur-fq']));
      await waitFor(page, () => !!document.querySelector('#hintb') && !!window.__tb?.inputOn, 20000);
      const was = await card();
      await page.evaluate(() => window.__tb.handle({ type: 'validateMoveInput', squareFrom: 'a7', squareTo: 'a6' }));
      check(where, '6. surprise, no engine: "Show me" is offered, no "Not this"', await waitFor(page, () => !!document.querySelector('#checkshow'), 8000) && !miss.test(await msg()) && !(await page.$('#b .ar-bad')), await msg());
      await sweep('surprise not checked');
      await page.click('#checkshow').catch(() => {}); await sleep(800);
      check(where, '6. surprise: "Show me" gives the answer and Next, nothing graded', !!(await page.$('#nx')) && !!(await page.$('#b .ar-good')) && !miss.test(await msg()) && await card() === was, `${await msg()} ${await card()}`);
      await page.click('#nx').catch(() => {}); await sleep(900);
      const end = await text(page, '#view');
      check(where, '6. surprise: the end says the move was shown', (lang === 'en' ? /shown before yours could be checked/ : /הוצג לפני/).test(end), end);
      await sweep('surprise end');
      check(where, 'no page errors', !errs.list.length, errs.list.join(' | '));
    } catch (e) { await shot(page, `fairquiz-broke-${lang}`); check(where, 'the run finished', false, e.message); }
    await close();
  }
  console.log(fails.length ? `fairquiz: ${fails.length} failed` : 'fairquiz: all passed');
  return fails.length;
}
