// The game review while the deeper check is still running (js/app.js deepCheck, restCheck; js/keyrevui.js): a review left in the middle is
// checked to the end, a half-checked game is taken up at the next start and waits while a game is open, a tablebase ending is not asked before the
// tablebase answers, a stalled check asks a checked moment first and drops a moment the check clears, and a review whose questions are all
// answered is done when opened, and the background jobs after a start save each game once. The searches are stood in for
// (window.__ct.deepSearch) by the backup's own stored lines.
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
    if (process.env.CT_ONLY && /^[a-ghst]$/.test(process.env.CT_ONLY) && process.env.CT_ONLY !== name) return;
    const L = await launch({ phone: true, baseURL: url, browser }), { page } = L, errs = errors(page);
    await L.ctx.route(/\/js\/store\.js/, async r => {
      const res = await r.fetch(), body = (await res.text()).replace('export function put(coll, id, body) {', "export function put(coll, id, body) {\n  (window.__puts ||= []).push(coll + '/' + id);");
      await r.fulfill({ response: res, body });
    });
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

  /* c. a tablebase ending: nothing is asked before the tablebase has answered (and, with no connection, after a bounded wait) */
  const tbData = JSON.parse(readFileSync(backup, 'utf8'));
  {
    const { Chess } = await import('../lib/chess.js'), c = new Chess(TB_FEN), san = [], uci = [];
    for (const m of ['b4', 'Kc4']) { const x = c.move(m); san.push(x.san); uci.push(x.from + x.to); }
    const line = (v, pv) => ({ b: pv, l: [{ t: 'c', v, pv: [pv], dp: 16 }], d: 1 });
    const g = tbData.games[0];
    Object.assign(tbData, { reviews: [] });
    tbData.games = [{ ...g, id: 'krcheck-tb', url: '', end: g.end + 1000, color: 'b', startFen: TB_FEN, san, uci, clk: [], ev: [line(0, 'c7d7'), line(900, 'd5c4'), line(900, 'b4b3')], cls: undefined, clsv: undefined, lab: undefined, labv: undefined, skf: undefined, deep: undefined, result: 'lose' }];
  }
  const tbFile = { name: 'tb.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(tbData)) };
  const draws = ms => async r => {
    await new Promise(ok => setTimeout(ok, ms));
    const { Chess } = await import('../lib/chess.js'), fen = decodeURIComponent(new URL(r.request().url()).searchParams.get('fen')).replace(/_/g, ' ') + ' 0 1';
    const moves = new Chess(fen).moves({ verbose: true }).map(m => ({ uci: m.from + m.to, san: m.san, category: 'draw', dtz: 0 }));
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ category: 'draw', dtz: 0, moves }) }).catch(() => {});
  };
  const rid = page => page.evaluate(() => window.__ct.S.byId['krcheck-tb'].rid);
  await part('c', async page => {
    await goto(page, `game-${await rid(page)}`); await sleep(page, 1500);
    check('a tablebase ending is not asked before the tablebase answers', !(await page.$('#hint')), await page.evaluate(() => document.querySelector('#view').innerText.slice(0, 80)));
    await sleep(page, 9000);
    check('the move the tablebase says holds is never asked', !(await page.$('#hint')) && !!(await page.$('#kr-start')), await page.evaluate(() => document.querySelector('#view').innerText.slice(0, 120)));
    await shot(page, 'krcheck-tb-draw');
  }, { tb: draws(3000), file: tbFile });
  await part('d', async page => {
    await goto(page, `game-${await rid(page)}`); await sleep(page, 2000);
    check('with no answer from the tablebase yet, not asked at once', !(await page.$('#hint')));
    const came = await until(page, async () => !!(await page.$('#hint')), 17000);
    check('and with no connection the question still comes', came, await page.evaluate(() => document.querySelector('#view').innerText.slice(0, 120)));
  }, { tb: () => {}, file: tbFile }); // (the request is never answered: it ends at TB.probe's own 5 s)

  /* e. a stalled check: a checked moment is asked first; one the check then clears is left quietly unless he has played */
  const stalled = async (page, holdAll) => {
    const [x] = (await pick(page)).filter(x => x.m.length >= 2 && x.m[1] - x.m[0] > 2);
    await stand(page, [x.id], 60);
    await page.evaluate(async ([id, plies]) => {
      const C = await import('./js/core.js'), g = window.__ct.S.byId[id], f = C.fensOf(g);
      for (const p of plies) for (const i of [p - 1, p, p + 1]) if (f[i]) window.__dc.hold.add(f[i]);
      window.__ct.krWait = 2500;
    }, [x.id, holdAll ? x.m : [x.m[0]]]);
    // (holdAll: no moment is checked and the check hangs; else only the first one is not)
    await uncheck(page, x.id, holdAll ? x.m : [x.m[0]]);
    return x;
  };
  await part('e', async page => {
    const x = await stalled(page, false);
    await goto(page, `game-${x.rid}`); await sleep(page, 1200);
    check('a later moment is not put up first while the first is being checked', !(await page.$('#hint')), `asked ${await nowPly(page)}, moments ${x.m}`);
    await page.waitForSelector('#hint', { timeout: 30000 }); await sleep(page, 600);
    check('after a stall the first moment asked is a checked one', (await nowPly(page)) === x.m[1], `asked ${await nowPly(page)}, moments ${x.m}`);
  });
  // the check comes back saying the move of the game was the best one at the first moment
  const clear = (page, x) => page.evaluate(async ([id, ply]) => {
    const C = await import('./js/core.js'), g = window.__ct.S.byId[id], f = C.fensOf(g), D = window.__dc, next = D.map[f[ply + 1]].e.l[0];
    D.map[f[ply]].e = { ...D.map[f[ply]].e, b: g.uci[ply], l: [{ ...next, pv: [g.uci[ply], ...next.pv] }] };
    D.hold.clear(); for (const r of D.waiting.splice(0)) r();
  }, [x.id, x.m[0]]);
  for (const played of [false, true]) await part(played ? 'g' : 'f', async page => {
    const x = await stalled(page, true);
    await goto(page, `game-${x.rid}`);
    await page.waitForSelector('#hint', { timeout: 30000 }); await sleep(page, 800);
    const asked = await nowPly(page);
    if (played) { await page.click('#hint'); await sleep(page, 400); }
    await clear(page, x); await sleep(page, 3000);
    const now = await nowPly(page);
    if (!played) check('a moment the check clears, not yet played at, is left quietly', asked === x.m[0] && now !== x.m[0], `asked ${asked}, then ${now}`);
    else check('after he has played at it (a hint), it stays', asked === x.m[0] && now === x.m[0], `asked ${asked}, then ${now}`);
  });

  /* every question answered, the review not marked done (the last moment cleared by a check that ended elsewhere): done when opened */
  await part('s', async page => {
    const [x] = (await pick(page)).filter(x => x.m.length >= 2);
    // (played just now, so it is the review Today asks for)
    await page.evaluate(([id, m]) => {
      const { S } = window.__ct; S.byId[id].end = Math.floor(Date.now() / 1000) - 60; S.games.sort((a, b) => b.end - a.end);
      S.reviews[id] = { id, flags: {}, done: false, kp: [...m], seen: [...m] };
    }, [x.id, x.m]);
    const asks = () => page.evaluate(() => window.__ct.lastGameUnreviewed()?.rid || null);
    check('before it is opened the day asks for its review', (await asks()) === x.rid);
    await goto(page, `game-${x.rid}`); await sleep(page, 2000);
    const rev = await page.evaluate(id => window.__ct.S.reviews[id], x.id);
    check('a review with every question answered is done once opened', rev.km === true && rev.done === true, JSON.stringify({ km: rev.km, done: rev.done }));
    await goto(page, 'today'); await sleep(page, 1200);
    check('and the day no longer asks for it', (await asks()) !== x.rid);
  });

  /* h. the game he brought himself: its first moment confirmed only by the last position of the check. The check is over, and marked so */
  await part('h', async page => {
    // a bundled game of that kind, taken in the app's own order (js/app.js deepCheck)
    const id = await page.evaluate(async () => {
      const { S, loadOpenings, bookNow } = window.__ct, C = await import('./js/core.js'), R = await import('./js/review.js'), K = await import('./js/keyrev.js'); await loadOpenings();
      const bundled = await (await fetch('data/games-seed.json')).json();
      const whole = g => !g.startFen && g.ev && g.ev.length === g.san.length + 1 && g.ev.every(e => e && e.l && e.l.length)
        && !C.fensOf({ ...g }).some(f => (f.split(' ')[0].match(/[a-z]/gi) || []).length <= 7);
      const last = bundled.filter(g => g.san.length < 40 && whole(g)).find(g => {
        const c = { ...g, deep: undefined, ev: g.ev.map(e => { const x = structuredClone(e); delete x.d; return x; }) };
        for (;;) {
          const left = C.recheckPlies(c); if (!left.length) return false;
          c.ev[K.checkNext(c, R.labelGame(c, { book: bookNow() }), left) ?? left[0]].d = 1;
          const rest = C.recheckPlies(c);
          if (K.sureMoments(c, R.labelGame(c, { book: bookNow() }), new Set(rest)).length) return !rest.length;
        }
      });
      if (!last) return null;
      // as a pasted game after its quick pass: in the queue, its values all there, nothing checked
      const g = structuredClone(last);
      for (const k of ['deep', 'cls', 'clsv', 'lab', 'labv', 'labm', 'skf', 'skfv']) delete g[k];
      for (const e of g.ev) delete e.d;
      g.id = 'krcheck-last'; g.url = ''; g.end = Math.floor(Date.now() / 1000) - 60;
      window.__last = g;
      return last.id;
    });
    check('a bundled game has its first moment checked last', !!id);
    if (!id) return;
    await page.evaluate(async () => {
      const C = await import('./js/core.js'), g = window.__last, D = window.__dc = { n: 0 }, map = {};
      C.fensOf({ ...g }).forEach((f, i) => { map[f] = structuredClone(g.ev[i]); });
      window.__ct.deepSearch = async f => { D.n++; return structuredClone(map[f] || { b: null, l: [] }); };
      const { S, pumpQueue } = window.__ct;
      S.sync.hand = g.id; S.queue.push(g); pumpQueue();
    });
    await until(page, () => page.evaluate(() => !!window.__ct.S.byId['krcheck-last']), 60000);
    await sleep(page, 1500);
    const s = await state(page, 'krcheck-last'), n = await page.evaluate(() => window.__dc.n);
    check('it is marked checked to the end', n > 0 && s.deep && !s.half && !s.left, `${n} searched, ${JSON.stringify(s)}`);
  });

  /* games whose labels are of an older rule, taken in as a start takes them in (not the backup loader): labelled and their facts made in the
     background, each saved once */
  await part('t', async page => {
    const ids = await page.evaluate(() => window.__ct.S.games.filter(g => g.ev && g.ev.length && window.__ct.S.imported.has(g.id)).map(g => g.id));
    const count = () => page.evaluate(ids => ids.map(id => (window.__puts || []).filter(k => k === 'games/' + id).length), ids);
    const ready = () => page.evaluate(ids => ids.every(id => window.__ct.skillFacts()[id] && !window.__ct.S.labels[id].lazy) && !window.__ct.SKQ.q.length && !window.__ct.SKQ.running, ids);
    await until(page, ready, 60000); await sleep(page, 1500);
    const games = JSON.parse(readFileSync(backup, 'utf8')).games.filter(g => ids.includes(g.id));
    for (const g of games) for (const k of ['lab', 'labv', 'labm', 'skf', 'skfv']) delete g[k];
    await page.evaluate(games => {
      const { S, ingest } = window.__ct;
      for (const g of S.games) { delete S.byId[g.id]; delete S.byRid[g.rid]; delete S.cls[g.id]; delete S.labels[g.id]; delete window.__ct.skillFacts()[g.id]; }
      S.games = []; S.imported = new Set(); window.__puts = []; ingest(games);
    }, games);
    const done = await until(page, ready, 60000); await sleep(page, 3000);
    const c = await count();
    check('each game labelled again is saved once', done && c.every(n => n === 1), `${done} ${JSON.stringify(c)}`);
    await page.evaluate(id => window.__ct.setSkill(window.__ct.S.byId[id]), ids[0]);
    await sleep(page, 500); await until(page, ready, 20000); await sleep(page, 500);
    check('and not again when its facts come out the same', (await count())[0] === c[0], `${c[0]} then ${(await count())[0]}`);
  });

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
