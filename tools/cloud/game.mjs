// One game, from its moves to the document the app stores (js/app.js finishGame + gameDoc): the first pass with the app's lite engine, the deep
// check of its key moments with native Stockfish, the quick search the labels wait on, then the classification, the labels and the skill facts
// by the app's own modules. Pure of Firestore: tools/cloud/analyze.mjs reads and writes. Engines are tools/sfnode.mjs's.
import { classifyGame, CLSV, RECHECK_RULE } from '../../js/core.js';
import { labelCounts, LABV } from '../../js/review.js';
import { labelsOf, compactLabels } from '../../js/roast.js';
import { factsOfGame, SKFV } from '../../js/skills.js';
import { uci } from '../sfnode.mjs';
import { quickEngine, fillQuick } from '../quicklib.mjs';
import { quickPass, deepPass } from '../analib.mjs';

export const SCHEMA = 1; // js/store.js SCHEMA: every stored document carries it as `v`

// Firestore cannot hold an array inside an array: such a document is kept as JSON text instead (js/store.js nested, pack; tests/cloud.test.mjs
// checks these two lines are still the app's)
const nested = x => Array.isArray(x) ? x.some(y => Array.isArray(y) || nested(y)) : (x && typeof x === 'object' ? Object.entries(x).some(([k, y]) => !k || /^__.*__$/.test(k) || nested(y)) : false);
export const pack = b => nested(b) ? { ...(b.id === undefined ? {} : { id: b.id }), v: b.v, __json: JSON.stringify(b) } : b;
// a stored document back as the game (js/store.js migrate)
export function unpack(doc) {
  if (!doc) return doc;
  const d = doc.__json ? JSON.parse(doc.__json) : JSON.parse(JSON.stringify(doc));
  delete d._fens; // the positions are never read from a stored document: fensOf makes them from the moves (js/core.js)
  if (!d.v) d.v = 1;
  return d;
}
// the document store.put writes for a finished game
export const toDoc = g => pack(JSON.parse(JSON.stringify({ ...g, v: SCHEMA })));

// -> { lite, native, qe, quit() }: the engines one worker uses (the lite build as the app's first pass, native for the deep checks and second lines)
export async function makeEngines({ hash = 64, limit } = {}) { // limit: the most one search may take, ms (tools/sfnode.mjs)
  const lite = await uci('lite', { hash: 32, threads: 1, limit }), native = await uci('native', { hash, threads: 1, limit }), qe = await quickEngine({ limit });
  return { lite, native, qe, quit() { lite.quit(); native.quit(); qe.quit(); } };
}

// The game as the app's analysis leaves it. `g`: a game as the import reads it (ev: []), or a queued game saved part way (its ev goes on from
// where it ends). deep: the key moments are checked (the app does it for the newest games, js/sync.js deepAuto). -> the finished game (g itself).
export async function finishedGame(g, E, { deep = true, nodes = 100000, deepNodes = 2000000 } = {}) {
  delete g._fens; // (as unpack: whatever a caller was handed, the positions come from the moves)
  g.ev ||= [];
  await quickPass(g, E.lite, { nodes });
  if (deep) {
    await deepPass(g, E.native, { nodes: deepNodes });
    g.deep = { engine: 'full', nodes: deepNodes, at: Date.now(), r: RECHECK_RULE };
  }
  await fillQuick(g, E.qe); // every Brilliant or Great that waits on the quick search or the deep second line (js/review.js)
  g.cls = classifyGame(g); g.clsv = CLSV;
  const L = labelsOf(g);
  g.lab = labelCounts(g, { labels: L }); g.labv = LABV; g.labm = compactLabels(L);
  g.skf = factsOfGame(g); g.skfv = SKFV;
  delete g.pending; delete g.lev; delete g.qp;
  g.cloud = 1; // analysed by the scheduled job, not on a device: kept on the document for whoever reads it (nothing in the app shows it)
  return g;
}
