// Bini's seed takes over (data/games-seed-bi-p.json, js/app.js loadSeed): his profile loads the seed, Chess.com is mocked by request interception
// with five of his real recent games (tests/fixtures/bini-dec-games.pgn, as Chess.com sends them), and the app's own import finds every one of them
// already analysed: nothing is queued and no engine worker is ever made. A game that is not in the seed (the control) is queued and does start the
// engine. Then through the Import screen, in English and Hebrew: "All 5 games are already in your games."
//   node e2e/seed.mjs      (CT_E2E=seed for npm run e2e)
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, loadBackup, errors } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const PGN = readFileSync(new URL('../tests/fixtures/bini-dec-games.pgn', import.meta.url), 'utf8');
const LINKS = [...PGN.matchAll(/\[Link "[^"]*\/([^"/]+)"\]/g)].map(m => m[1]);
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };

export async function seed({ url, browser }) {
  const failures = [], rows = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const file = join(mkdtempSync(join(tmpdir(), 'ct-seed-')), 'bini-only.json');
  writeFileSync(file, JSON.stringify({ exported: Date.now(), meta: { ccUser: 'bi-p' }, reviews: {}, deck: {}, games: [] }));
  // the control: his newest game again under another Chess.com id, against another opponent, ten minutes later (a game that is not in any seed)
  const first = PGN.split(/\n(?=\[Event )/)[0];
  const newGame = first.replace(/\[Link "([^"]*)\/[^"/]+"\]/, '[Link "$1/00000000-aaaa-11f1-bbbb-000000000001"]').replace(/\[Black "[^"]*"\]/, '[Black "seed_e2e_opp"]').replace(/\[White "[^"]*"\]/, '[White "bi-p"]').replace(/\[EndTime "(\d+):(\d+):/, (m, h, mi) => `[EndTime "${h}:${String((+mi + 5) % 60).padStart(2, '0')}:`);
  for (const lang of ['en', 'he']) {
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    const errs = errors(page), tag = s => `${lang}: ${s}`;
    let month = PGN, asked = 0;
    await page.addInitScript(() => { window.__workers = []; const W = window.Worker; window.Worker = function (u, o) { window.__workers.push(String(u)); return new W(u, o); }; window.Worker.prototype = W.prototype; });
    await page.route('https://api.chess.com/**', r => { asked++; r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: month }); });
    try {
      await page.goto(`${url}/?dev#today`); // (no ?sync: the app opens with Or's seed in this memory mode, and a month of his games would be new to it. A real start loads his seed first, then asks Chess.com)
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      await sleep(600); await loadBackup(page, file);
      // (in dev memory mode the app opens with Or's seed: his own seed takes its place, as a first start of his profile does)
      const info = await page.evaluate(async () => {
        const S = __ct.S; S.games = []; S.byId = {}; S.byRid = {}; S.cls = {}; S.labels = {}; S.labm = {}; S.skf = {}; S.imported = new Set(); S.queue = []; S.seedCount = 0;
        await __ct.loadSeed(); window.__workers.length = 0;
        return { user: S.meta.ccUser, n: S.games.length, seed: S.seedCount, newest: Math.max(...S.games.map(g => g.end)) };
      });
      check(info.user === 'bi-p' && info.n >= 580 && info.n === info.seed, tag("Bini's profile has his seed: " + JSON.stringify(info)));
      check(info.newest >= Date.parse('2026-12-18T12:00:00Z') / 1000, tag('the seed reaches the 18th'));
      // 1. the background sync asks for the month: all five games are in the list already, nothing is queued
      const n1 = await page.evaluate(() => __ct.fetchNew({ force: true }));
      const st = await page.evaluate(ids => ({ queue: __ct.S.queue.length, have: ids.filter(i => __ct.S.byId[i] && __ct.S.byId[i].ev.length === __ct.S.byId[i].san.length + 1).length, deep: ids.filter(i => __ct.S.byId[i].deep || __ct.S.byId[i].ev.some(e => e && e.d)).length, games: __ct.S.games.length, pend: __ct.S.sync.cur && __ct.S.sync.cur.id, w: __ct.engineWaiting() }), LINKS);
      check(asked >= 1 && n1 === 0 && st.queue === 0 && st.pend == null, tag('the sync finds nothing new: ' + JSON.stringify({ asked, n1, ...st })));
      check(st.have === LINKS.length && st.games === info.n, tag('the five games are the seed games, analysed to the end, and none was added: ' + JSON.stringify(st)));
      check(st.deep >= 3, tag('the newest ones are deep-checked already: ' + st.deep));
      // 2. the Import screen: "Check for new games"
      await go(page, 'import', 900); await page.click('#fetchcc'); await sleep(1500);
      const msg = await page.evaluate(() => document.querySelector('#prog')?.innerText || '');
      check(lang === 'he' ? /כל \d+ המשחקים כבר נמצאים במשחקים שלך/.test(msg) : new RegExp(`All ${LINKS.length} games are already in your games`).test(msg), tag('the Import screen says they are in: ' + JSON.stringify(msg)));
      // no engine was started for any of it
      const ws = await page.evaluate(() => window.__workers.slice());
      check(ws.length === 0, tag('no engine worker was made: ' + JSON.stringify(ws)));
      // 3. the control: a game that is not in the seed is queued and does start the engine
      month = PGN + '\n\n' + newGame;
      const n2 = await page.evaluate(() => __ct.fetchNew({ force: true }));
      const ran = await page.waitForFunction(() => { const g = __ct.S.sync.cur || __ct.S.queue[0]; return g && g.ev.length >= 2; }, null, { timeout: 40000 }).then(() => true).catch(() => false);
      const c = await page.evaluate(() => ({ queue: __ct.S.queue.length, cur: !!__ct.S.sync.cur, w: window.__workers.length }));
      check(n2 === 1 && (c.queue === 1 || c.cur) && ran, tag('a game that is not in the seed is analysed here (control): ' + JSON.stringify({ n2, ran, ...c })));
      check(errs.list.length === 0, tag('errors: ' + errs.list.slice(0, 3).join(' | ')));
      rows.push({ variant: lang, seed: info.n, asked, control: c.w });
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n')[0])); }
    await close();
  }
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('seed: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await seed({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
