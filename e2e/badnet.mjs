// A bad connection, and what the screens say about it. Chess.com and Lichess are stood in for before the first page load: no request leaves.
//   1. scout: an answer that never comes ends with a true sentence, and the same button tries again
//   2. scout: a web page in place of the games is a failure, not "no games"
//   3. scout: a report with months missing says so and is asked about again; it never takes the place of an older whole one
//   4. opening review (CT_BACKUP): a move right as a card and missed in a later lead-in comes back tomorrow, and the end says so
// Phone, English and Hebrew.   CT_E2E=badnet node e2e/run.mjs   (CT_ONLY=phone-en picks one)
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const CORS = { 'access-control-allow-origin': '*' };
const OUTSIDE = /^https:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//;
const PORTAL = { status: 200, contentType: 'text/html', headers: CORS, body: '<html><body>Sign in to the Wi-Fi</body></html>' };
const json = body => ({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) });
const go = async (page, h, ms = 900) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(ms); };
const waitFor = async (page, fn, ms = 20000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };

// a month of Chess.com games of `user`
function month(user, n) {
  return { games: Array.from({ length: n }, (_, i) => {
    const c = new Chess(); for (const m of ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4']) c.move(m);
    const moves = c.pgn().split('\n').filter(l => l && !l.startsWith('[')).join(' '), [w, b] = i % 2 ? [user, 'opp' + i] : ['opp' + i, user]; // (both colours)
    return { rules: 'chess', time_class: 'rapid', end_time: 1790000000 - i * 4000, url: 'https://www.chess.com/game/live/' + (1000 + i),
      pgn: `[Event "Live Chess"]\n[White "${w}"]\n[Black "${b}"]\n\n${moves} *`,
      white: { username: w, rating: 1200, result: 'win' }, black: { username: b, rating: 1200, result: 'resigned' } };
  }) };
}
// Chess.com with two months: 'good', 'part' (the older month fails), 'silent' (no answer at all), 'portal' (a web page)
const chesscom = (state, hits) => route => {
  const u = route.request().url(); hits.push(u);
  if (state.mode === 'silent') return undefined; // (never answered)
  if (state.mode === 'portal') return route.fulfill(PORTAL);
  const user = (/player\/([^/]+)/.exec(u) || [])[1];
  if (/\/games\/archives$/.test(u)) return route.fulfill(json({ archives: ['11', '12'].map(m => `https://api.chess.com/pub/player/${user}/games/2026/${m}`) }));
  if (/\/2026\/11$/.test(u)) return state.mode === 'part' ? route.fulfill({ status: 500, headers: CORS, body: 'no' }) : route.fulfill(json(month(user, 5)));
  if (/\/2026\/12$/.test(u)) return route.fulfill(json(month(user, 7)));
  return route.fulfill(json({ username: user }));
};
async function scout(page, name, site = 'chesscom') {
  await go(page, 'today', 300); await go(page, 'scout', 600);
  await page.click(`[data-site="${site}"]`); await page.fill('#scu', name); await page.click('#scgo');
}
const keptReport = (page, name) => page.evaluate(async n => { const x = await window.__ct.scoutKept('chesscom', n); return x && { n: x.games.length, part: !!x.part, at: x.at }; }, name);
const report = page => waitFor(page, () => !!document.querySelector('#prepfor, #scfail'), 30000);

// two lines of one tree that share a move (card a), each with a later move of its own (b, c): the review asks a and one of them in one line,
// then the other in the second line, whose lead-in passes a
const threeCards = page => page.evaluate(() => {
  const { CD, activeTrees, regOf, cardsOf, nowCtx } = window.__ct, { today } = nowCtx();
  for (const T of activeTrees()) {
    const reg = regOf(T), cards = cardsOf(T);
    const linesOf = c => new Set(c.pieces.map(p => p.P.id)), all = [...reg.cards].filter(([id]) => cards[id]);
    for (const [a, ca] of all) {
      const A = linesOf(ca); if (A.size < 2) continue;
      const later = all.filter(([id, c]) => id !== a && c.pieces.every(p => A.has(p.P.id) && p.ply > ca.pieces.find(x => x.P.id === p.P.id).ply));
      for (const [b, cb] of later) {
        const B = linesOf(cb), hit = later.find(([id, c]) => id !== b && [...linesOf(c)].every(x => !B.has(x)));
        if (!hit) continue;
        for (const Tr of activeTrees()) for (const c of Object.values(cardsOf(Tr))) c.due = CD.addDays(today, 3);
        for (const id of [a, b, hit[0]]) Object.assign(cards[id], { due: CD.addDays(today, -1), S: 9, D: 5, reps: 4, lapses: 0, last: Date.now() - 10 * 864e5 });
        return { tree: T.key, a, san: ca.san, ply: Object.fromEntries(ca.pieces.map(p => [p.P.id, p.ply])), tomorrow: CD.addDays(today, 1) };
      }
    }
  }
  return null;
});
const runState = page => page.evaluate(() => { const r = window.__ct.run; return r && { k: r.k(), lead: r.lead(), moves: r.moves, on: !!window.__tb.inputOn, fen: window.__tb.fen(), id: r.id() || null }; });
async function playSan(page, san) {
  const fen = await page.evaluate(() => window.__tb.fen()), m = new Chess(fen).move(san);
  await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]);
}

