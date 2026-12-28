// The last step of tools/conv_verify.py: takes out of data/conv-ok.json the controls ("nothing to punish") where a good move mates or wins
// 3 pawns or more, or one move clearly beats the rest and wins material (js/conv.js controlItem, recordWinner).
import { readFileSync, writeFileSync } from 'node:fs';
import { classifyGame } from '../js/core.js';
import { convItemAt, idGame, idPly, recordWinner } from '../js/conv.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
// (the games tools/conv_candidates.mjs takes: a game both seeds hold is seen from the side of the first one)
const byId = new Map(read('../data/games-seed.json').map(g => [g.id, g]));
const ok = read('../data/conv-ok.json'), events = new Map(), out = [];
for (const [id, rec] of Object.entries(ok.items)) {
  const g = byId.get(idGame(id)), ply = idPly(id); if (!g) continue;
  const ev = events.get(g.id) || events.set(g.id, classifyGame(g).events).get(g.id);
  if (ev.some(e => e.ply === ply)) continue; // (a punishment, not a control)
  if (!convItemAt(g, ev, ply) || recordWinner(g, ply, rec.lines)) { delete ok.items[id]; out.push(id); }
}
// (written as python writes it: a whole win chance keeps its ".0", so only the items taken out differ)
if (out.length) writeFileSync(new URL('../data/conv-ok.json', import.meta.url), JSON.stringify(ok).replace(/"(x|win|top)":(\d+)(?=[,}])/g, '"$1":$2.0'));
console.log(`controls taken out: ${out.length}`);
