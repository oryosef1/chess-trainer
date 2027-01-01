// Games from Lichess (docs/specs/2026-12-19-new-users.md D2, lane A2; js/sites.js). lichess.org is mocked by request interception with the
// recorded fixture (tests/fixtures/lichess-penguingim1.ndjson: the mock honours since, max, sort and perfType, and moves the games' times to
// the last hours). Phone and computer, English and Hebrew: Settings sets the profile to Lichess (the name is checked with Lichess first), the
// first sync asks for the last 90 days with every flag and no User-Agent of its own, the games are analysed with Lichess's evaluations as a
// seed (the one where Lichess saw his big mistake first; every position Lichess flagged is deep-checked), they appear on Games, a review opens
// with its labels and "Open on Lichess", Fix my mistakes (a drill from his game) takes a move and answers; the next sync asks with `since`, gets
// a 429 first, waits (?li429, shortened) and asks once more; Import then finds nothing new. No console errors.
// The engine's budgets are the smallest (a measured speed of 1000 nodes a second is seeded): the checks are about the import, not the depth.
// Shots: lichess-settings, lichess-import, lichess-review, lichess-fix (-phone / -computer, -he).
//   node e2e/lichess.mjs        (CT_ONLY=phone-en,computer-he picks variants)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { launch, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';
import * as LI from '../js/sites.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const mv = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
const BRAND = /^(?:\.\s*)?(?:Chess\.com|Lichess|Chess trainer)(?::.*)?$/; // brand names stay as they are (e2e/layout.mjs)

