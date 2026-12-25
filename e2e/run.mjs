// Runs every e2e file against one static server and one browser. Exit 1 if any fails.
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { today2 } from './today2.mjs';
import { weekly } from './weekly.mjs';
import { smoke } from './smoke.mjs';
import { cards } from './cards.mjs';
import { leadin } from './leadin.mjs';
import { fixa } from './fixa.mjs';
import { fixb } from './fixb.mjs';
import { plan } from './plan.mjs';
import { calc } from './calc.mjs';
import { swap } from './swap.mjs';
import { conv } from './conv.mjs';
import { sync } from './sync.mjs';
import { lichess } from './lichess.mjs';
import { review } from './review.mjs';
import { keyrev } from './keyrev.mjs';
import { rvpolish } from './rvpolish.mjs';
import { roast } from './roast.mjs';
import { analysis } from './analysis.mjs';
import { pvfix } from './pvfix.mjs';
import { gfix } from './gfix.mjs';
import { fixlearn } from './fixlearn.mjs';
import { flow } from './flow.mjs';
import { layout } from './layout.mjs';
import { desktop } from './desktop.mjs';
import { truth } from './truth.mjs';
import { motion } from './motion.mjs';
import { looks } from './looks.mjs';
import { rank } from './rank.mjs';
import { art } from './art.mjs';
import { skins } from './skins.mjs';
import { modes } from './modes.mjs';
import { marks } from './marks.mjs';
import { flicker } from './flicker.mjs';
import { shapes } from './shapes.mjs';
// the layout sweep under all four looks (CT_LOOK set for each pass)
const layout4 = async a => { let n = 0; const keep = process.env.CT_LOOK; for (const l of ['club', 'arcade', 'study', 'classic']) { process.env.CT_LOOK = l; console.log('-- layout under ' + l); n += await layout(a); } if (keep === undefined) delete process.env.CT_LOOK; else process.env.CT_LOOK = keep; return n; };
import { opening } from './opening.mjs';
import { spar } from './spar.mjs';
import { fairquiz } from './fairquiz.mjs';
import { uirules } from './uirules.mjs';
import { slowpz } from './slowpz.mjs';
import { blind } from './blind.mjs';
import { prep } from './prep.mjs';
import { walkg70 } from './walkg70.mjs';
import { walkst71 } from './walkst71.mjs';
import { walkms71 } from './walkms71.mjs';
import { keys } from './keys.mjs';
import { analyzehere } from './analyzehere.mjs';
import { retry } from './retry.mjs';
import { threats } from './threats.mjs';
import { fairplay } from './fairplay.mjs';
import { artwire } from './artwire.mjs';
import { skills } from './skills.mjs';
import { skillsui } from './skillsui.mjs';
import { rvlines } from './rvlines.mjs';
import { anavars } from './anavars.mjs';
import { pgnshare } from './pgnshare.mjs';
import { gamelink } from './gamelink.mjs';
import { openreset } from './openreset.mjs';
import { anaopts } from './anaopts.mjs';
import { he } from './he.mjs';
import { HE_WATCH } from './helpers.mjs';
import { navCrawl, navFlows } from './nav.mjs';
import { stranger } from './stranger.mjs';
import { newuser } from './newuser.mjs';
import { starter } from './starter.mjs';
import { human } from './human.mjs';
import { persbot } from './persbot.mjs';
import { deor } from './deor.mjs';
import { coachvoice } from './coachvoice.mjs';
import { ready } from './ready.mjs';
import { seed } from './seed.mjs';
import { cloud } from './cloud.mjs';
import { oppnames } from './oppnames.mjs';
import { explorer } from './explorer.mjs';
import { loadorder } from './loadorder.mjs';
import { savemeta } from './savemeta.mjs';
import { slownet } from './slownet.mjs';
import { navanim } from './navanim.mjs';
import { navfeel } from './navfeel.mjs';
import { reply } from './reply.mjs';
import { rookend } from './rookend.mjs';
import { opensic } from './opensic.mjs';
import { pages5 } from './pages5.mjs';
import { openings4 } from './openings4.mjs';
import { gambits } from './gambits.mjs';
import { settings6 } from './settings6.mjs';
import { leftovers } from './leftovers.mjs';
import { struct } from './struct.mjs';
import { gamestruct } from './gamestruct.mjs';
import { afterprep } from './afterprep.mjs';
import { resume } from './resume.mjs';
import { todaywork } from './todaywork.mjs';
import { gaps } from './gaps.mjs';
import { ownstruct } from './ownstruct.mjs';
import { setup } from './setup.mjs';

