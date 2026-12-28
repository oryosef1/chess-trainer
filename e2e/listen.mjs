// Two devices open at once (js/store.js): the settings are one document, written whole, so every save is a transaction that merges onto the server's
// version, and each open page listens, to show what the other saved. On the real load path with the fake Firestore; a phone and a computer of one account, both in a tactics drill.
//   turns     the phone answers three, then the computer one, and the other order: the server has every answer, the computer's drill keeps its
//             board, its counter and the very same elements while it hears
//   both      both answer at the same moment: both are kept
//   idle      nothing is touched for a minute: nobody writes
//   lagging   the computer's listener hears nothing: its save reads the server all the same and carries the phone's
//   offline   the computer goes offline, answers, the phone answers, the computer comes back: both are kept
//   shown     a list page left open shows what the other device did, untouched, with its folds and its place as they were
//   untouched two devices with different games, left open on Today, on the week's page or on the roast: the writes stop
//   cards     the move cards of one opening answered on both devices are all kept (also offline, closed at once, after a start over), and the other
//             open page reads that one document
//   CT_E2E=listen node e2e/run.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, errors, SHOTS } from './helpers.mjs';
import { installFake, dbServer, buildDb } from './fakefb.mjs';

const read = d => (d && d.__json ? JSON.parse(d.__json) : d) || {};
const booted = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 90000 });
const inputOn = page => page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 90000 });
const tap = (page, u) => u[4]
  ? page.evaluate(([f, t, pr]) => { const tb = window.__tb, m = tb.chess.move({ from: f, to: t, promotion: pr }); tb.onMove(m.lan, m.san, m); }, [u.slice(0, 2), u.slice(2, 4), u[4]])
  : page.evaluate(([f, t]) => { window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }); }, [u.slice(0, 2), u.slice(2, 4)]);
// the puzzle on screen, solved (the page's own copy of the bank)
async function solve(page) {
  if (await page.$('#nx')) { const was = await page.evaluate(() => document.body.dataset.puzzle); await page.click('#nx'); await page.waitForFunction(w => document.body.dataset.puzzle !== w, was, { timeout: 90000 }); }
  await inputOn(page);
  const sol = await page.evaluate(async () => {
    for (const f of ['puzzles', 'puzzles-low', 'puzzles-high']) { // a row: id, fen, the moves, rating, themes
      const p = (await (await fetch(`/data/${f}.json`)).json()).find(x => x[0] === document.body.dataset.puzzle); if (p) return p[2].split(' ').slice(1);
    }
  });
  for (let k = 0; k < sol.length; k += 2) { await inputOn(page); await page.waitForTimeout(400); await tap(page, sol[k]); await page.waitForTimeout(1200); }
  await page.waitForSelector('#nx', { timeout: 90000 });
}

