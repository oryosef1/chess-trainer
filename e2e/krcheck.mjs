// The game review while the deeper check is still running (js/app.js deepCheck, restCheck; js/keyrevui.js): a review left in the middle is
// checked to the end, a half-checked game is taken up at the next start and waits while a game is open, a tablebase ending is not asked before the
// tablebase answers, a stalled check asks a checked moment first and drops a moment the check clears, and a review whose questions are all
// answered is done when opened. The searches are stood in for (window.__ct.deepSearch) by the backup's own stored lines.
//   CT_BACKUP=... CT_E2E=krcheck node e2e/run.mjs      (CT_ONLY=a|b|... picks parts)
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, shot } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const EMPTY = { status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' };
const TB_FEN = '8/2k5/6p1/1pPK2P1/8/8/8/8 b - - 0 1'; // a tablebase ending, its game move 1... b4

// Games of the loaded backup that are checked already, have two moments or more and no tablebase position. The newest first.
const pick = page => page.evaluate(async () => {
  const { S, loadOpenings, bookNow } = window.__ct, R = await import('./js/review.js'), K = await import('./js/keyrev.js'), C = await import('./js/core.js'); await loadOpenings();
  return S.games.filter(g => S.imported.has(g.id) && !g.pending && g.ev && g.ev.length === g.san.length + 1 && !C.recheckPlies(g).length && !g.startFen
      && !C.fensOf(g).some(f => (f.split(' ')[0].match(/[a-z]/gi) || []).length <= 7))
    .map(g => ({ id: g.id, rid: g.rid, end: g.end, m: K.momentPlies(g, R.labelGame(g, { book: bookNow() })) }));
});
// The stand-in for the deep check's searches: each position gets the stored lines of the games named, after `ms`; a position in `hold` waits
// for release(). Calls, owners and how many ran at once are kept in window.__dc.
const stand = (page, ids, ms = 100) => page.evaluate(async ([ids, ms]) => {
  const C = await import('./js/core.js'), D = window.__dc = { map: {}, ms, calls: [], on: 0, most: 0, hold: new Set(), waiting: [] };
  for (const id of ids) { const g = window.__ct.S.byId[id]; C.fensOf(g).forEach((f, i) => { D.map[f] = { e: structuredClone(g.ev[i]), id }; }); }
  window.__ct.deepSearch = async (f, o) => {
    const x = D.map[f]; const rest = o.owner === 'rest'; D.calls.push({ id: x && x.id, owner: o.owner || null }); if (rest) D.most = Math.max(D.most, ++D.on);
    await new Promise(r => setTimeout(r, D.ms));
    while (D.hold.has(f)) await new Promise(r => D.waiting.push(r));
    if (rest) D.on--;
    const e = structuredClone((D.map[f] || {}).e || { l: [] }); delete e.d; delete e.tb; return e;
  };
}, [ids, ms]);
// the deeper check of these moments taken away, as if it had not run yet
const uncheck = (page, id, plies) => page.evaluate(([id, plies]) => {
  const g = window.__ct.S.byId[id];
  for (const p of plies) for (const i of [p - 1, p, p + 1]) if (g.ev[i]) delete g.ev[i].d;
  delete g.deep;
}, [id, plies]);
const state = (page, id) => page.evaluate(async id => {
  const C = await import('./js/core.js'), g = window.__ct.S.byId[id], kept = await window.__ct.peekSaved('games', id);
  return { left: C.recheckPlies(g).length, deep: !!g.deep, half: !!g.half, kept: kept ? { deep: !!kept.deep, half: !!kept.half } : null };
}, id);
const until = async (page, fn, ms) => { for (let t = 0; t < ms; t += 250) { if (await fn()) return true; await sleep(page, 250); } return !!(await fn()); };
const nowPly = page => page.evaluate(() => (document.querySelector('.bs') && window.__ct.krNow ? window.__ct.krNow.ply : null));

export async function krcheck({ url, browser: given } = {}) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('krcheck: CT_BACKUP not set or not found, skipped'); return 0; }
  const browser = given || await chromium.launch(), fails = []; let n = 0;
  const check = (name, ok, info = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ': ' + String(info).slice(0, 200)}`); if (!ok) fails.push(name); };

  // one part: a fresh page. tb: how the tablebase answers (none: no connection); file: the backup to load; hook(page) before it is loaded
  async function part(name, fn, { tb = null, file = backup, hook = null } = {}) {
    if (process.env.CT_ONLY && /^[a-gs]$/.test(process.env.CT_ONLY) && process.env.CT_ONLY !== name) return;
    const L = await launch({ phone: true, baseURL: url, browser }), { page } = L, errs = errors(page);
    await L.ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => (tb && /tablebase/.test(r.request().url()) ? tb(r) : /tablebase/.test(r.request().url()) ? r.abort() : r.fulfill(EMPTY)));
    try {
      await openApp(page, 'today');
      if (hook) await hook(page);
      await loadBackup(page, file);
      await fn(page);
    } catch (e) { check(`${name}: the run`, false, e.message.split('\n')[0]); await shot(page, `krcheck-${name}-fail`).catch(() => {}); }
    const bad = errs.list.filter(e => !/tablebase|Failed to load resource/.test(e));
    check(`${name}: no page errors`, !bad.length, bad.slice(0, 2).join(' | '));
    await L.close();
  }
  const goto = (page, h) => page.evaluate(h => { location.hash = h; }, h);

  /* a. a review left in the middle of its check: the rest is searched in the background */
  await part('a', async page => {
    const [x] = (await pick(page)).filter(x => x.m.length >= 2);
    await stand(page, [x.id], 900); await uncheck(page, x.id, x.m);
    const before = (await state(page, x.id)).left;
    await goto(page, `game-${x.rid}`); await sleep(page, 1500);
    await goto(page, 'today');
    const done = await until(page, async () => { const s = await state(page, x.id); return !s.left && s.deep; }, 40000);
    const s = await state(page, x.id), dc = await page.evaluate(() => ({ most: window.__dc.most, rest: window.__dc.calls.filter(c => c.owner === 'rest').length }));
    check('a review left mid-check is checked to the end', before > 2 && done, `${before} to check, ${JSON.stringify(s)}`);
    check('its mark is gone, here and in storage', !s.half && s.kept && !s.kept.half && s.kept.deep, JSON.stringify(s));
    check('one position at a time', dc.most === 1 && dc.rest > 0, JSON.stringify(dc));
  });

  /* b. games left half checked (a reload, a closed tab) are taken up at the start, the newest first, and wait while a game is open */
  const data = JSON.parse(readFileSync(backup, 'utf8'));
  const deepOnes = data.games.filter(g => g.deep && g.ev && g.ev.length === g.san.length + 1 && !g.startFen).sort((a, b) => b.end - a.end);
  const halfIds = deepOnes.slice(0, 2).map(g => g.id), orig = Object.fromEntries(halfIds.map(id => [id, structuredClone(data.games.find(g => g.id === id).ev)]));
  for (const id of halfIds) { const g = data.games.find(g => g.id === id); delete g.deep; g.half = 1; for (let i = 0; i < g.ev.length; i += 2) if (g.ev[i]) delete g.ev[i].d; }
  const halfFile = { name: 'half.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) };
  await part('b', async page => {
    // (the stand-in was set before the load: the lines it answers with come from the page's copy of the backup's own)
    await until(page, () => page.evaluate(() => window.__dc.calls.length > 0), 20000);
    const first = await page.evaluate(() => window.__dc.calls[0] && window.__dc.calls[0].id);
    check('a half-checked game is taken up at the start, the newest first', first === halfIds[0], first === halfIds[1] ? 'the older one first' : 'nothing searched');
    const other = deepOnes[3];
    await goto(page, `game-${await page.evaluate(id => window.__ct.S.byId[id].rid, other.id)}`); await sleep(page, 2500);
    const at = await page.evaluate(() => window.__dc.calls.filter(c => c.owner === 'rest').length); await sleep(page, 3500);
    const later = await page.evaluate(() => window.__dc.calls.filter(c => c.owner === 'rest').length);
    check('it waits while a game is open', later === at, `${at} then ${later}`);
    await goto(page, 'today');
    const done = await until(page, async () => (await state(page, halfIds[0])).deep && (await state(page, halfIds[1])).deep, 90000);
    check('and goes on after it: both are checked', done, JSON.stringify([await state(page, halfIds[0]), await state(page, halfIds[1])]));
  }, { file: halfFile, hook: page => page.evaluate(async ([ids, orig, games]) => {
    const C = await import('./js/core.js'), D = window.__dc = { map: {}, calls: [], on: 0 };
    for (const g of games) C.fensOf(g).forEach((f, i) => { D.map[f] = { e: orig[g.id][i], id: g.id }; });
    window.__ct.deepSearch = async (f, o) => { const x = D.map[f]; D.calls.push({ id: x && x.id, owner: o.owner || null }); await new Promise(r => setTimeout(r, 350)); const e = structuredClone((x || {}).e || { l: [] }); delete e.d; return e; };
  }, [halfIds, orig, data.games.filter(g => halfIds.includes(g.id))]) });

  console.log(`krcheck: ${n} checks, ${fails.length} failed`);
  if (!given) await browser.close();
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve();
  const n = await krcheck({ url: s.url });
  await s.close(); process.exit(n ? 1 : 0);
}
