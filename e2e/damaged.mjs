// One damaged stored document never blocks the account (js/shape.js). Damaged forms of every kind of document go through the real load (db mode,
// the fake Firestore of e2e/fakefb.mjs) and both restore paths: the good ones load, the damaged ones are left aside, and what the database holds of
// them is not touched. All data here is made up.
//   node e2e/damaged.mjs      (CT_E2E=damaged for npm run e2e)
import { chromium } from 'playwright';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, errors } from './helpers.mjs';
import { installFake, dbServer } from './fakefb.mjs';
import { serve } from './serve.mjs';
import { Chess } from '../lib/chess.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const clone = x => JSON.parse(JSON.stringify(x));
const poll = async (f, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await sleep(250); } return false; };
const drawn = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 60000 });
const QS = (db, extra = '') => `/?fsurl=${encodeURIComponent(db.url)}&fscache=1&dev=1${extra}`;
const T0 = Date.now() - 5 * 864e5;

let games = 0; // (each game at its own time: two at one time with the same moves are one game to the app)
const LINES = ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5'];
function game(id, line = 0, extra = {}) {
  const c = new Chess(); for (const m of LINES[line % LINES.length].split(' ')) c.move(m);
  const h = c.history({ verbose: true }), uci = h.map(m => m.lan);
  return { id, url: '', end: Math.floor(T0 / 1000) - ++games * 7200, tc: '600+0', color: 'w', result: 'win', opp: 'Opp ' + id, myElo: 1200, oppElo: 1190, eco: '', term: '',
    san: h.map(m => m.san), uci, clk: h.map(() => 500), ev: [...uci, null].map(u => ({ b: u, l: [{ t: 'c', v: 20, pv: [u || 'a2a3'] }] })), engine: 'sf', nodes: [1, 1], v: 1, ...extra };
}
const card = { S: 3, D: 5, due: '2026-12-25', reps: 1, lapses: 0, learnedAt: T0, last: T0 };
const cardsDoc = (k, map) => ({ id: 'cards-' + k, kind: 'cards', tree: k, v: 1, __json: JSON.stringify({ id: 'cards-' + k, kind: 'cards', tree: k, cards: map }) });
const item = (id, extra = {}) => ({ id, kind: 'puz', pid: 'x' + id, due: '2026-12-25', step: 1, reps: 1, lapses: 0, last: T0, v: 1, ...extra });

