// The seed files name no opponent (the repo is public): the app reads the names from Chess.com at run time for the signed-in profile and keeps
// them on the device (js/oppnames.js). Chess.com is faked here: it answers with invented names, late, or not at all. No request leaves the machine.
import { readFileSync } from 'node:fs';
import { launch, errors, noHorizontalScroll, shot, visibleEnglish } from './helpers.mjs';

const USER = 'bi-p';
const SEED = JSON.parse(readFileSync(new URL('../data/games-seed-bi-p.json', import.meta.url), 'utf8'));
const NAME = new Map(SEED.map((g, i) => [g.id, `Rival_${i}`]));
const pad = n => String(n).padStart(2, '0');
const monthOf = t => { const d = new Date(t * 1000); return `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}`; };
const newest = SEED.map(g => monthOf(g.end)).sort().pop();

const DRAWN = /^(agreed|repetition|stalemate|insufficient|50move|timevsinsufficient)$/;
function pgnOf(g) {
  const d = new Date(g.end * 1000), date = `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`, res = DRAWN.test(g.result) ? '1/2-1/2' : (g.result === 'win') === (g.color === 'w') ? '1-0' : '0-1';
  const opp = NAME.get(g.id), w = g.color === 'w', moves = g.san.map((s, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + s).join(' ');
  return `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${date}"]\n[White "${w ? USER : opp}"]\n[Black "${w ? opp : USER}"]\n[Result "${res}"]\n[WhiteElo "${w ? g.myElo : g.oppElo}"]\n[BlackElo "${w ? g.oppElo : g.myElo}"]\n[TimeControl "${g.tc}"]\n[EndDate "${date}"]\n[EndTime "${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}"]\n[Termination "${g.term.replace(/^Opponent(?= won\b)/, opp)}"]\n[Link "${g.url}"]\n\n${moves} ${res}\n`;
}

// Chess.com: mode.up false = no month answers; mode.held = month requests wait for release()
async function fakeChess(ctx) {
  const api = { up: true, asked: [], others: [], release: () => {}, held: null };
  api.hold = () => { api.held = new Promise(r => { api.release = () => { api.held = null; r(); }; }); };
  await ctx.route('https://api.chess.com/**', async route => {
    const u = route.request().url(), m = /\/games\/(\d{4}\/\d\d)\/pgn$/.exec(u), head = { 'access-control-allow-origin': '*' };
    const month = /\/games\/\d{4}\/\d\d$/.test(u); // ("Is this you?" counts his own months, js/whois.js)
    if (!m) { api.others.push(u.replace(/^.*\/pub\//, '')); return route.fulfill({ status: month || /\/pub\/player\/[^/]+(\/stats)?$/.test(u) ? 200 : 404, contentType: 'application/json', headers: head, body: month ? '{"games":[]}' : '{}' }); }
    api.asked.push(m[1]);
    if (api.held) await api.held;
    if (!api.up) return route.abort('internetdisconnected').catch(() => {});
    return route.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: head, body: SEED.filter(g => monthOf(g.end) === m[1]).map(pgnOf).join('\n') }).catch(() => {});
  });
  return api;
}

const booted = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 90000 });
const go = async (page, h, wait = 900) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(wait); };
// the welcome: type the username, then wait for the seed games
async function signUp(page) {
  await page.waitForSelector('#ccu', { timeout: 30000 });
  await page.fill('#ccu', USER); await page.click('#ccgo');
  await page.click('#isyes'); // "Is this you?" (js/whois.js)
  await page.waitForFunction(n => window.__ct.S.games.length >= n, SEED.length, { timeout: 90000 });
  await page.waitForTimeout(800);
}
// a new start of the app (memory mode forgets the username: it is typed again, on Today's welcome)
const restart = async page => { await go(page, 'today', 400); await page.reload(); await booted(page); await signUp(page); };
const rowNames = page => page.$$eval('a.p5game .p5tx > b', bs => bs.map(b => (b.querySelector('bdi') || b).textContent.replace(/[⁠⁦⁩]/g, '').trim()));
const named = page => page.evaluate(() => window.__ct.S.games.filter(g => g.opp).length);
const keptKeys = page => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ctOpp:')));

