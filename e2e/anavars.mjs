// Variations on the analysis board (js/rvlines.js, shared with the game review): the game he opens it with is the main line and a move that is not the
// game's next move opens a variation under the move it replaces, never taking a game move away. Back to the game (button, Esc, Enter), ◀ ▶ and the arrow
// keys step through the line he is on, the × deletes a variation, a free board (no moves) makes its first line the main line and a take-back makes a variation.
// Phone (390) and 3440 wide, English and Hebrew, real touch taps and mouse clicks on the board.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=anavars node e2e/run.mjs   (CT_ONLY=phone-en,3440-he)
// Shots: e2e/shots/anavars-{phone,3440}-{en,he}.png
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, shot, visibleEnglish, opponentNames, seedLook, noHorizontalScroll, tapMore, openRvMore, barClick } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 60000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const playUci = (page, u) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [u.slice(0, 2), u.slice(2, 4)]);
// a real tap (phone) or click (computer) on a square, where it is drawn
const tapSq = async (page, sq, phone) => { const p = await page.evaluate(s => { const q = document.querySelector(`#b rect[data-square="${s}"]`).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, sq); if (phone) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); };
const realMove = async (page, u, phone) => { await tapSq(page, u.slice(0, 2), phone); await sleep(page, 300); await tapSq(page, u.slice(2, 4), phone); };
const clickMid = (page, sel) => page.evaluate(q => document.querySelector(q).click(), sel);
const HE = /[֐-׿]/;
// the board's state: position, the main line's buttons, the variation blocks
const st = page => page.evaluate(() => ({
  fen: window.__tb.fen(), url: location.hash,
  main: [...document.querySelectorAll('#mv > button[data-i]')].map(b => b.textContent.replace(/\s+/g, ' ').trim()),
  cur: document.querySelector('#mv > button.cur')?.dataset.i || null,
  vars: [...document.querySelectorAll('#mv .rvvar')].map(x => ({ vid: x.dataset.vid, text: x.innerText.replace(/\s+/g, ' ').trim(), cur: x.querySelector('.cur')?.textContent.trim() || '', n: x.querySelectorAll('.rvm').length, labels: x.querySelectorAll('.lb').length,
    after: (() => { let p = x.previousElementSibling; while (p && !p.dataset.i) p = p.previousElementSibling; return p ? p.dataset.i : null; })() })),
  back: (() => { const b = document.querySelector('#aback'); return !!b && b.getClientRects().length > 0; })(), backText: document.querySelector('#aback')?.textContent.trim() || '',
  hint: (() => { const h = document.querySelector('#vhint'); return !!h && !h.hidden; })(), coach: document.querySelector('#coach')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 140) || '',
  prev: document.querySelector('#aprev')?.disabled, next: document.querySelector('#anext')?.disabled }));
// the eval bar and number of the board: of which position (data-fen on #evrow), the number, the bar's width, and the position on the board now
const evs = page => page.evaluate(() => { const r = document.querySelector('#evrow'); return { fen: r?.dataset.fen || '', ev: r?.dataset.ev || '', text: document.querySelector('#evt')?.textContent.trim() || '', w: parseFloat(document.querySelector('#evw')?.style.width) || 0, board: window.__tb.fen() }; });
// wait until the eval shown is the one of the position on the board and its search is in
const settle = async (page, ms = 90000) => { await waitFor(page, () => { const r = document.querySelector('#evrow'); return r && r.dataset.ev !== 'pending' && r.dataset.fen === window.__tb.fen(); }, ms); return evs(page); };
// the move that loses the most: a piece (the queen first) put on a square the other side takes it on, not the game's move
const blunderUci = (page, avoid) => page.evaluate(async av => { const { Chess } = await import('./lib/chess.js'); const fen = window.__tb.fen(), V = { q: 9, r: 5, b: 3, n: 3 }; let best = null;
  for (const m of new Chess(fen).moves({ verbose: true })) { if (m.captured || !V[m.piece] || m.from + m.to === av.slice(0, 4)) continue; const c = new Chess(fen); c.move(m.san); if (c.moves({ verbose: true }).some(x => x.to === m.to && x.captured) && (!best || V[m.piece] > V[best.piece])) best = m; }
  return best ? best.from + best.to + (best.promotion || '') : null; }, avoid);
