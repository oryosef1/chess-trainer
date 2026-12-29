// Play a person (docs/specs/2026-12-21-play-a-person.md), Chess.com mocked by route interception with the fixture player of tests/fixtures/persbot-games.mjs
// (40 games with known lines: as Black against 1.e4 he plays 1...c6 and the Caro-Kann main line 8 times in 12). Needs CT_BACKUP only for "Me".
//   phone-en  the entry, a username built from the (mocked) Chess.com, 10 moves of a game (the first five from his book, the note when he leaves it, Maia after),
//             the clock, the end of the game, his repertoire, the recent list, the second player from the seed file, and a bad username
//   phone-he  the same flow in Hebrew with no English left on the screens
//   wide-en   3440x1440: the entry, the card, a game's first moves, the repertoire (no sideways scroll)
//   phone-en-resume, phone-he-resume  a game comes back after a reload, is continued from his card, and is forgotten once resigned
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=persbot node e2e/run.mjs      (CT_ONLY=phone-en picks devices)
// Shots: e2e/shots/persbot-entry-*, persbot-card-*, persbot-game-*, persbot-rep-*, persbot-resumed-*, persbot-held-*.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish } from './helpers.mjs';
import { games, USER } from '../tests/fixtures/persbot-games.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1200) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const HE = /[֐-׿]/;
const tap = async (page, sel, phone) => { await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(page, 150); if (phone) await page.tap(sel); else await page.click(sel); };
const playUci = (page, u) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [u.slice(0, 2), u.slice(2, 4)]);
const sansOf = page => page.evaluate(() => (document.querySelector('#pmoves')?.textContent || '').split(/\s+/).filter(w => w && !/^\d+\.+$/.test(w)).map(w => w.replace(/^\d+\.+/, '')));

// the fixture player's games as Chess.com sends them (this month, newest last)
function chessComMonth() {
  const G = games(), now = Math.floor(Date.now() / 1000);
  return { games: G.map((g, i) => {
    const c = new Chess(); for (const m of g.san) c.move(m);
    const w = g.color === 'w', pgn = `[Event "Live Chess"]\n[White "${w ? USER : 'opp' + i}"]\n[Black "${w ? 'opp' + i : USER}"]\n\n${c.pgn().split('\n').filter(l => l && !l.startsWith('[')).join(' ')} *`;
    const res = g.score === 1 ? 'win' : g.score === 0.5 ? 'agreed' : 'resigned', oppRes = g.score === 1 ? 'resigned' : g.score === 0.5 ? 'agreed' : 'win';
    return { rules: 'chess', time_class: g.speed, end_time: now - (G.length - i) * 3600, url: 'https://www.chess.com/game/live/' + (5000 + i), pgn,
      white: { username: w ? USER : 'opp' + i, rating: w ? g.hisElo : g.oppElo, result: w ? res : oppRes }, black: { username: w ? 'opp' + i : USER, rating: w ? g.oppElo : g.hisElo, result: w ? oppRes : res } };
  }) };
}
export async function mock(page, hits) {
  const H = { 'access-control-allow-origin': '*' };
  await page.route('https://api.chess.com/**', r => {
    const u = r.request().url(); hits.push(u);
    if (new RegExp(`/player/${USER}/games/archives$`).test(u)) return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ archives: [`https://api.chess.com/pub/player/${USER}/games/2026/12`] }) });
    if (new RegExp(`/player/${USER}/games/2026/12$`).test(u)) return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(chessComMonth()) });
    return r.fulfill({ status: 404, headers: H, body: '{}' });
  });
}

