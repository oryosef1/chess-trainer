// Small gaps closed together. Memory mode (?dev&sync: the seed games ship with that player), Chess.com mocked; the offline start runs the real load
// path against e2e/fakefb.mjs with the service worker on; the two devices share one fake server. Shots: e2e/shots/gaps-*.
//   node e2e/gaps.mjs      (CT_ONLY=phone-en picks variants)
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { installFake, dbServer, buildDb, FAKES } from './fakefb.mjs';
import { launch, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, barClick } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const VARIANTS = [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['computer-en', false, 'en'], ['computer-he', false, 'he']];
const OFFLINE_VARIANTS = ['phone-he', 'computer-en']; // (each takes minutes: the service worker fetches what the core pages need first)

export async function gaps({ url, browser }) {
  const failures = [], english = new Set();
  for (const [name, phone, lang] of VARIANTS) {
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const L = (en, he) => (lang === 'he' ? he : en);
    const check = (cond, msg) => { if (!cond) failures.push(`${name}: ${msg}`); return !!cond; };
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    const go = async (h, wait = 700) => { await page.evaluate(h => { location.hash = h; }, h); await sleep(wait); };
    const text = sel => page.evaluate(s => (document.querySelector(s)?.textContent || '').replace(/[⁦-⁩]/g, '').replace(/\s+/g, ' ').trim(), sel);
    const snap = async state => {
      await page.evaluate(() => { document.querySelectorAll('.toast, .xptoast, #toast').forEach(e => e.remove()); window.scrollTo(0, 0); });
      const s = await noHorizontalScroll(page); check(s.ok, `${state}: no sideways scroll (${s.scrollWidth}>${s.clientWidth})`);
      await shot(page, `gaps-${state}-${name}`);
      if (lang === 'he') for (const s of await visibleEnglish(page, opponentNames(), '#view')) english.add(`${state}: ${s}`);
    };
    try {
      await page.route('https://api.chess.com/**', r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }));
      await page.goto(`${url}/?dev&sync#today`);
      await page.waitForFunction(() => window.__boot === '' && window.__ct?.S.games.length > 100, null, { timeout: 60000 });
      await page.evaluate(() => { Object.assign(__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }); });

      await surprises({ page, check, go, text, snap, L, phone });
      await noSlow({ page, check, go, text, snap, L, phone, url });
      await translated({ page, check, go, text, snap, L });
      check(!errs.list.length, `no errors (${[...new Set(errs.list)].slice(0, 4).join(' | ')})`);
    } catch (e) {
      failures.push(`${name}: stopped: ${e.message.split('\n').slice(0, 3).join(' ')}`);
      await shot(page, `gaps-stopped-${name}`).catch(() => {});
    }
    await close();
    if (OFFLINE_VARIANTS.includes(name)) await offline({ name, phone, lang, browser, check, english });
    console.log(`  ${name} done`);
  }
  if (!process.env.CT_ONLY || process.env.CT_ONLY.includes('phone-en')) await twoDevices({ browser, check: (cond, msg) => { if (!cond) failures.push(msg); return !!cond; } });
  if (!process.env.CT_ONLY || process.env.CT_ONLY.includes('phone-en')) await update({ name: 'phone-en', phone: true, lang: 'en', browser, check: (cond, msg) => { if (!cond) failures.push(msg); return !!cond; } });
  for (const s of english) failures.push('English on a Hebrew screen: ' + s);
  for (const f of failures) console.log('FAIL ' + f);
  return failures.length;
}

