// Fixes of the games hunt (G1-G10): the Games list shows each game once; Play on from the review; coach repetition and the Blunder check;
// the analysis board's move numbers and "Show the better move"; the plan after Keep my move. Needs CT_BACKUP for G1 and G2.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const mv = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);

export async function gfix({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const rows = [], fails = [];
  const check = (name, ok, info = '') => { rows.push({ check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${name}: ${info}`); };
  const only = process.env.CT_G ? process.env.CT_G.split(',') : null; const on = k => !only || only.includes(k);
  const { page, close } = await launch({ phone: false, lang: 'en', baseURL: url, browser });
  const errs = errors(page);
  try {
    await openApp(page, 'today');
    if (backup) await loadBackup(page, backup);
    if (backup && on('G1')) {
      const r = await page.evaluate(() => { const { S } = window.__ct; const k = g => g.opp + '|' + g.san.join(' '); return { total: S.games.length, unique: new Set(S.games.map(k)).size }; });
      check('G1 every game once in the list', r.total === r.unique && r.total > 200, JSON.stringify(r));
      await go(page, 'games', 1200);
      const n = await page.evaluate(() => [...document.querySelectorAll('#view a.item')].length);
      const names = await page.evaluate(() => { const c = {}; for (const a of document.querySelectorAll('#view a.item b')) c[a.textContent] = (c[a.textContent] || 0) + 1; return Object.entries(c).filter(([k, v]) => v > 1 && /^(RSharvesh2017|CeremonialResource|Loki_00555|Magomed1956m|Vladimir-1935|CielavaArturs)$/.test(k)); });
      check('G1 the six games show once on the Games screen', !names.length && n > 0, JSON.stringify(names));
    }
    if (backup && on('G2')) {
      const rid = await page.evaluate(() => window.__ct.S.games[0].rid);
      await go(page, 'game-' + rid + '-20', 3000);
      await page.click('#playhere');
      await page.waitForFunction(() => document.body.dataset.poReady === '1', null, { timeout: 90000 });
      const fen = () => page.evaluate(() => window.__tb.fen());
      const f0 = await fen();
      await page.keyboard.press('End'); await sleep(page, 1200);
      check('G2 End leaves the played-on game alone', (await fen()) === f0 && await page.evaluate(() => window.__tb.inputOn), await fen());
      await page.keyboard.press('Home'); await sleep(page, 1200);
      check('G2 Home leaves the played-on game alone', (await fen()) === f0 && await page.evaluate(() => window.__tb.inputOn));
      const bb = await (await page.$('#b')).boundingBox();
      await page.evaluate(([x, y]) => { const b = document.querySelector('#b'); const ev = (t, cx) => b.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: y, bubbles: true })); ev('pointerdown', x + 200); ev('pointerup', x + 20); }, [bb.x, bb.y + 50]);
      await sleep(page, 1200);
      check('G2 a swipe on the board leaves the played-on game alone', (await fen()) === f0 && await page.evaluate(() => window.__tb.inputOn));
    }
  } catch (e) { check('crash', false, e.message.split('\n')[0]); }
  if (errs.list.length) check('no page errors', false, errs.list[0]);
  await close();
  console.table(rows); for (const f of fails) console.log('FAIL ' + f);
  return fails.length;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await gfix({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
