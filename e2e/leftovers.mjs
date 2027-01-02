// Small fixes of 2026-12-22.
// 1. Offline after the first visit (js/warm.js): a new install opens once, the page fetches what the core pages need, and with the server gone
//    and the network off Today, Openings, Games, Learn, the board and the puzzles still work, engine and pieces included; nothing is fetched twice.
// 2. Hebrew: a lesson's source line says "נגד" between the two players, each name isolated; "Not saved: ... Use Copy instead." is Hebrew.
// 3. Toasts (js/keepoff.js): the "Saved" line never covers a board; the XP toast never covers a title or a button of an end card.
// 4. A Structure of the week day begun before midnight and ended after it counts for the day it was begun.
// 5. A lesson step he leaves while his move is still being judged says nothing on the step he went to, and makes no page error.
// 6. The coach stays inside an end card, however short the card is, and what follows keeps its full width.
import { readFileSync } from 'node:fs';
import { serve } from './serve.mjs';
import { launch, errors, shot, openApp } from './helpers.mjs';

export async function leftovers({ browser }) {
  const fails = [];
  const check = (what, ok, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${ok || !detail ? '' : '  <= ' + String(detail).slice(0, 300)}`); if (!ok) fails.push(what); };
  const only = process.env.CT_ONLY;
  const want = name => !only || name.startsWith(only) || only.startsWith(name);
  if (want('offline')) await offline({ browser, check });
  if (want('hebrew')) await withServer(url => hebrew({ browser, check, url }));
  if (want('toasts')) await withServer(url => toasts({ browser, check, url }));
  if (want('badanswer')) await withServer(url => badAnswer({ browser, check, url }));
  if (want('midnight')) await withServer(url => midnight({ browser, check, url }));
  if (want('leave')) await withServer(url => leave({ browser, check, url }));
  if (want('mascot')) await withServer(url => mascot({ browser, check, url }));
  console.log(fails.length ? `\nleftovers: ${fails.length} FAILED\n  ` + fails.join('\n  ') : '\nleftovers: all passed');
  return fails.length;
}

async function offline({ browser, check }) {
  console.log('offline after the first visit');
  const srv = await serve(); // its own server: it is closed to cut the network
  const asked = []; srv.server.on('request', r => asked.push(r.url.split('?')[0]));
  const { page, ctx, close } = await launch({ phone: true, baseURL: srv.url, browser, sw: 'allow' });
  const errs = errors(page);
  const ready = () => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
  const WANT = ['data/puzzles.json', 'data/lessons2.json', 'data/positional.json', 'data/opening-lines.json', 'lib/cm-assets/pieces/club-classic.svg',
    'lib/cm-assets/pieces/club.svg', 'img/boards/club.webp', 'img/mascot/happy.webp', 'sounds/club/move.wav', 'engine/sf19-lite-mt.wasm',
    'engine/stockfish-19-lite-single.js', 'engine/stockfish-19-lite-single.wasm'];
  const missing = () => page.evaluate(async list => { const out = []; for (const u of list) if (!await caches.match(u, { ignoreSearch: true })) out.push(u); return out; }, WANT);
  try {
    await page.goto('/?dev#today'); await ready(); // one visit, nothing else
    let left = WANT;
    for (let i = 0; i < 90 && left.length; i++) { await page.waitForTimeout(1000); left = await missing(); }
    check('after the first visit alone, everything the core pages need is kept', !left.length, left.join(' '));
    await page.reload(); await ready();
    await page.waitForTimeout(4000); asked.length = 0; await page.waitForTimeout(12000);
    const again = asked.filter(u => WANT.some(w => u.endsWith('/' + w)));
    check('a later start fetches none of them again', !again.length, again.join(' '));

    await srv.close(); await ctx.setOffline(true);
    errs.clear();
    await page.reload(); await ready();
    check('offline: Today opens', await page.evaluate(() => !!document.querySelector('#view h1, #view .hero')));
    const go = async (hash, wait = 1500) => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(wait); };
    for (const h of ['openings', 'games', 'train']) { await go(h); check(`offline: ${h} opens`, await page.evaluate(() => document.querySelector('#view').children.length > 0 && !document.querySelector('.banner.stop'))); }
    // a board with pieces: every <use> on it points at a symbol that is in the page
    const pieces = () => page.evaluate(() => { const u = [...document.querySelectorAll('#view .cm-chessboard .pieces use, body .cm-chessboard .pieces use')]; return { n: u.length, ok: u.every(x => document.getElementById((x.getAttribute('href') || '').replace(/^.*#/, ''))) }; });
    await go('analysis', 2500);
    const a = await pieces();
    check('offline: the board screen draws its pieces', a.n >= 32 && a.ok, JSON.stringify(a));
    const ev = await page.waitForFunction(() => /\d|M/.test(document.querySelector('#evt')?.textContent || ''), null, { timeout: 30000 }).then(() => true, () => false);
    check('offline: the engine evaluates the position', ev, await page.evaluate(() => document.querySelector('#evt')?.textContent));
    await shot(page, 'leftovers-offline-board');
    await go('calc', 4000);
    const p = await pieces();
    check('offline: a puzzle opens on its board', p.n > 2 && p.ok && await page.evaluate(() => !document.querySelector('#pzfail')), JSON.stringify(p));
    await shot(page, 'leftovers-offline-puzzle');
    const real = errs.list.filter(e => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION/.test(e));
    check('offline: no page errors', !real.length, real.slice(0, 3).join(' | '));
  } catch (e) { check('offline: run finished', false, e.stack || e); }
  await close(); await srv.close().catch(() => {});
}

// one bad answer from the server for a file of the app: it still starts, with no tap
async function badAnswer({ browser, check, url }) {
  console.log('one failed file at the start');
  for (const f of ['js/app.js', 'js/roast.js', 'RightClickAnnotator.js']) {
    const { page, close } = await launch({ phone: true, baseURL: url, browser });
    let n = 0;
    await page.route(u => u.pathname.endsWith(f), r => (n++ ? r.continue() : r.fulfill({ status: 503, body: '' })));
    await page.goto('/?dev#today');
    const ok = await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 20000 }).then(() => true, () => false);
    check(`${f} answered 503 once: the app starts by itself`, ok && n > 1, `asked ${n} times`);
    await close();
  }
  const { page, close } = await launch({ phone: true, baseURL: url, browser });
  let n = 0;
  await page.route(u => u.pathname.endsWith('js/app.js'), r => { n++; return r.fulfill({ status: 503, body: '' }); });
  await page.goto('/?dev#today'); await page.waitForTimeout(12000);
  check('js/app.js keeps failing: one reload, then the card with Try again', n <= 4 && await page.evaluate(() => !!document.querySelector('#stuckcard button')), `asked ${n} times`);
  await close();
}

async function withServer(fn) { const srv = await serve(); try { await fn(srv.url); } finally { await srv.close(); } }

async function hebrew({ browser, check, url }) {
  console.log('Hebrew: lesson source lines and the save error');
  for (const phone of [true, false]) {
    const tag = phone ? 'phone' : 'computer';
    const { page, close } = await launch({ phone, lang: 'he', baseURL: url, browser });
    const errs = errors(page);
    // the source line as it reads, and the names in it: each name in its own isolate, "vs" as a Hebrew word between them
    const read = sel => page.evaluate(s => { const el = document.querySelector(s); return el && { text: el.textContent.replace(/[\u2066-\u2069]/g, ''), names: [...el.querySelectorAll('bdi[data-notr]')].map(b => b.textContent) }; }, sel);
    const good = l => !!l && /\S נגד \S/.test(l.text) && !/\bvs\b/.test(l.text) && l.names.length === 2 && l.names.every(n => !/\bvs\b|\d/.test(n));
    try {
      // the threat lesson (srcLine2): its eight positions are shuffled, so look for one from a master game
      let line = null;
      for (let t = 0; t < 12 && !line?.names.length; t++) {
        await openApp(page, 'lesson-threats', { wait: 500 });
        await page.click('#start'); await page.waitForTimeout(900);
        line = await read('#view .topbar small');
        if (!line?.names.length) await page.goto('about:blank');
      }
      check(`${tag}: a threat lesson's source line says נגד, the names isolated`, good(line), JSON.stringify(line));
      await shot(page, `leftovers-he-source-${tag}`);
      // a lesson from games: its example on the intro, and the line over a graded position (both picked at random: look until a master game is each)
      // (the example is from a master game, from one of the owner's games, which names only the opponent, or from a known opening or a real game, which
      // name nobody)
      let ex = null, mine = null, pos = null;
      for (let t = 0; t < 30 && !(ex && pos); t++) {
        await page.goto('about:blank'); await openApp(page, 'lesson-storms', { wait: 900 });
        const e = await read('#view .helpbox b'), yours = /מהמשחק שלך/.test(e?.text || '');
        if (yours) mine = e;
        else if (!ex && /מתוך/.test(e?.text || '') && !/פתיחה מוכרת/.test(e.text)) { ex = e; await shot(page, `leftovers-he-example-${tag}`); }
        await page.click('#start'); await page.waitForTimeout(700);
        const top = await read('#view .topbar small');
        if (!pos && top?.names.length) { pos = { top, prompt: await read('#view .panel .prompt + .note') }; await shot(page, `leftovers-he-game-${tag}`); }
      }
      check(`${tag}: a lesson's example names its master game with נגד`, good(ex), JSON.stringify(ex));
      check(`${tag}: its position line and top bar say נגד too`, !!pos && good(pos.top) && good(pos.prompt), JSON.stringify(pos));
      if (mine) check(`${tag}: an example from the owner's game says נגד too, the opponent's name isolated`, /\S נגד \S/.test(mine.text) && !/\bvs\b/.test(mine.text) && mine.names.length === 1, JSON.stringify(mine));
      // saving a backup fails (a browser that blocks downloads): the message is Hebrew, the error's own code stays as it is
      await page.goto('about:blank'); await openApp(page, 'settings-data', { wait: 800 });
      await page.evaluate(() => { URL.createObjectURL = () => { const e = new Error('blocked'); e.code = 'SecurityError'; throw e; }; });
      await page.click('#exp'); await page.waitForTimeout(600);
      const msg = await page.evaluate(() => document.querySelector('#emsg')?.textContent.replace(/[\u2066-\u2069]/g, ''));
      check(`${tag}: "Not saved ... Use Copy instead." is in Hebrew`, msg === 'לא נשמר: SecurityError. תשתמש במקום זה ב״העתק גיבוי״.', msg);
      await shot(page, `leftovers-he-notsaved-${tag}`);
      check(`${tag}: Hebrew, no page errors`, !errs.list.length, errs.list.slice(0, 3).join(' | '));
    } catch (e) { check(`${tag}: Hebrew run finished`, false, e.stack || e); }
    await close();
  }
}