/* ---- surprises: the total shown at the start stays for the whole session ---- */
async function surprises({ page, check, go, text, snap, L, phone }) {
  // four due surprises after 1.e4; the first and third were answered well enough in the game (no longer a question). Their engine lines are
  // stored, so no search decides them
  await page.evaluate(() => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', g = __ct.S.games.find(x => x.san.length > 20);
    const best = [{ uci: 'c7c5', w: 50, pv: ['c7c5'], ev: '+0.20' }, { uci: 'e7e5', w: 49, pv: ['e7e5'], ev: '+0.20' }];
    for (const k of Object.keys(__ct.S.deck)) if (__ct.S.deck[k].kind === 'sur') delete __ct.S.deck[k];
    ['e5', 'f6', 'e5', 'h5'].forEach((mine, i) => {
      __ct.S.deck['sur-g' + i] = { id: 'sur-g' + i, kind: 'sur', fen, his: '1.e4', book: '1.d4', tree: 'dragon', gameId: g.id, opp: 'Someone', lastUci: 'e2e4', mine,
        due: '2000-01-0' + (i + 1), step: -1, reps: 0, lapses: 0, best };
    });
    __ct.S.surScanned = true;
  });
  const cnt = () => text('.topbar .cnt');
  const nx = async () => { await page.waitForSelector('#nx', { timeout: 30000 }); await sleep(550); await page.click('#nx'); await sleep(700); };
  const answerIt = async () => { // the hint, then the answer
    await page.waitForFunction(() => window.__tb?.inputOn, null, { timeout: 30000 });
    await page.click('#hintb'); await sleep(200); await page.click('#hintb'); await page.waitForSelector('#nx', { timeout: 30000 }); await sleep(700);
  };
  await go('surprise', 900);
  check(await cnt() === '1 / 4', `surprises: the session starts at 1 / 4 (${await cnt()})`);
  check(await text('#msg') === L('Nothing to learn here', 'אין כאן מה ללמוד') && !(await page.$('#hintb')), `surprises: a move that was fine is said, not asked (${await text('#msg')})`);
  await snap('sur-fine');
  await nx();
  check(await cnt() === '2 / 4', `surprises: the total is steady after it (${await cnt()})`);
  // background work while he is on it: a new scan and a redraw of the lists change nothing
  await page.evaluate(() => { __ct.surpriseScan(); __ct.routeIdle(); }); await sleep(500);
  check(await cnt() === '2 / 4', `surprises: background work leaves the count (${await cnt()})`);
  await answerIt();
  // to his game and back: the same session, at the next one
  await barClick(page, '#yg', { tap: phone }); await sleep(1500);
  check(/^#game-/.test(await page.evaluate(() => location.hash)), 'surprises: "Your game" opens it');
  await page.evaluate(() => history.back()); await sleep(1500);
  check(await cnt() === '3 / 4', `surprises: back from the game, 3 / 4 (${await cnt()})`);
  await snap('sur-back');
  await nx(); // the third: fine
  check(await cnt() === '4 / 4', `surprises: 4 / 4 (${await cnt()})`);
  await answerIt(); await nx();
  const end = await text('#view h2');
  check(end === L('0 of 2 found first time', '0 מתוך 2 נמצאו בניסיון הראשון'), `surprises: the end counts the ones asked (${end})`);
  await snap('sur-end');
  // leaving for another page ends the session: the next visit counts what is due then
  await page.evaluate(() => {
    for (const k of Object.keys(__ct.S.deck)) if (__ct.S.deck[k].kind === 'sur' && !k.startsWith('sur-g')) delete __ct.S.deck[k]; // (what the scan above found)
    for (const i of [1, 3]) __ct.S.deck['sur-g' + i].due = '2000-01-01';
  });
  await go('openings', 700); await go('surprise', 900);
  check(await cnt() === '1 / 2', `surprises: a new visit is a new session (${await cnt()})`);
  await go('openings', 700);
  // nothing in the session was a question: no "0 of 0"
  await page.evaluate(() => { for (const i of [0, 1, 2, 3]) Object.assign(__ct.S.deck['sur-g' + i], { retired: i !== 0, due: i ? '2999-01-01' : '2000-01-01' }); });
  await go('surprise', 900); await nx();
  check(await text('#view h2') === L('Nothing to learn here', 'אין כאן מה ללמוד'), `surprises: nothing asked, no score (${await text('#view h2')})`);
  await go('openings', 700);
}

/* ---- screens whose sentences had no Hebrew (tools/he_missing.mjs): the warm-up's checklist and the coach page, read whole ---- */
async function translated({ page, check, go, text, snap, L }) {
  await page.evaluate(() => { // nothing left to warm up on: the screen is the checklist itself
    const S = __ct.S; S.meta.wuSeen = S.games.flatMap(g => (S.cls[g.id]?.events || []).map(e => `${g.id}-${e.ply}`));
    for (const k of Object.keys(S.deck)) if (S.deck[k].kind === 'bc') delete S.deck[k];
  });
  await go('warmup', 900);
  check((await text('#view')).includes(L('Before you let go of the piece, look once more at the end of your line.', 'לפני שאתה עוזב את הכלי, תסתכל עוד פעם על סוף הווריאנט שלך.')), 'translated: the checklist');
  await snap('he-warmup');
  await go('play', 1500);
  await snap('he-coach');
}

