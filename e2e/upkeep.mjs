// A release that changes how games are read does not rewrite every stored game at once (release audit S5): a device writes at most 100 of these a
// day, the newest games first, and the rest on later days. The real load path with 160 games whose labels an older version made.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './helpers.mjs';
import { dbServer, installFake } from './fakefb.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), N = 160;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const drawn = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 120000 });

export async function upkeep({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };
  const seed = JSON.parse(readFileSync(join(ROOT, 'data', 'games-seed.json'), 'utf8'));
  const data = { meta: { v: 1, ccUser: 'example_player', xp: { total: 900 }, startedAt: Date.now() - 40 * 864e5, introDone: true }, games: {}, reviews: {}, deck: {} };
  for (let i = 0; i < N; i++) { // (the higher the number, the older the game)
    const { ev, anav, skf, skfv, clk, url: link, labm, lab, labv, deep, ...g } = seed[i % seed.length];
    const id = 'g' + String(i).padStart(3, '0');
    data.games[id] = { ...g, id, end: 1790000000 - i * 4000, opp: 'opponent', san: g.san.slice(0, 30), uci: g.uci.slice(0, 30), ev: [], cls: { events: [] }, labv: 0, v: 1 };
  }
  const db = await dbServer(1, data);
  const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
  await installFake(ctx);
  await ctx.route(/api\.chess\.com|lichess\.org|\/engine\//, r => r.abort());
  const written = []; // every game written, in order
  const start = async () => {
    const page = await ctx.newPage();
    await page.goto(`${url}/?fsurl=${encodeURIComponent(db.url)}&fscache=1&dev=1#today`, { waitUntil: 'commit' }); await drawn(page);
    const games = () => page.evaluate(() => window.__fsCalls.filter(c => /^set .*\/games\//.test(c)).map(c => c.split('/').pop()));
    let was = -1, still = 0, now = [];
    for (let i = 0; i < 120 && still < 6; i++) { await sleep(700); now = await games(); still = now.length === was ? still + 1 : 0; was = now.length; }
    await page.close();
    written.push(...now);
    return now;
  };
  const current = () => Object.values(db.data.games).filter(g => g.labv > 0).length;
  try {
    const first = await start();
    check(first.length === 100, `the first start after the release writes 100 of the ${N} games, not all of them (${first.length})`);
    const newest = Object.keys(db.data.games).sort().slice(0, 100);
    check(newest.every(id => db.data.games[id].labv > 0), `they are the newest ones (${newest.filter(id => db.data.games[id].labv > 0).length} of the newest 100)`);
    const again = await start();
    check(again.length === 0, `no more of them the same day (${again.length})`);
    const p = await ctx.newPage(); await p.goto(`${url}/robots.txt`).catch(() => {});
    await p.evaluate(() => { const r = JSON.parse(localStorage.getItem('ctUpkeep')); if (r) localStorage.setItem('ctUpkeep', JSON.stringify({ ...r, d: 'yesterday' })); }); await p.close();
    const next = await start();
    check(next.length === N - 100 && current() === N, `the rest the next day (${next.length}; ${current()} of ${N} up to date)`);
  } catch (e) { check(false, e.message.split('\n')[0]); }
  await close(); db.close();
  for (const f of failures) console.log('FAIL ' + f);
  console.log(failures.length ? `upkeep: ${failures.length} failures` : 'upkeep: ok');
  return failures.length;
}
