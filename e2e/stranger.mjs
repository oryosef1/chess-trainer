// A stranger (docs/specs/2026-12-19-new-users.md section 0): a fresh profile with no config (?dev&fresh), then a made-up Chess.com username.
// He has no trees of his own, so he has the starter repertoire's three (docs/specs/2026-12-22-starter-repertoire.md; e2e/starter.mjs tests it).
// On a phone and a computer, in English and Hebrew: Today is the welcome card with the username form and the backup file (the first run is
// not built yet); a bad name is refused in his language; a good one is kept, the profile gets its config with the defaults (no trees of
// his own, no seed, rapid, no game rules) and Today is his plan; every route opens with no page or console error and no sideways scroll on
// the phone (on the phone also before the name is given); no screen shows the claude.ai version's texts; and the app never asks for Or's
// or Bini's seed files (data/games-seed*.json). Outside the app the network is mocked: Chess.com knows the made-up player and has no games
// for him, Lichess answers nothing.
//   CT_E2E=stranger npm run e2e      (shots: e2e/shots/stranger-welcome-*.png, stranger-today-*.png)
import { chromium } from 'playwright';
import { launch, errors, noHorizontalScroll, ROUTES, shot } from './helpers.mjs';

const NAME = 'bob_tester123';
const ROUTES_ALL = [...ROUTES, 'prep'];
const LEGACY_TEXT = /Claude|Ask Or\b|oryosef2030|bi-p\b/;
const json = body => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });

export async function stranger({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const tag = `${phone ? 'phone' : 'computer'}-${lang}`;
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page), seeds = [], api = [];
    page.on('request', r => { if (/\/data\/games-seed/.test(r.url())) seeds.push(r.url()); });
    await ctx.route('https://api.chess.com/**', r => {
      const u = r.request().url(); api.push(u);
      if (/\/pub\/player\/[^/]+$/.test(u)) return r.fulfill(json({ username: NAME, status: 'basic' }));
      if (/\/games\/archives$/.test(u)) return r.fulfill(json({ archives: [] }));
      if (/\/stats$/.test(u)) return r.fulfill(json({}));
      return r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' });
    });
    await ctx.route('https://lichess.org/**', r => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }));
    const walk = async (pass, scroll) => {
      let bad = 0;
      for (const r of ROUTES_ALL) {
        errs.clear();
        await page.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(r === 'today' ? 1500 : 900);
        const msgs = [...errs.list];
        if (scroll) { const s = await noHorizontalScroll(page); if (!s.ok) msgs.push(`horizontal scroll ${s.scrollWidth}>${s.clientWidth}`); }
        const txt = await page.evaluate(() => document.body.innerText);
        const old = LEGACY_TEXT.exec(txt); if (old) msgs.push(`a legacy text: "${txt.slice(Math.max(0, old.index - 40), old.index + 40).replace(/\s+/g, ' ')}"`);
        if (msgs.length) { bad++; console.log(`  ${tag} ${pass} #${r}: ${[...new Set(msgs)].join(' | ')}`); }
      }
      check(`${tag} ${pass}: every route (${ROUTES_ALL.length}) without errors${scroll ? ', sideways scroll' : ''} or legacy texts`, bad === 0, `${bad} failing`);
    };
    try {
      await page.goto(`${url}/?dev&fresh#today`);
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      await page.waitForTimeout(1200);
      const st = () => page.evaluate(() => { const S = window.__ct.S; return { welcome: !!document.querySelector('#welcome'), form: !!document.querySelector('#welcome #ccu'), backup: !!document.querySelector('#welcome #bkin input[type=file]'), plan: !!document.querySelector('#view .todaygrid') && !!document.querySelector('#view [data-block], #view .hero.next'), user: S.meta.ccUser || '', cfg: S.meta.cfg || 0, rep: S.meta.rep || null, trees: window.__ct.allTrees().length, seed: S.seedCount, games: S.games.length, mode: S.meta.games || 'rapid', rules: !!S.meta.rules, rating: S.meta.selfRating || 0, hash: location.hash, h2: (document.querySelector('#welcome h2') || {}).textContent || '' }; });
      const w = await st();
      check(`${tag}: Today is the welcome card with the username form and a backup file's input; no config, no picks of his own (the three starter trees), no seed games`, w.welcome && w.form && w.backup && !w.user && !w.cfg && !w.rep && w.trees === 3 && w.seed === 0 && w.games === 0, JSON.stringify(w));
      check(`${tag}: the welcome is in ${lang === 'he' ? 'Hebrew' : 'English'}`, lang === 'he' ? /[֐-׿]/.test(w.h2) : w.h2 === 'Welcome to Chess trainer', w.h2);
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `stranger-welcome-${tag}`);
      if (phone) await walk('no username', true);
      await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(1200);
      await page.fill('#ccu', 'x y'); await page.click('#ccgo'); await page.waitForTimeout(300);
      const refused = (await page.textContent('#ccmsg')).trim();
      check(`${tag}: a name that cannot be a Chess.com username is refused, in ${lang === 'he' ? 'Hebrew' : 'English'}`, refused.length > 0 && !(await st()).user && (lang === 'he' ? /[֐-׿]/.test(refused) && !/[A-Za-z]{4}/.test(refused.replace(/Chess\.com/g, '')) : /^Type your username/.test(refused)), refused);
      await page.fill('#ccu', NAME); await page.fill('#ccr', '1350'); await page.click('#ccgo'); await page.waitForTimeout(1500);
      const a = await st();
      check(`${tag}: his name and rating are kept; his config has the defaults (rapid, no rules, no picks of his own, no seed) and the starter trees; Today is his plan`, a.user === NAME && a.rating === 1350 && a.hash === '#today' && a.cfg === 1 && JSON.stringify(a.rep) === '{}' && a.trees === 3 && a.seed === 0 && a.mode === 'rapid' && !a.rules && !a.welcome && a.plan, JSON.stringify(a));
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `stranger-today-${tag}`);
      await walk('with a username', phone);
      await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(1500);
      const t = await st();
      check(`${tag}: Today is still his plan after every route`, !t.welcome && t.plan, JSON.stringify(t));
      check(`${tag}: no request for a seed file`, seeds.length === 0, seeds.join(' '));
      check(`${tag}: nothing asked Chess.com for Or's or Bini's games`, !api.some(u => /oryosef2030|bi-p/.test(u)), api.join(' '));
    } catch (e) { check(`${tag}: the walk ran`, false, e.message.split('\n')[0]); }
    await close();
  }
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await stranger({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
