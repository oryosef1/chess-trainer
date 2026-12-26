// The app's own pictures and their effects (README "Our own pictures"; js/pics.js, js/motion.js): the roast's stickers, the opening crests on the
// tree cards, the opening panel and the prep page, the coach in the coach boxes (review and analysis board), on end screens and empty states,
// the "Show the coach" switch, and the effects (sparkles on a Brilliant, a crack on a Blunder, confetti, the flame of a finished day, the sticker's
// slap): they fire under ?motion and never without it or under reduced motion; no task of theirs goes over 50 ms; no layout shift when the images
// arrive. Phone 390x844 and computer 1280x900, English and Hebrew, the private backup (env CT_BACKUP; without it only the parts that need no games run).
// Shots: artwire-roast-phone, artwire-openings-phone, artwire-coach-blunder-phone[-he], artwire-confetti-phone.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=artwire npm run e2e      (CT_ONLY=phone-en,computer-he picks variants)
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, openRvMore } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const SUNDAY = new Date(2026, 11, 13, 10, 0, 0);   // the roast of Dec 6-12 pops up (e2e/roast.mjs)
const PLAYDAY = new Date(2026, 11, 14, 21, 0, 0);  // 5 of the backup's games were played that day: the rated-games step can be done
const HE = /[֐-׿]/;
const hash = (page, h) => page.evaluate(x => { location.hash = x; }, h);
const TRUNK = ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4', 'g7g6', 'b1c3']; // the Accelerated Dragon (e2e/opening.mjs)
const mv = (page, f, t) => page.evaluate(([a, b]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: a, squareTo: b }), [f, t]);
// the pictures inside sel: what they show and how they are built
const pics = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].map(i => { const r = i.getBoundingClientRect(), cs = getComputedStyle(i); return {
  pic: i.dataset.pic, src: i.getAttribute('src'), aw: +i.getAttribute('width'), ah: +i.getAttribute('height'), w: Math.round(r.width), h: Math.round(r.height), lazy: i.loading === 'lazy',
  alt: i.alt, done: i.complete && i.naturalWidth > 0, nw: i.naturalWidth, shown: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 }; }), sel);
const waitPics = (page, sel, ms = 8000) => page.waitForFunction(s => { const a = [...document.querySelectorAll(s)]; return a.length && a.every(i => i.complete && i.naturalWidth > 0); }, sel, { timeout: ms }).then(() => true, () => false);
// the rects of the things around the pictures (to the 0.1 px)
const rects = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(v => Math.round(v * 10) / 10).join(','); }).join(' | '), sel);
// the art's own animations running now
const FX = /^m-(spark|ring|twinkle|crack|draw|fall|ignite|flicker|slap)$/;
const fxAnims = page => page.evaluate(src => { const re = new RegExp(src); return document.getAnimations().filter(a => re.test(a.animationName || '')).map(a => a.animationName); }, FX.source);
const fxNodes = page => page.evaluate(() => ({ spark: document.querySelectorAll('#m-fx .m-spark').length, crack: document.querySelectorAll('#m-fx .m-crack').length, cracked: document.querySelectorAll('[data-mcrack]').length,
  conf: document.querySelectorAll('#m-fx .m-conf').length, pieces: document.querySelectorAll('#m-fx .m-conf i').length, flame: document.querySelectorAll('.m-flame').length, lit: document.querySelectorAll('.m-flame[data-lit]').length, slap: document.querySelectorAll('[data-slap]').length }));
