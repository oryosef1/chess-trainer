// Fixes lane B: course answers shuffled (B2), lesson headers (B3), the endgame positions (B1), Hebrew direction and the Hebrew sweep (B6).
// Needs CT_BACKUP (the private backup) for the Hebrew sweep of the review screens; the rest runs without it.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/fixb.mjs
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { collector } from './hecheck.mjs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, opponentNames, englishLeft, loadedOpponents } from './helpers.mjs';

const go = async (page, h, wait = 1200) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };

// a position's player names ("Capablanca vs Janowsky, 1913") are names, not sentences
const isName = s => /^[\p{L}.'’ -]+ vs [\p{L}.'’ -]+(, \d{4})?$/u.test(s) || /^vs [\p{L}0-9_.-]+( \(\d+\))?$/u.test(s);

// The English sentences still showing on the screen: like visibleEnglish() in helpers.mjs, but whole (not cut at 120 characters)
// and with the game-review pieces that hold a name kept out. Moves and numbers are masked; names of players are not sentences.
async function english(page, ign) {
  const list = await page.evaluate(() => {
    const SKIP = '.board, .moves, .linemoves, #seq, #lm, svg, textarea, input, script, style, [data-notr], #lines';
    const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, el = n.parentElement; if (!el || el.closest(SKIP)) continue;
      const s = n.nodeValue.trim(); if (!s || /[֐-׿]/.test(s)) continue;
      if (/[A-Za-z]{3}/.test(s)) out.push(s);
    }
    return out;
  });
  const names = [...ign, ...await loadedOpponents(page)];
  return list.filter(s => !isName(s) && englishLeft(s, names));
}

// play a legal move through the board's own move handler (the test reads and drives the board through window.__tb)
async function tryMove(page, pick = 0) {
  return page.evaluate(async pick => {
    const tb = window.__tb; if (!tb || !tb.onMove) return null;
    const { Chess } = await import('/lib/chess.js');
    const ms = new Chess(tb.fen()).moves({ verbose: true }); if (!ms.length) return null;
    const m = ms[pick % ms.length]; tb.onMove(m.from + m.to + (m.promotion || '')); return m.san;
  }, pick);
}


// A tap as a phone user makes it: on the game review the board sticks to the top and the action bar to the bottom, so the panel's buttons
// are reachable only in the band between them. Playwright's own scroll-into-view can park a button behind the board (or the bar) and then
// retry forever, so bring it to the middle of the free band first; the click stays fully strict (visible, enabled, nothing on top of it).
async function tap(page, el, timeout = 30000) {
  if (!el) return;
  if (await el.evaluate(b => b.id === 'rv-sum' && b.hidden)) el = await page.$('#rv-done'); // (after the last key moment the way back is the bar's main button)
  // a row of the top bar's menu (Back to the summary, Play on, Analyze here) or a button folded under More
  if (await el.evaluate(b => !!b.closest('.tmenu[hidden]'))) { await page.click('.topbar .tmb'); await page.waitForTimeout(300); }
  else if (await el.evaluate(b => !b.checkVisibility() && !!b.closest('details:not([open])'))) { await el.evaluate(b => b.closest('details:not([open])').querySelector(':scope > summary').click()); await page.waitForTimeout(400); }
  await el.evaluate(b => {
    const bottom = e => e ? e.getBoundingClientRect().bottom : 0, top = e => e ? e.getBoundingClientRect().top : innerHeight;
    const lo = Math.max(bottom(document.querySelector('.rvwrap')), 0), hi = Math.min(top(document.querySelector('#gameact')), innerHeight);
    const r = b.getBoundingClientRect(), want = (lo + hi) / 2 - (r.top + r.height / 2);
    if (hi - lo > r.height && Math.abs(want) > 1 && (r.top < lo || r.bottom > hi)) window.scrollBy(0, -want);
  });
  await el.click({ timeout });
}

