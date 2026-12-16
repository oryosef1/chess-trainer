// Runs every e2e file against one static server and one browser. Exit 1 if any fails.
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { smoke } from './smoke.mjs';
import { cards } from './cards.mjs';
import { fixa } from './fixa.mjs';
import { fixb } from './fixb.mjs';

const s = await serve(); const browser = await chromium.launch();
const results = [];
for (const [name, fn] of [['smoke', smoke], ['fixa', fixa], ['cards', cards], ['fixb', fixb]]) {
  console.log(`\n== ${name} ==`);
  const t = Date.now(); let failed;
  try { failed = await fn({ url: s.url, browser }); } catch (e) { console.log('CRASH', e); failed = 1; }
  results.push({ file: name, failures: failed, seconds: Math.round((Date.now() - t) / 1000) });
}
await browser.close(); await s.close();
console.log('\n'); console.table(results);
process.exit(results.some(r => r.failures) ? 1 : 0);
