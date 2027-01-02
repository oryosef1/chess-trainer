// The first run (docs/specs/2027-01-01-first-run.md): what a newcomer meets, on a phone and a computer, in English and Hebrew.
// Both sites are mocked with made-up players and games: no request leaves the machine.
//   CT_E2E=firstrun npm run e2e        (CT_FR='600,wrong' runs those parts only; CT_SHOTS=<folder> keeps the screenshots there)
//   CT_BACKUP=<file> adds the check that a profile with a backup sees the app as before (CT_BASE=<a checkout of main> to compare with)
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Chess } from '../lib/chess.js';
import { launch, errors, noHorizontalScroll, visibleEnglish, SHOTS, openApp, loadBackup } from './helpers.mjs';
import { serve } from './serve.mjs';

const OUT = process.env.CT_SHOTS || join(SHOTS, 'firstrun');
const HEADERS = { 'access-control-allow-origin': '*' };
// a game he lost by leaving his queen to a bishop on move 13
const GAME = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Bg5 h6 Bh4 g5 Bg3 Bg4 Nbd2 a6 h3 Bh5 Re1 Nh7 Nxg5 Bxd1 Rexd1 hxg5'.split(' ');
const OTHER = 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5 Bxe7 Qxe7 O-O Nxc3 Rxc3 e5'.split(' ');
const pad = n => String(n).padStart(2, '0');
const ago = min => new Date(Date.now() - min * 60000);

// one made-up player of one site: { name, shown, real, rating, games: [{ san, mins }] }
export const PLAYERS = {
  maple: { site: 'chesscom', name: 'maple-demo', shown: 'Maple-Demo', real: 'Demo Maple', rating: 600 },
  cedar: { site: 'lichess', name: 'cedar_demo', shown: 'Cedar_Demo', real: 'Demo Cedar', rating: 1200 },
  birch: { site: 'chesscom', name: 'birch-demo', shown: 'Birch-Demo', real: '', rating: 1800 },
  other: { site: 'chesscom', name: 'mapel-demo', shown: 'Mapel-Demo', real: 'Someone Else', rating: 2100 },
};
const gamesOf = p => [{ id: `${p.name}-1`, san: GAME, at: ago(90), result: '0-1' }, { id: `${p.name}-2`, san: OTHER, at: ago(60 * 30), result: '1/2-1/2' }];
const uciOf = san => { const c = new Chess(); return san.map(s => { const m = c.move(s); return m.from + m.to + (m.promotion || ''); }); };
function pgnOf(p, g, i) {
  const d = `${g.at.getUTCFullYear()}.${pad(g.at.getUTCMonth() + 1)}.${pad(g.at.getUTCDate())}`, t = `${pad(g.at.getUTCHours())}:${pad(g.at.getUTCMinutes())}:00`, opp = `demo_opp_${i}`;
  const moves = g.san.map((s, k) => (k % 2 ? '' : `${k / 2 + 1}. `) + s).join(' ');
  const term = g.result === '0-1' ? `${opp} won by resignation` : 'Game drawn by agreement';
  return `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${d}"]\n[White "${p.shown}"]\n[Black "${opp}"]\n[Result "${g.result}"]\n[WhiteElo "${p.rating}"]\n[BlackElo "${p.rating + 20}"]\n[TimeControl "600"]\n[EndDate "${d}"]\n[EndTime "${t}"]\n[Termination "${term}"]\n[Link "https://www.chess.com/game/live/${7000000 + p.rating * 10 + i}"]\n\n${moves} ${g.result}`;
}
const liGame = (p, g, i) => ({
  id: `${p.name.slice(0, 4)}000${i}`, rated: true, variant: 'standard', speed: 'rapid', perf: 'rapid', createdAt: +g.at - 600000, lastMoveAt: +g.at, status: g.result === '0-1' ? 'resign' : 'draw',
  ...(g.result === '0-1' ? { winner: 'black' } : {}), clock: { initial: 600, increment: 0 }, moves: g.san.join(' '),
  players: { white: { user: { name: p.shown, id: p.name }, rating: p.rating }, black: { user: { name: `demo_opp_${i}`, id: `demo_opp_${i}` }, rating: p.rating + 20 } },
});