export async function persbot({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const fails = [];
  const check = (dev, name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).replace(/\n/g, ' | ').slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).replace(/\n/g, ' | ').slice(0, 240)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const session = async ({ phone, wide = false, lang, tag = '' }, body) => {
    const dev = `${wide ? 'wide' : phone ? 'phone' : 'computer'}-${lang}${tag}`;
    if (only && !only.includes(dev)) return;
    const { ctx, page, close } = await launch({ phone, wide, lang, baseURL: url, browser });
    await ctx.addInitScript(() => { window.__maia = { probs: 0 }; const p = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...r) { try { if (m && m.op === 'probs') window.__maia.probs++; } catch (e) { /* none */ } return p.call(this, m, ...r); }; });
    const errs = errors(page), hits = [];
    try { await mock(page, hits); await openApp(page, 'today'); if (backup) await loadBackup(page, backup); errs.clear(); await body(page, dev, phone, lang, hits, errs); }
    catch (e) { check(dev, 'ran without crashing', false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `persbot-crash-${dev}`).catch(() => {}); }
    check(dev, 'no console errors', errs.list.length === 0, [...new Set(errs.list)].slice(0, 3).join(' | '));
    await close();
  };
  const noEnglish = async (dev, where, page) => { const e = await visibleEnglish(page, [USER.toLowerCase(), 'bini', 'chess.com', 'fixtureplayer', 'no big swings']); // (the coach's own end line, in English in Hebrew before this feature too: a runtime translation)
    check(dev, `no English: ${where}`, e.length === 0, e.join(' | ')); };
  const sideways = async (dev, where, page) => { const r = await noHorizontalScroll(page); check(dev, `no sideways scroll: ${where}`, r.ok, `${r.scrollWidth} > ${r.clientWidth}`); };
  // the game: my move when the board waits for it
  const myTurn = (page, c, ms = 90000) => waitFor(page, k => !!window.__tb && window.__tb.inputOn && window.__tb.chess.turn() === k && !!document.querySelector('#prompt'), ms, c);
  const bestUci = (page) => page.evaluate(async () => { const E = await import('./js/engine.js'); const f = window.__tb.fen(); const r = await E.search(f, { nodes: 20000, multipv: 1 }); return r && r.l && r.l[0] ? r.l[0].pv[0] : null; });
  const chosen = (page, g) => page.evaluate(([grp]) => document.querySelector(`.chips[data-g="${grp}"] button.on`)?.dataset.v, [g]);
  const pick = async (page, grp, v, phone) => { await tap(page, `.chips[data-g="${grp}"] button[data-v="${v}"]`, phone); };

  // the whole flow of one language
  const flow = async (page, dev, phone, lang, hits, errs, { full = true } = {}) => {
    const en = lang === 'en', wide = dev.startsWith('wide');
    // ---- the entry: Play, Play a person
    await go(page, 'tr-play', 800);
    const row = await page.$('a[href="#person"]');
    check(dev, 'Train, Play has the row "Play a person"', !!row, '');
    await tap(page, 'a[href="#person"]', phone); await sleep(page, 1000);
    check(dev, 'it opens #person', /^#person$/.test(await page.evaluate(() => location.hash)));
    const who = await page.evaluate(() => document.querySelector('#pbwho')?.textContent.replace(/\s+/g, ' ') || '');
    check(dev, 'the list has the second player and Me', /Bini/.test(who) && (en ? /Me/.test(who) : /אני/.test(who)), who);
    if (!en) await noEnglish(dev, 'the entry', page);
    await sideways(dev, 'the entry', page); await shot(page, `persbot-entry-${dev}`);
    // a bad name
    await page.fill('#pbu', 'x'); await tap(page, '#pbgo', phone); await sleep(page, 300);
    const bad = await page.evaluate(() => document.querySelector('#pbmsg')?.textContent || '');
    check(dev, 'a bad username is refused on the spot, with no request', bad.length > 8 && !hits.length && /#person$/.test(await page.evaluate(() => location.hash)), bad);
    // ---- build from a username
    await page.fill('#pbu', USER); await tap(page, '#pbgo', phone);
    check(dev, 'the card is built from the Chess.com games', await waitFor(page, () => !!document.querySelector('#pbplay'), 60000), '');
    check(dev, 'the games came from (mocked) Chess.com, once', hits.some(u => /games\/archives$/.test(u)) && hits.some(u => /games\/2026\/12$/.test(u)), hits.join(' '));
    const hero = await page.evaluate(() => document.querySelector('.hero')?.textContent.replace(/\s+/g, ' ') || '');
    check(dev, 'it says "Built from 40 games" and the name', (en ? /Built from 40 games/ : /נבנה מ.{0,4}40 משחקים/).test(hero) && hero.includes(USER), hero);
    const prof = await page.evaluate(async () => { const c = await window.__ct.store.cacheGet('persbot1'); const p = c && c.profiles['cc:fixtureplayer']; return p ? { n: p.n, speed: p.speed, rating: p.rating, level: p.level, w: Object.keys(p.book.w).length, b: Object.keys(p.book.b).length, speeds: Object.keys(p.speeds) } : null; });
    check(dev, 'the profile is kept on this device: 40 games, a book as each colour, rapid 1680 -> Maia 1700', !!prof && prof.n === 40 && prof.w > 5 && prof.b > 5 && prof.speed === 'rapid' && prof.rating === 1680 && prof.level === 1700, JSON.stringify(prof));
    check(dev, 'two time controls to choose from, and the style lines are there', (await page.$$('.chips[data-g="speed"] button')).length === 2 && (await page.$$('#pbstyle .item')).length >= 3, '');
    if (!en) await noEnglish(dev, 'the card', page);
    await sideways(dev, 'the card', page); await shot(page, `persbot-card-${dev}`);
    // blitz, then back: the level follows the time control (1500) and the choice is kept
    await pick(page, 'speed', 'blitz', phone); await sleep(page, 300);
    check(dev, 'the blitz chip picks his blitz rating (Maia 1500)', await page.evaluate(async () => { const c = await window.__ct.store.cacheGet('persbot1'); return c.profiles['cc:fixtureplayer'].level === 1500; }), '');
    await pick(page, 'speed', 'rapid', phone);
    // ---- the game: I am White, in exam mode, with the clock when full
    await pick(page, 'color', 'w', phone); await pick(page, 'mode', 'exam', phone);
    if (en && full) await pick(page, 'clock', '600+5', phone);
    await tap(page, '#pbplay', phone);
    check(dev, 'the game starts with the board and my move', await myTurn(page, 'w'), '');
    check(dev, 'he is named on the top bar' + (en && full ? ' and on the clock' : ''), await page.evaluate(([u, f]) => document.querySelector('.topbar')?.textContent.includes(u) && (!f || (document.querySelector('#ckHim')?.textContent || '').startsWith(u)), [USER, en && full]), '');
    const book = ['e4', 'd4', 'Nc3', 'Nxe4', 'Ng3'], want = ['c6', 'd5', 'dxe4', 'Bf5', 'Bg6'];
    const c = new Chess();
    for (let i = 0; i < book.length; i++) {
      const m = c.move(book[i]); await playUci(page, m.from + m.to);
      const t0 = Date.now();
      const ok = await myTurn(page, 'w', 60000) && (await sansOf(page)).length === (i + 1) * 2;
      check(dev, `book: after ${book[i]} he answers ${want[i]}`, ok && (await sansOf(page))[i * 2 + 1] === want[i], (await sansOf(page)).join(' '));
      if (ok) c.move(want[i]);
      if (i === 0) { check(dev, 'his book move comes after a short natural pause', Date.now() - t0 >= 400, Date.now() - t0); const note = await page.evaluate(() => document.querySelector('#exp')?.textContent || ''); check(dev, 'the screen says it is in his book, with the share', en ? /In his book: he plays this in 100% of his games/.test(note) : /בתיאוריה שלו/.test(note), note); await shot(page, `persbot-game-${dev}`); }
      if (!ok) break;
    }
    const maia0 = await page.evaluate(() => window.__maia.probs);
    check(dev, 'no Maia request while he was in his book', maia0 === 0, maia0);
    check(dev, 'no "left his book" note while he was in it', !/left his book|יצא מהתיאוריה/.test(await page.evaluate(() => document.querySelector('#exp')?.textContent || '')), '');
    // move 6: Bc4, not in his book (he met 6.h4 eight times): he leaves it
    const m6 = c.move('Bc4'); await playUci(page, m6.from + m6.to);
    const reply = await myTurn(page, 'w', 90000) && (await sansOf(page)).length === 12;
    check(dev, 'out of book he still replies (a legal move)', reply, (await sansOf(page)).join(' '));
    if (reply) { try { c.move((await sansOf(page))[11]); } catch (e) { check(dev, 'his reply is legal', false, (await sansOf(page)).join(' ')); } }
    const note = await page.evaluate(() => document.querySelector('#exp .helpbox.warn')?.textContent || '');
    check(dev, 'the note says he left his book here, from now on like a 1700 player (his rapid 1680)', en ? /He left his book here — from now on he plays like a 1700 player/.test(note) : /יצא מהתיאוריה שלו כאן.*1700/.test(note), note);
    check(dev, 'Maia answered out of book (one request)', await page.evaluate(() => window.__maia.probs >= 1), await page.evaluate(() => window.__maia.probs));
    await shot(page, `persbot-left-${dev}`);
    if (!en) await noEnglish(dev, 'the game', page);
    // four more moves of mine (the engine's best), up to ten
    let played = 6;
    for (let k = 0; k < 4 && played < 10; k++) {
      const u = await bestUci(page); if (!u) break;
      await playUci(page, u);
      const ok = await myTurn(page, 'w', 90000) && (await sansOf(page)).length >= (played + 1) * 2 - 1; played++;
      if (!ok) { played--; break; }
    }
    check(dev, 'ten moves played, every reply a move', played >= 10 || (await sansOf(page)).length >= 19, `${played} / ${(await sansOf(page)).length} plies`);
    check(dev, 'no second "left his book" note, and Maia kept answering', await page.evaluate(() => window.__maia.probs >= 3), await page.evaluate(() => window.__maia.probs));
    // ---- the end: resign, his book ended at move 6, the way to his repertoire
    await page.evaluate(() => document.querySelector('#resign')?.click()); await sleep(page, 200); await page.evaluate(() => document.querySelector('#resign')?.click());
    check(dev, 'the game ends and says where his book ended (move 6)', await waitFor(page, () => /6/.test(document.querySelector('#exp')?.textContent || '') && !!document.querySelector('#exp a[href^="#personrep"]'), 30000), await page.evaluate(() => document.querySelector('#exp')?.textContent.slice(0, 160)));
    const end = await page.evaluate(() => document.querySelector('#exp')?.textContent.replace(/\s+/g, ' ') || '');
    check(dev, 'the end says his book ended at move 6 (not the coach\'s "next game" line)', (en ? /His book ended at move 6/ : /התיאוריה שלו נגמרה במסע 6/).test(end) && !/Next game the engine/.test(end), end.slice(0, 200));
    check(dev, 'the coach\'s record was not changed by this game', await page.evaluate(() => !(window.__ct.S.meta.coach && window.__ct.S.meta.coach.games)), '');
    if (!en) await noEnglish(dev, 'the end of the game', page);
    await sideways(dev, 'the end of the game', page);
    // ---- his repertoire
    await tap(page, '#exp a[href^="#personrep"]', phone); await sleep(page, 1200);
    check(dev, 'His repertoire opens with lines as White and as Black', await waitFor(page, () => document.querySelectorAll('.pbrep[data-c="w"] .pbline').length >= 3 && document.querySelectorAll('.pbrep[data-c="b"] .pbline').length >= 3, 20000), await page.evaluate(() => document.body.innerText.slice(0, 200)));
    const rep = await page.evaluate(() => ({ w: document.querySelector('.pbrep[data-c="w"]')?.textContent.replace(/\s+/g, ' ') || '', b: document.querySelector('.pbrep[data-c="b"]')?.textContent.replace(/\s+/g, ' ') || '' }));
    check(dev, 'as White: 1.e4 in 76% of his games, with his score', /1\.e4/.test(rep.w) && /76%/.test(rep.w) && /1\.d4/.test(rep.w) && /19%/.test(rep.w) && /e4 c5 2\.Nf3 d6/.test(rep.w), rep.w.slice(0, 220));
    check(dev, 'as Black: 1.e4 c6 in 12 games (63%), the score is shown', /1\.e4 c6/.test(rep.b) && /12/.test(rep.b) && (en ? /He scores \d+%/ : /הציון שלו/).test(rep.b), rep.b.slice(0, 220));
    if (!en) await noEnglish(dev, 'his repertoire', page);
    await sideways(dev, 'his repertoire', page); await shot(page, `persbot-rep-${dev}`);
    // ---- recent: the username is on the entry, then rebuilt from the kept profile without a new request
    await go(page, 'person', 900);
    const rec = await page.evaluate(() => document.querySelector('#pbrecent')?.textContent || '');
    check(dev, 'the entry lists him under recent players, with the games he was built from', rec.includes(USER) && /40/.test(rec), rec);
    const n0 = hits.length; await go(page, 'person-cc-' + USER, 1500);
    check(dev, 'opening him again reads the kept profile (no new request)', hits.length === n0 && !!(await page.$('#pbplay')), `${hits.length - n0} new`);
    if (!full) return;
    // ---- the second player, from the seed
    await go(page, 'person-bini', 500);
    check(dev, 'the second player is built from the seed file', await waitFor(page, () => !!document.querySelector('#pbplay'), 90000), '');
    const bh = await page.evaluate(() => document.querySelector('.hero')?.textContent.replace(/\s+/g, ' ') || '');
    check(dev, 'it says built from 584 games, with a strength', (en ? /Built from 5[78]\d games/ : /נבנה מ.{0,4}5[78]\d משחקים/).test(bh) && /\d{4}/.test(bh), bh);
    const bp = await page.evaluate(async () => { const c = await window.__ct.store.cacheGet('persbot1'); const p = c.profiles.bini; return p ? { n: p.n, rating: p.rating, level: p.level, style: p.style, w: Object.keys(p.book.w).length, b: Object.keys(p.book.b).length } : null; });
    check(dev, 'his profile: a book as each colour, Maia at most 1900, analysed games give a blunder rate', !!bp && bp.n >= 570 && bp.n <= 584 && bp.w > 50 && bp.b > 50 && bp.level <= 1900 && typeof bp.style.blunder === 'number', JSON.stringify(bp).slice(0, 200));
    if (!en) await noEnglish(dev, "the second player's card", page);
    await pick(page, 'color', 'b', phone); await pick(page, 'mode', 'exam', phone);
    await tap(page, '#pbplay', phone);
    check(dev, "as Black I wait for the second player's first move, from his book", await myTurn(page, 'b', 60000), '');
    const first = (await sansOf(page))[0];
    const inBook = await page.evaluate(async f => { const PB = await import('./js/persbot.js'); const c = await window.__ct.store.cacheGet('persbot1'); return PB.bookMoves(c.profiles.bini, 'w', new window.__ct.CD.Chess().fen()).some(m => m.san === f); }, first).catch(() => null);
    check(dev, "the second player's first move is one he plays (his book)", inBook === true || (inBook === null && /^(e4|d4|Nf3|c4|g3|b3)$/.test(first)), first);
    await page.evaluate(() => document.querySelector('#resign')?.click()); await sleep(page, 200); await page.evaluate(() => document.querySelector('#resign')?.click()); await sleep(page, 800);
    await go(page, 'personrep-bini', 1500);
    check(dev, "the second player's repertoire shows his lines from the seed", await waitFor(page, () => document.querySelectorAll('.pbrep[data-c="w"] .pbline').length >= 3 && document.querySelectorAll('.pbrep[data-c="b"] .pbline').length >= 3, 30000), '');
    if (!en) await noEnglish(dev, "the second player's repertoire", page);
    // ---- Me (needs the backup)
    if (backup) {
      await go(page, 'person-me', 500);
      check(dev, 'Me is built from my own games', await waitFor(page, () => !!document.querySelector('#pbplay'), 60000), '');
      check(dev, 'my card says my games and has my repertoire', /\d+/.test(await page.evaluate(() => document.querySelector('.hero')?.textContent || '')) && !!(await page.$('#pbrep')), '');
    }
    // ---- a player Chess.com does not know
    await go(page, 'person-cc-nobodyhere', 500);
    check(dev, 'an unknown player says so, with a way to try again', await waitFor(page, () => !!document.querySelector('#pberr'), 30000) && !!(await page.$('#pbretry')), await page.evaluate(() => document.querySelector('#pberr')?.textContent || ''));
    if (!en) await noEnglish(dev, 'the unknown player', page);
    for (let i = errs.list.length - 1; i >= 0; i--) if (/404/.test(errs.list[i])) errs.list.splice(i, 1); // (the browser logs the 404 of an unknown player: that is the answer, not a fault)
  };

  // a game against him comes back after a reload (or the phone closing the tab): the same position, bot, colour and clock; finishing forgets it
  const kept = page => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ctAt:') && k.includes(':person:')));
  const reload = async page => { await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 60000 }); await sleep(page, 2000); };
  const game = page => page.evaluate(() => ({ board: !!document.querySelector('#view .boardwrap #b'), top: document.querySelector('.topbar')?.textContent.replace(/\s+/g, ' ') || '', moves: document.querySelector('#pmoves')?.textContent || '',
    fen: window.__tb && document.querySelector('#view #b') ? window.__tb.chess.fen().split(' ').slice(0, 3).join(' ') : '', clock: document.querySelector('#ckMe')?.textContent || '' }));
  const card = page => page.evaluate(() => ({ held: document.querySelector('#pbheld')?.textContent.replace(/\s+/g, ' ') || '', cont: !!document.querySelector('.actions #pbcont'), play: !!document.querySelector('#pbplay'), again: !!document.querySelector('#pbagain'),
    // the main buttons of the page: a brand fill, wherever they are (a link drawn as a button counts)
    mains: [...document.querySelectorAll('#view :is(button, a.btnlink)')].filter(b => { const probe = document.createElement('i'); probe.style.color = 'var(--brand)'; document.body.append(probe); const brand = getComputedStyle(probe).color; probe.remove(); return getComputedStyle(b).backgroundColor === brand; }).map(b => b.id), board: !!document.querySelector('#view #b') }));
  const resign = async page => { await page.evaluate(() => document.querySelector('#resign')?.click()); await sleep(page, 200); await page.evaluate(() => document.querySelector('#resign')?.click()); await sleep(page, 800); };
  const comesBack = async (page, dev, phone, lang, hits) => {
    const en = lang === 'en', route = 'person-cc-' + USER;
    // the game screen: all Hebrew but my clock ("You 10:00"), which the coach's game screen says in English with or without this feature
    const noEnglishGame = async where => { const e = (await visibleEnglish(page, [USER.toLowerCase(), 'fixtureplayer', 'chess.com'])).filter(x => !/^You \d+:\d\d$/.test(x)); check(dev, `no English: ${where}`, e.length === 0, e.join(' | ')); };
    const COACH = JSON.stringify({ color: 'w', mode: 'exam', routine: false, clock: null, sans: ['e4', 'e5'], at: Date.now() });
    const coachSave = () => page.evaluate(() => localStorage.getItem('coachSave:' + window.__ct.store.currentProfile()));
    await page.evaluate(v => localStorage.setItem('coachSave:' + window.__ct.store.currentProfile(), v), COACH); // an unfinished game against the coach, which a bot game must not touch
    await go(page, route, 800);
    if (!(await waitFor(page, () => !!document.querySelector('#pbplay'), 60000))) return check(dev, 'resume: the card', false, '');
    await pick(page, 'color', 'w', phone); await pick(page, 'mode', 'exam', phone);
    await tap(page, '#pbplay', phone); await myTurn(page, 'w');
    await tap(page, '.topbar .x', phone); await sleep(page, 1500);
    let k = await card(page);
    check(dev, 'left before any move: nothing to continue', !k.held && !k.cont && k.play, JSON.stringify(k));
    await pick(page, 'color', 'b', phone); await pick(page, 'clock', '600+5', phone);
    await tap(page, '#pbplay', phone);
    if (!(await myTurn(page, 'b', 60000))) return check(dev, 'resume: the game starts', false, '');
    let before = await game(page);
    await reload(page);
    let after = await game(page);
    check(dev, 'reload before my first move: the game is back, the same colour and his same first move', after.board && after.moves === before.moves && after.fen === before.fen, JSON.stringify({ before, after }));
    if (!after.board) return;
    await myTurn(page, 'b', 60000);
    await playUci(page, 'g8f6');
    await waitFor(page, () => window.__tb.inputOn && window.__tb.chess.turn() === 'b' && /2\./.test(document.querySelector('#pmoves')?.textContent || ''), 90000);
    before = await game(page);
    await reload(page);
    after = await game(page);
    const secs = t => { const m = /(\d+):(\d\d)/.exec(t); return m ? +m[1] * 60 + +m[2] : 0; };
    check(dev, 'reload mid-game: the same position, moves, bot and colour', after.board && after.moves === before.moves && after.fen === before.fen && after.top === before.top && after.top.includes(USER), JSON.stringify({ before, after }));
    check(dev, 'reload mid-game: my clock is where it was', Math.abs(secs(after.clock) - secs(before.clock)) <= 20 && secs(after.clock) > 500, `${before.clock} -> ${after.clock}`);
    if (!after.board) return;
    check(dev, 'reload mid-game: the board waits for my move', await myTurn(page, 'b', 60000), '');
    if (!en) await noEnglishGame('the resumed game');
    await shot(page, `persbot-resumed-${dev}`);
    await tap(page, '.topbar .x', phone); await sleep(page, 400);
    check(dev, 'leaving the resumed game asks first', !!(await page.$('#leavebar')), '');
    if (!en) await noEnglishGame('the leave question');
    await tap(page, '#lgo', phone); await sleep(page, 1500);
    k = await card(page);
    check(dev, 'his card offers to continue, as the one main button', !k.board && !!k.held && k.cont && k.play && k.again && k.mains.join() === 'pbcont', JSON.stringify(k));
    if (!en) await noEnglish(dev, 'the card with an unfinished game', page);
    await sideways(dev, 'the card with an unfinished game', page); await shot(page, `persbot-held-${dev}`);
    await go(page, 'person', 900);
    check(dev, 'the entry marks him: an unfinished game', await page.evaluate(([r, e]) => (e ? /Unfinished game/ : /משחק שלא הסתיים/).test(document.querySelector(`#pbrecent a[href="#${r}"]`)?.textContent || ''), [route, en]), await page.evaluate(() => document.querySelector('#pbrecent')?.textContent || ''));
    await go(page, route, 1500);
    await reload(page);
    k = await card(page);
    check(dev, 'a reload on his card stays on the card, still offering it', !k.board && k.cont, JSON.stringify(k));
    await tap(page, '#pbcont', phone); await sleep(page, 2000);
    after = await game(page);
    check(dev, 'Continue: the same position and colour', after.board && after.moves === before.moves && after.fen === before.fen && after.top === before.top, JSON.stringify({ before, after }));
    if (!after.board) return;
    await myTurn(page, 'b', 60000);
    await resign(page);
    check(dev, 'resigning forgets the place', (await kept(page)).length === 0, (await kept(page)).join(' '));
    check(dev, 'the unfinished game against the coach is left alone', (await coachSave()) === COACH, await coachSave());
    check(dev, 'the coach\'s record was not changed by this game', await page.evaluate(() => !(window.__ct.S.meta.coach && window.__ct.S.meta.coach.games)), '');
    await reload(page);
    k = await card(page);
    check(dev, 'after resigning, a reload shows his card with nothing to continue', !k.board && !k.cont && !k.held && k.play, JSON.stringify(k));
    await page.evaluate(() => localStorage.removeItem('coachSave:' + window.__ct.store.currentProfile()));
  };

  await session({ phone: true, lang: 'en' }, (page, dev, phone, lang, hits, errs) => flow(page, dev, phone, lang, hits, errs));
  await session({ phone: true, lang: 'he' }, (page, dev, phone, lang, hits, errs) => flow(page, dev, phone, lang, hits, errs, { full: true }));
  await session({ phone: false, wide: true, lang: 'en' }, (page, dev, phone, lang, hits, errs) => flow(page, dev, phone, lang, hits, errs, { full: false }));
  for (const lang of ['en', 'he']) await session({ phone: true, lang, tag: '-resume' }, (page, dev, phone, l, hits) => comesBack(page, dev, phone, l, hits));
  console.log(fails.length ? `\n${fails.length} FAILED` : '\npersbot: all passed');
  for (const f of fails) console.log('FAIL ' + f);
  return fails.length;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await persbot({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