// the damaged documents, by collection and name. `loads`: what is good of it is used (a damaged part is left out)
const GAMES = {
  'dm-idonly': { id: 'dm-idonly', v: 1 },
  'dm-santext': game('dm-santext', 0, { san: 'e4 e5' }),
  'dm-sanhole': game('dm-sanhole', 0, { san: [null, 'e5'], uci: [1, 'e7e5'] }),
  'dm-illegal': game('dm-illegal', 0, { san: ['e4', 'e4'], uci: ['e2e4', 'e2e4'] }),
  'dm-evtext': game('dm-evtext', 1, { ev: 'x' }),
  'dm-evhole': game('dm-evhole', 1, { ev: [{ b: 'e2e4' }, 5] }),
  'dm-end': game('dm-end', 1, { end: 'yesterday' }),
  'dm-color': game('dm-color', 1, { color: 3 }),
  'dm-noid': (({ id, ...g }) => g)(game('dm-noid', 2)),
  'dm-otherid': game('dm-elsewhere', 2),
  'dm-json': { id: 'dm-json', v: 1, __json: '{"id":"dm-json",' },
  'dm-jsonnull': { id: 'dm-jsonnull', v: 1, __json: 'null' },
  'dm-jsonlist': { id: 'dm-jsonlist', v: 1, __json: '[1,2]' },
  'dm-pending': game('dm-pending', 3, { pending: true, san: 'e4' }),
  'dm-startfen': game('dm-startfen', 3, { startFen: 'no position' }),
};
const PART_GAMES = {
  'pt-cls': game('pt-cls', 0, { cls: 'x', clsv: 999 }),
  'pt-clsv': game('pt-clsv', 1, { cls: { events: 'x' } }),
  'pt-lab': game('pt-lab', 2, { lab: 5, labm: 3, labv: 999 }),
  'pt-opp': game('pt-opp', 3, { opp: 42, term: {}, tc: 600 }),
  'pt-clk': game('pt-clk', 0, { clk: 'x' }),
  'pt-deep': game('pt-deep', 1, { deep: 'x', thr: 5, skf: 7, anav: 'x' }),
  'pt-fens': game('pt-fens', 2, { _fens: ['x\nquit'] }),
};
const WRONG = { 'pt-cls': ['cls'], 'pt-clsv': ['cls'], 'pt-lab': ['lab', 'labm'], 'pt-opp': ['opp', 'term', 'tc'], 'pt-clk': ['clk'], 'pt-deep': ['deep', 'thr', 'skf', 'anav'], 'dm-rv-flags': ['flags', 'seen'] };
const REVIEWS = {
  'dm-rv-json': { id: 'dm-rv-json', v: 1, __json: '{' },
  'dm-rv-noid': { v: 1, flags: {} },
  'dm-rv-flags': { id: 'dm-rv-flags', v: 1, flags: 'x', seen: 'y' },
};
const DECK = {
  'dm-due': item('dm-due', { due: 7 }),
  'dm-best': item('dm-best', { kind: 'sur', best: 'x', fen: 5 }),
  'dm-step': item('dm-step', { step: 'two' }),
  'dm-kind': item('dm-kind', { kind: 9 }),
  'dm-deck-json': { id: 'dm-deck-json', v: 1, __json: 'nonsense' },
  'dm-empty': { v: 1 },
  'own-qg': { id: 'own-qg', kind: 'own', v: 1, last: 1, lines: 'x', ans: {} },
};
const CARDS = {
  'cards-white': cardsDoc('white', { good1: card, hole: null, text: 'x', bad: { ...card, due: 5 } }),
  'cards-caro': { id: 'cards-caro', kind: 'cards', tree: 'caro', v: 1, __json: '{"cards":' },
  'cards-dragon': { id: 'cards-dragon', kind: 'cards', tree: 'dragon', v: 1, __json: JSON.stringify({ id: 'cards-dragon', kind: 'cards', tree: 'dragon', cards: 'x' }) },
};
// a settings field of the wrong kind
const BAD_META = {
  puz: 'x', calc: 7, converted: {}, daily: 5, preps: [null, 'x'], scouts: 'x', persons: {}, seenFeat: 5, hist: 3, rep: 'x', xp: 'abc', spar: 'q', rush: 'r', vision: 'a', learnDays: 4, rookc: 'x',
  struct: 5, slow: 'x', coach: 7, cardsAt: 'x', devs: 'x', otbDel: 'x', opReset: 'x', gambits: 3, fzFixed: {}, caroFlag: 'x', roastLog: 'x', lookLog: 'x', egGames: {}, bossBeaten: 5, wuSeen: 5,
  learnFirst: 'x', rookDone: 'x', roastSeen: 'x', skillWeeks: 'x', focus: 5, weekGoal: 'x', coachPrefs: 'x', models: 'x', acks: 'x', dels: 'x', fp: 'x', fpSeen: 'x', devices: 'x', lessonAt: 'x',
  pace: 'x', thrLog: 'x', prepOff: 'x', liCur: 'x', see: 'x', ccUser: 5, liUser: {},
};
const GOOD_META = { v: 1, noSite: true, introDone: true, madeAt: T0 - 30 * 864e5, startedAt: T0 - 30 * 864e5, dayHours: 1, ccUser: '' };

function makeDb() {
  const games = {}, deck = { 'dk-good': item('dk-good') };
  for (let i = 0; i < 6; i++) games['ok-' + i] = game('ok-' + i, i);
  Object.assign(games, clone(GAMES), clone(PART_GAMES));
  Object.assign(deck, clone(DECK), clone(CARDS), { 'cards-najdorf': cardsDoc('najdorf', { n1: card }) });
  return { meta: { ...GOOD_META, ...clone(BAD_META) }, games, reviews: { 'ok-0': { id: 'ok-0', v: 1, done: true, flags: {} }, ...clone(REVIEWS) }, deck, profiles: null };
}
const GOOD_IDS = [...Array.from({ length: 6 }, (_, i) => 'ok-' + i), ...Object.keys(PART_GAMES)].sort();
const ROUTES = ['today', 'openings', 'games', 'me', 'settings', 'settings-data', 'train', 'deck', 'week', 'lessons', 'me-progress', 'me-spots', 'me-ratings', 'me-lines', 'me-data', 'villains', 'trophies', 'patterns', 'white', 'caro', 'najdorf', 'spar', 'rush', 'today'];

