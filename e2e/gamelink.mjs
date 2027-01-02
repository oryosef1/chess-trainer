// A shared game's page (game.html, js/gamepage.js), opened the way a friend opens it: a fresh browser that never saw the app, no sign-in, straight at the link.
// Phone and computer, English and Hebrew: the names, the result and the board with the sharer's side at the bottom; the buttons, a tap on a move and the arrow
// keys step through the game; the labels; no sideways scroll; no word of the app's sign-in; a cut link says so; a name with HTML in it stays text.
// A link with the analysis (view.html): how it ended, both accuracies, the graph; on a move the label on the board, the eval, what is said and the better move's
// line; key moments; side lines; the counts; one main and one quiet button; four text sizes; also on a 360x640 phone.
// Trying moves (both kinds of link): a move by tap and by drag opens a line of the reader's own with the engine's eval and reply; a line in a line;
// the game's own move steps on; a promotion asks; Remove; Back to the game; the lines are there after a reload; the engine is asked for only after
// the first such move, runs with no isolation headers and no service worker (and with one), and the board works when it cannot be loaded.
//   CT_E2E=gamelink npm run e2e      (shots: e2e/shots/gamelink-{phone,computer}-{en,he}.png, gameview-*.png)
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { pack, read, gameLink } from '../js/gamelink.js';
import { gameAna } from '../js/shareana.js';
import { moveFacts, sentences } from '../js/sharetext.js';
import { labelGame, accuracy, TABLE } from '../js/review.js';
import { errors, noHorizontalScroll, shot } from './helpers.mjs';

const SAN = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Bb3 a6 Re1 Ba7 Nbd2 h6 Nf1 Be6 Bxe6 fxe6 Ng3 Qd7 Qe2 Rf7 Nh4 Raf8'.split(' ');
const GAME = { white: 'club_player_white', black: 'black-player', whiteElo: '1710', blackElo: '1698', date: '2026-12-21', opening: 'C54 Italian Game: Classical Variation', result: '0-1', flip: true, san: SAN,
  labels: SAN.map((_, i) => ({ 6: 'book', 9: 'blunder', 13: 'inaccuracy', 20: 'great', 27: 'brilliant' }[i] || null)) };

