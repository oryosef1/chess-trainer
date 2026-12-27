// Own openings: under which group a line of his is shown and what it is called, and what a line that a change cut short is called.
// Display only: nothing here is written to a document (docs/specs/2026-12-27-own-openings.md, "Where own lines are shown").
import { walkPiece, fnv } from './cards.js';

let table = null, version = 0;
// data/openings.json, when the app has read it
export function setOpenings(t) { const n = (t && t.n) || null; if (n !== table) { table = n; version++; } }
export const namesVersion = () => version;

// names that say nothing: a reader's, a study's or a site's default
const GENERIC = /^(?:\?|-|main ?line|lines?|your lines|study|untitled|live chess|chapter \d+|(?:rated|casual) .*\bgame|(?:with|against) \d+\.(?:\.\.)?\S+)$/i;
const says = s => (s && !GENERIC.test(s) ? s : '');
const CATCH_ALL = /other|rare|sidelines|quiet|rest/i;

const movesOf = P => P.moves.split(' ');
const shared = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
// "3...Qxd5 4.Nc3": the plies `from`..`to` of the line
const said = (m, from, to) => m.slice(from, to + 1).map((san, k) => { const i = from + k; return i % 2 ? (k ? san : `${(i + 1) / 2}...${san}`) : `${i / 2 + 1}.${san}`; }).join(' ');
// the moves a name speaks of: [ply or null, move]; a move after a numbered one is the next ply
function movesInName(name) {
  const out = [];
  let ply = null;
  for (const word of name.split(/[\s,;:()/]+/)) {
    const x = word.match(/^(?:(\d+)(\.\.\.|\.))?(O-O(?:-O)?|[KQRBN][a-h1-8]?x?[a-h][1-8]|(?:[a-h]x)?[a-h][1-8](?:=[QRBN])?)[+#!?]*$/);
    if (!x) { ply = null; continue; }
    ply = x[1] ? (x[1] - 1) * 2 + (x[2] === '...' ? 1 : 0) : ply === null ? null : ply + 1;
    out.push([ply, x[3]]);
  }
  return out;
}
// the group of the app these moves belong to -> its name, or null
function groupOf(m, groups, side) {
  const mine = side === 'w' ? 0 : 1, min = side === 'w' ? 2 : 1;
  let found = [];
  for (const [name, lines] of groups) {
    // a group that names its moves ("Against 3...Bc5", "... (1...e6)") takes only lines that play them
    if (!/rest/i.test(name)) {
      const named = new Map();
      for (const [ply, san] of movesInName(name)) if (ply !== null) (named.get(ply) || named.set(ply, new Set()).get(ply)).add(san);
      if ([...named].some(([ply, set]) => (m[ply] === undefined ? !/start/i.test(name) : !set.has(m[ply])))) continue;
    }
    // how far the line goes with the group's lines, up to an opponent's move; a move of each colour at least (as Black, White's first
    // move alone says nothing about his answers)
    let s = 0, n = 0;
    for (const x of lines) {
      let k = shared(m, x);
      if (k < 2) continue;
      while (k > 0 && (k - 1) % 2 === mine) k--;
      if (k > s) { s = k; n = 1; } else if (k === s) n++;
    }
    if (s >= min) found.push({ name, s, n });
  }
  if (found.some(g => !/start/i.test(g.name))) found = found.filter(g => !/start/i.test(g.name));
  const best = Math.max(0, ...found.map(g => g.s)), top = found.filter(g => g.s === best);
  const rest = best === min ? top.find(g => CATCH_ALL.test(g.name)) : null;
  return (rest || top.sort((a, b) => b.n - a.n)[0])?.name ?? null;
}
// the opening, from the table: the deepest name on the way to ply `to`
function family(m, to) {
  if (!table) return '';
  const { pos } = walkPiece({ moves: m.join(' ') });
  for (let i = Math.min(to + 1, m.length); i > 0; i--) {
    const name = table[fnv(pos[i])];
    if (name) return name.replace(/^[A-E]\d\d /, '').split(/[:,]/)[0].replace(/ (?:Defense|Defence|Game|Opening)$/, '').trim();
  }
  return '';
}

// P: the lines as they are now. base: the app's lines. of: hash -> { title, chapter } of the file, for his lines.
// merged: ids of cut lines that stand for several -> P, his lines and the cut ones with the group and name they are shown with.
// His lines get: ch (the chapter of the file that says something: kept on saving), file (the words of the file among what is shown, which
// no translation touches), appGroup (the group is one of the app's).
export function dress(P, { base, T, of, merged }) {
  const groups = new Map();
  for (const B of base) if (B.group) (groups.get(B.group) || groups.set(B.group, []).get(B.group)).push(movesOf(B));
  const info = new Map(), chapters = new Map();
  for (const x of P) {
    if (!x.own) continue;
    const e = of.get(x.own) || {};
    let chapter = e.chapter || '';
    if (T.name && chapter.startsWith(T.name + ': ')) chapter = chapter.slice(T.name.length + 2); // (a file this app saved)
    const ch = chapter !== T.name && !groups.has(chapter) ? says(chapter) : '', title = says(e.title);
    info.set(x, { title, ch, raw: chapter });
    if (ch && !title) chapters.set(ch, (chapters.get(ch) || 0) + 1);
  }
  // for each line, how many of its first moves another line has too (neighbours in order share the most)
  const sorted = [...P].sort((a, b) => (a.moves < b.moves ? -1 : 1)), common = new Map();
  sorted.forEach((x, i) => common.set(x, Math.max(0, ...[sorted[i - 1], sorted[i + 1]].filter(Boolean).map(y => shared(movesOf(x), movesOf(y))))));
  const full = new Map(base.map(B => [B.id, movesOf(B)]));
  // a cut line keeps its name unless that speaks of a move it has lost, or the line now stands for several
  const stale = x => {
    const m = movesOf(x), lost = (full.get(x.id) || []).slice(m.length);
    return merged.has(x.id) || movesInName(x.name || '').some(([ply, san]) => (ply === null ? lost.includes(san) && !m.includes(san) : ply >= m.length));
  };
  const redo = new Set(P.filter(x => x.own || (x.cut && table && stale(x))));
  const taken = new Set(P.filter(x => !redo.has(x)).map(x => x.name));
  return P.map(x => {
    if (!redo.has(x)) return x;
    const m = movesOf(x), mine = T.side === 'w' ? 0 : 1, d = Math.min(common.get(x), m.length - 1), to = d % 2 === mine ? d : Math.min(d + 1, m.length - 1);
    const { title, ch, raw } = info.get(x) || {};
    const head = title || ch || family(m, to), plain = title || (ch && chapters.get(ch) === 1);
    // the name with the moves that tell it apart, from further back while another line has it
    let from = d, name = !head ? x.name : plain ? head : `${head}: ${said(m, from, to)}`;
    while (head && from > 0 && taken.has(name)) name = `${head}: ${said(m, --from, to)}`;
    taken.add(name);
    if (!x.own) return { ...x, name };
    const app = groupOf(m, groups, T.side), group = app || raw || 'Your lines';
    return { ...x, name, group, ...(app ? { appGroup: true } : {}), ...(ch ? { ch } : {}), file: [title, ch, app ? '' : group].filter(Boolean) };
  });
}