/* ---- slow puzzles: every puzzle was solved in the last 60 days and he has no games, so today's set comes out empty ---- */
async function noSlow({ page, check, go, text, snap, L, phone, url }) {
  await page.goto(`${url}/?dev&fresh#today`);
  await page.waitForFunction(() => window.__boot === '' && window.__ct && document.querySelector('#ccu'), null, { timeout: 60000 });
  await page.fill('#ccu', 'gapstester'); await page.click('#ccgo'); await sleep(1500); // (Today is a plan once the name is saved)
  const allSolved = () => page.evaluate(async () => {
    const d = new Date(), two = n => String(n).padStart(2, '0'), today = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, got = {};
    for (const f of ['puzzles', 'puzzles-high', 'puzzles-low']) for (const r of await (await fetch(`data/${f}.json`)).json()) got[r[0]] = today;
    Object.assign(__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99, slow: { days: {}, got } });
  });
  const said = L('No new puzzles right now.', 'אין כרגע חידות חדשות.');
  const actions = () => page.evaluate(() => [...document.querySelectorAll('#view .actions button')].map(b => ({ text: b.textContent.trim(), main: !b.matches('.alt, .ghost'), h: b.getBoundingClientRect().height, bottom: b.getBoundingClientRect().bottom <= innerHeight })));
  const screen = async state => {
    check(await text('#view .hero h2') === said, `${state}: the page says there is nothing (${await text('#view')})`);
    const a = await actions();
    check(a.filter(x => x.main).length === 1 && a.length <= 2, `${state}: one main button (${a.map(x => x.text)})`);
    check(a.every(x => x.h >= 44 && x.bottom), `${state}: the buttons are on the screen and large enough (${JSON.stringify(a)})`);
    await snap(state);
  };
  await allSolved();
  // from the Tactics page
  await go('tr-tactics', 700);
  await page.click('#view a.item[href="#slow"]');
  await page.waitForSelector('#view .hero h2', { timeout: 60000 });
  await sleep(600);
  await screen('noslow');
  await barClick(page, '#hub', { tap: phone }); await sleep(900);
  check(await page.evaluate(() => location.hash) === '#tr-tactics', `noslow: Done goes back (${await page.evaluate(() => location.hash)})`);
  const row = await text('#view a.item[href="#slow"]');
  check(row.includes(L('Done', 'סיום')), `noslow: the row does not ask for it again (${row})`);
  await go('slow', 900);
  check(await text('#view .hero h2') === said, 'noslow: the next visit says the same');
  // from Today's plan: its row is offered until the set is chosen
  await allSolved();
  await go('openings', 500); await go('today', 1200);
  const slowRow = () => page.evaluate(() => (__ct.lastPlan?.blocks || []).some(b => b.entries.some(e => e.id === 'slow')));
  check(await slowRow(), 'noslow: Today plans it before the set is chosen');
  await page.evaluate(() => __ct.startBlock('games')); await sleep(1500);
  check(await page.evaluate(() => location.hash) === '#slow', `noslow: the plan opens it (${await page.evaluate(() => location.hash)})`);
  await screen('noslow-plan');
  await barClick(page, '#plannext', { tap: phone }); await sleep(1500);
  const after = await page.evaluate(() => location.hash);
  check(after !== '#slow', `noslow: "Next in plan" moves on (${after})`);
  await go('openings', 500); await go('today', 1200);
  check(!(await slowRow()), 'noslow: Today does not ask for it again');
}