// e2e/he.mjs reads every screen the sweep visits as well (text, moves, glossary): HOOK.fn(where) is called after each look
export const HOOK = { fn: null };
// every English sentence on the lesson, endgame, review and game-review screens, in Hebrew. -> Map(sentence -> where)
export async function hebrewSweep(page, { games = 8, steps = 10, parts = 'lessons,endgames,review' } = {}) {
  const want = new Set(parts.split(','));
  const found = new Map(), ign = opponentNames();
  const note = (where, list) => { for (const s of list) { const e = found.get(s) || new Set(); e.add(where); found.set(s, e); } };
  const see = async where => { note(where, await english(page, ign)); if (HOOK.fn) await HOOK.fn(where); };
  await go(page, 'games', 1500);
  ign.push(...(await page.$$eval('a.item b', bs => bs.map(b => b.textContent.trim().toLowerCase()))).filter(n => n.length > 2));   // his opponents: names, not sentences
  const ids = await page.evaluate(async () => (await import('/js/lessons.js')).LESSONS.map(l => [l.id, l.kind || l.source || 'puzzles']));
  const egs = await page.evaluate(async () => (await import('/js/endgames.js')).ENDGAMES.map(l => l.id));

  // lessons: the list, every lesson page, the steps of the step-by-step ones (a wrong answer and the right one), a session of each kind
  await go(page, 'lessons'); await see('lessons');
  if (want.has('lessons')) for (const [id, kind] of ids) {
    const where = 'lesson-' + id;
    await go(page, where); await see(where);
    for (let k = 0; k < 10; k++) {                       // step-by-step lessons
      const next = await page.$('#cnext'); if (!next) break;
      const opts = await page.$$('#qopts button');
      if (opts.length) { await opts[0].click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(150); await see(where + '#wrong'); await opts[opts.length - 1].click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(150); await see(where + '#pick'); }
      if (await page.$('#msg') && !(await page.$('#qopts'))) {   // a find step: a wrong move, then the hint
        await tryMove(page, 5); await page.waitForTimeout(500); await see(where + '#wrongmove');
        const hint = await page.$('#chint'); if (hint) { await hint.click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(200); await see(where + '#hint'); }
      }
      await page.evaluate(() => { const b = document.querySelector('#cnext'); if (b) { b.disabled = false; b.click(); } });
      await page.waitForTimeout(400); await see(where + '#step' + k);
    }
    const start = await page.$('#start');
    if (start && ['games', 'capture', 'threat'].includes(kind) && await start.click({ timeout: 5000 }).then(() => true, () => false)) {
      await page.waitForTimeout(900); await see(where + '#session');
      for (let q = 0; q < 6; q++) {       // answer six positions: yes/no ones by button, the others by a move (wrong ones first, so the explanations show)
        const yn = await page.$(q % 2 ? '#no' : '#yes');
        if (yn) await yn.click({ timeout: 2000 }).catch(() => {}); else { await tryMove(page, q * 7 + 3); await page.waitForTimeout(500); await tryMove(page, q * 3 + 1); }
        await page.waitForTimeout(900); await see(where + '#answer');
        const nx = await page.$('#nx'); if (nx) { await nx.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(500); await see(where + '#next'); }
      }
    }
  }

  // endgames: the list, every lesson with its demo stepped through, the first position, a wrong move
  await go(page, 'endgames'); await see('endgames');
  if (want.has('endgames')) for (const id of egs) {
    const where = 'eg-' + id;
    await go(page, where); await see(where);
    for (let k = 0; k < 20; k++) { const n = await page.$('.dn'); if (!n || !(await n.isEnabled())) break; await n.click(); await page.waitForTimeout(250); if (k % 2 === 0 || k < 4) await see(where + '#demo'); }
    const start = await page.$('#start'); if (!start) continue;
    await start.click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(900); await see(where + '#session');
  }
  // one endgame session in full: a losing move, the explanation, and the engine's reply
  if (want.has('endgames')) {
    await go(page, 'eg-hold'); await (await page.$('#start')).click(); await page.waitForTimeout(1500);
    await tryMove(page, 1); await page.waitForTimeout(4000); await see('eg-hold#wrong');
    const again = await page.$('#tryagain'); if (again) { await again.click(); await page.waitForTimeout(500); await tryMove(page, 2); await page.waitForTimeout(4000); await see('eg-hold#wrong2'); }
  }

  // review and game review: his games, every position's explanation
  if (want.has('review')) for (const r of ['rookend', 'rookend-18', 'deck', 'refute', 'trades', 'convert']) { await go(page, r, 1500); await see(r); }
  await go(page, 'games', 1500);
  const gids = await page.evaluate(() => [...document.querySelectorAll('a[href^="#game-"]')].map(a => a.getAttribute('href').slice(1)));
  found.missing = [];
  const need = async (sel, where) => { const el = await page.$(sel); if (!el) found.missing.push(`${sel} (${where})`); return el; };   // a missing id fails the test: no silent skipping
  for (const gid of gids.slice(0, games)) {
    await go(page, gid, 2200); await see('game-start');
    await go(page, gid + '-full', 2200); await see('game');
    for (const sel of ['#rv-summary', '#rv-table', '#rv-graph', '#rv-key']) await need(sel, gid);
    // the summary, then the step-through: moves, More, key moments, the line, a retry, the way back
    // the label table sits in the summary's "Both players" fold: open it as he would before tapping a count
    if (!(await page.$('#rv-both[open]'))) { await (await need('#rv-both > summary', gid))?.click(); await page.waitForTimeout(300); }
    const cnt = await page.$('#rv-table .cnt'); if (cnt) { await cnt.click(); await page.waitForTimeout(1500); await see('game-review#count'); await tap(page, await need('#rv-sum', gid)); await page.waitForTimeout(800); }
    const st = await need('#rv-start', gid); if (!st) continue;
    await st.click(); await page.waitForTimeout(1500); await need('#rv-coach', gid); await see('game-review');
    for (let k = 0; k < steps; k++) {
      const nx = await need('#nextm', gid); if (!nx) break;
      await nx.click(); await page.waitForTimeout(500); await see('game-review#step');
      const more = await page.$('#rv-more'); if (more && k % 3 === 0) { await more.click(); await page.waitForTimeout(300); await see('game-review#more'); }
    }
    for (let q = 0; q < 6; q++) {
      const nk = await need('#rv-next', gid); if (!nk || !(await nk.isVisible()) || await nk.isDisabled()) break;
      await tap(page, nk); await page.waitForTimeout(600); await see('game-review#key');
    }
    const sl = await page.$('#rv-line:not([hidden])');
    if (sl) { await tap(page, sl); await page.waitForTimeout(700); await see('game-review#line'); await tap(page, await need('#rv-lback', gid)); await page.waitForTimeout(700); }
    const rt = await page.$('#rv-retry:not([hidden])');
    if (rt) { await tap(page, rt); await page.waitForTimeout(700); await see('game-review#retry'); await tryMove(page, 5); await page.waitForTimeout(5000); await see('game-review#retry-result'); await tap(page, await need('#rv-rback', gid)); await page.waitForTimeout(600); }
    await tap(page, await need('#rv-sum', gid)); await page.waitForTimeout(800); await see('game-review#summary');
    // a key moment of the drills (the quiz screen stays for the missed positions and the warm-up)
    const ply = await page.evaluate(r => { const S = window.__ct.S, g = S.byRid[r], e = S.cls[g.id].events[0]; return e ? e.ply : null; }, gid.slice(5));
    if (ply != null) { await go(page, `fix-${gid.slice(5)}-${ply}`, 1500); await see('fix'); await tryMove(page, 4); await page.waitForTimeout(2500); await see('fix#wrong'); }
  }
  return found;
}

