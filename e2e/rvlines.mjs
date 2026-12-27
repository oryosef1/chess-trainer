// Lines on the game review's board (js/rvlines.js): on the step-through he plays a move that is not the game's, for either side at any ply, and it opens
// a line in the move list under the move it replaces, in brackets, with its own labels from the engine (the coach says "In your line: ..."). He plays on,
// steps through it with ◀ ▶, jumps to a line's move by a tap, goes back to the game (the button, Esc, Enter) and deletes the line. A line on his own mistake
// does not break Retry. Phone (390) and 3440 wide, English and Hebrew.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=rvlines node e2e/run.mjs   (CT_ONLY=phone-en,3440-he)
// Shots: e2e/shots/rvlines-{phone,3440}-{en,he}.png
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, shot, visibleEnglish, opponentNames, seedLook, noHorizontalScroll, clickBand, openRvMore } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 60000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const playUci = (page, u) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [u.slice(0, 2), u.slice(2, 4)]);
// a real tap (phone) or click (computer) on a square of the board, where it is drawn
const tapSq = async (page, sq, phone) => { const p = await page.evaluate(s => { const q = document.querySelector(`#b rect[data-square="${s}"]`).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, sq); if (phone) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); };
const HE = /[֐-׿]/;
// the eval pill and bar of the review: of which position (data-evfen on .rvwrap), its text, and the position on the board now
const evr = page => page.evaluate(() => ({ fen: document.querySelector('.rvwrap')?.dataset.evfen || '', text: (document.querySelector('.evn')?.textContent || '').replace(/[\u2066-\u2069]/g, '').trim(), w: parseFloat(document.querySelector('.rvwrap')?.style.getPropertyValue('--w')) || 0, board: window.__tb.fen() }));
const settleEv = async (page, ms = 90000) => { await waitFor(page, () => { const w = document.querySelector('.rvwrap'), t = (document.querySelector('.evn')?.textContent || '').trim(); return w && w.dataset.evfen === window.__tb.fen() && t && !/…/.test(t); }, ms); return evr(page); };
// a piece put where the other side takes it (the queen first): the move that loses the most
const blunderOf = page => page.evaluate(async () => { const { Chess } = await import('./lib/chess.js'); const fen = window.__tb.fen(), V = { q: 9, r: 5, b: 3, n: 3 }; let best = null;
  for (const m of new Chess(fen).moves({ verbose: true })) { if (m.captured || !V[m.piece]) continue; const c = new Chess(fen); c.move(m.san); if (c.moves({ verbose: true }).some(x => x.to === m.to && x.captured) && (!best || V[m.piece] > V[best.piece])) best = m; }
  return best ? best.from + best.to + (best.promotion || '') : null; });

// a tap on a control in the list (the review's other tests click these by script too: a sticky board covers part of the list on a phone)
const clickMid = (page, sel) => page.evaluate(q => document.querySelector(q).click(), sel);
const st = page => page.evaluate(() => { const R = window.__ct.review, v = R.rv.v(), r = R.retry();
  return { cur: R.cur(), line: R.rv.inLine(), k: R.rv.k(), n: v ? v.moves.length : 0, fen: window.__tb.fen(), input: window.__tb.inputOn, free: !!window.__tb.free, retry: r ? r.state : null, vars: R.rv.count(),
    info: document.querySelector('#moveinfo')?.textContent.trim() || '', coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim() || '',
    badge: document.querySelector('#b .rvbadge')?.dataset.label || null, good: document.querySelectorAll('#b g.arrow.ar-good').length,
    list: [...document.querySelectorAll('#mv .rvvar')].map(x => ({ vid: x.dataset.vid, text: x.innerText.replace(/\s+/g, ' ').trim(), cur: x.querySelector('.cur')?.textContent.trim() || '', labels: [...x.querySelectorAll('.lb')].map(i => i.dataset.label) })),
    back: !!document.querySelector('#rv-lback:not([hidden])'), retryBtn: !!document.querySelector('#rv-retry:not([hidden])'), evn: (document.querySelector('.evn')?.textContent || '').replace(/[\u2066-\u2069]/g, '') }; });


