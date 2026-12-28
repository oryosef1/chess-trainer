// The day's credit (js/plan.js creditDay): what he has answered counts, whatever happens to the session next; and an endgame position he did
// not play is a skip, not a fail. On the shipped games, no backup needed.
//   punish   2 answered, a reload, the rest answered: the server's day has all of them, once
//   two      a second device answers while the first sits on an open drill: the first writes nothing over it, and its time comes at its next start
//   slow     2 slow puzzles answered, the tab closed: the day has 2; reopened and one more: 3
//   line     a line being learned, left by a reload: its time is in the day
//   place    the placement test: each of 3 answers counts when given, after a reload it goes on at the 4th, and it is done with its last
//            answer (memory mode: no saved day)
//   endgame  Skip, Skip: nothing graded, no card changed, nothing for the day; one played position counts and is graded; done and skipped: no grade
//   CT_E2E=credit node e2e/run.mjs   (CT_ONLY=phone-en,phone-he picks variants; CT_FLOW=punish,endgame picks parts)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, errors, noHorizontalScroll, englishLeft, SHOTS } from './helpers.mjs';
import { installFake, dbServer, buildDb } from './fakefb.mjs';

const read = d => (d && d.__json ? JSON.parse(d.__json) : d) || {};
const booted = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 90000 });
const inputOn = page => page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 90000 });
const counter = page => page.evaluate(() => document.querySelector('#view .topbar .cnt')?.textContent.replace(/[^\d/]/g, '') || '');
const tap = (page, u) => u[4]
  ? page.evaluate(([f, t, pr]) => { const tb = window.__tb, m = tb.chess.move({ from: f, to: t, promotion: pr }); tb.onMove(m.lan, m.san, m); }, [u.slice(0, 2), u.slice(2, 4), u[4]])
  : page.evaluate(([f, t]) => { window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }); }, [u.slice(0, 2), u.slice(2, 4)]);
