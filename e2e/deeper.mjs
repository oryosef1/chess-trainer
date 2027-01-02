// A slow start: the page is drawn from this device's copy, and the server's answer brings a game that another device has meanwhile checked deeper
// (js/app.js takeDeeper, js/store.js keepDeeper). The page takes that check; a game being looked at is left as it is until it is left, and what is
// saved of it meanwhile keeps the deeper check. All games here are made up.
//   CT_E2E=deeper for npm run e2e
import { launch, errors } from './helpers.mjs';
import { dbServer, installFake } from './fakefb.mjs';
import { Chess } from '../lib/chess.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const DAY = 864e5;
const drawn = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 60000 });
const synced = page => page.waitForFunction(() => window.__ct.S.syncing !== true, null, { timeout: 60000 });

function game(id, n) {
  const c = new Chess(); for (const m of 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6'.split(' ')) c.move(m);
  const h = c.history({ verbose: true }), uci = h.map(m => m.lan);
  return { id, url: '', end: Math.floor(Date.now() / 1000) - n * 86400, tc: '600+0', color: 'w', result: 'win', opp: 'Opp ' + n, myElo: 1200, oppElo: 1190, eco: '', term: '',
    san: h.map(m => m.san), uci, clk: h.map(() => 500), ev: [...uci, null].map(u => ({ b: u, l: [{ t: 'c', v: 20, pv: [u || 'a2a3'] }] })), engine: 'sf', nodes: [1, 1], v: 1 };
}
const deepened = g => ({ ...g, deep: { engine: 'full', at: Date.now(), r: 3 }, ev: g.ev.map(e => ({ ...e, d: 1, l: [{ ...e.l[0], v: 33 }] })) });

export async function deeper({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };
  const data = { meta: { v: 1, xp: { total: 10 }, introDone: true, startedAt: Date.now() - 100 * DAY }, games: { 'dp-1': game('dp-1', 20), 'dp-2': game('dp-2', 10), 'dp-3': game('dp-3', 1) }, reviews: {}, deck: {} };
  const db = await dbServer(1, data), d = db.data;
  const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
  await installFake(ctx);
  await ctx.route(/api\.chess\.com|lichess\.org|\/engine\//, r => r.abort());
  const open = async (hash, lat = 0) => { const page = await ctx.newPage(), bad = errors(page); await page.goto(`${url}/?fsurl=${encodeURIComponent(db.url)}&fscache=1&dev=1&fslat=${lat}${hash}`, { waitUntil: 'commit' }); await drawn(page); return { page, bad }; };
  // the last full read was eight days ago: the next start reads everything, while it draws from the copy
  const age = page => page.evaluate(ms => { const k = Object.keys(localStorage).find(k => k.startsWith('ctFull:')), r = JSON.parse(localStorage.getItem(k)); r.at -= ms; delete r.seen; localStorage.setItem(k, JSON.stringify(r)); }, 8 * DAY);
  const held = (page, id) => page.evaluate(id => { const g = window.__ct.S.byId[id]; return { deep: !!g.deep, v: g.ev[0].l[0].v, syncing: window.__ct.S.syncing === true }; }, id);
  try {
    let { page } = await open('#today');
    await synced(page); await sleep(1500); await age(page); await page.close();

    d.games['dp-1'] = deepened(d.games['dp-1']);
    ({ page } = await open('#today', 5000));
    const first = await held(page, 'dp-1');
    check(first.syncing && !first.deep, `the start is from the copy (${JSON.stringify(first)})`);
    await synced(page);
    const late = await held(page, 'dp-1');
    check(late.deep && late.v === 33, `the deeper check is taken when it arrives (${JSON.stringify(late)})`);
    await sleep(1500); await age(page); await page.close();

    d.games['dp-2'] = deepened(d.games['dp-2']);
    let bad; ({ page, bad } = await open('#game-dp2', 5000));
    check((await held(page, 'dp-2')).syncing, 'the review is open before the server has answered');
    await synced(page);
    const mid = await held(page, 'dp-2');
    check(!mid.deep && mid.v === 20, `the game being looked at is left as it is (${JSON.stringify(mid)})`);
    await page.evaluate(() => window.__ct.store.put('games', 'dp-2', { ...window.__ct.S.byId['dp-2'], half: 1 })); await sleep(1500);
    check(d.games['dp-2'].deep && d.games['dp-2'].ev[0].l[0].v === 33, `what is saved of it meanwhile keeps the deeper check (${JSON.stringify({ deep: !!d.games['dp-2'].deep, v: d.games['dp-2'].ev[0].l[0].v })})`);
    await page.evaluate(() => { location.hash = 'today'; }); await sleep(1000);
    const left = await held(page, 'dp-2');
    check(left.deep && left.v === 33, `once the review is left the page has it (${JSON.stringify(left)})`);
    check(!bad.list.length, `no errors (${bad.list.slice(0, 3).join(' | ')})`);

    // a change of a game that waited on this device (closed offline), older than another device's deeper check: a start that reads everything
    // from the server sends the change, and the deeper check stays
    await page.evaluate(() => window.__ct.store.keepWaiting({ ...window.__ct.S.byId['dp-3'], half: 1 })); await sleep(500);
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('ctFull:')) localStorage.removeItem(k); });
    await page.close();
    d.games['dp-3'] = deepened(d.games['dp-3']);
    ({ page } = await open('#today'));
    await synced(page); await sleep(2500);
    const waited = await held(page, 'dp-3'), stored = d.games['dp-3'];
    check(waited.deep && waited.v === 33, `a waiting change does not take the deeper check off the page (${JSON.stringify(waited)})`);
    check(stored.deep && stored.ev[0].l[0].v === 33, `nor out of the account (${JSON.stringify({ deep: !!stored.deep, v: stored.ev[0].l[0].v })})`);
    check(!(await page.evaluate(() => window.__ct.store.waitingGames())).length, 'and it waits no longer');
    await page.close();
  } catch (e) { check(false, 'stopped: ' + e.message.split('\n')[0]); } finally { await close(); db.close(); }
  console.log(failures.length ? failures.map(f => 'FAIL ' + f).join('\n') : 'deeper: ok');
  return failures.length;
}
