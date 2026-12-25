// The analysis board he left, kept on this device (js/resume.js) so the plain board comes back as it was: where it starts, its main line, its
// variations, the move he was on and the way the board was turned. Labels are not kept: they are made again. Pure: no DOM, no store.
import { Chess } from '../lib/chess.js';

export const FLOW = 'analysis', ID = 'v1';

// the board's tree -> what is kept (moves as UCI)
export function pack({ start, last = null, main, vars, sel = null, cur, free, orient, side = null, src = null }) {
  const kept = vars.filter(v => v.moves.length);
  return { start, last, main: main.map(m => m.uci), vars: kept.map(v => ({ at: v.at, moves: v.moves.map(m => m.uci) })), sel: kept.indexOf(sel), cur, free, orient, side, src };
}

// what was kept -> the tree again, or null when there is nothing usable: R the first position, main with its back links, vars (the board links
// their own), sel the variation shown, cur the move he was on. Paths that begin alike share their entries, as on the board (one label each).
export function unpack(s) {
  if (!s || typeof s.start !== 'string' || !Array.isArray(s.main) || !Array.isArray(s.vars)) return null;
  const seen = new Map();
  const walk = (fen, ucis, path) => {
    const c = new Chess(fen), out = [];
    for (const u of ucis) {
      path += ' ' + u;
      let m; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { break; }
      let x = seen.get(path); if (!x) seen.set(path, x = { uci: m.lan, san: m.san, fen: c.fen(), over: c.isGameOver() });
      out.push(x);
    }
    return out;
  };
  try {
    const R = { fen: s.start, uci: s.last || null, san: null, k: 0, prev: null };
    const main = walk(R.fen, s.main, 'main');
    main.forEach((m, i) => { m.prev = i ? main[i - 1] : R; m.k = i + 1; });
    const all = s.vars.map(v => (v.at >= 0 && v.at <= main.length ? { at: v.at, moves: walk(v.at ? main[v.at - 1].fen : R.fen, v.moves, String(v.at)) } : null));
    const vars = all.filter(v => v && v.moves.length);
    vars.forEach((v, i) => { v.id = i + 1; });
    const sel = vars.includes(all[s.sel]) ? all[s.sel] : null;
    const end = sel ? sel.at + sel.moves.length : main.length;
    const cur = Math.max(0, Math.min(end, Number.isInteger(s.cur) ? s.cur : end));
    return { start: R.fen, R, main, vars, sel, cur, free: !!s.free, orient: s.orient === 'b' ? 'b' : 'w', side: s.side || null, src: s.src || null };
  } catch (e) { return null; } // (a start position that no longer reads)
}