export async function gamelink({ url, browser }) {
  let fails = 0; const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  <= ' + String(extra).slice(0, 300)}`); if (!ok) fails++; };
  const G = read(pack(GAME));
  for (const phone of [true, false]) for (const lang of ['en', 'he']) for (const scheme of ['dark', ...(lang === 'en' ? ['light'] : [])]) {
    const tag = `${phone ? 'phone' : 'computer'}-${lang}${scheme === 'light' ? '-light' : ''}`, he = lang === 'he';
    const ctx = await browser.newContext({ baseURL: url, serviceWorkers: 'block', locale: he ? 'he-IL' : 'en-US', colorScheme: scheme, ...(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 900 } }) });
    const page = await ctx.newPage(), errs = errors(page), asked = []; page.on('request', r => asked.push(r.url()));
    const st = () => page.evaluate(() => window.__game()), tap = async s => { await page.click(s); await page.waitForTimeout(350); return st(); };
    await page.goto(`${url}/game.html#g=${pack(GAME)}`); await page.waitForFunction(() => window.__game && window.__game().n && document.querySelectorAll('.board svg [data-piece]').length === 32, null, { timeout: 15000 });
    await page.waitForTimeout(500);
    const t = await page.evaluate(() => ({ text: document.body.innerText, who: [...document.querySelectorAll('.gwho')].map(x => x.innerText.replace(/\s+/g, ' ').trim()), dir: getComputedStyle(document.body).direction, rtl: document.documentElement.classList.contains('rtl'), title: document.title, btn: Math.min(...[...document.querySelectorAll('.nav button')].map(b => b.getBoundingClientRect().height)), below: document.querySelector('.nav').getBoundingClientRect().bottom <= innerHeight }));
    check(`${tag}: the players, ratings and points, the sharer (Black) at the bottom`, /club_player_white.*1710.*0/.test(t.who[0]) && /black-player.*1698.*1/.test(t.who[1]), JSON.stringify(t.who));
    check(`${tag}: the title has the names; the words are in the phone's language`, /club_player_white/.test(t.title) && t.rtl === he && /[֐-׿]/.test(t.text) === he, t.text.slice(0, 200));
    check(`${tag}: nothing about signing in, and the app itself, the engine and the database are never asked for`, !/sign in|התחבר/i.test(t.text) && !asked.some(u => /js\/app\.js|firebase|\/engine\/|firestore/.test(u)), asked.filter(u => /app\.js|fire|engine/.test(u)).join(' '));
    check(`${tag}: the buttons are 44 px or more and on the first screen; no sideways scroll`, t.btn >= 44 && t.below && (await noHorizontalScroll(page)).ok, JSON.stringify([t.btn, t.below]));
    check(`${tag}: every file letter is inside its own square, in Hebrew too`, await page.evaluate(() => { const sq = {}; for (const r of document.querySelectorAll('.board .square[data-square$="8"]')) sq[r.dataset.square[0]] = r.getBoundingClientRect(); const l = [...document.querySelectorAll('.board .coordinate.file, .board .coordinates text')].filter(t => /^[a-h]$/.test(t.textContent)); return l.length === 8 && l.every(t => { const b = t.getBoundingClientRect(), q = sq[t.textContent]; return b.left >= q.left - 1 && b.right <= q.right + 1; }); }));
    let s = await tap('#nextm'); check(`${tag}: ▶ plays the first move`, s.cur === 1 && s.fen === G.fens[1], JSON.stringify(s));
    s = await tap('.gmove[data-p="10"]'); check(`${tag}: a tap on a move goes there, and its label is said`, s.cur === 10 && s.fen === G.fens[10] && (he ? /טעות גסה/ : /Blunder/).test(await page.innerText('.gsay')), JSON.stringify(s));
    await shot(page, `gamelink-${tag}`);
    s = await tap('#last'); check(`${tag}: ▶| is the final position, ▶ is off, the page did not scroll`, s.cur === SAN.length && s.fen === G.fens.at(-1) && await page.isDisabled('#nextm') && await page.evaluate(() => scrollY) === 0, JSON.stringify(s));
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(300); s = await st(); check(`${tag}: the left arrow key goes back`, s.cur === SAN.length - 1);
    s = await tap('#flip'); check(`${tag}: Flip turns the board and the names`, s.flip === false && s.cur === SAN.length - 1 && /black-player/.test(await page.innerText('.gwho')), JSON.stringify(s));
    for (let i = 0; i < 6; i++) await page.click('#prev'); await page.waitForTimeout(500); s = await st();
    check(`${tag}: fast taps end on the right position, on the board too`, s.cur === SAN.length - 7 && await page.evaluate(f => { const n = f.split(' ')[0].replace(/[\d/]/g, '').length; return document.querySelectorAll('.board svg [data-piece]').length === n; }, G.fens[SAN.length - 7]), JSON.stringify(s));
    check(`${tag}: Analyze on Lichess carries the moves`, decodeURIComponent(await page.getAttribute('#li', 'href')).includes('1. e4 e5 2. Nf3'));
    const own = await page.evaluate(() => { const a = document.querySelectorAll('#own'), r = a[0] && a[0].getBoundingClientRect(); return a[0] && [a.length, a[0].getAttribute('href'), a[0].textContent, Math.round(r.height)]; });
    check(`${tag}: one quiet link to the app, 44 px`, !!own && own[0] === 1 && own[1] === './' && own[2] === (he ? 'סקור את המשחקים שלך' : 'Review your own games') && own[3] >= 44, JSON.stringify(own));
    await page.evaluate(h => { location.hash = h; }, 'g=' + pack(GAME).slice(0, 60)); await page.waitForTimeout(300);
    check(`${tag}: a cut link says it does not open`, (he ? /הקישור לא נפתח/ : /does not open/).test(await page.innerText('#game')) && !(await page.$('.board')));
    await page.evaluate(h => { location.hash = h; }, 'g=' + pack({ ...GAME, white: '<img src=x onerror=window.__bad=1>', opening: '<b>x</b>', labels: null })); await page.waitForTimeout(500);
    check(`${tag}: a name with HTML in it is only text; a second link opens in the same tab`, (await page.innerText('.gwho')).includes('<img') && !(await page.evaluate(() => window.__bad)) && !(await page.$('#game img')));
    check(`${tag}: no errors`, errs.list.length === 0, errs.list.join(' | ')); await ctx.close();
  }
  await analysis({ url, browser, check });
  await trying({ url, browser, check });
  await blocked({ url, browser, check });
  return fails;
}

// a seed game with its analysis that has a punished blunder and something to show: the first one that does
function analysed() {
  const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
  for (const g of seed) {
    if (g.san.length < 40 || g.san.length > 80 || !g.ev) continue;
    const a = gameAna(g), c = new Chess(); for (const san of g.san.slice(0, 8)) c.move(san);
    const m = c.move(c.moves().find(s => s !== g.san[8])), side = { at: 8, moves: [{ uci: m.from + m.to + (m.promotion || ''), san: m.san, fen: c.fen(), lab: { label: 'good' } }] };
    const withSide = gameAna(g, { vars: [side] });
    const o = read(pack({ white: 'A', black: 'B', san: g.san, labels: a.labels, ana: a.ana })), F = { fens: o.fens, san: o.san, uci: o.uci, labels: o.labels, best: o.ana.best, reply: o.ana.reply };
    const told = g.san.map((_, i) => (moveFacts(F, i).allows ? i + 1 : 0)).filter(Boolean);
    const keys = a.labels.map((l, i) => (['mistake', 'miss', 'blunder', 'great', 'brilliant'].includes(l) ? i + 1 : 0)).filter(Boolean);
    const p = told.find(p => keys.includes(p) && F.best[p - 1]);
    if (p && keys.length >= 3) return { g, a: withSide, F, keys, p };
  }
  throw new Error('no seed game fits');
}

