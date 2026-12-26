// Builds tests/fixtures/facts.json: the content review's real examples (2026-12-17) that live only in the private backup, cut down to the two
// or three plies each test needs (a mini game from the move before, with its stored engine lines), so tests/facts.test.mjs runs without the backup.
//   node tools/make_facts_fixture.mjs ~/Downloads/chess-trainer-backup-2026-12-15.json
import { readFileSync, writeFileSync } from 'node:fs';
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {} };
const { fensOf, classifyGame } = await import('../js/core.js');

const WANT = [['phg747y', 26], ['phg747y', 36], ['p19bv8s0', 39], ['8492d411', 44], ['8492d411', 48]];
const games = JSON.parse(readFileSync(process.argv[2], 'utf8')).games;
const out = [];
for (const [id, ply] of WANT) {
  const g = games.find(x => x.id.startsWith(id)); if (!g) throw new Error('no game ' + id);
  const e = classifyGame(g).events.find(x => x.ply === ply); if (!e) throw new Error(`no event ${id} ${ply}`);
  const fens = fensOf(g);
  const mini = { id: `${id}-${ply}`, color: g.color, startFen: fens[ply - 1], san: g.san.slice(ply - 1, ply + 1), uci: g.uci.slice(ply - 1, ply + 1), ev: g.ev.slice(ply - 1, ply + 2) };
  out.push({ game: mini, event: { ...e, ply: 1 } });
}
writeFileSync(new URL('../tests/fixtures/facts.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(out.length, 'examples');
