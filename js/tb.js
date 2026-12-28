// Lichess endgame tablebase: the exact result of any position with 7 pieces or fewer (kings included).
// Online only; every answer is kept for the visit. Returns null when it can't answer (more pieces, offline, slow).
const cache = new Map();
export const pieces = fen => (fen.split(' ')[0].match(/[a-z]/gi) || []).length;
const WIN = new Set(['win']), LOSS = new Set(['loss']);
// side-to-move view: 'win' | 'draw' | 'loss' (cursed wins and blessed losses are draws under the 50-move rule)
const norm = c => WIN.has(c) ? 'win' : LOSS.has(c) ? 'loss' : ['draw', 'cursed-win', 'blessed-loss'].includes(c) ? 'draw' : null;
export async function probe(fen) {
  if (pieces(fen) > 7) return null;
  const key = fen.split(' ').slice(0, 4).join(' ');
  if (cache.has(key)) return cache.get(key);
  const p = (async () => {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
      const r = await fetch('https://tablebase.lichess.ovh/standard?fen=' + encodeURIComponent(key.replace(/ /g, '_')).replace(/%2F/g, '/'), { signal: ctl.signal });
      if (!r.ok) return null;
      const d = await r.json();
      clearTimeout(t); // (the limit covers the body too)
      const cat = norm(d.category); if (!cat) return null;
      // the moves come from the mover's point of view after the move: his 'loss' is our 'win'
      const flip = { win: 'loss', loss: 'win', draw: 'draw' };
      const moves = (d.moves || []).map(m => ({ uci: m.uci, san: m.san, cat: flip[norm(m.category)] || null, dtz: m.dtz, dtm: m.dtm })).filter(m => m.cat);
      return { cat, dtz: d.dtz, dtm: d.dtm, moves, best: moves[0] || null };
    } catch (e) { return null; }
  })();
  cache.set(key, p);
  const v = await p; if (v === null) cache.delete(key);
  return v;
}
// an engine-style line from the tablebase, in White's point of view (win = +15.00, so it reads as decided)
export function asLine(fen, res) {
  const stm = fen.split(' ')[1] === 'w' ? 1 : -1;
  const v = res.cat === 'win' ? 1500 : res.cat === 'loss' ? -1500 : 0;
  return { t: 'c', v: v * stm, pv: res.best ? [res.best.uci] : [], tb: 1 };
}
export const word = c => c === 'win' ? 'winning' : c === 'loss' ? 'lost' : 'a draw';