// both sites, for the players above; anything else is "no such player". `api` collects the addresses asked
export async function mockSites(ctx, api = [], { empty = [], slow = 0 } = {}) {
  const held = () => new Promise(ok => setTimeout(ok, slow)); // (the games take this long to come: the wait can be seen)
  await ctx.route('https://api.chess.com/**', async r => {
    const url = new URL(r.request().url()); api.push(url.href);
    const [, , , name, what, y, m, kind] = url.pathname.split('/'); // /pub/player/<name>[/stats | /games/<y>/<m>[/pgn]]
    const p = Object.values(PLAYERS).find(x => x.site === 'chesscom' && x.name === decodeURIComponent(name || '').toLowerCase());
    const json = body => r.fulfill({ status: 200, headers: HEADERS, contentType: 'application/json', body: JSON.stringify(body) });
    if (!p) return r.fulfill({ status: 404, headers: HEADERS, body: '' });
    if (!what) return json({ username: p.name, url: `https://www.chess.com/member/${p.shown}`, ...(p.real ? { name: p.real } : {}) });
    if (what === 'stats') return json({ chess_rapid: { last: { rating: p.rating } } });
    const here = (empty.includes(p.name) ? [] : gamesOf(p)).filter(g => g.at.getUTCFullYear() === +y && g.at.getUTCMonth() + 1 === +m);
    if (kind === 'pgn') await held();
    if (kind === 'pgn') return r.fulfill({ status: 200, headers: HEADERS, contentType: 'application/x-chess-pgn', body: here.map((g, i) => pgnOf(p, g, gamesOf(p).findIndex(x => x.id === g.id) + 1)).join('\n\n') });
    return json({ games: here.map(() => ({ time_class: 'rapid' })) });
  });
  await ctx.route('https://lichess.org/**', async r => {
    const url = new URL(r.request().url()); api.push(url.href);
    const name = decodeURIComponent(url.pathname.split('/').pop()).toLowerCase(), p = Object.values(PLAYERS).find(x => x.site === 'lichess' && x.name === name);
    if (!p) return r.fulfill({ status: 404, headers: HEADERS, body: '' });
    if (url.pathname.startsWith('/api/games/user/')) {
      const since = +(url.searchParams.get('since') || 0);
      if (url.searchParams.get('moves') !== 'false') await held();
      return r.fulfill({ status: 200, headers: HEADERS, contentType: 'application/x-ndjson', body: gamesOf(p).map((g, i) => liGame(p, g, i + 1)).filter(g => g.createdAt >= since).map(g => JSON.stringify(g)).join('\n') + '\n' });
    }
    return r.fulfill({ status: 200, headers: HEADERS, contentType: 'application/json', body: JSON.stringify({ id: p.name, username: p.shown, profile: { realName: p.real }, perfs: { rapid: { rating: p.rating, games: 200 } } }) });
  });
  await ctx.route('https://tablebase.lichess.ovh/**', r => r.fulfill({ status: 200, headers: HEADERS, contentType: 'application/json', body: '{}' }));
  await ctx.route('https://explorer.lichess.ovh/**', r => r.fulfill({ status: 200, headers: HEADERS, contentType: 'application/json', body: '{}' }));
}