async function analysis({ url, browser, check }) {
  const { g, a, F, keys, p } = analysed(), acc = accuracy(g, { labels: labelGame(g) });
  const headers = [['White', 'club_player_white'], ['Black', 'black-player'], ['WhiteElo', '1710'], ['BlackElo', '1698'], ['Date', '2026.12.21'], ['Opening', 'C54 Italian Game: Classical Variation'], ['Result', g.result === 'win' ? (g.color === 'w' ? '1-0' : '0-1') : g.result === 'draw' ? '1/2-1/2' : g.color === 'w' ? '0-1' : '1-0']];
  const link = gameLink({ headers, san: g.san, flip: g.color === 'b', labels: a.labels, ana: a.ana }, url + '/');
  const views = { phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, small: { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, computer: { viewport: { width: 1280, height: 800 } }, wide: { viewport: { width: 3440, height: 1440 } } };
  for (const [view, lang, scheme] of (process.env.CT_ONLY ? [process.env.CT_ONLY.split('-')] : [['phone', 'en', 'dark'], ['phone', 'en', 'light'], ['phone', 'he', 'dark'], ['phone', 'he', 'light'], ['small', 'en', 'dark'], ['small', 'he', 'light'], ['computer', 'en', 'dark'], ['computer', 'en', 'light'], ['computer', 'he', 'dark'], ['wide', 'en', 'light'], ['wide', 'he', 'dark']])) {
    const tag = `view-${view}-${lang}-${scheme}`, he = lang === 'he', narrow = view === 'phone' || view === 'small';
    const ctx = await browser.newContext({ serviceWorkers: 'block', locale: he ? 'he-IL' : 'en-US', colorScheme: scheme, ...views[view] });
    await ctx.route(/api\.chess\.com|lichess\.org/, r => r.abort());
    const page = await ctx.newPage(), errs = errors(page), asked = []; page.on('request', r => asked.push(r.url()));
    const st = () => page.evaluate(() => window.__game()), wait = () => page.waitForTimeout(450), tap = async s => { await page.click(s); await wait(); return st(); };
    const text = s => page.evaluate(q => document.querySelector(q)?.innerText.replace(/\s+/g, ' ').trim() || '', s);
    const bar = () => page.evaluate(() => { const vis = e => e.getClientRects().length > 0; const b = [...document.querySelectorAll('.gacts button')].filter(vis); const ok = e => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0; };
      return { n: b.length, main: b.filter(x => !x.className).length, on: b.every(ok), h: Math.min(44, ...b.map(x => x.getBoundingClientRect().height)), cut: b.some(x => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1) }; });
    const layout = async name => {
      const b = await bar(); check(`${tag} ${name}: the buttons are on the screen, 44 px, not cut, one main and at most one quiet`, b.on && b.h >= 44 && !b.cut && b.main <= 1 && b.n - b.main <= 1, JSON.stringify(b));
      const l = await page.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), cut = [...document.querySelectorAll('.gevn,.gmvlab,.gmvno,.gclk,.gacc b,.gend')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.className);
        const sizes = new Set(); for (const e of document.querySelectorAll('#game *')) { if (!e.getClientRects().length || e.closest('.board,.nav') || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; const k = parseFloat(getComputedStyle(e).fontSize) / (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk-scale')) || 1); sizes.add(Math.round(k)); }
        return { sw: document.documentElement.scrollWidth - document.documentElement.clientWidth, nav: r('.nav').bottom <= innerHeight, board: r('.board').bottom <= innerHeight && r('.board').left >= -1 && r('.board').right <= innerWidth + 1, w: Math.round(r('.board').width), cut, sizes: [...sizes].filter(s => ![14, 17, 20, 28].includes(s)), who: [...document.querySelectorAll('#game *')].filter(e => e.getClientRects().length && !e.closest('.board,.nav') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && Math.round(parseFloat(getComputedStyle(e).fontSize) / (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk-scale')) || 1)) === 16).map(e => `${e.tagName}.${e.className} ${e.textContent.slice(0, 20)}`) }; });
      check(`${tag} ${name}: the board and the buttons under it are on the screen, no sideways scroll, no eval or number cut`, l.sw <= 0 && l.nav && l.board && !l.cut.length, JSON.stringify(l));
      check(`${tag} ${name}: text is 28, 20, 17 or 14`, !l.sizes.length, JSON.stringify([l.sizes, l.who]));
    };
    await page.goto(link); await page.waitForFunction(() => window.__game && window.__game().n && document.querySelectorAll('.board svg [data-piece]').length === 32, null, { timeout: 15000 }); await page.waitForTimeout(600);
    const t = await page.evaluate(() => ({ text: document.body.innerText, title: document.title, rtl: document.documentElement.classList.contains('rtl') }));
    check(`${tag}: how it ended, both accuracies as the review's, the graph with its dots`, (he ? /ניצח|תיקו/ : /won|Draw/).test(await text('.gend')) && (await text('#acc')).includes(acc.w.toFixed(1)) && (await text('#acc')).includes(acc.b.toFixed(1)) && await page.locator('#graph .gdot').count() === keys.length, `${await text('.gsum')}`);
    check(`${tag}: the words are the reader's, nobody is "you"; nothing of signing in; the app, the engine and the database are never asked for`, t.rtl === he && /[א-ת]/.test(t.text) === he && !/\byou\b|sign in|התחבר/i.test(t.text) && !asked.some(u => /js\/app\.js|firebase|\/engine\/|firestore/.test(u)), asked.filter(u => /app\.js|fire|engine/.test(u)).join(' ') || t.text.slice(0, 200));
    await layout('start'); await shot(page, `gameview-${view}-${lang}-${scheme}-start`);
    let s = await tap('#main'); check(`${tag}: Next key moment goes to the first one`, s.cur === keys[0], JSON.stringify(s));
    while (s.cur !== p && s.cur) s = await tap('#main');
    const L = a.labels[p - 1], words = (await text('.gsays'));
    check(`${tag}: on a bad move: its chip, label and eval, the label on the board, what is allowed and the better move`, s.cur === p && (await text('.gchips')).includes(g.san[p - 1]) && await page.locator(`.board .rvbadge[data-label=${L}]`).count() === 1 && await page.locator('.board .rvhl').count() === 2 && await page.locator('.gsaid').count() === sentences(lang, F, p - 1).length && await page.locator('#quiet:visible').count() === 1, `${s.cur} ${p} ${words}`);
    await layout('bad move'); await shot(page, `gameview-${view}-${lang}-${scheme}-bad`);
    if (narrow) check(`${tag}: on the first screen of a phone: the start of what is said`, await page.evaluate(() => document.querySelector('.gsaid').getBoundingClientRect().top + 20 < document.querySelector('.gacts').getBoundingClientRect().top), words);
    s = await tap('#quiet'); check(`${tag}: Show line plays the better move`, !!s.line && s.line.kind === 'best' && s.line.k === 1 && s.fen !== F.fens[p - 1] && s.fen !== F.fens[p] && (await text('#main')) === (he ? 'חזרה למשחק' : 'Back to the game') && await page.locator('#quiet:visible').count() === 0, JSON.stringify(s));
    if (F.best[p - 1].length > 1) { s = await tap('#nextm'); check(`${tag}: ▶ steps along the line`, s.line.k === 2, JSON.stringify(s)); }
    await layout('line'); await shot(page, `gameview-${view}-${lang}-${scheme}-line`);
    s = await tap('#main'); check(`${tag}: Back to the game returns to the move`, !s.line && s.cur === p, JSON.stringify(s));
    s = await tap('#proof'); check(`${tag}: a tap on what follows plays the reply`, !!s.line && s.line.kind === 'reply' && s.line.k === 1, JSON.stringify(s));
    await page.keyboard.press('Escape'); await wait(); s = await st(); check(`${tag}: Esc returns too`, !s.line && s.cur === p);
    await page.locator('.gvm[data-k="1"]').click(); await wait(); s = await st(); check(`${tag}: a tap on a side line shows it`, !!s.line && s.line.kind === 'side' && await page.locator('.board .rvbadge[data-label=good]').count() === 1, JSON.stringify(s));
    await layout('side line');
    await page.keyboard.press('End'); await wait(); await tap('#main');
    await page.keyboard.press('End'); await wait(); s = await st(); check(`${tag}: End is the last position`, s.cur === g.san.length && s.fen === F.fens.at(-1), JSON.stringify(s));
    await layout('end'); await shot(page, `gameview-${view}-${lang}-${scheme}-end`);
    await page.evaluate(() => { const r = document.querySelector('#graph'); r.scrollIntoView({ block: 'center' }); }); await wait();
    const box = await page.locator('#graph').boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await wait(); s = await st();
    check(`${tag}: a tap on the middle of the graph goes to the middle of the game`, Math.abs(s.cur - g.san.length / 2) <= 2, JSON.stringify(s));
    while (s.cur !== 0) s = await tap('#main');
    check(`${tag}: after the last key moment the main button goes back to the start`, s.cur === 0);
    const rows = await page.locator('.gcounts tbody tr').count(); check(`${tag}: the counts of both players`, rows === TABLE.filter(l => a.labels.includes(l)).length, `${rows}`);
    const was = s.flip; s = await tap('#flip'); check(`${tag}: Flip turns the board`, s.flip === !was);
    await page.evaluate(h => { location.hash = h; }, link.split('#')[1].slice(0, 90)); await wait();
    check(`${tag}: a cut link says it does not open`, (he ? /הקישור לא נפתח/ : /does not open/).test(await page.innerText('#game')) && !(await page.$('.board')));
    const bad = gameLink({ headers: [['White', '<img src=x onerror=window.__bad=1>'], ['Opening', '<b>x</b>'], ['Result', '*']], san: g.san, labels: a.labels, ana: a.ana }, url + '/');
    await page.evaluate(h => { location.hash = h; }, bad.split('#')[1]); await page.waitForTimeout(700);
    check(`${tag}: a name with HTML in it is only text; a second link opens in the same tab`, (await page.locator('.gwho').allInnerTexts()).join(' ').includes('<img') && !(await page.evaluate(() => window.__bad)) && !(await page.$('#game img')));
    await page.goto(link.replace('view.html', 'game.html')); await page.waitForFunction(() => window.__game && window.__game().ana, null, { timeout: 15000 });
    check(`${tag}: game.html opens it too`, await page.locator('.gsum').count() === 1);
    check(`${tag}: no errors`, errs.list.length === 0, errs.list.join(' | ')); await ctx.close();
  }
}

/* ---------- trying moves on the page ---------- */
// a legal move of `fen` (uci) that is none of `not`: the first pawn or piece move that takes nothing, in a fixed order; skip: the n-th such one
const other = (fen, not = [], skip = 0) => new Chess(fen).moves({ verbose: true }).filter(m => !m.captured && !m.promotion && !not.includes(m.from + m.to)).sort((a, b) => (a.lan < b.lan ? -1 : 1))[skip].lan;
const after = (fen, u) => { const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return c.fen(); };
const VIEWS = { phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, small: { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, computer: { viewport: { width: 1280, height: 800 } } };

// a page of the shared game with the ways a reader acts on it
async function reader(browser, opts) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', ...opts });
  await ctx.route(/api\.chess\.com|lichess\.org/, r => r.abort());
  const page = await ctx.newPage(), errs = errors(page), asked = []; page.on('request', r => asked.push(r.url()));
  const phone = !!opts.hasTouch;
  const wait = (ms = 450) => page.waitForTimeout(ms), st = () => page.evaluate(() => window.__game());
  const ready = () => page.waitForFunction(() => window.__game && window.__game().n && document.querySelector('.board svg [data-piece]'), null, { timeout: 15000 }).then(() => wait(500));
  const at = async sq => { await page.evaluate(() => scrollTo(0, 0)); return page.evaluate(q => { const r = document.querySelector(`.board rect[data-square="${q}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sq); };
  const tapSq = async sq => { const p = await at(sq); if (phone) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); await wait(120); };
  const move = async u => { await tapSq(u.slice(0, 2)); await tapSq(u.slice(2, 4)); await wait(); return st(); };
  // a real drag: a finger (the browser's own touch events) or the mouse
  const drag = async u => {
    const a = await at(u.slice(0, 2)), b = await at(u.slice(2, 4)), pts = Array.from({ length: 9 }, (_, i) => ({ x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 }));
    if (phone) {
      const c = await ctx.newCDPSession(page);
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts[0]] });
      for (const q of pts.slice(1)) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [q] }); await wait(30); }
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await c.detach();
    } else { await page.mouse.move(a.x, a.y); await page.mouse.down(); for (const q of pts.slice(1)) { await page.mouse.move(q.x, q.y); await wait(20); } await page.mouse.up(); }
    await wait(); return st();
  };
  const press = async s => { await page.click(s); await wait(); return st(); };
  const text = s => page.evaluate(q => document.querySelector(q)?.innerText.replace(/\s+/g, ' ').trim() || '', s);
  const evalShown = () => page.waitForFunction(() => document.querySelector('.gevn') && !window.__game().busy, null, { timeout: 30000 }).then(() => true, () => false);
  const engineAsked = () => asked.filter(u => /\/engine\//.test(u));
  return { ctx, page, errs, asked, engineAsked, wait, st, ready, tapSq, move, drag, press, text, evalShown };
}
// the buttons of a line: on the screen, 44 px, whole, one main and at most one quiet; nothing sideways; the eval and the tags whole
const inLine = page => page.evaluate(() => {
  const vis = e => e.getClientRects().length > 0, b = [...document.querySelectorAll('.gacts button')].filter(vis);
  return { sw: document.documentElement.scrollWidth - document.documentElement.clientWidth, n: b.length, main: b.filter(x => !x.className).length,
    on: b.every(x => { const r = x.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0; }), h: Math.min(44, ...b.map(x => x.getBoundingClientRect().height)),
    cut: [...b, ...document.querySelectorAll('.gevn,.gmvno,.gtag,.gengine')].filter(e => vis(e) && (e.scrollWidth > e.clientWidth + 1 && e.clientWidth)).map(e => e.className || e.id) };
});

async function trying({ url, browser, check }) {
  const { g, a, F, p } = analysed();
  const headers = [['White', 'club_player_white'], ['Black', 'black-player'], ['Date', '2026.12.21'], ['Result', '*']];
  const full = gameLink({ headers, san: g.san, labels: a.labels, ana: a.ana }, url + '/'), plain = gameLink({ headers, san: g.san, labels: a.labels }, url + '/');
  const runs = process.env.CT_TRY ? [process.env.CT_TRY.split('-')] : ['phone', 'computer'].flatMap(v => ['en', 'he'].flatMap(l => ['dark', 'light'].flatMap(s => ['ana', 'plain'].map(k => [v, l, s, k])))).concat([['small', 'en', 'dark', 'ana'], ['small', 'he', 'light', 'plain']]);
  for (const [view, lang, scheme, kind] of runs) {
    const tag = `try-${view}-${lang}-${scheme}-${kind}`, he = lang === 'he', link = kind === 'ana' ? full : plain, shots = view !== 'small';
    const R = await reader(browser, { ...VIEWS[view], locale: he ? 'he-IL' : 'en-US', colorScheme: scheme }), { page, errs, st, move, drag, press, text, wait } = R;
    await page.goto(link); await R.ready();
    check(`${tag}: opening the page asks for no engine`, !R.engineAsked().length && (await st()).engine === 'off', R.engineAsked().join(' '));
    // the game's own move on the board just steps on
    let s = await move(F.uci[0]); check(`${tag}: the game's own move steps on, no line`, s.cur === 1 && !s.line && !s.own && s.fen === F.fens[1] && !R.engineAsked().length, JSON.stringify(s));
    for (let i = 1; i < 4; i++) s = await move(F.uci[i]);
    if (shots) await shot(page, `share-${tag}-1-before`);
    // another move by tap: a line of the reader's own, and the engine
    const fen4 = F.fens[4], u1 = other(fen4, [F.uci[4].slice(0, 4)], 3), f1 = after(fen4, u1), t0 = Date.now();
    s = await move(u1);
    check(`${tag}: a tap move that is not the game's opens a line of the reader's own`, s.line?.kind === 'own' && s.line.k === 1 && s.line.base === 4 && s.own === 1 && s.fen === f1 && await page.locator('.gvar.own').count() === 1, JSON.stringify(s));
    const got = await R.evalShown(), ms = Date.now() - t0;
    check(`${tag}: the engine answers: an eval chip, the eval bar and the best reply as an arrow`, got && await page.locator('.gboard:not(.noev) .evbar:visible').count() === 1 && await page.locator('.board g.arrow.ar-good').count() === 1 && /^([+-]?\d+\.\d|-?M\d+)$/.test(await text('.gevn')), `${ms} ms ${await text('.gchips')}`);
    const iso = await page.evaluate(() => [self.crossOriginIsolated, typeof SharedArrayBuffer]);
    check(`${tag}: with no isolation headers and no service worker; only the small one-thread engine, no app, no database`, iso[0] === false && iso[1] === 'undefined' && R.engineAsked().every(u => /stockfish-19-lite-single\.(js|wasm)/.test(u)) && !R.asked.some(u => /js\/app\.js|js\/engine\.js|firebase|firestore/.test(u)), JSON.stringify([iso, R.engineAsked()]));
    check(`${tag}: the main button is Back to the game, the quiet one removes the line`, (await text('#main')) === (he ? 'חזרה למשחק' : 'Back to the game') && (await text('#quiet')) === (he ? 'הסר וריאנט' : 'Remove line') && (await text('p.gline')).startsWith(he ? 'וריאנט שנוסה' : 'A line tried on this device') && (await text('.gvar.own .gtag')) === (he ? 'נוסה כאן' : 'Tried here'), await text('.gsays'));
    let b = await inLine(page); check(`${tag}: in a line: buttons on the screen, 44 px, whole; no sideways scroll; nothing cut`, b.sw <= 0 && b.on && b.h >= 44 && b.main === 1 && b.n === 2 && !b.cut.length, JSON.stringify(b));
    if (shots) { await page.evaluate(() => scrollTo(0, 0)); await shot(page, `share-${tag}-2-line`); }
    // the other side answers by drag; the page does not scroll under the finger
    const u2 = other(f1, [], 1), f2 = after(f1, u2);
    s = await drag(u2);
    check(`${tag}: a drag goes on with the line, and the page does not scroll`, s.line?.kind === 'own' && s.line.k === 2 && s.own === 1 && s.fen === f2 && await page.evaluate(() => scrollY) === 0, JSON.stringify(s));
    // another move inside the line makes another line
    s = await press('#prev'); check(`${tag}: ◀ steps back in the line`, s.line?.k === 1 && s.fen === f1, JSON.stringify(s));
    const u3 = other(f1, [u2.slice(0, 4)], 4); s = await move(u3);
    check(`${tag}: another move inside a line makes another line`, s.own === 2 && s.line.k === 2 && s.fen === after(f1, u3) && await page.locator('.gvar.own').count() === 2, JSON.stringify(s));
    await R.evalShown();
    if (shots) { await page.evaluate(() => scrollTo(0, 0)); await shot(page, `share-${tag}-3-inline`); if (kind === 'ana' && view === 'phone') { await page.evaluate(() => document.querySelector('.gvar.own').scrollIntoView({ block: 'center' })); await wait(); await shot(page, `share-${tag}-3-list`); await page.evaluate(() => scrollTo(0, 0)); } }
    s = await press('#prev'); s = await move(u2); check(`${tag}: a move a line already has goes into it`, s.own === 2 && s.line.k === 2 && s.fen === f2, JSON.stringify(s));
    // back to the game
    s = await press('#main'); check(`${tag}: Back to the game returns to the move the line left, and the search stops`, !s.line && s.cur === 4 && s.fen === fen4 && !s.busy, JSON.stringify(s));
    if (shots) { await page.evaluate(() => scrollTo(0, 0)); await shot(page, `share-${tag}-4-back`); }
    // a reload keeps them; nothing of the engine until a line is shown
    R.asked.length = 0; await page.reload(); await R.ready();
    s = await st(); check(`${tag}: after a reload the lines are there, told apart, and no engine is asked for`, s.own === 2 && await page.locator('.gvar.own').count() === 2 && s.cur === 0 && !R.engineAsked().length, JSON.stringify(s));
    await page.locator('.gvar.own').first().locator('.gvm[data-k="2"]').click(); await wait(); s = await st();
    check(`${tag}: a tap on a kept line shows it, with the eval`, s.line?.kind === 'own' && s.line.k === 2 && s.fen === f2 && await R.evalShown(), JSON.stringify(s));
    s = await press('#quiet'); check(`${tag}: Remove takes that line away and goes back`, s.own === 1 && !s.line && s.cur === 4 && await page.locator('.gvar.own').count() === 1, JSON.stringify(s));
    await page.reload(); await R.ready(); s = await st(); check(`${tag}: and it stays away`, s.own === 1, JSON.stringify(s));
    // a sent line and a shown line: the reader's move off them starts a line of the reader's own; they stay as they were
    if (kind === 'ana') {
      const sent = await page.locator('.gvar:not(.own)').innerText();
      await page.locator('.gvar:not(.own) .gvm[data-k="1"]').click(); await wait(); s = await st();
      check(`${tag}: a sent line has no Remove`, s.line?.kind === 'side' && await page.locator('#quiet:visible').count() === 0 && (await text('#main')) === (he ? 'חזרה למשחק' : 'Back to the game'), JSON.stringify(s));
      s = await move(other(s.fen, [], 2));
      check(`${tag}: a move off a sent line is a line of the reader's own with the sent move first`, s.line?.kind === 'own' && s.line.k === 2 && s.line.base === 8 && s.own === 2 && await page.locator('.gvar:not(.own)').innerText() === sent, JSON.stringify(s));
      await press('#main');
      await page.locator(`.gmove[data-p="${p}"]`).click(); await wait(); await press('#quiet'); s = await st(); const bf = s.fen;
      s = await move(other(bf, F.best[p - 1].map(u => u.slice(0, 4)), 1));
      check(`${tag}: a move off a shown line is a line of the reader's own`, s.line?.kind === 'own' && s.line.k === 2 && s.line.base === p - 1 && s.own === 3, JSON.stringify(s));
      await page.keyboard.press('Escape'); await wait(); s = await st(); check(`${tag}: Esc returns`, !s.line && s.cur === p - 1, JSON.stringify(s));
    }
    await page.evaluate(() => scrollTo(0, 0));
    const was = (await st()).fen; s = await press('#flip'); s = await move(other(was, [F.uci[s.cur]?.slice(0, 4) || ''], 0));
    check(`${tag}: on a turned board a move still works`, s.line?.kind === 'own' && s.fen !== was, JSON.stringify(s));
    check(`${tag}: no errors`, errs.list.length === 0, errs.list.join(' | ')); await R.ctx.close();
  }
  await promotion({ url, browser, check });
  await installed({ url, browser, check, link: full, F });
}

async function promotion({ url, browser, check }) {
  const link = gameLink({ headers: [['White', 'A'], ['Black', 'B'], ['Result', '*']], startFen: '7k/P7/8/8/8/8/8/K7 w - - 0 1', san: ['Kb2', 'Kg7'] }, url + '/');
  for (const view of ['phone', 'computer']) {
    const R = await reader(browser, VIEWS[view]), { page, st, wait } = R, tag = `try-promotion-${view}`;
    await page.goto(link); await R.ready();
    await R.tapSq('a7'); await R.tapSq('a8'); await wait();
    let s = await st(); check(`${tag}: a promotion asks for the piece`, !s.line && await page.locator('.promotion-dialog-button-group').count() === 4, JSON.stringify(s));
    const box = await page.locator('.promotion-dialog-button[data-piece="wn"]').boundingBox(); if (view === 'phone') await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await wait(700); s = await st();
    check(`${tag}: the piece asked for is the one in the line, and the engine answers`, s.line?.kind === 'own' && s.fen.startsWith('N6k/') && /a8=N/.test(await R.text('.gvar.own')) && await R.evalShown(), `${s.fen} ${await R.text('.gvar.own')}`);
    await R.press('#main'); await R.tapSq('a7'); await R.tapSq('a8'); await wait(); await page.keyboard.press('ArrowRight'); await wait();
    await page.click('#nextm'); await wait(); s = await st();
    check(`${tag}: a step made while the dialog is open puts it away`, s.cur === 1 && await page.locator('.promotion-dialog-button-group').count() === 0, JSON.stringify(s));
    check(`${tag}: no errors`, R.errs.list.length === 0, R.errs.list.join(' | ')); await R.ctx.close();
  }
}

// the app installed on the device: its service worker adds the isolation headers and serves the engine from its cache
async function installed({ url, browser, check, link, F }) {
  const R = await reader(browser, { ...VIEWS.phone, serviceWorkers: 'allow' }), { page, st } = R;
  await page.goto(`${url}/manifest.json`);
  await page.evaluate(async () => { await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); });
  await page.goto(link); await R.ready();
  const s = await R.move(other(F.fens[0], [F.uci[0].slice(0, 4)], 2));
  check('try-installed: with the app\'s service worker the engine answers too', s.line?.kind === 'own' && await R.evalShown() && await page.evaluate(() => !!navigator.serviceWorker.controller), JSON.stringify(await st()));
  await R.ctx.close();
}

// the engine's files cannot be fetched (no network, a blocker): the board still works and the page says so
async function blocked({ url, browser, check }) {
  const link = gameLink({ headers: [['White', 'A'], ['Black', 'B'], ['Result', '*']], san: SAN }, url + '/'), G = read(link.split('#g=')[1]);
  for (const [what, re, lang] of [['all of it', /\/engine\//, 'en'], ['the wasm', /\.wasm$/, 'he']]) {
    const R = await reader(browser, { ...VIEWS.phone, locale: lang === 'he' ? 'he-IL' : 'en-US' }), { page, st, text } = R, tag = `try-blocked (${what})`;
    await R.ctx.route(re, r => r.abort()); await page.goto(link); await R.ready();
    let s = await R.move(other(G.fens[0], [G.uci[0].slice(0, 4)], 2));
    const said = await page.waitForFunction(() => window.__game().engine === 'failed', null, { timeout: 25000 }).then(() => true, () => false);
    check(`${tag}: the line is there and the page says the engine cannot run`, said && s.line?.kind === 'own' && (await text('.gengine')).startsWith(lang === 'he' ? 'המנוע לא פועל' : 'The engine can’t run'), await text('.gsays'));
    if (what === 'all of it') await shot(page, 'share-try-phone-blocked');
    s = await R.move(other(s.fen, [], 1)); check(`${tag}: the board still works`, s.line?.k === 2 && await page.locator('.gevn').count() === 0, JSON.stringify(s));
    if (what === 'all of it') { await R.ctx.unroute(re); s = await R.move(other(s.fen, [], 1)); check(`${tag}: a later move tries again, and the engine answers once it can be fetched`, s.line?.k === 3 && await R.evalShown(), JSON.stringify(await st())); }
    await R.ctx.close();
  }
}