// a finger (touch events through the browser's own input, so the board sees touchstart/move/end and pointer events) or the mouse, along points, taking `ms` in all
async function gesture(page, pts, ms, { touch, phone }) {
  const steps = pts.length - 1, wait = Math.round(ms / steps);
  if (touch) {
    const c = await page.context().newCDPSession(page);
    if (!phone) await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts[0]] });
    for (const q of pts.slice(1)) { await page.waitForTimeout(wait); await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [q] }); }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    if (!phone) await c.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await c.detach();
  } else {
    await page.mouse.move(pts[0].x, pts[0].y); await page.mouse.down();
    for (const q of pts.slice(1)) { await page.waitForTimeout(wait); await page.mouse.move(q.x, q.y); }
    await page.mouse.up();
  }
}
const along = (a, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n }));
const sqAt = (page, sq) => page.evaluate(q => { const r = document.querySelector(`#b rect[data-square="${q}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }, sq);
// the first position of the game (from ply 6) with a legal move two files or more across and at most half as far up or down (a rook slide, a knight's two-and-one),
// and an empty square to swipe from
function flickPly(fens) {
  for (let P = 6; P < Math.min(fens.length, 60); P++) {
    const c = new Chess(fens[P]);
    const m = c.moves({ verbose: true }).find(x => { const dx = Math.abs(x.to.charCodeAt(0) - x.from.charCodeAt(0)), dy = Math.abs(+x.to[1] - +x.from[1]); return dx >= 2 && dy <= dx / 2; });
    if (!m) continue;
    for (const r of [4, 5, 3, 6]) for (const f of 'dcefbg') { const q = f + r; if (!c.get(q) && q !== m.to) return { P, from: m.from, to: m.to, empty: q, uci: m.from + m.to + (m.promotion || '') }; }
  }
  return null;
}

async function ctx3440(browser, url, lang) {
  const ctx = await browser.newContext({ viewport: { width: 3440, height: 1440 }, colorScheme: 'dark', serviceWorkers: 'block', baseURL: url });
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
  await seedLook(ctx);
  const page = await ctx.newPage();
  return { page, close: () => ctx.close() };
}

export async function rvlines({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('rvlines: CT_BACKUP is not set'); return 1; }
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
      // a game of his with the engine's lines all the way and a mistake of his
      const rid = await page.evaluate(() => { const S = window.__ct.S; const g = S.games.find(g => g.ev && g.ev.length > 40 && g.ev.slice(0, 30).every(e => e && e.l && e.l.length >= 2) && (S.cls[g.id].events || []).some(e => e.ply % 2 === (g.color === 'w' ? 0 : 1) && e.ply > 12)) || S.games[0]; return g.rid; });
      await go(page, 'game-' + rid + '-full', 2500);
      await page.click('#rv-start'); await sleep(page, 1500); await openRvMore(page); // (on a phone the move list is under More)
      await waitFor(page, () => !!window.__ct.review, 10000);
      const info = await page.evaluate(() => { const R = window.__ct.review; return { fens: R.fens, uci: R.g.uci, san: R.g.san, plies: R.plies(), me: R.me, second: R.g.ev[10] && R.g.ev[10].l[1] ? R.g.ev[10].l[1].pv[0] : null }; });
      const hint0 = await page.evaluate(() => { const h = document.querySelector('#rv-lhint'); return h ? { hidden: h.hidden, text: h.textContent } : null; });
      check(dev, 'a hint says a different move on the board tries a line', !!hint0 && !hint0.hidden, JSON.stringify(hint0));

      // 0. real pointers on the board (not the board's own handler): a swipe from an empty square steps; a quick flick of a finger that starts on a piece steps and
      // makes no move, no line; a slower drag of that piece makes a move and opens a line; a mouse drag is always a drag
      let s = null;
      const fp = flickPly(info.fens);
      check(dev, 'a position with a flick-sized move is found in the game', !!fp, JSON.stringify(info.fens.length));
      if (fp) {
        await clickMid(page, `#mv button[data-i="${fp.P}"]`); await sleep(page, 900); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 300);
        const E = await sqAt(page, fp.empty), A = await sqAt(page, fp.from), B = await sqAt(page, fp.to);
        const bw = await page.evaluate(() => { const r = document.querySelector('#b').getBoundingClientRect(); return { l: r.left, r: r.right }; });
        // an empty-square swipe, toward the side with room: 3 squares across in 150 ms
        const dir = E.x - bw.l > bw.r - E.x ? -1 : 1, exp = fp.P + (dir < 0 ? 1 : -1);
        await gesture(page, along(E, { x: E.x + dir * 3 * E.w, y: E.y }, 5), 150, { touch: phone, phone }); await sleep(page, 900); s = await st(page);
        check(dev, `a swipe from an empty square steps ${dir < 0 ? 'on' : 'back'} (ply ${fp.P} -> ${exp}), no line`, s.cur === exp && !s.line && s.vars === 0 && s.fen === info.fens[exp], JSON.stringify({ cur: s.cur, line: s.line, vars: s.vars }));
        await clickMid(page, `#mv button[data-i="${fp.P}"]`); await sleep(page, 900); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 300);
        // a flick that starts on a piece: from its square to the one it could move to, quick, a finger
        const fdir = Math.sign(B.x - A.x), fexp = fp.P + (fdir < 0 ? 1 : -1);
        await gesture(page, along(A, B, 4), 100, { touch: true, phone }); await sleep(page, 900); s = await st(page);
        check(dev, `a quick flick of a finger that starts on a piece steps (ply ${fp.P} -> ${fexp}) and makes no move: no line (${fp.from}-${fp.to})`, s.cur === fexp && !s.line && s.vars === 0 && s.fen === info.fens[fexp], JSON.stringify({ cur: s.cur, line: s.line, vars: s.vars, fen: s.fen.slice(0, 40) }));
        await clickMid(page, `#mv button[data-i="${fp.P}"]`); await sleep(page, 900); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 300);
        // the same drag, slowly (700 ms): a move, a line
        await gesture(page, along(A, B, 7), 700, { touch: true, phone }); await sleep(page, 1200); s = await st(page);
        check(dev, 'the same drag made slowly is a move: a line opens at the branch point', s.line && s.cur === fp.P && s.vars === 1 && s.k === 1, JSON.stringify({ cur: s.cur, line: s.line, vars: s.vars }));
        await clickMid(page, '#mv .rvvar .rvx'); await sleep(page, 900); s = await st(page);
        check(dev, 'delete it: back on the game, no line left', s.vars === 0 && !s.line && s.cur === fp.P, JSON.stringify({ vars: s.vars, cur: s.cur }));
        if (!phone) { // a mouse drag is a drag, however quick
          await gesture(page, along(A, B, 4), 100, { touch: false, phone }); await sleep(page, 1200); s = await st(page);
          check(dev, 'a quick drag with the mouse is still a move: a line opens', s.line && s.cur === fp.P && s.vars === 1, JSON.stringify({ cur: s.cur, line: s.line, vars: s.vars }));
          await clickMid(page, '#mv .rvvar .rvx'); await sleep(page, 900);
        }
        await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 450); // (the pinned board grows back over 240 ms on a phone)
      }

      // 1. step to ply 10, then a move that is not the game's: a line opens under the move it replaces
      await clickBand(page, '#mv button[data-i="10"]'); await sleep(page, 900);
      s = await st(page);
      check(dev, 'step to ply 10: the board takes a move for either side (input on, Enter still the screen\'s)', s.cur === 10 && s.input && s.free && s.fen === info.fens[10], JSON.stringify({ cur: s.cur, input: s.input, free: s.free }));
      // a legal move that is not the game's (the engine's second line when it has one: a real alternative), played by a real tap or click
      const alt = await page.evaluate(([fen, gm, second]) => { const c = window.__tb.chess.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')); return second && second.slice(0, 4) !== gm.slice(0, 4) ? second : c.find(u => u.slice(0, 4) !== gm.slice(0, 4)); }, [info.fens[10], info.uci[10], info.second]);
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 450); // (the pinned board grows back over 240 ms on a phone)
      await tapSq(page, alt.slice(0, 2), phone); await sleep(page, 300); await tapSq(page, alt.slice(2, 4), phone);
      const opened = await waitFor(page, () => window.__ct.review.rv.inLine() && /In your line|בקו שלך/.test(document.querySelector('#rv-coach')?.innerText || '') && document.querySelector('#mv .rvvar'), 20000);
      s = await st(page);
      check(dev, 'tap then tap (a click then a click) on a move that is not the game\'s opens a line', opened && s.line && s.k === 1 && s.vars === 1 && s.back && s.cur === 10, JSON.stringify(s).slice(0, 300));
      check(dev, 'the line is in the move list, in brackets, with its number (10 plies played: "6.move", White to move) and a ×', s.list.length === 1 && /^\(\s*6\.[^\s.]/.test(s.list[0].text) && /\)\s*×$/.test(s.list[0].text), JSON.stringify(s.list));
      const lab = await waitFor(page, () => document.querySelector('#mv .rvvar .lb') && document.querySelector('#rv-coach .rvhead b') && !/…/.test(document.querySelector('#rv-coach .rvhead')?.innerText || '…'), 90000);
      s = await st(page);
      const head = await page.evaluate(() => document.querySelector('#rv-coach .rvhead b')?.innerText || ''); // (under More, after "In your line:" and the sentence)
      check(dev, 'the engine labels the move: an icon in the list, the badge on the board, the coach "In your line:" and "... is a ..."', lab && s.list[0].labels.length === 1 && !!s.badge && (en ? /In your line:/.test(s.coach) && /^\S+ is /.test(head) : /בקו שלך/.test(s.coach) && HE.test(head)), JSON.stringify({ l: s.list[0], badge: s.badge, head, coach: s.coach.slice(0, 120) }));
      check(dev, 'the eval pill follows the line (a number), Retry and Next key moment give way to "Back to the game"', /^[+-]?\d|^[+-]?M\d|^1-0|^0-1/.test(s.evn) && !s.retryBtn && s.back, JSON.stringify({ evn: s.evn, retryBtn: s.retryBtn, back: s.back }));
      if (!en) { const e = await visibleEnglish(page, ign); check(dev, 'no English on the screen with a line', e.length === 0, e.slice(0, 5).join(' | ')); }

      // 2. two more moves (either side)
      for (let i = 0; i < 2; i++) {
        const u = await page.evaluate(() => { const m = window.__tb.chess.moves({ verbose: true }); const q = m.find(x => /^[a-h][2-7]$/.test(x.to) && x.piece === 'n') || m.find(x => x.piece === 'p') || m[0]; return q.from + q.to + (q.promotion || ''); });
        await playUci(page, u); await sleep(page, 700);
      }
      s = await st(page);
      check(dev, 'two more moves go on in the same line: 3 moves, the last shown', s.line && s.n === 3 && s.k === 3 && s.vars === 1 && s.list.length === 1, JSON.stringify({ n: s.n, k: s.k, vars: s.vars }));
      await waitFor(page, () => document.querySelectorAll('#mv .rvvar .lb').length >= 3, 120000);
      s = await st(page);
      check(dev, 'each of the three moves has a label', s.list[0].labels.length === 3, JSON.stringify(s.list[0]));
      check(dev, 'the moves after the first: White\'s with its number, Black\'s bare (6.Xx Xx 7.Xx)', /^\(\s*6\.\S+\s+\S+\s+7\.\S+/.test(s.list[0].text.replace(/\s+/g, ' ')), s.list[0].text);

      // 3. ◀ ▶ inside the line
      await page.click('#prev'); await sleep(page, 800); let s1 = await st(page);
      await page.click('#prev'); await sleep(page, 800); let s2 = await st(page);
      await page.click('#nextm'); await sleep(page, 800); let s3 = await st(page);
      check(dev, '◀ ▶ step within the line (3 -> 2 -> 1 -> 2), the game position unchanged under it', s1.k === 2 && s2.k === 1 && s3.k === 2 && s3.line && s3.cur === 10 && s1.fen !== s2.fen && s2.fen !== s3.fen, JSON.stringify([s1.k, s2.k, s3.k]));
      check(dev, 'the current move of the line is marked in the list', s3.list[0].cur !== '' && s1.list[0].cur !== s2.list[0].cur, JSON.stringify([s1.list[0].cur, s2.list[0].cur, s3.list[0].cur]));
      const turns = await page.evaluate(async () => {
        const say = () => document.querySelector('#rv-coach').textContent.replace(/\s+/g, ' ').trim(), wait = () => new Promise(r => setTimeout(r, 900));
        const was = say(); document.querySelector('#prev').click(); await null; const now = say(); await wait(); // (await null: the Hebrew observer, before the paint)
        const then = say(); document.querySelector('#nextm').click(); await wait();
        return { same: now === then, moved: was !== now };
      });
      check(dev, 'in a line too, the sentence turns in the same frame as the move', turns.same && turns.moved, JSON.stringify(turns));
      if (!phone) { await page.keyboard.press('ArrowRight'); await sleep(page, 700); const a = await st(page); await page.keyboard.press('ArrowLeft'); await sleep(page, 700); const b = await st(page);
        check(dev, '→ and ← step the line', a.k === 3 && b.k === 2, JSON.stringify([a.k, b.k])); }
      // a swipe-free tap on a line's move jumps to it
      await clickMid(page, '#mv .rvvar button[data-v$=":3"]'); await sleep(page, 900); s = await st(page);
      check(dev, 'a tap on a move of the line jumps to it', s.k === 3 && s.line, JSON.stringify({ k: s.k }));
      // 3b. the eval pill and bar follow the position shown (English): stepping into a line never keeps the number of the move before
      if (en) {
        const seen = new Map(), g10 = info.fens[10];
        for (const k of [1, 2, 3]) { await clickMid(page, `#mv .rvvar button[data-v$=":${k}"]`); const x = await settleEv(page); seen.set(x.board, x.text); }
        const lineFens = [...seen.keys()];
        await clickMid(page, '#mv .rvvar button[data-v$=":1"]'); await sleep(page, 600); const m1 = await settleEv(page);
        const bl = await blunderOf(page);
        check(dev, 'a blunder is found for the second move of a line', !!bl, String(bl));
        if (bl) {
          await playUci(page, bl); const e0 = await evr(page); const forkId = await page.evaluate(() => window.__ct.review.rv.v().id);
          check(dev, 'a new move in a line: the pill is of the new position at once and says "…" (never the number of the move before)', e0.fen !== m1.fen && e0.text === '…', JSON.stringify({ e0, m1 }));
          const b1 = await settleEv(page);
          check(dev, 'the blunder\'s own eval comes: a number, not the move before\'s, and the bar moved', b1.fen === b1.board && b1.text !== m1.text && Math.abs(b1.w - m1.w) >= 8, JSON.stringify({ m1, b1 }));
          await page.click('#rv-lback'); const g0 = await evr(page); const g1 = await settleEv(page);
          check(dev, 'back to the game: the pill is of the game position at once, then its number, not the line\'s', g0.fen === g10 && g1.fen === g10 && g1.text !== b1.text && g1.text === g0.text, JSON.stringify({ g0, g1, b1 }));
          await clickMid(page, '#mv .rvvar button[data-v$=":2"]'); const x2 = await settleEv(page); // (the first line's second move)
          let ok = true, bad = '';
          for (const k of [3, 2, 1, 2, 3]) { await clickMid(page, `#mv .rvvar button[data-v$=":${k}"]`); const a = await evr(page); const x = await settleEv(page); const want = seen.get(x.board);
            if (!(x.fen === x.board && x.text === want && (a.text === '…' || a.text === want || a.fen !== x.board))) { ok = false; bad += JSON.stringify({ k, a, x, want }); } }
          check(dev, 'stepping to each move of a line: its own number (the one it settled on), never the move before\'s', ok, bad);
          await clickMid(page, '#mv .rvvar button[data-v$=":3"]'); await settleEv(page);
          await page.evaluate(() => { for (const id of ['prev', 'nextm', 'prev', 'prev', 'nextm', 'prev', 'nextm', 'nextm', 'prev']) document.querySelector('#' + id).click(); });
          for (let i = 0; i < 4; i++) { await page.click('#prev').catch(() => {}); await sleep(page, 25); await page.click('#nextm').catch(() => {}); await sleep(page, 25); }
          await page.click('#prev').catch(() => {});
          await sleep(page, 150); const r0 = await evr(page); const r1 = await settleEv(page); await sleep(page, 1500); const r2 = await evr(page);
          check(dev, 'rapid ◀ ▶ through a line: when it settles the pill and bar are the final position\'s and stay so', r1.fen === r1.board && r2.fen === r2.board && r2.board === r1.board && r2.text === r1.text && r2.text === seen.get(r1.board) && (r0.fen === r0.board || r0.text === '…' || r0.fen !== r1.fen), JSON.stringify({ r0, r1, r2, want: seen.get(r1.board) }));
          await clickMid(page, `#mv .rvvar[data-vid="${forkId}"] .rvx`); await sleep(page, 700); await clickMid(page, '#mv .rvvar button[data-v$=":3"]'); await settleEv(page); await sleep(page, 300);
        }
      }
      // the coach says it, the eval bar and the arrow follow
      await waitFor(page, () => document.querySelector('.evn')?.textContent, 20000);
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 300);
      if (phone) await shot(page, `rvlines-coach-phone-${lang}`); // the coach under the board
      else await shot(page, `rvlines-3440-${lang}`);
      if (phone) { // the list: scrolled so the line sits right under the board's ◀ ▶ (the board stays on top of the page)
        await page.evaluate(() => { const n = document.querySelector('.boardwrap .nav').getBoundingClientRect().bottom, v = document.querySelector('#mv .rvvar').getBoundingClientRect().top; window.scrollBy(0, v - n - 14); });
        await sleep(page, 500); await shot(page, `rvlines-phone-${lang}`); await page.evaluate(() => window.scrollTo(0, 0));
      }
      if (phone) { const h = await noHorizontalScroll(page); check(dev, 'no horizontal scroll with a line', h.ok, `${h.scrollWidth}>${h.clientWidth}`); }

      // 4. a second line at the same ply, from inside the first (a different 2nd move): two lines under ply 10
      await clickMid(page, '#mv .rvvar button[data-v$=":1"]'); await sleep(page, 800);
      const u2 = await page.evaluate(() => { const first = window.__ct.review.rv.v().moves[1].uci; const m = window.__tb.chess.moves({ verbose: true }).map(x => x.from + x.to + (x.promotion || '')); return m.find(u => u.slice(0, 4) !== first.slice(0, 4)); });
      await playUci(page, u2); await sleep(page, 800); s = await st(page);
      check(dev, 'a different move inside the line makes a second line under the same ply', s.vars === 2 && s.list.length === 2 && s.line && s.k === 2, JSON.stringify({ vars: s.vars, list: s.list.map(x => x.text) }));
      // the game's own move at the branch point just steps on (no line)
      await page.click('#rv-lback'); await sleep(page, 900); s = await st(page);
      check(dev, '"Back to the game" returns to the branch point on the main line', !s.line && s.cur === 10 && s.fen === info.fens[10] && !s.back && s.vars === 2 && s.list.length === 2, JSON.stringify({ line: s.line, cur: s.cur, back: s.back }));
      await playUci(page, info.uci[10]); await sleep(page, 900); s = await st(page);
      check(dev, 'the same move as the game steps forward (ply 11), no new line', !s.line && s.cur === 11 && s.vars === 2, JSON.stringify({ line: s.line, cur: s.cur, vars: s.vars }));
      await page.click('#prev'); await sleep(page, 700);
      // Escape and Enter go back from a line too (a computer)
      if (!phone) {
        await clickMid(page, '#mv .rvvar button[data-v$=":1"]'); await sleep(page, 800);
        await page.keyboard.press('Escape'); await sleep(page, 800); s = await st(page);
        check(dev, 'Esc goes back to the game from a line (not out of the review)', !s.line && s.cur === 10 && /#game-/.test(await page.evaluate(() => location.hash)), JSON.stringify({ line: s.line, cur: s.cur }));
        await clickMid(page, '#mv .rvvar button[data-v$=":2"]'); await sleep(page, 800);
        await page.keyboard.press('Enter'); await sleep(page, 800); s = await st(page);
        check(dev, 'Enter goes back to the game from a line', !s.line && s.cur === 10, JSON.stringify({ line: s.line, cur: s.cur }));
      }
      // a line stays when he leaves the review and comes back (for the session)
      await go(page, 'games', 800); await go(page, 'game-' + rid + '-full', 2000); await page.click('#rv-start'); await sleep(page, 1200); await openRvMore(page); // (on a phone the move list is under More)
      s = await st(page);
      check(dev, 'the lines are kept for the session: back in the review they are still in the list', s.vars === 2 && s.list.length === 2 && !s.line, JSON.stringify({ vars: s.vars, list: s.list.length }));

      // 5. delete (×) one line, then the other
      await clickMid(page, '#mv .rvvar[data-vid] .rvx'); await sleep(page, 600); s = await st(page);
      check(dev, 'the × deletes a line', s.vars === 1 && s.list.length === 1, JSON.stringify({ vars: s.vars, list: s.list.length }));
      await clickMid(page, '#mv .rvvar button[data-v$=":1"]'); await sleep(page, 900);
      await clickMid(page, '#mv .rvvar .rvx'); await sleep(page, 900); s = await st(page);
      check(dev, 'deleting the line he is in goes back to the game, and the hint is there again', s.vars === 0 && !s.line && s.list.length === 0 && s.cur === 10 && s.fen === info.fens[10] && !(await page.evaluate(() => document.querySelector('#rv-lhint')?.hidden ?? true)), JSON.stringify({ vars: s.vars, line: s.line, cur: s.cur }));

      // 6. a line on his own mistake does not break Retry
      const p = info.plies.find(x => x > 12) ?? info.plies[0];
      await clickMid(page, `#mv button[data-i="${p}"]`); await sleep(page, 900); // the position before his mistake
      const alt2 = await page.evaluate(([gm]) => window.__tb.chess.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).find(u => u.slice(0, 4) !== gm.slice(0, 4)), [info.uci[p]]);
      await playUci(page, alt2); await sleep(page, 1000); s = await st(page);
      check(dev, 'a line starts on the position before his mistake', s.line && s.cur === p && s.vars === 1, JSON.stringify({ line: s.line, cur: s.cur, p }));
      await page.click('#rv-lback'); await sleep(page, 900);
      await clickMid(page, `#mv button[data-i="${p + 1}"]`); await sleep(page, 900);
      const rb = await page.evaluate(() => { const b = document.querySelector('#rv-retry'); return !!b && !b.hidden && (b.getClientRects().length > 0 || !!b.closest('.topbar .tsheet')); }); // (in the bar, or a row of the top bar's menu)
      await page.evaluate(() => document.querySelector('#rv-retry').click()); await waitFor(page, () => window.__tb.inputOn && window.__ct.review.retry(), 8000); s = await st(page);
      check(dev, 'Retry still offers his mistake: the position before it, his move waited for, not the free board', rb && s.retry === 'ask' && s.fen === info.fens[p] && s.input && !s.free && !s.line, JSON.stringify({ rb, retry: s.retry, input: s.input, free: s.free }));
      await playUci(page, info.uci[p]); await waitFor(page, () => window.__ct.review.retry()?.state === 'wrong', 60000); s = await st(page);
      check(dev, 'Retry grades his own mistake again as wrong (Not this one, his opponent\'s reply as an arrow)', s.retry === 'wrong' && (await page.$('#rv-again')) !== null, JSON.stringify({ retry: s.retry, coach: s.coach.slice(0, 100) }));
      await clickMid(page, '#rv-rback'); await sleep(page, 1000); s = await st(page);
      check(dev, 'back from Retry the line is still there, and the board takes a move for either side again', s.vars === 1 && s.list.length === 1 && s.input && s.free && s.retry === null, JSON.stringify({ vars: s.vars, input: s.input, free: s.free }));
      // key-moment navigation keeps working: Next key moment goes on
      await page.evaluate(() => document.querySelector('#first').click()); await sleep(page, 600);
      const nk = await page.evaluate(() => { const b = document.querySelector('#rv-next'); return !!b && !b.hidden; });
      if (nk) { await page.click('#rv-next'); await sleep(page, 900); }
      s = await st(page);
      check(dev, 'Next key moment still goes to a key moment (and out of a line)', nk && s.cur > 0 && !s.line, JSON.stringify({ nk, cur: s.cur }));

      // 7. (seen on a phone, 2026-12-20) inside a line the move header is the LINE's move, never the game's: its san and number, a label or "…", the eval pill of the line
      // position, no clock; no Retry / Saving / "N of N" widget; Back to the game puts the game's move back. Real taps, on 412x915 on a phone.
      if (phone) { await page.setViewportSize({ width: 412, height: 915 }); await sleep(page, 400); }
      await clickMid(page, `#mv button[data-i="${p + 1}"]`); await sleep(page, 1200); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 500);
      const hdr = () => page.evaluate(() => { const i = document.querySelector('#moveinfo'), vis = e => !!e && !e.hidden && e.getClientRects().length > 0 && e.checkVisibility();
        const widgets = [...document.querySelectorAll('#rv-coach .demo, #rv-coach .di, .savestate, #rv-coach [id*=retry], #rv-again, #rv-fnext, #rv-skip')].filter(e => vis(e) && (e.matches('.savestate') ? /Saving|שומר/.test(e.textContent) : true)).map(e => e.id || e.className);
        return { chip: (i?.querySelector('.mvno')?.textContent || '').replace(/[⁦-⁩‎‏]/g, '').replace(/\s+/g, ' ').trim(), lab: i?.querySelector('.mvlab')?.textContent.trim() || null, pend: !!i?.querySelector('.mvlab[data-pend]'),
          evn: (i?.querySelector('.evn')?.textContent || '').replace(/[⁦-⁩]/g, '').trim(), clock: !!i?.querySelector('.rvspent'), widgets, ofN: /\d+\s*(of|מתוך)\s*\d+/.test(document.querySelector('#rv-coach')?.innerText || ''), evfen: document.querySelector('.rvwrap')?.dataset.evfen || '', board: window.__tb.fen() }; });
      const gameHdr = await hdr(), gSan = info.san[p];
      check(dev, 'header at the game mistake: the game move\'s chip (its san), a time pill', gameHdr.chip.includes(gSan) && gameHdr.clock !== undefined, JSON.stringify(gameHdr));
      const mvs = []; // three real tap-tap moves: the first is not the game's
      for (let i = 0; i < 3; i++) {
        const u = await page.evaluate(([gm, first]) => { const m = window.__tb.chess.moves({ verbose: true }).filter(x => !x.captured && !x.promotion && !x.san.includes('+')); const ok = first ? m.filter(x => (x.from + x.to) !== gm.slice(0, 4)) : m; const q = ok.find(x => x.piece === 'n') || ok.find(x => x.piece === 'p') || ok[0]; return q.from + q.to; }, [info.uci[p + 1] || '', i === 0]);
        await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 450);
        await tapSq(page, u.slice(0, 2), phone); await sleep(page, 300); await tapSq(page, u.slice(2, 4), phone);
        const got = await waitFor(page, n => window.__ct.review.rv.inLine() && window.__ct.review.rv.v().moves.length === n, 20000, i + 1); mvs.push(got);
        await sleep(page, 500);
      }
      s = await st(page);
      const lastSan = await page.evaluate(() => { const v = window.__ct.review.rv.v(); return v.moves[v.moves.length - 1].san; });
      const noGame = info.san[p] !== lastSan;
      let h = await hdr();
      check(dev, 'a different move then two more (real taps): a line of 3, the last move shown', mvs.every(Boolean) && s.line && s.n === 3 && s.k === 3, JSON.stringify({ mvs, line: s.line, n: s.n, k: s.k }));
      check(dev, 'the header chip is the last LINE move (its san), not the game\'s, a label or "…", no time pill', h.chip.includes(lastSan) && (!noGame || !h.chip.includes(gSan) || lastSan === gSan) && (h.lab !== null) && !h.clock, JSON.stringify({ h, lastSan, gSan }));
      check(dev, 'the eval pill and bar are of the line position (the board\'s), "…" or a number', h.evfen === h.board && /^[+-]?\d|^[+-]?M\d|^1-0|^0-1|…/.test(h.evn), JSON.stringify(h));
      check(dev, 'no "N of N" and no Saving widget (Retry, Fix, demo) in the coach', !h.ofN && h.widgets.length === 0, JSON.stringify(h.widgets));
      check(dev, 'the coach says the line\'s text (not the game move\'s)', /In your line|בקו שלך/.test((await st(page)).coach), (await st(page)).coach.slice(0, 80));
      const settled = await waitFor(page, () => { const i = document.querySelector('#moveinfo'); return i?.querySelector('.mvlab:not([data-pend])') && !/…/.test(i.querySelector('.evn')?.textContent || '…'); }, 120000);
      h = await hdr();
      check(dev, 'its label and eval settle: a label, a number of the line position', settled && h.lab && h.evfen === h.board && !/…/.test(h.evn), JSON.stringify(h));
      await shot(page, `rvlines-header-${phone ? 'phone' : '3440'}-${lang}`);
      await page.click('#rv-lback'); await sleep(page, 1200); h = await hdr(); s = await st(page);
      check(dev, 'Back to the game: the header shows the game move again (its san, the time pill as before)', !s.line && h.chip.includes(gSan) && h.clock === gameHdr.clock && h.chip === gameHdr.chip && h.evn === gameHdr.evn, JSON.stringify({ h, gameHdr }));
      // the best line (Show the line): its ◀ ▶ box is the demo; the header follows the line's move, never the game's
      const sl = await page.evaluate(() => { const b = document.querySelector('#rv-line'); return !!b && !b.hidden; });
      if (sl) {
        await page.evaluate(() => document.querySelector('#rv-line').click()); await sleep(page, 900);
        for (let i = 0; i < 3; i++) { await page.evaluate(() => document.querySelector('#nextm').click()); await sleep(page, 500); }
        h = await hdr(); const dk = await page.evaluate(() => ({ k: window.__ct.review.lineK ? window.__ct.review.lineK() : null, di: document.querySelector('.demo .di')?.textContent }));
        check(dev, 'the best line at its 3rd move: the header is that move (not the game\'s), no clock, the eval pill follows the board', h.chip !== gameHdr.chip && !h.clock && h.evfen === h.board && /\d/.test(h.chip), JSON.stringify({ h, dk }));
        await page.click('#rv-lback'); await sleep(page, 1200); h = await hdr();
        check(dev, 'back from the best line: the game move\'s header again', h.chip === gameHdr.chip && h.evn === gameHdr.evn, JSON.stringify({ h, gameHdr }));
      }
      if (phone) await page.setViewportSize({ width: 390, height: 844 });

      check(dev, 'no console errors', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(dev, 'no crash', false, e && e.stack ? e.message.replace(/\s+/g, ' ').slice(-900) : e); } finally { await close(); }
  }
  console.log(fails.length ? `\n${fails.length} FAILED:\n- ${fails.join('\n- ')}` : '\nrvlines: all passed');
  return fails.length;
}