// Signed in and opened with no network: Today, Openings, Games and Learn open, what he changes is still there after closing and opening again, and
// all of it reaches the server when the network is back. The app is opened once online (the service worker then keeps what it needs), then the
// web server is closed and the database made unreachable.
// Two devices on one account. One of them stays open (or is opened again from its own old copy) while the other switches the Alapin and works:
// neither the switch nor either device's cards and XP may be lost, on the server or on the device that was behind
async function twoDevices({ browser, check }) {
  const site = await serve(), db = await dbServer(0, buildDb(20));
  const ready = page => page.waitForFunction(() => window.__boot === '' && window.__ct?.S.games.length > 0, null, { timeout: 60000 });
  async function device(lat = 0) { // (lat: how long this device's reads take)
    const { page, ctx, close } = await launch({ phone: true, baseURL: site.url, browser });
    await installFake(ctx);
    await ctx.route('https://api.chess.com/**', r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }));
    await ctx.addInitScript(() => { window.__fsOffline = localStorage.getItem('t:off') === '1'; });
    return {
      page, close,
      open: async () => { await page.goto(`${site.url}/?fsurl=${encodeURIComponent(db.url)}&fscache=1&fsfresh=1&fslat=${lat}&dev=1#today`); await ready(page); await sleep(1500); },
      reopen: async () => { await page.reload(); await ready(page); await sleep(500); },
      net: up => page.evaluate(up => { localStorage.setItem('t:off', up ? '0' : '1'); window.__fsOffline = !up; window.dispatchEvent(new Event(up ? 'online' : 'offline')); }, up),
      flip: async () => { await page.evaluate(() => { location.hash = 'openings'; }); await page.waitForSelector('#alapinsw', { state: 'attached' }); await page.evaluate(() => document.querySelector('#alapinsw').click()); await sleep(800); },
      // (work is done with a tap or a key, which the script does not make: without it the settings write is one nobody asked for, and may wait, js/store.js)
      work: async (id, xp) => { await page.evaluate(([id, xp]) => { __ct.store.touched(); __ct.addXP(xp, 'review'); const map = __ct.cardsOf(__ct.TREES.white); map[id] = { S: 3, D: 4, due: '2027-01-01', reps: 1, lapses: 0, learnedAt: Date.now(), last: Date.now() }; __ct.store.putCards('white', map); }, [id, xp]); await sleep(800); },
      state: () => page.evaluate(() => ({ on: !!__ct.S.meta.alapinOn, xp: __ct.S.meta.xp.total, cards: Object.keys(__ct.cardsOf(__ct.TREES.white)).filter(k => k.startsWith('t:')).sort().join(), lines: __ct.TREES.white.P.some(p => p.id.startsWith('w-al-')) })),
    };
  }
  const server = () => {
    const m = db.data.meta.__json ? JSON.parse(db.data.meta.__json) : db.data.meta, c = (db.data.deck || {})['cards-white'];
    return { on: !!m.alapinOn, xp: m.xp.total, cards: c ? Object.keys(JSON.parse(c.__json).cards).filter(k => k.startsWith('t:')).sort().join() : '' };
  };
  // `behind` is the device that missed what `ahead` saved
  const CASES = [
    ['closed, then opened from its old copy', false, async (ahead, behind) => { await behind.net(false); await ahead.flip(); await ahead.work('t:a', 10); await behind.reopen(); await behind.work('t:b', 5); await behind.net(true); }],
    ['open while it goes offline', false, async (ahead, behind) => { await behind.net(false); await ahead.flip(); await ahead.work('t:a', 10); await behind.work('t:b', 5); await behind.net(true); }],
    ['open and untouched for a while', false, async (ahead, behind) => { await behind.page.evaluate(() => { __ct.S.awayMs = 500; }); await ahead.flip(); await ahead.work('t:a', 10); await sleep(600); await behind.page.mouse.click(4, 4); await behind.work('t:b', 5); }],
    ['switched off while the other is offline', true, async (ahead, behind) => { await behind.net(false); await ahead.flip(); await ahead.work('t:a', 10); await behind.work('t:b', 5); await behind.net(true); }],
  ];
  try {
    for (const [what, wasOn, run] of CASES) {
      db.data.meta = { ...buildDb(1).meta, ...(wasOn ? { alapinOn: true } : {}) }; db.data.deck = {};
      const ahead = await device(), behind = await device();
      try {
        await behind.open(); await ahead.open();
        await run(ahead, behind);
        const want = { on: !wasOn, xp: 915, cards: 't:a,t:b' };
        let got;
        for (let i = 0; i < 40; i++) { got = { server: server(), device: await behind.state() }; if (JSON.stringify(got.server) === JSON.stringify(want) && got.device.xp === want.xp) break; await sleep(500); }
        check(JSON.stringify(got.server) === JSON.stringify(want), `two devices, ${what}: the server keeps both (${JSON.stringify(got.server)}, want ${JSON.stringify(want)})`);
        check(JSON.stringify(got.device) === JSON.stringify({ ...want, lines: want.on }), `two devices, ${what}: the device that was behind has both (${JSON.stringify(got.device)})`);
      } catch (e) { check(false, `two devices, ${what}: stopped: ${e.message.split('\n')[0]}`); }
      await ahead.close(); await behind.close();
    }
    await comingBack({ check, db, device });
  } finally { await site.close(); await db.close(); }
}

