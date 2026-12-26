// The one-time repair of short engine lines (js/pv.js, ANAV 1) in the browser, on the app's own engine: stored games whose first lines
// were cut short (a search that stopped on a bound line) get those lines extended in the background, keep their evaluations, are saved
// with anav, and screens stay served meanwhile. Two stored games made from the seed with 5 short lines each; with CT_BACKUP, also the backup's
// stored games of that backup (every short line repaired). Phone, English. CT_E2E=pvfix.
import { launch, openApp, loadBackup, errors } from './helpers.mjs';
import { readFileSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { shortPlies } from '../js/pv.js';

const sleep = (page, ms) => page.waitForTimeout(ms);
const SHORT = [11, 16, 23, 30, 37]; // the plies cut to 2 plies in each made-up stored game
function madeBackup() {
  const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
  // two seed games with long lines at those plies and the fewest short lines of their own (the seed file is repaired offline)
  const ok = g => g.ev.length > 45 && SHORT.every(i => g.ev[i] && g.ev[i].l.length && g.ev[i].l[0].pv.length >= 6);
  const games = seed.filter(ok).sort((a, b) => shortPlies(a).length - shortPlies(b).length).slice(0, 2).map((g0, k) => {
    const g = JSON.parse(JSON.stringify(g0)); g.id = 'pvfix-' + k; g.opp = 'pvfix-opp-' + k; g.url = ''; delete g.anav;
    g.end = g0.end + 86400; // (a day later: another game, else it is the seed's own game under a second id and only the seed's copy shows)
    g.own = shortPlies(g).length; // (an extra field: what the seed itself still has)
    for (const i of SHORT) g.ev[i].l[0].pv = g.ev[i].l[0].pv.slice(0, 2);
    return g;
  });
  const f = join(mkdtempSync(join(tmpdir(), 'ct-pvfix-')), 'backup.json');
  writeFileSync(f, JSON.stringify({ exported: Date.now(), meta: { ccUser: 'oryosef2030', introDone: true }, reviews: {}, deck: {}, games }));
  return { f, games };
}
// in the page: the repair's state, and for each stored game its anav and how many plies still fail the 6-ply rule
const look = page => page.evaluate(async () => {
  const P = await import('./js/pv.js'), S = window.__ct.S;
  const mine = S.games.filter(g => S.imported.has(g.id));
  return { st: window.__ct.repairState(), games: mine.map(g => ({ id: g.id, anav: g.anav || 0, short: P.shortPlies(g).length, plies: g.ev.length })) };
});
async function waitRepair(page, ms) {
  const t0 = Date.now();
  await page.waitForFunction(() => { const s = window.__ct.repairState(); return !s.running && s.left === 0 && s.games > 0; }, null, { timeout: ms, polling: 1000 });
  return Date.now() - t0;
}

export async function pvfix({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };
  // 1. made-up stored games
  {
    const dev = 'phone', { f, games } = madeBackup();
    const { page, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today', { repair: true });
      // background searches held while the starting state is read: since perf the e2e pages run the lite engine (2 MB, no 100 MB boot
      // first), and the repair had fixed two lines within the second the load takes to return
      await page.evaluate(async () => (await import('./js/engine.js')).hold());
      await loadBackup(page, f);
      const a = await look(page);
      await page.evaluate(async () => (await import('./js/engine.js')).release());
      check(dev, 'the two stored games start with their short lines', a.games.length === 2 && a.games.every((g, k) => g.short === SHORT.length + games.find(x => x.id === g.id).own && g.anav === 0), JSON.stringify(a.games));
      // a screen while the repair runs: the games list draws, and the analysis board gets its lines first
      const t0 = Date.now(); await page.evaluate(() => { location.hash = 'games'; }); await page.waitForSelector('#view .item, #view a[href^="#game-"]', { timeout: 15000 }).catch(() => null);
      check(dev, 'a screen draws while the repair runs', Date.now() - t0 < 15000, Date.now() - t0 + ' ms');
      const ms = await waitRepair(page, 15 * 60000);
      const b = await look(page);
      check(dev, 'the short lines repaired, games stamped anav 1', b.games.every(g => g.short <= games.find(x => x.id === g.id).own && g.anav === 1) && b.st.plies >= 2 * SHORT.length && !b.st.err, JSON.stringify(b));
      const kept = await page.evaluate(([gs, SH]) => {
        const S = window.__ct.S, out = [];
        for (const g0 of gs) { const g = S.byId[g0.id]; for (const i of SH) { const a = g.ev[i].l[0], o = g0.ev[i].l[0]; out.push(a.v === o.v && a.t === o.t && a.pv[0] === o.pv[0] && a.pv[1] === o.pv[1] && a.pv.length >= 6 && g.ev[i].b === g0.ev[i].b && JSON.stringify(g.ev[i].l.slice(1)) === JSON.stringify(g0.ev[i].l.slice(1))); } }
        return out;
      }, [games, SHORT]);
      check(dev, 'each repaired line keeps its evaluation and first two moves, now 6+ plies', kept.length === 10 && kept.every(Boolean), JSON.stringify(kept));
      const saved = await page.evaluate(ids => ids.map(id => { const d = window.__ct.peekSaved('games', id); return d ? d.anav : null; }), games.map(g => g.id));
      check(dev, 'each game is saved with anav 1', saved.every(x => x === 1), JSON.stringify(saved));
      const again = await page.evaluate(() => window.__ct.repairKick());
      check(dev, 'a second start finds nothing to repair', again === null, String(again));
      console.log(`  repair of ${2 * SHORT.length} lines: ${Math.round(ms / 1000)} s`);
      check(dev, 'no page errors', !errs.list.length, errs.list.join(' | '));
    } catch (e) { check(dev, 'ran', false, e.message); }
    finally { await close(); }
  }
  // 2. the backup's stored games
  if (backup) {
    const dev = 'phone-backup';
    const { page, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today', { repair: true });
      await loadBackup(page, backup);
      const a = await look(page), short0 = a.games.reduce((s, g) => s + g.short, 0);
      check(dev, 'his stored games have short lines before', short0 > 0, short0 + ' plies');
      const ms = await waitRepair(page, 40 * 60000);
      const b = await look(page), short1 = b.games.reduce((s, g) => s + g.short, 0);
      console.log(`  backup: ${short0} short plies before, ${short1} after, ${b.st.plies} repaired in ${Math.round(ms / 1000)} s`);
      check(dev, 'every game stamped unless a line is left short (tried again at a later start), at most 1% of the short lines left', b.games.every(g => g.anav === 1 || g.short > 0) && short1 <= Math.ceil(short0 / 100) && !b.st.err, JSON.stringify(b.st) + ' left ' + short1);
      check(dev, 'no page errors', !errs.list.length, errs.list.join(' | '));
    } catch (e) { check(dev, 'ran', false, e.message); }
    finally { await close(); }
  }
  console.table(rows);
  if (fails.length) console.log('FAILURES:\n' + fails.join('\n'));
  return fails.length;
}