async function reviewSlip({ page, lang, where, backup, check, sweep }) {
  await openApp(page, 'today', { caro: true }); await loadBackup(page, backup);
  // the engine's stand-in: every move that is not the line's is a bad one, said at once
  await page.evaluate(() => { window.__ct.retrySearch = async (f, o) => ({ l: (o.only || []).map((u, i) => ({ t: 'cp', v: (f.split(' ')[1] === 'w' ? 1 : -1) * (i ? -200 : 300), dp: o.depth, pv: [u] })) }); });
  const pick = await threeCards(page);
  if (!check(where, 'the backup has two lines sharing a move, each with a later one', !!pick)) return;
  await page.evaluate(k => window.__ct.reviewMoves({ treeKeys: [k] }), pick.tree);
  const cardNow = () => page.evaluate(([k, id]) => ({ ...window.__ct.cardsOf(window.__ct.TREES[k])[id] }), [pick.tree, pick.a]);
  let right = null, slipped = false;
  for (let n = 0; n < 60; n++) {
    if (!(await waitFor(page, () => !!document.querySelector('#hub') || !!(window.__ct.run && window.__tb.inputOn), 20000))) break;
    if (await page.$('#hub')) break;
    const s = await runState(page), book = s.moves[s.k], before = await page.evaluate(() => window.__ct.run);
    void before;
    if (right && !slipped && s.lead && new Chess(s.fen).moves().includes(pick.san) && book === pick.san) {
      slipped = true;
      await playSan(page, new Chess(s.fen).moves().find(m => m !== book && !/[+#]/.test(m) && !/^O/.test(m)));
      await waitFor(page, () => !!document.querySelector('.ar-good'), 8000);
      const now = await cardNow();
      check(where, 'the card right earlier and missed in the lead-in is due tomorrow', now.due === pick.tomorrow && right.due > pick.tomorrow, JSON.stringify([right, now]));
      check(where, 'no miss is counted and nothing else on it changes', JSON.stringify({ ...now, due: 0, last: 0 }) === JSON.stringify({ ...right, due: 0, last: 0 }), JSON.stringify([right, now]));
      // saved at once (leaving now keeps it), and this copy is the later one where two devices' copies meet
      const kept = await page.evaluate(async ([k, id, old]) => {
        const doc = await window.__ct.peekSaved('deck', 'cards-' + k), c = JSON.parse(doc.__json).cards[id], { cardWins } = await import('/js/merge.js');
        return { due: c.due, wins: cardWins(c, old), loses: cardWins(old, c) };
      }, [pick.tree, pick.a, right]);
      check(where, 'the new date is saved, and wins over the older copy of another device', kept.due === pick.tomorrow && kept.wins && !kept.loses, JSON.stringify(kept));
    }
    await playSan(page, book);
    await waitFor(page, k => !!document.querySelector('#hub') || window.__ct.run.k() !== k, 8000, s.k);
    if (!right && s.id === pick.a) right = await cardNow();
  }
  check(where, 'the lead-in passed the card again', slipped);
  check(where, 'the review ends', await waitFor(page, () => !!document.querySelector('#hub'), 10000));
  const end = await page.innerText('#view');
  check(where, 'the end says 3 of 3 (the cards asked were right)', /3 (of|מתוך) .?3/.test(end), end);
  check(where, 'it does not say every move came first time', !/Every move came to you first time|כל המסעים (באו|הגיעו)/.test(end), end);
  check(where, 'it lists the move as coming back tomorrow', end.includes(pick.san) && (lang === 'he' ? /מחר/ : /This one comes back tomorrow[\s\S]*Tomorrow: 1 move comes back/).test(end), end);
  await shot(page, `badnet-review-end-${where}`);
  await sweep('review end');
}

export async function badnet({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const fails = [];
  const check = (where, name, ok, info = '') => { if (!ok) fails.push(`${where} ${name}: ${String(info).replace(/\n/g, ' | ').slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${where} ${name}${ok ? '' : '  <= ' + String(info).replace(/\n/g, ' | ').slice(0, 300)}`); return ok; };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;

  for (const lang of ['en', 'he']) {
    const where = `phone-${lang}`;
    if (only && !only.includes(where)) continue;
    const session = async (name, body) => {
      const { page, ctx, close } = await launch({ phone: true, lang, baseURL: url, browser, leadin: 'me' });
      const errs = errors(page), state = { mode: 'good' }, hits = [], ign = [...opponentNames(), 'chess.com', 'lichess', 'made_silent', 'made_portal', 'made_part', 'made_whole'];
      const sweep = async what => {
        const sc = await noHorizontalScroll(page); check(where, `${what}: no horizontal scroll`, sc.ok, `${sc.scrollWidth}>${sc.clientWidth}`);
        if (lang === 'he') { await page.waitForTimeout(500); const en = (await visibleEnglish(page, ign, '#view')).filter(x => !/^[\w-]+$/.test(x)); check(where, `${what}: no English left`, !en.length, JSON.stringify(en.slice(0, 6))); }
      };
      try {
        await ctx.route(OUTSIDE, r => r.abort());
        await ctx.route('https://api.chess.com/**', chesscom(state, hits));
        await ctx.route('https://lichess.org/api/**', r => { hits.push(r.request().url()); return r.fulfill(PORTAL); });
        await body({ page, lang, where, state, hits, sweep, errs });
      } catch (e) { check(where, `${name}: ran without crashing`, false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `badnet-crash-${name}-${where}`).catch(() => {}); }
      // (a failed request is the browser's own console line; the app's errors are the rest)
      const bad = errs.list.filter(x => !/Failed to load resource/.test(x));
      check(where, `${name}: no console errors`, !bad.length, [...new Set(bad)].slice(0, 3).join(' | '));
      await close();
    };

    await session('scout', async ({ page, state, hits, sweep }) => {
      await openApp(page, 'today');
      /* 1. no answer */
      state.mode = 'silent';
      const t0 = Date.now();
      await scout(page, 'made_silent');
      check(where, 'no answer: the wait ends', await waitFor(page, () => !!document.querySelector('#scfail'), 32000), await page.innerText('#view'));
      check(where, 'no answer: not before 19 s', Date.now() - t0 > 19000, Date.now() - t0);
      const said = await page.evaluate(() => document.querySelector('#scfail')?.innerText || '');
      check(where, 'no answer: it says Chess.com did not answer', (lang === 'he' ? /Chess\.com.*לא (ענה|השיב)|לא (ענה|השיב).*Chess\.com/ : /Chess\.com did not answer\. Try again\./).test(said), said);
      await shot(page, `badnet-silent-${where}`); await sweep('no answer');
      state.mode = 'good';
      await page.click('#scgo');
      check(where, 'the same button tries again and the report comes', await waitFor(page, () => !!document.querySelector('#prepfor'), 30000), await page.innerText('#view'));

      /* 2. a web page in place of the games */
      for (const site of ['chesscom', 'lichess']) {
        state.mode = 'portal';
        await scout(page, 'made_portal', site); await report(page);
        const t = await page.evaluate(() => document.querySelector('#scfail')?.innerText || document.querySelector('#view').innerText);
        const name = site === 'lichess' ? 'Lichess' : 'Chess.com';
        check(where, `a web page from ${name} is a failure`, lang === 'he' ? t.includes(name) && /לא (שלח|שלחה)/.test(t) : t.includes(`${name} did not send the games. Try again.`), t);
        await shot(page, `badnet-page-${site}-${where}`); await sweep(`web page ${name}`);
      }

      /* 3. months missing */
      state.mode = 'part';
      await scout(page, 'made_part'); await report(page);
      check(where, 'a report with a month missing says so', !!(await page.$('#scpart')) && !!(await page.$('#scagain')), await page.innerText('#view'));
      await page.evaluate(() => document.querySelector('#scpart')?.scrollIntoView({ block: 'center' }));
      await shot(page, `badnet-part-${where}`); await sweep('part report');
      let kept = await keptReport(page, 'made_part');
      check(where, 'it is not kept as a whole report', !kept || kept.part, JSON.stringify(kept));
      state.mode = 'good'; hits.length = 0;
      await page.click('#scagain');
      check(where, '"Try again" asks again, and the whole report says nothing of the kind', await waitFor(page, () => !!document.querySelector('#prepfor') && !document.querySelector('#scpart'), 30000) && hits.length >= 3, `${hits.length} ${await page.innerText('#view')}`);
      kept = await keptReport(page, 'made_part');
      check(where, 'and that one is kept', kept && !kept.part && kept.n === 12, JSON.stringify(kept));

      // a whole report kept two days ago, of a player this tab has not shown yet
      await page.evaluate(async () => {
        const c = await window.__ct.store.cacheGet('scout1');
        c.users['chesscom:made_whole'] = { ...c.users['chesscom:made_part'], at: Date.now() - 2 * 864e5 }; c.order.push('chesscom:made_whole');
        await window.__ct.store.cachePut('scout1', c);
      });
      const older = await keptReport(page, 'made_whole');
      state.mode = 'part'; hits.length = 0;
      await scout(page, 'made_whole'); await report(page);
      kept = await keptReport(page, 'made_whole');
      check(where, 'a poorer answer does not replace an older whole report', hits.length > 0 && !(await page.$('#scpart')) && kept && !kept.part && kept.n === 12 && kept.at === older.at, JSON.stringify([older, kept, hits.length]));
    });

    if (backup) await session('review', ctx => reviewSlip({ ...ctx, backup, check }));
    else console.log('badnet: no CT_BACKUP, the review part is skipped');
  }
  console.log(`\nbadnet: ${fails.length ? fails.length + ' failed' : 'all passed'}`);
  for (const f of fails) console.log('  ' + f);
  return fails.length;
}
