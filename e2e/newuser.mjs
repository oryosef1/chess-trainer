// A new account's first days (?dev&fresh: no config, no games). The sites are mocked: no request leaves the machine.
//   CT_E2E=newuser npm run e2e   (CT_NU='day one,day length' runs those parts only)
import { chromium } from 'playwright';
import { launch, errors, shot } from './helpers.mjs';

export async function newuser({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  // one device with an empty account; chess: (the request's url) -> { status, body }
  // `clock`: the time the page starts at, for a part that depends on the day
  const device = async (chess = () => ({ status: 404 }), query = 'dev&fresh', lichess = () => ({ status: 404 }), lang = 'en', clock = null) => {
    const { page, ctx, close } = await launch({ phone: true, lang, baseURL: url, browser });
    if (clock) await page.clock.install({ time: clock });
    const errs = errors(page), api = [];
    // "Is this you?" (js/whois.js) is answered "That's me" at once here; the card itself is e2e/firstrun.mjs
    // ...and the first game's screen is left for Today at once: these parts are about what stands there
    await ctx.addInitScript(() => { let left = false; new MutationObserver(() => {
      document.querySelector('#isyes:not([disabled])')?.click();
      if (!left && document.querySelector('[data-page="first"]')) { left = true; setTimeout(() => { location.hash = 'today'; }, 0); }
    }).observe(document, { childList: true, subtree: true }); });
    await ctx.route('https://api.chess.com/**', r => {
      const u = r.request().url(); api.push(u);
      let a = chess(u);
      if (a.status === 404 && /\/games\/\d+\/\d+$/.test(u)) a = { status: 200, body: '{"games":[]}' }; // ("Is this you?" counts the months)
      return r.fulfill({ status: a.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: a.body || '' });
    });
    await ctx.route('https://lichess.org/**', r => {
      const a = lichess(r.request().url());
      return r.fulfill({ status: a.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: a.body || '' });
    });
    const go = async (h, ms = 900) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(ms); };
    await page.goto(`${url}/?${query}#today`);
    await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
    await page.waitForTimeout(1000);
    return { page, errs, api, go, close };
  };
  const run = async (what, f) => { if (process.env.CT_NU && !process.env.CT_NU.split(',').includes(what)) return; try { await f(); } catch (e) { check(`${what}: ran`, false, e.message.split('\n')[0]); } };

  // no rating given and no games yet: the puzzle rating is a guess, and it moves to his level as soon as there is one
  await run('rating', async () => {
    const d = await device();
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(1500);
    const read = async () => { await d.go('today', 500); await d.go('me-ratings'); return d.page.textContent('#me-ratings'); };
    const before = await read();
    await d.page.evaluate(() => { window.__ct.S.meta.selfRating = 1000; });
    const after = await read();
    check('rating: a beginner\'s 600 with nothing to go on, then his level', /600\D*puzzles/.test(before) && /1000\D*puzzles\D*1000\D*calculation/.test(after), JSON.stringify({ before, after }));
    await d.page.evaluate(() => { window.__ct.S.meta.puz.games = 3; window.__ct.S.meta.selfRating = 1200; });
    check('rating: a puzzle rating he has played for stays', /1000\D*puzzles\D*1200\D*calculation/.test(await read()), await read());
    check('rating: no errors', d.errs.list.length === 0, d.errs.list.join(' | '));
    await d.close();
  });

  // a name with no games and no rating typed: the site's own rating (blitz when there is no rapid), and with none a beginner's start
  await run('site rating', async () => {
    for (const [stats, rating, unrated] of [['{"chess_blitz":{"last":{"rating":1350}}}', 1350, false], ['{}', 600, true]]) {
      const d = await device(u => (u.endsWith('/stats') ? { status: 200, body: stats } : /\/pub\/player\/[^/]+$/.test(u) ? { status: 200, body: '{}' } : { status: 404 }), 'dev&fresh&sync');
      await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(2000);
      const kept = await d.page.evaluate(() => [window.__ct.S.meta.selfRating, !!window.__ct.S.meta.unrated]);
      await d.go('today', 500); await d.go('me-ratings');
      const shown = await d.page.textContent('#me-ratings');
      check(`site rating ${rating}: kept, and the puzzles start there`, kept[0] === rating && kept[1] === unrated && new RegExp(`${rating}\\D*puzzles\\D*${rating}\\D*calculation`).test(shown), `${kept} / ${shown}`);
      const other = d.errs.list.filter(e => !/Failed to load resource/.test(e));
      check(`site rating ${rating}: no errors`, other.length === 0, other.join(' | '));
      await d.close();
    }
  });

  // a mistyped Chess.com name is said at once, on the welcome and in Settings; a site that does not answer keeps the name
  await run('name', async () => {
    const d = await device(u => (/\/pub\/player\/newfriend_demo$/.test(u) ? { status: 200, body: '{}' } : /\/pub\/player\/offline_demo$/.test(u) ? { status: 503 } : { status: 404 }), 'dev&fresh&sync');
    const user = () => d.page.evaluate(() => window.__ct.S.meta.ccUser || '');
    await d.page.fill('#ccu', 'newfreind_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(1500);
    const msg = await d.page.textContent('#ccmsg');
    check('name: a wrong name is refused on the welcome, by name', /No Chess\.com player called newfreind_demo\./.test(msg) && !(await user()) && await d.page.isEnabled('#ccgo'), msg);
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(2000);
    check('name: the right one is kept', await user() === 'newfriend_demo', await user());
    await d.go('settings-games', 1200);
    await d.page.fill('#ccn', 'newfreind_demo'); await d.page.click('#ccnsave'); await d.page.waitForTimeout(1500);
    const set = await d.page.textContent('#ccnmsg');
    check('name: Settings refuses it too and keeps the old one', /No Chess\.com player called/.test(set) && await user() === 'newfriend_demo', `${set} / ${await user()}`);
    await d.page.fill('#ccn', 'offline_demo'); await d.page.click('#ccnsave'); await d.page.waitForTimeout(1500);
    check('name: Chess.com busy: the name is kept', await user() === 'offline_demo', await user());
    // (the two refused answers and the busy one are the browser's own console lines)
    const other = d.errs.list.filter(e => !/Failed to load resource/.test(e));
    check('name: no errors', other.length === 0, other.join(' | '));
    await d.close();
  });

  // nothing played this month yet: a new account gets the newest games of the month before instead of an empty app
  await run('first import', async () => {
    const day = new Date(), old = new Date(day.getFullYear(), day.getMonth() - 2, 10), ym = `${old.getFullYear()}/${String(old.getMonth() + 1).padStart(2, '0')}`;
    const pgn = `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${ym.replace('/', '.')}.10"]\n[White "newfriend_demo"]\n[Black "demo_opp_a"]\n[Result "0-1"]\n[WhiteElo "1000"]\n[BlackElo "1010"]\n[TimeControl "600"]\n[EndDate "${ym.replace('/', '.')}.10"]\n[EndTime "10:00:00"]\n[Termination "demo_opp_a won by checkmate"]\n[Link "https://www.chess.com/game/live/9001"]\n\n1. f3 e5 2. g4 Qh4# 0-1`;
    const d = await device(u => (u.endsWith(`/games/${ym}/pgn`) ? { status: 200, body: pgn } : /\/pub\/player\/[^/]+$/.test(u) ? { status: 200, body: '{}' } : { status: 404 }), 'dev&fresh&sync');
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(1500);
    // (asked for as soon as the name is given: nothing is pressed, and it is sooner than the 20 second tick)
    await d.page.waitForFunction(() => [...window.__ct.S.games, ...window.__ct.S.queue].some(g => g.opp === 'demo_opp_a'), null, { timeout: 8000 }).catch(() => {});
    check('first import: the games are asked for as soon as the name is given', await d.page.evaluate(() => [...window.__ct.S.games, ...window.__ct.S.queue].some(g => g.opp === 'demo_opp_a')), JSON.stringify(d.api.map(u => u.split('/pub/player/')[1])));
    await d.go('import', 900); await d.page.click('#fetchcc');
    await d.page.waitForFunction(() => [...window.__ct.S.games, ...window.__ct.S.queue].some(g => g.opp === 'demo_opp_a'), null, { timeout: 30000 }).catch(() => {});
    const got = await d.page.evaluate(() => [...window.__ct.S.games, ...window.__ct.S.queue].map(g => g.opp));
    check('first import: a game from an earlier month comes in', got.includes('demo_opp_a'), JSON.stringify({ got, api: d.api.map(u => u.split('/pub/player/')[1]) }));
    await d.close();
  });

  // many games waiting: the newest 10 join on their quick pass, the deeper checks follow, and in the end every game is stored like any other
  await run('many games', async () => {
    const day = new Date(), ym = `${day.getFullYear()}.${String(day.getMonth() + 1).padStart(2, '0')}`;
    const one = i => `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${ym}.01"]\n[White "newfriend_demo"]\n[Black "demo_opp_${i}"]\n[Result "0-1"]\n[WhiteElo "1000"]\n[BlackElo "1010"]\n[TimeControl "600"]\n[EndDate "${ym}.01"]\n[EndTime "10:${String(10 + i)}:00"]\n[Termination "demo_opp_${i} won by checkmate"]\n[Link "https://www.chess.com/game/live/${9100 + i}"]\n\n1. f3 e5 2. g4 Qh4# 0-1`;
    const pgn = Array.from({ length: 13 }, (_, i) => one(i)).join('\n\n');
    const d = await device(u => (u.endsWith(`/games/${ym.replace('.', '/')}/pgn`) ? { status: 200, body: pgn } : /\/pub\/player\/[^/]+$/.test(u) ? { status: 200, body: '{}' } : { status: 404 }), 'dev&fresh&sync');
    await d.page.evaluate(async () => {
      const E = await import('/js/engine.js'); // (the deeper checks on a small budget: the order is what is looked at here)
      window.__ct.deepSearch = (f, o) => E.search(f, { ...o, nodes: 60000 });
      window.__seen = [];
      window.__rec = setInterval(() => { const S = window.__ct.S; window.__seen.push({ pill: document.querySelector('#syncslot')?.innerText.replace(/\s+/g, ' ') || '', n: S.games.length, early: S.games.filter(g => g.early).length, deep: S.games.filter(g => g.deep).length, ids: S.games.map(g => g.id).join() }); }, 50);
    });
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo');
    await d.page.waitForFunction(() => window.__ct.S.games.length === 13 && !window.__ct.S.sync.running && window.__ct.S.games.every(g => g.deep && !g.early && !g.half), null, { timeout: 240000 }).catch(() => {});
    await d.page.waitForTimeout(1500);
    const r = await d.page.evaluate(() => {
      clearInterval(window.__rec);
      const S = window.__ct.S, seen = window.__seen, first = seen.find(x => x.n >= 10);
      return { first, n: S.games.length, deep: S.games.filter(g => g.deep).length, early: S.games.filter(g => g.early || g.half).length,
        saved: S.games.map(g => window.__ct.peekSaved('games', g.id)).filter(s => s && s.deep && !s.early && !s.half && !s.pending && s.cls && s.cls.events.length).length };
    });
    check('many games: the newest ten are in before any deeper check', !!r.first && r.first.n === 10 && r.first.deep === 0 && r.first.early === 10 && ['9112', '9103'].every(x => r.first.ids.includes(x)) && !r.first.ids.includes('9102'), JSON.stringify(r.first));
    const pills = await d.page.evaluate(() => [...new Set(window.__seen.map(x => x.pill))]);
    check('many games: Today says how many are ready and how many wait', pills.some(t => /\b10 newest games ready\. 3 more later, you can start now\.|10 המשחקים האחרונים שלך מוכנים\. עוד 3 בהמשך/.test(t)), JSON.stringify(pills));
    check('many games: all end checked, stored like any other', r.n === 13 && r.deep === 13 && r.early === 0 && r.saved === 13, JSON.stringify({ n: r.n, deep: r.deep, early: r.early, saved: r.saved }));
    check('many games: no errors', d.errs.list.filter(e => !/Failed to load resource/.test(e)).length === 0, d.errs.list.join(' | '));
    await d.close();
  });

  // a beginner who plays a lot: 365 games this month, most still waiting for the engine in the first hours
  await run('a long month', async () => {
    const day = new Date(), ym = `${day.getFullYear()}.${String(day.getMonth() + 1).padStart(2, '0')}`, lang = process.env.CT_NULANG || 'en';
    const lines = [
      '1. e4 e5 2. Nf3 Qg5 3. d3 Qg4 4. Nc3 Nc6 5. h3 Qg6 6. Be3 Nf6 7. Qd2 d6 8. O-O-O Be7 9. g3 O-O 10. Bg2 Be6 11. Kb1 a6',
      '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qf3 d6 5. d3 Bg4 6. Qg3 Nd4 7. Na3 Be7 8. f3 Be6 9. Bxe6 fxe6 10. c3 Nc6 11. Bg5 O-O',
      '1. d4 d5 2. Bf4 Nf6 3. e3 Bg4 4. Be2 Bxe2 5. Qxe2 Nc6 6. Nf3 e6 7. O-O Be7 8. Nbd2 O-O 9. c3 a6 10. Ne5 Nxe5 11. Bxe5 c5',
      '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Qxd4 Nc6 5. Qe3 Nf6 6. Be2 g6 7. O-O Bg7 8. Nc3 O-O 9. Rd1 Be6 10. Ng5 Bd7 11. h3 a6'];
    const one = i => {
      // (all before today: these are games from before the profile, as on the first day; on the 1st of a month they are the 1st's)
      const d = String(1 + Math.floor(i * Math.max(0, day.getDate() - 1) / 365)).padStart(2, '0'), res = i % 3 ? '0-1' : '1-0';
      return `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${ym}.${d}"]\n[White "newfriend_demo"]\n[Black "demo_opp_${i}"]\n[Result "${res}"]\n[WhiteElo "450"]\n[BlackElo "455"]\n[TimeControl "600"]\n[EndDate "${ym}.${d}"]\n[EndTime "00:${String(i % 60).padStart(2, '0')}:00"]\n[Termination "${res === '1-0' ? 'newfriend_demo' : `demo_opp_${i}`} won by resignation"]\n[Link "https://www.chess.com/game/live/${40000 + i}"]\n\n${lines[i % 4]} ${res}`;
    };
    const pgn = Array.from({ length: 365 }, (_, i) => one(i)).join('\n\n');
    const d = await device(u => (u.endsWith(`/games/${ym.replace('.', '/')}/pgn`) ? { status: 200, body: pgn } : /\/pub\/player\/[^/]+$/.test(u) ? { status: 200, body: '{}' } : { status: 404 }), 'dev&fresh&sync', undefined, lang);
    await d.page.evaluate(() => { window.__ct.deepSearch = () => new Promise(() => {}); });
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo');
    const shot = name => (process.env.CT_SHOTS ? d.page.screenshot({ path: `${process.env.CT_SHOTS}/many-${name}-${lang}.png`, fullPage: true }) : null);
    const view = () => d.page.evaluate(() => document.querySelector('#view').innerText.replace(/\s+/g, ' '));
    // the first minute: the games are read, none is analysed yet
    await d.page.waitForFunction(() => window.__ct.S.queue.length > 300, null, { timeout: 120000 }).catch(() => {});
    await d.go('today', 600); await shot('today-first');
    check('a long month: Today has a start button before any game is ready', await d.page.evaluate(() => !!document.querySelector('#view .t2 button, #view .t2 a.btn')), await view());
    await d.go('games', 600); await shot('games-first');
    check('a long month: Games says the first game is on its way', await d.page.evaluate(() => window.__ct.S.games.length > 0 || !!document.querySelector('#firstana')), await view());
    await d.page.waitForFunction(() => window.__ct.S.games.length >= 10, null, { timeout: 180000 }).catch(() => {});
    // (looked at as soon as they are in: the older games go on joining one by one, about one every 7 seconds here, so there may be more than ten by
    // now. What holds: the games that are in are the newest ones, and the line counts them and those still waiting)
    await d.go('today', 300); await d.go('games', 600); // (opened afresh: a list left open is not redrawn for every older game that joins)
    const g = await d.page.evaluate(() => { const S = window.__ct.S; return { games: S.games.length, waiting: S.queue.length, rows: document.querySelectorAll('#view .p5game').length, oldestIn: Math.min(...S.games.map(x => x.end)), newestWaiting: Math.max(...S.queue.map(x => x.end)), pill: document.querySelector('#syncslot')?.innerText.replace(/\s+/g, ' ') || '' }; });
    const said = (g.pill.match(/\d+/g) || []).map(Number);
    check('a long month: the newest ten are in Games, and the line says he can start', g.games >= 10 && g.rows === g.games && g.games + g.waiting === 365 && g.oldestIn >= g.newestWaiting && said.includes(g.games) && said.includes(g.waiting), JSON.stringify(g));
    for (const p of ['today', 'games', 'me', 'import', 'train']) { await d.go(p, 1500); await shot(p); }
    // every step of the day opens something, and no step asks for a big pile
    await d.go('today', 1500);
    const steps = await d.page.evaluate(() => window.__ct.lastPlan.blocks.flatMap(b => b.entries.filter(e => e.n > 0 && !['slow', 'skill'].includes(e.id)).map(e => ({ id: e.id, n: e.n, planned: e.planned ?? null }))));
    const empty = [], notes = [];
    for (const { id } of steps) {
      await d.go('today', 900);
      const found = await d.page.evaluate(id => { const e = window.__ct.lastPlan.blocks.flatMap(b => b.entries).find(x => x.id === id && x.n > 0); if (e) window.__ct.startEntry(e); return !!e; }, id);
      if (!found) continue;
      await d.page.waitForTimeout(2500);
      const at = await d.page.evaluate(() => ({ bad: !!document.querySelector('#enext') || /Nothing due|Nothing left|Nothing here yet|Still checking/.test(document.querySelector('#view').innerText), top: document.querySelector('.topbar')?.innerText.replace(/\s+/g, ' ') || '', text: document.querySelector('#view').innerText.replace(/\s+/g, ' ').slice(0, 100) }));
      if (at.bad) empty.push(`${id}: ${at.text}`);
      notes.push(`${id}: ${at.top}`);
    }
    check(`a long month: no step of the day opens an empty page (${notes.length} steps)`, notes.length >= 3 && !empty.length, empty.join(' | '));
    check('a long month: no step holds more than 20', steps.every(x => x.n <= 20), JSON.stringify(steps));
    console.log(notes.join('\n'));
    const other = d.errs.list.filter(e => !/Failed to load resource/.test(e));
    check('a long month: no errors', other.length === 0, other.join(' | '));
  });

  // day one, the games in on their quick pass and the deeper checks still running: no step of the day opens an empty page
  await run('day one', async () => {
    const day = new Date(), ym = `${day.getFullYear()}.${String(day.getMonth() + 1).padStart(2, '0')}`;
    // (his queen left for the knight to take and not taken: a position to come back to in every game)
    const one = i => `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${ym}.01"]\n[White "newfriend_demo"]\n[Black "demo_opp_${i}"]\n[Result "0-1"]\n[WhiteElo "600"]\n[BlackElo "610"]\n[TimeControl "600"]\n[EndDate "${ym}.01"]\n[EndTime "10:${10 + i}:00"]\n[Termination "demo_opp_${i} won by resignation"]\n[Link "https://www.chess.com/game/live/${9200 + i}"]\n\n1. e4 e5 2. Nf3 Qg5 3. d3 Qg4 4. Nc3 Nc6 5. h3 Qg6 6. Be3 Nf6 0-1`;
    const pgn = Array.from({ length: 12 }, (_, i) => one(i)).join('\n\n');   // (a long queue: the newest ten join on their quick pass)
    const d = await device(u => (u.endsWith(`/games/${ym.replace('.', '/')}/pgn`) ? { status: 200, body: pgn } : /\/pub\/player\/[^/]+$/.test(u) ? { status: 200, body: '{}' } : { status: 404 }), 'dev&fresh&sync', undefined, process.env.CT_NULANG || 'en');
    await d.page.evaluate(() => { window.__ct.deepSearch = () => new Promise(() => {}); }); // (the deeper checks never end: the state of the first minutes)
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo');
    await d.page.waitForFunction(() => window.__ct.S.games.length === 10, null, { timeout: 120000 }).catch(() => {});
    const st = await d.page.evaluate(() => ({ n: window.__ct.S.games.length, early: window.__ct.S.games.filter(g => g.early).length }));
    check('day one: the games are in, the deeper checks not done', st.n === 10 && st.early === 10, JSON.stringify(st));
    // the one position that would be "Missed positions" (a quiet slip no drill takes) is in a game still being checked
    const made = await d.page.evaluate(() => {
      const S = window.__ct.S, g = S.games.find(x => S.cls[x.id].events.some(e => e.visible));
      const e = g && S.cls[g.id].events.find(x => x.visible);
      if (!e) return false;
      Object.assign(e, { sev: 'blunder', kind: 'slip', drop: Math.max(20, e.drop), oppJustBlundered: false, thr: undefined });
      return true;
    });
    check('day one: a position of his to come back to, in a game still being checked', made);
    const plan = () => d.page.evaluate(() => window.__ct.lastPlan.blocks.flatMap(b => b.entries.filter(e => e.n > 0 && !['slow', 'skill'].includes(e.id)).map(e => e.id)));   // (every queue that says it has something, whether this moment's minutes hold it or not)
    // (twice: the queues a lesson opens are planned only once it is done)
    const empty = [], walked = new Set();
    for (const after of ['before the lessons', 'after the lessons']) {
      if (after === 'after the lessons') await d.page.evaluate(() => { for (const id of ['l-bcheck', 'l-histhreats', 'l-swap', 'l-finish']) window.__ct.S.deck[id] = { id, kind: 'lesson', due: '2099-01-01', step: 0, reps: 1, lapses: 0 }; });
      await d.go('me-ratings', 300); await d.go('today', 1500);
      const ids = await plan();
      for (const id of ids) {
        await d.go('today', 900);
        const found = await d.page.evaluate(id => {
          const e = window.__ct.lastPlan.blocks.flatMap(b => b.entries).find(x => x.id === id && x.n > 0);
          if (e) window.__ct.startEntry(e);
          return !!e;
        }, id);
        if (!found) continue;
        await d.page.waitForTimeout(2500);
        const bad = await d.page.evaluate(() => (document.querySelector('#enext') || /Nothing due|Nothing left|Nothing here yet|Still checking/.test(document.querySelector('#view').innerText) ? location.hash + ' ' + document.querySelector('#view').innerText.replace(/\s+/g, ' ').slice(0, 120) : ''));
        walked.add(id);
        if (bad) empty.push(`${after}, ${id}: ${bad}`);
      }
    }
    // below 1000 the plan holds 10 safety questions on the hour's day at most, and one new opening line (js/day.js beginnerDay)
    const sizes = () => d.page.evaluate(() => {
      const es = window.__ct.lastPlan.blocks.flatMap(b => b.entries);
      return { safety: es.filter(e => ['bc', 'thr', 'rc', 'swap', 'bcnew', 'thrnew', 'rcnew', 'swapnew', 'bforce'].includes(e.id)).reduce((a, e) => a + e.n, 0), line: (es.find(e => e.id === 'new') || {}).n, rows: es.filter(e => e.n > 0 || e.open).map(e => `${e.id}:${e.n}/${e.planned ?? '-'}`).join(' ') };
    });
    await d.go('me-ratings', 300); await d.go('today', 1500);
    const size = await sizes();
    check('day one: the plan of a beginner holds 10 safety questions at most', size.safety <= 10, JSON.stringify(size));
    if (process.env.CT_SHOTS) await d.page.screenshot({ path: `${process.env.CT_SHOTS}/day-one-today.png` });
    check(`day one: no step of the day opens an empty page (${walked.size} steps)`, walked.size >= 8 && !empty.length, `${[...walked].join()} | ${empty.join(' | ')}`);
    // below 1000: a calculation line is two moves of his; the warm-up's puzzles are near his games' 600, with no zugzwang
    const shot = name => (process.env.CT_SHOTS ? d.page.screenshot({ path: `${process.env.CT_SHOTS}/${name}-${process.env.CT_NULANG || 'en'}.png` }) : null);
    await d.go('calc', 3000);
    const calc = await d.page.evaluate(() => ({ plies: window.__ct.calcLine?.sol.length, level: window.__ct.S.meta.calc.rating, id: document.body.dataset.puzzle }));
    check('day one: calculation is two moves of his, from his own level', calc.plies === 3 && calc.level === 600, JSON.stringify(calc));
    await shot('beginner-calc');
    await d.go('today', 600); await d.go('slow', 3000);
    const slow = await d.page.evaluate(() => { const p = window.__ct.slowNow; return p && { rating: p.rating, themes: p.themes }; });
    check('day one: the warm-up puzzle is near his level', !!slow && (slow.rating === null || (slow.rating <= 800 && !slow.themes.includes('zugzwang'))), JSON.stringify(slow));
    await shot('beginner-slow');
    const other = d.errs.list.filter(e => !/Failed to load resource/.test(e));
    check('day one: no errors', other.length === 0, other.join(' | '));
    await d.close();
  });

  // the first-run pages with nothing to tell: no crash, no "0 of 0"
  await run('intro', async () => {
    const d = await device();
    await d.go('intro-1', 1200);
    check('intro: with no games the address leads to Today', await d.page.evaluate(() => location.hash) === '#today' && d.errs.list.length === 0, `${await d.page.evaluate(() => location.hash)} ${d.errs.list.join(' | ')}`);
    await d.close();
  });

  // a player with nothing that counts (blitz only): Games says why it is empty, and where to change it
  await run('empty games', async () => {
    const d = await device(u => (/\/pub\/player\/[^/]+$/.test(u) ? { status: 200, body: '{}' } : { status: 404 }), 'dev&fresh&sync');
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(1500);
    await d.go('games', 1200);
    const note = await d.page.textContent('#rapidonly').catch(() => '');
    check('empty games: says which games come in', /10 minutes or more come in, or blitz games when there are none\. Bullet games are not used\./.test(note), note); // (blitz no longer needs asking: it comes in by itself when there is nothing rapid)
    await d.page.evaluate(() => { window.__ct.S.meta.gamesPick = true; }); await d.go('today', 500); await d.go('games', 900);
    const picked = await d.page.textContent('#rapidonly').catch(() => '');
    check('empty games: who picked rapid only is offered blitz', /10 minutes or more.*Bring in blitz too/.test(picked), picked);
    await d.page.evaluate(() => { window.__ct.S.meta.games = 'blitz'; }); await d.go('today', 300); await d.go('games', 900);
    check('empty games: not said to a blitz profile', !(await d.page.$('#rapidonly')), '');
    await d.close();

    const h = await device(u => (/\/pub\/player\/[^/]+$/.test(u) ? { status: 200, body: '{}' } : { status: 404 }), 'dev&fresh&sync', undefined, 'he');
    await h.page.fill('#ccu', 'newfriend_demo'); await h.page.click('#ccgo'); await h.page.waitForTimeout(1500);
    await h.go('games', 1200);
    const he = await h.page.textContent('#rapidonly').catch(() => '');
    check('empty games he: says which games come in, in Hebrew', /10 דקות ומעלה/.test(he) && !/[A-Za-z]{2}/.test(he), he);
    await shot(h.page, 'newuser-empty-games-he');
    await h.close();
  });

  // only blitz: with no rapid game anywhere his blitz games come in, are analysed, and Games says so; only bullet: nothing comes in, said plainly
  await run('other speeds', async () => {
    const end = new Date(Date.now() - 60e3), day = end.toISOString().slice(0, 10).replace(/-/g, '.'), at = end.toISOString().slice(11, 19), ym = day.slice(0, 7).replace('.', '/');
    for (const [kind, tc, lang = 'en'] of [['blitz', '180+2'], ['bullet', '60'], ['blitz', '180+2', 'he']]) {
      const pgn = `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${day}"]\n[White "newfriend_demo"]\n[Black "demo_opp_a"]\n[Result "0-1"]\n[WhiteElo "1000"]\n[BlackElo "1010"]\n[TimeControl "${tc}"]\n[EndDate "${day}"]\n[EndTime "${at}"]\n[Termination "demo_opp_a won by checkmate"]\n[Link "https://www.chess.com/game/live/9002"]\n\n1. f3 e5 2. g4 Qh4# 0-1`;
      const d = await device(u => (u.endsWith(`/games/${ym}/pgn`) ? { status: 200, body: pgn } : /\/games\/\d+\/\d+\/pgn$/.test(u) ? { status: 200, body: '' } : u.endsWith('/stats') ? { status: 200, body: `{"chess_${kind}":{"last":{"rating":1000}}}` } : /\/pub\/player\/[^/]+$/.test(u) ? { status: 200, body: '{}' } : { status: 404 }), 'dev&fresh&sync', undefined, lang);
      await d.page.evaluate(() => { for (const k of ['lite', 'full']) localStorage.setItem('enps2:' + k, '2000'); });
      if (lang === 'he') await shot(d.page, 'newuser-welcome-he');
      await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo');
      if (kind === 'blitz') {
        await d.page.waitForFunction(() => window.__ct.S.games.length === 1, null, { timeout: 90000 }).catch(() => {});
        const got = await d.page.evaluate(() => [window.__ct.S.games.length, window.__ct.S.meta.games, Object.keys(window.__ct.S.cls).length]);
        check('blitz only: the game comes in and is analysed', got[0] === 1 && got[1] === 'blitz' && got[2] === 1, JSON.stringify(got));
        await d.go('games', 1200);
        const view = await d.page.textContent('#view');
        check(`blitz only (${lang}): Games shows it and says blitz is used`, /demo_opp_a/.test(view) && (lang === 'he' ? /ולכן משחקי הבליץ שלך נכנסים/ : /No recent rapid games found, so your blitz games are used\./).test(view), view.slice(0, 300));
        await shot(d.page, lang === 'en' ? 'newuser-blitz-games' : 'newuser-blitz-games-he');
        await d.go('settings-games', 900); await d.page.click('[data-gm="rapid"]'); await d.go('games', 900);
        check('blitz only: his own pick in Settings holds, and the line goes', await d.page.evaluate(() => window.__ct.S.meta.games === 'rapid' && window.__ct.S.meta.gamesPick === true && !document.querySelector('#blitzused')), '');
      } else {
        await d.page.waitForFunction(() => /\S/.test(document.querySelector('#firstget')?.textContent || '') && !/Getting/.test(document.querySelector('#firstget').textContent), null, { timeout: 30000 }).catch(() => {});
        const line = await d.page.textContent('#firstget').catch(() => '');
        check('bullet only: Today says what was looked for and that bullet is not used', /No recent rapid or blitz games found under this name: newfriend_demo\s*Bullet games are not used\./.test(line), line);
        await shot(d.page, 'newuser-bullet-today');
        await d.go('games', 1200);
        const note = await d.page.textContent('#rapidonly').catch(() => '');
        check('bullet only: Games says which games come in', /or blitz games when there are none\. Bullet games are not used\./.test(note), note);
        check('bullet only: nothing came in, and the profile stays rapid', await d.page.evaluate(() => window.__ct.S.games.length === 0 && window.__ct.S.meta.games === 'rapid'), '');
      }
      const other = d.errs.list.filter(e => !/Failed to load resource/.test(e));
      check(`${kind} only (${lang}): no errors`, other.length === 0, other.join(' | '));
      await d.close();
    }
  });

  // the welcome asks how long he trains a day: 1 hour unless he says otherwise, and Today fits it
  await run('day length', async () => {
    for (const [pick, hours, game] of [[null, 1, true], ['0.5', 0.5, false], ['2', 2, true]]) {
      const d = await device();
      if (pick) await d.page.click(`#whours [data-h="${pick}"]`);
      const on = await d.page.$$eval('#whours button[aria-pressed="true"]', b => b.map(x => x.dataset.h));
      await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(1500);
      await d.go('today', 900);
      const got = await d.page.evaluate(() => [window.__ct.S.meta.dayHours, /\b1 game\b/.test(document.querySelector('#view').innerText)]);
      check(`day length: ${pick || 'nothing pressed'} gives ${hours} h${game ? ' with a game' : ', learning only'}`, on.join() === String(hours) && got[0] === hours && got[1] === game, JSON.stringify({ on, got }));
      check(`day length ${hours}: no errors`, d.errs.list.length === 0, d.errs.list.join(' | '));
      await d.close();
    }
  });

  // under 1200 a new profile's day has no structure of the week until he starts a day of one himself
  await run('structure', async () => {
    const d = await device();
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(1500);
    const row = async () => { await d.go('today', 900); return d.page.evaluate(() => /This week:/.test(document.querySelector('#view').innerText)); };
    check('structure: not in the day of a new profile under 1200', !(await row()), '');
    await d.go('train', 900);
    check('structure: open under Learn', !!(await d.page.$('#view a[href="#structure"]')), '');
    await d.page.evaluate(() => { window.__ct.S.meta.selfRating = 1200; });
    check('structure: from 1200 the day brings it', await row(), '');
    await d.page.evaluate(() => { window.__ct.S.meta.selfRating = 1000; });
    await d.go('structure', 900);
    check('structure: looking at the page does not start it', !(await row()), '');
    await d.go('structure-d1', 2500);
    check('structure: a day he started brings it', await row(), '');
    check('structure: no errors', d.errs.list.length === 0, d.errs.list.join(' | '));
    await d.close();
  });

  // the forcing-moves drill of a new player is at his level, not from 1300
  await run('forcing', async () => {
    const d = await device();
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.fill('#ccr', '1000'); await d.page.click('#ccgo'); await d.page.waitForTimeout(1500);
    await d.go('bforce', 600);
    await d.page.waitForFunction(() => document.body.dataset.puzzle, null, { timeout: 40000 });
    const r = await d.page.evaluate(() => ({ text: document.querySelector('#view').innerText, id: document.body.dataset.puzzle }));
    const rating = await d.page.evaluate(async id => (await import('./js/puzzles.js')).byId(id).rating, r.id);
    check('forcing: a 1000 player starts about 900', rating >= 650 && rating <= 1150, `${rating}`);
    check('forcing: no errors', d.errs.list.length === 0, d.errs.list.join(' | '));
    await d.close();
  });

  // below 1000 nothing suggests the Evans Gambit: it is after his openings, there to choose
  await run('gambit', async () => {
    for (const lang of ['en', 'he']) {
      const d = await device(undefined, undefined, undefined, lang);
      await d.page.fill('#ccu', 'newfriend_demo'); await d.page.fill('#ccr', '500'); await d.page.click('#ccgo'); await d.page.waitForTimeout(1500);
      const at = () => d.page.evaluate(() => ({ rows: [...document.querySelectorAll('#oprows a')].map(a => a.dataset.gambit || a.dataset.tree), head: document.querySelector('#opgambits h3')?.textContent }));
      await d.go('openings', 900);
      const low = await at();
      check(`gambit ${lang}: at 500 the Evans comes after his openings, not as one to try`, low.rows.length > 1 && low.rows.at(-1) === 'evans' && low.head === (lang === 'he' ? 'גמביטים' : 'Gambits'), JSON.stringify(low));
      await shot(d.page, `newuser-gambit-low-${lang}`);
      await d.page.evaluate(() => document.querySelector('#opgambits').scrollIntoView({ block: 'center' })); await d.page.waitForTimeout(300);
      await shot(d.page, `newuser-gambit-low-end-${lang}`);
      await d.page.evaluate(() => { window.__ct.S.meta.selfRating = 1200; });
      await d.go('today', 500); await d.go('openings', 900);
      const up = await at();
      check(`gambit ${lang}: from 1000 it is under White, to try`, up.rows.indexOf('evans') === 1 && up.head !== low.head, JSON.stringify(up));
      check(`gambit ${lang}: no errors`, d.errs.list.length === 0, d.errs.list.join(' | '));
      await d.close();
    }
  });

  // games from before the profile was made are history: in Games, but not today's games, no review to do first, no XP
  await run('old games', async () => {
    // (the game ended a minute before the profile was made, on the same day: the page's clock starts at a noon, so no midnight falls between)
    const start = new Date(2026, 11, 16, 12, 0, 0), end = new Date(start - 60e3), day = end.toISOString().slice(0, 10).replace(/-/g, '.'), at = end.toISOString().slice(11, 19), ym = day.slice(0, 7).replace('.', '/');
    const pgn = `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${day}"]\n[White "newfriend_demo"]\n[Black "demo_opp_a"]\n[Result "1-0"]\n[UTCDate "${day}"]\n[UTCTime "${at}"]\n[WhiteElo "1000"]\n[BlackElo "1010"]\n[TimeControl "600"]\n[EndTime "${at}"]\n[Termination "newfriend_demo won by resignation"]\n[Link "https://www.chess.com/game/live/9002"]\n\n1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 Nbd7 7. Rc1 c6 8. Bd3 dxc4 9. Bxc4 Nd5 10. Bxe7 Qxe7 11. O-O Nxc3 12. Rxc3 e5 1-0`;
    const d = await device(u => (u.endsWith(`/games/${ym}/pgn`) ? { status: 200, body: pgn } : /\/games\/\d+\/\d+\/pgn$/.test(u) ? { status: 200, body: '' } : u.endsWith('/stats') ? { status: 200, body: '{"chess_rapid":{"last":{"rating":1000}}}' } : /\/pub\/player\/[^/]+$/.test(u) ? { status: 200, body: '{}' } : { status: 404 }), 'dev&fresh&sync', undefined, 'en', start);
    await d.page.evaluate(() => { for (const k of ['lite', 'full']) localStorage.setItem('enps2:' + k, '2000'); });
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo');
    await d.page.waitForFunction(() => window.__ct.S.games.length === 1, null, { timeout: 90000 });
    await d.go('today', 900);
    const state = () => d.page.evaluate(() => ({ xp: (window.__ct.S.meta.xp || {}).total || 0, wait: !!window.__ct.lastGameUnreviewed() }));
    const got = await state();
    check('old games: no XP and no review to do first', got.xp === 0 && !got.wait, JSON.stringify(got));
    await d.go('games', 900);
    check('old games: it shows in Games', /demo_opp_a/.test(await d.page.textContent('#view')), '');
    check('old games: Games still offers it as his first review', !!(await d.page.$('#greview')), '');
    await d.page.evaluate(() => { window.__ct.S.meta.madeAt = 1; });
    check('old games: the same game after the profile was made waits for its review', (await state()).wait, '');
    check('old games: no errors', d.errs.list.length === 0, d.errs.list.join(' | '));
    await d.close();
  });

  // the first day: XP counts, but no toast and no rank card over the page; the rank shows when a step of the day ends
  await run('first day', async () => {
    const d = await device();
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(1500);
    const shown = () => d.page.evaluate(() => ({ xp: (window.__ct.S.meta.xp || {}).total || 0, toast: !!document.querySelector('.xptoast'), sheet: !!document.querySelector('#rankup') }));
    await d.page.evaluate(() => window.__ct.addXP(900, 'test')); await d.go('me-ratings', 300); await d.go('today', 900);
    let got = await shown();
    check('first day: XP counts with no toast and no rank card', got.xp === 900 && !got.toast && !got.sheet, JSON.stringify(got));
    await d.page.evaluate(() => { window.__ct.S.meta.madeAt -= 2 * 86400000; });
    await d.go('train', 300); await d.go('today', 900);
    got = await shown();
    check('first day: a new account meets no rank card on later days either (js/lite.js)', !got.sheet, JSON.stringify(got));
    await d.page.evaluate(() => { window.__ct.S.meta.showAll = true; });
    await d.go('train', 300); await d.go('today', 900);
    got = await shown();
    check('first day: with "Show everything" the rank card shows as before', got.sheet, JSON.stringify(got));
    check('first day: no errors', d.errs.list.length === 0, d.errs.list.join(' | '));
    await d.close();
  });

  // the welcome takes a Lichess name too, and a wrong one is refused there
  await run('welcome lichess', async () => {
    const d = await device(undefined, 'dev&fresh&sync', u => (/\/api\/user\/newfriend_demo$/.test(u) ? { status: 200, body: '{"id":"newfriend_demo"}' } : /\/api\/user\//.test(u) ? { status: 404 } : { status: 200 }));
    const meta = () => d.page.evaluate(() => ({ li: window.__ct.S.meta.liUser || '', source: window.__ct.S.meta.source || '', cc: window.__ct.S.meta.ccUser || '', cfg: window.__ct.S.meta.cfg || 0 }));
    await d.page.click('#wsite [data-site="lichess"]');
    check('welcome lichess: the field says which site', /Your Lichess username/.test(await d.page.textContent('#ccul')));
    await d.page.fill('#ccu', 'newfreind_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(2500);
    const msg = await d.page.textContent('#ccmsg');
    check('welcome lichess: a wrong name is refused by name', /No Lichess player called newfreind_demo\./.test(msg) && !(await meta()).li && await d.page.isEnabled('#ccgo'), msg);
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(2500);
    const got = await meta();
    check('welcome lichess: the name and the site are kept, no Chess.com name', got.li === 'newfriend_demo' && got.source === 'lichess' && !got.cc && got.cfg > 0, JSON.stringify(got));
    const other = d.errs.list.filter(e => !/Failed to load resource/.test(e));
    check('welcome lichess: no errors', other.length === 0, other.join(' | '));
    await d.close();
  });

  // no name at all: the day has no game in it, nothing asks for one, and it lasts over a reload
  await run('no online', async () => {
    const d = await device();
    await d.page.click('#ccno'); await d.page.waitForTimeout(1500);
    const meta = await d.page.evaluate(() => ({ noSite: window.__ct.S.meta.noSite, rating: window.__ct.S.meta.selfRating, hours: window.__ct.S.meta.dayHours }));
    check('no online: in at a beginner\'s 600 with no name', meta.noSite === true && meta.rating === 600 && meta.hours === 1, JSON.stringify(meta));
    const today = await d.page.innerText('#view');
    check('no online: Today has two learning steps and no game', /Learn 1/.test(today) && /Learn 2/.test(today) && !/game/i.test(today), today.replace(/\n+/g, ' | '));
    await d.go('games', 900);
    check('no online: Games does not ask for an import', !(await d.page.$('#gimport')) && /You play no games online/.test(await d.page.innerText('#view')));
    await d.go('train', 900);
    const learn = await d.page.textContent('#view');
    check('no online: Learn does not ask for an import', !/Import games first/.test(learn) && !/Everything here starts from them/.test(learn), learn.slice(0, 200));
    check('no online: no errors', d.errs.list.length === 0, d.errs.list.join(' | '));
    await d.close();
  });

  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await newuser({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
