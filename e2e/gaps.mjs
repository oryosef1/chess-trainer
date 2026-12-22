// Small gaps closed together. Memory mode (?dev&sync: the seed games ship with that player), Chess.com mocked. Shots: e2e/shots/gaps-*.
//   node e2e/gaps.mjs      (CT_ONLY=phone-en picks variants)
import { chromium } from 'playwright';
import { launch, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, barClick } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const VARIANTS = [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['computer-en', false, 'en'], ['computer-he', false, 'he']];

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
      check(!errs.list.length, `no errors (${[...new Set(errs.list)].slice(0, 4).join(' | ')})`);
    } catch (e) {
      failures.push(`${name}: stopped: ${e.message.split('\n').slice(0, 3).join(' ')}`);
      await shot(page, `gaps-stopped-${name}`).catch(() => {});
    }
    await close();
    console.log(`  ${name} done`);
  }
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

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await gaps({ url: s.url, browser });
  await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
