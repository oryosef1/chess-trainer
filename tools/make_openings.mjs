// Builds data/openings.json from lichess-org/chess-openings (a.tsv to e.tsv) at a pinned commit.
// Usage: node tools/make_openings.mjs            (downloads the pinned files)
//        node tools/make_openings.mjs <dir>      (reads a.tsv..e.tsv and COPYING.txt from <dir>)
// Stops when the licence file does not say CC0.
// Output: { v, commit, src, h: "<hash> <hash> ...", n: { hash: "ECO Name" } }
//   h: every position along every line, as fnv(posKey) (js/cards.js)  n: the end position of each named line
// and data/opening-lines.json: { v, commit, src, l: [[eco, name, "e4 c5 Nf3 ..."], ...] } (every line with its moves, for "Tell me what he
// plays" in the prep, docs/specs/2026-12-18-prep.md; loaded only there)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { posKey, fnv } from '../js/cards.js';

const COMMIT = '48a8c0e733facfdc9a3723fe882e51ec28014074'; // 2026-11-20, "Handle null moves during opening validation"
const RAW = `https://raw.githubusercontent.com/lichess-org/chess-openings/${COMMIT}/`;
const dir = process.argv[2];
const get = async f => dir ? readFileSync(`${dir}/${f}`, 'utf8') : (async () => { const r = await fetch(RAW + f); if (!r.ok) throw new Error(f + ': ' + r.status); return r.text(); })();

const lic = await get('COPYING.txt');
if (!/CC0 1\.0 Universal/.test(lic)) { console.error('The licence file does not say CC0 1.0. Stopping.'); process.exit(1); }

const hashes = new Set(), names = {}, rowsOut = [];
const start = new Chess();
hashes.add(fnv(posKey(start)));
let lines = 0;
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const rows = (await get(f + '.tsv')).split('\n').slice(1).filter(Boolean);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    const c = new Chess();
    for (const tok of pgn.replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter(Boolean)) c.move(tok);
    for (const h of c.history({ verbose: true })) hashes.add(fnv(posKey(h.after)));
    rowsOut.push([eco, name, c.history().join(' ')]);
    const k = fnv(posKey(c));
    if (!names[k] || names[k].length < name.length + 4) names[k] = eco + ' ' + name; // transpositions: the more specific name
    lines++;
  }
}
const out = { v: 1, commit: COMMIT, src: 'lichess-org/chess-openings, CC0', h: [...hashes].join(' '), n: names };
writeFileSync(new URL('../data/openings.json', import.meta.url), JSON.stringify(out));
writeFileSync(new URL('../data/opening-lines.json', import.meta.url), JSON.stringify({ v: 1, commit: COMMIT, src: out.src, l: rowsOut }));
console.log(lines + ' lines, ' + hashes.size + ' positions, ' + Object.keys(names).length + ' named');
