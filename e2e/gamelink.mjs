// A shared game's page (game.html, js/gamepage.js), opened the way a friend opens it: a fresh browser that never saw the app, no sign-in, straight at the link.
// Phone and computer, English and Hebrew: the names, the result and the board with the sharer's side at the bottom; the buttons, a tap on a move and the arrow
// keys step through the game; the labels; no sideways scroll; no word of the app's sign-in; a cut link says so; a name with HTML in it stays text.
// A link with the analysis (view.html): how it ended, both accuracies, the graph; on a move the label on the board, the eval, what is said and the better move's
// line; key moments; side lines; the counts; one main and one quiet button; four text sizes; also on a 360x640 phone.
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
    await page.evaluate(h => { location.hash = h; }, 'g=' + pack(GAME).slice(0, 60)); await page.waitForTimeout(300);
    check(`${tag}: a cut link says it does not open`, (he ? /הקישור לא נפתח/ : /does not open/).test(await page.innerText('#game')) && !(await page.$('.board')));
    await page.evaluate(h => { location.hash = h; }, 'g=' + pack({ ...GAME, white: '<img src=x onerror=window.__bad=1>', opening: '<b>x</b>', labels: null })); await page.waitForTimeout(500);
    check(`${tag}: a name with HTML in it is only text; a second link opens in the same tab`, (await page.innerText('.gwho')).includes('<img') && !(await page.evaluate(() => window.__bad)) && !(await page.$('#game img')));
    check(`${tag}: no errors`, errs.list.length === 0, errs.list.join(' | ')); await ctx.close();
  }
  await analysis({ url, browser, check });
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
    s = await tap('#quiet'); check(`${tag}: Show line plays the better move`, !!s.line && s.line.kind === 'best' && s.line.k === 1 && s.fen !== F.fens[p - 1] && s.fen !== F.fens[p] && (await text('#quiet')) === (he ? 'חזרה למשחק' : 'Back to the game'), JSON.stringify(s));
    if (F.best[p - 1].length > 1) { s = await tap('#nextm'); check(`${tag}: ▶ steps along the line`, s.line.k === 2, JSON.stringify(s)); }
    await layout('line'); await shot(page, `gameview-${view}-${lang}-${scheme}-line`);
    s = await tap('#quiet'); check(`${tag}: Back to the game returns to the move`, !s.line && s.cur === p, JSON.stringify(s));
    s = await tap('#proof'); check(`${tag}: a tap on what follows plays the reply`, !!s.line && s.line.kind === 'reply' && s.line.k === 1, JSON.stringify(s));
    await page.keyboard.press('Escape'); await wait(); s = await st(); check(`${tag}: Esc returns too`, !s.line && s.cur === p);
    await page.locator('.gvm[data-k="1"]').click(); await wait(); s = await st(); check(`${tag}: a tap on a side line shows it`, !!s.line && s.line.kind === 'side' && await page.locator('.board .rvbadge[data-label=good]').count() === 1, JSON.stringify(s));
    await layout('side line');
    await page.keyboard.press('End'); await wait(); await tap('#quiet');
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