// what of `sel` the element `toast` lies over (nothing: []), and whether it is shown inside the screen
const over = (page, toast, sel) => page.evaluate(async ([toast, sel]) => {
  const t = document.querySelector(toast);
  if (!t) return { shown: false, over: [] };
  await Promise.all(t.getAnimations().map(a => a.finished.catch(() => {}))); // where it stands, not where it slides in from
  const a = t.getBoundingClientRect(), shown = a.width > 0 && a.height > 0 && getComputedStyle(t).visibility !== 'hidden' && a.left >= 0 && a.right <= innerWidth + 1 && a.top >= 0 && a.bottom <= innerHeight + 1;
  const list = [...document.querySelectorAll(sel)].filter(e => { const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 1 && getComputedStyle(e).visibility !== 'hidden' && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1; });
  return { shown, at: [Math.round(a.left), Math.round(a.top), Math.round(a.width), Math.round(a.height)], over: list.map(e => `${e.tagName}.${e.className} ${e.textContent.trim().slice(0, 30)}`) };
}, [toast, sel]);

const SIZES = [['phone', { phone: true }, null], ['computer', {}, null], ['wide', { wide: true }, null], ['landscape', { phone: true }, { width: 844, height: 390 }]];

async function toasts({ browser, check, url }) {
  console.log('toasts keep off the board, the titles and the buttons');
  for (const lang of ['en', 'he']) for (const [dev, opts, size] of SIZES) {
    if (process.env.CT_ONLY?.includes('-') && !`toasts-${dev}-${lang}`.startsWith(process.env.CT_ONLY)) continue;
    const tag = `${dev} ${lang}`;
    const { page, close } = await launch({ ...opts, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      if (size) await page.setViewportSize(size);
      // the save line on pages with a board
      const saved = async (name, shotName) => {
        await page.waitForSelector('#view .board .cm-chessboard', { timeout: 20000 }); await page.waitForTimeout(900);
        const put = async (cls, t) => { await page.evaluate(([c, x]) => { const el = document.getElementById('savestate'); el.dataset.t = ''; el.className = c; el.textContent = x; }, [cls, t]); await page.waitForTimeout(250); return over(page, '#savestate', '#view .board, #view .seeboard'); };
        // in a session a normal save says nothing (it lay on the words under the board); a failed one shows, and covers no board
        const quiet = await put('savestate ok', 'Saved'); check(`${tag}: "Saved" stays out of a session (${name})`, !quiet.shown, JSON.stringify(quiet));
        const r = await put('savestate bad', 'Not signed in: nothing is saved.');
        check(`${tag}: a failed save shows and covers no board (${name})`, r.shown && !r.over.length, JSON.stringify(r));
        if (shotName) await shot(page, `leftovers-toast-${shotName}-${dev}-${lang}`);
      };
      await openApp(page, 'slow', { wait: 1500 });
      await saved('slow puzzles', 'slow');
      await page.goto('about:blank'); await openApp(page, 'analysis', { wait: 1200 }); await saved('analysis board');
      await page.goto('about:blank'); await openApp(page, 'lesson-threats', { wait: 1200 }); await page.click('#start'); await saved('a lesson');
      // the XP toast on the coach game's end card (resign the game), then on a drill's end card
      const TITLES = '#view .topbar .tt > *, #view h1, #view h2, #view h3, #view .prompt, #view button, .actions, .tabs a';
      await page.goto('about:blank'); await openApp(page, 'play', { wait: 900 });
      await page.click('#go'); await page.waitForFunction(() => !!document.querySelector('#resign'), null, { timeout: 30000 }); await page.waitForTimeout(1200);
      await page.click('#resign'); await page.click('#resign'); await page.waitForTimeout(350);
      let r = await over(page, '.xptoast', TITLES);
      check(`${tag}: the XP toast covers no title or button (a coach game's end)`, r.shown && !r.over.length, JSON.stringify(r));
      await shot(page, `leftovers-toast-coach-${dev}-${lang}`);
      // as a session does it: the XP is counted on the session's screen (its top bar places the toast), then the end card is drawn
      await page.goto('about:blank'); await openApp(page, 'lesson-threats', { wait: 1200 });
      await page.evaluate(() => { window.__ct.addXP(20, 'lesson'); window.__ct.resultScreen('Threats', 'lessons', 'You won', '<p>8 of 8 right.</p>', '<button type="button">Done</button>'); });
      await page.waitForTimeout(350);
      r = await over(page, '.xptoast', TITLES);
      check(`${tag}: the XP toast covers no title or button (an end card)`, r.shown && !r.over.length, JSON.stringify(r));
      await shot(page, `leftovers-toast-end-${dev}-${lang}`);
      check(`${tag}: toasts, no page errors`, !errs.list.length, errs.list.slice(0, 3).join(' | '));
    } catch (e) { check(`${tag}: toasts run finished`, false, e.message); }
    await close();
  }
}

async function midnight({ browser, check, url }) {
  console.log('a structure day over midnight');
  const steps = JSON.parse(readFileSync(new URL('../data/struct-sicilian.json', import.meta.url), 'utf8')).day1.steps;
  const { page, close } = await launch({ phone: true, baseURL: url, browser });
  const errs = errors(page);
  try {
    await page.clock.setFixedTime(new Date(2027, 0, 10, 23, 58));
    await openApp(page, 'structure-d1', { wait: 1500 });
    for (let k = 0; k < steps.length; k++) {
      if (k === 2) {   // midnight passes on the way, and the app is reloaded: the day goes on where it was
        await page.clock.setFixedTime(new Date(2027, 0, 11, 0, 4));
        await page.reload(); await page.waitForFunction(() => window.__ct?.step, null, { timeout: 60000 });
        const at = await page.evaluate(() => `${__ct.step.t}|${__ct.step.fen || ''}|${__ct.step.title || ''}`);
        check('reloaded after midnight: still on step 3', at === `${steps[2].t}|${steps[2].fen || ''}|${steps[2].title || ''}`, at);
      }
      await page.waitForFunction(() => !!__ct.step);
      const s = await page.evaluate(() => { const x = __ct.step; return { t: x.t, right: x.options?.findIndex(o => o.ok), accept: x.accept }; });
      if (s.t === 'pick') await page.click(`#qopts [data-k="${s.right}"]`);
      if (s.t === 'find') await page.evaluate(san => { const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.san === san || x.from + x.to === san); tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to }); }, s.accept[0]);
      await page.waitForFunction(() => !document.querySelector('#cnext').disabled, null, { timeout: 30000 });
      await page.click('#cnext'); await page.waitForTimeout(350);
    }
    await page.waitForSelector('#view .actions #back', { timeout: 20000 });
    const st = await page.evaluate(() => ({ s: __ct.S.meta.struct.sicilian, today: __ct.localDate() }));
    check('day 1 counts for the date it was started on', st.today === '2027-01-11' && st.s.d1 === '2027-01-10' && st.s.last === '2027-01-10', JSON.stringify(st));
    const task = await page.evaluate(async () => (await import('/js/struct.js')).structTask(__ct.S.meta, {}, __ct.localDate()));
    check("the new date still has its own day in Today's plan", task?.kind === 'day' && task.day === 2, JSON.stringify(task));
    check('midnight: no page errors', !errs.list.length, errs.list.slice(0, 3).join(' | '));
  } catch (e) { check('midnight run finished', false, e.message); }
  await close();
}

