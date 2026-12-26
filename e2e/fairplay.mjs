// Fair play (js/fairplay.js): his opponents' Chess.com statuses, asked in the background. Chess.com is mocked by request interception (never the
// real network): the owner's seed games (no backup needed), the opponent of his third newest game closed for fair-play violations, the second newest
// closed for abuse, the rest open. Before the closure is answered the game counts; once it is, the Games list shows the badge and leaves the
// result out of the day's points and the last 7 days, Games has its row, the toast comes once (no sound), the review still opens with the badge,
// the abuse closure only gets a neutral note, the Settings switch counts the game again; requests come one at a time with the gap and no
// User-Agent of the app's own. Then (computer, English) offline fails silently and resumes, a 429 or server error backs off and goes on by
// itself, and the second profile asks its own opponents.
// Games: one compact row (details on a tap, x dismisses it, back for a new closure, gone after two days), in the first screen at 412x915.
// Shots: fairplay-list-phone[-he], fairplay-review-phone[-he], fairplay-toast-*, fp-today-* (phone-en, phone-he, computer ...).
//   node e2e/fairplay.mjs      (CT_ONLY=phone-en,computer-he picks variants; CT_E2E=fairplay for npm run e2e)
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, namedSeed, nameSeeds } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const GAP = 150; // ?fpgap: the gap between two requests in the test (the app's own is a few seconds)
const SEED = namedSeed(JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8')), 'rival').sort((a, b) => b.end - a.end);
const BINI = namedSeed(JSON.parse(readFileSync(new URL('../data/games-seed-bi-p.json', import.meta.url), 'utf8')), 'foe').sort((a, b) => b.end - a.end);
const low = s => String(s).toLowerCase();
const CHEAT_G = SEED[2], ABUSE_G = SEED.find(g => low(g.opp) !== low(CHEAT_G.opp) && g.end > CHEAT_G.end) || SEED[1];
const CHEAT = low(CHEAT_G.opp), ABUSE = low(ABUSE_G.opp);
const nums = t => (String(t).match(/\d+(?:\.\d+)?/g) || []).map(Number);

// Chess.com, mocked: /pub/player/<name> answers its status (the cheater's answer waits for `gate`); anything else is a 404 (never asked)
function mockApi(page, { status, gate = null, offline = () => false, busy = () => 0 }) {
  const reqs = [], other = [];
  return page.route('https://api.chess.com/**', async route => {
    const u = route.request().url(), m = /\/pub\/player\/([^/?#]+)$/.exec(u);
    if (!m) { other.push(u); return route.fulfill({ status: 404, body: '' }); }
    const name = decodeURIComponent(m[1]);
    reqs.push({ name, t: Date.now(), ua: route.request().headers()['user-agent'] || '' });
    if (offline()) return route.abort('internetdisconnected');
    const code = busy(); if (code) return route.fulfill({ status: code, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' });
    if (gate && name === gate.name) await gate.wait;
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ username: name, status: status(name) }) });
  }).then(() => ({ reqs, other }));
}
const statusOf = name => (name === CHEAT ? 'closed:fair_play_violations' : name === ABUSE ? 'closed:abuse' : 'basic');
const boot = async (page, url, hash = 'today', extra = '') => {
  await page.goto(`${url}/?dev&fp&fpgap=${GAP}${extra}#${hash}`);
  await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
  await sleep(500);
};
// sounds: every oscillator or buffer started is counted (the notice makes none); the app's own calls to fetch for a profile: when, and with which headers
const countSounds = ctx => ctx.addInitScript(() => {
  window.__snd = 0;
  for (const P of [window.OscillatorNode && OscillatorNode.prototype, window.AudioBufferSourceNode && AudioBufferSourceNode.prototype]) if (P) { const o = P.start; P.start = function (...a) { window.__snd++; return o.apply(this, a); }; }
  window.__fpCalls = []; const f0 = window.fetch;
  window.fetch = function (u, o) { if (String(u).includes('/pub/player/')) window.__fpCalls.push({ t: performance.now(), headers: o && o.headers ? JSON.stringify(o.headers) : '' }); return f0.apply(this, arguments); };
});
// the day group of the Games list that lists this game: its title's points and games, and whether the game's row has the badge
const dayOf = (page, rid) => page.evaluate(r => {
  const a = document.querySelector(`#glist a[href="#game-${r}"]`), card = a && a.closest('section.p5day'); // (the list's row, not the folded link in the closed-for-cheating notice)
  return { found: !!a, h2: card ? card.querySelector('h2').textContent : '', badge: !!(a && a.querySelector('.fpbadge')), badgeText: a && a.querySelector('.fpbadge') ? a.querySelector('.fpbadge').textContent : '', void: !!(a && a.querySelector('.p5res.void')) };
}, rid);

// the week's won, drawn and lost: on Profile (they were over the Games list); then back to the list
const weekWdl = async page => {
  await go(page, 'me', 900);
  const t = await page.evaluate(() => document.querySelector('#me-week .p5wdl')?.textContent || '');
  await go(page, 'games', 900);
  return t ? nums(t) : null;
};

export async function fairplay({ url, browser }) {
  const failures = [], rows = [], englishLeft = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const ign = [...opponentNames(), CHEAT, ABUSE, 'rival_', 'foe_'];
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    await nameSeeds(page);
    await countSounds(ctx);
    const errs = errors(page), sfx = (phone ? 'phone' : 'computer') + (lang === 'he' ? '-he' : ''), t0 = Date.now(), tag = s => `${name}: ${s}`, he = lang === 'he';
    const row = { variant: name };
    let open; const gate = { name: CHEAT, wait: new Promise(r => { open = r; }) };
    const api = await mockApi(page, { status: statusOf, gate });
    const scroll = async where => { if (phone) { const s = await noHorizontalScroll(page); check(s.ok, tag(`horizontal scroll at ${where}: ${s.scrollWidth}>${s.clientWidth}`)); } };
    const heCheck = async (where, root = 'body') => { if (he) for (const s of await visibleEnglish(page, ign, root)) englishLeft.push(`${name} ${where}: ${s}`); };
    try {
      await boot(page, url);
      const ids = await page.evaluate(([c, a]) => ({ c: __ct.S.byId[c] && __ct.S.byId[c].rid, a: __ct.S.byId[a] && __ct.S.byId[a].rid, score: __ct.S.cls[c] && __ct.S.cls[c].score, user: __ct.S.meta.ccUser || 'oryosef2030' }), [CHEAT_G.id, ABUSE_G.id]);
      check(ids.c && ids.a, tag('the two games are in his list: ' + JSON.stringify(ids)));
      /* before the closure is known: the game counts, no badge */
      check(await waitFor(page, () => window.__ct.fpState().running, 8000), tag('the status check starts by itself after the first screen'));
      const wdl0 = await weekWdl(page);
      const before = await dayOf(page, ids.c);
      check(before.found && !before.badge && !before.void, tag('before: the game is listed, no badge: ' + JSON.stringify(before)));
      const snd0 = await page.evaluate(() => window.__snd);
      /* Chess.com answers: closed for fair-play violations */
      open();
      check(await waitFor(page, r => !!document.querySelector(`#glist a[href="#game-${r}"] .fpbadge`), 15000, ids.c), tag('the Games list shows the badge by itself once the closure is known'));
      const after = await dayOf(page, ids.c);
      check(after.badge && after.void && (he ? /נחסם על רמאות/.test(after.badgeText) || after.badgeText === 'Opponent closed for cheating' : after.badgeText === 'Opponent closed for cheating'), tag('badge text and the struck result: ' + JSON.stringify(after)));
      const [p0, n0] = nums(before.h2).slice(-2), [p1, n1] = nums(after.h2).slice(-2);
      check(n1 === n0 - 1 && p1 === p0 - ids.score, tag(`the day's points leave the game out: "${before.h2}" -> "${after.h2}" (his score there ${ids.score})`));
      // the toast, once, on the page he is on; no sound
      check(await waitFor(page, () => !!document.querySelector('#fptoast'), 5000), tag('the toast appears'));
      const toast = await page.evaluate(() => document.querySelector('#fptoast')?.innerText || '');
      check(he ? /נחסם על רמאות/.test(toast) : /Your opponent in the game on \w{3} \d{1,2} was closed for cheating; that result no longer counts\./.test(toast), tag('toast text: ' + toast.replace(/\n/g, ' ')));
      await heCheck('the toast'); await scroll('the toast');
      await shot(page, `fairplay-toast-${sfx}`);
      check(await page.evaluate(() => window.__snd) === snd0, tag('no sound with the notice'));
      await page.click('#fptoast .fpx'); await sleep(300);
      check(!(await page.$('#fptoast')), tag('the toast closes'));
      const wdl1 = await weekWdl(page);
      if (wdl0 && wdl1 && Date.now() - CHEAT_G.end * 1000 < 6.5 * 86400000) { // (the last 7 days hold the game while the seed is that new)
        const a = wdl1, b = wdl0, k = ids.score === 1 ? 0 : ids.score === 0 ? 2 : 1;
        check(a[k] === b[k] - 1 && a.reduce((x, y) => x + y, 0) === b.reduce((x, y) => x + y, 0) - 1, tag(`the last 7 days leave it out: ${b.join(' ')} -> ${a.join(' ')}`));
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await heCheck('Games with the badge'); await scroll('Games with the badge');
      await shot(page, `fairplay-list-${sfx}`);
      const seen = await page.evaluate(c => (__ct.S.meta.fpSeen || {})[c], CHEAT_G.id);
      check(!!seen, tag('the game is marked as told'));
      for (const h of ['games', 'me', 'today']) await go(page, h, 700);
      await page.evaluate(() => window.__ct.fpNotice());
      check(await page.evaluate(() => window.__ct.fpToasts) === 1 && !(await page.$('#fptoast')), tag('the toast came once: ' + await page.evaluate(() => window.__ct.fpToasts)));
      /* the review still opens, with the badge; his mistakes stay */
      await go(page, `game-${ids.c}`, 600);
      check(await waitFor(page, () => !!document.querySelector('#kr-start .fpbadge'), 20000), tag('the start of the review opens, with the badge'));
      await go(page, `game-${ids.c}-full`, 600);
      check(await waitFor(page, () => !!document.querySelector('#rv-summary'), 20000), tag('the review opens'));
      const rv = await page.evaluate(() => ({ badge: document.querySelector('#rv-fp .fpbadge')?.innerText || '', note: document.querySelector('#rv-fp small')?.innerText || '', keys: document.querySelectorAll('#rv-key .item').length, graph: !!document.querySelector('#rv-graph svg, #rv-graph *') }));
      check(rv.badge && (he || rv.badge === 'Opponent closed for cheating') && rv.note && rv.graph, tag('the review header has the badge and the note: ' + JSON.stringify(rv)));
      await heCheck('the review'); await scroll('the review');
      await shot(page, `fairplay-review-${sfx}`);
      await page.click('#rv-start'); await sleep(1200);
      check(await page.evaluate(() => !!document.querySelector('#rv-panel .fpbadge') && !!document.querySelector('#b')), tag('step by step: the board and the badge'));
      const kept = await page.evaluate(c => ({ inList: !!__ct.S.byId[c], moments: (__ct.S.cls[c].events || []).length, left: __ct.fpState().void.includes(c) }), CHEAT_G.id);
      check(kept.inList && kept.left && kept.moments === (CHEAT_G.cls.events || []).length, tag('the game stays in his games with its key moments, its result left out: ' + JSON.stringify(kept)));
      // a game against an account closed for another reason: a neutral note, its result counts
      await go(page, 'games', 600); await go(page, `game-${ids.a}-full`, 600);
      check(await waitFor(page, () => !!document.querySelector('#rv-summary'), 20000), tag('the abuse game opens'));
      const ab = await page.evaluate(a => ({ note: document.querySelector('#rv-fp.note')?.innerText || '', badge: !!document.querySelector('#rv-fp .fpbadge'), counted: !__ct.fpState().void.includes(a) }), ABUSE_G.id);
      check(ab.note && !ab.badge && ab.counted && (he || ab.note === "Opponent's account closed"), tag('another closure: a neutral note only, still counted: ' + JSON.stringify(ab)));
      await heCheck('the abuse review');
      /* Settings: count those games again, then not */
      await go(page, 'settings-games', 900);
      const sw = await page.evaluate(() => ({ on: document.querySelector('#fpcount')?.getAttribute('aria-checked'), text: document.querySelector('#fpcount')?.innerText || '' }));
      check(sw.on === 'false' && (he || /Count games against closed cheaters/.test(sw.text)), tag('the switch is there, off: ' + JSON.stringify(sw)));
      await heCheck('Settings', '#fpcount'); await scroll('Settings'); // (the switch: the rest of Settings is the smoke test's)
      await page.click('#fpcount'); await sleep(300);
      await go(page, 'games', 900);
      const counted = await dayOf(page, ids.c);
      check(counted.h2 === before.h2 && counted.badge && !counted.void, tag(`switched on: the game counts again (badge kept): "${counted.h2}" vs "${before.h2}"`));
      await go(page, 'games', 900);
      check(!(await page.$('.fpline')) && !(await page.$('#fprow')), tag('switched on: no row on Games'));
      await go(page, 'settings-games', 900); await page.click('#fpcount'); await sleep(300);
      await go(page, 'games', 900);
      check((await dayOf(page, ids.c)).h2 === after.h2, tag('switched off again: left out again'));
      /* the requests: his opponents' profiles only, one at a time with the gap, the browser's own User-Agent */
      const ua = await page.evaluate(() => navigator.userAgent);
      const calls = await page.evaluate(() => window.__fpCalls), rq = api.reqs, gaps = calls.slice(1, 12).map((r, i) => Math.round(r.t - calls[i].t));
      check(rq.length >= 4 && rq.some(r => r.name === CHEAT) && rq.some(r => r.name === ABUSE), tag(`asked his opponents (${rq.length}): ` + rq.slice(0, 5).map(r => r.name).join(',')));
      check(!api.other.length, tag('nothing else of Chess.com was asked: ' + api.other.slice(0, 3).join(' ')));
      check(gaps.length >= 3 && Math.min(...gaps) >= GAP - 2, tag(`one request at a time, at least ${GAP} ms apart: ${gaps.join(',')}`));
      check(new Set(rq.map(r => r.name)).size === rq.length, tag('no account asked twice in a pass'));
      check(rq.every(r => r.ua === ua && !/chess-trainer/.test(r.ua)), tag('the browser sends its own User-Agent, nothing made up: ' + (rq[0] && rq[0].ua)));
      check(calls.length >= rq.length && calls.every(c => !c.headers), tag('the app sets no header of its own on these requests: ' + [...new Set(calls.map(c => c.headers))].join(' ')));
      /* Games: ONE compact row (not a card per opponent), above the fold */
      if (phone) await page.setViewportSize({ width: 412, height: 915 });
      await go(page, 'games', 1500);
      const rowOf = () => page.evaluate(() => { const r = document.querySelector('#fprow'), d = document.querySelector('#fpdet');
        const rr = r && r.getBoundingClientRect();
        return { rows: document.querySelectorAll('#fprow').length, old: document.querySelectorAll('.fpline').length, text: r ? r.innerText.trim() : '', h: rr ? Math.round(rr.height) : 0, top: rr ? Math.round(rr.top) : -1, vh: innerHeight,
          open: !!d && !d.hidden, det: d && !d.hidden ? d.innerText : '', links: d ? [...d.querySelectorAll('a')].map(a => a.getAttribute('href')) : [], voidRes: d ? d.querySelectorAll('.res.void').length : 0, big: !!document.querySelector('.fplist') }; });
      const r1 = await rowOf();
      check(r1.rows === 1 && !r1.old && !r1.big && (he ? /נחסם על רמאות/.test(r1.text) : /^⚑\s*Opponent closed for cheating on \w{3} \d{1,2}$/.test(r1.text.replace(/\s+/g, ' ').replace(/×$/, '').trim())), tag('Games has one grouped row naming the date (one opponent): ' + JSON.stringify(r1.text)));
      check(r1.h > 0 && r1.h <= 48, tag('the row is about one line tall: ' + r1.h + ' px'));
      check(r1.top >= 0 && r1.top < r1.vh * 0.6, tag(`the row is inside the first screen: top ${r1.top} of ${r1.vh} px`));
      check(!r1.open, tag('the details start closed'));
      await heCheck('Games'); await scroll('Games');
      await shot(page, `fp-today-${name}`);
      await page.click('#fpopen'); await sleep(250);
      const r2 = await rowOf();
      check(r2.open && r2.links.includes(`#game-${ids.c}`) && r2.voidRes === 1 && (he || /no longer count/.test(r2.det)), tag('a tap on the row opens the details (the game, its result left out): ' + JSON.stringify({ links: r2.links, v: r2.voidRes })));
      await heCheck('the row details'); await scroll('the row details');
      await shot(page, `fp-today-open-${name}`);
      await page.click('#fpopen'); await sleep(200);
      check(!(await rowOf()).open, tag('a second tap closes the details'));
      /* a second opponent closed: the row counts both (with the right plural) */
      const other = SEED.find(g => low(g.opp) !== CHEAT && low(g.opp) !== ABUSE && g.end < Date.now() / 1000);
      await page.evaluate(o => { __ct.S.meta.fp[o] = { s: 'closed:fair_play_violations', t: Date.now() }; __ct.routeIdle(); }, low(other.opp));
      await sleep(900);
      const r3 = await rowOf();
      check(r3.rows === 1 && (he ? /^\D*2\D*נחסמו על רמאות/.test(r3.text.replace(/\s+/g, ' ')) : /2 opponents were closed for cheating/.test(r3.text)), tag('two opponents: one row, the count 2: ' + JSON.stringify(r3.text)));
      await shot(page, `fp-today-two-${name}`);
      /* dismissed with the x: gone, kept in the profile, still gone after a reload; a new closure brings it back */
      await page.click('#fpdis'); await sleep(500);
      check((await rowOf()).rows === 0, tag('x hides the row'));
      const keep = await page.evaluate(() => ({ fp: __ct.S.meta.fp, seen: __ct.S.meta.fpSeen, row: __ct.S.meta.fpRow }));
      check(Object.values(keep.row || {}).filter(v => v === 'x').length >= 2, tag('the dismissal is kept per profile in S.meta: ' + JSON.stringify(keep.row)));
      await boot(page, url, 'games');
      await page.evaluate(k => { __ct.S.meta.fp = k.fp; __ct.S.meta.fpSeen = k.seen; __ct.S.meta.fpRow = k.row; __ct.routeIdle(); }, keep);
      await sleep(900);
      check((await rowOf()).rows === 0, tag('after a reload the row stays hidden'));
      const third = SEED.find(g => ![CHEAT, ABUSE, low(other.opp)].includes(low(g.opp)) && g.end < Date.now() / 1000);
      await page.evaluate(o => { __ct.S.meta.fp[o] = { s: 'closed:fair_play_violations', t: Date.now() }; __ct.routeIdle(); }, low(third.opp));
      await sleep(900);
      const r4 = await rowOf();
      check(r4.rows === 1 && (he ? /נחסם על רמאות/.test(r4.text) : /^⚑\s*Opponent closed for cheating on/.test(r4.text.replace(/\s+/g, ' '))), tag('a new closure brings the row back, for the new one only: ' + JSON.stringify(r4.text)));
      /* seen on two days: it stays away on the third */
      await page.evaluate(() => { const r = __ct.S.meta.fpRow; for (const k of Object.keys(r)) if (Array.isArray(r[k])) r[k] = ['2000-01-01', '2000-01-02']; __ct.routeIdle(); });
      await sleep(700);
      check((await rowOf()).rows === 0, tag('shown on two days: it stays away after them'));
      if (phone) await page.setViewportSize({ width: 390, height: 844 });
      check(errs.list.length === 0, tag('console errors: ' + [...new Set(errs.list)].slice(0, 4).join(' | ')));
      row.asked = rq.length; row.seconds = Math.round((Date.now() - t0) / 1000);
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 3).join(' / '))); try { await shot(page, `fairplay-crash-${name}`); } catch (e2) { /* none */ } }
    await close();
    rows.push(row);
  }

  /* offline: fails silently, then goes on (computer, English) */
  if (!process.env.CT_ONLY || process.env.CT_ONLY.split(',').includes('offline')) {
    const { page, close } = await launch({ phone: false, lang: 'en', baseURL: url, browser });
    await nameSeeds(page);
    const errs = errors(page), t0 = Date.now(); let off = true;
    const api = await mockApi(page, { status: statusOf, offline: () => off });
    try {
      await boot(page, url);
      check(await waitFor(page, () => window.__ct.fpState().stopped === 'offline' && !window.__ct.fpState().running, 15000), 'offline: the pass stops');
      const st = await page.evaluate(() => ({ ...window.__ct.fpState(), cached: Object.keys(window.__ct.S.meta.fp || {}).length, errbar: !!document.querySelector('#errbar'), toast: !!document.querySelector('#fptoast') }));
      check(api.reqs.length === 1 && st.asked === 0 && st.cached === 0 && !st.errbar && !st.toast, 'offline: one request, no answer kept, nothing shown: ' + JSON.stringify({ ...st, requests: api.reqs.length }));
      await go(page, 'games', 800);
      check(await page.evaluate(() => !document.querySelector('.fpbadge')), 'offline: no badge');
      const appErr = errs.list.filter(s => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::/i.test(s));
      check(appErr.length === 0, 'offline: no error of the app: ' + appErr.slice(0, 3).join(' | '));
      off = false; await page.evaluate(() => window.__ct.fpKick());
      check(await waitFor(page, c => !!(window.__ct.S.meta.fp || {})[c], 20000, CHEAT), 'back online: the pass goes on and finds the closure');
      check(await waitFor(page, () => !!document.querySelector('.fpbadge'), 10000), 'back online: the badge');
      rows.push({ variant: 'offline', asked: api.reqs.length, seconds: Math.round((Date.now() - t0) / 1000) });
    } catch (e) { failures.push('offline: crashed: ' + e.message.split('\n')[0]); }
    await close();
  }

  /* refused (429, then a 503): the pass waits, longer each time, and goes on by itself in the same session (computer, English) */
  if (!process.env.CT_ONLY || process.env.CT_ONLY.split(',').includes('busy')) {
    const { page, close } = await launch({ phone: false, lang: 'en', baseURL: url, browser });
    await nameSeeds(page);
    const errs = errors(page), t0 = Date.now(), BACK = 400; let left = [429, 503];
    const api = await mockApi(page, { status: statusOf, busy: () => left.shift() || 0 });
    try {
      await boot(page, url, 'today', `&fpbackoff=${BACK}`);
      check(await waitFor(page, c => !!(window.__ct.S.meta.fp || {})[c], 25000, CHEAT), 'busy: after two refusals the pass goes on by itself and finds the closure');
      const t = api.reqs.map(r => r.t), w1 = t[1] - t[0], w2 = t[2] - t[1];
      check(api.reqs[0].name === api.reqs[1].name && api.reqs[1].name === api.reqs[2].name && w1 >= BACK - 50 && w2 >= 2 * BACK - 50, `busy: the same account asked again after ${w1} ms, then ${w2} ms (backing off from ${BACK})`);
      check(await waitFor(page, () => !!document.querySelector('#fptoast'), 8000), 'busy: the notice once it is found');
      const appErr = errs.list.filter(s => !/Failed to load resource|status of (429|503)/i.test(s));
      check(appErr.length === 0, 'busy: no error of the app: ' + appErr.slice(0, 3).join(' | '));
      rows.push({ variant: 'busy', asked: api.reqs.length, seconds: Math.round((Date.now() - t0) / 1000) });
    } catch (e) { failures.push('busy: crashed: ' + e.message.split('\n')[0]); }
    await close();
  }

  /* The second profile: its own opponents, its own cache (computer, English) */
  if (!process.env.CT_ONLY || process.env.CT_ONLY.split(',').includes('bini')) {
    const orOpp = new Set(SEED.map(g => low(g.opp))), mine = BINI.filter(g => !orOpp.has(low(g.opp))).slice(0, 3);
    const now = Math.round(Date.now() / 1000), games = mine.map((g, i) => ({ ...g, end: now - 3600 * (i + 1) })); // his newest games, ahead of every seed game
    const BCHEAT = low(games[0].opp);
    const file = join(mkdtempSync(join(tmpdir(), 'ct-fp-')), 'bini.json');
    writeFileSync(file, JSON.stringify({ exported: Date.now(), meta: { ccUser: 'bi-p' }, reviews: {}, deck: {}, games }));
    const { page, close } = await launch({ phone: false, lang: 'en', baseURL: url, browser });
    await nameSeeds(page);
    const errs = errors(page), t0 = Date.now();
    const api = await mockApi(page, { status: n => (n === BCHEAT ? 'closed:fair_play_violations' : 'basic') });
    try {
      await boot(page, url);
      await loadBackup(page, file);
      check(await page.evaluate(() => window.__ct.S.meta.ccUser) === 'bi-p', "bini: his profile is open");
      check(await waitFor(page, c => !!(window.__ct.S.meta.fp || {})[c], 20000, BCHEAT), "bini: his opponent's status is asked and kept in his profile");
      const st = await page.evaluate(n => ({ cache: Object.keys(window.__ct.S.meta.fp || {}), void: window.__ct.fpState().void }), BCHEAT);
      check(st.void.includes(games[0].id), 'bini: his game against the closed account is left out: ' + JSON.stringify(st.void));
      check(await waitFor(page, ns => ns.every(n => !!(window.__ct.S.meta.fp || {})[n]), 20000, games.map(g => low(g.opp))), 'bini: each of his opponents was asked: ' + Object.keys(await page.evaluate(() => window.__ct.S.meta.fp || {})).slice(0, 5).join(','));
      const first = api.reqs.findIndex(r => r.name === BCHEAT);
      check(first >= 0 && api.reqs.slice(first, first + 3).map(r => r.name).join() === games.map(g => low(g.opp)).join(), 'bini: his newest opponents first: ' + api.reqs.slice(first, first + 3).map(r => r.name).join(','));
      await go(page, 'games', 1000);
      const rid = await page.evaluate(id => window.__ct.S.byId[id].rid, games[0].id);
      check(await page.evaluate(r => !!document.querySelector(`a[href="#game-${r}"] .fpbadge`), rid), 'bini: the badge on his game');
      check(errs.list.length === 0, 'bini: console errors: ' + errs.list.slice(0, 3).join(' | '));
      rows.push({ variant: 'bini', asked: api.reqs.length, seconds: Math.round((Date.now() - t0) / 1000) });
    } catch (e) { failures.push('bini: crashed: ' + e.message.split('\n')[0]); }
    await close();
  }

  const uniq = [...new Set(englishLeft)];
  check(uniq.length === 0, `English left in Hebrew (${uniq.length}): ` + uniq.slice(0, 12).join(' || '));
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('fairplay: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await fairplay({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
