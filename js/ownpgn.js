// An opening's lines and his notes as a PGN file (docs/specs/2026-12-27-own-openings.md, step 4). Pure: no DOM, no store.
// One chapter (a game of the file) for each group of lines, the lines as variations: a Lichess study makes a chapter of every game and holds 64,
// so one game a line would not fit, and a note stands once. In it: the moves, the names of the openings and of their groups, his colour
// (Orientation), the app's key of the opening (CtOpening: a gambit's lines come back to it), his notes, and on the last move of a line of his the name it is shown with (%ctline: a name is worked out from the other lines,
// and must be the same when the file is brought back elsewhere). It adds no name of a person, no game of his, no link (a group's name is whatever the file it came from said:
// js/ownimport.js chapterNames).
import { buildPgn, pgnDate } from './pgn.js';
import { walkPiece } from './cards.js';
import { moveKey } from './learnown.js';

// these lines as one tree of moves
function treeOf(lines, notes) {
  const root = { kids: [] };
  for (const P of lines) {
    const { pos } = walkPiece(P);
    let node = root;
    P.moves.split(' ').forEach((san, i) => {
      let k = node.kids.find(x => x.san === san);
      if (!k) node.kids.push(k = { san, at: pos[i], note: notes && notes.get(moveKey(pos[i], san)), kids: [] });
      node = k;
    });
    if (P.own && P.name && !node.name) node.name = P.name;
  }
  return root;
}
// His moves in the lines of a part: position -> move -> an app's line plays it too. More than one move in a position comes from a
// file of his that was brought in with the app's lines kept (js/own.js)
function hisMoves(part) {
  const out = new Map();
  for (const P of part.P) {
    const { pos } = walkPiece(P);
    P.moves.split(' ').forEach((san, i) => {
      if ((i % 2 === 0) !== (part.side === 'w')) return;
      const m = out.get(pos[i]) || out.set(pos[i], new Map()).get(pos[i]);
      m.set(san, m.get(san) || !P.own);
    });
  }
  return out;
}
// the tree as js/pgn.js takes it: the first line, the others as variations of the move they replace. mine: position -> his own
// move beside an app's; played: hisMoves
function movesFrom(node, part, mine, played) {
  // (brackets and braces would end the mark or the comment: written as %5b and so on)
  const mark = name => `[%ctline ${name.replace(/[%[\]{}]/g, c => '%' + c.charCodeAt(0).toString(16))}]`;
  const out = [], one = k => { const note = [k.name && mark(k.name), k.note].filter(Boolean).join(' '); return { san: k.san, ...(note ? { note } : {}) }; };
  while (node.kids.length) {
    // two of his moves in one position: the one that is asked goes first, because a file's order says which is asked (where no one
    // move is, his own beside the app's). A move that only counts as right there (part.also, from a file of his) follows as a
    // variation, so the file brought back says the same; one that a line plays is in the file with that line, and its name
    const at = node.kids[0].at, own = mine.get(at), asked = (part.ans && part.ans.get(at)) || own, kids = [...node.kids];
    if (!own || kids.some(k => k.san === own)) for (const san of (part.also && part.also.get(at)) || []) {
      if (!kids.some(k => k.san === san) && !played.get(at)?.has(san)) kids.push({ san, at, note: part.notes && part.notes.get(moveKey(at, san)), kids: [] });
    }
    const [main, ...others] = asked ? kids.sort((a, b) => (b.san === asked) - (a.san === asked)) : kids;
    out.push({ ...one(main), vars: others.map(k => [one(k), ...movesFrom(k, part, mine, played)]) });
    node = main;
  }
  return out;
}

// parts: the openings of one page, the first is the page's own: [{ key, name, side: 'w'|'b', P, ans?: Map(position -> his asked move),
// also?: Map(position -> the other moves that count as right there), notes?: Map(move -> text) }]
export function openingPgn(parts, now = Date.now()) {
  const games = [];
  parts.forEach((part, n) => {
    const groups = new Map(), played = hisMoves(part), mine = new Map();
    for (const P of part.P) { const g = P.ch || P.group || ''; (groups.get(g) || groups.set(g, []).get(g)).push(P); } // (ch: the chapter name of the file it came from)
    for (const [at, m] of played) if (m.size > 1) for (const [san, app] of m) if (!app) { mine.set(at, san); break; }
    // the chapters with such a move of his go first, the one that has it earliest before the others: the file brought back reads his move
    // before the app's, so it stays beside it again, and without the app's lines it is the asked one
    const depth = lines => Math.min(...lines.map(P => { const { pos } = walkPiece(P), i = P.moves.split(' ').findIndex((san, j) => mine.get(pos[j]) === san); return i < 0 ? 1e9 : i; }));
    const list = mine.size ? [...groups].sort((a, b) => depth(a[1]) - depth(b[1])) : [...groups];
    for (const [group, lines] of list) {
      // (a group that came from such a file has the opening's name already: not added again on every round)
      const chapter = n && group && !`: ${group}: `.includes(`: ${part.name}: `) ? `${part.name}: ${group}` : group || part.name;
      games.push(buildPgn({
        headers: [['Event', `${parts[0].name}: ${chapter}`], ['Site', 'Chess Trainer'], ['Date', pgnDate(now)], ['Round', '-'], ['White', '?'], ['Black', '?'],
          ['Result', '*'], ['ChapterName', chapter], ['Orientation', part.side === 'w' ? 'white' : 'black'], ...(part.key ? [['CtOpening', part.key]] : [])],
        moves: movesFrom(treeOf(lines, part.notes), part, mine, played),
      }));
    }
  });
  return games.join('\n');
}
