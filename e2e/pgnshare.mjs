// PGN export and sharing (js/pgn.js, js/pgnshare.js): the game review's Share button opens the in-app sheet; Copy PGN puts text that chess.js reads on the
// clipboard (headers, his game's moves, clocks); Download .pgn fires a file named me-vs-opponent-date; the options (side lines, labels) are remembered and change the
// text (variations in brackets, NAGs and [%eval]); Share calls navigator.share with the PGN (hidden where the browser has none); the Lichess link is a link he taps;
// Copy FEN gives the position on screen. The analysis board and the Games list share too. Phone (390) and 3440 wide, English and Hebrew.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=pgnshare node e2e/run.mjs   (CT_ONLY=phone-en,3440-he)
// Shots: e2e/shots/pgnshare-{phone,3440}-{en,he}.png, pgnshare-list-{phone,3440}-{en,he}.png
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { read } from '../js/gamelink.js';
import { launch, openApp, loadBackup, errors, shot, visibleEnglish, opponentNames, seedLook, noHorizontalScroll, barClick } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const playUci = (page, u) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [u.slice(0, 2), u.slice(2, 4)]);
const HE = /[֐-׿]/;

async function ctx3440(browser, url, lang) {
  const ctx = await browser.newContext({ viewport: { width: 3440, height: 1440 }, colorScheme: 'dark', serviceWorkers: 'block', baseURL: url });
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
  await seedLook(ctx);
  const page = await ctx.newPage();
  return { page, ctx, close: () => ctx.close() };
}
// the PGN as chess.js reads it: { moves (SAN), headers, comments, text }; null when it does not parse
const parsePgn = text => { try { const c = new Chess(); c.loadPgn(text); return { moves: c.history(), headers: c.getHeaders(), comments: c.getComments(), text }; } catch (e) { return null; } };
// the variations of a PGN: [{ at: index of the main move it replaces, sans }]; comments and NAGs dropped
function variationsOf(text) {
  const toks = text.replace(/^\[.*\]$/gm, '').replace(/\{[^}]*\}/g, ' ').replace(/\$\d+/g, ' ').match(/\(|\)|[^\s()]+/g) || [], out = []; let main = -1, depth = 0, cur = null;
  for (const t of toks) {
    if (t === '(') { depth++; if (depth === 1) cur = { at: main, sans: [] }; } else if (t === ')') { if (depth === 1) out.push(cur); depth--; }
    else if (/^\d+\.+$/.test(t) || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) continue;
    else if (depth === 0) main++; else if (depth === 1) cur.sans.push(t);
  }
  return out;
}
const sheet = page => page.evaluate(() => { const s = document.querySelector('#shsheet'); if (!s) return null; const q = x => s.querySelector(x), vis = e => !!e && !e.hidden && !e.closest('[hidden]') && e.getClientRects().length > 0;
  return { title: s.querySelector('.sh b')?.textContent.trim(), dialog: s.getAttribute('role') === 'dialog', modal: s.getAttribute('aria-modal') === 'true', who: q('.shwho')?.textContent.trim() || '', vars: q('#sh-vars')?.checked, labels: q('#sh-labels')?.checked, nvars: +(q('.shopt .tag')?.textContent || 0),
    copy: vis(q('#sh-copy')), share: vis(q('#sh-share')), dl: vis(q('#sh-dl')), li: vis(q('#sh-li')), fen: vis(q('#sh-fen')), href: q('#sh-li')?.href || '', target: q('#sh-li')?.target, rel: q('#sh-li')?.rel, text: q('#sh-text')?.value || '',
    buttons: [...s.querySelectorAll('.shacts button')].filter(vis).map(b => b.textContent.trim()), rtl: getComputedStyle(s.querySelector('.sheet')).direction, active: document.activeElement?.id || '' }; });
