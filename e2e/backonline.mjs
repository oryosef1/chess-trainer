// Back online, or back to the front, with something not yet in the account: it is tried at once, not when the next waiting time ends.
// One device and the fake database of e2e/fakefb.mjs.
//   1. a try to catch up is running when the network comes back, and that one still fails: another follows at once (not after the back-off, 12 s);
//   2. a game against the coach played on offline reaches the account right after the network returns (the settings' catch-up still holds writes then);
//   3. settings that wait under the limit on writes nobody asked for (js/store.js) go when the network returns, and when the app comes to the front.
//   CT_E2E=backonline node e2e/run.mjs
import { launch, errors } from './helpers.mjs';
import { installFake, dbServer, buildDb } from './fakefb.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (ok, ms) => { for (const t = Date.now(); ; await sleep(200)) { if (await ok()) return true; if (Date.now() - t > ms) return false; } };

export async function backonline({ url, browser }) {
  let fails = 0;
  const check = (name, ok, info = '') => { if (!ok) fails++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 300)}`); return ok; };

  async function run(what, body) {
    const db = await dbServer(0, buildDb(12));
    const { page, ctx, close } = await launch({ phone: true, baseURL: url, browser });
    try {
      await ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
      await installFake(ctx);
      await ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
      const errs = errors(page);
      await page.goto(`${url}/?fsurl=${encodeURIComponent(db.url)}&fscache=1&fsfresh=1&dev=1#today`);
      await page.waitForFunction(() => window.__boot === '' && window.__ct?.S.games.length > 0, null, { timeout: 60000 });
      await sleep(1500);
      await until(() => page.evaluate(() => !__ct.S.syncing), 30000);
      const net = on => page.evaluate(on => { window.__fsOffline = !on; window.dispatchEvent(new Event(on ? 'online' : 'offline')); }, on);
      await body({ page, db, net });
      const own = errs.list.filter(e => !/Failed to load resource|net::ERR/.test(e));
      check(`${what}: no errors`, !own.length, own.slice(0, 3).join(' | '));
    } catch (e) { check(`${what}: ran`, false, e.message.split('\n')[0]); }
    await close(); db.close();
  }

  await run('a try is running when the network returns', async ({ page, db, net }) => {
    const asked = () => page.evaluate(() => window.__fsCalls.filter(c => /^t?get users\/u1\/data\/app$/.test(c)).length);
    let held = null; // the link is half back: what asks the server for the settings gets no answer, then an error
    await page.route(db.url + '/meta.json', r => (held ? held.push(r) : r.continue()));
    await net(false); // (the first try fails at once; the next one starts 6 s later)
    const before = await asked(); held = [];
    await page.evaluate(() => { window.__fsOffline = false; }); // (the browser has not said it yet)
    check('a try is running when the network returns: one is', await until(async () => (await asked()) > before, 20000));
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await sleep(500);
    const waiting = held; held = null; for (const r of waiting) await r.abort('failed').catch(() => {});
    const t = Date.now(), done = await until(() => page.evaluate(() => !__ct.S.syncing), 30000);
    check('a try is running when the network returns: another follows it at once', done && Date.now() - t < 5000, `${done ? Date.now() - t : 'never'} ms`);
  });

  await run('the coach game', async ({ page, db, net }) => {
    const games = () => Object.values(JSON.parse((db.data['coach-app'] || {}).__json || '{"games":{}}').games);
    const turn = (not = '') => page.waitForFunction(f => window.__tb?.inputOn && window.__tb.fen() !== f && window.__tb.fen().split(' ')[1] === 'w', not, { timeout: 90000 });
    const move = async (from, to) => { const fen = await page.evaluate(() => window.__tb.fen()); await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]); await turn(fen); };
    await page.evaluate(() => { location.hash = 'play'; }); await page.waitForSelector('#go');
    await page.click('.chips[data-g="color"] [data-v="w"]'); await page.click('.chips[data-g="mode"] [data-v="exam"]'); await page.click('#go'); await turn();
    await net(false);
    await move('a2', 'a3'); await move('h2', 'h3');
    check('the coach game: not in the account while offline', !games().some(g => g.sans.length >= 4), JSON.stringify(games().map(g => g.sans)));
    await net(true);
    check('the coach game: in the account right after the network returns', await until(() => games().some(g => g.sans.length === 4), 10000), JSON.stringify(games().map(g => g.sans)));
    // closed while still offline: the game is kept on the device, and the next start sends it
    await until(() => page.evaluate(() => !__ct.S.syncing), 30000);
    await net(false); await move('b2', 'b3');
    const url0 = page.url(); await page.goto('about:blank'); await page.goto(url0);
    check('the coach game: closed while offline, the next start sends it', await until(() => games().some(g => g.sans.length === 6), 20000), JSON.stringify(games().map(g => g.sans)));
  });

  for (const how of ['the network returns', 'the app comes to the front']) await run(`settings, ${how}`, async ({ page, db, net }) => {
    const server = () => { const m = db.data.meta.__json ? JSON.parse(db.data.meta.__json) : db.data.meta; return (m.xp || {}).total || 0; };
    const add = n => page.evaluate(n => __ct.addXP(n, 'review'), n);
    const here = () => page.evaluate(() => __ct.S.meta.xp.total);
    for (let i = 0; i < 6; i++) { await add(1); await sleep(300); } // (with no tap or key these are soon past the free writes: the last ones wait)
    check(`settings, ${how}: some wait (what the test is about)`, server() < await here(), `${server()} / ${await here()}`);
    if (how === 'the network returns') { await net(false); await add(10); await sleep(600); await net(true); }
    else await page.evaluate(() => { const vis = v => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }; window.__vis = vis; vis('visible'); });
    const want = await here();
    check(`settings, ${how}: they are in the account at once`, await until(() => server() === want, 10000), `${server()} / ${want}`);
  });
  return fails;
}
