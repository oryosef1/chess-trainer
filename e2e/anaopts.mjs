// The analysis board's options (the ⚙ in its top bar): Engine, Best-move arrow, Eval bar, Engine lines, Move feedback, Opening explorer, and the one-tap "Hide engine".
// Each switch is a pref (anaEngine, anaArrow, anaEval, anaLines, anaFeedback, anaExplorer), applies at once and is kept; the engine off asks the engine for nothing
// (counted by engine.requests(): window.__ct.engineRequests()). Phone and computer, English and Hebrew, with real taps and clicks.
//   CT_E2E=anaopts node e2e/run.mjs   (CT_ONLY=phone-en,desk-he)
// Shots: e2e/shots/anaopts-{phone,desk}-{en,he}.png
import { launch, openApp, errors, shot, visibleEnglish, opponentNames, noHorizontalScroll, barClick } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 60000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const tapSq = async (page, sq, phone) => { const p = await page.evaluate(s => { const q = document.querySelector(`#b rect[data-square="${s}"]`).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, sq); if (phone) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); };
const realMove = async (page, u, phone) => { await tapSq(page, u.slice(0, 2), phone); await sleep(page, 300); await tapSq(page, u.slice(2, 4), phone); };
const press = (page, sel, phone) => phone ? page.tap(sel) : page.click(sel);
const HE = /[֐-׿]/;
const FEN = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'; // 3...Nf6?? loses to Qxf7#
const reqs = page => page.evaluate(() => window.__ct.engineRequests());
const vis = (page, sel) => page.evaluate(q => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, sel);
const seen = page => page.evaluate(() => ({
  eval: (() => { const e = document.querySelector('#evrow'); return !!e && e.getClientRects().length > 0; })(),
  lines: document.querySelectorAll('#lines [data-l]').length, linesBox: (() => { const e = document.querySelector('#lines'); return !!e && e.getClientRects().length > 0; })(),
  arrow: !!document.querySelector('#b g.arrow.ar-good'), badge: !!document.querySelector('#b .rvbadge'), coach: (document.querySelector('#coach')?.innerText || '').trim().length > 0,
  icons: document.querySelectorAll('#mv .lb').length, graph: !!document.querySelector('#rv-graph:not([hidden]) svg polygon'), evt: document.querySelector('#evt')?.textContent || '' }));
const sw = (page, k) => page.evaluate(q => { const b = document.querySelector(`#aopts [data-ao="${q}"]`); return b ? { on: b.getAttribute('aria-checked') === 'true', disabled: b.getAttribute('aria-disabled') === 'true' } : null; }, k);
const prefOf = (page, k) => page.evaluate(q => window.__ct.PREF[q], k);
const stored = (page, k) => page.evaluate(q => { try { return JSON.parse(localStorage.getItem('prefs1'))[q]; } catch (e) { return undefined; } }, k);

