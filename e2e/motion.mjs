// Motion (docs/specs/2026-12-17-looks.md, "Motion" and its e2e paragraph), opened with ?dev&motion (the animations run under webdriver only then).
// Phone 390x844 and computer 1280x900, English and Hebrew, against the real private backup (env CT_BACKUP). Checks: a navigation adds the enter animation, gone within
// --dur-m + 100ms, and a click 50ms after the route lands works; Back slides the other way (mirrored in Hebrew); a routeIdle redraw does not animate; the roast
// overlay does not move during its enter; a right answer adds one burst node gone after 600ms; a wrong one shakes the message, not the board; a label badge pops
// once; a count-up's text holds the final value at once and its painted value reaches it within --dur-l + 100ms (and the i18n observer sees no write); under
// reducedMotion 'reduce', and without `motion` in the URL, nothing animates; the glide equals the look's --glide (when the look defines it).
// Shots: motion-enter-phone, motion-burst-phone, motion-skeleton-phone (and -computer; -he for Hebrew).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=motion npm run e2e      (CT_ONLY=phone-en,computer-he picks variants)
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, shot } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const SUNDAY = new Date(2026, 11, 13, 10, 0, 0);
const hash = (page, h) => page.evaluate(h => { location.hash = h; }, h);
const frames = (page, n = 2) => page.evaluate(n => new Promise(r => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
// animations running on #view's children (the screen transition)
const viewAnims = page => page.evaluate(() => document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.parentElement && a.effect.target.parentElement.id === 'view').map(a => a.animationName || a.constructor.name));
const allAnims = page => page.evaluate(() => document.getAnimations().map(a => `${a.animationName || a.constructor.name}@${a.effect && a.effect.target ? (a.effect.target.id || a.effect.target.className || a.effect.target.tagName) : '?'}`));
const tokenMs = (page, name, fb) => page.evaluate(([n, fb]) => { const v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(), x = parseFloat(v); return !v || isNaN(x) ? fb : /ms$/.test(v) ? x : /s$/.test(v) ? x * 1000 : x; }, [name, fb]);
// where the first animated child of #view starts, relative to where it ends (px along x): + from the right, - from the left
const startDelta = page => page.evaluate(() => {
  const c = [...document.getElementById('view').children].find(e => e.getAnimations().length); if (!c) return null;
  const a = c.getAnimations()[0]; a.pause();
  a.currentTime = 0; const x0 = c.getBoundingClientRect().left;
  a.currentTime = a.effect.getComputedTiming().endTime; const x1 = c.getBoundingClientRect().left;
  a.finish(); return Math.round((x0 - x1) * 10) / 10;
});
// play a move through the board's own handler, the way a tap would
const play = (page, san, wrong) => page.evaluate(async ([san, wrong]) => {
  const { Chess } = await import('/lib/chess.js'), tb = window.__tb, c = new Chess(tb.fen());
  const mv = wrong ? c.moves({ verbose: true }).find(m => m.san !== san && !__ct.step.accept.includes(m.san)) : c.moves({ verbose: true }).find(m => m.san === san);
  return tb.handle({ type: 'validateMoveInput', squareFrom: mv.from, squareTo: mv.to });
}, [san, wrong]);
// a wrong move is searched before the app says anything (js/played.js), so the verdict comes later than the tap: wait for it, and for the board to take a move again
const judged = page => page.waitForFunction(() => window.__tb.inputOn && !!document.querySelector('#view .msg.bad'), null, { timeout: 30000 }).catch(() => {});
// walk the Calculation lesson to its first "find the move" step
async function toFindStep(page) {
  await hash(page, 'lesson-bcheck'); await sleep(1200);
  for (let k = 0; k < 40; k++) {
    if (await page.$('#chint')) return true;
    if (await page.$('#qopts')) { await page.click('#qopts button[data-k="0"]'); await sleep(250); }
    if (!(await page.$('#cnext'))) return false;
    await page.click('#cnext'); await sleep(350);
  }
  return false;
}

export async function motion({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('motion: CT_BACKUP not set or not found, skipped'); return 0; }
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || extra === '' ? '' : '  <= ' + String(extra).slice(0, 220)}`); if (!ok) fails++; };

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, sfx = (phone ? 'phone' : 'computer') + (lang === 'he' ? '-he' : ''), en = lang === 'en';
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- ${dev} --`);
    const sign = en ? 1 : -1; // forward comes from the inline end: +x in English, -x in Hebrew
    // ---------- 1. motion on ----------
    {
      const { page, close } = await launch({ phone, lang, baseURL: url, browser });
      const errs = errors(page);
      try {
        await openApp(page, 'today', { motion: true });
        await loadBackup(page, backup);
        if (await page.$('#roast')) { await page.click('#rx'); await sleep(500); }
        await hash(page, 'today'); await sleep(900);
        const durM = await tokenMs(page, '--dur-m', 220), durL = await tokenMs(page, '--dur-l', 480);

        // screen transition
        // (2026-12-22: between the four tabs nothing moves, deeper and back slide 16px, and nothing fades: e2e/navfeel.mjs)
        await hash(page, 'lessons'); await frames(page, 2);
        const a1 = await viewAnims(page);
        check(dev, 'a navigation adds the enter animation on #view children', a1.length > 0 && a1.every(n => /m-in/.test(n)), a1.join(','));
        check(dev, '#view itself is never animated', await page.evaluate(() => !document.getElementById('view').getAnimations().some(a => a.effect.target === document.getElementById('view'))));
        const fwd = await startDelta(page);
        check(dev, `forward slides in from the inline end (${en ? '+' : '-'}16px)`, fwd === sign * 16, fwd);
        await shot(page, `motion-enter-${sfx}`);
        await sleep(durM + 100);
        check(dev, `the enter animation is gone within --dur-m (${durM}ms) + 100ms`, (await viewAnims(page)).length === 0 && !(await page.evaluate(() => document.getElementById('view').dataset.enter)), (await allAnims(page)).join(','));

        // a click 50ms after the route lands works (on the screen's own first link)
        await hash(page, 'today'); await sleep(900);
        await hash(page, 'train');
        await page.waitForFunction(() => document.querySelector('#view a[href="#lessons"]'), null, { timeout: 5000 }).catch(() => {});
        await sleep(50);
        const target = await page.evaluate(() => { const a = [...document.querySelectorAll('#view a[href^="#"]')].find(e => e.getBoundingClientRect().width > 20 && e.getBoundingClientRect().top < innerHeight - 40 && !['#train', '#me', '#progress'].includes(e.getAttribute('href'))); if (!a) return null; const r = a.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, href: a.getAttribute('href') }; });
        let clicked = false;
        if (target) { await page.mouse.click(target.x, target.y); await sleep(300); clicked = await page.evaluate(h => location.hash === h, target.href); }
        check(dev, 'a click 50ms after the route lands works', clicked, JSON.stringify(target));

        // Back slides the other way
        await hash(page, 'today'); await sleep(900); await hash(page, 'lessons'); await sleep(durM + 150);
        await page.evaluate(() => history.back()); await frames(page, 2);
        const back = await startDelta(page);
        check(dev, `Back slides in from the inline start (${en ? '-' : '+'}16px)`, back === -sign * 16, back);

        // a routeIdle redraw does not animate
        await hash(page, 'today'); await sleep(1200);
        const redrew = await page.evaluate(() => { const f = document.getElementById('view').firstElementChild; f.__mark = 1; __ct.routeIdle(); return !!f.__mark; });
        await frames(page, 2);
        const redrawn = await page.evaluate(() => !document.getElementById('view').firstElementChild.__mark);
        check(dev, 'a routeIdle redraw replaces the screen (the test is real)', redrew && redrawn);
        check(dev, 'a routeIdle redraw does not animate', (await viewAnims(page)).length === 0 && !(await page.evaluate(() => document.getElementById('view').dataset.enter)), (await allAnims(page)).join(','));

        // tapping the tab of the page you are on redraws it without an enter animation
        await hash(page, 'today'); await sleep(900);
        await page.click('.tabs a[href="#today"]'); await frames(page, 2);
        check(dev, 'tapping the current tab adds no enter animation', (await viewAnims(page)).length === 0 && !(await page.evaluate(() => document.getElementById('view').dataset.enter)), (await allAnims(page)).join(','));

        // count-up: the puzzle rating on Me › Ratings (changed 2026-12-19, docs/specs/2026-12-19-one-truth.md D6: the ratings moved to their Details page)
        await page.evaluate(() => { window.__cw = 0; window.__cmo = new MutationObserver(ms => { for (const m of ms) if (m.type === 'characterData' && m.target.parentElement && m.target.parentElement.closest('[data-count]')) window.__cw++; }); window.__cmo.observe(document.body, { characterData: true, subtree: true }); });
        await hash(page, 'me-ratings'); await frames(page, 3);
        const c1 = await page.evaluate(() => { const el = document.querySelector('[data-count="rating-puz"]'); if (!el) return null; const real = el.textContent, cv = el.getAttribute('data-cv'), painted = getComputedStyle(el, '::after').content.replace(/"/g, ''); const rect = () => { const r = el.getBoundingClientRect(), q = el.parentElement.getBoundingClientRect(); return [r.x - q.x, r.y - q.y, r.width, r.height].map(v => Math.round(v * 10) / 10).join(','); };
          const during = rect(), cls = el.className; el.className = cls.replace(/\bm-(cu|rel)\b/g, '').trim(); const before = rect(); el.className = cls; // the layout as if no count were running
          window.__rects = { before, during }; return { real, cv, painted, run: el.classList.contains('m-cu') }; });
        check(dev, 'a count-up is painting (class on, painted value below the final)', !!c1 && c1.run && +c1.painted < +c1.real, JSON.stringify(c1));
        check(dev, 'its text node holds the final value at once', !!c1 && /^\d+$/.test(c1.real) && +c1.real > 0, JSON.stringify(c1));
        await sleep(durL + 100);
        const c2 = await page.evaluate(() => { const el = document.querySelector('[data-count="rating-puz"]'); const r = el.getBoundingClientRect(), q = el.parentElement.getBoundingClientRect(); window.__rects.after = [r.x - q.x, r.y - q.y, r.width, r.height].map(v => Math.round(v * 10) / 10).join(','); return { rects: window.__rects, real: el.textContent, run: el.classList.contains('m-cu'), cv: el.getAttribute('data-cv'), writes: window.__cw }; });
        check(dev, `the painted value reaches the final within --dur-l (${durL}ms) + 100ms`, !c2.run && c2.cv === null && c2.real === c1.real, JSON.stringify(c2));
        check(dev, 'the counted element has the same rect before, during and after the count', c2.rects.before === c2.rects.during && c2.rects.during === c2.rects.after, JSON.stringify(c2.rects));
        check(dev, 'the i18n observer saw no write to the counted text', c2.writes === 0, c2.writes);
        await hash(page, 'today'); await sleep(900); await hash(page, 'me-ratings'); await frames(page, 3);
        check(dev, 'the same value does not count again on a redraw', await page.evaluate(() => !document.querySelector('.m-cu')));

        // label pop: a review step (the coach's heading with the badge is under "More": the fold is opened first)
        await page.evaluate(() => { (__ct.S.folds ||= {})['rv-more'] = true; });
        const where = await page.evaluate(() => { const it = __ct.bcPoolNow().blunders[0], g = __ct.S.byId[it.gameId]; return { rid: g.rid || g.id, ply: it.ply }; });
        const popSeen = () => page.evaluate(() => new Promise(res => { let seen = false; const t0 = performance.now(); (function f() { if (document.getAnimations().some(a => a.animationName === 'm-pop')) seen = true; if (seen || performance.now() - t0 > 5000) res({ seen, badges: document.querySelectorAll('#rv-coach .lb[data-k]').length }); else requestAnimationFrame(f); })(); }));
        await hash(page, `game-${where.rid}-${where.ply + 1}`);
        const p1 = await popSeen();
        check(dev, 'a label badge pops the first time', p1.seen, JSON.stringify(p1));
        await sleep(600);
        await hash(page, 'today'); await sleep(700); await hash(page, `game-${where.rid}-${where.ply + 1}`); await sleep(1500);
        check(dev, 'the same badge does not pop again on a redraw', !(await page.evaluate(() => document.getAnimations().some(a => a.animationName === 'm-pop'))));
        await shot(page, `motion-skeleton-probe-${sfx}`).catch(() => {});

        // right and wrong
        const found = await toFindStep(page);
        check(dev, 'the lesson has a find step', found);
        if (found) {
          const accept = await page.evaluate(() => __ct.step.accept[0]);
          await play(page, accept, true); // the shake starts with the verdict, not with the tap: look at it the frame it starts
          await page.waitForFunction(() => document.getAnimations().some(a => a.animationName === 'm-shake'), null, { timeout: 30000, polling: 'raf' }).catch(() => {});
          const w = await page.evaluate(() => { const an = document.getAnimations().filter(a => a.animationName === 'm-shake'); const m = document.querySelector('#view .msg'); return { n: an.length, onMsg: an.every(a => a.effect.target === m), onBoard: an.some(a => a.effect.target.closest('.board')), burst: document.querySelectorAll('.m-burst').length }; });
          check(dev, 'a wrong move shakes the message, not the board', w.n === 1 && w.onMsg && !w.onBoard && w.burst === 0, JSON.stringify(w));
          await sleep(350);
          check(dev, 'the shake is over after 250ms', await page.evaluate(() => !document.getAnimations().some(a => a.animationName === 'm-shake') && !document.querySelector('[data-mshake]')));
          // the board did not move for the shake (a click by coordinates still lands)
          await judged(page);
          await play(page, accept, false); await sleep(120);
          const b = await page.evaluate(() => { const l = document.getElementById('m-fx'); const bs = document.querySelectorAll('#m-fx .m-burst'); const cs = l && getComputedStyle(l); const dot = bs[0] && bs[0].firstElementChild; const probe = document.createElement('i'); probe.style.background = 'var(--ok, #1b7f45)'; document.body.appendChild(probe); const ok = getComputedStyle(probe).backgroundColor; probe.remove(); return { n: bs.length, fixed: cs && cs.position, pe: cs && cs.pointerEvents, dots: bs[0] ? bs[0].children.length : 0, color: dot && getComputedStyle(dot).backgroundColor, ok }; });
          check(dev, 'a right answer adds one burst node in a fixed layer that ignores the pointer', b.n === 1 && b.fixed === 'fixed' && b.pe === 'none' && b.dots >= 8, JSON.stringify(b));
          check(dev, 'the dots are in --ok', b.color === b.ok, JSON.stringify(b));
          await page.evaluate(async () => { (await import('/js/motion.js')).good(); for (const a of document.getAnimations()) if (/m-dot/.test(a.animationName)) { a.pause(); a.currentTime = 130; } }); // a fresh burst, held for the picture
          await shot(page, `motion-burst-${sfx}`);
          await page.evaluate(() => { for (const a of document.getAnimations()) if (/m-dot/.test(a.animationName)) a.play(); });
          await sleep(600);
          check(dev, 'the burst is gone after 600ms', await page.evaluate(() => document.querySelectorAll('.m-burst').length === 0), '');
        }

        // skeleton of a loading screen (the games lesson, the swap, finish, threat lessons all build the same markup)
        const sk = await page.evaluate(async () => { const v = document.getElementById('view'); const m = await import('/js/motion.js'); v.innerHTML = m.skeleton('drill'); const s = v.querySelector('.m-skel'); return { label: s && s.getAttribute('aria-label'), text: v.innerText.trim(), shapes: v.querySelectorAll('.m-sk').length, anim: document.getAnimations().length }; });
        check(dev, 'a skeleton has shapes, no text, and Loading… as its aria-label', sk.shapes >= 3 && sk.text === '' && sk.label === (en ? 'Loading…' : 'טוען…') && sk.anim > 0, JSON.stringify(sk));
        await shot(page, `motion-skeleton-${sfx}`);

        // the glide is the look's --glide (the look system defines it; before that this is not checkable)
        const gl = await page.evaluate(async () => { const g = getComputedStyle(document.documentElement).getPropertyValue('--glide').trim(); return g; });
        if (!gl) console.log(`SKIP  ${dev}: the piece glide equals --glide (no --glide token yet: lane S)`);
        else { await toFindStep(page); check(dev, 'the piece glide equals --glide', await page.evaluate(g => window.__tb.cb.props.style.animationDuration === parseFloat(g), gl)); }

        check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
      } catch (e) { check(dev, 'no crash', false, e.stack || e); }
      await close();
    }

    // ---------- 2. the roast overlay does not move during its enter ----------
    {
      const { page, close } = await launch({ phone, lang, baseURL: url, browser });
      try {
        await page.clock.setFixedTime(SUNDAY);
        await page.goto(`${url}/?dev&roast&motion#today`);
        await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
        await sleep(900);
        const sampler = page.evaluate(() => new Promise(res => {
          const t0 = performance.now(), rects = []; let rb = false;
          (function f() {
            const r = document.querySelector('#roast');
            if (r) { const b = r.getBoundingClientRect(); rects.push([b.x, b.y, b.width, b.height]); if (r.querySelector('.rbody') && r.querySelector('.rbody').getAnimations().length) rb = true; if (rects.length >= 14) return res({ rects, rb }); }
            else if (performance.now() - t0 > 120000) return res({ rects, rb });
            requestAnimationFrame(f);
          })();
        }));
        const input = await page.$('#bkin3 input[type=file]'); await input.setInputFiles(backup);
        const s = await sampler;
        const still = s.rects.length >= 10 && s.rects.every(r => r.every((v, i) => Math.abs(v - s.rects[s.rects.length - 1][i]) < 0.5));
        check(dev, 'the roast overlay does not move during its enter', still, JSON.stringify(s.rects.slice(0, 3)));
        check(dev, "the roast's own card enter (moved into motion.css) still runs", s.rb);
      } catch (e) { check(dev, 'roast: no crash', false, e.stack || e); }
      await close();
    }

    // ---------- 3. nothing animates: reduced motion, and webdriver without `motion` ----------
    for (const mode of ['reduce', 'no-motion-flag']) {
      const { page, close } = await launch({ phone, lang, baseURL: url, browser });
      const d = `${dev} ${mode}`;
      try {
        if (mode === 'reduce') await page.emulateMedia({ reducedMotion: 'reduce' });
        await openApp(page, 'today', { motion: mode === 'reduce' }); // reduced motion with ?motion: still nothing
        await loadBackup(page, backup);
        if (await page.$('#roast')) { await page.click('#rx'); await sleep(500); }
        const none = async what => { await sleep(60); const a = (await allAnims(page)).filter(n => mode === 'reduce' || !/^CSSTransition/.test(n)); // (the app's own CSS transitions on svg icons are not motion.js)
           check(d, `nothing animates after ${what}`, a.length === 0, a.join(',')); };
        await hash(page, 'train'); await frames(page, 2); await none('a navigation');
        await page.evaluate(() => history.back()); await frames(page, 2); await none('Back');
        await hash(page, 'today'); await sleep(1200); await page.evaluate(() => __ct.routeIdle()); await frames(page, 2); await none('a routeIdle redraw');
        await hash(page, 'me-ratings'); await frames(page, 3); await none('opening Me › Ratings (count-ups)');
        check(d, 'the count-up text is final and nothing is painted over it', await page.evaluate(() => !document.querySelector('.m-cu, [data-cv]') && !!document.querySelector('[data-count="rating-puz"]')));
        const where = await page.evaluate(() => { const it = __ct.bcPoolNow().blunders[0], g = __ct.S.byId[it.gameId]; return { rid: g.rid || g.id, ply: it.ply }; });
        await hash(page, `game-${where.rid}-${where.ply + 1}`); await sleep(1500); await none('a review step (label badges)');
        if (await toFindStep(page)) {
          const accept = await page.evaluate(() => __ct.step.accept[0]);
          await play(page, accept, true); await judged(page); await sleep(60); await none('a wrong answer');
          check(d, 'the wrong answer was judged', await page.evaluate(() => !!document.querySelector('#view .msg.bad')));
          await play(page, accept, false); await sleep(60); await none('a right answer');
          check(d, 'no burst layer content', await page.evaluate(() => document.querySelectorAll('.m-burst').length === 0));
        }
        await page.evaluate(async () => { const m = await import('/js/motion.js'); document.getElementById('view').innerHTML = m.skeleton('lesson'); }); await none('a skeleton');
      } catch (e) { check(d, 'no crash', false, e.stack || e); }
      await close();
    }
  }
  console.log(fails ? `\nmotion: ${fails} FAILED` : '\nmotion: all passed');
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import('playwright'), { serve } = await import('./serve.mjs');
  const s = await serve(), browser = await chromium.launch();
  const n = await motion({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