const state = page => page.evaluate(() => { const S = window.__ct.S; return { games: S.games.map(g => g.id).sort(), queue: S.queue.map(g => g.id), reviews: Object.keys(S.reviews).sort(), deck: Object.keys(S.deck).sort(), white: Object.keys(S.cards.white || {}).sort(), najdorf: Object.keys(S.cards.najdorf || {}), aside: window.__ct.store.asideList ? window.__ct.store.asideList().sort() : null, err: S.loadError }; });
// every damaged document of the database is as it was
function untouched(check, db, tag) {
  const bad = [];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const [coll, docs] of [['games', GAMES], ['reviews', REVIEWS], ['deck', DECK], ['deck', CARDS]]) for (const [id, d] of Object.entries(docs)) if (id !== 'dm-rv-flags' && !same(db.data[coll][id], d)) bad.push(`${coll}/${id}`);
  // one of which only a part is wrong may be written again (the app adds to its analysis), with the wrong value kept in it
  for (const [coll, id] of [...Object.keys(PART_GAMES).map(id => ['games', id]), ['reviews', 'dm-rv-flags']]) {
    const d = (coll === 'games' ? PART_GAMES : REVIEWS)[id], now = db.data[coll][id], got = now && (now.__json ? JSON.parse(now.__json) : now);
    if (!got || !(same(now, d) || (WRONG[id] || []).every(k => same(got[k], d[k]) || same((got.setAside || {})[k], d[k])))) bad.push(`${coll}/${id}`);
  }
  check(!bad.length, `${tag}: every damaged document is still in the database as it was, or keeps its wrong part${bad.length ? ': lost ' + bad.join(', ') : ''}`);
}
async function visit(page, check, errs, tag) {
  const empty = [];
  for (const r of ROUTES) {
    await page.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(350);
    if (await page.evaluate(() => !document.querySelector('#view')?.children.length)) empty.push(r);
  }
  check(!empty.length && !errs.list.length, `${tag}: every page draws without an error${empty.length ? ' (empty: ' + empty + ')' : ''}${errs.list.length ? ': ' + errs.list.slice(0, 5).join(' | ') : ''}`);
  errs.clear();
}

async function load({ url, browser, check }) {
  const db = await dbServer(0, makeDb());
  const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
  await installFake(ctx);
  try {
    for (const [tag, extra] of [['first start', '&fsfresh=1'], ['next start, from the device copy too', '&fsfresh=1']]) {
      const page = await ctx.newPage(), errs = errors(page);
      await page.goto(`${url}${QS(db, extra)}#today`, { waitUntil: 'commit' });
      await page.waitForFunction(() => window.__boot === '' || document.querySelector('#retry'), null, { timeout: 60000 }).catch(() => {});
      const failed = await page.evaluate(() => document.querySelector('#retry') && document.querySelector('#view').textContent);
      check(!failed, `${tag}: the account opens${failed ? ': ' + failed.slice(0, 160) : ''}`);
      if (failed) { await page.close(); return; }
      await drawn(page); await sleep(2500);
      const s = await state(page);
      check(!s.err && GOOD_IDS.every(id => s.games.includes(id)) && s.games.length === GOOD_IDS.length, `${tag}: the good games and the ones with a damaged part are there, no other (${s.games.join(' ')})`);
      check(!s.queue.length, `${tag}: no damaged game waits for analysis (${s.queue})`);
      check(s.reviews.includes('ok-0') && !s.reviews.some(x => x === 'dm-rv-json' || x === 'dm-rv-noid'), `${tag}: the good review is there (${s.reviews})`);
      check(s.deck.includes('dk-good') && !s.deck.some(x => /^dm-/.test(x)), `${tag}: the good deck item is there, no damaged one (${s.deck})`);
      check(s.white.join() === 'good1' || s.white.includes('good1') && !s.white.some(x => /hole|text|bad/.test(x)), `${tag}: the good card of a damaged map is there (${s.white})`);
      check(s.najdorf.includes('n1'), `${tag}: a good card map is there`);
      await visit(page, check, errs, tag);
      // progress is made and saved: a setting, a card of the damaged map's opening and of the unreadable one, a deck item, a game
      await page.evaluate(async ([card]) => {
        const { S, store } = window.__ct;
        S.meta.xp = { ...(S.meta.xp || {}), total: 500 }; store.touched(); await store.saveMeta(S.meta); // (as after a tap)
        for (const k of ['white', 'caro']) { const m = (S.cards[k] ||= {}); m['new-' + k] = { ...card, last: Date.now() }; await store.putCards(k, m); }
        S.deck['dk-new'] = { id: 'dk-new', kind: 'puz', pid: 'p', due: '2027-01-01', step: 0, reps: 0, lapses: 0 }; await store.put('deck', 'dk-new', S.deck['dk-new']);
        // (what the app might write under a damaged document's name, e.g. the same game fetched again)
        await store.put('games', 'dm-santext', { id: 'dm-santext', san: [] }); await store.put('deck', 'dm-due', { id: 'dm-due', kind: 'puz' }); await store.remove('games', 'dm-json');
        await store.putPending('games', 'dm-idonly', { id: 'dm-idonly', san: [], uci: [] });
      }, [card]);
      check(await poll(() => db.data.meta.xp && db.data.meta.xp.total >= 500 && !!db.data.deck['dk-new']), `${tag}: new progress is saved`);
      await sleep(1200);
      untouched(check, db, tag);
      check(db.data.meta.setAside && db.data.meta.setAside.seenFeat === 5 && db.data.meta.setAside.converted !== undefined && db.data.meta.setAside.puz === 'x', `${tag}: the damaged settings fields are kept in the settings document (${JSON.stringify(db.data.meta.setAside).slice(0, 200)})`);
      await page.close();
    }
    // what was saved beside the damaged card documents comes back
    const page = await ctx.newPage(); await page.goto(`${url}${QS(db, '&fsfresh=1')}#today`, { waitUntil: 'commit' }); await drawn(page); await sleep(2000);
    const back = await page.evaluate(() => ({ w: Object.keys(window.__ct.S.cards.white || {}), c: Object.keys(window.__ct.S.cards.caro || {}) }));
    check(back.w.includes('new-white') && back.w.includes('good1') && back.c.includes('new-caro'), `cards saved beside a damaged map come back (${JSON.stringify(back)})`);
    // the account is told how many are aside
    await page.evaluate(() => { location.hash = 'settings-data'; }); await page.waitForTimeout(600);
    const said = await page.evaluate(() => document.querySelector('#asidenote')?.textContent || '');
    check(/\d+/.test(said), `Settings says that damaged items were left aside ("${said}")`);
    await page.close();
  } catch (e) { check(false, 'load: ' + e.message); }
  await close(); db.close();
}