export async function firstrun({ url, browser }) {
  let fails = 0;
  mkdirSync(OUT, { recursive: true });
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; return ok; };
  const VARIANTS = [{ phone: true, lang: 'en' }, { phone: true, lang: 'he' }, { phone: false, lang: 'en' }, { phone: false, lang: 'he' }];
  const run = async (what, f) => {
    if (process.env.CT_FR && !process.env.CT_FR.split(',').includes(what)) return;
    for (const v of VARIANTS) {
      const tag = `${what}-${v.phone ? 'phone' : 'computer'}-${v.lang}`;
      if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').some(x => tag.endsWith(x))) continue;
      const d = await device(v, tag);
      try { await f(d, v); } catch (e) { check(`${tag}: ran`, false, e.message.split('\n')[0]); await d.shot('failed'); }
      const other = d.errs.list.filter(x => !/Failed to load resource/.test(x));
      check(`${tag}: no errors`, other.length === 0, other.slice(0, 3).join(' | '));
      await d.close();
    }
  };
  // a new account on an empty device, the sites mocked, real sync (?dev&fresh&sync)
  async function device(v, tag, opts = {}) {
    const { page, ctx, close } = await launch({ phone: v.phone, lang: v.lang, baseURL: url, browser });
    await ctx.addInitScript(() => { try { for (const k of ['lite', 'full']) localStorage.setItem('enps2:' + k, '1000'); } catch (e) { /* none */ } });
    const errs = errors(page), api = [], he = v.lang === 'he';
    await mockSites(ctx, api, { slow: 6000, ...opts });
    await page.goto(`${url}/?dev&fresh&sync#today`);
    await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
    await page.waitForTimeout(900);
    const d = { page, ctx, errs, api, he, tag, close };
    let n = 0;
    d.shot = async name => { await page.waitForTimeout(250); await page.screenshot({ path: join(OUT, `${tag}-${pad(++n)}-${name}.png`), fullPage: true }); };
    d.go = async (h, ms = 900) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(ms); };
    d.has = async (sel, ms = 20000) => { try { await page.waitForSelector(sel, { timeout: ms }); return true; } catch (e) { return false; } };
    d.text = async sel => ((await page.$(sel)) ? (await page.textContent(sel)).replace(/[⁦-⁩‎‏]/g, '').replace(/\s+/g, ' ').trim() : '');
    d.ct = (f, arg) => page.evaluate(f, arg);
    // what every screen of this file holds to: no sideways scroll, no English in Hebrew, at most one main button in the page
    d.screen = async (what, { names = [] } = {}) => {
      await d.shot(what);
      const s = await noHorizontalScroll(page); check(`${tag}: ${what}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`);
      if (he) { const left = await visibleEnglish(page, [...names, ...Object.values(PLAYERS).flatMap(p => [p.name, p.shown, ...p.real.split(' ')]), 'demo_opp_', 'Chess.com', 'Lichess', 'rapid', 'PGN', 'XP'].filter(Boolean).map(x => x.toLowerCase()), '#view'); check(`${tag}: ${what}: no English`, left.length === 0, left.slice(0, 5).join(' | ')); }
    };
    return d;
  }
  const typeName = async (d, p, { rating = '' } = {}) => {
    if (p.site === 'lichess') await d.page.click('#wsite [data-site="lichess"]');
    await d.page.fill('#ccu', p.name); if (rating) await d.page.fill('#ccr', rating); await d.page.click('#ccgo');
  };
  const isThisYou = async (d, p) => {
    await typeName(d, p);
    check(`${d.tag}: "Is this you?" comes before anything is imported`, await d.has('#isyes') && !(await d.ct(() => window.__ct.S.meta.ccUser || window.__ct.S.meta.liUser || window.__ct.S.games.length || window.__ct.S.queue.length)));
    const card = await d.text('#isyou');
    check(`${d.tag}: the card has the public name, the rating and the recent games`, card.includes(p.shown) && card.includes(p.real) && card.includes(String(p.rating)) && /\b2\b/.test(card), card);
    await d.screen('is-this-you');
    await d.page.click('#isno');
    check(`${d.tag}: "No, change it" goes back to the name`, await d.page.isVisible('#ccu') && !(await d.page.$('#isyou')) && await d.ct(() => document.activeElement && document.activeElement.id === 'ccu'));
    await d.page.click('#ccgo'); await d.has('#isyes'); await d.page.click('#isyes');
  };

  // the review, every question answered with the move shown, to its end
  const walk = async d => {
    for (let k = 0; k < 14; k++) {
      await d.page.waitForSelector('#krdone, #hint, #krgo:not([disabled])', { timeout: 120000 });
      if (await d.page.$('#krdone')) return;
      if (await d.page.$('#krgo')) { await d.page.click('#krgo'); await d.page.waitForTimeout(500); continue; }
      await d.page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 60000 });
      if (k === 0) await d.screen('review-question', { names: ['demo_opp'] });
      await d.page.click('#hint'); await d.page.waitForTimeout(300); await d.page.click('#hint');
      await d.page.waitForSelector('#cont', { timeout: 60000 }); await d.page.waitForTimeout(600); await d.page.click('#cont'); await d.page.waitForTimeout(700);
    }
  };
  // "your line" in any of its forms, English and Hebrew
  const YOUR_LINE = /left your line|your line:|from now on|left your [A-Z]|your line plays|הווריאנט שלך|מעכשיו|יצאת מהעץ שלך|הקו שלך משחק/i;
  const reviewText = d => d.ct(() => document.querySelector('#view').textContent.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/\s+/g, ' '));
  const READY = d => (d.he ? 'המשחק האחרון שלך מוכן' : 'Your last game is ready'), REVIEW = d => (d.he ? 'סקור את המשחק האחרון שלך' : 'Review your last game');
  const onePrimary = async (d, what) => { const n = await d.ct(() => [...document.querySelectorAll('#view .t2main')].filter(b => b.offsetParent || b.getClientRects().length).length); check(`${d.tag}: ${what}: at most one main button`, n <= 1, String(n)); };
  // after "That's me": a puzzle while the newest game is read, then one button to it, from this screen and from Today
  const firstGame = async d => {
    check(`${d.tag}: the first game's screen follows the name`, await d.has('[data-page="first"]'));
    check(`${d.tag}: a puzzle while it is read`, await d.has('#fr-b svg', 30000));
    await d.page.waitForTimeout(900); await d.screen('first-reading'); await onePrimary(d, 'reading');
    check(`${d.tag}: "Your last game is ready"`, await d.has('#fr-go', 240000), await d.text('#view'));
    check(`${d.tag}: ready, the button says what it does and the puzzle is his to finish`, (await d.text('#fr-go')) === REVIEW(d) && (await d.text('#fr-h')) === (d.he ? 'או שתסיים את החידה הזאת' : 'Or finish this puzzle'), await d.text('#view'));
    await d.screen('first-ready'); await onePrimary(d, 'ready');
    await d.go('today', 1500);
    check(`${d.tag}: Today leads with it too`, (await d.text('#daygo')) === REVIEW(d) && (await d.text('.t2review h2')) === READY(d), await d.text('#view'));
    check(`${d.tag}: the games step says to play, and the closed Learn 1 names its first two things`, (await d.text('[data-step="games1"] h2')) === (d.he ? 'תשחק משחק אחד' : 'Play 1 game') && await d.page.isVisible('[data-step="learn1"] .t2first'), await d.text('.t2steps'));
    await d.screen('today-ready'); await onePrimary(d, 'Today');
    await d.page.click('#daygo');
    await walk(d);
    await d.page.waitForTimeout(800); await d.screen('review-end', { names: ['demo_opp'] });
    const end = await reviewText(d);
    check(`${d.tag}: no "your line" at the review's end (no opening was chosen or learned)`, !YOUR_LINE.test(end), (end.match(YOUR_LINE) || [''])[0]);
    const game = await d.ct(() => location.hash);
    await d.page.click('#krdone'); await d.page.waitForTimeout(1500);
    check(`${d.tag}: Done after the first review leads to Today`, (await d.ct(() => location.hash)) === '#today', await d.ct(() => location.hash));
    check(`${d.tag}: Today no longer pushes the game`, (await d.text('#daygo')) !== REVIEW(d) && !(await d.page.$('.t2review')), await d.text('#daygo'));
    await d.screen('today-after');
    // the whole review, then the same once he chose those openings: the words are there for who they are true for
    const whole = async () => { await d.go(game.split('-').slice(0, 2).join('-') + '-full', 2000); check(`${d.tag}: the whole review opens`, await d.page.waitForSelector('#rv-about', { state: 'attached', timeout: 60000 }).then(() => true, () => false), await d.ct(() => location.hash)); await d.page.waitForTimeout(600); };
    await whole(); await d.screen('review-full', { names: ['demo_opp'] });
    const again = await reviewText(d);
    check(`${d.tag}: nor in the review opened again`, !YOUR_LINE.test(again), (again.match(YOUR_LINE) || [''])[0]);
    await d.ct(() => { const m = window.__ct.S.meta; m.gambits = { ...m.gambits, 'starter-w': { on: true, at: 1 }, 'starter-e4': { on: true, at: 1 }, 'starter-d': { on: true, at: 1 } }; });
    await d.go('today', 900); await whole();
    check(`${d.tag}: with the openings chosen the review says where he left the line`, YOUR_LINE.test(await reviewText(d)), (await reviewText(d)).slice(0, 200));
    await d.ct(() => { delete window.__ct.S.meta.gambits; });
    await d.go('today', 900);
  };

  // the level a newcomer is met at: coach, lessons list, rook ending
  const atLevel = async (d, level) => {
    const c = await d.ct(() => window.__ct.coachNow());
    const elo = Number((c.says.match(/\d{3,4}/) || [0])[0]); // ("about 1900")
    check(`${d.tag}: the coach meets a ${level}`, level < 1000 ? c.weak != null && c.weak <= level : c.weak == null && elo >= level - 100 && elo <= level + 250, JSON.stringify(c));
    check(`${d.tag}: ${level < 1500 ? 'no' : 'a'} master rook ending in the day`, level < 1500 ? c.rook === 0 : c.rook === 1, JSON.stringify(c));
    check(`${d.tag}: ${level < 1200 ? 'no' : 'a'} structure of the week in the day`, level < 1200 ? c.week === null : !!c.week, JSON.stringify(c));
    await d.go('lessons', 1800); await d.screen('lessons'); await onePrimary(d, 'lessons');
    const L = await d.ct(() => ({ links: [...document.querySelectorAll('#view a[href^="#lesson-"]')].map(a => a.getAttribute('href').slice(8)), subs: [...document.querySelectorAll('#view a[href^="#lesson-"]')].every(a => /\d{3,4}/.test(a.textContent)),
      actions: [...document.querySelectorAll('#view a, #view button, #view summary')].filter(e => e.getClientRects().length && !e.closest('details:not([open]) > :not(summary)')).length }));
    check(`${d.tag}: every lesson row says its level`, L.subs);
    check(`${d.tag}: at most 12 actions`, L.actions <= 12, String(L.actions));
    check(`${d.tag}: Defending and Quiet moves ${level < 1600 ? 'not listed' : 'listed'}`, L.links.includes('defend') === (level >= 1600) && L.links.includes('quiet') === (level >= 1600), L.links.join());
  };

  // less to meet: none of the spared entries on the pages a newcomer has, and "Show everything" brings them back
  const SPARED_LINKS = ['#surprise', '#scout', '#rush', '#bforce', '#rcdrill', '#refute', '#blind', '#vision', '#rookend', '#person', '#boss', '#extras', '#me-weeks', '#me-ratings', '#me-level', '#me-lines', '#trophies', '#see-gm'];
  const linksOn = async (d, page) => { await d.go(page, 1200); return d.ct(list => [...document.querySelectorAll('#view a[href]')].map(a => a.getAttribute('href')).filter(h => list.includes(h)).concat(document.querySelector('#view #opfind') ? ['#opfind'] : []), SPARED_LINKS); };
  const lessToMeet = async d => {
    for (const page of ['openings', 'train', 'puzzles', 'endgames', 'me', 'tr-calc', 'tr-mine', 'settings']) {
      const got = await linksOn(d, page);
      check(`${d.tag}: ${page}: nothing spared is listed`, !got.length, got.join());
      await d.screen('lite-' + page);
    }
    await d.go('settings-engine', 900);
    check(`${d.tag}: no engine choice, the credits stay`, !(await d.page.$('[data-eng]')) && !!(await d.page.$('#view .t2')));
    await d.go('settings', 900); await d.page.click('#showall'); await d.page.waitForTimeout(400);
    check(`${d.tag}: "Show everything" brings them back`, (await linksOn(d, 'openings')).includes('#surprise') && (await linksOn(d, 'me')).includes('#extras'));
    await d.go('settings', 900); await d.page.click('#showall'); await d.page.waitForTimeout(300);
  };

  await run('600', async d => {
    await d.screen('welcome');
    await isThisYou(d, PLAYERS.maple);
    await firstGame(d);
    const meta = await d.ct(() => window.__ct.S.meta);
    check(`${d.tag}: the name and the site's rating are kept`, meta.ccUser === 'maple-demo' && meta.selfRating === 600, JSON.stringify([meta.ccUser, meta.selfRating]));
    await atLevel(d, 600);
    await lessToMeet(d);
  });
  await run('1200', async d => {
    await isThisYou(d, PLAYERS.cedar);
    await firstGame(d);
    const meta = await d.ct(() => window.__ct.S.meta);
    check(`${d.tag}: the Lichess name and rating are kept`, meta.liUser === 'cedar_demo' && meta.selfRating === 1200, JSON.stringify([meta.liUser, meta.selfRating]));
  });

  // an 1800: the same way in, and what waits there is at that level
  await run('1800', async d => {
    await isThisYou(d, PLAYERS.birch);
    await firstGame(d);
    const got = await d.ct(() => [window.__ct.S.meta.selfRating, window.__ct.S.meta.ccUser]);
    check(`${d.tag}: 1800 kept from the site`, got[0] === 1800 && got[1] === 'birch-demo', String(got));
    await atLevel(d, 1800);
  });
  // somebody who plays over the board: no name, their level, a game typed on the board, its review
  await run('otb', async d => {
    await d.screen('welcome');
    await d.page.click('#ccno');
    check(`${d.tag}: "Add a game you played" at once`, await d.has('#fr-add'));
    await d.screen('over-the-board'); await onePrimary(d, 'over the board');
    await d.page.click('.fr-lv [data-lv="1250"]');
    check(`${d.tag}: the level chosen is kept`, (await d.ct(() => [window.__ct.S.meta.selfRating, !!window.__ct.S.meta.unrated]).then(String)) === '1250,false');
    await d.go('games', 1200); await d.screen('games-empty');
    check(`${d.tag}: Games offers it too`, await d.page.isVisible('#gadd'));
    await d.page.click('#gadd');
    await d.has('#ag-go'); await d.screen('add-empty');
    const play = u => d.page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t, promotion: 'q' }), [u.slice(0, 2), u.slice(2, 4)]).then(() => d.page.waitForTimeout(120));
    const moves = uciOf(GAME);
    for (const u of moves.slice(0, 10)) await play(u);
    await play('a2a3'); await d.page.click('#ag-back'); await d.page.waitForTimeout(500); // (a slip, taken back)
    check(`${d.tag}: not before 10 moves each`, await d.page.isDisabled('#ag-go'));
    await d.go('games', 600); await d.go('addgame', 900);
    check(`${d.tag}: the moves wait when the page is left`, (await d.text('#ag-moves')).startsWith('1. e4 e5'), await d.text('#ag-moves'));
    for (const u of moves.slice(10)) await play(u);
    await d.screen('add-full');
    check(`${d.tag}: "Review this game" from 10 moves each`, await d.page.isEnabled('#ag-go'));
    await d.page.click('#ag-go');
    await d.page.click('[data-res="lost"]');
    await d.screen('add-sheet');
    await d.page.click('#otbgo');
    await walk(d);
    await d.page.waitForTimeout(800); await d.screen('add-review-end');
    await d.page.click('#krdone'); await d.page.waitForTimeout(1500);
    check(`${d.tag}: Done leads to Today`, (await d.ct(() => location.hash)) === '#today', await d.ct(() => location.hash));
    await d.screen('today-after');
  });

  // a wrong name: its games arrive; corrected in Settings they are asked about and removed; what was reviewed stays
  await run('wrong', async d => {
    await typeName(d, PLAYERS.other); await d.has('#isyes'); await d.page.click('#isyes');
    check(`${d.tag}: the wrong name's games arrive`, await d.page.waitForFunction(() => window.__ct.S.games.length === 2, null, { timeout: 240000 }).then(() => true, () => false));
    await d.go('settings-games', 1200);
    await d.page.fill('#ccn', PLAYERS.maple.name); await d.page.click('#ccnsave');
    await d.has('#isyes'); await d.screen('settings-is-this-you'); await d.page.click('#isyes');
    await d.page.waitForTimeout(900);
    check(`${d.tag}: answered, the name block folds to one line`, await d.page.isVisible('#namecard .nameline') && !(await d.page.isVisible('#ccn')) && !(await d.page.isVisible('#ccnsave')), await d.text('#namecard'));
    check(`${d.tag}: the line says the name`, (await d.text('#namecard .nameline')).includes('maple-demo'), await d.text('#namecard .nameline'));
    check(`${d.tag}: it asks before removing`, await d.has('#wrongyes') && (await d.text('#wrongn')) === '2', await d.text('#wrongask'));
    await d.screen('remove-ask');
    check(`${d.tag}: one main button while it asks`, !(await d.page.isVisible('#ccnsave')));
    await d.page.click('#wrongyes'); await d.page.waitForTimeout(1000);
    check(`${d.tag}: the new name's games arrive, and only they`, await d.page.waitForFunction(() => window.__ct.S.games.length === 2 && window.__ct.S.games.every(g => g.me === 'maple-demo' || /demo/.test(g.opp)) && Object.keys(window.__ct.S.meta.wrongDel || {}).length === 2, null, { timeout: 240000 }).then(() => true, () => false), await d.ct(() => JSON.stringify({ g: window.__ct.S.games.map(g => [g.id, g.myElo]), q: window.__ct.S.queue.length, w: window.__ct.S.meta.wrongDel })));
    const got = await d.ct(() => ({ elos: window.__ct.S.games.map(g => g.myElo), rating: window.__ct.S.meta.selfRating, ask: window.__ct.S.meta.askRemove }));
    check(`${d.tag}: the rating follows the new name`, got.rating === 600 && got.elos.every(e => e === 600), JSON.stringify(got));
    await d.screen('after-remove');
    await d.page.click('#namecard .nameline button');
    check(`${d.tag}: "Change" brings the field back`, await d.page.isVisible('#ccn') && await d.page.isVisible('#ccnsave') && !(await d.page.$('#namecard .nameline')));
  });

  // a profile that was there before: nothing of what it sees changes. CT_BACKUP: its backup file, read into memory only (never copied,
  // and nothing of it is printed or photographed: only whether the pages are the same). CT_BASE: a checkout of main, served beside this one.
  const { CT_BACKUP: backup, CT_BASE: baseDir, CT_FR: parts } = process.env;
  if (backup && baseDir && (!parts || parts.split(',').includes('existing'))) {
    const was = await serve({ root: resolve(baseDir) });
    const PAGES = ['today', 'train', 'lessons', 'puzzles', 'endgames', 'openings', 'games', 'me', 'extras', 'settings', 'settings-games', 'settings-engine', 'tr-see'];
    const see = async (server, v) => {
      const { page, close } = await launch({ phone: v.phone, lang: v.lang, baseURL: server, browser });
      const errs = errors(page);
      await openApp(page, 'today');
      await loadBackup(page, backup);
      await page.waitForTimeout(4000);
      const lessons = () => page.evaluate(() => JSON.stringify(Object.entries(window.__ct.S.deck).filter(([k]) => k.startsWith('l-')).sort())); // (a lesson's progress: its card in the deck)
      const before = await lessons(), seen = {};
      const loaded = await page.evaluate(() => window.__ct.S.games.length > 20 && Object.keys(window.__ct.S.deck).some(k => k.startsWith('l-'))); // (a comparison of empty pages would say nothing)
      for (const h of PAGES) {
        await page.evaluate(x => { location.hash = x; }, h);
        const read = () => page.evaluate(() => [...document.querySelectorAll('#view, nav')].map(e => e.innerText + '\n' + [...e.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).join(' ')).join('\n'));
        await page.waitForTimeout(1500);
        let text = await read();
        for (let i = 0; i < 20; i++) { await page.waitForTimeout(700); const next = await read(); if (next === text) break; text = next; }
        seen[h] = text;
      }
      seen['lesson progress'] = before === await lessons() ? before : 'changed on the way';
      const n = errs.list.filter(x => !/Failed to load resource/.test(x)).length;
      await close();
      return { seen, n, loaded };
    };
    for (const v of [{ phone: true, lang: 'en' }, { phone: false, lang: 'he' }]) {
      const tag = `existing-${v.phone ? 'phone' : 'computer'}-${v.lang}`;
      try {
        const a = await see(was.url, v), b = await see(url, v);
        check(`${tag}: the backup is in, with its games and lessons`, a.loaded && b.loaded);
        for (const k of Object.keys(a.seen)) {
          const x = a.seen[k].split('\n'), y = b.seen[k].split('\n'), differ = x.filter(l => !y.includes(l)).length + y.filter(l => !x.includes(l)).length;
          check(`${tag}: ${k}: as before`, a.seen[k] === b.seen[k], `${differ} lines differ`);
        }
        check(`${tag}: no new errors`, b.n <= a.n, `${a.n} before, ${b.n} now`);
      } catch (e) { check(`${tag}: ran`, false, e.message.split('\n')[0].slice(0, 120)); }
    }
    await was.close();
  }
  return fails;
}