const noFx = n => !n.spark && !n.crack && !n.cracked && !n.conf && !n.flame && !n.slap;
// every sparkle and crack as it is spawned (they last 300-900 ms: a poll can miss them), with its animations and the badge it belongs to
const recordFx = page => page.evaluate(() => {
  window.__fx = [];
  const badge = () => { const b = document.querySelector('#b .rvbadge'); if (!b) return null; const r = b.getBoundingClientRect(); return { label: b.dataset.label, cx: r.left + r.width / 2, cy: r.top + r.height / 2, x: r.left, y: r.top, w: r.width }; };
  const an = n => n.getAnimations({ subtree: true }).map(a => ({ name: a.animationName, end: a.effect.getComputedTiming().endTime, target: a.effect.target === n ? 'self' : a.effect.target.tagName }));
  new MutationObserver(ms => { for (const m of ms) {
    if (m.type === 'attributes' && m.target.hasAttribute('data-mcrack')) window.__fx.push({ kind: 'cracked', cls: m.target.className, anims: an(m.target), badge: badge() });
    for (const n of m.addedNodes || []) if (n.nodeType === 1 && /^m-(spark|crack)$/.test(n.className)) window.__fx.push({ kind: n.className.slice(2), t: performance.now(), left: parseFloat(n.style.left), top: parseFloat(n.style.top), anims: an(n), badge: badge() });
  } }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-mcrack'] });
});
const takeFx = page => page.evaluate(() => window.__fx.splice(0));

// hold the pictures' responses (to see the screen before they arrive), then let them go
async function holder(page) {
  const H = { on: false, held: [] };
  await page.route(/\/img\/(stickers|crests|mascot)\//, r => { if (H.on) H.held.push(r); else r.continue(); });
  H.release = async () => { H.on = false; const h = H.held.splice(0); for (const r of h) await r.continue().catch(() => {}); };
  return H;
}

// a game of his with a Brilliant and one with a Blunder of his (the review's own labels), and an opponent's blunder
const findMoves = page => page.evaluate(async () => {
  const { S, bookNow, loadOpenings } = window.__ct, R = await import('./js/review.js'); await loadOpenings();
  const out = { brilliant: null, blunder: null, theirs: null };
  for (const g of S.games) {
    if (!g.ev || !g.ev.length || !g.rid) continue; let L; try { L = R.labelGame(g, { book: bookNow() }); } catch (e) { continue; }
    L.forEach((e, p) => {
      if (e.color === g.color && e.label === 'brilliant' && !out.brilliant) out.brilliant = { rid: g.rid, ply: p };
      if (e.color === g.color && e.label === 'blunder' && !out.blunder) out.blunder = { rid: g.rid, ply: p };
      if (e.color !== g.color && e.label === 'blunder' && !out.theirs) out.theirs = { rid: g.rid, ply: p };
    });
    if (out.brilliant && out.blunder && out.theirs) break;
  }
  return out;
});
const openStep = async (page, at, ms = 2200) => { await hash(page, `game-${at.rid}-${at.ply + 1}`); await page.waitForSelector('#rv-coach .rvhead', { state: 'attached', timeout: 20000 }).catch(() => {}); await openRvMore(page); await sleep(ms); }; // (the coach's heading is under More)
const coachFace = page => page.evaluate(() => { const f = document.querySelector('#rv-coach .coachfig'); return f ? { pic: f.dataset.pic, done: f.complete && f.naturalWidth > 0, shown: getComputedStyle(f).display !== 'none' } : null; });
// make the day's plan complete: every block's time used, the boss done, the game rules on (the backup has 5 games on PLAYDAY)
const finishDay = page => page.evaluate(() => {
  __ct.S.meta.dayHours = 0.5; // (a day without games: there are none today in the backup)
  const dl = __ct.daily(); dl.bossDone = true; dl.warm = 99; dl.blockSecs ||= {};
  for (const b of (__ct.lastPlan || { blocks: [] }).blocks) dl.blockSecs[b.id] = 6 * 3600;
  for (const id of ['openings', 'calc', 'tactics', 'games', 'lesson', 'endgames', 'play']) dl.blockSecs[id] = 6 * 3600;
  __ct.S.meta.rules = true;
  if (__ct.S.meta.focus) __ct.S.meta.focus.keys = []; // no must-dos left this week: the rated games wait for them (js/plan.js ratedGate 'must')
  if (__ct.S.games[0]) __ct.S.games[0].end = Math.floor(Date.now() / 1000) - 7200; // the hour's break after a loss has passed (js/app.js breakUntil)
  for (const g of __ct.S.games) { const r = __ct.S.reviews[g.id] ||= {}; r.done = true; } // the rated-games step waits for the last game's review (js/plan.js ratedGate)
});

export async function artwire({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('artwire: CT_BACKUP not set or not found: the roast, the review, the rank-up and the flame are skipped');
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || extra === '' ? '' : '  <= ' + String(extra).slice(0, 260)}`); if (!ok) fails++; };

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, sfx = (phone ? 'phone' : 'computer') + (lang === 'he' ? '-he' : ''), en = lang === 'en';
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- ${dev} --`);
    const altOk = a => !!a && (en ? !HE.test(a) && /[A-Za-z]/.test(a) : HE.test(a));

    // ================= 1. motion off (plain ?dev under webdriver): the pictures, the switch, and no effect anywhere =================
    {
      const { page, close } = await launch({ phone, lang, baseURL: url, browser });
      const errs = errors(page), H = await holder(page);
      try {
        if (backup) await page.clock.setFixedTime(PLAYDAY);
        // -- the Openings page: a crest on every tree card; nothing moves when they arrive
        H.on = true;
        await openApp(page, 'openings', { wait: 1200 });
        const before = await rects(page, '#oprows .optext b, #oprows small, #oprows .meter');
        const boxes = await pics(page, '#oprows img.crest');
        check(dev, 'the crests are still on their way (the test holds them)', boxes.length >= 3 && boxes.every(b => !b.done), JSON.stringify(boxes.map(b => b.done)));
        check(dev, 'each crest has its width and height (44, a row) and its box is kept before it arrives', boxes.every(b => b.aw === 44 && b.ah === 44 && b.w === 44 && b.h === 44), JSON.stringify(boxes));
        await H.release(); await waitPics(page, '#oprows img.crest');
        const after = await rects(page, '#oprows .optext b, #oprows small, #oprows .meter');
        check(dev, 'no layout shift on the Openings page when the crests load', before === after && !!before, `${before}\n${after}`);
        const card = sel => page.evaluate(s => { const i = document.querySelector(s + ' img.crest'); return i ? i.dataset.pic : null; }, sel);
        check(dev, 'White with 1.e4 has the e4 crest', (await card('#oprows a.oprow[href="#white"]')) === 'crest:e4');
        check(dev, 'the Accelerated Dragon has the dragon crest', (await card('#oprows a.oprow[href="#dragon"]')) === 'crest:dragon');
        check(dev, 'the Grünfeld has the grunfeld crest', (await card('#oprows a.oprow[href="#grtree"]')) === 'crest:grunfeld');
        check(dev, 'the Open Sicilian has no row or crest of its own: it is part of White', !(await page.$('#oprows a[href="#najdorf"]')));
        const cr = await pics(page, '#oprows img.crest');
        check(dev, 'the crests load (192 px files), lazily, with alt text in the language', cr.every(b => b.done && b.nw === 192 && b.lazy && altOk(b.alt)), JSON.stringify(cr.map(b => [b.pic, b.nw, b.alt])));
        // the Slav and Caro trees, when on
        await page.evaluate(() => { __ct.TREES.caro.off = false; __ct.TREES.d.off = false; __ct.routeIdle(); }); await sleep(900);
        check(dev, 'the Caro-Kann tree, when on, has the caro crest', (await card('#oprows a.oprow[href="#caro"]')) === 'crest:caro');
        check(dev, 'the Slav tree, when on, has the slav crest', (await card('#oprows a.oprow[href="#dtree"]')) === 'crest:slav');
        await page.evaluate(() => { __ct.TREES.caro.off = true; __ct.TREES.d.off = true; __ct.routeIdle(); }); await sleep(900);
        if (phone) { const s = await noHorizontalScroll(page); check(dev, 'Openings: no horizontal scroll', s.ok, s.culprit); }
        if (phone && en) await shot(page, 'artwire-openings-phone');

        // -- the opening panel: the tree's crest beside its name (the analysis board, the Dragon from Black's side)
        await hash(page, 'analysis'); await sleep(1500);
        await page.click('#aflip'); await sleep(400);
        for (const u of TRUNK) { await mv(page, u.slice(0, 2), u.slice(2, 4)); await sleep(350); }
        await page.waitForSelector('#opening-panel .opnrep', { timeout: 20000 }).catch(() => {});
        const op = await pics(page, '#opening-panel .opnrep img.crest');
        check(dev, 'the opening panel shows the Dragon crest beside the tree name', op.length === 1 && op[0].pic === 'crest:dragon' && op[0].aw === 26 && altOk(op[0].alt), JSON.stringify(op));
        check(dev, "the crest sits right before the tree's name", await page.evaluate(() => { const i = document.querySelector('#opening-panel .opnrep img.crest'); return !!i && i.nextElementSibling && i.nextElementSibling.tagName === 'B'; }));
        // the analysis board's coach box: the coach thinks while the move is labelled, then its face follows the label
        await page.waitForFunction(() => { const l = document.querySelector('#coach .rvhead .lb[data-label]'); return !!l; }, null, { timeout: 60000 }).catch(() => {});
        const ac = await page.evaluate(async () => { const P = await import('./js/pics.js'), l = document.querySelector('#coach .rvhead .lb[data-label]'), f = document.querySelector('#coach .coachfig'); return { label: l && l.dataset.label, pic: f && f.dataset.pic, want: l ? 'mascot:' + P.faceOf(l.dataset.label) : null, first: !!f && f.parentElement.firstElementChild === f }; });
        check(dev, "the analysis board's coach box shows the coach with the face of its label", !!ac.label && ac.pic === ac.want && ac.first, JSON.stringify(ac));

        // -- end screens and empty states: the coach's face follows the score
        const end = async (head, o) => { await page.evaluate(([h, x]) => __ct.resultScreen('Test drill', 'today', h, '<p>Test.</p>', '<button type="button" id="hub">Done</button>', x || {}), [head, o]); await sleep(250); return page.evaluate(() => { const f = document.querySelector('#view .hero .coachfig.endfig'); return f ? f.dataset.pic : null; }); };
        check(dev, 'an end screen with 9 of 10 right shows the coach proud', (await end('9 of 10 right first time')) === 'mascot:proud');
        check(dev, '6 of 10: happy', (await end('6 of 10 found first time')) === 'mascot:happy');
        check(dev, '3 of 10: thinking (never sad at the end of a session)', (await end('3 of 10 solved')) === 'mascot:thinking');
        check(dev, 'an empty state ("Nothing to do"): neutral', (await end('Nothing to do')) === 'mascot:neutral');
        await end('9 of 10 right first time'); await sleep(200);
        check(dev, 'without ?motion no confetti at 9 of 10', noFx(await fxNodes(page)) && (await fxAnims(page)).length === 0, JSON.stringify(await fxNodes(page)));
        await waitPics(page, '#view .coachfig');
        const ef = await pics(page, '#view .coachfig');
        check(dev, 'the end screen coach loads, 84 px, lazy, alt in the language', ef.length === 1 && ef[0].done && ef[0].aw === 84 && ef[0].w === 84 && ef[0].lazy && altOk(ef[0].alt), JSON.stringify(ef));
        await hash(page, 'today'); await sleep(900);

        // -- the switch: on by default; off hides the coach everywhere at once; on brings it back
        await hash(page, 'settings-sound'); await sleep(1300);
        const sw0 = await page.evaluate(() => document.querySelector('[data-sw="coach"]')?.getAttribute('aria-checked'));
        check(dev, 'Settings has "Show the coach", on by default', sw0 === 'true', sw0);
        if (!en) check(dev, 'the switch is in Hebrew', HE.test(await page.evaluate(() => document.querySelector('[data-sw="coach"]').innerText)), await page.evaluate(() => document.querySelector('[data-sw="coach"]').innerText));
        await page.evaluate(() => document.querySelector('[data-sw="coach"]').click()); await sleep(300);
        check(dev, 'off: the switch says so and the body carries data-coach=off', await page.evaluate(() => document.querySelector('[data-sw="coach"]').getAttribute('aria-checked') === 'false' && document.body.dataset.coach === 'off' && JSON.parse(localStorage.getItem('prefs1')).coach === false));
        await end('9 of 10 right first time');
        check(dev, 'off: the end screen shows no coach', (await pics(page, '#view .coachfig')).every(p => !p.shown));

        if (backup) {
          await loadBackup(page, backup);
          const M = await findMoves(page);
          check(dev, 'his games have a Brilliant and a Blunder of his, and a blunder of an opponent', !!(M.brilliant && M.blunder && M.theirs), JSON.stringify(M));
          if (M.blunder) {
            await openStep(page, M.blunder);
            check(dev, 'off: the review coach box shows no coach', !((await coachFace(page)) || {}).shown, JSON.stringify(await coachFace(page)));
            await hash(page, 'settings-sound'); await sleep(1200); await page.evaluate(() => document.querySelector('[data-sw="coach"]').click()); await sleep(300);
            check(dev, 'on again: the switch and the body agree', await page.evaluate(() => document.querySelector('[data-sw="coach"]').getAttribute('aria-checked') === 'true' && document.body.dataset.coach === 'on'));
            // -- the coach box: a blunder of his -> sad; nothing moves when the coach arrives (held)
            H.on = true;
            await page.evaluate(() => { location.hash = 'today'; }); await sleep(600);
            await openStep(page, M.blunder, 1500);
            const b0 = await rects(page, '#rv-coach .rvhead, #rv-coach > p'), f0 = await pics(page, '#rv-coach .coachfig');
            await H.release(); await waitPics(page, '#rv-coach .coachfig');
            const b1 = await rects(page, '#rv-coach .rvhead, #rv-coach > p');
            check(dev, 'no layout shift in the coach box when the coach loads', !!b0 && b0 === b1 && f0.length === 1 && f0[0].w === 52, `${b0}\n${b1}\n${JSON.stringify(f0)}`);
            const fb = await coachFace(page);
            check(dev, 'a blunder of his: the coach is sad', fb && fb.pic === 'mascot:sad' && fb.done && fb.shown, JSON.stringify(fb));
            const cf = await pics(page, '#rv-coach .coachfig');
            check(dev, 'the coach in the box: 52 px, eager (preloaded with the review, so a face swap on a tap never waits), alt in the language, the first thing in the box', cf.length === 1 && cf[0].aw === 52 && !cf[0].lazy && altOk(cf[0].alt) && await page.evaluate(() => document.querySelector('#rv-coach').firstElementChild.classList.contains('coachfig')), JSON.stringify(cf));
            check(dev, 'without ?motion the blunder badge does not crack', noFx(await fxNodes(page)) && (await fxAnims(page)).length === 0, JSON.stringify(await fxNodes(page)));
            if (phone) { await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300); await shot(page, `artwire-coach-blunder-${sfx}`); } // (the board is sticky on a phone: the box sits right under it)
            // stepping on keeps the same <img> (its picture swapped): a step never blinks
            const same = await page.evaluate(async () => { const a = document.querySelector('#rv-coach .coachfig'); document.getElementById('nextm').click(); await new Promise(r => setTimeout(r, 900)); const b = document.querySelector('#rv-coach .coachfig'); return a === b; });
            check(dev, 'the next move keeps the same coach <img>', same);
          }
          if (M.brilliant) {
            await openStep(page, M.brilliant); await waitPics(page, '#rv-coach .coachfig');
            const fp = await coachFace(page);
            check(dev, 'a Brilliant of his: the coach is proud', fp && fp.pic === 'mascot:proud' && fp.done, JSON.stringify(fp));
            check(dev, 'without ?motion the Brilliant badge does not sparkle', noFx(await fxNodes(page)) && (await fxAnims(page)).length === 0, JSON.stringify(await fxNodes(page)));
          }
          if (M.theirs) { await openStep(page, M.theirs); const ft = await coachFace(page); check(dev, "an opponent's blunder is his chance: the coach is happy", ft && ft.pic === 'mascot:happy', JSON.stringify(ft)); }

          // -- the prep page: the crests of the trees its lines go through
          const prepId = await page.evaluate(() => { const p = __ct.prepMake({ mode: 'opening', name: 'Test', color: 'w', date: null, openings: ['Sicilian Defense'], rows: [] }); __ct.prepSave(p); return p.id; }).catch(e => 'ERR ' + e.message);
          if (!/^ERR/.test(prepId)) {
            await hash(page, 'prep-' + prepId); await sleep(1500);
            const pp = await pics(page, '#view .prepart h2 img.crest');
            check(dev, 'the prep page has a crest beside its part titles', pp.length >= 1 && pp.every(p => /^crest:/.test(p.pic) && p.aw === 30 && altOk(p.alt)), JSON.stringify(pp));
          } else console.log(`SKIP  ${dev}: the prep page (${prepId})`);

          // -- a rank-up and the finished day: no confetti, no flame without ?motion
          await page.evaluate(() => { __ct.S.meta.rankSeen = 0; }); await hash(page, 'today'); await sleep(1200);
          check(dev, 'a rank-up card without ?motion: no confetti', !!(await page.$('#rankup')) && noFx(await fxNodes(page)), JSON.stringify(await fxNodes(page)));
          await page.evaluate(() => document.getElementById('rankup')?.remove());
          await finishDay(page); await hash(page, 'daydone'); await sleep(900);
          check(dev, "the day's plan is complete (the test made it so)", !!(await page.$('#plandone')), await page.evaluate(() => location.hash + ' ' + document.querySelector('#view h1')?.textContent));
          check(dev, 'without ?motion the finished day has no flame', (await fxNodes(page)).flame === 0);
        }
        check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
      } catch (e) { check(dev, 'motion off: ran to the end', false, String(e.stack || e).split('\n').slice(0, 3).join(' ')); }
      await close();
    }

    // ================= 2. the roast: a sticker on every card, nothing moves when it arrives; motion off =================
    if (backup) {
      const { page, close } = await launch({ phone, lang, baseURL: url, browser });
      const errs = errors(page), H = await holder(page);
      try {
        await page.clock.setFixedTime(SUNDAY);
        await page.goto(`${url}/?dev&roast#today`);
        await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
        await sleep(800);
        H.on = true;
        await (await page.$('#bkin3 input[type=file]')).setInputFiles(backup);
        await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 60000 });
        const up = await page.waitForSelector('#roast[data-card="cover"] .rstk', { timeout: 120000 }).then(() => true, () => false);
        check(dev, 'the roast opens with its cover sticker', up);
        await sleep(500);
        const r0 = await rects(page, '#rbody > :not(.rstk)'), s0 = await pics(page, '#rbody .rstk');
        await H.release(); await waitPics(page, '#rbody .rstk');
        const r1 = await rects(page, '#rbody > :not(.rstk)');
        check(dev, 'no layout shift on the cover when its sticker loads', !!r0 && r0 === r1 && s0.length === 1 && s0[0].w > 80 && s0[0].w === s0[0].h, `${r0}\n${r1}\n${JSON.stringify(s0)}`);
        const seen = [];
        for (let k = 0; k < 14; k++) {
          const id = await page.evaluate(() => document.querySelector('#roast')?.dataset.card);
          await waitPics(page, '#rbody .rstk', 5000);
          const st = await pics(page, '#rbody .rstk');
          seen.push(id);
          check(dev, `roast ${id}: its own sticker, loaded (256 px file), lazy, with width and height, alt in the language`, st.length === 1 && st[0].pic === 'sticker:' + id && st[0].src === `img/stickers/${id}.webp` && st[0].done && st[0].nw === 256 && st[0].lazy && st[0].aw === st[0].ah && st[0].aw > 0 && altOk(st[0].alt), JSON.stringify(st));
          const tilt = await page.evaluate(() => getComputedStyle(document.querySelector('#rbody .rstk')).rotate);
          check(dev, `roast ${id}: the sticker is tilted`, /^-?[1-9]\d*(\.\d+)?deg$/.test(tilt) && Math.abs(parseFloat(tilt)) >= 4, tilt);
          if (phone) { const s = await noHorizontalScroll(page); if (!s.ok) check(dev, `roast ${id}: no horizontal scroll`, false, s.culprit); }
          if (id === 'worst' && phone && en) await shot(page, 'artwire-roast-phone');
          if (id === 'fix') break;
          await page.keyboard.press(en ? 'ArrowRight' : 'ArrowLeft'); await sleep(450);
        }
        check(dev, 'the stickers came with every card, cover to fix', seen[0] === 'cover' && seen[seen.length - 1] === 'fix' && seen.length >= 8, seen.join(','));
        check(dev, 'without ?motion no sticker is slapped', (await fxNodes(page)).slap === 0 && (await fxAnims(page)).length === 0);
        check(dev, 'roast: no console errors', errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
      } catch (e) { check(dev, 'roast: ran to the end', false, String(e.stack || e).split('\n').slice(0, 3).join(' ')); }
      await close();
    }

    // ================= 3. motion on (?dev&motion): every effect fires once, ends on time, and stays light =================
    {
      const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
      const errs = errors(page);
      try {
        if (backup) await page.clock.setFixedTime(PLAYDAY);
        await openApp(page, 'today', { motion: true, wait: 900 });
        // the phone at the perf harness's 4x CPU throttle: the long tasks (>= 50 ms) while each effect is spawned and runs
        let cdp = null; if (phone) { cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); }
        await page.evaluate(() => { window.__lt = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push({ s: e.startTime, d: e.duration }); }).observe({ type: 'longtask' }); } catch (e) { /* none */ } });
        // each effect alone, on a quiet end screen: its spawn (the synchronous call) and the long tasks while it runs
        const perfFx = async () => {
          await page.evaluate(() => __ct.resultScreen('Test drill', 'today', '5 of 10 right first time', '<p>Test.</p>', '<button type="button" id="hub">Done</button>')); await sleep(2000);
          const out = [];
          for (const [name, wait] of [['sparkle', 950], ['crack', 400], ['confetti', 2500], ['flame', 3000], ['slap', 600]]) {
            out.push(await page.evaluate(async ([name, wait]) => {
              const M = await import('./js/motion.js'), host = document.querySelector('#view .hero'), img = host.querySelector('.pic'), k = name + performance.now();
              const t0 = performance.now();
              if (name === 'sparkle') M.sparkle(img, k); else if (name === 'crack') M.crack(img, k); else if (name === 'confetti') M.confetti(k); else if (name === 'flame') M.flame(host, k); else M.slap(img);
              const spawn = Math.round((performance.now() - t0) * 10) / 10, own = { sparkle: '#m-fx .m-spark', crack: '#m-fx .m-crack', confetti: '#m-fx .m-conf', flame: '#view .hero .m-flame', slap: '#view .hero .pic' }[name];
              const ran = [...document.querySelectorAll(own)].reduce((n, e) => n + e.getAnimations({ subtree: true }).length, 0); // its own animations only
              await new Promise(r => setTimeout(r, wait));
              host.querySelector('.m-flame')?.remove();
              return { name, spawn, ran, lt: window.__lt.filter(x => x.s >= t0 - 1).map(x => Math.round(x.d)) };
            }, [name, wait]));
          }
          return out;
        };
        // confetti at the end of a drill session of 80% or more, not at 70%
        await page.evaluate(() => __ct.resultScreen('Test drill', 'today', '8 of 10 right first time', '<p>Test.</p>', '<button type="button" id="hub">Done</button>')); await sleep(120);
        const c1 = await fxNodes(page), a1 = await fxAnims(page);
        check(dev, '8 of 10 right: confetti over the screen, in a fixed layer that ignores the pointer', c1.conf === 1 && c1.pieces >= 30 && a1.filter(n => n === 'm-fall').length >= 30 && await page.evaluate(() => getComputedStyle(document.getElementById('m-fx')).pointerEvents === 'none' && getComputedStyle(document.getElementById('m-fx')).position === 'fixed'), JSON.stringify(c1));
        const tones = await page.evaluate(() => [...new Set([...document.querySelectorAll('#m-fx .m-conf i')].map(i => getComputedStyle(i).backgroundColor))].length);
        check(dev, "the confetti is in several of the look's colours", tones >= 4, tones);
        if (phone && en) { await page.evaluate(() => { for (const a of document.getAnimations()) if (a.animationName === 'm-fall') { a.pause(); a.currentTime = 650; } }); await shot(page, 'artwire-confetti-phone'); await page.evaluate(() => { for (const a of document.getAnimations()) if (a.animationName === 'm-fall') a.play(); }); }
        await sleep(2600);
        check(dev, 'the confetti is gone after about 2.5 s', (await fxNodes(page)).conf === 0 && (await fxAnims(page)).length === 0, JSON.stringify(await fxNodes(page)));
        await page.evaluate(() => __ct.resultScreen('Test drill', 'today', '7 of 10 right first time', '<p>Test.</p>', '<button type="button" id="hub">Done</button>')); await sleep(150);
        check(dev, '7 of 10 right: no confetti', (await fxNodes(page)).conf === 0);
        // a lesson: confetti on its first finish (whatever the score), on a repeat only at 100% (never at 7 of 8: the drill rule does not apply)
        const lesson = (r, t) => page.evaluate(([r, t]) => { window.__lid ||= __ct.lessonList().find(L => !__ct.S.deck['l-' + L.id]).id; __ct.lessonFinish(__ct.lessonList().find(L => L.id === window.__lid), r, t); }, [r, t]).then(() => sleep(150)).then(() => fxNodes(page));
        check(dev, "a lesson's first finish (2 of 8): confetti", (await lesson(2, 8)).conf === 1, JSON.stringify(await fxNodes(page)));
        await sleep(2500);
        check(dev, 'the same lesson again, 2 of 8: no confetti', (await lesson(2, 8)).conf === 0);
        check(dev, 'again, 7 of 8: no confetti (only 100% on a repeat)', (await lesson(7, 8)).conf === 0);
        check(dev, 'again, 8 of 8: confetti', (await lesson(8, 8)).conf === 1);
        await sleep(2500);
        check(dev, 'the end screen coach is there with motion on too', (await pics(page, '#view .coachfig.endfig')).length === 1);
        if (backup) {
          await loadBackup(page, backup);
          await page.evaluate(() => { for (const n of document.querySelectorAll('#m-fx > *')) n.remove(); });
          const M = await findMoves(page);
          await recordFx(page);
          if (M.brilliant) {
            await openStep(page, M.brilliant, 1200);
            const R = await takeFx(page), sp = R.filter(x => x.kind === 'spark'), x = sp[0] || {}, names = (x.anims || []).map(a => a.name);
            check(dev, 'a Brilliant: one sparkle burst, centred on the badge square', sp.length === 1 && R.length === 1 && x.badge && x.badge.label === 'brilliant' && Math.abs(x.left - x.badge.cx) <= 1 && Math.abs(x.top - x.badge.cy) <= 1 && names.includes('m-ring') && names.filter(n => n === 'm-twinkle').length === 8, JSON.stringify(R).slice(0, 400));
            check(dev, 'the sparkles end within 900 ms and are gone', !!sp.length && Math.max(...x.anims.map(a => a.end)) <= 900 && (await fxNodes(page)).spark === 0, JSON.stringify(x.anims));
            await page.evaluate(() => { document.getElementById('nextm').click(); }); await sleep(900); await page.evaluate(() => { document.getElementById('prev').click(); }); await sleep(1200);
            check(dev, 'back on the same move: no second burst (once per move)', (await takeFx(page)).length === 0);
          }
          if (M.blunder) {
            await openStep(page, M.blunder, 1200);
            const R = await takeFx(page), on = R.find(x => x.kind === 'cracked'), cr = R.filter(x => x.kind === 'crack'), all = [...(on ? on.anims : []), ...cr.flatMap(x => x.anims)];
            check(dev, 'a Blunder: the badge shakes and one crack runs across it, over the badge', !!on && /rvbadge/.test(on.cls) && on.anims.some(a => a.name === 'm-crack' && a.target === 'self') && cr.length === 1 && cr[0].badge && cr[0].badge.label === 'blunder' && Math.abs(cr[0].left - cr[0].badge.x) <= 1 && Math.abs(cr[0].top - cr[0].badge.y) <= 1 && cr[0].anims.filter(a => a.name === 'm-draw').length >= 3, JSON.stringify(R).slice(0, 400));
            check(dev, 'the crack and the shake last 300 ms at most', all.length > 0 && Math.max(...all.map(a => a.end)) <= 300, JSON.stringify(all.map(a => a.end)));
            check(dev, 'nothing else shakes (no screen shake)', R.every(x => x.kind !== 'cracked' || /rvbadge/.test(x.cls)) && await page.evaluate(() => !document.getAnimations().some(a => /shake|crack/.test(a.animationName || '') && a.playState === 'running')));
            check(dev, 'the crack is gone after 300 ms', await page.evaluate(() => !document.querySelector('[data-mcrack], #m-fx .m-crack')));
          }
          // the roast's sticker is slapped on when its card appears
          await hash(page, 'roast'); await page.waitForSelector('#roast .rstk', { timeout: 60000 }).catch(() => {});
          const sl = await page.evaluate(() => new Promise(res => { const t0 = performance.now(); (function f() { const s = document.querySelector('#roast .rstk'), a = document.getAnimations().find(x => x.animationName === 'm-slap'); if (a || performance.now() - t0 > 4000) res({ slapped: !!a, on: !!(a && a.effect.target === s) }); else requestAnimationFrame(f); })(); }));
          check(dev, "the roast's sticker is slapped on (m-slap on the sticker)", sl.slapped && sl.on, JSON.stringify(sl));
          await sleep(700);
          check(dev, 'the slap is over within --dur-m + 220 ms', (await fxNodes(page)).slap === 0 && !(await fxAnims(page)).includes('m-slap'));
          await page.keyboard.press(en ? 'ArrowRight' : 'ArrowLeft');
          const sl2 = await page.evaluate(() => new Promise(res => { const t0 = performance.now(); (function f() { const a = document.getAnimations().find(x => x.animationName === 'm-slap'); if (a || performance.now() - t0 > 4000) res(!!a); else requestAnimationFrame(f); })(); }));
          check(dev, 'the next card slaps its own sticker', sl2);
          await page.keyboard.press('Escape'); await sleep(600);
          // a rank-up: confetti behind its card
          await page.evaluate(() => { __ct.S.meta.rankSeen = 0; location.hash = 'today'; }); await page.waitForSelector('#rankup', { timeout: 6000 }).catch(() => {}); await sleep(120);
          check(dev, 'a rank-up: confetti', (await fxNodes(page)).conf === 1, JSON.stringify(await fxNodes(page)));
          await page.evaluate(() => document.getElementById('rankup')?.remove()); await sleep(2500);
          await page.evaluate(() => { __ct.S.meta.rankSeen = 0; __ct.routeIdle(); }); await page.waitForSelector('#rankup', { timeout: 6000 }).catch(() => {}); await sleep(120);
          check(dev, 'the same rank-up card shown again: no second confetti (once per rank)', !!(await page.$('#rankup')) && (await fxNodes(page)).conf === 0, JSON.stringify(await fxNodes(page)));
          await page.evaluate(() => document.getElementById('rankup')?.remove());
          // the finished day: a flame lit once, steady on a redraw
          await finishDay(page);
          await page.evaluate(() => { location.hash = 'daydone'; }); await sleep(200);
          const fl = await page.evaluate(() => { const f = document.querySelector('#plandone .m-flame'); return f ? { lit: f.hasAttribute('data-lit'), anims: f.getAnimations().map(a => a.animationName), inside: (() => { const a = f.getBoundingClientRect(), b = f.parentElement.getBoundingClientRect(); return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom; })() } : null; });
          check(dev, "the day's plan is complete: a small flame lights in its box", !!fl && fl.lit && fl.anims.includes('m-ignite') && fl.inside, JSON.stringify(fl));
          if (phone && en) await shot(page, 'artwire-flame-phone');
          await sleep(2900);
          check(dev, 'the flame has stopped moving (no endless animation)', await page.evaluate(() => { const f = document.querySelector('#plandone .m-flame'); return !!f && f.getAnimations().every(a => a.playState === 'finished'); }), JSON.stringify(await page.evaluate(() => [...(document.querySelector('#plandone .m-flame')?.getAnimations() || [])].map(a => [a.animationName, a.playState, a.effect.getComputedTiming().endTime]))));
          await page.evaluate(() => __ct.routeIdle()); await sleep(400);
          check(dev, 'a redraw shows the flame steady (not lit again)', await page.evaluate(() => { const f = document.querySelector('#plandone .m-flame'); return !!f && !f.hasAttribute('data-lit') && f.getAnimations().length === 0; }));
        }
        const worst = (await perfFx()).map(p => ({ ...p, max: p.lt.length ? Math.max(...p.lt) : 0 }));
        console.log(`      effects${phone ? ' (4x CPU throttle)' : ''}: ${worst.map(p => `${p.name}: spawn ${p.spawn} ms, ${p.ran} animations, longest task ${p.max} ms`).join('; ')}`);
        check(dev, 'each effect runs (its animations start)', worst.every(p => p.ran > 0), JSON.stringify(worst));
        check(dev, 'no task over 50 ms while an effect is spawned and runs', worst.every(p => p.max < 50), JSON.stringify(worst));
        if (cdp) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        check(dev, 'motion on: no console errors', errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
      } catch (e) { check(dev, 'motion on: ran to the end', false, String(e.stack || e).split('\n').slice(0, 3).join(' ')); }
      await close();
    }

    // ================= 4. reduced motion (with ?motion in the address): no effect fires =================
    {
      const { page, close } = await launch({ phone, lang, baseURL: url, browser });
      try {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openApp(page, 'today', { motion: true, wait: 900 });
        await page.evaluate(() => __ct.resultScreen('Test drill', 'today', '10 of 10 right first time', '<p>Test.</p>', '<button type="button" id="hub">Done</button>')); await sleep(200);
        check(dev, 'reduced motion: 10 of 10 right gives no confetti', noFx(await fxNodes(page)) && (await fxAnims(page)).length === 0, JSON.stringify(await fxNodes(page)));
        const m = await page.evaluate(async () => { const M = await import('./js/motion.js'); const el = document.querySelector('#view .hero'); M.sparkle(el, 'x1'); M.crack(el, 'x2'); M.confetti('x3'); M.flame(el, 'x4'); M.slap(el); return document.querySelectorAll('#m-fx > *, .m-flame, [data-slap], [data-mcrack]').length; });
        check(dev, 'reduced motion: sparkle, crack, confetti, flame and slap add nothing', m === 0, m);
        check(dev, 'reduced motion: the coach is still on the end screen (a picture, not an effect)', (await pics(page, '#view .coachfig')).length === 1);
      } catch (e) { check(dev, 'reduced motion: ran to the end', false, String(e.stack || e).split('\n').slice(0, 3).join(' ')); }
      await close();
    }
  }
  console.log(fails ? `\nartwire: ${fails} FAILED` : '\nartwire: all passed');
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import('playwright'), { serve } = await import('./serve.mjs');
  const s = await serve(), browser = await chromium.launch();
  const n = await artwire({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