const legalUcis = page => page.evaluate(() => window.__tb.chess.moves({ verbose: true }).map(x => x.from + x.to + (x.promotion || '')));

async function ctx3440(browser, url, lang) {
  const ctx = await browser.newContext({ viewport: { width: 3440, height: 1440 }, colorScheme: 'dark', serviceWorkers: 'block', baseURL: url });
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
  await seedLook(ctx);
  const page = await ctx.newPage();
  return { page, close: () => ctx.close() };
}

export async function anavars({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('anavars: CT_BACKUP is not set'); return 1; }
  const fails = [];
  const check = (dev, name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 300)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, ign = opponentNames();
  for (const [wide, lang] of [[false, 'en'], [true, 'en'], [false, 'he'], [true, 'he']]) {
    const dev = `${wide ? '3440' : 'phone'}-${lang}`, en = lang === 'en', phone = !wide;
    if (only && !only.includes(dev)) continue;
    const { page, close } = wide ? await ctx3440(browser, url, lang) : await launch({ phone: true, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
      const rid = await page.evaluate(() => { const S = window.__ct.S; const g = S.games.find(g => g.ev && g.ev.length > 40 && g.uci.length > 40 && g.ev.slice(0, 30).every(e => e && e.l && e.l.length >= 2)) || S.games[0]; return g.rid; });
      await go(page, 'game-' + rid + '-full', 2500);
      await page.click('#rv-start'); await sleep(page, 1500); await openRvMore(page); // (on a phone the move list is under More)
      await waitFor(page, () => !!window.__ct.review, 10000);
      const info = await page.evaluate(() => { const R = window.__ct.review; return { fens: R.fens, uci: R.g.uci, san: R.g.san, me: R.me }; });
      const N = info.uci.length, P = 20;
      await clickMid(page, `#mv button[data-i="${P}"]`); await sleep(page, 900);
      await tapMore(page, '#analyze');
      const open = await waitFor(page, () => location.hash === '#analysis' && document.querySelectorAll('#mv > button[data-i]').length > 0 && !!window.__tb, 20000);
      await sleep(page, 1200);
      let s = await st(page);

      // 1. the game is the main line, the board is at ply 20
      check(dev, `Analyze here at ply ${P}: the analysis board opens with the whole game (${N} moves) in the list, at move ${P}`, open && s.main.length === N && s.cur === String(P) && s.fen === info.fens[P] && s.vars.length === 0, JSON.stringify({ n: s.main.length, cur: s.cur, vars: s.vars.length }));
      check(dev, 'a hint says a different move on the board tries a variation', s.hint, '');
      // 2. a different move (real tap/click): a variation under the move it replaces, every game move still there
      const legal = await legalUcis(page), alt = legal.find(u => u.slice(0, 4) !== info.uci[P].slice(0, 4) && !/x/.test(u)) || legal.find(u => u.slice(0, 4) !== info.uci[P].slice(0, 4));
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 450);
      await realMove(page, alt, phone);
      const opened = await waitFor(page, () => document.querySelectorAll('#mv .rvvar').length === 1, 20000);
      await sleep(page, 700); s = await st(page);
      check(dev, 'a move that is not the game\'s opens a variation: the game\'s later moves are all still in the list, in order', opened && s.main.length === N && s.main.slice(P).every((t, i) => t.includes(info.san[P + i].replace(/[+#]/g, ''))) && s.vars.length === 1, JSON.stringify({ n: s.main.length, vars: s.vars.length }));
      check(dev, `the variation sits under move ${P + 1} (the move it replaces), in brackets, numbered 11. (White to move), with a ×; the Back to the game button shows`, s.vars[0].after === String(P + 1) && /^\(\s*11\.\S+/.test(s.vars[0].text) && /\)\s*×$/.test(s.vars[0].text) && s.back && s.backText.length > 0, JSON.stringify({ v: s.vars[0], back: s.back }));
      check(dev, 'the main line\'s own moves are not marked as current while he is in the variation', s.cur === null, s.cur);
      const lab = await waitFor(page, () => document.querySelectorAll('#mv .rvvar .lb').length >= 1 && document.querySelector('#b .rvbadge'), 90000);
      s = await st(page);
      check(dev, 'the engine labels the move: icon in the variation, badge on the board, the coach talks about it', lab && s.vars[0].labels === 1 && s.coach.length > 3, JSON.stringify({ l: s.vars[0].labels, coach: s.coach }));
      if (!en) { const e = await visibleEnglish(page, ign); check(dev, 'no English on the analysis board with a variation', e.length === 0, e.slice(0, 5).join(' | ')); check(dev, 'the button says "Back to the game" in Hebrew', HE.test(s.backText) && /משחק/.test(s.backText), s.backText); }
      // 3. two more moves, one of them by a real tap
      const u1 = await page.evaluate(() => { const m = window.__tb.chess.moves({ verbose: true }); const q = m.find(x => x.piece === 'n' && !x.captured) || m.find(x => x.piece === 'p') || m[0]; return q.from + q.to + (q.promotion || ''); });
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 450);
      await realMove(page, u1, phone); await sleep(page, 900);
      const u2 = await page.evaluate(() => { const m = window.__tb.chess.moves({ verbose: true }); const q = m.find(x => x.piece === 'p' && !x.captured) || m[0]; return q.from + q.to + (q.promotion || ''); });
      await playUci(page, u2); await sleep(page, 900); s = await st(page);
      check(dev, 'two more moves go on in the same variation: 3 moves, the last one shown, the game still whole', s.vars.length === 1 && s.vars[0].n === 3 && s.vars[0].cur !== '' && s.main.length === N && /^\(\s*11\.\S+\s+\S+\s+12\.\S+/.test(s.vars[0].text), JSON.stringify({ v: s.vars[0], n: s.main.length }));
      // 4. step inside the variation
      await page.click('#aprev'); await sleep(page, 500); const a = await st(page);
      await page.click('#aprev'); await sleep(page, 500); const b = await st(page);
      await page.click('#anext'); await sleep(page, 500); const c = await st(page);
      check(dev, '◀ ◀ ▶ step inside the variation (3 -> 2 -> 1 -> 2) and the marked move follows', a.vars[0].cur !== s.vars[0].cur && a.vars[0].cur !== b.vars[0].cur && c.vars[0].cur === a.vars[0].cur && a.fen !== b.fen && b.fen !== c.fen && c.back, JSON.stringify([s.vars[0].cur, a.vars[0].cur, b.vars[0].cur, c.vars[0].cur]));
      if (!phone) { await page.keyboard.press('ArrowRight'); await sleep(page, 500); const k1 = await st(page); await page.keyboard.press('ArrowLeft'); await sleep(page, 500); const k2 = await st(page);
        check(dev, 'the arrow keys step through the variation', k1.vars[0].cur === s.vars[0].cur && k2.vars[0].cur === c.vars[0].cur, JSON.stringify([k1.vars[0].cur, k2.vars[0].cur])); }
      await clickMid(page, '#mv .rvvar button[data-v$=":2"]'); await sleep(page, 800); s = await st(page);
      check(dev, 'a tap on a move of the variation jumps to it', s.vars[0].cur !== '' && /\d/.test(s.vars[0].cur) && s.back, JSON.stringify(s.vars[0]));
      // a tap on a move of the game (after the branch) leaves the variation and shows that game move
      await clickMid(page, `#mv > button[data-i="${P + 5}"]`); await sleep(page, 800); let m5 = await st(page);
      check(dev, `a tap on game move ${P + 5} jumps there on the main line (the variation is kept, no Back button)`, m5.cur === String(P + 5) && m5.fen === info.fens[P + 5] && m5.vars.length === 1 && !m5.back, JSON.stringify({ cur: m5.cur, back: m5.back }));
      await clickMid(page, '#mv .rvvar button[data-v$=":3"]'); await sleep(page, 800);
      // the screen with the board in view, for the shot
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 500);
      if (phone) { await page.evaluate(() => { const v = document.querySelector('#mv .rvvar'); v.scrollIntoView({ block: 'center' }); }); await sleep(page, 400); }
      await shot(page, `anavars-${wide ? '3440' : 'phone'}-${lang}`);
      if (phone) { const h = await noHorizontalScroll(page); check(dev, 'no horizontal scroll with a variation', h.ok, `${h.scrollWidth}>${h.clientWidth}`); }
      // 5. Back to the game: the branch point on the main line
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 400);
      await page.tap ? await (phone ? page.tap("#aback") : page.click("#aback")) : 0; await sleep(page, 900); s = await st(page);
      check(dev, '"Back to the game" returns to move 20 on the main line: the position, the marked move, the whole game, the variation kept', s.fen === info.fens[P] && s.cur === String(P) && !s.back && s.main.length === N && s.vars.length === 1 && s.vars[0].cur === '', JSON.stringify({ cur: s.cur, back: s.back, n: s.main.length }));
      // the game's own move at the branch point just steps on (no new variation)
      await playUci(page, info.uci[P]); await sleep(page, 900); s = await st(page);
      check(dev, 'the same move as the game steps forward: move 21, no new variation', s.cur === String(P + 1) && s.vars.length === 1 && s.main.length === N, JSON.stringify({ cur: s.cur, vars: s.vars.length }));
      // the same variation move again steps into it (no second variation)
      await clickMid(page, '#mv > button[data-i="20"]'); await sleep(page, 700);
      await playUci(page, alt); await sleep(page, 900); s = await st(page);
      check(dev, 'playing the variation\'s first move again steps into it (still one variation)', s.vars.length === 1 && s.back && /^\d/.test(s.vars[0].cur) || (s.vars.length === 1 && s.back), JSON.stringify({ vars: s.vars.length, back: s.back }));
      // Esc and Enter (a computer): out of the variation, not out of the board
      if (!phone) {
        await page.keyboard.press('Escape'); await sleep(page, 800); s = await st(page);
        check(dev, 'Esc goes back to the game from a variation (not out of the board)', !s.back && s.cur === String(P) && s.url === '#analysis', JSON.stringify({ cur: s.cur, back: s.back, url: s.url }));
        await clickMid(page, '#mv .rvvar button[data-v$=":2"]'); await sleep(page, 800);
        await page.keyboard.press('Enter'); await sleep(page, 800); s = await st(page);
        check(dev, 'Enter goes back to the game from a variation', !s.back && s.cur === String(P) && s.url === '#analysis', JSON.stringify({ cur: s.cur, back: s.back }));
      }
      // 6. a second variation at the same move (a different 2nd move inside the first)
      await clickMid(page, '#mv .rvvar button[data-v$=":2"]'); await sleep(page, 800);
      const fen2 = await page.evaluate(() => window.__tb.fen().split(' ').slice(0, 4).join(' '));
      await clickMid(page, '#mv .rvvar button[data-v$=":1"]'); await sleep(page, 800);
      const other = await page.evaluate(async f2 => { const { Chess } = await import('./lib/chess.js'); const fen = window.__tb.fen(); for (const m of new Chess(fen).moves({ verbose: true })) { const c = new Chess(fen); c.move(m.san); if (c.fen().split(' ').slice(0, 4).join(' ') !== f2) return m.from + m.to + (m.promotion || ''); } return null; }, fen2);
      await playUci(page, other); await sleep(page, 900); s = await st(page);
      check(dev, 'a different move inside a variation makes a second variation under the same game move; the first is untouched', s.vars.length === 2 && s.vars.every(v => v.after === String(P + 1)) && s.vars[0].n === 3 && s.main.length === N, JSON.stringify({ vars: s.vars.map(v => v.text) }));
      await clickMid(page, '#aback'); await sleep(page, 700);
      await page.evaluate(() => history.back()); await sleep(page, 1800);
      const gone = await page.evaluate(() => location.hash);
      await page.click('#rv-start').catch(() => {}); await sleep(page, 900); await openRvMore(page); // (on a phone the move list is under More)
      await clickMid(page, `#mv button[data-i="${P}"]`).catch(() => {}); await sleep(page, 700);
      await tapMore(page, '#analyze'); await waitFor(page, () => location.hash === '#analysis' && document.querySelectorAll('#mv > button[data-i]').length > 0, 20000); await sleep(page, 1200); s = await st(page);
      check(dev, 'the variations are kept for the game: back in the review and onto the analysis board again they are still there', /game-/.test(gone) && s.vars.length === 2 && s.main.length === N, JSON.stringify({ gone, vars: s.vars.length }));
      // 7. delete (×): the variation under him goes, the game is whole
      await clickMid(page, '#mv .rvvar[data-vid] .rvm'); await sleep(page, 700);
      await clickMid(page, '#mv .rvvar .rvx'); await sleep(page, 700); s = await st(page);
      check(dev, 'the × deletes a variation: one left, he is back on the game, every game move there', s.vars.length === 1 && !s.back && s.main.length === N, JSON.stringify({ vars: s.vars.length, back: s.back }));
      await clickMid(page, '#mv .rvvar .rvx'); await sleep(page, 700); s = await st(page);
      check(dev, 'delete the other: none left, the game is whole, the hint is back', s.vars.length === 0 && s.main.length === N && s.hint, JSON.stringify({ vars: s.vars.length, n: s.main.length, hint: s.hint }));
      if (!en) { const e = await visibleEnglish(page, ign); check(dev, 'no English on the board after deleting', e.length === 0, e.slice(0, 5).join(' | ')); }

      // 8. free analysis: the first line is the main line; a take-back and another move is a variation
      const startBoard = async () => { await page.click('#apos'); await sleep(page, 400); await page.click('#pstart'); await sleep(page, 200); await page.click('#pset'); await sleep(page, 900); };
      await go(page, 'today', 900); await go(page, 'analysis', 1800); await waitFor(page, () => !!window.__tb && document.querySelector('#b rect[data-square="e2"]'), 10000);
      s = await st(page);
      check(dev, 'the plain board is the one he left: the game, with the variations deleted on it gone', s.main.length === N && s.vars.length === 0, JSON.stringify({ n: s.main.length, N, vars: s.vars.length }));
      await page.evaluate(() => window.scrollTo(0, 0)); await startBoard(); s = await st(page);
      check(dev, 'Set up position, Start position, Analyse: a fresh board', s.main.length === 0 && s.vars.length === 0 && s.fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/'), JSON.stringify({ main: s.main, fen: s.fen }));
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 400);
      for (const u of ['e2e4', 'e7e5', 'g1f3']) { await realMove(page, u, phone); await sleep(page, 700); }
      s = await st(page);
      check(dev, 'free analysis: the first line he plays is the main line (e4 e5 Nf3)', s.main.length === 3 && s.vars.length === 0 && s.cur === '3', JSON.stringify({ main: s.main, vars: s.vars.length }));
      await page.click('#aprev'); await sleep(page, 400); await page.click('#aprev'); await sleep(page, 400);
      await realMove(page, 'c7c5', phone); await sleep(page, 1200); s = await st(page);
      check(dev, 'take back two moves and play another: the first line is kept, the new one is a variation (no overwrite)', s.main.length === 3 && s.vars.length === 1 && /^\(\s*1\.\.\.c5/.test(s.vars[0].text) && s.vars[0].after === '2' && s.back, JSON.stringify({ main: s.main, vars: s.vars.map(v => v.text) }));
      check(dev, 'both lines exist: e5 Nf3 in the main line, c5 in the variation', s.main.join('|').includes('e5') && s.main.join('|').includes('Nf3') && s.vars[0].text.includes('c5'), JSON.stringify(s.main));
      if (en) check(dev, 'the button on a free board says "Back to the main line"', /main line/.test(s.backText), s.backText); else check(dev, 'the button on a free board is in Hebrew', HE.test(s.backText) && /ראשי/.test(s.backText), s.backText);
      await page.click('#aback'); await sleep(page, 700); s = await st(page);
      check(dev, 'back to the main line: after 1.e4, the whole main line still there', s.cur === '1' && s.main.length === 3 && !s.back, JSON.stringify({ cur: s.cur, n: s.main.length }));
      await page.click('#anext'); await sleep(page, 500); s = await st(page);
      check(dev, '▶ goes on along the main line (e5)', s.cur === '2', s.cur);
      await clickMid(page, '#mv .rvvar .rvx'); await sleep(page, 600); s = await st(page);
      check(dev, 'delete the free variation: the main line stays', s.vars.length === 0 && s.main.length === 3, JSON.stringify({ n: s.main.length }));
      // 8b. the board is kept: left and opened again, and after a reload, with its variation and the move he was on; a position from another screen is not
      // kept until he plays on it
      await page.click('#aprev'); await sleep(page, 400); await realMove(page, 'b8c6', phone); await sleep(page, 700); await clickMid(page, '#aflip'); await sleep(page, 500);
      const left = await st(page), shape = x => JSON.stringify([x.fen, x.main.length, x.vars.map(v => [v.after, v.n, v.cur])]);
      const bottom = () => page.evaluate(() => document.querySelector('#b rect[data-square="a1"]').getBoundingClientRect().top > document.querySelector('#b rect[data-square="a8"]').getBoundingClientRect().top);
      check(dev, 'there is a main line, a variation and a flipped board to keep', left.main.length === 3 && left.vars.length === 1 && !(await bottom()), shape(left));
      await go(page, 'today', 900); await go(page, 'analysis', 1800); s = await st(page);
      check(dev, 'left and opened again: the same main line, variation, move and side of the board', shape(s) === shape(left) && !(await bottom()), shape(s) + ' / ' + shape(left));
      await page.reload(); await waitFor(page, () => !!window.__tb && document.querySelectorAll('#mv > button[data-i]').length > 0, 30000); await sleep(page, 900); s = await st(page);
      check(dev, 'and after a reload', shape(s) === shape(left) && !(await bottom()), shape(s) + ' / ' + shape(left));
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `anavars-kept-${wide ? '3440' : 'phone'}-${lang}`);
      const given = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
      const hand = async () => { await go(page, 'today', 900); await page.evaluate(f => { window.__ct.S.analysisFen = f; location.hash = 'analysis'; }, given); await sleep(page, 1800); };
      await hand(); s = await st(page);
      check(dev, 'a position handed over by another screen opens that position', s.fen === given && s.main.length === 0, s.fen);
      await go(page, 'today', 900); await go(page, 'analysis', 1800); s = await st(page);
      check(dev, 'nothing played on it: the plain board is still the one he left', shape(s) === shape(left), shape(s));
      await hand(); await realMove(page, 'g7g6', phone); await sleep(page, 900);
      await go(page, 'today', 900); await go(page, 'analysis', 1800); s = await st(page);
      check(dev, 'a move played on it: now it is the board he left', s.main.length === 1 && s.fen.startsWith('r1bqkbnr/pppp1p1p/2n3p1/'), shape(s));
      // Start position on a board that already stands on it (stepped back to the start) is fresh too
      await page.evaluate(() => window.scrollTo(0, 0)); await startBoard(); await realMove(page, 'd2d4', phone); await sleep(page, 700); await page.click('#aprev'); await sleep(page, 400);
      await startBoard(); s = await st(page);
      check(dev, 'back at the start position, Start position and Analyse still clears the moves', s.main.length === 0 && s.vars.length === 0, JSON.stringify(s.main));
      // ⚙, New board: from inside a variation too, and it stays fresh
      await startBoard();
      for (const u of ['e2e4', 'e7e5']) { await realMove(page, u, phone); await sleep(page, 700); }
      await page.click('#aprev'); await sleep(page, 400); await realMove(page, 'c7c5', phone); await sleep(page, 700);
      await barClick(page, '.topbar .aopt', { tap: phone }); await sleep(page, 400); await page.click('#anew'); await sleep(page, 900);
      await go(page, 'today', 900); await go(page, 'analysis', 1800); s = await st(page);
      check(dev, '⚙, New board clears the board from inside a variation, and it stays cleared', s.main.length === 0 && s.vars.length === 0 && !s.back && s.fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/'), shape(s));
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 400);
      for (const u of ['e2e4', 'e7e5', 'g1f3']) { await realMove(page, u, phone); await sleep(page, 700); }
      if (phone) { // the Engine: line and the button open the same three lines, and the button says so
        await waitFor(page, () => !!document.querySelector('#lines.one [data-l="0"]'));
        await page.evaluate(() => document.querySelector('#lines [data-l="0"]').click()); await waitFor(page, () => document.querySelectorAll('#lines [data-l]').length > 1);
        const label = await page.textContent('#morel');
        check(dev, 'a tap on the Engine: line opens the lines and the button offers one line', en ? label === 'Show one line' : /אחד|אחת/.test(label), label);
      }
      await loadBackup(page, backup); // (the reload above emptied the memory store)
      // 9. the eval follows the position on the board (English; Or, 2026-12-20): stepping into a variation never leaves the branch point's number on the bar
      if (en) {
        await go(page, 'game-' + rid + '-full', 2500); await page.click('#rv-start').catch(() => {}); await sleep(page, 1200); await openRvMore(page); // (on a phone the move list is under More)
        await clickMid(page, `#mv button[data-i="${P}"]`); await sleep(page, 700);
        await tapMore(page, '#analyze'); await waitFor(page, () => location.hash === '#analysis' && document.querySelectorAll('#mv > button[data-i]').length > 0, 20000); await sleep(page, 1200);
        const seen = new Map(); // fen -> the number it settled on
        const gameEv = await settle(page); seen.set(gameEv.board, gameEv.text);
        check(dev, 'the game position at move 20 shows its own eval (a number on a bar, tagged with its position)', gameEv.ev === 'ready' && gameEv.fen === info.fens[P] && gameEv.text !== '…' && /[+-]\d|M\d|Equal/i.test(gameEv.text), JSON.stringify(gameEv));
        const bl = await blunderUci(page, info.uci[P]);
        check(dev, 'a blunder (a piece hung) is found to play as the variation', !!bl, String(bl));
        if (bl) {
          await playUci(page, bl);
          const e0 = await evs(page); // at once: this position's, never the branch point's
          await sleep(page, 300); const e1 = await evs(page);
          check(dev, 'stepping into the variation: at once the bar is of the new position (not the game position), and shows "…" or its own number, never move 20\'s', e0.fen !== gameEv.fen && e0.fen !== info.fens[P] && (e0.text === '…' || e0.ev === 'ready') && !(e0.text === gameEv.text && e0.ev === 'pending'), JSON.stringify({ e0, e1 }));
          const vEv = await settle(page); seen.set(vEv.board, vEv.text);
          check(dev, 'the variation\'s position shows its own eval: it is not the number of move 20, and the bar moved a long way', vEv.ev === 'ready' && vEv.fen === vEv.board && vEv.text !== gameEv.text && Math.abs(vEv.w - gameEv.w) >= 8, JSON.stringify({ gameEv, vEv }));
          for (let i = 0; i < 2; i++) { const u = await page.evaluate(() => { const m = window.__tb.chess.moves({ verbose: true }); const q = m.find(x => x.piece === 'p') || m[0]; return q.from + q.to + (q.promotion || ''); }); await playUci(page, u); const x = await settle(page); seen.set(x.board, x.text); }
          const fens = [...seen.keys()];
          // back to the game line: the game position's own number
          await page.evaluate(() => document.querySelector('#aback').click());
          const g0 = await evs(page); const g1 = await settle(page);
          check(dev, 'back to the game: the bar is of the game position at once, and settles on its number, not the variation\'s', g0.fen === info.fens[P] && g1.fen === info.fens[P] && g1.text === gameEv.text && Math.abs(g1.w - gameEv.w) < 1.5 && g1.text !== vEv.text, JSON.stringify({ g0, g1, gameEv, vEv }));
          // ◀ ▶ one at a time through the variation: every position shows its own number
          await clickMid(page, '#mv .rvvar button[data-v$=":1"]'); await sleep(page, 500);
          let ok = true, bad = '';
          for (const k of [2, 3, 2, 1]) {
            await clickMid(page, `#mv .rvvar button[data-v$=":${k}"]`); const a = await evs(page); const x = await settle(page);
            const want = seen.get(x.board); if (!(x.fen === x.board && want === x.text && (a.text === '…' || a.text === want || a.fen !== x.board))) { ok = false; bad += JSON.stringify({ k, a, x, want }); }
          }
          check(dev, 'stepping to each move of the variation: its own number (the one it settled on before), never the one of the move before', ok, bad);
          // rapid ◀ ▶ (no waiting): the final shown value is the final position's
          await clickMid(page, '#mv .rvvar button[data-v$=":3"]'); await settle(page);
          await page.evaluate(() => { for (const id of ['aprev', 'anext', 'aprev', 'aprev', 'anext', 'aprev', 'anext', 'anext', 'aprev']) document.querySelector('#' + id).click(); });
          for (let i = 0; i < 4; i++) { await page.click('#aprev').catch(() => {}); await sleep(page, 25); await page.click('#anext').catch(() => {}); await sleep(page, 25); }
          await page.click('#aprev').catch(() => {});
          await sleep(page, 150); const r0 = await evs(page);
          const r1 = await settle(page); await sleep(page, 1500); const r2 = await evs(page);
          check(dev, 'rapid ◀ ▶ through the variation: when it settles the bar and number are the final position\'s, tagged with its position, and stay so', r1.fen === r1.board && r2.fen === r2.board && r2.board === r1.board && r2.text === r1.text && (seen.get(r1.board) === undefined || seen.get(r1.board) === r2.text) && (r0.fen === r0.board || r0.text === '…' || r0.ev !== 'ready'), JSON.stringify({ r0, r1, r2, want: seen.get(r1.board), n: fens.length }));
          check(dev, 'the lines panel and the number are of the same position (the top line is a move there)', await page.evaluate(async () => { const { Chess } = await import('./lib/chess.js'); const b = document.querySelector('#lines [data-l] b'); if (!b) return true; return new Chess(window.__tb.fen()).moves().includes(b.textContent.trim()); }), '');
        }
      }
      check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    } catch (e) { check(dev, 'the run finished', false, String(e).slice(0, 300)); }
    await close();
  }
  console.log(fails.length ? `\nanavars: ${fails.length} failed` : '\nanavars: all passed');
  for (const f of fails) console.log('  ' + f);
  return fails.length;
}
