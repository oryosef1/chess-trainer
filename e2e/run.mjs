// Runs every e2e file against one static server and one browser. Exit 1 if any fails.
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { smoke } from './smoke.mjs';
import { cards } from './cards.mjs';
import { fixa } from './fixa.mjs';
import { fixb } from './fixb.mjs';
import { plan } from './plan.mjs';
import { calc } from './calc.mjs';
import { swap } from './swap.mjs';
import { conv } from './conv.mjs';
import { sync } from './sync.mjs';
import { review } from './review.mjs';
import { roast } from './roast.mjs';
import { analysis } from './analysis.mjs';
import { gfix } from './gfix.mjs';
import { fixlearn } from './fixlearn.mjs';
import { flow } from './flow.mjs';
import { layout } from './layout.mjs';
import { truth } from './truth.mjs';
import { motion } from './motion.mjs';
import { opening } from './opening.mjs';

const s = await serve(); const browser = await chromium.launch();
const results = [];
const only = process.env.CT_E2E ? process.env.CT_E2E.split(',') : null; // CT_E2E=calc,plan,smoke runs just those files
for (const [name, fn] of [['smoke', smoke], ['fixa', fixa], ['cards', cards], ['fixb', fixb], ['plan', plan], ['calc', calc], ['swap', swap], ['conv', conv], ['sync', sync], ['review', review], ['roast', roast], ['analysis', analysis], ['gfix', gfix], ['fixlearn', fixlearn], ['flow', flow], ['layout', layout], ['truth', truth], ['motion', motion], ['opening', opening]]) {
  if (only && !only.includes(name)) continue;
  console.log(`\n== ${name} ==`);
  const t = Date.now(); let failed;
  try { failed = await fn({ url: s.url, browser }); } catch (e) { console.log('CRASH', e); failed = 1; }
  results.push({ file: name, failures: failed, seconds: Math.round((Date.now() - t) / 1000) });
}
await browser.close(); await s.close();
console.log('\n'); console.table(results);
process.exit(results.some(r => r.failures) ? 1 : 0);