const toastText = page => page.evaluate(() => document.querySelector('.shtoast')?.textContent.trim() || '');
const clip = page => page.evaluate(() => navigator.clipboard.readText());
// the PGN part of the sheet is folded under the link: most checks here are about it
const more = page => page.evaluate(() => { const d = document.querySelector('#sh-more'); window.__folded = !d.open; d.open = true; return true; });
const openSheet = async (page, sel = '.topbar .shr') => { await barClick(page, sel); return (await waitFor(page, () => !!document.querySelector('#shsheet'), 5000)) && more(page); };
const closeSheet = async page => { await page.keyboard.press('Escape'); await sleep(page, 250); };

export async function pgnshare({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('pgnshare: CT_BACKUP is not set'); return 1; }
  const fails = [];
  const check = (dev, name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 300)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, ign = opponentNames();
  for (const [wide, lang] of [[false, 'en'], [true, 'en'], [false, 'he'], [true, 'he']]) {
    const dev = `${wide ? '3440' : 'phone'}-${lang}`, en = lang === 'en', phone = !wide;
    if (only && !only.includes(dev)) continue;
    const { page, close } = wide ? await ctx3440(browser, url, lang) : await launch({ phone: true, lang, baseURL: url, browser });
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin }).catch(() => {});
    const errs = errors(page);
    // the analysis board's Share: in the top bar's "..." menu, as on the review
    const openAna = async () => { await barClick(page, '.topbar .aopt'); return waitFor(page, () => !!document.querySelector('#aopts'), 5000); };
    const openAnaShare = async () => { await openSheet(page); await sleep(page, 300); };
    let popups = 0; page.on('popup', () => { popups++; });
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
      const info = await page.evaluate(() => { const S = window.__ct.S; const g = S.games.find(g => g.ev && g.ev.length > 40 && g.uci.length > 40 && Array.isArray(g.clk) && g.clk.length > 40 && g.ev.slice(0, 30).every(e => e && e.l && e.l.length >= 2)) || S.games.find(g => g.uci.length > 20) || S.games[0];
        return { rid: g.rid, id: g.id, san: g.san, uci: g.uci, opp: g.opp, color: g.color, tc: g.tc, url: g.url, myElo: g.myElo, oppElo: g.oppElo, clk: g.clk && g.clk.length }; });
      await go(page, 'game-' + info.rid + '-full', 2500);

      // 1. the Share button: a share icon in the top bar of the review (the summary), one tap opens the in-app sheet, never a browser dialog
      await page.click('.topbar .tmb');
      const btn = await page.evaluate(() => { const b = document.querySelector('.topbar .shr'); const r = b && b.getBoundingClientRect(); return b ? { label: b.getAttribute('aria-label'), w: r.width, h: r.height, svg: !!b.querySelector('svg'), vis: r.width > 0 } : null; });
      await page.keyboard.press('Escape');
      check(dev, 'a Share row with its icon in the top bar\'s "..." menu, at least 44 px, named Share', !!btn && btn.svg && btn.vis && btn.h >= 44 && btn.label === (en ? 'Share' : 'שתף'), JSON.stringify(btn));
      check(dev, 'the title and the back button still fit the phone\'s top bar', await page.evaluate(() => { const t = document.querySelector('.topbar .tt'); return !!t && t.getBoundingClientRect().width >= 90; }), await page.evaluate(() => document.querySelector('.topbar .tt')?.getBoundingClientRect().width));
      let dialogs = 0; const onDialog = d => { dialogs++; d.dismiss().catch(() => {}); }; page.on('dialog', onDialog);
      check(dev, 'one tap opens the sheet', await openSheet(page));
      let s = await sheet(page);
      check(dev, 'the sheet is an in-app dialog, modal, with the game\'s names, and the focus is in it', s && s.dialog && s.modal && /^sh-(send|link)$/.test(s.active) && s.who.includes(info.opp) && (en ? /Share this game/.test(s.title) : HE.test(s.title)), JSON.stringify(s && { t: s.title, who: s.who, a: s.active }));
      check(dev, 'the buttons: Copy PGN, Download, Open in Lichess, no FEN in the summary (no position on screen)', s.copy && s.dl && s.li && !s.fen, JSON.stringify(s.buttons));
      await shot(page, `pgnshare-${phone ? 'phone' : '3440'}-${lang}`);
      if (!en) { const e = await visibleEnglish(page, ign, '#shsheet'); check(dev, 'no English in the sheet', e.length === 0, e.slice(0, 5).join(' | ')); check(dev, 'the sheet reads right to left, the PGN left to right', s.rtl === 'rtl' && (await page.evaluate(() => getComputedStyle(document.querySelector('#sh-text')).direction)) === 'ltr', s.rtl); }
      if (phone) { const h = await noHorizontalScroll(page); check(dev, 'no horizontal scroll with the sheet open', h.ok, `${h.scrollWidth}>${h.clientWidth}`); }
      await sleep(page, 300); // (the sheet slides in: measure it where it stops)
      const fits = await page.evaluate(() => { const r = document.querySelector('#shsheet .sheet').getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1 && r.bottom <= innerHeight + 1; });
      check(dev, 'the sheet is inside the screen', fits);

      // 2. Copy PGN: the clipboard gets the PGN, a short "Copied" toast, chess.js reads it, the headers and his game's moves are there
      // the link comes first and the PGN is folded; Copy link gives an address of game.html that carries this game, without labels until he turns them on
      check(dev, 'the PGN part starts folded under the link', await page.evaluate(() => window.__folded));
      await page.evaluate(() => { document.querySelector('#sh-more').open = false; }); await sleep(page, 500); await shot(page, `pgnshare-link-${phone ? 'phone' : '3440'}-${lang}`); await more(page);
      const linked = async () => { await page.click('#sh-link'); await sleep(page, 300); const u = await clip(page); return { u, g: read(u.split('#g=')[1] || '') }; };
      let LK = await linked();
      const note = () => page.evaluate(() => document.querySelector('#sh-lnote').textContent.trim());
      check(dev, 'Copy link: view.html#g=2..., the same moves, the names on their sides, his side at the bottom, with the analysis (on until he turns it off)', /\/view\.html#g=2[\w-]+$/.test(LK.u) && !!LK.g && LK.g.san.join(' ') === info.san.join(' ') && LK.g[info.color === 'w' ? 'black' : 'white'] === info.opp && LK.g.flip === (info.color === 'b') && !!LK.g.labels && LK.g.labels.some(Boolean) && !!LK.g.ana.ev && !!LK.g.ana.acc, LK.u.slice(0, 80));
      check(dev, 'the note says the reader sees the analysis', (en ? /its analysis/ : /הניתוח/).test(await note()), await note());
      const visit = async u => { const visitor = await browser.newContext({ baseURL: url, serviceWorkers: 'block' }), vp = await visitor.newPage(); await vp.goto(u.replace(/^https?:\/\/[^/]+/, url)); const ok = await waitFor(vp, () => window.__game && window.__game().n > 0, 15000); await visitor.close(); return ok; };
      check(dev, 'the link with analysis opens for a visitor who never signed in', await visit(LK.u));
      await page.click('#sh-lana'); LK = await linked();
      check(dev, 'Include the analysis off: game.html#g=1, the plain game without labels', /\/game\.html#g=1[\w-]+$/.test(LK.u) && !!LK.g && !LK.g.labels && !LK.g.ana && LK.g.san.join(' ') === info.san.join(' '), LK.u.slice(0, 80));
      check(dev, 'the note no longer speaks of the analysis', !(en ? /its analysis/ : /הניתוח/).test(await note()), await note());
      check(dev, 'the plain link opens for a visitor too', await visit(LK.u));
      check(dev, 'the choice is remembered', (await page.evaluate(() => JSON.parse(localStorage.getItem('prefs1') || '{}').linkAna)) === false);
      await page.click('#sh-lana');
      await page.click('#sh-copy'); await sleep(page, 400);
      const text = await clip(page), P = parsePgn(text), toast = await toastText(page);
      check(dev, 'a short "Copied" toast', en ? toast === 'Copied' : toast === 'הועתק', toast);
      check(dev, 'the clipboard text parses in chess.js and its main line is the game\'s moves', !!P && P.moves.length === info.san.length && P.moves.every((m, i) => m === info.san[i]), P ? `${P.moves.length} vs ${info.san.length}` : 'no parse');
      const H = P ? P.headers : {};
      check(dev, 'headers: Event, Site, Date, White, Black, Result, Elo, TimeControl, Link, Termination', !!H.Event && !!H.Site && /^\d{4}\.\d\d\.\d\d$/.test(H.Date) && !!H.White && !!H.Black && /^(1-0|0-1|1\/2-1\/2|\*)$/.test(H.Result) && !!H.WhiteElo && !!H.BlackElo && H.TimeControl === info.tc && H.Link === info.url, JSON.stringify(H).slice(0, 300));
      check(dev, 'the opponent\'s name is as it is, on his colour\'s other side', info.color === 'w' ? H.Black === info.opp : H.White === info.opp, `${H.White} / ${H.Black} / ${info.opp}`);
      check(dev, 'his rating is on his side, the opponent\'s on the other', (info.color === 'w' ? H.WhiteElo : H.BlackElo) === String(info.myElo) && (info.color === 'w' ? H.BlackElo : H.WhiteElo) === String(info.oppElo), `${H.WhiteElo} ${H.BlackElo}`);
      check(dev, 'clock comments [%clk h:mm:ss] on the moves (the game has clocks)', !!P && P.comments.length > 20 && P.comments.every(c => /\[%clk \d:\d\d:\d\d(\.\d)?\]/.test(c.comment)), JSON.stringify(P && P.comments.slice(0, 2)));
      check(dev, 'by default no side lines and no labels (nothing is in brackets, no NAG, no eval)', !/[()]|\$\d|%eval/.test(text.split('\n\n').slice(1).join('\n\n')), text.slice(-200));
      check(dev, 'the textbox in the sheet shows the same text', s.text.trim() === text.trim() || (await sheet(page)).text.trim() === text.trim());

      // 3. Download .pgn: a Blob download, a file name me-vs-opponent-date.pgn, the same text
      const dl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
      await page.click('#sh-dl'); const d = await dl;
      const name = d ? d.suggestedFilename() : '', fileText = d ? await (async () => { const p = await d.path(); return p ? (await import('node:fs')).readFileSync(p, 'utf8') : ''; })() : '';
      check(dev, 'Download fires a file named <me>-vs-<opponent>-<date>.pgn', !!d && /^[\w.-]+-vs-[\w.-]+-\d{4}-\d{2}-\d{2}\.pgn$/.test(name) && name.includes('-vs-' + info.opp.replace(/[^A-Za-z0-9._-]+/g, '-')), name);
      check(dev, 'the file is the PGN (the same text as the clipboard)', fileText.trim() === text.trim(), fileText.slice(0, 80));

      // 4. the Lichess link: a plain link he taps (a new tab), never opened by itself; its PGN reads back
      s = await sheet(page);
      const lp = s.href.startsWith('https://lichess.org/analysis/pgn/') ? parsePgn(decodeURIComponent(s.href.slice('https://lichess.org/analysis/pgn/'.length))) : null;
      check(dev, 'Open in Lichess analysis: a link to lichess.org/analysis/pgn/<encoded PGN>, new tab, noopener, the moves read back', s.li && s.target === '_blank' && /noopener/.test(s.rel) && !!lp && lp.moves.length === info.san.length && popups === 0, `${s.href.slice(0, 90)} popups=${popups}`);

      // 5. Share: hidden where the browser has no navigator.share; with it, called with the PGN as text and never a file (Chrome refuses a .pgn after canShare says yes)
      await closeSheet(page);
      await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
      await openSheet(page); s = await sheet(page);
      check(dev, 'no navigator.share: no Share button', !s.share, JSON.stringify(s.buttons)); await closeSheet(page);
      await page.evaluate(() => { window.__shared = []; Object.defineProperty(navigator, 'share', { value: async d => { window.__shared.push({ title: d.title, text: d.text, files: d.files ? d.files.map(f => ({ name: f.name, size: f.size })) : null }); }, configurable: true }); Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); });
      await openSheet(page); s = await sheet(page);
      check(dev, 'navigator.share there: a Share button', s.share, JSON.stringify(s.buttons));
      await page.click('#sh-share'); await sleep(page, 300);
      let sh = await page.evaluate(() => window.__shared);
      check(dev, 'Share calls navigator.share with the PGN as text', sh.length === 1 && sh[0].text.trim() === text.trim() && !sh[0].files && /-vs-/.test(sh[0].title), JSON.stringify(sh).slice(0, 200));
      await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: d => !!(d && d.files && d.files.length), configurable: true }); });
      await page.click('#sh-share'); await sleep(page, 300); sh = await page.evaluate(() => window.__shared);
      check(dev, 'where canShare({files}) says yes: still text only (Chrome then refuses a .pgn file)', sh.length === 2 && sh[1].text.trim() === text.trim() && !sh[1].files, JSON.stringify(sh[1]).slice(0, 200));
      await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: async () => { const e = new Error('closed'); e.name = 'AbortError'; throw e; }, configurable: true }); });
      await page.evaluate(() => document.querySelectorAll('.shtoast').forEach(e => e.remove()));
      await page.click('#sh-share'); await sleep(page, 300);
      check(dev, 'he closes the phone\'s sheet (AbortError): no toast, no error', (await toastText(page)) === '');
      await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: async () => { throw new Error('boom'); }, configurable: true }); });
      await page.click('#sh-share'); await sleep(page, 300);
      const ft = await toastText(page); check(dev, 'a real failure says so, and the PGN is copied instead', /PGN/.test(ft), ft);

      // 6. the options: labels on -> NAGs and [%eval] (and words); remembered; turned off again
      await page.click('#sh-labels'); await sleep(page, 400); s = await sheet(page);
      let L = parsePgn(s.text);
      check(dev, 'Include labels and evaluations: [%eval ...] on the moves, NAGs ($n) and label words, still the same game for chess.js', !!L && L.moves.length === info.san.length && /\[%eval -?\d+\.\d\d\]|\[%eval #-?\d+\]/.test(s.text) && /\$[1-6]/.test(s.text) && /(Blunder|Mistake|Inaccuracy|Great|Brilliant|Miss)\}/.test(s.text), (s.text.split('\n\n')[1] || '').slice(0, 200));
      await page.keyboard.press('Escape'); await sleep(page, 250);
      const pref = await page.evaluate(() => JSON.parse(localStorage.getItem('prefs1') || '{}').pgnLabels);
      await openSheet(page); s = await sheet(page);
      check(dev, 'the choice is remembered (stored, and the box is ticked when the sheet opens again)', pref === true && s.labels === true && /%eval/.test(s.text), JSON.stringify({ pref, labels: s.labels }));
      await page.click('#sh-labels'); await sleep(page, 300); s = await sheet(page);
      check(dev, 'turned off: plain again', !/%eval|\$\d/.test(s.text) && !s.labels);
      await closeSheet(page);

      // 7. the step-through: the position on screen is the FEN; a side line (a move that is not the game's) is a variation in the PGN
      await page.click('#rv-start'); await sleep(page, 1500);
      await waitFor(page, () => !!window.__ct.review, 10000);
      await page.evaluate(() => { document.querySelector('#mv button[data-i="10"]').click(); }); await sleep(page, 1200);
      await openSheet(page); s = await sheet(page);
      const fen10 = await page.evaluate(() => window.__tb.fen());
      check(dev, 'Copy FEN is there on the step-through', s.fen);
      await page.click('#sh-fen'); await sleep(page, 300);
      check(dev, 'Copy FEN: the position on the board (ply 10), a Copied toast', (await clip(page)) === fen10 && (await toastText(page)) === (en ? 'Copied' : 'הועתק'), `${await clip(page)} / ${fen10}`);
      check(dev, 'no side line yet: the count is 0 and the PGN has no variation', s.nvars === 0 && variationsOf(s.text).length === 0, `${s.nvars}`);
      await closeSheet(page);
      const alt = await page.evaluate(([gm]) => window.__tb.chess.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).find(u => u.slice(0, 4) !== gm.slice(0, 4)), [info.uci[10]]);
      await playUci(page, alt); await waitFor(page, () => window.__ct.review.rv.inLine() && document.querySelector('#mv .rvvar'), 20000); await sleep(page, 500);
      const fenLine = await page.evaluate(() => window.__tb.fen());
      await openSheet(page); s = await sheet(page);
      check(dev, 'a side line: the count says 1, the box is ticked', s.nvars === 1 && s.vars === true, `${s.nvars} ${s.vars}`);
      let V = variationsOf(s.text), P2 = parsePgn(s.text);
      await page.click('#sh-link'); await sleep(page, 300); let K = read((await clip(page)).split('#g=')[1] || '');
      check(dev, 'the link carries the side line, with its move and where it leaves the game', !!K && !!K.ana && K.ana.vars.length === 1 && K.ana.vars[0].at === 10 && K.ana.vars[0].moves[0].uci === alt, JSON.stringify(K && K.ana && K.ana.vars));
      check(dev, 'the side line is in the PGN as a variation (RAV) after the game move it replaces; the main line is unchanged', V.length === 1 && V[0].at === 10 && V[0].sans[0] === new Chess(await page.evaluate(() => window.__ct.review.fens[10])).moves({ verbose: true }).find(m => m.from + m.to + (m.promotion || '') === alt).san && !!P2 && P2.moves.length === info.san.length, JSON.stringify(V));
      check(dev, 'the variation is legal where it stands (chess.js replays it from the position before the move it replaces)', (() => { try { const c = new Chess(); for (const m of info.san.slice(0, 10)) c.move(m); for (const m of V[0].sans) c.move(m); return true; } catch (e) { return false; } })());
      await page.click('#sh-fen'); await sleep(page, 300);
      check(dev, 'in a line, Copy FEN is the line\'s position', (await clip(page)) === fenLine && fenLine !== fen10, `${await clip(page)} / ${fenLine}`);
      await page.click('#sh-vars'); await sleep(page, 300); s = await sheet(page);
      check(dev, 'side lines off: no brackets in the PGN, remembered', variationsOf(s.text).length === 0 && !s.vars && (await page.evaluate(() => JSON.parse(localStorage.getItem('prefs1') || '{}').pgnVars)) === false);
      await page.click('#sh-vars'); await sleep(page, 300); s = await sheet(page);
      check(dev, 'side lines on again: back', variationsOf(s.text).length === 1 && s.vars);
      const lp2 = parsePgn(decodeURIComponent(s.href.slice('https://lichess.org/analysis/pgn/'.length)));
      check(dev, 'the Lichess link carries the variation too', decodeURIComponent(s.href).includes('(') && !!lp2 && lp2.moves.length === info.san.length, decodeURIComponent(s.href).slice(-120));
      await page.click('#sh-labels'); await sleep(page, 500); s = await sheet(page);
      V = variationsOf(s.text);
      check(dev, 'labels and side lines together: still reads, the variation keeps its place', !!parsePgn(s.text) && V.length === 1 && V[0].at === 10 && /\(\s*\d+\.+\s*\S+[^)]*\)/.test(s.text), s.text.slice(-300));
      await page.click('#sh-labels'); await sleep(page, 200);
      // Esc and the scrim close it; the focus goes back to the "..." button, where the Share row lives
      await page.keyboard.press('Escape'); await sleep(page, 300);
      check(dev, 'Esc closes the sheet, the focus is back on the menu button, still on the same review position', !(await sheet(page)) && (await page.evaluate(() => document.activeElement?.classList.contains('tmb'))) && (await page.evaluate(() => window.__tb.fen())) === fenLine);
      await openSheet(page); await page.evaluate(() => document.querySelector('#shsheet .scrim').click()); await sleep(page, 250);
      check(dev, 'a tap outside (the scrim) closes it', !(await sheet(page)));
      check(dev, 'the whole time: no browser dialog (alert, prompt) and no window opened by itself', dialogs === 0 && popups === 0, `${dialogs} ${popups}`);

      // 8. the analysis board: the game in it (Analyze here) shares the same game, with his side lines (the analysis board's own variations)
      await barClick(page, '#rv-sum', { timeout: 5000 }).catch(() => {}); await sleep(page, 800);
      await page.evaluate(() => document.querySelector('#analyze').click()); await sleep(page, 2500);
      check(dev, 'the analysis board has Share in the "..." menu, once: not in the options sheet too', await openAna() && await page.evaluate(() => !!document.querySelector('.topbar .tmenu .shr') && !document.querySelector('#aopts .shr, #ashare')));
      await page.click('#aoptx'); await openSheet(page); await sleep(page, 300); s = await sheet(page);
      let A = parsePgn(s.text);
      check(dev, 'the analysis board\'s sheet: the game\'s PGN (names, headers), the main line is the game', !!A && A.moves.length === info.san.length && A.headers.Link === info.url && s.fen && (en ? /Share this analysis/.test(s.title) : HE.test(s.title)), JSON.stringify(A && A.headers).slice(0, 160));
      await page.click('#sh-copy'); await sleep(page, 300);
      check(dev, 'Copy PGN on the analysis board', (await clip(page)).trim() === s.text.trim() && (await toastText(page)).length > 0);
      await closeSheet(page);
      // a variation made on the analysis board (a move that is not the game's), from the last position before the end
      const ap = await page.evaluate(() => { const b = [...document.querySelectorAll('#mv > button[data-i]')]; b[12].click(); return window.__tb.fen(); }); await sleep(page, 900);
      const aalt = await page.evaluate(([gm]) => window.__tb.chess.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).find(u => u.slice(0, 4) !== gm.slice(0, 4)), [info.uci[13]]); // (the 13th move button shows the position after 13 plies: a move there replaces ply 13)
      await playUci(page, aalt); await waitFor(page, () => !!document.querySelector('#mv .rvvar'), 8000); await sleep(page, 600);
      await openAnaShare(); s = await sheet(page); V = variationsOf(s.text);
      check(dev, 'a variation on the analysis board is in its PGN after the move it replaces; the count says 1', s.nvars === 1 && V.length === 1 && V[0].at === 13 && !!parsePgn(s.text) && parsePgn(s.text).moves.length === info.san.length, JSON.stringify({ n: s.nvars, V }));
      await page.click('#sh-link'); await sleep(page, 300); K = read((await clip(page)).split('#g=')[1] || '');
      check(dev, 'the analysis board\'s link: the game\'s stored analysis and the variation made there', !!K && !!K.ana && !!K.ana.ev && !!K.labels && K.san.join(' ') === info.san.join(' ') && K.ana.vars.length === 1 && K.ana.vars[0].at === 13 && K.ana.vars[0].moves[0].uci === aalt, JSON.stringify(K && K.ana && { v: K.ana.vars, ev: !!K.ana.ev }).slice(0, 200));
      if (phone) { const h = await noHorizontalScroll(page); check(dev, 'no horizontal scroll (analysis board with the sheet)', h.ok, `${h.scrollWidth}>${h.clientWidth}`); }
      await shot(page, `pgnshare-ana-${phone ? 'phone' : '3440'}-${lang}`);
      await closeSheet(page);
      // an empty board shares a position-only PGN that parses (no moves, "*")
      await go(page, 'games', 900); await go(page, 'analysis', 1800);
      // (the plain board brings back the board he left: the whole game with the variation he played. A free board is ⚙, New board)
      await openAnaShare(); s = await sheet(page); A = parsePgn(s.text);
      check(dev, 'the plain board brings back the game board with its variation; its PGN is the same', !!A && A.moves.length === info.san.length && s.nvars === 1, JSON.stringify({ n: s.nvars, moves: A && A.moves.length }));
      await closeSheet(page);
      await barClick(page, '.topbar .aopt'); await sleep(page, 400); await page.click('#anew'); await sleep(page, 700);
      await openAnaShare(); s = await sheet(page); A = parsePgn(s.text);
      check(dev, 'a free board: the PGN parses, no moves, Result *, headers of an analysis', !!A && A.moves.length === 0 && A.headers.Result === '*' && A.headers.Event === 'Analysis', s.text.slice(0, 160));
      await closeSheet(page);
      await playUci(page, 'e2e4'); await sleep(page, 600); await playUci(page, 'e7e5'); await sleep(page, 600);
      await openAnaShare(); s = await sheet(page); A = parsePgn(s.text);
      check(dev, 'moves played on a free board: a PGN of them (1. e4 e5)', !!A && A.moves.join(' ') === 'e4 e5', s.text.slice(-60));
      check(dev, 'a free board has the Lichess link too', s.li && /pgn\//.test(s.href));
      await closeSheet(page);
      // nothing searched (the engine off): the sheet says there is no analysis yet, and the link is the plain game
      const engine = async () => { await openAna(); await page.click('#aopts [data-ao="anaEngine"]'); await sleep(page, 300); await page.click('#aoptx'); await sleep(page, 300); };
      await engine(); await barClick(page, '.topbar .aopt'); await sleep(page, 400); await page.click('#anew'); await sleep(page, 700);
      await playUci(page, 'a2a3'); await sleep(page, 400); await playUci(page, 'h7h6'); await sleep(page, 400);
      await openAnaShare(); await page.click('#sh-link'); await sleep(page, 300); const bare = await clip(page);
      const noA = await page.evaluate(() => ({ note: document.querySelector('#sh-lnote').textContent.trim(), opts: document.querySelector('#sh-lopts').hidden }));
      check(dev, 'no analysis yet: the sheet says so, no switch, the link is the plain game', /\/game\.html#g=1[\w-]+$/.test(bare) && noA.opts && (en ? /no analysis yet/ : /אין עדיין ניתוח/).test(noA.note), JSON.stringify([noA, bare.slice(0, 60)]));
      await closeSheet(page); await engine();

      // 9. the Games list: a row has no button of its own; one tap opens the game, and Share is in there
      await go(page, 'games', 1500);
      const list = await page.evaluate(() => ({ rows: document.querySelectorAll('#view .p5game').length, extra: document.querySelectorAll('#view .p5game button').length, rid: document.querySelector('#view .p5game')?.getAttribute('href').slice(6) }));
      check(dev, 'each game on the Games list is one link to the game', list.rows > 5 && !list.extra, JSON.stringify(list));
      await shot(page, `pgnshare-list-${phone ? 'phone' : '3440'}-${lang}`);
      await page.click('#view .p5game'); await waitFor(page, () => !!document.querySelector('.topbar .shr'), 20000); await sleep(page, 900);
      check(dev, 'one tap on the row opens its game', await page.evaluate(rid => location.hash === '#game-' + rid, list.rid));
      await openSheet(page); s = await sheet(page);
      const ge = await page.evaluate(rid => { const g = window.__ct.S.byRid[rid]; return { san: g.san, opp: g.opp }; }, list.rid);
      const GP = parsePgn(s.text);
      check(dev, 'Share in the game opens that game\'s sheet (its PGN)', !!GP && GP.moves.join(' ') === ge.san.join(' ') && (GP.headers.White === ge.opp || GP.headers.Black === ge.opp), s.text.slice(0, 160));
      await page.click('#sh-copy'); await sleep(page, 300);
      check(dev, 'Copy PGN from that sheet', (await clip(page)).trim() === s.text.trim());
      await page.evaluate(() => { location.hash = 'train'; }); await sleep(page, 700);
      check(dev, 'another page (Back, a link) takes the sheet away with the game', await page.evaluate(() => !document.querySelector('#shsheet') && location.hash === '#train'));
      await go(page, 'games', 1500);
      if (phone) { const h = await noHorizontalScroll(page); check(dev, 'no horizontal scroll on the Games list', h.ok, `${h.scrollWidth}>${h.clientWidth}`); }
      if (!en) { const e = await visibleEnglish(page, ign); check(dev, 'no English on the Games list in Hebrew', e.length === 0, e.slice(0, 5).join(' | ')); }

      page.off('dialog', onDialog);
      check(dev, 'no console errors', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(dev, 'no crash', false, e && e.stack ? e.message.replace(/\s+/g, ' ').slice(-900) : e); } finally { await close(); }
  }
  console.log(fails.length ? `\n${fails.length} FAILED:\n- ${fails.join('\n- ')}` : '\npgnshare: all passed');
  return fails.length;
}
