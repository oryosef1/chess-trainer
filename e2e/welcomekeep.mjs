// The welcome card keeps what was typed and chosen when the Hebrew dictionary comes late and the screen is drawn again (release audit, first hour).
import { launch } from './helpers.mjs';

export async function welcomekeep({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };
  for (const phone of [true, false]) {
    const name = phone ? 'phone' : 'computer';
    const { page, ctx, close } = await launch({ phone, lang: 'he', baseURL: url, browser });
    let arrive; const held = new Promise(r => { arrive = r; });
    await ctx.route(/\/js\/i18n-he\.js/, async r => { await held; await r.continue().catch(() => {}); });
    try {
      await page.goto(`${url}/?dev&fresh#today`, { waitUntil: 'commit' });
      await page.waitForFunction(() => window.__boot === '' && !!document.querySelector('#welcome #ccu'), null, { timeout: 30000 });
      await page.click('#wsite button[data-site="lichess"]');
      await page.fill('#ccr', '1350');
      await page.click('#whours button[data-h="2"]');
      await page.fill('#ccu', 'newfriend_demo');
      await page.evaluate(() => document.getElementById('ccu').setSelectionRange(3, 3));
      arrive();
      await page.waitForFunction(() => /[א-ת]{3}/.test(document.querySelector('#welcome h2')?.textContent || ''), null, { timeout: 20000 });
      await page.waitForTimeout(500);
      const s = await page.evaluate(() => ({ u: document.getElementById('ccu').value, r: document.getElementById('ccr').value,
        site: document.querySelector('#wsite button.on')?.dataset.site, label: document.getElementById('ccul').textContent, hours: document.querySelector('#whours button.on')?.dataset.h,
        focus: document.activeElement?.id, at: document.activeElement?.selectionStart }));
      check(s.u === 'newfriend_demo' && s.r === '1350', `${name}: the typed name and rating are still there (${JSON.stringify(s)})`);
      check(s.site === 'lichess' && /Lichess/.test(s.label) && s.hours === '2', `${name}: the chosen site and day's length are still chosen (${JSON.stringify(s)})`);
      check(s.focus === 'ccu' && s.at === 3, `${name}: the cursor is where it was (${JSON.stringify(s)})`);
    } catch (e) { check(false, `${name}: ${e.message.split('\n')[0]}`); }
    await close();
  }
  for (const f of failures) console.log('FAIL ' + f);
  console.log(failures.length ? `welcomekeep: ${failures.length} failures` : 'welcomekeep: ok');
  return failures.length;
}
