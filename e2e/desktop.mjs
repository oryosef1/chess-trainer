// Desktop mode (docs/specs/2026-12-19-desktop.md) at 3440x1440, 2560x1440 and 1920x1080: every route in ROUTES, then the board screens (a tree
// line, a drill, a puzzle deck, the review step and its line mode, analysis, sparring, Blindfold) and the prep page:
// - no sideways scroll; no overlapping boxes (the board, the top bar, the blocks of the page, the action bar); the board and its ◀ ▶ fit the height
// - the board is at least 80% of the viewport's height on a board screen; the text column is at most 75ch (of its own text) beside a board and in a list
// - Games and Me: the list beside its detail (a game's summary, the weekly report, settings), the open row marked, no id twice; a board screen leaves it out
// - the keys: Enter, H, Esc, F, ← →, and the review's line mode (the main ▶ steps the line, Enter and Esc go back to the game)
// - Hebrew at 3440: the sidebar, Today's columns and the list on the right, the board still on the left
// - a 1280 screen keeps its layout (no list beside a detail)
// The game screens need CT_BACKUP (the private backup); the route sweep runs without it. Shots: e2e/shots/desktop-<screen>-3440[-he].
import { openApp, loadBackup, errors, noHorizontalScroll, shot, seedLook, ROUTES, alapinOn, barClick } from './helpers.mjs';
import { existsSync } from 'node:fs';
import { walk } from './deskwalk.mjs';

// the six tab pages: at 3440 each uses at least 70% of the viewport's width (decided 2026-12-21)
const TABS = ['today', 'train', 'openings', 'games', 'me', 'settings'];
const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
async function ctxPage(browser, url, { w, h, lang = 'en' }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark', serviceWorkers: 'block', baseURL: url });
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
  await seedLook(ctx);
  return { ctx, page: await ctx.newPage() };
}

