// Small fixes of 2026-12-22.
// 1. Offline after the first visit (js/warm.js): a new install opens once, the page fetches what the core pages need, and with the server gone
//    and the network off Today, Openings, Games, Learn, the board and the puzzles still work, engine and pieces included; nothing is fetched twice.
// 2. Hebrew: a lesson's source line says "נגד" between the two players, each name isolated; "Not saved: ... Use Copy instead." is Hebrew.
import { serve } from './serve.mjs';
import { launch, errors, shot, openApp } from './helpers.mjs';

export async function leftovers({ browser }) {
  const fails = [];
  const check = (what, ok, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${ok || !detail ? '' : '  <= ' + String(detail).slice(0, 300)}`); if (!ok) fails.push(what); };
  const only = process.env.CT_ONLY;
  const want = name => !only || name.startsWith(only) || only.startsWith(name);
  if (want('offline')) await offline({ browser, check });
  if (want('hebrew')) await withServer(url => hebrew({ browser, check, url }));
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
      let ex = null, pos = null;
      for (let t = 0; t < 16 && !(ex && pos); t++) {
        await page.goto('about:blank'); await openApp(page, 'lesson-outposts', { wait: 900 });
        const e = await read('#view .helpbox b');
        if (!ex && /מתוך/.test(e?.text || '')) { ex = e; await shot(page, `leftovers-he-example-${tag}`); }
        await page.click('#start'); await page.waitForTimeout(700);
        const top = await read('#view .topbar small');
        if (!pos && top?.names.length) { pos = { top, prompt: await read('#view .panel .prompt') }; await shot(page, `leftovers-he-game-${tag}`); }
      }
      check(`${tag}: a lesson's example names its master game with נגד`, good(ex), JSON.stringify(ex));
      check(`${tag}: its position line and top bar say נגד too`, !!pos && good(pos.top) && good(pos.prompt), JSON.stringify(pos));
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