// the settings document as a whole cannot be read: the games open, the document stays, the settings are kept beside it
async function settingsUnreadable({ url, browser, check }) {
  for (const [name, meta] of [['text that is no JSON', { v: 1, __json: '{"v":1,' }], ['JSON that is no document', { v: 1, __json: '"x"' }]]) {
    const games = {}; for (let i = 0; i < 4; i++) games['ok-' + i] = game('ok-' + i, i);
    const db = await dbServer(0, { meta: clone(meta), games, reviews: {}, deck: {} });
    const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    try {
      for (const tag of [`${name}, first start`, `${name}, next start`]) {
        const page = await ctx.newPage(), errs = errors(page);
        await page.goto(`${url}${QS(db, '&fsfresh=1')}#today`, { waitUntil: 'commit' });
        await page.waitForFunction(() => window.__boot === '' || document.querySelector('#retry'), null, { timeout: 60000 }).catch(() => {});
        check(!(await page.$('#retry')), `${tag}: the account opens`);
        await drawn(page); await sleep(1500);
        check(await page.evaluate(() => window.__ct.S.games.length === 4), `${tag}: the games are there`);
        await page.evaluate(async () => { const { S, store } = window.__ct; S.meta.noSite = true; S.meta.dayHours = 2; await store.saveMeta(S.meta); });
        check(await poll(() => db.data['app~2'] && db.data['app~2'].dayHours === 2), `${tag}: the settings are saved beside the damaged document`);
        check(JSON.stringify(db.data.meta) === JSON.stringify(meta), `${tag}: the damaged settings document is as it was`);
        const real = errs.list.filter(e => !/status of 404/.test(e)); // (the fake server's answer for a document not there yet)
        check(!real.length, `${tag}: no error (${real.slice(0, 4).join(' | ')})`);
        await page.close();
      }
    } catch (e) { check(false, name + ': ' + e.message); }
    await close(); db.close();
  }
}

