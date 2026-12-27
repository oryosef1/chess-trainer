// Own openings: under which group a line of his is shown and what it is called, and what a line that a change cut short is called.
// Display only: nothing here is written to a document (docs/specs/2026-12-27-own-openings.md, "Where own lines are shown").
import { walkPiece, fnv } from './cards.js';

let table = null, version = 0;
// data/openings.json, when the app has read it
export function setOpenings(t) { const n = (t && t.n) || null; if (n !== table) { table = n; version++; } }
export const namesVersion = () => version;

// names that say nothing: a reader's, a study's or a site's default
const GENERIC = /^(?:\?|-|main ?line|lines?|your lines|other lines|study|untitled|live chess|chapter \d+|(?:rated|casual) .*\bgame|(?:with|against) \d+\.(?:\.\.)?\S+)$/i;
const says = s => (s && !GENERIC.test(s) ? s : '');
// a group that takes what its neighbours do not
const CATCH_ALL = /other|rare|sidelines|quiet|rest|avoids/i;
// a group named by moves alone ("Against 3.f3 and 3.g3") speaks of no opening
const MOVES_ONLY = /^(?:against\b|and\b|\d+\.(?:\.\.)?[A-Za-z][\w+#=-]*|[\s,])+$/i;
// "other second moves": where the opponent's choice is
const NTH = [/\bfirst moves\b/i, /\bsecond moves\b/i, /\bthird moves\b/i, /\b(?:fourth|4th) moves\b/i, /\bfifth\b/i, /\b(?:sixth|6th) moves\b/i];
// a group named for an opening takes a line that plays that opening, not only the moves its own lines happen to share
const OPENS = [[/French/, 'e4 e6 d4 d5'], [/Caro-Kann/, 'e4 c6 d4 d5'], [/Sicilian/, 'e4 c5'], [/Scandinavian/, 'e4 d5'], [/Scotch/, 'e4 e5 Nf3 Nc6 d4']];
const movesOf = P => P.moves.split(' ');
const bare = san => (san || '').replace(/[+#]/g, '');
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
// What each group of the app requires of a line, from its name and its lines: name -> { name, lines, def, other, named, not, fams }
function groupsOfBase(base, side) {
  const groups = new Map();
  for (const B of base) if (B.group) (groups.get(B.group) || groups.set(B.group, { name: B.group, lines: [] }).get(B.group)).lines.push(movesOf(B));
  const theirs = side === 'w' ? 1 : 0;
  for (const g of groups.values()) {
    const open = OPENS.find(([re]) => re.test(g.name));
    const common = g.lines.reduce((a, m) => a.slice(0, shared(a, m))), opening = open ? open[1].split(' ') : null;
    g.other = CATCH_ALL.test(g.name);
    g.avoids = /avoids/i.test(g.name);
    g.named = new Map();
    for (const [ply, san] of movesInName(g.name)) if (ply !== null) (g.named.get(ply) || g.named.set(ply, new Set()).get(ply)).add(san);
    // ("Declined, and 4...Nxb4": a move not all of its own lines play is one thing it holds, not what every line of it must play)
    if (!g.avoids) for (const [ply, set] of g.named) if (!g.lines.every(m => set.has(bare(m[ply])))) g.named.delete(ply);
    // the moves a line must play to be this group's: what its lines share; no further than its opening, the move in a moves-only name,
    // or the choice an "other ... moves" group is about
    const nth = NTH.findIndex(re => re.test(g.name)), only = MOVES_ONLY.test(g.name);
    const end = opening ? opening.length : only && g.named.size ? Math.max(...g.named.keys()) + 1 : nth >= 0 ? nth * 2 + theirs : common.length;
    g.def = opening ? opening.slice(0, shared(opening, common)) : common.slice(0, end);
    // the openings the table calls its lines: a line it calls something else is not its own ("Other ..." and moves-only names take any)
    const loose = (g.other && !/quiet/i.test(g.name)) || only;
    g.fams = table && !loose ? new Set([...g.lines, g.def].map(m => family(m, m.length))) : null;
  }
  // "other second moves" never takes the move its neighbours are about: at the opponent's first choice after the moves it starts with
  const named = [...groups.values()].filter(o => !o.other).flatMap(o => o.lines);
  for (const g of groups.values()) {
    g.elsewhere = named;
    g.not = null;
    if (!g.other) continue;
    const k = g.def.length + (g.def.length % 2 === theirs ? 0 : 1), mine = new Set(g.lines.map(m => m[k]));
    const taken = [...groups.values()].filter(o => !o.other && !/start/i.test(o.name)).flatMap(o => o.lines)
      .filter(m => shared(m, g.def) === g.def.length && m[k] && !mine.has(m[k])).map(m => m[k]);
    g.not = [k, new Set(taken)];
  }
  return groups;
}
// does the line play everything the group's name and its lines say it is about?
function fits(m, g, side) {
  if (shared(m, g.def) < g.def.length || (g.not && g.not[1].has(m[g.not[0]]))) return false;
  for (const [ply, set] of g.named) if (set.has(bare(m[ply])) === g.avoids) return false;
  // "Other replies ..." are replies: a line that leaves its lines by a move of the player's own, while still on another group's way
  // (the opponent has not made that choice yet), is another opening
  if (g.other) {
    const k = Math.max(...g.lines.map(x => shared(m, x)));
    if (k < m.length && k % 2 === (side === 'w' ? 0 : 1) && g.lines.some(x => shared(m, x) === k && x[k])
      && g.elsewhere.some(x => shared(m, x) >= k)) return false;
  }
  return true;
}
// the group of the app these moves belong to -> its name, or null (not sure: the caller says "Other lines")
function groupOf(m, groups, side) {
  const mine = side === 'w' ? 0 : 1, min = side === 'w' ? 2 : 1;
  let found = [], unsure = 0; // unsure: how far it goes with a group whose opening the table does not call it
  for (const g of groups.values()) {
    if (!fits(m, g, side)) continue;
    // how far the line goes with the group's lines, up to an opponent's move; a move of each colour at least (as Black, White's first
    // move alone says nothing about his answers)
    let s = 0, n = 0;
    for (const x of g.lines) {
      let k = shared(m, x);
      if (k < 2) continue;
      while (k > 0 && (k - 1) % 2 === mine) k--;
      if (k > s) { s = k; n = 1; } else if (k === s) n++;
    }
    if (s < min) continue;
    if (g.fams && !g.fams.has(family(m, m.length))) { unsure = Math.max(unsure, s); continue; }
    found.push({ name: g.name, other: g.other, s, n, stem: g.lines.some(x => shared(m, x) === m.length) });
  }
  // "The start" takes its own first moves; else another group that goes as far with the line comes first
  const start = found.find(g => /start/i.test(g.name) && g.stem);
  if (start) return start.name;
  const far = Math.max(0, ...found.filter(g => !/start/i.test(g.name)).map(g => g.s));
  found = found.filter(g => !/start/i.test(g.name) || g.s > far);
  const best = Math.max(0, ...found.map(g => g.s)), top = found.filter(g => g.s === best);
  if (unsure > best) return null; // (not sure enough to put it under a neighbour that shares less)
  const rest = best === min ? top.find(g => g.other) : null;
  return (rest || top.sort((a, b) => b.n - a.n)[0])?.name ?? null;
}
// the opening, from the table: the deepest name on the way to ply `to`
function family(m, to) {
  if (!table) return '';
  const { pos } = walkPiece({ moves: m.join(' ') });
  for (let i = Math.min(to + 1, m.length); i > 0; i--) {
    const name = table[fnv(pos[i])];
    if (name) return name.replace(/^[A-E]\d\d /, '').split(/[:,]/)[0].replace(/ (?:Defense|Defence|Game|Opening)$/, '').replace(/'/g, '’').trim(); // (as an imported name is written: own.js cleanName)
  }
  return '';
}

// P: the lines as they are now. base: the app's lines. of: hash -> { title, chapter } of the file, for his lines.
// merged: ids of cut lines that stand for several -> P, his lines and the cut ones with the group and name they are shown with.
// His lines get: ch (the chapter of the file that says something: kept on saving), file (the words of the file among what is shown, which
// no translation touches), appGroup (the group is one of the app's).
export function dress(P, { base, T, of, merged }) {
  const groups = groupsOfBase(base, T.side);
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
    // no group of the app for certain: his file's own chapter, else no opening is claimed
    const app = groupOf(m, groups, T.side), group = app || (raw && !groups.has(raw) ? raw : 'Other lines');
    return { ...x, name, group, ...(app ? { appGroup: true } : {}), ...(ch ? { ch } : {}), file: [title, ch, app ? '' : group].filter(Boolean) };
  });
}