// The screen as boxes: which kind it is, the board, the text column and its ch, the blocks that overlap (at the top of the page and scrolled to
// its end: a sticky bar sits on the text only while it is stuck), what sticks out of the viewport.
const look = page => page.evaluate(async () => {
  const root = [...document.querySelectorAll('main#anaview, main#view')].find(m => !m.hidden);
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.position !== 'fixed'; };
  const box = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const name = e => (e.id ? '#' + e.id : '') + '.' + String(e.className || '').split(' ').filter(Boolean).slice(0, 2).join('.') || e.tagName.toLowerCase();
  const bw = root.querySelector(':scope > .boardwrap'), board = bw && [...bw.querySelectorAll('.board')].find(vis);
  const split = !!root.querySelector(':scope > .dsk-list');
  const probe = document.createElement('span'); probe.textContent = '0'.repeat(100); probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;inset:0 auto auto 0';
  root.appendChild(probe); const ch = probe.getBoundingClientRect().width / 100; probe.remove();
  const cols = getComputedStyle(root).gridTemplateColumns.split(' ').map(parseFloat).filter(x => !isNaN(x));
  const cs = getComputedStyle(root), inner = root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const session = document.body.classList.contains('session');
  const kind = board ? 'board' : split ? 'split' : session ? 'list' : 'page';
  const column = kind === 'board' || kind === 'split' ? cols[1] || 0 : kind === 'list' ? inner : 0;
  const overlaps = [], out = [];
  const pass = skip => {
    const els = [...root.children].filter(e => vis(e) && !e.matches(skip));
    if (bw) els.push(...[...bw.children].filter(e => vis(e) && e !== bw).map(e => e.matches('.rvbd') ? e.querySelector('.board') || e : e));
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = els[i], b = els[j]; if (a.contains(b) || b.contains(a)) continue;
      const A = box(a), B = box(b), ix = Math.min(A.r, B.r) - Math.max(A.x, B.x), iy = Math.min(A.b, B.b) - Math.max(A.y, B.y);
      if (ix > 4 && iy > 4) overlaps.push(`${name(a)} x ${name(b)} (${Math.round(ix)}x${Math.round(iy)})`);
    }
    for (const e of els) { const B = box(e); if (B.r > innerWidth + 1 || B.x < -1) out.push(`${name(e)} ${Math.round(B.x)}..${Math.round(B.r)}`); }
  };
  // the filled (main) buttons on a list-and-detail screen, by side
  const tint = document.createElement('i'); tint.style.background = 'var(--brand)'; root.appendChild(tint); const brand = getComputedStyle(tint).backgroundColor; tint.remove();
  const mains = !split ? [] : [...root.querySelectorAll('button, .btnlink')].filter(b => vis(b) && b.checkVisibility() && getComputedStyle(b).backgroundColor === brand).map(b => `${b.closest('.dsk-list') ? 'list' : 'page'} ${name(b)}`);
  window.scrollTo(0, 0); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  pass('#act, #actions, .actions');
  window.scrollTo(0, document.documentElement.scrollHeight); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  pass('.topbar');
  window.scrollTo(0, 0); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const B = board ? box(board) : null, W = bw ? box(bw) : null;
  const panel = bw ? [...root.children].filter(e => e !== bw && !e.matches('.topbar') && vis(e)).map(box) : [];
  // layout faults (reported 2026-12-20: many faults on a big screen): the header spans board and panel, the actions sit under their content, the graphs draw
  const bar = root.querySelector(':scope > .topbar'), act = [...root.children].find(e => e.matches('#act, #actions, .actions') && vis(e));
  const pn = bw ? [...root.children].filter(e => e !== bw && !e.matches('.topbar') && vis(e)) : [];
  const px = pn.length ? Math.max(...pn.map(e => box(e).r)) : 0, pl = pn.length ? Math.min(...pn.map(e => box(e).x)) : 0;
  const onPanel = !!root.querySelector(':scope > .panel.bs'); // the board screen (2026-12-22 ui plan): the bar heads the panel, level with the board's top
  const hdr = bar && B ? (onPanel ? { onPanel, l: Math.round(box(bar).x - pl), r: Math.round(px - box(bar).r), bot: Math.round(box(bar).y - box(bw).y) } : { l: Math.round(box(bar).x - box(bw).x), r: Math.round(px - box(bar).r), bot: Math.round(box(bw).y - box(bar).b) }) : null;
  const before = act ? pn.filter(e => e !== act && box(e).b <= box(act).y + 1) : [];
  const flat = document.documentElement.scrollHeight <= innerHeight + 2;
  const gap = act && before.length && flat ? Math.round(box(act).y - Math.max(...before.map(e => box(e).b))) : null;
  const graphs = [...root.querySelectorAll('.rvgraph')].filter(g => g.getClientRects().length && !g.hidden).map(g => { const l = g.querySelector('.gline'); return { h: Math.round(g.getBoundingClientRect().height), line: !!l && getComputedStyle(l).display !== 'none' && (l.getAttribute('points') || '').split(' ').length >= 2 && parseFloat(getComputedStyle(l).strokeWidth) >= 2 }; });
  const panelW = bw ? Math.round(px - pl) : null;
  const rb = document.querySelector('.roast .rboard'), roastBoard = rb ? { w: Math.round(rb.getBoundingClientRect().width), scroll: document.querySelector('.roast').scrollHeight > innerHeight + 2 } : null;
  // (2026-12-21, big-screen round 2) the panel beside the board: the empty height above and below its content block (text, lines, buttons, action bar)
  const void_ = B && pn.length ? { above: Math.round(Math.min(...pn.map(e => box(e).y)) - B.y), below: Math.round(B.b - Math.max(...pn.map(e => box(e).b))) } : null;
  // the header's title sits right beside the back arrow (English and Hebrew alike): the gap between the arrow's box and the title's box
  const xb = bar && bar.querySelector('.x'), tt = bar && bar.querySelector('.tt'); // (Home is in the "..." menu, or at the far end of the bar)
  const ttGap = B && xb && tt ? Math.round(Math.min(Math.abs(box(tt).x - box(xb).r), Math.abs(box(xb).x - box(tt).r))) : null;
  // how much of the text is smaller than 17 px (counted in characters; the boards, svg, hidden things and the move-quality badges, which are symbols, are not text to read)
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let chars = 0, small = 0; const smallBy = {};
  for (let n; (n = tw.nextNode());) { const t = n.textContent.trim(), pe = n.parentElement; if (!t || !pe || pe.closest('.board,svg,[hidden],script,style,.cm-chessboard,.lb') || !vis(pe)) continue; chars += t.length; const fs = parseFloat(getComputedStyle(pe).fontSize); if (fs < 17) { small += t.length; const k = name(pe) + ' ' + fs.toFixed(1) + 'px'; smallBy[k] = (smallBy[k] || 0) + t.length; } }
  // the stat cards (a number over its label): the cells fill the card, the number on the same side as its label
  const rtl = document.documentElement.classList.contains('rtl'), statBad = [];
  for (const st of root.querySelectorAll('.stat')) {
    if (!vis(st)) continue; const cells = [...st.children].filter(vis), sw = st.getBoundingClientRect().width;
    if (new Set(cells.map(c => Math.round(c.getBoundingClientRect().top))).size === 1 && cells.reduce((a, c) => a + c.getBoundingClientRect().width, 0) < sw * 0.97) statBad.push('cells fill ' + Math.round(cells.reduce((a, c) => a + c.getBoundingClientRect().width, 0)) + ' of ' + Math.round(sw));
    for (const c of cells) {
      const b = c.querySelector('b'), lab = [...c.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); if (!b || !lab) continue;
      const r1 = document.createRange(); r1.selectNodeContents(b); const r2 = document.createRange(); r2.selectNode(lab);
      const a = r1.getBoundingClientRect(), z = r2.getBoundingClientRect(), d = rtl ? Math.abs(a.right - z.right) : Math.abs(a.left - z.left);
      if (d > 24) statBad.push(`number ${Math.round(d)}px off its label`);
    }
  }
  // the width a page uses: from its first to its last block (the sidebar and the fixed bars are not part of it)
  const blocks = [...root.children].filter(e => vis(e) && !e.matches('.topbar, .syncslot')).map(box);
  const used = blocks.length ? Math.round(Math.max(...blocks.map(b => b.r)) - Math.min(...blocks.map(b => b.x))) : 0;
  const ids = [...root.querySelectorAll('[id]')].map(e => e.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  return { kind, oneCol: !!root.querySelector(':scope > .t2:is([data-page="today"],[data-page="learn"])'), board: B && { w: Math.round(B.w), h: Math.round(B.h), x: Math.round(B.x) }, wrapBottom: W && Math.round(W.b), vh: innerHeight, vw: innerWidth,
    panelX: panel.length ? Math.round(Math.min(...panel.map(p => p.x))) : null, chs: column && ch ? +(column / ch).toFixed(1) : null, overlaps: [...new Set(overlaps)].slice(0, 3), out: out.slice(0, 2),
    dup: [...new Set(dup)].slice(0, 3), hdr, gap, graphs, panelW, void: void_, ttGap, bodyPx: parseFloat(getComputedStyle(document.body).fontSize), smallText: chars ? +(small / chars).toFixed(3) : 0, smallBy: Object.entries(smallBy).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} x${v}`), statBad: statBad.slice(0, 2), used, roastBoard, mains, dir: getComputedStyle(root.querySelector(':scope > :not(.boardwrap):not(.dsk-list):not(.topbar)') || root).direction };
});

export async function desktop({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 120) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };
  // the checks every screen gets; -> its look
  const screen = async (page, dev, what, { needBoard = false, wide = false } = {}) => {
    const s = await noHorizontalScroll(page), L = await look(page), bad = [];
    if (!s.ok) bad.push(`sideways scroll ${s.scrollWidth}>${s.clientWidth}`);
    if (L.overlaps.length) bad.push('overlap ' + L.overlaps.join(', '));
    if (L.out.length) bad.push('outside ' + L.out.join(', '));
    if (L.dup.length) bad.push('ids twice ' + L.dup.join(','));
    if (needBoard && L.kind !== 'board') bad.push('no board screen: ' + L.kind);
    if (L.kind === 'board') {
      if (L.board.h < 0.8 * L.vh) bad.push(`board ${L.board.h} < 80% of ${L.vh}`);
      if (L.wrapBottom > L.vh + 1) bad.push(`the board and its row end at ${L.wrapBottom} > ${L.vh}`);
    }
    if (L.kind === 'board') {
      if (L.hdr && L.hdr.onPanel && (Math.abs(L.hdr.l) > 4 || Math.abs(L.hdr.r) > 4 || Math.abs(L.hdr.bot) > 4)) bad.push(`the header does not head the panel (left ${L.hdr.l}, right ${L.hdr.r}, below the board's top by ${L.hdr.bot})`);
      if (L.hdr && !L.hdr.onPanel && (L.hdr.l < -4 || L.hdr.l > 4 || L.hdr.r < -4 || L.hdr.r > 4 || L.hdr.bot < -2)) bad.push(`the header does not span the board and the panel (left ${L.hdr.l}, right ${L.hdr.r}, above the board by ${L.hdr.bot})`);
      if (L.gap != null && L.gap > 56) bad.push(`its actions sit ${L.gap}px under the content`);
      if (L.panelW < 480) bad.push(`panel ${L.panelW}px wide`);
    }
    if (L.kind === 'board' && L.void) {
      // a panel shorter than the board: its block sits in the middle of the board's height (empty above and below, neither more than 60% of the free height, none more than X = 700 px under it)
      const free = L.void.above + L.void.below;
      if (L.void.below > 700) bad.push(`${L.void.below}px of empty space under the panel`);
      if (free > 300 && (L.void.below > 0.6 * free || L.void.above > 0.6 * free)) bad.push(`the panel's content is not centred beside the board (${L.void.above}px above, ${L.void.below}px below)`);
    }
    if (L.kind === 'board' && L.ttGap != null && L.ttGap > 40) bad.push(`the title sits ${L.ttGap}px from the back arrow`);
    if (L.vw >= 3000) {
      if (L.bodyPx < 17) bad.push(`body text ${L.bodyPx}px < 17`);
      if (L.smallText > 0.1) bad.push(`${Math.round(L.smallText * 100)}% of the text is under 17px (${L.smallBy.join('; ')})`);
    }
    if (L.roastBoard && (L.roastBoard.w < 0.5 * L.vh || L.roastBoard.scroll)) bad.push(`the roast's board is ${L.roastBoard.w}px (at least ${Math.round(0.5 * L.vh)})${L.roastBoard.scroll ? ' and the card scrolls' : ''}`);
    if (L.statBad.length) bad.push('stat card: ' + L.statBad.join(', '));
    if (wide && !L.oneCol && L.vw >= 3000 && L.used < 0.7 * L.vw) bad.push(`the page uses ${L.used}px of ${L.vw} (under 70%)`);
    for (const g of L.graphs) if (g.h < 64 || !g.line) bad.push(`a graph ${g.h}px high ${g.line ? '' : 'with no line drawn'}`);
    if ((L.kind === 'board' || L.kind === 'list' || L.kind === 'split') && L.chs > 75) bad.push(`text column ${L.chs}ch`);
    if (L.mains.length > 1) bad.push(`two main buttons: ${L.mains.join(', ')}`);
    check(dev, what, !bad.length, bad.join(' | ') || `${L.kind}${L.board ? ' board ' + L.board.h : ''}${L.chs ? ' ' + L.chs + 'ch' : ''}`);
    return L;
  };

  for (const [w, h] of [[3440, 1440], [2560, 1440], [1920, 1080]]) {
    const dev = `${w}x${h}`, big = w === 3440; const { ctx, page } = await ctxPage(browser, url, { w, h }); const errs = errors(page);
    try {
      await openApp(page, 'today');
      if (backup) { await loadBackup(page, backup); await alapinOn(page); }
      // every route
      for (const r of ROUTES) { await go(page, r, r === 'today' ? 2200 : 1500); await screen(page, dev, `#${r}`); }
      await go(page, 'today', 2200); if (big) await shot(page, 'desktop-today-3440');
      const tg = await page.evaluate(() => ['.t2day', '.t2info'].map(q => { const e = document.querySelector('.t2cols > ' + q); return e ? Math.round(e.getBoundingClientRect().left) : null; }));
      check(dev, 'Today: the steps and the day beside them, left to right', tg.every(x => x != null) && tg[0] < tg[1], tg.join(','));
      if (backup) {
        // a tree line (learning its first piece), a drill, sparring, the analysis board, Blindfold
        await go(page, 'dragon', 1500); await page.evaluate(() => { const d = document.querySelector('#opchapters details.tgroup'); if (d) d.open = true; }); await page.click('main a.item[data-p]'); await sleep(page, 1800);
        await screen(page, dev, 'a tree line (learning)', { needBoard: true }); if (big) await shot(page, 'desktop-line-3440');
        for (const [r, ms] of [['bcdrill', 2500], ['swapdrill', 2500], ['spar-white-p-w-al-d5', 2500], ['analysis', 2500], ['deck', 1800], ['blind', 1800]]) {
          await go(page, r, ms); await screen(page, dev, `#${r} (board screen)`, { needBoard: true });
          if (r === 'analysis' && big) await shot(page, 'desktop-analysis-3440');
        }
        // a game against the coach (its clocks sit with the board), then leave it
        await go(page, 'play', 1500); await page.click('#go'); await sleep(page, 3500);
        await screen(page, dev, 'a game against the coach', { needBoard: true });
        await page.evaluate(() => { window.__ct.S.guard = null; }); await go(page, 'today', 1500); // (no "Leave?" for the game)
        // the prep page (made by opening, no network)
        await go(page, 'scout', 1200); await page.click('#byop > summary'); await page.fill('#bname', 'Desk prep'); await page.click('#bcol [data-c="w"]'); await page.fill('#bq', 'najdorf');
        await page.waitForSelector('#bsug [data-on="Sicilian Defense: Najdorf Variation"]', { timeout: 20000 }); await page.click('#bsug [data-on="Sicilian Defense: Najdorf Variation"]'); await page.click('#bgo');
        await page.waitForFunction(() => /^#prep-p/.test(location.hash) && !!document.querySelector('.prepline'), null, { timeout: 30000 }); await sleep(page, 800);
        await screen(page, dev, 'the prep page');

        // Games: the list beside a game's summary; the open row marked; a row opens its summary beside the same list (which keeps its place)
        await go(page, 'games', 3500);
        const g1 = await page.evaluate(() => ({ list: !!document.querySelector('main#view > .dsk-list'), sum: !!document.querySelector('main#view > #kr-start'), cur: document.querySelector('.dsk-list a.dsk-cur')?.getAttribute('href') || '', tabs: getComputedStyle(document.querySelector('.tabs')).display !== 'none', x: (() => { const a = document.querySelector('.dsk-list')?.getBoundingClientRect(), b = document.querySelector('#kr-start')?.getBoundingClientRect(); return a && b ? [Math.round(a.left), Math.round(b.left)] : null; })() }));
        check(dev, 'Games: the list on the left, the start of the open game\'s review beside it, its row marked, the sidebar shown', g1.list && g1.sum && /^#game-/.test(g1.cur) && g1.tabs && g1.x && g1.x[0] < g1.x[1], JSON.stringify(g1));
        await screen(page, dev, 'Games (list and summary)'); if (big) await shot(page, 'desktop-games-3440');
        // one main button: the summary's, the list's "Review your last game" beside it is secondary (and Enter is the page's); a page without one gives it back
        const two = () => page.evaluate(() => { const b = document.querySelector('.dsk-list #greview'), k = document.querySelector('[aria-keyshortcuts~="Enter"]');
          return { there: !!b, quiet: !!b && b.classList.contains('alt'), enter: k ? `${k.closest('.dsk-list') ? 'list' : 'page'} ${k.id}` : '' }; });
        const q1 = await two();
        await page.evaluate(() => { window.__acts = document.querySelector('main#view > .actions'); window.__acts.remove(); }); await sleep(page, 300);
        const q2 = await two();
        await page.evaluate(() => { document.querySelector('main#view').append(window.__acts); }); await sleep(page, 300);
        check(dev, 'Games: one main button, the summary\'s (Enter is its), "Review your last game" secondary beside it and main again without it', q1.there && q1.quiet && /^page /.test(q1.enter) && q2.there && !q2.quiet && (await two()).quiet, JSON.stringify({ q1, q2 }));
        // the game Games opens by itself is a preview: 5 s later it is still not reviewed (no summary seen, nothing marked); Start review makes it his review
        // Full game is a board screen (no list); its summary, beside the list, is a row of its menu
        const fullGame = async () => { await page.click('main#view > .topbar .tmb'); await page.click('#krfull'); await sleep(page, 2500); await barClick(page, '#rv-sum'); await sleep(page, 2000); };
        if (big) {
          await sleep(page, 5000);
          const rv = () => page.evaluate(() => { const rid = document.querySelector('.dsk-list a.dsk-cur')?.getAttribute('href').replace('#game-', ''), S = window.__ct.S, g = S.byRid[rid], r = g && S.reviews[g.id];
            return { rid, loss: !!g && S.cls[g.id].score === 0, imported: !!g && S.imported.has(g.id), done: !!(r && r.done), sum: !!(r && r.sum), seen: (r && r.seen || []).length }; });
          const p0 = await rv();
          check(dev, 'Games: the loss it opens by itself is a preview, still not reviewed after 5 s', p0.loss && p0.imported && !p0.done && !p0.sum && !p0.seen, JSON.stringify(p0));
          await page.click('#krgo'); await sleep(page, 1500);
          await page.click('.bs #hint'); await sleep(page, 400); await page.click('.bs #hint'); await sleep(page, 900);
          const kp = await page.evaluate(rid => { const S = window.__ct.S, r = S.reviews[S.byRid[rid].id]; return (r && r.kp || []).length; }, p0.rid);
          check(dev, 'Games: Start review makes the preview his review (the answered moment is kept)', kp >= 1, `${kp} answered`);
          await fullGame();
          const p1 = await rv();
          check(dev, 'Games: its Full game counts as the summary seen, the list beside its summary', p1.rid === p0.rid && p1.sum, JSON.stringify(p1));
          // a filter chip clicked, then Enter: the chip's own (the list again), never the summary's "Fix my mistakes"
          await page.click('.dsk-list #gfind'); await sleep(page, 500);   // the chips are behind "Filter and search"
          await page.click('.dsk-list #gf [data-f="loss"]'); await sleep(page, 1500);
          const c0 = await page.evaluate(() => ({ f: document.activeElement?.dataset?.f || '', in: !!document.activeElement?.closest('.dsk-list'), hash: location.hash }));
          await page.keyboard.press('Enter'); await sleep(page, 1500);
          const c1 = await page.evaluate(() => ({ hash: location.hash, board: !!document.querySelector('main#view > .boardwrap'), f: document.activeElement?.dataset?.f || '' }));
          check(dev, 'keys: Enter after a click on a filter chip is the chip\'s, not "Fix my mistakes"', c0.f === 'loss' && c0.in && c1.hash === c0.hash && !c1.board, JSON.stringify({ c0, c1 }));
          await page.click('.dsk-list #gf [data-f="all"]'); await sleep(page, 1500);
          // the games still being classified at the first paint: the game Games opens is picked again once they are (not after he picked one)
          const rp = await page.evaluate(async () => {
            const S = window.__ct.S, sleep = ms => new Promise(r => setTimeout(r, ms));
            S.clsStale.add('desk-e2e'); location.hash = 'today'; await sleep(800); location.hash = 'games'; await sleep(2500);
            const first = document.querySelector('.dsk-list a.dsk-cur')?.getAttribute('href'), g = first && S.byRid[first.replace('#game-', '')];
            if (!g) return { first };
            S.reviews[g.id] = { id: g.id, flags: {}, done: true }; S.clsStale.delete('desk-e2e'); window.__ct.routeIdle(); await sleep(3000);
            return { first, now: document.querySelector('.dsk-list a.dsk-cur')?.getAttribute('href'), hash: location.hash, sum: !!document.querySelector('main#view > #kr-start') };
          });
          check(dev, 'Games: picked before the games were classified, it picks again once they are (the newest loss not reviewed)', !!rp.now && rp.now !== rp.first && rp.hash === '#games' && rp.sum, JSON.stringify(rp));
        }
        await page.evaluate(() => { const a = document.querySelector('.dsk-list'); a.scrollTop = 600; });
        // (a reviewed game's row: it opens on its start page, beside the list; one not reviewed opens on its first question, below)
        const href = await page.evaluate(() => { const rows = [...document.querySelectorAll('.dsk-list a.item[href^="#game-"]')].filter(a => !a.classList.contains('dsk-cur')); const a = rows.find(r => r.getBoundingClientRect().top > 200 && r.getBoundingClientRect().bottom < innerHeight - 50) || rows[3];
          const S = window.__ct.S, g = S.byRid[a.getAttribute('href').replace('#game-', '')]; S.reviews[g.id] = { id: g.id, flags: {}, done: true }; return a.getAttribute('href'); });
        const st0 = await page.evaluate(() => document.querySelector('.dsk-list').scrollTop);
        await page.click(`.dsk-list a[href="${href}"]`); await sleep(page, 3500);
        const g2 = await page.evaluate(() => ({ hash: location.hash, cur: document.querySelector('.dsk-list a.dsk-cur')?.getAttribute('href'), st: document.querySelector('.dsk-list')?.scrollTop, sum: !!document.querySelector('main#view > #kr-start'), x: !!document.querySelector('main#view > .topbar .x:not([hidden])') && getComputedStyle(document.querySelector('main#view > .topbar .x')).visibility }));
        check(dev, 'Games: a row opens the start of its review beside the same list, which keeps its place', g2.hash === href && g2.cur === href && g2.sum && Math.abs(g2.st - st0) < 2, JSON.stringify({ ...g2, st0, href }));
        // background work (a game analysed): the list draws again in place, its scroll and marked row kept, the summary beside it untouched
        const chg = await page.evaluate(() => {
          // a row says To review or Reviewed. Not the game the main button offers, when there is another: reviewing that one takes the button
          // away, the list gets shorter, and a list scrolled to its end cannot keep its place
          const S = window.__ct.S, wait = '#game-' + document.querySelector('.dsk-list #greview')?.dataset.rid;
          const open = [...document.querySelectorAll('.dsk-list a.item[href^="#game-"]')].filter(a => !a.classList.contains('dsk-cur') && /To review/.test(a.textContent)), row = open.find(a => a.getAttribute('href') !== wait) || open[0];
          if (!row) return null; const g = S.byRid[row.getAttribute('href').replace('#game-', '')];
          S.reviews[g.id] = { id: g.id, flags: {}, done: true }; document.querySelector('#kr-start').dataset.keep = '1';
          row.focus({ preventScroll: true }); // (a row with the focus keeps it)
          const a = document.querySelector('.dsk-list'); window.__redraws = 0; new MutationObserver(() => window.__redraws++).observe(a, { childList: true });
          for (let i = 0; i < 5; i++) window.__ct.routeIdle(); // five games finished at once: one redraw
          return row.getAttribute('href');
        });
        await sleep(page, 1500);
        const g3 = await page.evaluate(h => { const row = document.querySelector(`.dsk-list a[href="${h}"]`); return { row: row ? row.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '', st: document.querySelector('.dsk-list')?.scrollTop, cur: document.querySelector('.dsk-list a.dsk-cur')?.getAttribute('href'), keep: document.querySelector('main#view > #kr-start')?.dataset.keep || '', hash: location.hash, focus: document.activeElement?.getAttribute('href') || '', redraws: window.__redraws }; }, chg);
        check(dev, 'Games: background work redraws the list beside the review in place (the row now reviewed; scroll, marked row and the start of the review kept)', !!chg && /Reviewed/.test(g3.row) && Math.abs(g3.st - g2.st) < 2 && g3.cur === href && g3.keep === '1' && g3.hash === href, JSON.stringify({ chg, ...g3, st2: g2.st }));
        check(dev, 'Games: five finished games redraw the list once, the focused row keeps the focus', g3.redraws === 1 && g3.focus === chg, JSON.stringify({ redraws: g3.redraws, focus: g3.focus, chg }));
        await fullGame();
        const g4 = await page.evaluate(() => ({ list: !!document.querySelector('main#view > .dsk-list'), sum: !!document.querySelector('main#view > #rv-summary'), cur: document.querySelector('.dsk-list a.dsk-cur')?.getAttribute('href') || '' }));
        check(dev, 'Games: the Full game\'s summary is beside the same list, its row still marked', g4.list && g4.sum && g4.cur === href, JSON.stringify({ g4, href }));
        await screen(page, dev, 'Games (list and full summary)');
        // the step-through is a board screen with no list; Back to the summary brings the list back
        await page.click(await page.$('#rv-mine') ? '#rv-mine' : '#rv-start'); await sleep(page, 2000);
        const L3 = await screen(page, dev, 'the review step', { needBoard: true });
        check(dev, 'the review step: no list beside it, the board left of the text', !(await page.$('main#view > .dsk-list')) && L3.board && L3.panelX > L3.board.x + L3.board.w, JSON.stringify(L3.board) + ' ' + L3.panelX);
        if (big) await shot(page, 'desktop-review-3440');
        if (big) {
          // keys: → ← step the game, F flips the board
          const at = () => page.evaluate(() => document.querySelector('#moveinfo')?.textContent || '');
          const a0 = await at(); await page.keyboard.press('ArrowRight'); await sleep(page, 700); const a1 = await at(); await page.keyboard.press('ArrowLeft'); await sleep(page, 700); const a2 = await at();
          check(dev, 'keys: → and ← step through the game', a1 !== a0 && a2 === a0, `${a0} | ${a1} | ${a2}`);
          const o0 = await page.evaluate(() => window.__tb.orient); await page.keyboard.press('f'); await sleep(page, 800); const o1 = await page.evaluate(() => window.__tb.orient);
          await page.keyboard.press('f'); await sleep(page, 800);
          check(dev, 'keys: F flips the board', o0 !== o1, `${o0} -> ${o1}`);
          // line mode: one ◀ ▶ (the main one steps the line), one "Back to the game" (Enter, Esc)
          const lineAt = await page.evaluate(() => { const b = [...document.querySelectorAll('#mv button')].find(x => x.className.includes('l-')); return b ? +b.dataset.i : null; });
          if (lineAt) { await page.click(`#mv button[data-i="${lineAt}"]`); await sleep(page, 1200); }
          if (await page.$('#rv-line:not([hidden])')) {
            await barClick(page, '#rv-line'); await sleep(page, 1200);
            const ln = () => page.evaluate(() => ({ di: document.querySelector('#rv-linebox .di')?.textContent || '', own: [...document.querySelectorAll('#rv-linebox .demo button')].filter(b => b.getClientRects().length).length,
              bar: [...document.querySelectorAll('#gameact button')].filter(b => b.getClientRects().length).map(b => b.id), more: ['rv-sum', 'playhere', 'analyze'].some(id => { const b = document.getElementById(id); return !!b && !b.hidden; }), nav: [...document.querySelectorAll('.boardwrap .nav button')].every(b => !b.disabled), title: document.querySelector('#rv-lback')?.title || '' }));
            const l0 = await ln(); await page.click('#nextm'); await sleep(page, 900); const l1 = await ln(); await page.keyboard.press('ArrowRight'); await sleep(page, 900); const l2 = await ln();
            await page.keyboard.press('ArrowLeft'); await sleep(page, 900); const l3 = await ln();
            check(dev, 'line mode: the main ▶ and → step the line, its own ◀ ▶ and the other buttons go, one "Back to the game"', l0.own === 0 && l0.nav && !l0.more && l0.bar.join() === 'rv-lback' && /^0 /.test(l0.di) && /^1 /.test(l1.di) && /^2 /.test(l2.di) && /^1 /.test(l3.di), JSON.stringify({ l0, l1: l1.di, l2: l2.di, l3: l3.di }));
            check(dev, 'line mode: "Back to the game" shows Enter and Esc', /Enter/.test(l0.title) && /Esc/.test(l0.title), l0.title);
            await page.keyboard.press('Enter'); await sleep(page, 900);
            const b1 = await page.evaluate(() => ({ line: !!document.querySelector('#rv-linebox'), lback: !!document.querySelector('#rv-lback')?.getClientRects().length, hash: location.hash }));
            check(dev, 'line mode: Enter goes back to the game', !b1.line && !b1.lback && /^#game-/.test(b1.hash), JSON.stringify(b1));
            await barClick(page, '#rv-line'); await sleep(page, 900); await page.keyboard.press('Escape'); await sleep(page, 900);
            const b2 = await page.evaluate(() => ({ line: !!document.querySelector('#rv-linebox'), board: !!document.querySelector('main#view > .boardwrap'), hash: location.hash }));
            check(dev, 'line mode: Esc goes back to the game (not out of the review)', !b2.line && b2.board && /^#game-/.test(b2.hash), JSON.stringify(b2));
          } else check(dev, 'line mode: a move with a line to show', false, 'no Show line on ' + lineAt);
        }
        await barClick(page, '#rv-sum'); await sleep(page, 1500);
        const st3 = await page.evaluate(() => document.querySelector('main#view > .dsk-list')?.scrollTop);
        check(dev, 'Back to the summary: the list beside it again, where it was', st3 != null && Math.abs(st3 - g2.st) < 2 && !!(await page.$('main#view > #rv-summary')), `${st3} vs ${g2.st}`);
        // Me: the Me page beside the weekly report; Settings beside it too; the roast stays full screen
        await go(page, 'me', 2500);
        const m1 = await page.evaluate(() => ({ list: document.querySelector('main#view > .dsk-list')?.dataset.list, week: /Weekly report/.test(document.querySelector('main#view > .topbar')?.textContent || ''), cur: document.querySelector('.dsk-list .dsk-cur')?.getAttribute('href') || '', top: document.querySelector('.dsk-list')?.scrollTop }));
        check(dev, 'Me: the Me page beside the weekly report, its row marked, the list at its top', m1.list === 'me' && m1.week && m1.cur === '#week' && m1.top === 0, JSON.stringify(m1));
        await screen(page, dev, 'Me (list and report)'); if (big) await shot(page, 'desktop-me-3440');
        // Me's Details pages (one truth: #me-spots ...) open beside it too, their row marked; the list keeps its place
        const subs = await page.evaluate(() => [...document.querySelectorAll('.dsk-list #me-details a[href^="#me-"]')].map(a => a.getAttribute('href')));
        check(dev, 'Me: its Details rows are there', subs.length >= 4, subs.join(' '));
        for (const hr of subs) {
          await page.click(`.dsk-list a[href="${hr}"]`); await sleep(page, 1800);
          const d = await page.evaluate(() => ({ hash: location.hash, list: document.querySelector('main#view > .dsk-list')?.dataset.list, cur: document.querySelector('.dsk-list .dsk-cur')?.getAttribute('href'), bar: !!document.querySelector('main#view > .topbar') }));
          check(dev, `Me: ${hr} opens beside the Me page, its row marked`, d.hash === hr && d.list === 'me' && d.cur === hr && d.bar, JSON.stringify(d));
          await screen(page, dev, `${hr} beside Me`);
        }
        // skills: the Skills page and a skill take the whole screen (a grid of cards, docs/specs/2026-12-18-skills.md "The Skills page"), no list beside them
        await go(page, 'me', 2000);
        if (await page.$('.dsk-list a[href="#me-skills"]')) {
          await page.click('.dsk-list a[href="#me-skills"]'); await sleep(page, 2000);
          const k1 = await page.evaluate(() => ({ hash: location.hash, aside: !!document.querySelector('main#view > .dsk-list'), cards: document.querySelectorAll('main#view .skcard').length, open: document.querySelectorAll('main#view .skcard[data-open="1"]').length }));
          check(dev, 'Skills: the Skills page on the whole screen, its cards open', k1.hash === '#me-skills' && !k1.aside && k1.cards === 8 && k1.open === 8, JSON.stringify(k1));
          await screen(page, dev, '#me-skills');
          await page.click('main#view .skcard .skmore'); await sleep(page, 2000);
          const k2 = await page.evaluate(() => ({ hash: location.hash, aside: !!document.querySelector('main#view > .dsk-list'), head: !!document.querySelector('#skill-head') }));
          check(dev, 'Skills: a skill opens on the whole screen', /^#skill-/.test(k2.hash) && !k2.aside && k2.head, JSON.stringify(k2));
          await screen(page, dev, `${k2.hash} on the whole screen`);
        } else check(dev, 'Skills: the card on Me', false, 'no #me-skills link on Me');
        // Settings from Me's gear: beside the Me page; Esc goes back to where he came from (the top bar's back), Me
        await go(page, 'me', 2000); await page.click('.dsk-list a[href="#settings"]'); await sleep(page, 2000);
        check(dev, 'Settings opens beside the Me page', (await page.evaluate(() => location.hash === '#settings' && document.querySelector('main#view > .dsk-list')?.dataset.list)) === 'me', '');
        await screen(page, dev, 'Settings beside Me');
        if (big) {
          await page.keyboard.press('Escape'); await sleep(page, 1800);
          check(dev, 'keys: Esc closes a sub-page of Me back to Me', await page.evaluate(() => location.hash === '#me' && !!document.querySelector('main#view > .dsk-list')), await page.evaluate(() => location.hash));
          // Enter on Today starts the Next block; Esc comes back; H on a puzzle gives the hint
          await go(page, 'today', 2500); await page.keyboard.press('Enter'); await sleep(page, 2500);
          const t1 = await page.evaluate(() => ({ hash: location.hash, bar: !!document.querySelector('.topbar') }));
          check(dev, 'keys: Enter starts the Next block on Today', t1.hash !== '#today' || t1.bar, JSON.stringify(t1));
          await page.keyboard.press('Escape'); await sleep(page, 2000);
          check(dev, 'keys: Esc leaves it', await page.evaluate(() => location.hash === '#today' && !document.querySelector('.topbar')), await page.evaluate(() => location.hash));
          await go(page, 'deck', 2000); const hb = await page.evaluate(() => document.querySelector('#msg')?.textContent || '');
          await page.keyboard.press('h'); await sleep(page, 600);
          const ha = await page.evaluate(() => ({ msg: document.querySelector('#msg')?.textContent || '', marks: document.querySelectorAll('#b .marker, #b g.arrow').length }));
          check(dev, 'keys: H gives the hint on a board screen', ha.msg !== hb || ha.marks > 0, JSON.stringify(ha));
        }
      }
      if (backup) { // every screen and session state (e2e/deskwalk.mjs): the same checks, shots big-<screen>-3440
        await walk(page, { on: async (name, o) => { await screen(page, dev, `walk ${name}`, { needBoard: !!o.board, wide: TABS.includes(name) }); if (big) await shot(page, `big-${name}-3440`); } });
      }
    } catch (e) { check(dev, 'run finished', false, String(e).slice(0, 200)); await shot(page, `desktop-crash-${dev}`).catch(() => {}); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await ctx.close();
  }

  // Hebrew at 3440: the screens again; the sidebar, Today's columns and the list on the right; the board stays on the left, its text right to left
  { const dev = '3440-he'; const { ctx, page } = await ctxPage(browser, url, { w: 3440, h: 1440, lang: 'he' }); const errs = errors(page);
    try {
      await openApp(page, 'today');
      if (backup) { await loadBackup(page, backup); await alapinOn(page); }
      for (const r of ROUTES) { await go(page, r, r === 'today' ? 2200 : 1500); await screen(page, dev, `#${r}`); }
      await go(page, 'today', 2200); await shot(page, 'desktop-today-3440-he');
      const t = await page.evaluate(() => ({ tabs: Math.round(document.querySelector('.tabs').getBoundingClientRect().left), cols: ['.t2day', '.t2info'].map(q => Math.round(document.querySelector('.t2cols > ' + q)?.getBoundingClientRect().left ?? -1)) }));
      check(dev, 'Hebrew: the sidebar on the right, Today\'s columns from the right (the steps first)', t.tabs > 3000 && t.cols[0] > t.cols[1] && t.cols[1] > 0, JSON.stringify(t));
      if (backup) {
        await go(page, 'dragon', 1500); await page.evaluate(() => { const d = document.querySelector('#opchapters details.tgroup'); if (d) d.open = true; }); await page.click('main a.item[data-p]'); await sleep(page, 1800);
        const L = await screen(page, dev, 'a tree line (learning)', { needBoard: true }); await shot(page, 'desktop-line-3440-he');
        check(dev, 'Hebrew: the board on the left, the text beside it right to left', L.board && L.panelX > L.board.x + L.board.w && L.dir === 'rtl', JSON.stringify({ b: L.board, p: L.panelX, dir: L.dir }));
        await go(page, 'analysis', 2500); await screen(page, dev, '#analysis', { needBoard: true }); await shot(page, 'desktop-analysis-3440-he');
        await go(page, 'games', 3500); await screen(page, dev, 'Games (list and summary)'); await shot(page, 'desktop-games-3440-he');
        const g = await page.evaluate(() => { const a = document.querySelector('.dsk-list')?.getBoundingClientRect(), b = document.querySelector('#kr-start')?.getBoundingClientRect(); return a && b ? [Math.round(a.left), Math.round(b.left)] : null; });
        check(dev, 'Hebrew: the list on the right of its detail', g && g[0] > g[1], JSON.stringify(g));
        await page.click('main#view > .topbar .tmb'); await page.click('#krfull'); await sleep(page, 2500); await barClick(page, '#rv-sum'); await sleep(page, 2000);
        await page.click(await page.$('#rv-mine') ? '#rv-mine' : '#rv-start'); await sleep(page, 2000);
        const R = await screen(page, dev, 'the review step', { needBoard: true }); await shot(page, 'desktop-review-3440-he');
        check(dev, 'Hebrew: the review board on the left', R.board && R.panelX > R.board.x + R.board.w, JSON.stringify(R.board) + ' ' + R.panelX);
        await go(page, 'me', 2500); await screen(page, dev, 'Me (list and report)'); await shot(page, 'desktop-me-3440-he');
      }
      if (backup) await walk(page, { on: async (name, o) => { await screen(page, dev, `walk ${name}`, { needBoard: !!o.board, wide: TABS.includes(name) }); await shot(page, `big-${name}-3440-he`); } });
    } catch (e) { check(dev, 'run finished', false, String(e).slice(0, 200)); await shot(page, 'desktop-crash-he').catch(() => {}); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await ctx.close(); }

  // a 1280 screen: no list beside a detail (the layout below desktop mode is unchanged)
  if (backup) { const dev = '1280x900'; const { ctx, page } = await ctxPage(browser, url, { w: 1280, h: 900 });
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); await alapinOn(page);
      for (const r of ['games', 'me', 'week']) { await go(page, r, 2000); check(dev, `#${r}: as before, no list beside a detail`, !(await page.$('.dsk-list')) && !(await page.evaluate(() => document.body.classList.contains('dsk-split'))), ''); }
      const fs = await page.evaluate(() => getComputedStyle(document.querySelector('main#view p, main#view .item') || document.body).fontSize);
      check(dev, 'the text keeps its size (--desk-scale 1)', await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--desk-scale').trim() === '' && getComputedStyle(document.body).fontSize === '16px'), fs);
    } catch (e) { check(dev, 'run finished', false, String(e).slice(0, 200)); }
    await ctx.close(); }

  console.table(rows);
  if (fails.length) console.log('FAILED:\n' + fails.join('\n'));
  return fails.length;
}