// a backup with damaged documents of every kind, restored: into the database, and into memory (?dev)
const backup = () => {
  const db = makeDb();
  return { exported: '2026-12-30', meta: db.meta, games: [...Object.values(db.games).filter(g => g.id !== 'dm-elsewhere' && g.id), null, 'text', 5, { id: 'a/b' }, { id: '__x__' }], reviews: { ...db.reviews, n: null }, deck: { ...db.deck, n: null, s: 'x' }, cards: { grtree: { g1: card, g2: null }, slav: 'x' } };
};
async function restore({ url, browser, check }) {
  const dir = mkdtempSync(join(tmpdir(), 'damaged-'));
  const file = join(dir, 'backup.json'), junk = join(dir, 'junk.json');
  writeFileSync(file, JSON.stringify(backup()));
  writeFileSync(junk, JSON.stringify({ meta: 'x', games: { 'ok-9': game('ok-9', 1), z: 7 }, reviews: 'x', deck: 5 }));
  try {
    for (const [tag, f, want] of [['restore', file, GOOD_IDS], ['restore of a backup that is mostly wrong', junk, ['ok-9']]]) {
      // into the database: a server that has a damaged document and good ones of its own
      const server = { meta: { ...GOOD_META, dayHours: 2 }, games: { 'dm-json': clone(GAMES['dm-json']), 'mine-1': game('mine-1', 2) }, reviews: {}, deck: {} };
      const db = await dbServer(0, server);
      const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
      await installFake(ctx);
      try {
        const page = await ctx.newPage(), errs = errors(page);
        await page.goto(`${url}${QS(db, '&fsfresh=1')}#settings-data`, { waitUntil: 'commit' }); await drawn(page); await sleep(1500);
        await page.evaluate(() => { document.querySelector('#restore').open = true; });
        await page.setInputFiles('#bkin2 input[type=file]', f);
        check(await poll(() => (db.data.meta.movedIn || 0) > 0, 30000), `${tag}: it is brought over (${await page.evaluate(() => document.querySelector('#bkin2')?.textContent || '').catch(() => '')})`);
        await sleep(3000); await drawn(page); await sleep(1500);
        const s = await state(page);
        check(!s.err && want.every(id => s.games.includes(id)) && s.games.includes('mine-1'), `${tag}: the good games of the backup and the account's own are there (${s.games.join(' ')})`);
        const wrote = Object.keys(db.data.games).filter(id => /^dm-/.test(id) && id !== 'dm-json');
        check(!wrote.length && !db.data.games['a/b'] && !db.data.games.undefined, `${tag}: no damaged document of the backup is written to the account (${wrote})`);
        check(JSON.stringify(db.data.games['dm-json']) === JSON.stringify(GAMES['dm-json']), `${tag}: the damaged document the account had is as it was`);
        check(!errs.list.length, `${tag}: no error (${errs.list.slice(0, 4).join(' | ')})`);
        await visit(page, check, errs, tag);
        await page.close();
      } catch (e) { check(false, tag + ' (database): ' + e.message); }
      await close(); db.close();
      // into memory
      const m = await launch({ phone: true, baseURL: url, browser });
      try {
        const page = await m.ctx.newPage(), errs = errors(page);
        await page.goto(`${url}/?dev#settings-data`); await drawn(page); await sleep(1200);
        await page.evaluate(() => { document.querySelector('#restore').open = true; });
        await page.setInputFiles('#bkin2 input[type=file]', f);
        const ok = await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 30000 }).then(() => true, () => false);
        check(ok, `${tag}, memory: it loads (${ok ? '' : await page.evaluate(() => document.querySelector('#bkin2')?.textContent || '')})`);
        const games = await page.evaluate(() => window.__ct.S.games.map(g => g.id));
        check(want.every(id => games.includes(id)) && !games.some(id => /^dm-/.test(id)), `${tag}, memory: the good games, no damaged one (missing: ${want.filter(id => !games.includes(id))}; damaged: ${games.filter(id => /^dm-/.test(id))})`);
        await sleep(800); await visit(page, check, errs, tag + ', memory');
      } catch (e) { check(false, tag + ' (memory): ' + e.message); }
      await m.close();
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

export async function damaged({ url, browser }) {
  let failures = 0;
  const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failures++; };
  const only = (process.env.DAMAGED_ONLY || '').split(',').filter(Boolean);
  for (const [name, f] of [['load', load], ['settings', settingsUnreadable], ['restore', restore]]) {
    if (only.length && !only.includes(name)) continue;
    await f({ url, browser, check });
  }
  console.log(`damaged documents: ${failures} failures`);
  return failures;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await serve(), browser = await chromium.launch();
  const n = await damaged({ url: s.url, browser });
  await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
