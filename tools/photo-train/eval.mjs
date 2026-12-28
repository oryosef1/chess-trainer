// Run the app's own reading code over the pictures maketests.py made and count.
//   node tools/photo-train/eval.mjs <tests-dir> [weights] [--limit n] [--wrong]
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPhoto } from '../../js/photoread.js';
import { readNet, CLASSES } from '../../js/photonet.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, args[i + 1]?.startsWith('--') || n === '--wrong' ? 1 : 2)[1] ?? true; };
const limit = Number(flag('--limit') || 0), wrong = flag('--wrong');
const [dir, weights = join(root, 'models', 'photo', 'squares-v1.bin')] = args;
const file = readFileSync(weights);
const net = readNet(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
let tests = JSON.parse(readFileSync(join(dir, 'tests.json')));
if (limit) tests = tests.filter((_, i) => i % Math.ceil(tests.length / limit) === 0);

const AT = [0.9, 0.98, 0.99, 0.995, 0.998];   // other places the "sure" line could be drawn
const tally = new Map();
const of = (k) => { if (!tally.has(k)) tally.set(k, { n: 0, squares: 0, right: 0, full: 0, wrong: 0, marked: 0, marks: 0, found: 0, turned: 0, ms: 0, at: AT.map(() => [0, 0]) }); return tally.get(k); };
const near = (a, b, tol) => a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) < tol);
const confusion = new Map();

function score(t, res, T) {
  T.n++;
  if (res.status !== 'ok') return;
  let bad = 0;
  res.cells.forEach((c, i) => {
    const truth = CLASSES[t.cells[i]], unsure = res.conf[i] < net.unsure;
    T.squares++;
    if (unsure) T.marks++;
    AT.forEach((line, k) => { if (res.conf[i] < line) { T.at[k][0]++; if (c !== truth) T.at[k][1]++; } });
    if (c === truth) T.right++;
    else { bad++; T.wrong++; if (unsure) T.marked++; const k = (truth || '--') + '>' + (c || '--') + ' ' + t.set; confusion.set(k, (confusion.get(k) || 0) + 1); }
  });
  if (!bad) T.full++;
  if (res.blackBottom === t.black) T.turned++;
}

const refused = new Map();
for (const t of tests) {
  const img = { data: new Uint8ClampedArray(readFileSync(join(dir, t.file))), width: t.width, height: t.height };
  const t0 = performance.now();
  const auto = await readPhoto(net, img);
  const ms = performance.now() - t0;
  if (t.cat.startsWith('no-')) {
    const k = refused.get(t.cat) || { n: 0, corners: 0, noboard: 0, empty: 0, ok: 0, forced: 0 };
    k.n++; k[auto.status]++;
    // and if the player pressed on with the corners as offered
    const c = auto.corners || [[t.width * 0.08, t.height * 0.08], [t.width * 0.92, t.height * 0.08], [t.width * 0.92, t.height * 0.92], [t.width * 0.08, t.height * 0.92]];
    if (auto.status === 'corners' && (await readPhoto(net, img, { corners: c })).status === 'ok') k.forced++;
    refused.set(t.cat, k);
    continue;
  }
  const T = of(t.cat);
  T.ms += ms;
  const square = Math.hypot(t.corners[1][0] - t.corners[0][0], t.corners[1][1] - t.corners[0][1]) / 8;
  if (auto.status === 'ok' && near(auto.corners, t.corners, square * 0.2)) T.found++;
  score(t, auto, T);
  if (t.cat === 'photo') {
    // after correct corners: each placed by hand, within a few percent of a square
    let k = t.file.length;
    const off = () => ((Math.sin(++k * 12.9898 + t.width + t.corners[0][0]) * 43758.5453) % 1) * square * 0.05;
    const corners = t.corners.map(([x, y]) => [x + off(), y + off()]);
    score(t, await readPhoto(net, img, { corners }), of('photo, corners by hand'));
  }
}

const pct = (a, b) => b ? (100 * a / b).toFixed(2) + '%' : '-';
for (const [cat, T] of tally) {
  console.log(`${cat}: ${T.n} pictures, read ${T.squares / 64}; squares ${pct(T.right, T.squares)}, boards fully right ${pct(T.full, T.squares / 64)}` +
    ` (of all pictures ${pct(T.full, T.n)}), wrong squares marked ${pct(T.marked, T.wrong)} (${T.marked}/${T.wrong}), squares marked ${pct(T.marks, T.squares)},` +
    ` side at the bottom right ${pct(T.turned, T.squares / 64)}` + (cat.includes('hand') ? '' : `, finder found ${pct(T.found, T.n)}, ${(T.ms / T.n).toFixed(0)} ms`));
}
for (const [cat, T] of tally) console.log(`${cat}, the line at ` + AT.map((line, k) => `${line}: ${pct(T.at[k][1], T.wrong)} of wrong, ${pct(T.at[k][0], T.squares)} marked`).join('; '));
for (const [cat, k] of refused) console.log(`${cat}: ${k.n}; corner screen ${k.corners}, no board ${k.noboard}, empty ${k.empty}, FILLED ${k.ok}, filled if pressed on ${k.forced}`);
if (wrong) console.log([...confusion].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => k + ' x' + v).join('\n'));
