// Every main route: no page/console errors, no id used twice, no horizontal scroll on the phone. Phone/computer x English/Hebrew,
// then again after loading the backup in env CT_BACKUP (if set).
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, ROUTES, twiceIds } from './helpers.mjs';

export async function smoke({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (process.env.CT_BACKUP && !backup) console.log('CT_BACKUP not found, skipping the backup pass: ' + process.env.CT_BACKUP);
  const rows = [], failures = [];
  for (const withBackup of backup && process.env.CT_ONLY_BACKUP ? [true] : backup ? [false, true] : [false]) {
    for (const phone of [true, false]) for (const lang of ['en', 'he']) {
      if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(`${phone ? 'phone' : 'computer'}-${lang}`)) continue;
      const { page, close } = await launch({ phone, lang, baseURL: url, browser });
      const errs = errors(page);
      let bad = 0, scroll = 0;
      try {
        await openApp(page, 'today');
        if (withBackup) await loadBackup(page, backup);
        for (const r of ROUTES) {
          errs.clear(); const t0 = Date.now();
          await page.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(r === 'today' ? 1500 : 900);
          if (process.env.CT_VERBOSE || Date.now() - t0 > 8000) console.log(`  ${withBackup ? 'backup ' : ''}${phone ? 'phone' : 'computer'} ${lang} #${r} ${Date.now() - t0}ms`);
          const msgs = [...errs.list];
          const two = await twiceIds(page); if (two.length) msgs.push('two elements with one id: ' + two.join(' '));
          if (phone) { const s = await noHorizontalScroll(page); if (!s.ok) { msgs.push(`horizontal scroll ${s.scrollWidth}>${s.clientWidth}`); scroll++; } }
          if (msgs.length) { bad++; failures.push(`${withBackup ? 'backup ' : ''}${phone ? 'phone' : 'computer'} ${lang} #${r}: ${[...new Set(msgs)].join(' | ')}`); }
        }
      } catch (e) { bad++; failures.push(`${withBackup ? 'backup ' : ''}${phone ? 'phone' : 'computer'} ${lang}: setup failed: ${e.message.split('\n')[0]}`); }
      await close();
      rows.push({ backup: withBackup ? 'yes' : 'no', device: phone ? 'phone' : 'computer', lang, routes: ROUTES.length, failing: bad, hscroll: phone ? scroll : '-' });
    }
  }
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await smoke({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
