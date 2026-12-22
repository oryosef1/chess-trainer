// The Human opponent (docs/specs/2026-12-19-human-bot.md): on the phone, a game played on from move 20 of a real game against "Human 1500" for 5 moves with
// no page or console error, the replies coming from Maia (the worker is asked once per reply), and the choice kept for sparring and prep (English and Hebrew).
// Needs CT_BACKUP (a game to play on from).
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const mv = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);

export async function human({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const rows = [], fails = [];
  const check = (name, ok, info = '') => { rows.push({ check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 120) }); if (!ok) fails.push(`${name}: ${info}`); };
  if (!backup) { console.log('CT_BACKUP not found: the Human e2e needs a game to play on from'); return 1; }
  for (const lang of ['en', 'he']) {
    const { ctx, page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    await ctx.addInitScript(() => { window.__maia = { probs: 0, load: 0 }; const p = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...r) { try { if (m && m.op === 'probs') window.__maia.probs++; if (m && m.op === 'load') window.__maia.load++; } catch (e) { /* none */ } return p.call(this, m, ...r); }; });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      if (lang === 'en') {
        const rid = await page.evaluate(() => window.__ct.S.games.find(g => g.uci.length > 40 && g.color === 'w').rid);
        await go(page, 'game-' + rid + '-20', 3000);
        await page.evaluate(() => document.querySelector('#playhere').click());
        await page.waitForFunction(() => document.body.dataset.poReady === '1', null, { timeout: 90000 });
        const nChips = (await page.$$('[data-lv^="h"]')).length;
        check('H1 the Human chips are on the play-out screen (five ratings)', nChips === 5, nChips);
        await page.evaluate(() => document.querySelector('[data-lv="h1500"]').click());
        check('H2 Human 1500 is chosen', await page.evaluate(() => document.querySelector('[data-lv="h1500"]').classList.contains('on') && window.__ct.S.meta.oppLevel === 'h1500'), await page.evaluate(() => window.__ct.S.meta.oppLevel));
        let played = 0, tries = 0; const t0 = Date.now(), times = [];
        while (played < 5 && tries < 14) {
          tries++;
          const fen = await page.evaluate(() => window.__tb.fen());
          // his move: the engine's own best (a calm player's move that the check will not take back)
          const pick = await page.evaluate(async f => { const E = await import('./js/engine.js'); const r = await E.search(f, { nodes: 20000, multipv: 1 }); const u = r && r.l && r.l[0] && r.l[0].pv[0]; return u ? u.slice(0, 2) + ',' + u.slice(2, 4) : null; }, fen);
          if (!pick) break;
          const nPlies = () => { const t = (document.querySelector('#pmoves')?.textContent || '').trim(); return /^Your move|^המסע/.test(t) || !t ? 0 : t.split(/\s+/).filter(w => !/^\d+\.+$/.test(w)).map(w => w.replace(/^\d+\.+/, '')).filter(Boolean).length; };
          const before = await page.evaluate(nPlies);
          const t1 = Date.now(); const [a, b] = pick.split(',');
          await mv(page, a, b);
          const ok = await page.waitForFunction(([n, f]) => document.body.dataset.poReady === '1' && eval('(' + f + ')')() >= n + 2, [before, nPlies.toString()], { timeout: 45000 }).then(() => true).catch(() => false);
          if (ok) { played++; times.push(Date.now() - t1); } else await sleep(page, 500);
        }
        check('H3 five moves played against Human 1500, each answered', played === 5, `${played} in ${tries} tries`);
        const m = await page.evaluate(() => window.__maia);
        check('H4 Maia answered every reply (one request each, in the worker)', m.probs >= 5, JSON.stringify(m));
        check('H5 no page or console error', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
        const text = await page.evaluate(() => document.querySelector('#pmoves')?.textContent || '');
        console.log(`      Human 1500: ${played} moves in ${((Date.now() - t0) / 1000).toFixed(1)} s (my move to his reply: ${times.map(t => (t / 1000).toFixed(1)).join(', ')} s); ${text.slice(0, 90)}`);
        await go(page, 'spar', 1500);
        check('H6 the spar picker offers "Like a human" after the book', !!(await page.$('.sparopp [data-opp="human"]')));
        await page.evaluate(() => document.querySelector('.sparopp [data-opp="human"]').click());
        check('H7 the choice is kept (S.meta.sparOpp)', await page.evaluate(() => window.__ct.S.meta.sparOpp === 'human'));
        // the net cannot be had (offline): said on the screen, this move from the engine, and the next move asks again
        const playOn = async () => { await go(page, 'game-' + rid + '-20', 2500); await page.evaluate(() => document.querySelector('#playhere').click()); await page.waitForFunction(() => document.body.dataset.poReady === '1', null, { timeout: 90000 }); };
        const ownMove = async () => { const fen = await page.evaluate(() => window.__tb.fen()); const pk = await page.evaluate(async f => { const E = await import('./js/engine.js'); const r = await E.search(f, { nodes: 20000, multipv: 1 }); const u = r && r.l && r.l[0] && r.l[0].pv[0]; return u ? u.slice(0, 2) + ',' + u.slice(2, 4) : null; }, fen); await mv(page, pk.split(',')[0], pk.split(',')[1]); };
        await page.evaluate(() => window.__ct.HU.humanRelease());
        await ctx.route('**/models/maia1/*', r => r.abort());
        await playOn();
        await page.evaluate(() => document.querySelector('[data-lv="h1100"]').click()); await sleep(page, 500);
        await ownMove();
        await page.waitForFunction(() => document.body.dataset.poReady === '1' && /plays? the 1500 engine/i.test(document.querySelector('#msg')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
        const down = await page.evaluate(() => ({ msg: document.querySelector('#msg')?.textContent || '', ready: document.body.dataset.poReady, plies: (document.querySelector('#pmoves')?.textContent || '') }));
        check('H10 net unavailable: the screen says it plays the 1500 engine, and the game goes on', /Couldn't load the human opponent: playing the 1500 engine for now/.test(down.msg) && down.ready === '1', JSON.stringify(down).slice(0, 110));
        await ctx.unroute('**/models/maia1/*');
        const before = await page.evaluate(() => window.__maia.probs);
        await ownMove();
        await page.waitForFunction(() => document.body.dataset.poReady === '1', null, { timeout: 60000 }).catch(() => {});
        const up = await page.evaluate(() => ({ msg: document.querySelector('#msg')?.textContent || '', probs: window.__maia.probs }));
        check('H11 the next move asks the net again and it answers (no note, no fallback for the session)', !/Couldn't load/.test(up.msg) && up.probs > before, JSON.stringify(up));
        // leaving mid-reply and tapping Home: no error, the worker and the nets are let go
        await ownMove(); await sleep(page, 150);
        await go(page, 'today', 300);
        await sleep(page, 1500);
        check('H12 Home mid-reply: the worker and nets are released, no error', await page.evaluate(() => !window.__ct.HU.humanActive()) && errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
        await go(page, 'settings-engine', 1500);
        const cr = await page.evaluate(() => document.querySelector('#creditscard')?.textContent || '');
        check('H14 Settings lists the credits: Stockfish, Maia, the pieces, the source', /Credits/.test(cr) && /Stockfish/.test(cr) && /GPLv3/.test(cr) && /Maia/.test(cr) && /GPL-3\.0/.test(cr) && /cburnett/.test(cr) && /github\.com\/oryosef1/.test(cr), cr.slice(0, 100));
      } else {
        const rid = await page.evaluate(() => window.__ct.S.games.find(g => g.uci.length > 40 && g.color === 'w').rid);
        await go(page, 'game-' + rid + '-20', 3000);
        await page.evaluate(() => document.querySelector('#playhere').click());
        await page.waitForFunction(() => document.body.dataset.poReady === '1', null, { timeout: 90000 });
        const chips = await page.evaluate(() => [...document.querySelectorAll('.chips[aria-label]')].map(c => c.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
        check('H13 Hebrew: Play it out\'s human chips read in Hebrew', /משחק כמו בן אדם/.test(chips) && !/Plays like/.test(chips), chips);
        await go(page, 'settings-engine', 1500);
        const crh = await page.evaluate(() => document.querySelector('#creditscard')?.textContent || '');
        check('H15 Hebrew: the credits are in Hebrew', /קרדיטים/.test(crh) && /Stockfish/.test(crh) && /Maia/.test(crh) && !/Credits|licence/.test(crh), crh.slice(0, 100));
        await go(page, 'spar', 1500);
        const row = await page.evaluate(() => document.querySelector('.sparopp')?.textContent || '');
        check('H8 Hebrew: the opponent choice is in Hebrew', /[֐-׿]/.test(row) && !/Like|After/.test(row), row);
        check('H9 Hebrew: no error', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
      }
    } catch (e) { check(`H-${lang} crashed`, false, e.message.split('\n')[0]); }
    await close();
  }
  console.table(rows); for (const f of fails) console.log('FAIL ' + f);
  return fails.length;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await human({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