const s = await serve(); const browser = await chromium.launch();
const results = [], heSaid = new Set();
const only = process.env.CT_E2E ? process.env.CT_E2E.split(',') : null; // CT_E2E=calc,plan,smoke runs just those files
for (const [name, fn] of [['smoke', smoke], ['fixa', fixa], ['cards', cards], ['leadin', leadin], ['fixb', fixb], ['plan', plan], ['calc', calc], ['swap', swap], ['conv', conv], ['sync', sync], ['seed', seed], ['savemeta', savemeta], ['cloud', cloud], ['lichess', lichess], ['fairplay', fairplay], ['review', review], ['roast', roast], ['analysis', analysis], ['gfix', gfix], ['setup', setup], ['flicker', flicker], ['shapes', shapes], ['art-classic', a => art({ ...a, shape: 'classic' })], ['skins-classic', a => skins({ ...a, shape: 'classic' })], ['looks-classic', a => looks({ ...a, shape: 'classic' })], ['threats', threats], ['skins', skins], ['keys', keys], ['spar', spar], ['prep', prep], ['analyzehere', analyzehere], ['retry', retry], ['pvfix', pvfix], ['art', art], ['artwire', artwire], ['marks', marks], ['opening', opening], ['motion', motion], ['fixlearn', fixlearn], ['flow', flow], ['layout', layout], ['desktop', desktop], ['truth', truth], ['skills', skills], ['skillsui', skillsui], ['he', he], ['looks', looks], ['rank', rank], ['layout4', layout4], ['stranger', stranger], ['newuser', newuser], ['starter', starter], ['deor', deor], ['human', human], ['rvpolish', rvpolish], ['nav', navCrawl], ['nav-flows', navFlows], ['rvlines', rvlines], ['anavars', anavars], ['pgnshare', pgnshare], ['gamelink', gamelink], ['openreset', openreset], ['anaopts', anaopts], ['coachvoice', coachvoice], ['ready', ready], ['blind', blind], ['explorer', explorer], ['loadorder', loadorder], ['navanim', navanim], ['navfeel', navfeel], ['modes', modes], ['persbot', persbot], ['reply', reply], ['slownet', slownet], ['rookend', rookend], ['opensic', opensic], ['uirules', uirules], ['today2', today2], ['afterprep', afterprep], ['weekly', weekly], ['struct', struct], ['slowpz', slowpz], ['keyrev', keyrev], ['pages5', pages5], ['openings4', openings4], ['settings6', settings6], ['resume', resume], ['leftovers', leftovers], ['gamestruct', gamestruct], ['gaps', gaps], ['ownstruct', ownstruct], ['gambits', gambits], ['oppnames', oppnames], ['fairquiz', fairquiz], ['walkg70', walkg70], ['walkst71', walkst71], ['walkms71', walkms71], ['todaywork', todaywork]]) {
  if (only && !only.includes(name)) continue;
  if (name === 'layout4' && !only) continue; // the same sweep as layout, four times: asked for by name
  console.log(`\n== ${name} ==`);
  const t = Date.now(); let failed;
  try { failed = await fn({ url: s.url, browser }); } catch (e) { console.log('CRASH', e); failed = 1; }
  results.push({ file: name, failures: failed, seconds: Math.round((Date.now() - t) / 1000) });
  for (const m of HE_WATCH.keys()) if (!heSaid.has(m)) { heSaid.add(m); console.log(`FAIL hebrew-watch, seen in ${name}: ${m}`); }   // (said at once: a run cut short would never reach the summary)
}
await browser.close(); await s.close();
// every Hebrew session of every file above was watched: a move not isolated, a banned word or a wrong plural in what it showed fails the run
if (HE_WATCH.size) { console.log(`\nHebrew watch: ${HE_WATCH.size} faults seen in Hebrew sessions`); for (const [m, n] of [...HE_WATCH].slice(0, 40)) console.log(`   ${m}  (x${n})`); }
else console.log('\nHebrew watch: nothing wrong seen in the Hebrew sessions');
results.push({ file: 'hebrew-watch', failures: HE_WATCH.size, seconds: 0 });
console.log('\n'); console.table(results);
process.exit(results.some(r => r.failures) ? 1 : 0);