// Coming back to an app that stayed open: nothing saved elsewhere costs one read (the settings) and changes nothing on screen; something saved
// elsewhere is merged; and a save of its own that was still on its way when it came back is counted once
async function comingBack({ check, db, device }) {
  const doc = d => (d && d.__json ? JSON.parse(d.__json) : d);
  const server = () => { const m = doc(db.data.meta), c = doc((db.data.deck || {})['cards-white']); return { xp: m.xp.total, solved: m.puz.solved, cards: c ? Object.keys(c.cards).filter(k => k.startsWith('t:')).sort().join() : '' }; };
  const here = d => d.page.evaluate(() => ({ xp: __ct.S.meta.xp.total, solved: __ct.S.meta.puz.solved, cards: Object.keys(__ct.cardsOf(__ct.TREES.white)).filter(k => k.startsWith('t:')).sort().join() }));
  const earn = (d, xp) => d.page.evaluate(xp => { __ct.store.touched(); __ct.S.meta.puz.solved++; __ct.addXP(xp, 'review'); }, xp);
  const set = (d, k, v) => d.page.evaluate(([k, v]) => { if (k === 'awayMs') __ct.S.awayMs = v; else window[k] = v; }, [k, v]);
  const comeBack = async d => { await set(d, 'awayMs', 500); await sleep(700); await d.page.mouse.click(4, 4); };
  const settled = async (what, d, want) => {
    let got;
    for (let i = 0; i < 60; i++) { got = { server: server(), device: await here(d), syncing: await d.page.evaluate(() => !!__ct.S.syncing) }; if (!got.syncing && JSON.stringify(got.server) === JSON.stringify(want) && JSON.stringify(got.device) === JSON.stringify(want)) break; await sleep(500); }
    check(JSON.stringify(got.server) === JSON.stringify(want), `coming back, ${what}: the server has each thing once (${JSON.stringify(got.server)}, want ${JSON.stringify(want)})`);
    check(JSON.stringify(got.device) === JSON.stringify(want), `coming back, ${what}: so has the device (${JSON.stringify(got.device)})`);
    check(!got.syncing, `coming back, ${what}: the held writes are released`);
  };
  const start = () => { db.data.meta = { ...buildDb(1).meta, puz: { games: 0, solved: 3 } }; db.data.deck = {}; };
  const watch = d => d.page.evaluate(() => {
    window.__seen = [];
    new MutationObserver(() => { const t = document.querySelector('#syncstate')?.textContent; if (t) window.__seen.push(t); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    window.__node = document.querySelector('#view').firstElementChild; window.__from = window.__fsCalls.length;
  });
  const cost = d => d.page.evaluate(() => ({ reads: window.__fsCalls.slice(window.__from).filter(c => /^(get|docs|tget) /.test(c)), said: [...new Set(window.__seen)], same: window.__node.isConnected && window.__node === document.querySelector('#view').firstElementChild }));
  const reversed = x => (Array.isArray(x) ? x.map(reversed) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, reversed(v)])) : x);
  const run = async (what, lats, body) => {
    start();
    const devices = [];
    try {
      for (const lat of lats) { const d = await device(lat); devices.push(d); }
      await body(...devices);
    } catch (e) { check(false, `coming back, ${what}: stopped: ${e.message.split('\n')[0]}`); }
    for (const d of devices) await d.close();
  };

  // (the settings alone do not prove the cards: js/store.js holdsCards reads one small document per opening, by its name)
  const littleRead = r => /^t?get users\/u1\/data\/app$/.test(r[0]) && r.length > 1 && r.slice(1).every(x => /^get users\/u1\/data\/app\/deck\/cards-\w+$/.test(x)) && new Set(r).size === r.length;
  await run('nothing saved elsewhere', [0], async d => {
    await d.open(); await sleep(1500);
    db.data.meta = reversed(db.data.meta); // (a database may hand a map's keys back in another order)
    await watch(d); await comeBack(d); await sleep(2500);
    const c = await cost(d);
    check(littleRead(c.reads), `coming back, nothing saved elsewhere: the settings are read once, then each opening's card map once, and no collection (${c.reads})`);
    check(!c.said.length, `coming back, nothing saved elsewhere: no note (${c.said})`);
    check(c.same, 'coming back, nothing saved elsewhere: the screen is not drawn again');
    await earn(d, 5);
    await settled('nothing saved elsewhere', d, { xp: 905, solved: 4, cards: '' });
  });
  await run('a short network drop', [0], async d => {
    await d.open(); await sleep(1500);
    await watch(d); await d.net(false); await earn(d, 10); await sleep(600); await d.net(true);
    await settled('a short network drop', d, { xp: 910, solved: 4, cards: '' });
    const c = await cost(d), last = c.reads.pop(); // (last: the transaction of the save that had waited, which reads the settings before it writes)
    check(/^tget users\/u1\/data\/app$/.test(last) && littleRead(c.reads) && !c.said.includes('Syncing…') && c.same, `coming back, a short network drop: the settings and the card maps read once, no "Syncing…", no redraw (${JSON.stringify(c)}, last ${last})`);
  });
  await run('a save still on its way', [1500], async d => {
    await d.open();
    await set(d, '__fsAckLat', 5000); await earn(d, 10); await comeBack(d); await earn(d, 5);
    await settled('a save still on its way', d, { xp: 915, solved: 5, cards: '' });
  });
  await run('a save slower than the wait for it', [0], async d => {
    await d.open(); await sleep(1500); await watch(d);
    await set(d, '__fsAckLat', 14000); await earn(d, 10); await comeBack(d); await earn(d, 5); // (longer than store.SETTLE_MS: a failed try, then another)
    await settled('a save slower than the wait for it', d, { xp: 915, solved: 5, cards: '' });
    const c = await cost(d);
    check(c.said.includes('Not synced yet: using the copy on this device'), `coming back, a slow save: said while it waited (${c.said})`);
  });
  await run('a save still on its way and the other device saved', [1500, 0], async (d, other) => {
    await d.open();
    await set(d, '__fsAckLat', 9000); await earn(d, 10); await sleep(500);
    await other.open(); await other.work('t:a', 10);
    await comeBack(d); await d.work('t:b', 5);
    await settled('a save still on its way and the other device saved', d, { xp: 925, solved: 4, cards: 't:a,t:b' });
  });
  await run('only cards saved elsewhere', [0, 0], async (d, other) => {
    await other.open(); await d.open(); // (in this order: what the other's start saved is already known to this one)
    await other.work('t:a', 0); // (no XP: a wrong answer, a card grade)
    await comeBack(d); await sleep(1500); await d.work('t:b', 0);
    await settled('only cards saved elsewhere', d, { xp: 900, solved: 3, cards: 't:a,t:b' });
  });
}