export async function fixb({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const failures = [], pass = [];
  const check = (name, ok, detail = '') => { (ok ? pass : failures).push(ok ? name : `${name}: ${detail}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' - ' + detail}`); };

  for (const phone of [true, false]) {
    const dev = phone ? 'phone' : 'computer';
    const { page, close } = await launch({ phone, lang: 'en', baseURL: url, browser });
    const errs = errors(page);
    await openApp(page, 'today');

    // B2: the answers of a course question change order between runs; the right one is not always in the same place
    const orders = [];
    for (let run = 0; run < 6; run++) {
      await go(page, 'lessons', 300); await go(page, 'lesson-cbishops', 700);
      for (let k = 0; k < 8 && !(await page.$('#qopts')); k++) { await page.evaluate(() => { const b = document.querySelector('#cnext'); if (b) { b.disabled = false; b.click(); } }); await page.waitForTimeout(300); }
      orders.push(await page.$$eval('#qopts button', bs => bs.map(b => b.textContent)));
      if (run < 2) await shot(page, `course-pick-${run + 1}-${dev}`);
    }
    check(`B2 ${dev}: the answers are shuffled between runs`, new Set(orders.map(o => o.join('|'))).size > 1, JSON.stringify(orders));
    check(`B2 ${dev}: always the same three answers`, new Set(orders.map(o => [...o].sort().join('|'))).size === 1);
    const right = 'Trade it, or get it outside the pawns';
    check(`B2 ${dev}: the right answer is not always first`, new Set(orders.map(o => o.indexOf(right))).size > 1, JSON.stringify(orders.map(o => o.indexOf(right))));

    // B3: lesson headers: his own games say so, master games say which game
    const heads = [];
    for (const lesson of ['openfiles', 'outposts', 'seventh', 'chains', 'breaks', 'isolated', 'storms']) {   // until a master position with a year has been seen and photographed
      if (heads.length >= 8 && await page.$('[data-shot-master]')) break;
      // at most 2 new lessons a day (js/app.js vLesson), and a walk through one can finish it: this check reads headers, so the day's count starts again
      await page.evaluate(() => { const d = window.__ct.S.meta.daily; if (d) d.lessonNew = 0; });
      await go(page, 'lesson-' + lesson, 900); await page.click('#start'); await page.waitForTimeout(800);
      for (let k = 0; k < 8; k++) {
        const h = await page.evaluate(() => ({ sub: document.querySelector('.topbar small')?.textContent || '', prompt: document.querySelector('.panel .prompt + .note')?.textContent || '' }));
        heads.push(h);
        if (h.sub.startsWith('From a master game:') && /, \d{4}$/.test(h.sub) && !(await page.$('[data-shot-master]'))) { await page.evaluate(() => document.body.setAttribute('data-shot-master', '1')); await shot(page, `lesson-master-header-${dev}`); }
        for (let q = 0; q < 3 && !(await page.$('#nx')); q++) { await tryMove(page, q * 5 + 1); await page.waitForTimeout(900); }
        const nx = await page.$('#nx'); if (!nx) break; await nx.click(); await page.waitForTimeout(700);
      }
    }
    const master = heads.filter(h => !/^(Your game against|A real game|A known opening)/.test(h.prompt)), own = heads.filter(h => /^Your game against/.test(h.prompt));
    for (const [say, sub] of [['A real game', 'From a real game'], ['A known opening', 'From a known opening']]) { const l = heads.filter(h => h.prompt.startsWith(say)); check(`B3 ${dev}: "${say}" positions say "${sub}" (${l.length})`, l.every(h => h.sub === sub), JSON.stringify(l.map(h => h.sub))); }
    check(`B3 ${dev}: positions seen (${master.length} master, ${own.length} his own)`, heads.length >= 5 && master.length > 0, JSON.stringify(heads.map(h => h.prompt.slice(0, 30))));
    check(`B3 ${dev}: master positions say "From a master game: White vs Black, year"`, master.length > 0 && master.every(h => /^From a master game: .+ vs .+/.test(h.sub) && h.prompt.includes(h.sub.replace('From a master game: ', ''))), JSON.stringify(master.map(h => h.sub)));
    check(`B3 ${dev}: his own positions say "From your own games"`, own.every(h => h.sub === 'From your own games'), JSON.stringify(own.map(h => h.sub)));

    // B1: the endgame lessons show the new positions
    await go(page, 'eg-philidor', 1000); await shot(page, `endgame-philidor-${dev}`);
    await (await page.$('#start')).click(); await page.waitForTimeout(1200);
    const fen1 = await page.evaluate(() => window.__tb.fen());
    check(`B1 ${dev}: Philidor starts with the rook ending (${fen1})`, fen1.startsWith('8/5k2/3K4/4P2r/8/8/R7/8 b'));
    await shot(page, `endgame-philidor-play-${dev}`);
    // (the new-lesson pacing allows 2 new lessons a day, f167b7e; B3 has just started some: today's count is cleared so the lesson opens)
    await page.evaluate(() => { const d = window.__ct.daily(); d.lessonNew = 0; });
    await go(page, 'lesson-ctriangle', 900);
    for (let k = 0; k < 8; k++) { await page.evaluate(() => { const b = document.querySelector('#cnext'); if (b) { b.disabled = false; b.click(); } }); await page.waitForTimeout(500); if (await page.$('#msg') && !(await page.$('#qopts'))) break; }
    // read the lesson's own board as he sees it (the pieces drawn in #b), not the test hook window.__tb, which under load can still name the
    // board of the screen before (the Philidor ending); the position: Black Kb8 and c7, White Ka6, c6 and d5, nothing else
    const triSeen = () => page.evaluate(() => [...document.querySelectorAll('#b svg.cm-chessboard .pieces g[data-square]')].map(g => g.getAttribute('data-square') + ':' + g.getAttribute('data-piece')).sort().join(' '));
    const triWant = ['a6:wk', 'b8:bk', 'c6:wp', 'c7:bp', 'd5:wp'].sort().join(' ');
    const triOk = await page.waitForFunction(w => [...document.querySelectorAll('#b svg.cm-chessboard .pieces g[data-square]')].map(g => g.getAttribute('data-square') + ':' + g.getAttribute('data-piece')).sort().join(' ') === w, triWant, { timeout: 8000 }).then(() => true, () => false);
    check(`B1 ${dev}: triangulation shows the new position`, triOk, `${await triSeen()} | hook: ${await page.evaluate(() => window.__tb && window.__tb.fen())} | at: ${await page.evaluate(() => location.hash + ' ' + (document.querySelector('#view')?.innerText || '').replace(/\s+/g, ' ').slice(0, 220))}`);

    if (phone) { const s = await noHorizontalScroll(page); check('no horizontal scroll (phone)', s.ok, JSON.stringify(s)); }
    check(`${dev}: no console errors in English`, errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    await close();
  }

  // B6: Hebrew reads right to left; the sweep finds no English on the lesson, endgame, review and game-review screens
  if (!process.env.CT_SKIP_HEBREW) for (const phone of [true, false]) {   // CT_SKIP_HEBREW=1 skips this (the long part)
    const dev = phone ? 'phone' : 'computer';
    const { page, close } = await launch({ phone, lang: 'he', baseURL: url, browser });
    const errs = errors(page);
    await openApp(page, 'today');
    const dirs = await page.evaluate(() => ({ dir: document.documentElement.dir, rtl: document.documentElement.classList.contains('rtl'), lang: document.documentElement.lang }));
    check(`B6 ${dev}: <html dir="rtl"> and the rtl class in Hebrew`, dirs.dir === 'rtl' && dirs.rtl && dirs.lang === 'he', JSON.stringify(dirs));
    if (backup) await loadBackup(page, backup);
    else console.log('CT_BACKUP not set: the Hebrew sweep skips the review screens');
    {
      const col = collector(opponentNames()); HOOK.fn = where => col.see(page, where);   // the same screens, read for moves, banned words and plurals (e2e/hecheck.mjs)
      const found = await hebrewSweep(page, backup ? (phone ? {} : { games: 3, steps: 6, parts: 'lessons,review' }) : { games: 0 });
      HOOK.fn = null;
      for (const [name, m] of [['move not isolated left-to-right', col.bares], ['glossary word or wrong plural', col.bad], ['Hebrew line laid out left to right', col.ltr]]) { const l = col.fmt(m); if (l.length) console.log(`Hebrew sweep (${dev}): ${name}: ${l.length}`); for (const x of l.slice(0, 30)) console.log('   ' + x); check(`B6 ${dev}: no ${name} on the lesson, endgame and review screens`, m.size === 0, l.slice(0, 5).join(' | ')); }
      const list = [...found.entries()].map(([s, w]) => `${s}   <=  ${[...w].slice(0, 2).join(', ')}`);
      console.log(`Hebrew sweep (${dev}): ${found.size} English sentences left`); for (const l of list) console.log('   ' + l);
      check(`B6 ${dev}: the Hebrew sweep finds no English sentence (${found.size} left)`, found.size === 0, list.slice(0, 5).join(' | '));
      if (backup) check(`B6 ${dev}: every review id was there (#rv-summary, #rv-table, #rv-graph, #rv-key, #rv-coach, #rv-next ...)`, found.missing.length === 0, found.missing.slice(0, 4).join(' | '));
    }
    // the picture of the review screen in Hebrew: the first game, a few mistakes in
    await go(page, 'games', 1200);
    const g1 = await page.$('a[href^="#game-"]');
    if (g1) { await g1.click(); await page.waitForTimeout(1800); check(`B6 ${dev}: the game opens on its review`, !!(await page.$('#kr-start, .bs')), ''); if (await page.$('#kr-start')) { await page.click('#view .topbar .tmb'); await page.click('#krfull'); await page.waitForTimeout(1800); await tap(page, await page.$('#rv-sum')); } else await page.evaluate(() => { location.hash += '-full'; }); await page.waitForTimeout(1800); const st = await page.$('#rv-start'); check(`B6 ${dev}: the full game opens on the review summary`, !!st, ''); if (st) { await st.click(); await page.waitForTimeout(1500); for (let k = 0; k < 4; k++) { await (await page.$('#rv-next'))?.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(900); } await shot(page, `hebrew-review-${dev}`); } }
    check(`${dev}: no console errors in Hebrew`, errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    await close();
  }
  console.log(`\nfixb: ${pass.length} ok, ${failures.length} failed`);
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await fixb({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