const FIX = readFileSync(new URL('../tests/fixtures/lichess-penguingim1.ndjson', import.meta.url), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const USER = 'penguingim1', A = 'CDCLO226', B = '06WbJUff', C = 'yuJ1kglX'; // A: his loss where Lichess saw a blunder; B: another loss; C: the next sync's game
// the account's games, moved to the last hours (a game keeps its length): A and B now, C once the first sync is done
function recent(id, agoMin) { const j = FIX.find(x => x.id === id), d = Date.now() - agoMin * 60000 - j.createdAt; return { ...j, createdAt: j.createdAt + d, lastMoveAt: j.lastMoveAt + d }; }

export async function lichess({ url, browser }) {
  const failures = [], rows = [], englishLeft = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const ign = [...opponentNames(), USER, ...FIX.flatMap(j => [j.players.white, j.players.black]).map(p => String(p.user && p.user.name || '').toLowerCase()).filter(Boolean)];
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`, en = lang === 'en';
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    await ctx.addInitScript(() => { try { for (const k of ['lite', 'full']) localStorage.setItem('enps2:' + k, '1000'); } catch (e) { /* none */ } });
    const errs = errors(page), sfx = (phone ? 'phone' : 'computer') + (en ? '' : '-he'), t0 = Date.now(), tag = s => `${name}: ${s}`;
    const row = { variant: name };
    // the sites, mocked: Chess.com answers an empty month; Lichess's export honours its parameters; the tablebase knows nothing
    const games = [recent(B, 180), recent(A, 120)], asked = [], users = [];
    let ccHits = 0, fail429 = 0;
    await page.route('https://api.chess.com/**', r => { ccHits++; r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }); });
    await page.route('https://tablebase.lichess.ovh/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
    await page.route('https://lichess.org/api/user/**', r => { users.push(r.request().url()); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ id: USER, username: USER, perfs: { blitz: { rating: 2725, games: 9000 } } }) }); });
    await page.route('https://lichess.org/api/games/user/**', r => {
      const u = new URL(r.request().url()), q = Object.fromEntries(u.searchParams), h = r.request().headers();
      asked.push({ url: u.href, q, accept: h.accept || '', ua: h['user-agent'] || '', at: Date.now() });
      if (fail429 > 0) { fail429--; return r.fulfill({ status: 429, headers: { 'access-control-allow-origin': '*' }, body: '' }); }
      const perfs = (q.perfType || '').split(',');
      let gs = games.filter(j => j.createdAt >= +(q.since || 0) && perfs.includes(j.speed)).sort((a, b) => (q.sort === 'dateAsc' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt)).slice(0, +q.max || 100);
      r.fulfill({ status: 200, contentType: 'application/x-ndjson', headers: { 'access-control-allow-origin': '*' }, body: gs.map(j => JSON.stringify(j)).join('\n') + (gs.length ? '\n' : '') });
    });
    const scroll = async where => { if (phone) { const s = await noHorizontalScroll(page); check(s.ok, tag(`horizontal scroll at ${where}: ${s.scrollWidth}>${s.clientWidth}`)); } };
    const he = async where => { if (!en) for (const s of await visibleEnglish(page, ign)) if (!BRAND.test(s)) englishLeft.push(`${name} ${where}: ${s}`); };
    try {
      await page.goto(`${url}/?dev&sync&li429=1500#settings-games`);
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      await waitFor(page, () => !window.__ct.S.sync.fetching, 20000); await sleep(800);

      /* Settings: rapid and blitz, then Lichess and his name */
      await page.click('[data-gm="blitz"]');
      await page.click('[data-src="lichess"]');
      const shown = await page.evaluate(() => ({ li: !document.querySelector('.srcname[data-site="lichess"]').hidden, main: !document.querySelector('#mainrow').hidden }));
      check(shown.li && !shown.main, tag('Lichess picked: its username field shows (the Chess.com one has its own card), no main site to pick: ' + JSON.stringify(shown)));
      await page.fill('#liname', 'nobody here'); await page.click('#srcsave'); await sleep(300);
      check(/bad/.test(await page.evaluate(() => document.querySelector('#srcmsg').className)) && users.length === 0, tag('a name that cannot be a Lichess name is refused without asking Lichess'));
      const cc0 = ccHits;
      await page.fill('#liname', 'PenguinGim1'); await page.click('#srcsave');
      check(await waitFor(page, () => !!document.querySelector('#isyes'), 10000), tag('"Is this you?" comes before the name is saved'));
      await he('Is this you?'); await page.click('#isyes');
      check(await waitFor(page, () => /ok/.test(document.querySelector('#srcmsg')?.className || ''), 10000), tag('the source is saved'));
      check(users.length === 1 && /\/api\/user\/penguingim1$/.test(users[0]), tag('the new name was checked with Lichess first: ' + users.join(' ')));
      const meta = await page.evaluate(() => { const m = window.__ct.S.meta; return { source: m.source, liUser: m.liUser, games: m.games }; });
      check(meta.source === 'lichess' && meta.liUser === 'penguingim1' && meta.games === 'blitz', tag('S.meta keeps the source, the name (lower case) and the speeds: ' + JSON.stringify(meta)));
      await he('Settings'); await scroll('Settings');
      await page.evaluate(() => document.querySelector('#gamescard')?.scrollIntoView({ block: 'start' })); await shot(page, `lichess-settings-${sfx}`);

      /* the first sync: the last 90 days, every flag, the browser's own User-Agent; the Lichess-flagged game first */
      const firstCur = await waitFor(page, () => !!window.__ct.S.sync.cur, 30000) && await page.evaluate(() => window.__ct.S.sync.cur.id);
      const r1 = asked.find(x => x.q.pgnInJson);
      check(!!r1, tag('Lichess was asked for his games'));
      if (r1) {
        const age = Date.now() - +r1.q.since;
        check(r1.q.max === '100' && r1.q.sort === 'dateDesc' && Math.abs(age - 90 * 86400000) < 600000 && r1.q.perfType === 'blitz,rapid,classical'
          && ['pgnInJson', 'clocks', 'evals', 'accuracy', 'opening'].every(k => r1.q[k] === 'true'), tag('the first import: 90 days, 100 games, newest first, every flag: ' + JSON.stringify(r1.q)));
        check(r1.accept === 'application/x-ndjson' && !/chess-trainer/i.test(r1.ua), tag(`as NDJSON, with the browser's own User-Agent: ${r1.accept} | ${r1.ua.slice(0, 40)}`));
      }
      check(ccHits === cc0, tag(`Chess.com is not asked for a Lichess profile (${ccHits - cc0} requests)`));
      check(firstCur === 'li-' + A, tag(`the game where Lichess saw his big mistake is analysed first: ${firstCur}`));
      const pend = await page.evaluate(id => { const d = window.__ct.peekSaved('games', id); return d && { pending: d.pending, lev: Array.isArray(d.lev) && d.lev.length, plies: d.san.length, site: d.site }; }, 'li-' + A);
      check(pend && pend.pending && pend.lev === pend.plies + 1 && pend.site === 'lichess', tag("the waiting game is saved with Lichess's evaluations as its first look: " + JSON.stringify(pend)));
      // the Import screen while it works
      await go(page, 'import', 1200);
      const ih = await page.evaluate(() => document.querySelector('main h2')?.textContent || '');
      check(en ? ih === 'New games from Lichess' : ih === 'משחקים חדשים מ־Lichess', tag('Import names Lichess: ' + ih));
      check(await page.evaluate(() => !!document.querySelector('#lifile') && /lichess\.org\/api\/games\/user\/penguingim1\?/.test(document.querySelector('#lifile').href)), tag('Import offers his Lichess games as a file'));
      await he('Import'); await scroll('Import'); await shot(page, `lichess-import-${sfx}`);

      /* the games join the list, analysed, labelled; Lichess's flags were deep-checked; its evaluations are gone */
      check(await waitFor(page, ids => ids.every(id => window.__ct.S.byId[id]), 360000, ['li-' + A, 'li-' + B]), tag('both games are analysed and in the list: ' + JSON.stringify(await page.evaluate(() => ({ q: window.__ct.S.queue.map(g => g.id + ':' + g.ev.length), cur: window.__ct.S.sync.cur && window.__ct.S.sync.cur.id, err: window.__ct.S.sync.err })))));
      const flagged = (() => { const g = LI.gameOf(FIX.find(j => j.id === A), USER, 'blitz'); return LI.levPlies({ ...g, ev: g.san.concat('').map(() => ({ b: null, l: [{ t: 'c', v: 0, pv: [] }] })) }); })();
      const got = await page.evaluate(([id, flagged]) => {
        const S = window.__ct.S, g = S.byId[id], sv = window.__ct.peekSaved('games', id);
        return { site: g.site, ev: g.ev.length, plies: g.san.length, lev: 'lev' in g, savedLev: !!(sv && sv.lev), pending: !!(sv && sv.pending), labelled: !!S.labels[id] && !S.labels[id].lazy, opp: g.opp, term: g.term, opening: g.opening,
          deep: flagged.filter(p => !(g.ev[p] && g.ev[p].d) && g.ev[p] !== null), clk: g.clk.length, url: g.url, result: g.result };
      }, ['li-' + A, flagged]);
      check(got.site === 'lichess' && got.ev === got.plies + 1 && got.labelled && !got.pending && got.clk === got.plies && got.url === 'https://lichess.org/' + A && got.result === 'loss' && /won by resignation/.test(got.term) && /Italian Game/.test(got.opening || ''),
        tag('the game is whole: site, analysis, labels, clocks, URL, result, how it ended, opening: ' + JSON.stringify(got)));
      check(!got.lev && !got.savedLev, tag("Lichess's evaluations are replaced by the app's own analysis (gone from the game and its saved copy)"));
      check(flagged.length > 0 && got.deep.length === 0, tag(`every position Lichess flagged (${flagged.join(',')}) was deep-checked; not: ${got.deep.join(',')}`));
      // they flow through the skills (the facts of each game, made by the worker and stored with it) and the one truth (js/stats.js) as Chess.com's do;
      // the rating numbers read Lichess's games only (the newest rated games are Lichess's, the seed's are Chess.com's)
      check(await waitFor(page, ids => ids.every(id => window.__ct.skillFacts()[id] && (window.__ct.peekSaved('games', id) || {}).skf), 60000, ['li-' + A, 'li-' + B]), tag('the skill facts of both games are made and stored with them'));
      const st = await page.evaluate(ids => {
        const { S, SX } = window.__ct, snap = window.__ct.snapshot(), sk = SX.skillsNow(window.__ct.saveOf()), lic = S.games.filter(g => g.site === 'lichess' && g.myElo);
        return { skillGames: ids.every(id => SX.SK.skillGame(S.byId[id])), skillTotal: sk.total, skillRead: sk.read, skillRating: sk.rating, weekN: snap.week.n, weekLosses: snap.week.losses, recentNow: snap.recent.now,
          recentN: snap.recent.elo.length, lichessN: lic.length, newest: lic.sort((a, b) => b.end - a.end)[0].myElo, inWeek: ids.every(id => S.games.some(g => g.id === id && Date.now() - g.end * 1000 < 7 * 86400000)) };
      }, ['li-' + A, 'li-' + B]);
      check(st.skillGames && st.skillRead >= 2 && st.skillRating === st.newest, tag('the skills read the Lichess games, and the skill rating is his Lichess one: ' + JSON.stringify(st)));
      check(st.inWeek && st.weekN >= 2 && st.weekLosses >= 2 && st.recentNow === st.newest && st.recentN === st.lichessN, tag("This week counts them; the rating line is Lichess's alone: " + JSON.stringify(st)));
      await go(page, 'games', 1200);
      check(await page.evaluate(ids => ids.every(r => !!document.querySelector(`a[href="#game-${r}"]`)), ['li' + A, 'li' + B]), tag('the Games list has both Lichess games'));
      await he('Games'); await scroll('Games');

      /* the review: labels, the opening, "Open on Lichess" */
      const rid = 'li' + A;
      await go(page, 'game-' + rid + '-full', 2500);
      check(!!(await page.$('#rv-summary')), tag('the review opens'));
      const rv = await page.evaluate(id => {
        const S = window.__ct.S, lab = S.labels[id] || {};
        return { acc: [...document.querySelectorAll('#rv-summary .rvacc b')].map(b => b.textContent), rows: document.querySelectorAll('#rv-table tbody tr').length, keys: document.querySelectorAll('#rv-key [data-p]').length,
          link: document.querySelector('.rvopen a')?.textContent || '', href: document.querySelector('.rvopen a')?.href || '', open: document.querySelector('.rvopen span')?.textContent || '', bad: (lab.mistake || 0) + (lab.blunder || 0) + (lab.miss || 0) + (lab.inaccuracy || 0) };
      }, 'li-' + A);
      check(rv.acc.length === 2 && rv.acc.every(a => /^\d+\.\d$/.test(a)) && rv.rows === 10 && rv.keys >= 1 && rv.bad >= 1, tag('the review has accuracy for both sides, the label table, key moments and his mistakes: ' + JSON.stringify(rv)));
      check((en ? rv.link === 'Open on Lichess' : rv.link === 'פתח ב־Lichess') && rv.href === 'https://lichess.org/' + A && /Italian Game/.test(rv.open), tag('the review opens the game on Lichess and names its opening: ' + JSON.stringify(rv)));
      await he('the review'); await scroll('the review'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `lichess-review-${sfx}`);

      /* a drill from his game: Fix my mistakes (his own move again: not accepted, the engine's move named and drawn) */
      const fx = await page.evaluate(async id => { const { S, bookNow, loadOpenings } = window.__ct, R = await import('./js/review.js'), C = await import('./js/core.js'); await loadOpenings(); const g = S.byId[id], L = R.labelGame(g, { book: bookNow() }); const f = R.fixMoments(g, L).map(e => e.ply); return { plies: f, uci: f.map(p => g.uci[p]), fens: f.map(p => C.fensOf(g)[p]) }; }, 'li-' + A);
      check(fx.plies.length >= 1 && !!(await page.$('.actions #rv-fix:not(.alt)')), tag('a lost game with a mistake to fix: Fix my mistakes is there: ' + JSON.stringify(fx.plies)));
      if (fx.plies.length && await page.$('#rv-fix')) {
        await page.click('#rv-fix');
        await waitFor(page, () => window.__tb && window.__tb.inputOn && document.querySelector('#rv-coach .rvfixk'), 15000);
        const fa = await page.evaluate(() => ({ input: window.__tb.inputOn, fen: window.__tb.fen() }));
        check(fa.input && fa.fen === fx.fens[0], tag('the drill shows the position before his mistake and takes a move: ' + JSON.stringify(fa)));
        await mv(page, fx.uci[0].slice(0, 2), fx.uci[0].slice(2, 4));
        await waitFor(page, () => document.querySelector('#rv-coach .msg'), 90000); await sleep(700);
        const fw = await page.evaluate(() => ({ msg: document.querySelector('#rv-coach .msg')?.className || '', good: document.querySelectorAll('#b g.arrow.ar-good').length, coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ') || '' }));
        check(/bad/.test(fw.msg) && fw.good === 1 && (en ? /Not this one\. Best was \S+\./.test(fw.coach) : /[֐-׿]/.test(fw.coach)), tag('his own move again: not this one, and the better move is named and drawn: ' + JSON.stringify(fw).slice(0, 200)));
        await he('Fix my mistakes'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `lichess-fix-${sfx}`);
      }

      /* the next sync: since the newest game's creation, oldest first, 30; a 429 first: Today says Lichess asked us to slow down, the wait
         (shortened to 1.5 s), one more ask */
      await go(page, 'today', 1500);
      games.push(recent(C, 20)); fail429 = 1;
      const n0 = asked.length, created = Math.max(...games.filter(j => j.id !== C).map(j => j.createdAt));
      await page.evaluate(() => { window.__fn = window.__ct.fetchNew({ force: true }).then(n => n, e => 'ERR ' + e.message); });
      check(await waitFor(page, () => !!document.querySelector('#syncslot #liwait'), 1400), tag('while Lichess makes us wait, Today says so'));
      const wt = await page.evaluate(() => document.querySelector('#syncslot #liwait')?.innerText || '');
      check(en ? wt === 'Lichess asked us to slow down; continuing in 1 minute' : /Lichess ביקש מאיתנו להאט/.test(wt), tag('the wait says: ' + wt));
      await he('Today, while Lichess makes us wait'); await shot(page, `lichess-wait-${sfx}`);
      const ret = await page.evaluate(() => window.__fn);
      const two = asked.slice(n0);
      check(ret === 1, tag('the next sync brings the one new game: ' + ret));
      check(two.length === 2 && two[1].at - two[0].at >= 1400, tag(`a 429, a wait, one more ask: ${two.length} requests, ${two.length > 1 ? two[1].at - two[0].at : '-'} ms apart`));
      check(await waitFor(page, () => !document.querySelector('#syncslot #liwait'), 5000), tag('the wait notice goes when it is over'));
      const q2 = (two[1] || two[0] || {}).q || {};
      check(+q2.since === created + 1, tag(`asked since the newest game's creation + 1 ms: ${q2.since} (created ${created})`));
      check(q2.sort === 'dateAsc' && q2.max === '30', tag('oldest first, 30 at most: ' + JSON.stringify(q2)));
      check(await page.evaluate(id => !!(window.__ct.S.byId[id] || window.__ct.S.queue.some(g => g.id === id)), 'li-' + C), tag('the new game is queued'));
      check(await page.evaluate(c => { const k = window.__ct.S.meta.liCur; return !!k && k.u === 'penguingim1' && k.t > c; }, created), tag('the kept cursor moved past the new game'));
      // Import: nothing new now
      await go(page, 'import', 1200);
      await page.click('#fetchcc'); await waitFor(page, () => !!document.querySelector('#linone, #lierr, #prog .msg.ok'), 15000);
      const imp = await page.evaluate(() => document.querySelector('#prog')?.innerText || '');
      check(en ? /No new games on Lichess\./.test(imp) : /אין משחקים חדשים ב־Lichess/.test(imp), tag('Import finds nothing new on Lichess: ' + imp.slice(0, 100)));
      await he('Import, nothing new');

      /* both sites: each its own rating series; the main site (by default the one with more rated games in 90 days: here the seed's Chess.com) feeds
         Me's numbers, the other one's rating is a small figure beside them; picking Lichess as main switches them */
      const exp = await page.evaluate(() => { const S = window.__ct.S, nw = site => S.games.filter(g => (g.site === 'lichess') === (site === 'lichess') && g.myElo).sort((a, b) => b.end - a.end)[0]?.myElo; return { cc: nw('chesscom'), li: nw('lichess') }; });
      await go(page, 'settings-games', 1200);
      await page.click('[data-src="both"]');
      check(await page.evaluate(() => !document.querySelector('#mainrow').hidden && document.querySelector('[data-main].on')?.dataset.main === 'chesscom'), tag('Both: the main site row shows, Chess.com picked by default (more rated games in 90 days)'));
      await he('Settings, both sites');
      check(await waitFor(page, () => window.__ct.S.meta.source === 'both', 10000), tag('a tap on a source is saved at once'));
      await go(page, 'me', 1500);
      const me1 = await page.evaluate(() => ({ now: +document.querySelector('[data-st="rating-now"]')?.dataset.v, other: document.querySelector('#me-other')?.innerText || '', main: window.__ct.S.meta.mainSite }));
      check(me1.main === 'chesscom' && me1.now === exp.cc && me1.other === `Lichess ${exp.li}`, tag(`Me: the Chess.com rating, Lichess's small beside it: ${JSON.stringify(me1)} want ${JSON.stringify(exp)}`));
      await he('Me, both sites'); await scroll('Me, both sites'); await shot(page, `lichess-me-both-${sfx}`);
      await go(page, 'settings-games', 1200);
      await page.click('[data-main="lichess"]'); check(await waitFor(page, () => window.__ct.S.meta.mainSite === 'lichess', 10000), tag('a tap on the main site is saved at once'));
      await go(page, 'me', 1500);
      const me2 = await page.evaluate(() => ({ now: +document.querySelector('[data-st="rating-now"]')?.dataset.v, other: document.querySelector('#me-other')?.innerText || '', recent: window.__ct.snapshot().recent.elo }));
      check(me2.now === exp.li && me2.other === `Chess.com ${exp.cc}` && me2.recent.every(e => e > 2000), tag(`Me: main Lichess, its own series only; Chess.com's small: ${JSON.stringify({ ...me2, recent: me2.recent.length })}`));
      /* one Save, the Lichess field's: with Chess.com alone the field and its button are gone, and the tap was saved */
      await go(page, 'settings-games', 1200);
      await page.click('[data-src="chesscom"]');
      const one = await page.evaluate(() => ({ source: window.__ct.S.meta.source, saves: [...document.querySelectorAll('#gamescard button')].filter(b => b.getClientRects().length && !b.matches('.opt, .switch, [role=switch]')).map(b => b.id), msg: document.querySelector('#srcmsg').className }));
      check(one.source === 'chesscom' && one.saves.length === 0 && /ok/.test(one.msg), tag(`Chess.com alone: saved by the tap, no second Save button: ${JSON.stringify(one)}`));
      const errList = errs.list.filter(x => !/status of 429/.test(x)); // (Chrome logs the mocked 429 itself)
      check(errList.length === 0, tag('console errors: ' + [...new Set(errList)].slice(0, 4).join(' | ')));
      row.seconds = Math.round((Date.now() - t0) / 1000);
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 3).join(' / '))); try { await shot(page, `lichess-crash-${name}`); } catch (e2) { /* none */ } }
    await close();
    rows.push(row);
  }
  const uniq = [...new Set(englishLeft)];
  check(uniq.length === 0, `English left in the Hebrew sweep (${uniq.length}): ` + uniq.slice(0, 12).join(' || '));
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('lichess: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await lichess({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