async function leave({ browser, check, url }) {
  console.log('a lesson step left while the move is judged');
  const { page, close } = await launch({ phone: true, baseURL: url, browser });
  const errs = errors(page);
  try {
    await openApp(page, 'today', { wait: 1500 });
    // a lesson of three steps: an idea with no board, a move to find, a question with no board
    const id = await page.evaluate(async () => {
      const { LESSONS } = await import('/js/lessons.js'), L = LESSONS.find(x => x.kind === 'course' && !x.build);
      L.steps = [{ t: 'show', title: 'One', text: ['An idea.'] },
        { t: 'find', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', accept: ['Bc4'], why: 'It aims at f7.' },
        { t: 'pick', q: 'Which?', options: [{ t: 'This', ok: true, why: 'Yes.' }, { t: 'That', why: 'No.' }] }];
      location.hash = '#lesson-' + L.id; return L.id;
    });
    await page.waitForFunction(() => window.__ct.step?.title === 'One', null, { timeout: 20000 });
    for (const uci of ['h2h4', 'f1b5', 'b1c3']) {   // a bad move, two good ones that are not the lesson's: every verdict has its own words
      await page.click('#cnext'); await page.waitForFunction(() => window.__ct.step.t === 'find' && !!document.querySelector('#b'));
      await page.waitForTimeout(500);
      await page.evaluate(u => { window.__tb.handle({ type: 'validateMoveInput', squareFrom: u.slice(0, 2), squareTo: u.slice(2) }); document.querySelector('#cprev').click(); }, uci);
      await page.waitForTimeout(6000);
      const r = await page.evaluate(() => ({ title: window.__ct.step.title, msg: !!document.querySelector('#msg'), next: !document.querySelector('#cnext').disabled }));
      check(`${id} ${uci}: still on the step he went to`, r.title === 'One' && !r.msg && r.next, JSON.stringify(r));
    }
    check('leave: no page errors', !errs.list.length, errs.list.slice(0, 3).join(' | '));
  } catch (e) { check('leave run finished', false, e.message); }
  await close();
}

async function mascot({ browser, check, url }) {
  console.log('the coach on end cards');
  const long = '<p>Each answer comes back on a schedule until you know it. New surprises are added when you import games.</p>';
  for (const lang of ['en', 'he']) for (const [dev, opts] of [['phone', { phone: true }], ['computer', {}], ['wide', { wide: true }]]) {
    const { page, close } = await launch({ ...opts, lang, baseURL: url, browser });
    const errs = errors(page), bad = [];
    try {
      await openApp(page, 'today');
      for (const [name, head, body] of [['no text', 'Done', ''], ['one line', '8 of 8 solved', '<p>Well done.</p>'], ['long', '12 of 14 right first time', long]]) {
        await page.evaluate(([h, b]) => window.__ct.resultScreen('Test drill', 'today', h, b, '<button type="button">Done</button>'), [head, body]);
        await page.waitForTimeout(250);
        const r = await page.evaluate(() => {
          const f = document.querySelector('#view .coachfig.endfig').getBoundingClientRect(), h = document.querySelector('#view .hero').getBoundingClientRect(), a = document.querySelector('#view .actions').getBoundingClientRect();
          return { inside: f.width > 0 && f.top >= h.top && f.bottom <= h.bottom + 0.5 && f.left >= h.left && f.right <= h.right, under: a.top >= f.bottom - 0.5, narrowed: a.width < h.width - 1, out: Math.round(f.bottom - h.bottom) };
        });
        if (!r.inside || !r.under || r.narrowed) bad.push(`${name}: ${JSON.stringify(r)}`);
        if (name === 'no text') await shot(page, `leftovers-mascot-${dev}-${lang}`);
      }
      check(`${dev} ${lang}: the coach stays inside the end card and the buttons keep their width`, !bad.length, bad.join(' | '));
      check(`${dev} ${lang}: mascot, no page errors`, !errs.list.length, errs.list.slice(0, 3).join(' | '));
    } catch (e) { check(`${dev} ${lang}: mascot run finished`, false, e.message); }
    await close();
  }
}
