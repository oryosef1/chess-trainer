// A new account's first days (?dev&fresh: no config, no games). The sites are mocked: no request leaves the machine.
//   CT_E2E=newuser npm run e2e
import { chromium } from 'playwright';
import { launch, errors } from './helpers.mjs';

export async function newuser({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  // one device with an empty account; chess: (the request's url) -> { status, body }
  const device = async (chess = () => ({ status: 404 }), query = 'dev&fresh') => {
    const { page, ctx, close } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page), api = [];
    await ctx.route('https://api.chess.com/**', r => {
      const u = r.request().url(); api.push(u);
      const a = chess(u);
      return r.fulfill({ status: a.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: a.body || '' });
    });
    await ctx.route('https://lichess.org/**', r => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }));
    const go = async (h, ms = 900) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(ms); };
    await page.goto(`${url}/?${query}#today`);
    await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
    await page.waitForTimeout(1000);
    return { page, errs, api, go, close };
  };
  const run = async (what, f) => { try { await f(); } catch (e) { check(`${what}: ran`, false, e.message.split('\n')[0]); } };

  // no rating given and no games yet: the puzzle rating is a guess, and it moves to his level as soon as there is one
  await run('rating', async () => {
    const d = await device();
    await d.page.fill('#ccu', 'newfriend_demo'); await d.page.click('#ccgo'); await d.page.waitForTimeout(1500);
    const read = async () => { await d.go('today', 500); await d.go('me-ratings'); return d.page.textContent('#me-ratings'); };
    const before = await read();
    await d.page.evaluate(() => { window.__ct.S.meta.selfRating = 1000; });
    const after = await read();
    check('rating: 1500 with nothing to go on, then his level', /1500\D*puzzles/.test(before) && /1000\D*puzzles\D*1000\D*calculation/.test(after), JSON.stringify({ before, after }));
    await d.page.evaluate(() => { window.__ct.S.meta.puz.games = 3; window.__ct.S.meta.selfRating = 1200; });
    check('rating: a puzzle rating he has played for stays', /1000\D*puzzles\D*1200\D*calculation/.test(await read()), await read());
    check('rating: no errors', d.errs.list.length === 0, d.errs.list.join(' | '));
    await d.close();
  });

  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await newuser({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