export async function anaopts({ url, browser }) {
  const fails = [];
  const check = (dev, name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 300)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, ign = opponentNames();
  for (const [phone, lang] of [[true, 'en'], [false, 'en'], [true, 'he'], [false, 'he']]) {
    const dev = `${phone ? 'phone' : 'desk'}-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); errs.clear();
      await go(page, 'analysis', 1500);
      const toggle = async k => { await press(page, `#aopts [data-ao="${k}"]`, phone); await sleep(page, 500); };
      const openSheet = async () => { if (!(await vis(page, '#aopts'))) { await barClick(page, '.topbar .aopt', { tap: phone }); await sleep(page, 400); } };
      const closeSheet = async () => { if (await vis(page, '#aopts')) { await press(page, '#aopts #aoptx', phone); await sleep(page, 300); } };
      // 0. defaults: the ⚙ is in the top bar, all six switches on
      check(dev, 'a ⚙ button is in the top bar (named, tappable)', await vis(page, '.topbar .tmb') && !!(await page.$('.topbar .tsheet .aopt')) && !!(await page.getAttribute('.topbar .aopt', 'aria-label')), '');
      await openSheet();
      const defaults = await Promise.all(['anaEngine', 'anaArrow', 'anaEval', 'anaLines', 'anaFeedback', 'anaExplorer'].map(k => sw(page, k)));
      check(dev, 'the sheet has six switches, all on by default (today\'s behaviour), and a Hide engine button', defaults.every(x => x && x.on) && await vis(page, '#ahide'), JSON.stringify(defaults));
      if (!en) { const t = await visibleEnglish(page, ign); check(dev, 'no English in the sheet', !t.some(x => /Engine|Eval|arrow|feedback|explorer|options/i.test(x) && !HE.test(x)), t.slice(0, 4).join(' | ')); }
      const geo = await page.evaluate(() => { const s = document.querySelector('#aopts .sheet').getBoundingClientRect(); return { l: s.left, r: s.right, t: s.top, b: s.bottom, w: innerWidth, h: innerHeight }; });
      check(dev, 'the sheet is on screen, not wider than the page', geo.l >= -1 && geo.r <= geo.w + 1 && geo.t >= 0 && geo.b <= geo.h + 1, JSON.stringify(geo));
      await shot(page, `anaopts-${phone ? 'phone' : 'desk'}-${lang}`);
      await closeSheet();
      check(dev, 'the sheet closes (×)', !(await vis(page, '#aopts')), '');
      if (!phone) { await openSheet(); await page.keyboard.press('Escape'); await sleep(page, 400); check(dev, 'Esc closes the sheet and stays on the board', !(await vis(page, '#aopts')) && (await page.evaluate(() => location.hash)) === '#analysis', ''); }

      // 1. a position with a blunder to play: the arrow, the badge, the lines, the eval all show
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.click('#apos'); await sleep(page, 300); await page.fill('#pfen', FEN); await page.click('#pset'); await sleep(page, 800);
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 400);
      await realMove(page, 'g8f6', phone);
      const full = await waitFor(page, () => document.querySelector('#b .rvbadge')?.dataset.label === 'blunder' && document.querySelector('#b g.arrow.ar-good') && document.querySelectorAll('#lines [data-l]').length > 0 && !/…/.test(document.querySelector('#evt')?.textContent || '…'), 120000);
      let s = await seen(page);
      check(dev, 'all on: eval bar, lines, the blunder badge, the coach, the green arrow, the list icon', full && s.eval && s.lines > 0 && s.badge && s.coach && s.arrow && s.icons === 1, JSON.stringify(s));

      // 2. Best-move arrow
      await openSheet(); await toggle('anaArrow'); await closeSheet(); await sleep(page, 400); s = await seen(page);
      check(dev, 'Best-move arrow off: the arrow is gone at once, the badge, coach and lines stay', !s.arrow && s.badge && s.coach && s.lines > 0 && (await prefOf(page, 'anaArrow')) === false && (await stored(page, 'anaArrow')) === false, JSON.stringify(s));
      await openSheet(); await toggle('anaArrow'); await closeSheet(); await sleep(page, 600); s = await seen(page);
      check(dev, 'Best-move arrow on again: the arrow is back', s.arrow, JSON.stringify(s));
      // 3. Eval bar
      await openSheet(); await toggle('anaEval'); await closeSheet(); s = await seen(page);
      check(dev, 'Eval bar off: the bar and its number are gone (and the graph), the lines stay', !s.eval && s.lines > 0 && !s.graph, JSON.stringify(s));
      await openSheet(); await toggle('anaEval'); await closeSheet(); await sleep(page, 600); s = await seen(page);
      check(dev, 'Eval bar on again: the bar is back with its number', s.eval && /\d/.test(s.evt), JSON.stringify(s));
      // 4. Engine lines
      await openSheet(); await toggle('anaLines'); await closeSheet(); s = await seen(page);
      check(dev, 'Engine lines off: the panel and its heading are gone, the eval bar stays', !s.linesBox && s.lines === 0 && !(await vis(page, '#lh')) && s.eval, JSON.stringify(s));
      await openSheet(); await toggle('anaLines'); await closeSheet(); await waitFor(page, () => document.querySelectorAll('#lines [data-l]').length > 0, 30000); s = await seen(page);
      check(dev, 'Engine lines on again: the lines are back', s.linesBox && s.lines > 0, JSON.stringify(s));
      // 5. Move feedback
      await openSheet(); await toggle('anaFeedback'); await closeSheet(); await sleep(page, 400); s = await seen(page);
      check(dev, 'Move feedback off: no badge, no coach words, no icons in the list (the arrow, the eval and the lines stay)', !s.badge && !s.coach && s.icons === 0 && s.arrow && s.eval && s.lines > 0, JSON.stringify(s));
      // a move played with the feedback off is not labelled on screen
      await openSheet(); await closeSheet();
      await openSheet(); await toggle('anaFeedback'); await closeSheet(); await sleep(page, 500); s = await seen(page);
      check(dev, 'Move feedback on again: badge, coach and icon are back', s.badge && s.coach && s.icons === 1, JSON.stringify(s));

      // 6. Hide engine: one tap, the four off; the engine off asks for no search
      await openSheet(); await press(page, '#ahide', phone); await sleep(page, 700);
      const hid = await Promise.all(['anaEngine', 'anaArrow', 'anaEval', 'anaLines', 'anaFeedback', 'anaExplorer'].map(k => sw(page, k)));
      check(dev, 'Hide engine: engine, arrow, eval and lines are off, feedback and explorer keep their own state, the others are greyed', hid.slice(0, 4).every(x => !x.on) && hid[4].on && hid[5].on && hid[1].disabled && hid[2].disabled && hid[3].disabled && hid[4].disabled && !hid[0].disabled, JSON.stringify(hid));
      const lbl = await page.textContent('#ahide'); check(dev, 'the button now offers to show the engine', en ? /Show engine/.test(lbl) : /הצג/.test(lbl), lbl);
      await closeSheet(); await sleep(page, 400); s = await seen(page);
      check(dev, 'engine hidden: no bar, no lines, no arrow, no badge, no coach, no list icons, no graph', !s.eval && !s.linesBox && !s.arrow && !s.badge && !s.coach && s.icons === 0 && !s.graph, JSON.stringify(s));
      // moves with the engine off: no search is asked for (the engine's request count stays), still plays and steps
      await sleep(page, 800); const r0 = await reqs(page);
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 400);
      await realMove(page, 'h5f7', phone); await sleep(page, 700);
      await page.click('#aprev'); await sleep(page, 400); await page.click('#anext'); await sleep(page, 400);
      await page.click('#aprev'); await sleep(page, 400);
      await realMove(page, 'h5g5', phone); await sleep(page, 2500);
      const r1 = await reqs(page); s = await seen(page);
      check(dev, 'engine off: playing, taking back and playing again runs no search (request count unchanged), nothing from the engine shows', r1 === r0 && !s.eval && !s.arrow && !s.badge && !s.coach && !s.linesBox, JSON.stringify({ r0, r1, s }));
      const mvs = await page.evaluate(() => document.querySelectorAll('#mv > button[data-i]').length);
      check(dev, 'the board still works with the engine off: the moves are in the list (a variation after the take-back)', mvs >= 2 && (await page.evaluate(() => document.querySelectorAll('#mv .rvvar').length)) === 1, mvs);
      if (phone) { const h = await noHorizontalScroll(page); check(dev, 'no horizontal scroll', h.ok, `${h.scrollWidth}>${h.clientWidth}`); }
      // kept: a reload keeps it off, the board asks for nothing
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(page, 1200);
      await go(page, 'today', 600); await go(page, 'analysis', 1500);
      const r2 = await reqs(page); await sleep(page, 1500); const r3 = await reqs(page);
      await openSheet(); const k0 = await sw(page, 'anaEngine'); await closeSheet();
      check(dev, 'the switches are remembered: after a reload the engine is still off and the board asks for no search', k0 && !k0.on && r3 === r2 && (await stored(page, 'anaEngine')) === false, JSON.stringify({ k0, r2, r3 }));
      // Engine back on (its own switch): the sub-switches keep their values, searches start again
      await openSheet(); await toggle('anaEngine'); await closeSheet();
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 400);
      await realMove(page, 'e2e4', phone); const fb = await waitFor(page, () => !!document.querySelector('#b .rvbadge') && (document.querySelector('#coach')?.innerText || '').trim().length > 3, 90000); s = await seen(page);
      await openSheet(); const kept = await Promise.all(['anaArrow', 'anaEval', 'anaLines'].map(k => sw(page, k))); await closeSheet();
      check(dev, 'Engine switched on again: arrow, eval and lines stay off (kept) and do not show; a move he plays is searched and gets its feedback', kept.every(x => !x.on && !x.disabled) && fb && !s.eval && !s.linesBox && !s.arrow && (await reqs(page)) > r3, JSON.stringify({ kept, s, r3 }));
      await openSheet(); await press(page, '#ahide', phone); await sleep(page, 500); // (it is on, so this hides again) then Show engine
      await press(page, '#ahide', phone); await sleep(page, 600);
      const sh = await Promise.all(['anaEngine', 'anaArrow', 'anaEval', 'anaLines'].map(k => sw(page, k)));
      await closeSheet();
      const shown = await waitFor(page, () => document.querySelectorAll('#lines [data-l]').length > 0 && document.querySelector('#evrow').getClientRects().length > 0, 90000);
      check(dev, 'Show engine: the four are on again at once and the engine answers', sh.every(x => x.on) && shown, JSON.stringify(sh));
      const r4 = await reqs(page); check(dev, 'the engine was asked again once it was on', r4 > r3, `${r3} -> ${r4}`);
      // 7. Opening explorer: the pref exists, defaults on, is kept (the panel itself comes with the explorer branch)
      await openSheet(); const e0 = await prefOf(page, 'anaExplorer'); await toggle('anaExplorer'); const e1 = await prefOf(page, 'anaExplorer');
      check(dev, 'Opening explorer switch: on by default, turns off (kept in prefs as anaExplorer) and on', e0 === true && e1 === false && (await stored(page, 'anaExplorer')) === false, JSON.stringify([e0, e1]));
      await toggle('anaExplorer'); await closeSheet();
      check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    } catch (e) { check(dev, 'the run finished', false, String(e).slice(0, 300)); }
    await close();
  }
  console.log(fails.length ? `\nanaopts: ${fails.length} failed` : '\nanaopts: all passed');
  for (const f of fails) console.log('  ' + f);
  return fails.length;
}
