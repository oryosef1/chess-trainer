// Small fixes of 2026-12-22.
// 1. Offline after the first visit (js/warm.js): a new install opens once, the page fetches what the core pages need, and with the server gone
//    and the network off Today, Openings, Games, Learn, the board and the puzzles still work, engine and pieces included; nothing is fetched twice.
import { serve } from './serve.mjs';
import { launch, errors, shot } from './helpers.mjs';

export async function leftovers({ browser }) {
  const fails = [];
  const check = (what, ok, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${ok || !detail ? '' : '  <= ' + String(detail).slice(0, 300)}`); if (!ok) fails.push(what); };
  const only = process.env.CT_ONLY;
  if (!only || 'offline'.startsWith(only)) await offline({ browser, check });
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