export async function listen({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), fails = [], dir = process.env.CT_SHOTS || SHOTS;
  mkdirSync(dir, { recursive: true });
  const check = (ok, what) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(`listen: ${what}`); return ok; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // -> the account on its own server, and `device(phone)`: a page of it on the drill, with what it reads and writes of the settings. `fresh`: a player
  // with no puzzle answered yet, so each open drill makes a record of its own
  async function account({ fresh = false } = {}) {
    const data = buildDb(200), open = [];
    if (!fresh) data.meta = { ...data.meta, puz: { rating: 1500, games: 10, solved: 5, seen: [] } };
    const db = await dbServer(0, data), was = fresh ? { games: 0, solved: 0 } : data.meta.puz;
    const meta = () => read(db.data.meta), puz = () => meta().puz || {};
    // (games and solved: what the test's answers added)
    const state = () => ({ games: (puz().games || 0) - was.games, solved: (puz().solved || 0) - was.solved, rating: puz().rating || 0, xp: (meta().xp || {}).total || 0 });
    const device = async (phone, { deaf = false } = {}) => {
      const L = await launch({ phone, baseURL: url, browser });
      await L.ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
      await installFake(L.ctx);
      await L.ctx.addInitScript(d => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } if (d) window.__fsDeaf = true; }, deaf);
      const D = { ...L, writes: 0, errs: errors(L.page) };
      L.page.on('request', r => { if (r.method() === 'POST' && /\/__(set|cas)\/meta$/.test(r.url())) D.writes++; });
      await L.page.goto(`${url}/?fscache=1&fsfresh=1&fsurl=${encodeURIComponent(db.url)}#patterns`, { waitUntil: 'commit' });
      await booted(L.page); await sleep(1500);
      await L.page.click('#view [data-t]'); await inputOn(L.page); await sleep(500);
      D.board = () => L.page.evaluate(() => `${window.__tb.chess.fen()} | ${document.body.dataset.puzzle} | ${document.querySelector('#view .topbar .cnt')?.textContent}`);
      D.answer = () => solve(L.page);
      open.push(D);
      return D;
    };
    const clean = d => { const list = d.errs.list.filter(e => !/Failed to load resource/.test(e)); check(!list.length, `no page errors (${list.slice(0, 2).join(' | ')})`); }; // (the chess sites are cut off above)
    const close = async () => { for (const d of open) { clean(d); await d.close(); } db.close(); };
    return { db, device, state, meta, clean, close };
  }
  // the writes have stopped: -> the server's state
  const settled = async (A, ds) => { for (let i = 0, last = -1; i < 20; i++) { const n = ds.reduce((a, d) => a + d.writes, 0); if (n === last) break; last = n; await sleep(1500); } return A.state(); };
  const run = async (name, fn) => {
    if (process.env.CT_FLOW && !process.env.CT_FLOW.split(',').includes(name)) return;
    try { await fn(); } catch (e) { check(false, `${name}: ${e.message.split('\n')[0]}`); }
  };

  await run('turns', async () => {
    for (const phoneFirst of [true, false]) {
      const A = await account({ fresh: phoneFirst }), phone = await A.device(true), pc = await A.device(false);
      const [a, b] = phoneFirst ? [phone, pc] : [pc, phone], name = phoneFirst ? 'phone, then computer' : 'computer, then phone';
      const xp0 = A.state().xp, before = await b.board();
      await b.page.evaluate(() => { window.__same = [document.querySelector('#view .board'), document.querySelector('#view .topbar')]; });
      const n = phoneFirst ? 3 : 1;
      for (let i = 0; i < n; i++) await a.answer();
      const mid = await settled(A, [a, b]);
      check(mid.games === n && mid.solved === n, `${name}: the first device's ${n} are on the server (${JSON.stringify(mid)})`);
      check(await b.board() === before && await b.page.evaluate(() => window.__same.every(x => x.isConnected)), `${name}: the other device's drill keeps its position, its counter and its board`);
      if (!phoneFirst) await b.page.screenshot({ path: join(dir, 'listen-phone-drill.png') }); else await b.page.screenshot({ path: join(dir, 'listen-computer-drill.png') });
      const m = phoneFirst ? 1 : 3;
      for (let i = 0; i < m; i++) await b.answer();
      const end = await settled(A, [a, b]);
      // (solved puzzles only raise the rating: the second device's answers build on the first's)
      check(end.games === 4 && end.solved === 4 && end.xp > mid.xp && mid.xp > xp0 && end.rating > mid.rating, `${name}: then the other answers ${m}, and the server has all four (${JSON.stringify([mid, end])})`);
      await A.close();
    }
  });

  await run('both', async () => {
    const A = await account(), phone = await A.device(true), pc = await A.device(false);
    for (const d of [phone, pc]) await d.page.evaluate(() => { window.__fsAckLat = 3000; }); // (each write still on its way when the other's lands)
    await Promise.all([phone.answer(), pc.answer()]);
    await sleep(5000);
    const s = await settled(A, [phone, pc]);
    check(s.games === 2 && s.solved === 2, `both at once: the server has both (${JSON.stringify(s)})`);
    for (const d of [phone, pc]) await d.page.evaluate(() => { window.__fsAckLat = 0; });
    const w = phone.writes + pc.writes;
    await sleep(60000);
    check(phone.writes + pc.writes === w && w <= 10, `then a minute untouched: no more writes (${phone.writes} and ${pc.writes} for the two answers, then ${phone.writes + pc.writes - w})`);
    await phone.answer(); await pc.answer();
    const t = await settled(A, [phone, pc]);
    check(t.games === 4 && t.solved === 4, `and one more each: four (${JSON.stringify(t)})`);
    await A.close();
  });

  await run('lagging', async () => {
    const A = await account(), pc = await A.device(false, { deaf: true }), phone = await A.device(true);
    for (let i = 0; i < 3; i++) await phone.answer();
    await settled(A, [phone]);
    await phone.close();
    await pc.answer();
    const s = await settled(A, [pc]);
    check(s.games === 4 && s.solved === 4, `a lagging listener: the computer's answer carries the phone's three (${JSON.stringify(s)})`);
    A.clean(pc); await pc.close(); A.db.close();
  });

  await run('offline', async () => {
    const A = await account(), phone = await A.device(true), pc = await A.device(false);
    const net = off => pc.page.evaluate(off => { window.__fsOffline = off; window.dispatchEvent(new Event(off ? 'offline' : 'online')); }, off);
    await net(true); await sleep(500);
    await pc.answer(); await sleep(1000);
    check(A.state().games === 0, 'offline: the computer\'s answer has not left');
    await phone.answer(); await settled(A, [phone]);
    const before = await pc.board();
    await net(false); await sleep(4000);
    const s = await settled(A, [phone, pc]);
    check(s.games === 2 && s.solved === 2 && await pc.board() === before, `offline, then online: both are kept, the board where it was (${JSON.stringify(s)})`);
    await phone.answer(); const t = await settled(A, [phone, pc]);
    check(t.games === 3 && t.solved === 3, `offline, then online: the phone's next answer keeps the computer's (${JSON.stringify(t)})`);
    await A.close();
  });

  await run('shown', async () => {
    const A = await account(), phone = await A.device(true), other = await A.device(true), p = other.page;
    await p.evaluate(() => { location.hash = 'puzzles'; }); await sleep(2000);
    await p.evaluate(() => { for (const d of document.querySelectorAll('#view details')) d.open = true; }); await sleep(300);
    await p.evaluate(() => window.scrollTo(0, 250)); await sleep(500);
    const look = () => p.evaluate(() => ({ text: document.querySelector('#view').innerText, folds: [...document.querySelectorAll('#view details')].map(d => d.open), y: Math.round(window.scrollY) }));
    const was = await look();
    await phone.answer(); await settled(A, [phone]); await sleep(4000);
    const now = await look();
    check(now.text !== was.text, 'a list page left open shows what the other device did, untouched');
    check(was.folds.length > 0 && was.y > 0 && JSON.stringify(now.folds) === JSON.stringify(was.folds) && Math.abs(now.y - was.y) < 2, `its folds and its place are as they were (${JSON.stringify([was.folds, was.y, now.folds, now.y])})`);
    await p.screenshot({ path: join(dir, 'listen-shown.png') });
    await A.close();
  });

  // What a page works out from its own games while it is drawn (the week's focus, the pool counts) must not be written over the other's: each
  // write draws the other page again, which would write its own back, for ever. A Monday; each device has a third of the seed games before it.
  const MONDAY = new Date(2026, 10, 30, 9).getTime();
  for (const hash of ['today', 'weekly', 'roast']) await run('untouched', async () => {
    const data = buildDb(200), open = [];
    data.meta = { ...data.meta, introDone: true, roastSeen: ['2026-11-22'] }; // (the roast would open by itself over Today)
    data.games = {}; data.deck = {}; // (only the seed's games: each device's own third)
    const db = await dbServer(0, data);
    const device = async (phone, third) => {
      const L = await launch({ phone, baseURL: url, browser }), D = { ...L, writes: 0, errs: errors(L.page) };
      open.push(D);
      await L.ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
      await L.ctx.route(/games-seed\.json/, async r => {
        const x = await r.fetch(), all = (await x.json()).filter(g => g.end * 1000 < MONDAY).sort((a, b) => b.end - a.end);
        await r.fulfill({ response: x, json: all.filter((g, i) => i % 3 === third) });
      });
      await installFake(L.ctx);
      await L.ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
      L.page.on('request', r => { if (r.method() === 'POST' && /\/__(set|cas)\/meta$/.test(r.url())) D.writes++; });
      await L.page.clock.install({ time: MONDAY });
      await L.page.goto(`${url}/?fscache=1&fsfresh=1&xdev=1&fsurl=${encodeURIComponent(db.url)}#${hash}`, { waitUntil: 'commit' });
      await L.page.waitForFunction(() => window.__ct && window.__ct.S.games.length > 20, null, { timeout: 90000 });
      await booted(L.page);
      return D;
    };
    try {
      const phone = await device(true, 0), pc = await device(false, 1), writes = () => phone.writes + pc.writes;
      await sleep(8000);
      // (one save of the phone's own, so that the computer hears something and draws its page again)
      const before = writes();
      await phone.page.evaluate(() => { const c = window.__ct; c.addXP(5); c.store.saveMeta(c.S.meta); });
      await sleep(10000); const half = writes();
      await sleep(10000); const end = writes();
      check(end - before <= 3 && end === half, `untouched, two devices on #${hash}: ${end - before} writes in 20 s, ${end - half} in the second half`);
      for (const d of open) { const at = await d.page.evaluate(() => location.hash); check(at === `#${hash}`, `untouched: still on #${hash} (${at})`); }
    } finally {
      for (const d of open) { const list = d.errs.list.filter(e => !/Failed to load resource/.test(e)); check(!list.length, `no page errors (${list.slice(0, 2).join(' | ')})`); await d.close(); }
      db.close();
    }
  });

  await run('cards', async () => {
    const data = buildDb(200), db = await dbServer(0, data), open = [];
    const at = `${url}/?fscache=1&fsfresh=1&xdev=1&fsurl=${encodeURIComponent(db.url)}#today`;
    const ready = async page => { await page.waitForFunction(() => window.__boot === '' && window.__ct && window.__ct.gradeCard && window.__ct.activeTrees().length > 0, null, { timeout: 90000 }); await booted(page); };
    const device = async phone => {
      const L = await launch({ phone, baseURL: url, browser }), D = { ctx: L.ctx, page: L.page, close: L.close, errs: errors(L.page) };
      open.push(D);
      await L.ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
      await installFake(L.ctx);
      await L.ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
      await D.page.goto(at, { waitUntil: 'commit' });
      await ready(D.page);
      return D;
    };
    try {
      const phone = await device(true), { k, ids } = await phone.page.evaluate(async () => {
        const c = window.__ct, T = c.activeTrees()[0], ids = [...c.regOf(T).cards.keys()].slice(0, 4), m = c.cardsOf(T);
        for (const id of ids) m[id] = c.CD.learningCard(c.nowCtx());
        await c.store.putCards(T.key, m);
        return { k: T.key, ids };
      });
      await sleep(3000);
      const pc = await device(false); await sleep(3000);
      const server = () => read(db.data.deck['cards-' + k]).cards || {};
      const local = d => d.page.evaluate(k => window.__ct.S.cards[k] || {}, k);
      const of = m => ids.map(i => (m[i] ? `${m[i].reps}@${m[i].last || 0}` : '-')).join(' ');
      // one answer on a device -> the card as that device has it then
      const grade = async (d, i, wait = 2500) => { const c = await d.page.evaluate(({ k, id }) => { const c = window.__ct, T = c.activeTrees().find(t => t.key === k); c.gradeCard(T, id, 3); return c.S.cards[k][id]; }, { k, id: ids[i] }); await sleep(wait); return c; };
      const has = (i, c) => !!server()[ids[i]] && server()[ids[i]].last === c.last && server()[ids[i]].reps === c.reps;
      const flag = (d, name, v) => d.page.evaluate(([name, v]) => { window[name] = v; if (name === '__fsOffline') window.dispatchEvent(new Event(v ? 'offline' : 'online')); }, [name, v]);
      const calls = d => d.page.evaluate(() => window.__fsCalls.splice(0));
      const count = list => ({ writes: list.filter(c => /^(set|delete) /.test(c)).length, reads: list.filter(c => /^(tget|get|heard) /.test(c)).length, full: list.filter(c => /^docs /.test(c)).length });

      const a = await grade(phone, 0), b = await grade(phone, 1);
      check(has(0, a) && has(1, b), `cards: the phone's two answers are on the server (${of(server())})`);
      await sleep(6000);
      check(of(await local(pc)) === of(server()), `cards: the computer, open and untouched, has them too (${of(await local(pc))})`);
      await calls(phone); await calls(pc);
      await grade(phone, 2, 9000);
      const one = await calls(phone), other = await calls(pc);
      console.log(`       one answered card: this device ${JSON.stringify(count(one))} (${one.map(c => c.replace('users/u1/data/app', 'meta')).join(', ')}); the other open device ${JSON.stringify(count(other))}`);
      check(count(one).writes === 2 && count(one).full + count(other).full === 0 && count(other).writes === 0, 'cards: an answer is two writes, the other device writes nothing and reads no whole collection');

      // the computer hears nothing for a while
      await flag(pc, '__fsDeaf', true);
      const c0 = await grade(phone, 0), c3 = await grade(pc, 3);
      check(has(0, c0) && has(3, c3), `cards: a computer that had not heard of the phone's answer keeps it (${of(server())})`);
      const p1 = await grade(pc, 1), p2 = await grade(phone, 2);
      check(has(0, c0) && has(1, p1) && has(2, p2) && has(3, c3), `cards: and the other way round (${of(server())})`);
      await flag(pc, '__fsDeaf', false); await sleep(6000);

      await flag(pc, '__fsOffline', true); await sleep(500);
      const off = await grade(pc, 0), meanwhile = await grade(phone, 1);
      check(!has(0, off) && has(1, meanwhile), 'cards: offline, the computer\'s answer waits on it');
      await flag(pc, '__fsOffline', false); await sleep(8000);
      check(has(0, off) && has(1, meanwhile), `cards: online again, both are there, the offline one once (${of(server())})`);

      await flag(pc, '__fsOffline', true); await sleep(500);
      const killed = await grade(pc, 2, 0); await sleep(50);
      pc.errs.list.length = 0; await pc.page.close();
      const later = await grade(phone, 3);
      pc.page = await pc.ctx.newPage(); pc.errs = errors(pc.page);
      await pc.page.goto(at, { waitUntil: 'commit' }); await ready(pc.page); await sleep(8000);
      check(has(2, killed) && has(3, later), `cards: closed right after an offline answer, the next start sends it, on top of the phone's (${of(server())})`);
      check(of(await local(pc)) === of(server()), 'cards: and that page has what the server has');

      await flag(pc, '__fsDeaf', true);
      await phone.page.evaluate(k => window.__ct.startOver([k]), k); await sleep(4000);
      const gone = ids.map((id, i) => i).filter(i => !server()[ids[i]]); // (a known start move stays, as a start over says)
      await grade(pc, 3, 5000);
      check(gone.includes(3) && gone.length >= 3 && gone.every(i => !server()[ids[i]]), `cards: started over on the phone, an old card answered on the computer does not bring the old ones back (${gone}; ${of(server())})`);
      check(!(await local(pc))[ids[3]], 'cards: and it goes from the computer');
    } finally {
      for (const d of open) { const list = d.errs.list.filter(e => !/Failed to load resource/.test(e)); check(!list.length, `no page errors (${list.slice(0, 2).join(' | ')})`); await d.close(); }
      db.close();
    }
  });

  if (!given) await browser.close();
  console.log(fails.length ? `listen: ${fails.length} failures` : 'listen: ok');
  return fails.length;
}
