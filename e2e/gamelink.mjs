// A shared game's page (game.html, js/gamepage.js), opened the way a friend opens it: a fresh browser that never saw the app, no sign-in, straight at the link.
// Phone and computer, English and Hebrew: the names, the result and the board with the sharer's side at the bottom; the buttons, a tap on a move and the arrow
// keys step through the game; the labels; no sideways scroll; no word of the app's sign-in; a cut link says so; a name with HTML in it stays text.
//   CT_E2E=gamelink npm run e2e      (shots: e2e/shots/gamelink-{phone,computer}-{en,he}.png)
import { pack, read } from '../js/gamelink.js';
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
  return fails;
}