// a legal move, a capture or a check avoided: any answer at all
const anyMove = page => page.evaluate(() => { const ms = window.__tb.chess.moves({ verbose: true }); return (ms.find(m => !m.captured && !/[+#=]/.test(m.san)) || ms[0]).lan; });
// the puzzle on screen, solved (the page's own copy of the bank)
async function solve(page) {
  const sol = await page.evaluate(async () => {
    for (const f of ['puzzles', 'puzzles-low', 'puzzles-high']) { // a row: id, fen, the moves, rating, themes
      const p = (await (await fetch(`/data/${f}.json`)).json()).find(x => x[0] === document.body.dataset.puzzle); if (p) return p[2].split(' ').slice(1);
    }
  });
  for (let k = 0; k < sol.length; k += 2) { await inputOn(page); await page.waitForTimeout(400); await tap(page, sol[k]); await page.waitForTimeout(1200); }
  await page.waitForSelector('#nx', { timeout: 60000 });
}

export async function credit({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), fails = [], dir = process.env.CT_SHOTS || SHOTS;
  mkdirSync(dir, { recursive: true });
  const parts = (process.env.CT_FLOW || 'punish,two,slow,line,place,endgame').split(',');
  for (const lang of ['en', 'he']) {
    const name = `phone-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const check = (ok, what) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}: ${what}`); if (!ok) fails.push(`credit ${name}: ${what}`); return ok; };
    const look = async (page, what) => {
      await page.screenshot({ path: join(dir, `credit-${what}-${name}.png`) });
      if (lang !== 'he') return;
      const text = await page.evaluate(() => [...document.querySelectorAll('#view .topbar, #view .hero, #view .panel, #view .actions, #actions')].map(e => e.innerText).join(' | ').replace(/\s+/g, ' '));
      check(!englishLeft(text), `${what}: no English (${text.slice(0, 200)})`);
    };
    // a saved account on the fake server: what is in db.data.meta is what survives
    const account = async (hash, edit = () => {}) => {
      const data = buildDb(200); edit(data);
      const db = await dbServer(0, data), L = await launch({ phone: true, lang, baseURL: url, browser });
      await L.ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
      await installFake(L.ctx);
      await L.ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
      const at = h => `${url}/?fscache=1&fsurl=${encodeURIComponent(db.url)}#${h}`;
      // a second device of the same account: its own browser storage, the same server
      const device = async h => {
        const M = await launch({ phone: true, lang, baseURL: url, browser });
        await M.ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
        await installFake(M.ctx);
        await M.ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
        await M.page.goto(at(h), { waitUntil: 'commit' }); await booted(M.page); await M.page.waitForTimeout(1500);
        return M;
      };
      const open = async h => { await L.page.goto('about:blank'); await L.page.goto(at(h), { waitUntil: 'commit' }); await booted(L.page); await L.page.waitForTimeout(1500); };
      await open(hash);
      const day = () => read(db.data.meta).daily || {};
      return { page: L.page, errs: errors(L.page), open, day, device,
        items: b => day().blockItems?.[b] || 0, secs: b => day().blockSecs?.[b] || 0,
        close: async () => { await L.close(); db.close(); } };
    };
    const run = async (part, fn) => { if (!parts.includes(part)) return; try { await fn(); } catch (e) { check(false, `${part}: ${e.message.split('\n')[0]}`); } };

    await run('punish', async () => {
      const A = await account('pundrill'), { page } = A;
      const answer = async () => { await inputOn(page); await page.waitForTimeout(500); await tap(page, await anyMove(page)); await page.waitForSelector('#nx', { timeout: 120000 }); };
      await page.waitForSelector('#view .board', { timeout: 120000 });
      const total = +(await (async () => { await inputOn(page); return counter(page); })()).split('/')[1];
      check(total >= 3, `punish: a drill of ${total}`);
      await answer(); await page.click('#nx'); await answer(); await page.waitForTimeout(1500);
      check(A.items('games') === 2, `punish: two answered are in the saved day (${A.items('games')})`);
      await page.reload({ waitUntil: 'commit' }); await booted(page); await inputOn(page);
      check((await counter(page)).startsWith('3/'), `punish: it goes on at the third (${await counter(page)})`);
      check(A.items('games') === 2, `punish: the reload changes nothing (${A.items('games')})`);
      for (let k = 0; k < 2 * total && !(await page.$('#again, #hub')); k++) { if (!(await page.$('#nx'))) await answer(); await page.click('#nx'); await page.waitForTimeout(900); }
      await page.waitForSelector('#again, #hub', { timeout: 30000 }); await page.waitForTimeout(1500);
      check(A.items('games') === total, `punish: ${total} answered, the day has ${A.items('games')}`);
      await look(page, 'punish-end');
      await page.reload({ waitUntil: 'commit' }); await booted(page); await page.waitForTimeout(2000);
      check(A.items('games') === total, `punish: and no more after another reload (${A.items('games')})`);
      const own = A.errs.list.filter(e => !/ERR_FAILED/.test(e)); // (the refused requests to outside services)
      check(!own.length, `punish: no errors (${own.slice(0, 2).join(' | ')})`);
      await A.close();
    });

    await run('two', async () => {
      // a computer left on an open drill while a phone answers: what the computer's timer and put-away do must not undo the phone's answers
      const A = await account('pundrill'), { page } = A;
      const answer = async p => { await inputOn(p); await p.waitForTimeout(500); await tap(p, await anyMove(p)); await p.waitForSelector('#nx', { timeout: 120000 }); await p.waitForTimeout(1500); };
      await page.waitForSelector('#view .board', { timeout: 120000 });
      await answer(page);
      const phone = await A.device('pundrill');
      await answer(phone.page); await phone.page.click('#nx'); await answer(phone.page);
      await phone.close();
      check(A.items('games') === 3, `two: the computer's one answer and the phone's two (${A.items('games')})`);
      const secs = A.secs('games');
      await page.waitForTimeout(3000);
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); // (what the 45 s timer does too)
      await page.waitForTimeout(2500);
      check(A.items('games') === 3 && A.secs('games') === secs, `two: the idle computer writes nothing over them (${A.items('games')} answers, ${secs} -> ${A.secs('games')} s)`);
      check(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ctPace:')).length) === 1, 'two: its time waits in a note');
      await page.reload({ waitUntil: 'commit' }); await booted(page); await page.waitForTimeout(3500);
      check(A.items('games') === 3 && A.secs('games') > secs, `two: at the next start the note's time goes on top of the server's copy (${A.items('games')} answers, ${secs} -> ${A.secs('games')} s)`);
      await A.close();
    });

    await run('slow', async () => {
      // (no games: all five positions are from the puzzle bank, so this file knows their answers)
      const A = await account('slow', d => { d.games = {}; delete d.meta.ccUser; }), { page } = A;
      const asked = n => page.waitForFunction(x => document.querySelector('#view .topbar .cnt')?.textContent.replace(/[^\d/]/g, '') === x && window.__tb?.inputOn && document.querySelector('#hintb'), `${n}/5`, { timeout: 90000 });
      await asked(1); await solve(page); await page.click('#nx'); await asked(2); await solve(page); await page.waitForTimeout(1500);
      check(A.items('games') === 2, `slow: two answered are in the saved day (${A.items('games')})`);
      await A.open('slow'); // (the tab closed and the app opened again)
      await asked(3);
      check(A.items('games') === 2, `slow: reopened, still 2 (${A.items('games')})`);
      await solve(page); await page.waitForTimeout(1500);
      check(A.items('games') === 3, `slow: the third makes 3 (${A.items('games')})`);
      await A.close();
    });

    await run('line', async () => {
      const A = await account('white'), { page } = A;
      await page.click('#view #learn'); await page.waitForSelector('#view .board', { timeout: 60000 });
      for (let k = 0; k < 6; k++) { await page.waitForTimeout(1500); await page.mouse.click(5, 300); }
      await page.reload({ waitUntil: 'commit' }); await booted(page); await page.waitForTimeout(2000);
      check(A.secs('openings') >= 5, `line: the time before the reload is in the day (${A.secs('openings')} s)`);
      await A.close();
    });

    await run('place', async () => {
      const L = await launch({ phone: true, lang, baseURL: url, browser }), { page } = L, errs = errors(page);
      await page.goto(`${url}/?dev#today`); await booted(page);
      // the Lesson part's placement test (the structure of the week, which comes first there, is set aside)
      const start = async () => { await page.waitForFunction(() => window.__ct.lastPlan?.blocks?.some(b => b.id === 'lesson' && b.entries.some(e => e.id === 'place')), null, { timeout: 90000 }); await page.evaluate(() => { for (const e of window.__ct.lastPlan.blocks.find(b => b.id === 'lesson').entries) if (e.id !== 'place') { e.planned = 0; e.open = false; } window.__ct.startBlock('lesson'); }); await inputOn(page); await page.waitForTimeout(600); };
      const n = () => page.evaluate(() => window.__ct.daily().blockItems?.lesson || 0);
      await start();
      const total = +(await counter(page)).split('/')[1];
      for (let k = 0; k < 3; k++) { await solve(page); await page.waitForTimeout(500); check(await n() === k + 1, `place: answer ${k + 1} counts at once (${await n()})`); await page.click('#nx'); await inputOn(page); await page.waitForTimeout(400); }
      const id = await page.evaluate(() => document.body.dataset.puzzle);
      await page.reload(); await booted(page); await start();
      check(await counter(page) === `4/${total}`, `place: after a reload it goes on at the 4th of ${total} (${await counter(page)})`);
      check(await page.evaluate(() => document.body.dataset.puzzle) === id, 'place: the same position');
      await look(page, 'place-resumed');
      await solve(page);
      check(await n() === 1, `place: (memory mode: the day started again) the 4th counts once (${await n()})`);
      // the rest of the test: done with the last answer, though Next was not pressed
      const done = () => page.evaluate(() => window.__ct.S.meta.placeDone || '');
      for (let k = 4; k < total; k++) { await page.click('#nx'); await page.waitForTimeout(700); check(await done() === '', `place: not done after ${k} answers`); await solve(page); await page.waitForTimeout(500); }
      check(await done() !== '', 'place: done with its last answer, before Next');
      await page.click('#nx'); await page.waitForSelector('#hub', { timeout: 30000 });
      await look(page, 'place-result');
      check(!errs.list.length, `place: no errors (${errs.list.slice(0, 2).join(' | ')})`);
      await L.close();
    });

    await run('endgame', async () => {
      const L = await launch({ phone: true, lang, baseURL: url, browser }), { page } = L, errs = errors(page);
      await page.goto(`${url}/?dev&fresh#today`); await booted(page); await page.waitForTimeout(1500);
      const meta = () => page.evaluate(() => ({ eg: window.__ct.daily().eg || 0, items: window.__ct.daily().blockItems?.endgames || 0, cards: JSON.stringify(Object.values(window.__ct.S.deck).filter(x => x.kind === 'eg').map(x => [x.id, x.step, x.lapses, x.reps, x.due])) }));
      const id = await page.evaluate(async () => (await import('/js/endgames.js')).ENDGAMES.find(x => x.positions.length === 2).id);
      // a lesson he has learned: a card that must not move
      await page.evaluate(id => { window.__ct.S.deck['e-' + id] = { id: 'e-' + id, kind: 'eg', lesson: id, due: '2026-01-01', step: 1, reps: 2, lapses: 0, learnedAt: 1 }; }, id);
      const enter = async () => { await page.evaluate(() => { location.hash = 'endgames'; }); await page.waitForTimeout(900); await page.evaluate(id => { location.hash = 'eg-' + id; }, id); await page.waitForSelector('#start', { timeout: 30000 }); await page.click('#start'); await page.waitForSelector('#exit'); await page.waitForTimeout(800); };
      const button = () => page.evaluate(() => { const b = document.querySelector('#exit'); return { text: b.textContent, quiet: b.classList.contains('alt') }; });
      const skip = he => (lang === 'he' ? he : 'Skip');
      const before = await meta();
      await enter();
      let b = await button();
      check(b.quiet && b.text === skip('דלג'), `endgame: an unplayed position has a quiet Skip (${b.text}, quiet ${b.quiet})`);
      await look(page, 'eg-unplayed');
      await page.click('#exit'); await page.waitForTimeout(900);
      await page.click('#exit'); await page.waitForTimeout(1500);
      let after = await meta();
      check(after.eg === before.eg && after.items === before.items, `endgame: two skips count nothing for the day (${before.eg}/${before.items} -> ${after.eg}/${after.items})`);
      check(after.cards === before.cards, `endgame: and the card does not move (${before.cards} -> ${after.cards})`);
      const head = () => page.evaluate(() => document.querySelector('#view .hero')?.innerText || '');
      check(lang === 'he' ? /לא שיחקת/.test(await head()) : /Nothing played/.test(await head()), `endgame: the result says nothing was played (${await head()})`);
      check(await noHorizontalScroll(page), 'endgame: no sideways scroll');
      await look(page, 'eg-nothing');
      // one played, one skipped: the played one is graded as before
      await enter(); await inputOn(page);
      await tap(page, await anyMove(page)); await page.waitForTimeout(600);
      b = await button();
      check(b.text !== skip('דלג'), `endgame: a played position is not called Skip (${b.text})`);
      await look(page, 'eg-played');
      await page.click('#exit'); await page.waitForTimeout(900);
      b = await button();
      check(b.quiet && b.text === skip('דלג'), `endgame: the next one is unplayed again (${b.text})`);
      await page.click('#exit'); await page.waitForTimeout(1500);
      after = await meta();
      check(after.eg === before.eg + 1, `endgame: a lesson with one position played counts (${after.eg})`);
      check(after.cards !== before.cards, 'endgame: and its card is graded');
      check(lang === 'he' ? /0\D+1/.test(await head()) : /0 of 1 done on the first try/.test(await head()), `endgame: of the played one only (${await head()})`);
      await look(page, 'eg-mixed');
      // one done, one skipped: no grade, the card stays as it was, the played one counts (the first is set done in the kept place)
      await page.evaluate(id => { Object.assign(window.__ct.S.deck['e-' + id], { due: '2026-01-01', step: 1, reps: 2, lapses: 0 }); }, id);
      await enter(); await inputOn(page);
      await page.evaluate(id => { const k = Object.keys(localStorage).find(k => k.startsWith('ctAt:') && k.endsWith(':eg:' + id)), v = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({ ...v, step: 1, results: [true], moves: [], tried: false })); }, id);
      const kept = await meta();
      await enter(); await inputOn(page);
      b = await button();
      check(b.quiet && b.text === skip('דלג'), `endgame: the second position, unplayed (${b.text})`);
      await page.click('#exit'); await page.waitForTimeout(1500);
      after = await meta();
      check(after.cards === kept.cards && after.eg === kept.eg + 1, `endgame: one done and one skipped: no grade, the card stays due, the played one counts (${kept.eg} -> ${after.eg}, ${after.cards})`);
      check(lang === 'he' ? /לא מקבל ציון/.test(await head()) : /not graded this time/.test(await head()), `endgame: the result says so (${await head()})`);
      await look(page, 'eg-left-open');
      // "Your endgames" (moments made up on two of the games): skipped is not done and not counted; a played one counts
      await page.goto(`${url}/?dev#endgames`); await page.reload(); await booted(page); await page.waitForSelector('#mine', { timeout: 60000 });
      await page.evaluate(() => {
        const S = window.__ct.S; let n = 0;
        for (const g of S.games) { const ply = g.color === 'w' ? 20 : 21; S.cls[g.id].events = n < 2 && g.uci.length > ply ? [{ endgame: true, kind: 'mistake', ply, wb: 50, wa: 20, moveNo: 11, san: 'Kf1' }] : []; if (S.cls[g.id].events.length) n++; }
      });
      const done = () => page.evaluate(() => window.__ct.daily().blockItems?.endgames || 0);
      const mine = async () => { await page.click('#mine'); await page.waitForSelector('#exit'); await page.waitForTimeout(800); };
      const zero = await done();
      await mine();
      b = await button();
      check(b.quiet && b.text === skip('דלג'), `your endgames: an unplayed position has a quiet Skip (${b.text})`);
      await page.click('#exit'); await page.waitForTimeout(900); await page.click('#exit'); await page.waitForTimeout(1200);
      check(await done() === zero, `your endgames: two skips count nothing (${zero} -> ${await done()})`);
      check(lang === 'he' ? /לא שיחקת/.test(await head()) : /Nothing played/.test(await head()), `your endgames: nothing played (${await head()})`);
      await look(page, 'eg-mine-nothing');
      await page.click('#view #b'); await page.waitForSelector('#mine'); await mine(); await inputOn(page);
      await tap(page, await anyMove(page)); await page.waitForTimeout(900);
      await page.click('#exit'); await page.waitForTimeout(900);
      check(await done() === zero + 1, `your endgames: a played one counts when he moves on, the run not over (${await done()})`);
      await page.click('#exit'); await page.waitForTimeout(1200);
      check(await done() === zero + 1, `your endgames: once, the skipped one not at all (${await done()})`);
      check(!errs.list.length, `endgame: no errors (${errs.list.slice(0, 2).join(' | ')})`);
      await L.close();
    });
  }
  if (!given) await browser.close();
  console.log(fails.length ? `credit: ${fails.length} failures\n${fails.join('\n')}` : 'credit: ok');
  return fails.length;
}