// the fake Firebase code, put where the worker keeps the SDK (its own cache, kept across versions)
const swName = name => new RegExp(`const ${name} = '([^']+)'`).exec(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'))[1];
const fakeSdk = page => page.evaluate(async ([name, fakes]) => { const c = await caches.open(name); for (const [f, body] of Object.entries(fakes)) await c.put('https://www.gstatic.com/firebasejs/10.12.2/' + f, new Response(body, { headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' } })); }, [swName('SDK'), FAKES()]);

// A new release reaches a phone that has the app: the new worker installs beside the old one, which goes on serving its own version whole;
// the next start takes the new one over and drops the old cache, and what was worked out from his games (js/dcache.js) and the Firebase code
// are still there. The release is the same files with another V (served that way, not edited). A version's work is saved only by a page loaded
// 15 minutes after the device first ran it, and never while the server has a newer release: the 15 minutes are passed by moving the kept time
// of the first run back.
async function update({ name, phone, lang, browser, check }) {
  const old = swName('V'), next = 'ct-v999999';
  const released = new Set(); // the files served as the next release's
  const site = await serve({ rewrite: (p, body) => (released.has(p) ? (/\.html$|^\/$/.test(p) ? String(body).replaceAll(old, next) : String(body).replace(`V = '${old}'`, `V = '${next}'`)) : body) });
  const { page, close } = await launch({ phone, lang, baseURL: site.url, browser, sw: 'allow' });
  const errs = errors(page);
  try {
    const ready = () => page.waitForFunction(() => window.__boot === '' && !document.querySelector('#view .skel') && window.__ct?.S.games.length > 0, null, { timeout: 60000 });
    const names = () => page.evaluate(() => caches.keys());
    const until = async f => { for (let i = 0; i < 120; i++) { if (await f().catch(() => false)) return true; await sleep(500); } return false; };
    const save = () => page.evaluate(async () => (await import('/js/dcache.js')).dcSave(window.__ct.S.games));
    const quarterHourLater = async () => {
      await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('ct-dc-run')); r.at -= 16 * 60 * 1000; localStorage.setItem('ct-dc-run', JSON.stringify(r)); });
      await page.reload(); await ready();
    };
    await page.goto(`${site.url}/?dev#today`); await ready();
    check(await until(() => page.evaluate(() => !!navigator.serviceWorker.controller)), 'update: the service worker is in control');
    await page.reload(); await ready(); // (a second start, through the worker)
    // a file in the SDK's cache that Google does not have: only that cache can answer for it (the real SDK files are left alone: ?dev runs without them)
    const marker = 'https://www.gstatic.com/firebasejs/10.12.2/e2e-marker.js';
    await page.evaluate(async ([sdk, u]) => (await caches.open(sdk)).put(u, new Response('kept', { headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' } })), [swName('SDK'), marker]);
    check(!(await save()), 'update: the first run of a version saves nothing');
    await quarterHourLater();
    check(await save(), 'update: the positions of his games are kept a quarter of an hour later');

    released.add('/js/version.js'); // a release on its way: the server has new files, this phone's worker has not seen it
    await page.reload(); await ready();
    const running = () => page.evaluate(async () => (await import('/js/version.js')).V);
    check(await running() === old, `update: the installed app goes on running its own version (${await running()})`);
    await quarterHourLater();
    check(!(await save()), 'update: nothing is saved while the server has a newer release');

    for (const f of ['/sw.js', '/', '/index.html', '/game.html']) released.add(f);
    await page.reload(); await ready(); // (the browser asks for sw.js again at a navigation)
    check(await until(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)), `update: the new version installs and waits (${await names()})`);
    check(await running() === old && (await names()).includes(old), 'update: and the page under it is not changed');
    await page.evaluate(() => localStorage.removeItem('ct-dc-run')); // (as if this were the new version's first start)
    await page.reload(); await ready(); // (a start: the waiting version takes over)
    check(await until(async () => { const k = await names(); return k.includes(next) && !k.includes(old); }), `update: the new version's cache takes over (${await names()})`);
    const got = await page.evaluate(async u => {
      const d = await (await import('/js/dcache.js')).dcLoad();
      return { v: (await import('/js/version.js')).V, games: d ? d.fens.size : -1, sdk: await fetch(u).then(r => r.text()).catch(e => e.message) };
    }, marker);
    check(got.v === next, `update: the page runs the new version (${got.v})`);
    check(got.games > 0, `update: what was worked out is still taken (${got.games} games)`);
    check(got.sdk === 'kept', `update: the Firebase code is still served from its cache (${got.sdk.slice(0, 40)})`);
    check(!(await save()), 'update: the new version still saves nothing at its first start');
    await quarterHourLater();
    check(await save(), 'update: a quarter of an hour later the new version saves');
    check(!errs.list.length, `update: no errors (${[...new Set(errs.list)].slice(0, 4).join(' | ')})`);
  } catch (e) {
    const at = await page.evaluate(() => ({ boot: window.__boot, err: window.__bootErr, games: window.__ct?.S.games.length, skel: !!document.querySelector('#view .skel'), text: document.body.innerText.slice(0, 300) })).catch(x => x.message);
    check(false, `update: stopped: ${e.message.split('\n').slice(0, 3).join(' ')} (${JSON.stringify(at)}; ${errs.list.slice(0, 4).join(' | ')})`);
  }
  await close(); await site.close();
}

async function offline({ name, phone, lang, browser, check, english }) {
  const site = await serve(), db = await dbServer(0, buildDb(60));
  const { page, ctx, close } = await launch({ phone, lang, baseURL: site.url, browser, sw: 'allow' });
  const errs = errors(page), failed = new Set();
  let off = false, siteOpen = true;
  try {
    // (the routes are taken off before the network is cut: with request interception on, the browser goes round the service worker)
    const mockChess = () => ctx.route('https://api.chess.com/**', r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }));
    await installFake(ctx); await mockChess();
    await ctx.addInitScript(() => { window.__fsOffline = localStorage.getItem('t:off') === '1'; });
    page.on('requestfailed', r => { if (off && r.url().startsWith(site.url)) failed.add(`${r.url().slice(site.url.length)} (${r.failure()?.errorText})`); });
    const ready = () => page.waitForFunction(() => window.__boot === '' && !document.querySelector('#view .skel') && window.__ct?.S.games.length > 0, null, { timeout: 60000 });
    await page.goto(`${site.url}/?fsurl=${encodeURIComponent(db.url)}&fscache=1&dev=1#today`);
    await ready();
    // the Firebase code: the worker keeps what it serves, and here that is the fake (never Google's own files)
    await fakeSdk(page);
    const WANT = ['data/puzzles.json', 'data/lessons2.json', 'data/rookend.json', 'engine/stockfish-19-lite-single.wasm'];
    const missing = () => page.evaluate(async list => { const out = []; if (!navigator.serviceWorker.controller) out.push('the service worker'); for (const f of list) if (!await caches.match(f, { ignoreSearch: true })) out.push(f); return out; }, WANT);
    let left = WANT; // (one visit: the worker installs, then the page fetches what the core pages need, one file at a time)
    for (let i = 0; i < 120 && left.length; i++) { await sleep(2000); left = await missing(); }
    check(!left.length, `offline: one visit keeps what the pages need (${left.join(' ')})`);
    await sleep(3000);
    const seed = await page.evaluate(() => __ct.S.seedCount || 0);

    off = true; siteOpen = false;
    await page.evaluate(() => { localStorage.setItem('t:off', '1'); window.__fsOffline = true; });
    await ctx.unrouteAll({ behavior: 'ignoreErrors' }); await ctx.setOffline(true); await site.close();
    const tabs = async when => {
      for (const [h, state] of [['today', 'off-today'], ['openings', 'off-openings'], ['games', 'off-games'], ['train', 'off-learn']]) {
        await page.evaluate(h => { location.hash = h; }, h); await sleep(1500);
        const v = await page.evaluate(() => ({ n: (document.querySelector('#view')?.innerText || '').trim().length, skel: !!document.querySelector('#view .skel'), err: document.querySelector('#errbar')?.textContent || '', stuck: !!document.querySelector('#retry, #nosave') }));
        check(v.n > 60 && !v.skel && !v.err && !v.stuck, `offline ${when}: ${h} opens (${JSON.stringify(v)})`);
        if (when === 'first') { const s = await noHorizontalScroll(page); check(s.ok, `${state}: no sideways scroll`); await shot(page, `gaps-${state}-${name}`); if (lang === 'he') for (const s of await visibleEnglish(page, opponentNames(), '#view')) english.add(`${state}: ${s}`); }
      }
    };
    await page.reload(); await ready();
    check(await page.evaluate(() => __ct.S.seedCount || 0) === seed, `offline: the seed games are there (${await page.evaluate(() => __ct.S.seedCount || 0)} of ${seed})`);
    await tabs('first');

    // changes made offline: XP (settings), a review item, a game review and a game, each written twice as a drill and a review do
    const before = await page.evaluate(() => (__ct.S.meta.xp || {}).total || 0);
    const gid = Object.keys(db.data.games)[0];
    await page.evaluate(async id => {
      const s = __ct.store;
      __ct.addXP(15, 'review');
      for (const step of [1, 2]) { __ct.S.deck.off1 = { id: 'off1', kind: 'puz', step, last: Date.now(), due: Date.now() + 864e5 }; await s.put('deck', 'off1', __ct.S.deck.off1); }
      for (const seen of [[1], [1, 2]]) await s.put('reviews', 'offrv', { id: 'offrv', seen, done: seen.length > 1 });
      for (const mark of [1, 2]) await s.put('games', id, { ...__ct.S.byId[id], mark });
    }, gid);
    await sleep(900);
    await page.reload(); await ready(); // closed and opened again, still with no network
    const kept = await page.evaluate(id => ({ xp: (__ct.S.meta.xp || {}).total, deck: __ct.S.deck.off1?.step, review: __ct.S.reviews.offrv?.seen.length, game: __ct.S.byId[id]?.mark }), gid);
    check(kept.xp === before + 15 && kept.deck === 2 && kept.review === 2 && kept.game === 2, `offline: after opening again every change is there (XP ${before}+15; ${JSON.stringify(kept)})`);
    await tabs('again');

    off = false;
    await page.evaluate(() => { localStorage.setItem('t:off', '0'); window.__fsOffline = false; });
    await mockChess(); await ctx.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    const doc = d => (d && d.__json ? JSON.parse(d.__json) : d);
    const onServer = () => ({ xp: db.data.meta.xp?.total, deck: doc(db.data.deck.off1)?.step, review: doc(db.data.reviews.offrv)?.seen.length, game: doc(db.data.games[gid])?.mark });
    const want = JSON.stringify({ xp: before + 15, deck: 2, review: 2, game: 2 });
    for (let i = 0; i < 80 && JSON.stringify(onServer()) !== want; i++) await sleep(500);
    check(JSON.stringify(onServer()) === want, `offline: on return everything reaches the server (${JSON.stringify(onServer())}, want ${want})`);
    await page.waitForFunction(() => !__ct.S.syncing, null, { timeout: 30000 }).catch(() => {});
    check(await page.evaluate(() => !__ct.S.syncing && !document.querySelector('#syncstate')?.textContent), 'offline: the "not synced" line goes away');
    const bad = errs.list.filter(e => !/ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_REFUSED|Failed to fetch|Failed to load resource/.test(e));
    check(!bad.length, `offline: no errors (${[...new Set(bad)].slice(0, 4).join(' | ')})`);
    console.log(`  ${name}: offline requests that failed: ${[...failed].join(' ') || 'none'}`);
  } catch (e) {
    check(false, `offline: stopped: ${e.message.split('\n').slice(0, 3).join(' ')} (failed offline: ${[...failed].join(' ')})`);
    await shot(page, `gaps-off-stopped-${name}`).catch(() => {});
  }
  await close(); db.close(); if (siteOpen) await site.close();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await serve(); const browser = await chromium.launch();
  const n = await gaps({ url: s.url, browser });
  await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