export async function oppnames({ url, browser }) {
  const failures = [], rows = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 100) }); if (!ok) failures.push(`${dev} ${name}: ${info}`); };

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    const word = lang === 'he' ? 'יריב' : 'Opponent';
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    const api = await fakeChess(ctx), errs = errors(page);
    // every screen that names an opponent: the words on it, a screenshot, and (Hebrew) nothing left in English
    const screens = async (when, rid, isNamed) => {
      for (const [hash, label] of [['today', 'today'], ['games', 'games'], [`game-${rid}`, 'game'], ['me', 'me']]) {
        await go(page, hash, 1500);
        const text = await page.evaluate(() => document.body.innerText.replace(/[⁠⁦⁩]/g, ''));
        check(dev, `${when}: ${label} has no empty name ("vs  (")`, !/vs\s*\(|vs\s{2,}|against\s*\(/.test(text), (text.match(/.{0,30}(vs\s*\(|vs\s{2,}).{0,30}/) || [''])[0]);
        if (!isNamed) check(dev, `${when}: ${label} shows no name`, !/Rival_/.test(text));
        if (lang === 'he') { const eng = await visibleEnglish(page, ['rival_', 'bi-p', 'chess.com']); check(dev, `${when}: no English on ${label}`, !eng.length, eng.slice(0, 3).join(' | ')); }
        if (phone) { const s = await noHorizontalScroll(page); check(dev, `${when}: no horizontal scroll on ${label}`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
        await shot(page, `oppnames-${when}-${label}-${dev}`);
      }
    };
    try {
      api.hold();
      await page.goto(`${url}/?dev&fresh&sync#today`); await booted(page);
      await signUp(page);
      const rid = await page.evaluate(() => [...window.__ct.S.games].sort((a, b) => b.end - a.end)[0].rid);
      check(dev, 'the screen is up with the seed games while Chess.com has not answered, none named', await named(page) === 0 && !(await keptKeys(page)).length, `${await named(page)} named`);
      await go(page, 'games', 1500);
      let list = await rowNames(page);
      check(dev, `before: every row of Games says "${word}"`, list.length > 5 && list.every(n => n === word), list.slice(0, 4).join(', '));
      await screens('before', rid, false);
      // the header with his name is the whole game's: the key-moment questions a game opens on are headed "Game review"
      const top = await (async () => { await go(page, `game-${rid}-full`, 1200); return page.evaluate(() => document.querySelector('.topbar')?.textContent || ''); })();
      check(dev, `before: the game's header says "${word}"`, top.includes(word), top.slice(0, 80));
      await go(page, 'games', 1200);

      api.release();
      await page.waitForFunction(n => window.__ct.S.games.filter(g => g.opp).length >= n, SEED.length, { timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(1500);
      check(dev, 'after: every seed game is named', await named(page) === SEED.length, `${await named(page)} of ${SEED.length}`);
      list = await rowNames(page);
      check(dev, 'after: the open Games list redrew itself with the names', list.length > 5 && list.every(n => /^Rival_\d+$/.test(n)), list.slice(0, 4).join(', '));
      check(dev, 'after: kept on this device for this account and profile', (await keptKeys(page)).join() === 'ctOpp:dev:', (await keptKeys(page)).join());
      await screens('after', rid, true);
      check(dev, 'Chess.com was asked about him only, never about an opponent or the placeholder', api.others.every(u => u === `player/${USER}` || u === `player/${USER}/stats` || new RegExp(`^player/${USER}/games/\\d{4}/\\d\\d$`).test(u)), api.others.join(' '));
      const firstAsked = [...api.asked];

      // a reload: the names are on the device, so only the new-games check asks
      api.asked.length = 0; api.hold();
      await restart(page);
      check(dev, 'reload: named before Chess.com answers anything', await named(page) === SEED.length, `${await named(page)} of ${SEED.length}`);
      api.release(); await page.waitForTimeout(3000);
      const older = api.asked.filter(m => m < newest);
      check(dev, 'reload: no month is asked again for the names', older.length === 0 && firstAsked.some(m => m < newest), `before: ${firstAsked.join(' ')}; after: ${api.asked.join(' ')}`);

      await go(page, 'settings-data', 1200);
      await page.click('#sout'); await page.click('#sout');
      await page.waitForTimeout(1500); await booted(page);
      check(dev, 'signing out removes them from the device', !(await keptKeys(page)).length, (await keptKeys(page)).join());
      check(dev, 'no errors', errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    } catch (e) { check(dev, 'ran', false, e.message.split('\n')[0]); }
    api.release();
    await close();
  }

  // Chess.com does not answer: "Opponent", nothing said about it, and the next start tries again
  for (const lang of ['en', 'he']) {
    const dev = `phone-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    const word = lang === 'he' ? 'יריב' : 'Opponent';
    const { page, ctx, close } = await launch({ phone: true, lang, baseURL: url, browser });
    const api = await fakeChess(ctx), crashed = [];
    page.on('pageerror', e => crashed.push(e.message)); // (the browser's own "failed to load" line in the console is expected)
    try {
      api.up = false;
      await page.goto(`${url}/?dev&fresh&sync#today`); await booted(page);
      await signUp(page); await page.waitForTimeout(3000);
      check(dev, 'failed request: the months were asked for', api.asked.length > 0, api.asked.join(' '));
      await go(page, 'games', 1500);
      const list = await rowNames(page);
      check(dev, `failed request: the rows say "${word}"`, list.length > 5 && list.every(n => n === word), list.slice(0, 4).join(', '));
      const bad = await page.$$eval('.msg.bad, [role="alert"]', es => es.map(e => e.textContent.trim()).filter(Boolean));
      check(dev, 'failed request: no error on the screen', !bad.length && !crashed.length, [...bad, ...crashed].join(' | '));
      await shot(page, `oppnames-failed-games-${dev}`);
      api.up = true;
      await restart(page);
      await page.waitForFunction(n => window.__ct.S.games.filter(g => g.opp).length >= n, SEED.length, { timeout: 60000 }).catch(() => {});
      check(dev, 'the next start asks again and names them', await named(page) === SEED.length, `${await named(page)} of ${SEED.length}`);
    } catch (e) { check(dev, 'ran', false, e.message.split('\n')[0]); }
    await close();
  }
  console.table(rows.filter(r => r.ok !== 'yes' || /after|reload|sign|failed/.test(r.check)).slice(0, 80));
  for (const f of failures) console.log('FAIL ' + f);
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs'), { chromium } = await import('playwright');
  const s = await serve(); const browser = await chromium.launch();
  const n = await oppnames({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
