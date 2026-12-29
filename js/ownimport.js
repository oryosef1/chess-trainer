// From a read PGN (js/pgntree.js) to lines of your own (docs/specs/2026-12-27-own-openings.md, step 2). Pure: no DOM, no store.
// The names and moves come from someone else's file: names are cleaned (own.js cleanName), moves were played on a board by the reader.
//   chaptersOf(games)                -> [{ i, n, name, color: 'w'|'b', skip, root, bad, on }]
//   linesOfChapter(chapter, color)   -> { lines: [{ m: 'e4 e5 Nf3', name }], marked, more }   more: it stopped at LINE_CAP lines
//   readLines(chapters)              -> the same for every chapter, in slices, so the page stays alive
//   planImport({ chapters, trees, docs, startersOff, starters, now, imp }) -> what "Add" would write, and what the report says
//     (turnOn: the White sets the app must choose with it)
import { applyOwn, choose, cleanName, cleanLineName, emptyDoc, heeded, leadsTo, lineKey, plyText } from './own.js';
import { walkPiece } from './cards.js';
import { NOTE_LEN } from './learnown.js';

export const MAX_LINES = 1000;          // own lines a tree: the cards of 2,000 would not fit in their document
export const LINE_CAP = 2 * MAX_LINES;  // a chapter is not read past this: it is over the limit even shared between two openings
export const MAX_DOC = 900 * 1024;      // of the 1 MiB a document holds

const mineAt = (color, i) => (color === 'w' ? i % 2 === 0 : i % 2 === 1);
const real = s => { const t = cleanName(s); return t && !/^[?.\s*-]*$/.test(t) ? t : ''; };
const newRoot = () => ({ san: null, kids: [], note: '', q: 0 });
// the moves of `from` added into the tree `into`; title: the name of the line each new move came with
function merge(into, from, title = '') {
  for (const k of from.kids) {
    let d = into.kids.find(x => x.san === k.san);
    if (!d) into.kids.push(d = { san: k.san, kids: [], note: k.note, q: k.q, ...(title ? { title } : {}) });
    else {
      if (!d.q) d.q = k.q;
      // (a course with one line a game; no longer than a note that is kept, or thousands of lines take seconds)
      if (k.note && d.note.length < NOTE_LEN && !d.note.includes(k.note)) d.note = d.note ? `${d.note} ${k.note}` : k.note;
    }
    if (k.line && !d.line) d.line = k.line;
    merge(d, k, title);
  }
}

// the study's name in front of every chapter's ("Study name: Chapter name") says nothing
function eventPrefix(games) {
  const events = games.map(g => g.tags.Event || '');
  const at = events[0] ? events[0].indexOf(': ') : -1;
  if (games.length < 2 || at < 1) return '';
  const head = events[0].slice(0, at + 2);
  return events.every(e => e.startsWith(head) && e.length > head.length) ? head : '';
}
// Which games of a file may be between people, judged game by game, so that a model game in a course costs the chapters nothing.
// What only such games carry: a result, a rating, a clock, how the game ended. A name in one of them, or one that is White here and Black
// against someone else there, is a player's: every game with that name counts too. -> game -> true
const decidedGame = g => /^(?:1-0|0-1|1\/2)/.test(g.tags.Result || '') || ['WhiteElo', 'BlackElo', 'TimeControl', 'Termination'].some(t => real(g.tags[t]));
function playedIn(games) {
  const white = new Set(games.map(g => real(g.tags.White)).filter(Boolean)), person = new Set();
  const names = g => [real(g.tags.White), real(g.tags.Black)];
  for (const g of games) {
    const [w, b] = names(g);
    if (decidedGame(g)) for (const n of [w, b]) n && person.add(n);
    else if (b !== w && white.has(b)) person.add(b);
  }
  return g => decidedGame(g) || names(g).some(n => person.has(n));
}

// A chapter's name. Never a player's: White names one only in a game nothing says is between people.
function chapterNames(games, played) {
  // (what the others share is looked for among themselves: a model game's own Event must not change their names)
  const quiet = games.filter(g => !played(g)), of = quiet.length > 1 ? quiet : games;
  const head = eventPrefix(of), same = of.length > 1 && of.every(g => (g.tags.Event || '') === (of[0].tags.Event || ''));
  return games.map((g, i) => real(g.tags.ChapterName)
    || (!same && (g.tags.Event || '').startsWith(head) && real((g.tags.Event || '').slice(head.length)))
    || (!played(g) && real(g.tags.White)) // (course exports: one Event for all, the chapter's name where White stands)
    || real(g.tags.Event)
    || `Chapter ${i + 1}`);
}

// A course export with one line a game: Event is the course, White the chapter, Black the line's title. games: those of one Event that
// nothing says are between people; a chapter holds several lines.
function isCourse(games) {
  if (games.length < 3) return false;
  if (!games.every(g => real(g.tags.White) && real(g.tags.Black) && !g.tags.ChapterName)) return false;
  return new Set(games.map(g => real(g.tags.White))).size * 2 <= games.length;
}
// How the report calls a game between people whose chapter name another game has too: its players, and its date or else its round.
// Shown only: a line is never named by it, so no player's name is stored in a line or goes out with Save as PGN
function gameName(g) {
  const who = [g.tags.White, g.tags.Black].map(n => (real(n) || '?').slice(0, 22).trim()).join(' - ');
  const date = String(g.tags.Date || '').split('.').filter(p => /^\d+$/.test(p)).join('.'), round = real(g.tags.Round);
  return cleanName(date ? `${who}, ${date}` : round ? `${who}, #${round}` : who);
}

// the chapters of a file: one a game, but the lines of one chapter of a course together. course: the course's name, for those
function unitsOf(games) {
  const events = new Map(), course = new Map(), played = playedIn(games);
  for (const g of games) { const e = real(g.tags.Event); if (e && !played(g)) (events.get(e) || events.set(e, []).get(e)).push(g); }
  for (const [e, list] of events) if (isCourse(list)) for (const g of list) course.set(g, e);
  const names = chapterNames(games, played), units = [], chapters = new Map(), times = new Map();
  for (const n of names) times.set(n, (times.get(n) || 0) + 1);
  games.forEach((g, i) => {
    const event = course.get(g);
    if (event === undefined || g.skip) {
      const theirs = played(g), who = theirs && times.get(names[i]) > 1 && (real(g.tags.White) || real(g.tags.Black)) ? gameName(g) : '';
      units.push({ name: names[i], who, tags: g.tags, course: '', played: theirs, skip: g.skip, root: g.root, bad: g.bad });
      return;
    }
    const name = real(g.tags.White), key = event + '\n' + name;
    let u = chapters.get(key);
    if (!u) { chapters.set(key, u = { name, tags: g.tags, course: event, skip: null, root: newRoot(), bad: [] }); units.push(u); }
    merge(u.root, g.root, real(g.tags.Black));
    u.bad.push(...g.bad);
  });
  return units;
}

// the player's side has one move per position: the other side is where a chapter branches
function branches(node, ply, out) {
  if (node.kids.length > 1) out[ply % 2 ? 'b' : 'w']++;
  if (!node.kids.length && ply) out.ends[ply % 2 ? 'w' : 'b']++; // who moved last
  for (const k of node.kids) branches(k, ply + 1, out);
  return out;
}
const branchesOf = root => branches(root, 0, { w: 0, b: 0, ends: { w: 0, b: 0 } });
const fewer = c => (c.w < c.b ? 'w' : c.b < c.w ? 'b' : null);
// a set of games between people with one name in every one of them: that player's, whose side is each game's colour ('' when not so)
function inEvery(units) {
  const games = units.filter(u => !u.skip), names = u => [real(u.tags.White), real(u.tags.Black)];
  if (games.length < 2 || !games.every(u => u.played)) return '';
  const all = names(games[0]).filter(n => n && games.every(u => names(u).includes(n)));
  return all.length === 1 ? all[0] : ''; // (two who play each other: neither is the one)
}
function guessColors(units) {
  const counts = units.map(u => branchesOf(u.root)), owner = inEvery(units);
  const sure = units.map((u, i) => {
    const o = String(u.tags.Orientation || '').toLowerCase();
    if (o === 'white' || o === 'black') return o[0];
    if (owner && !u.skip) return real(u.tags.White) === owner ? 'w' : 'b';
    return u.course ? null : fewer(counts[i]);
  });
  // a single line says nothing by itself: the single lines of a file are looked at together, as one tree; a course is one colour
  const groups = new Map();
  units.forEach((u, i) => {
    const key = u.course || (!counts[i].w && !counts[i].b ? '' : null);
    if (!sure[i] && key !== null) (groups.get(key) || groups.set(key, []).get(key)).push(i);
  });
  for (const list of groups.values()) {
    const all = newRoot();
    for (const i of list) merge(all, units[i].root);
    const color = fewer(branchesOf(all));
    if (color) for (const i of list) sure[i] = color;
  }
  // chapters that do not say: as most of the file, else by who moves last
  const tally = { w: 0, b: 0 };
  for (const c of sure) if (c) tally[c]++;
  if (tally.w === tally.b) for (const c of counts) { tally.w += c.ends.w / 1000; tally.b += c.ends.b / 1000; }
  const most = tally.b > tally.w ? 'b' : 'w';
  return sure.map(c => c || most);
}

export function chaptersOf(games) {
  const units = unitsOf(games), colors = guessColors(units);
  const list = units.map((u, i) => ({ i, n: i + 1, name: u.name, who: u.who || '', color: colors[i], skip: u.skip, root: u.root, bad: u.bad, on: !u.skip, from: u.tags.CtOpening }))
    .filter(c => c.skip || c.root.kids.length || c.bad.length);
  // label: how the report and its warnings call it. The number (its place in the file) only where a name is there more than once
  const times = new Map(), shown = c => c.who || c.name;
  for (const c of list) if (!c.skip) times.set(shown(c), (times.get(shown(c)) || 0) + 1);
  for (const c of list) c.label = times.get(shown(c)) > 1 ? `${shown(c)} (${c.n})` : shown(c);
  return list;
}

/* ---------- lines ---------- */
const cache = new WeakMap(); // by chapter root: { w, b }
const cached = root => cache.get(root) || cache.set(root, {}).get(root);
// Every way from the start to an end, for the side `color`: your moves marked ? or ?? are left out, and a line ends on your move (so one
// that another goes through and further is not a line of its own). Yields now and then, so a huge chapter can be read in slices.
function* walk(root, color) {
  const lines = [], path = [], used = new Set(), stack = [{ node: root, k: 0, on: false }]; // on: a move of yours comes below
  let marked = 0, steps = 0, last = [];
  for (;;) {
    const f = stack[stack.length - 1];
    if (f.k < f.node.kids.length) {
      const kid = f.node.kids[f.k++];
      if (mineAt(color, path.length) && (kid.q === 2 || kid.q === 4)) { marked++; continue; }
      path.push(kid.san); stack.push({ node: kid, k: 0, on: false });
      if (!(++steps & 511)) yield;
      continue;
    }
    stack.pop();
    if (!stack.length) return { lines, marked, more: false };
    const mine = mineAt(color, path.length - 1);
    if (mine && !f.on) {
      if (lines.length >= LINE_CAP) return { lines, marked, more: true };
      // the name a file of this app gives it; else its title in a course; else "Main line" for the first, and another is named by the move where it leaves the one before it
      let k = 0;
      while (k < last.length && last[k] === path[k]) k++;
      const named = f.node.line ? cleanLineName(f.node.line.replace(/%([0-9a-f]{2})/g, (x, c) => String.fromCharCode(parseInt(c, 16)))) : '';
      const title = !named && f.node.title && !used.has(f.node.title) ? f.node.title : '';
      if (title) used.add(title);
      lines.push({ m: path.join(' '), name: named || title || (!lines.length ? 'Main line' : `${mineAt(color, k) ? 'With' : 'Against'} ${plyText(k, path[k])}`) });
      last = path.slice();
    }
    if (mine || f.on) stack[stack.length - 1].on = true;
    path.pop();
  }
}
export function linesOfChapter(chapter, color) {
  const both = cached(chapter.root);
  if (!both[color]) { const it = walk(chapter.root, color); let s; do s = it.next(); while (!s.done); both[color] = s.value; }
  return both[color];
}
// -> false when cancelled
export async function readLines(chapters, { cancelled = () => false, pause = () => new Promise(r => setTimeout(r, 0)), slice = 40 } = {}) {
  let since = Date.now();
  for (const c of chapters) {
    if (c.skip || cached(c.root)[c.color]) continue;
    const it = walk(c.root, c.color);
    for (let done = false; !done;) {
      const s = it.next();
      if ((done = s.done)) cached(c.root)[c.color] = s.value;
      if (Date.now() - since < slice) continue;
      await pause();
      if (cancelled()) return false;
      since = Date.now();
    }
  }
  return true;
}

/* ---------- where they go ---------- */
// trees: the player's openings, [{ key, id (its document), side: 'w'|'b', slot: 'w'|'e4'|'d', skip, gambit, P, order }] (P: without his changes; off: not shown now)
// spare: a White set of the app's he has not chosen (the 1.e4 one, or the Queen's Gambit). It takes only the lines of its own first move, and only
// while no opening of his starts with that move; lines that go into it choose it
const SETS = { white: 'e4', qg: 'd4' };
function treeFor(trees, color, m) {
  if (color === 'w') {
    // two White openings can be on (js/app.js vChoose): another first move than 1.e4 belongs to the Queen's Gambit when it is on
    const e4 = trees.find(t => t.key === 'white' && !t.off), qg = trees.find(t => t.key === 'qg' && !t.off);
    if (qg && (!e4 || !m.startsWith('e4 ')) && (!qg.spare || m.startsWith('d4 '))) return qg;
    return (m.startsWith('e4 c5 ') && trees.find(t => t.key === 'najdorf')) || trees.find(t => t.key === 'white') || null;
  }
  const slot = m.startsWith('e4 ') ? 'e4' : 'd';
  return trees.find(t => t.side === 'b' && t.slot === slot && !t.gambit) || null;
}
const liveCount = lines => Object.values(lines || {}).reduce((n, e) => n + (e && !e.off ? 1 : 0), 0);
export const bytesOf = doc => new TextEncoder().encode(JSON.stringify(doc)).length;

// position -> his moves there, in these lines
function movesAt(pieces, side, skip) {
  const out = new Map();
  for (const P of pieces) {
    const m = P.moves.split(' '), w = walkPiece(P);
    for (let i = side === 'w' ? 0 : 1; i < m.length; i += 2) if (i >= skip) (out.get(w.pos[i]) || out.set(w.pos[i], new Set()).get(w.pos[i])).add(m[i]);
  }
  return out;
}
// the first of his moves in the line `m` that the lines of `at` do not play -> its index, or -1
function missing(m, at, side, skip) {
  const moves = m.split(' '), { pos } = walkPiece({ moves: m });
  for (let i = side === 'w' ? 0 : 1; i < moves.length; i += 2) if (i >= skip && !(at.get(pos[i]) && at.get(pos[i]).has(moves[i]))) return i;
  return -1;
}

// May the app's lines of an opening go off without his saying so? Only when his are no fewer and meet every first choice of the other side
// that the app's meet: the first of its moves where the app's lines differ. app: its lines; mine: his move strings.
function covers(app, mine, side) {
  if (mine.length < app.length) return false;
  const a = app.map(P => P.moves.split(' ')), b = mine.map(m => m.split(' '));
  for (let ply = side === 'w' ? 1 : 0; a.some(m => ply < m.length); ply += 2) {
    const theirs = new Set(a.map(m => m[ply]).filter(Boolean));
    if (theirs.size < 2) continue;
    const met = new Set(b.map(m => m[ply]));
    return [...theirs].every(san => met.has(san));
  }
  return true;
}

// What the report says, besides the counts:
//   rows:  { chapter index: { add, left, have, twin } }   add sums to `lines`; left: not in his lines; twin: a part of another chapter's line
//   left:  [{ ply, san, his, path, n, cut, file }]   n lines play `san` where his move is `his` (after the moves `path`); cut: a part of
//          each is still added; file: `his` comes from this file
// starters: the app's lines in these trees are starter lines, which he may turn off or keep (not when they are the profile's own repertoire).
// Kept ones stay whole: the lines written are marked (ks, fileAnswers in js/own.js).
// startersOff: true | false as he chose, or 'auto' (he has not): off only when every opening the lines go into is covered, or off
// already, and Keep would hold no line that off leaves out. off (in what is returned): which it was
// back: the app's lines that Keep asks again in openings where lines of a file are already (base.ks). With no new line it is written
// only by a tap: Keep, or the button that says it (never for an opening he switched off and did not choose here)
export function planImport(args) {
  if (args.startersOff !== 'auto') return planned(args, !args.startersOff);
  const off = planned({ ...args, startersOff: 'auto' }, false);
  if (!off.off || !off.lost.size) return off;
  const keep = planned({ ...args, startersOff: false }, false);
  return [...off.lost].some(m => !keep.lost.has(m)) ? keep : off;
}
function planned({ chapters, trees: all, docs = {}, startersOff = false, starters = true, now = Date.now(), imp = 'i' + now.toString(36) }, chosen) {
  const res = { turnOn: [], back: 0, lost: new Set(), off: startersOff === true, lines: 0, chapters: 0, writes: {}, placed: [], over: null, had: 0, more: false, rows: {}, left: [], also: 0, both: 0, kept: 0, stops: { n: 0, at: null }, marked: 0, have: 0, noPlace: 0, setup: 0, variant: 0, bad: [], colors: new Set() };
  const by = new Map(), groups = new Map(); // tree -> Map(hash -> line)
  const open = all.filter(t => !t.off); // (off: a gambit not started. Nothing is written to it)
  const starts = move => open.some(t => !t.spare && !t.gambit && t.side === 'w' && (applyOwn(t.P, t.order, docs[t.key] || emptyDoc(t.id), t)?.P || t.P).some(P => P.moves.startsWith(move + ' ')));
  const trees = open.filter(t => !t.spare || !starts(SETS[t.key]));
  for (const ch of chapters) {
    if (ch.skip) { res[ch.skip]++; continue; }
    if (!ch.on) continue;
    for (const b of ch.bad) res.bad.push({ n: ch.n, name: ch.label || ch.name, ply: b.ply, san: b.san, kind: b.kind });
    const { lines, marked, more } = linesOfChapter(ch, ch.color), row = res.rows[ch.i] = { add: 0, left: 0, have: 0, twin: 0 };
    res.marked += marked;
    if (more) res.more = true;
    if (res.more) continue;
    // a gambit's moves are White's too: a file this app saved says which gambit's page its lines are from (js/ownpgn.js)
    const G = all.find(t => t.gambit && t.key === ch.from && t.side === ch.color);
    for (const L of lines) {
      const g = G && (L.m + ' ').startsWith(G.P[0].moves.split(' ').slice(0, G.skip).join(' ') + ' ') ? G : null;
      if (g && g.off && missing(L.m, movesAt(g.P, g.side, g.skip), g.side, g.skip) < 0) { row.have++; res.have++; continue; }
      const T = g && !g.off ? g : treeFor(trees, ch.color, L.m + ' ');
      if (!T) { res.noPlace++; row.left++; continue; }
      const map = by.get(T) || by.set(T, new Map()).get(T), h = lineKey(L.m);
      if (!map.has(h)) { map.set(h, { m: L.m, n: L.name, g: ch.name, ch: ch.i }); if (map.size > LINE_CAP) res.more = true; }
      else row.twin++;
    }
  }
  if (res.more) { res.over = LINE_CAP; return res; }
  res.placed = [...by.keys()].map(T => T.key); // the openings the file's lines are in, new or not: their notes go there
  res.turnOn = [...by.keys()].filter(T => T.spare).map(T => T.key);
  const offNow = T => (docs[T.key] || {}).base?.on === false;
  const covered = ([T, map]) => offNow(T) || covers(T.P, [...new Set([...Object.values(heeded(docs[T.key] || emptyDoc(T.id)).lines || {}).filter(e => !e.off).map(e => e.m), ...[...map.values()].map(L => L.m)])], T.side);
  const off = startersOff === 'auto' ? by.size > 0 && [...by].every(covered) : !!startersOff;
  res.off = off;
  const leave = (L, ply, his, cut, file) => {
    const m = L.m.split(' '), path = m.slice(0, ply).join(' '), k = [path, m[ply], his, cut].join('|');
    const g = groups.get(k) || groups.set(k, { ply, san: m[ply], his, path, n: 0, cut, file }).get(k);
    g.n++;
  };
  // White first: with another first move than 1.e4 the Open Sicilian is off (applyRep, js/app.js), and its lines would not be seen
  const white = trees.find(t => t.key === 'white'), here = white && applyOwn(white.P, white.order, docs.white || emptyDoc(white.id), white);
  let first = here && here.P.length ? here.P[0].moves.split(' ')[0] : 'e4';
  const was = first;
  // lines he has now that stop when this is added: [the first move of each that is not played afterwards]
  const stopped = [];
  const stop = (before, after, T, appOff) => {
    const at = movesAt(after, T.side, T.skip || 0);
    for (const P of before) {
      const i = appOff && !P.own ? -1 : missing(P.moves, at, T.side, T.skip || 0); // (the app's lines turned off are said by themselves)
      if (i >= 0) stopped.push(plyText(i, P.moves.split(' ')[i]));
    }
  };
  for (const [T, map] of [...by].sort((a, b) => (b[0].key === 'white') - (a[0].key === 'white'))) {
    if (T.key === 'najdorf' && first !== 'e4') {
      for (const L of map.values()) { res.rows[L.ch].left++; res.lost.add(L.m); leave(L, 0, first, false, true); }
      continue;
    }
    // (doc: as it counts. A line a later "no" turned off is not here: brought again by a file, it comes back)
    const raw = docs[T.key] || emptyDoc(T.id), doc = heeded(raw), out = { ...raw, lines: { ...raw.lines }, ans: { ...raw.ans } };
    // a line of his that another of his openings of this colour shows already (kept from the board there by another move order) is here
    const elsewhere = new Set(trees.filter(x => x !== T && x.side === T.side && docs[x.key]).flatMap(x => (applyOwn(x.P, x.order, docs[x.key], x)?.P || []).filter(P => P.own).map(P => P.moves)));
    let i = 0, last = out.last || 0;
    // one time for the whole import, after whatever it replaces: among its lines only the place in the file says which is first
    // (and after every line that is here: what was imported before stays asked, also against a device whose clock is behind)
    const at = Object.values(out.lines).reduce((a, e) => Math.max(a, ((e && e.at) || 0) + 1), now);
    for (const [h, L] of map) {
      const old = doc.lines && doc.lines[h];
      if (old && !old.off && old.m === L.m) continue; // (not the same when a later "no" ends it sooner: the file's whole line replaces it)
      if (elsewhere.has(L.m)) continue;
      // (so: its import asked for the starter lines to be off; js/own.js undoChange needs to know which imports did)
      out.lines[h] = { m: L.m, n: L.n, g: L.g, src: 'pgn', at, i: i++, imp, ...(off ? { so: true } : starters ? { ks: true } : {}) };
      last = Math.max(last, at);
    }
    // Turn off: this import's choice (js/own.js baseFrom: the latest one still standing says where the switch is)
    if (i && off) {
      Object.assign(out, choose(raw, imp, false, false, now));
      last = Math.max(last, out.base.at);
    }
    // Keep: its choice too. Over lines of a file that are here, the app's lines whole again beside all of them (whole: on a file again, or
    // beside lines an old version saved unmarked; js/own.js baseFrom adds the Turn off before it). With new lines only, it is listed when
    // something was chosen before (a later Undo of that needs it)
    let back = 0;
    if (starters && !off && (chosen || out.base?.on !== false)) {
      const old = Object.values(doc.lines || {}).filter(e => !e.off && e.src === 'pgn'), here = old.length > 0;
      const kept = { ...out, ...choose(raw, imp, true, !i || old.some(e => !e.ks && !e.so), now) };
      if (here) {
        const whole = d => new Set((applyOwn(T.P, T.order, d, T)?.P || T.P).filter(P => !P.own && !P.cut).map(P => P.id));
        const have = whole(out);
        back = [...whole(kept)].filter(id => !have.has(id)).length;
      }
      if (back || (i && (raw.base || raw.picks))) { Object.assign(out, { picks: kept.picks, base: kept.base }); last = Math.max(last, kept.base.at); }
    }
    out.last = last;
    if (bytesOf(out) > MAX_DOC) { Object.assign(res, { over: liveCount(out.lines), writes: {}, lines: 0 }); return res; }
    const after = applyOwn(T.P, T.order, out, T), before = applyOwn(T.P, T.order, doc, T), skip = T.skip || 0;
    const taught = new Set((after ? after.P : []).map(P => P.own).filter(h => h && out.lines[h].imp === imp));
    // (when nothing of the file would be seen here, nothing is written, so what is here now is what counts)
    const then = taught.size || back ? after : before;
    const seen = movesAt(then ? then.P : T.P, T.side, skip), had = movesAt(before ? before.P : T.P, T.side, skip);
    // where each line of the file ends up
    for (const [h, L] of map) {
      const row = res.rows[L.ch], miss = missing(L.m, seen, T.side, skip), added = taught.has(h);
      if (elsewhere.has(L.m)) { row.have++; res.have++; continue; }
      if (added) row.add++;
      if (miss >= 0) {
        res.lost.add(L.m);
        const { pos } = walkPiece({ moves: L.m }), moves = seen.get(pos[miss]);
        if (!added) row.left++;
        if (!moves) continue;
        const his = (then && (then.ans.get(pos[miss]) || then.both?.get(pos[miss]))) || [...moves][0];
        leave(L, miss, his, added, !(had.get(pos[miss]) && had.get(pos[miss]).has(his)));
      } else if (!added) {
        const old = doc.lines && doc.lines[h];
        if ((old && !old.off) || missing(L.m, had, T.side, skip) < 0) { row.have++; res.have++; } else row.twin++;
      }
    }
    res.kept += Math.max(0, ((after && after.kept) || 0) - (before ? before.kept : 0));
    if (!taught.size && !back) continue; // nothing of the file would be seen here: nothing is written
    // the limit is on the lines he adds: one the import leaves out does not count, and where it would not fit it is not stored
    if (liveCount(out.lines) > MAX_LINES) {
      const old = raw.lines || {}, had = liveCount(old);
      const n = had + [...map.keys()].filter(h => taught.has(h) && (!old[h] || old[h].off)).length;
      if (n > MAX_LINES) { Object.assign(res, { over: n, had, writes: {}, lines: 0 }); return res; }
      for (const h of map.keys()) if (!taught.has(h)) { if (old[h]) out.lines[h] = old[h]; else delete out.lines[h]; }
    }
    res.lines += taught.size;
    res.back += back;
    res.writes[T.key] = out;
    // two moves in one position: written down, so that no later order of lines changes which one is asked
    for (const [pos, set] of after.also || []) {
      const old = out.acc && out.acc[pos], too = { ...(old && !old.off ? old.too : null) };
      // (where the app's moves stay beside the file's, they are its lines' own, not the file's to write down)
      const san = old && !old.off ? old.san : after.ans.get(pos) ?? after.both.get(pos);
      const more = [...set].filter(m => m !== san && !too[m] && !(after.both.has(pos) && movesAt(T.P, T.side, skip).get(pos)?.has(m)));
      if (!more.length) continue;
      for (const m of more) too[m] = imp;
      const when = Math.max(now, ((old && old.at) || 0) + 1);
      out.acc = { ...out.acc, [pos]: { san, too, at: when } };
      out.last = Math.max(out.last, when);
    }
    res.colors.add(T.side);
    if (!T.spare) stop(before ? before.P : T.P, after.P, T, !!out.base && out.base.on === false); // (a set not chosen: its lines were not his)
    // positions, not moves: "In 3 positions you have two moves"
    const counted = r => [...((r && r.also) || new Map()).keys()].filter(pos => !r.two.has(pos)).length;
    res.also += Math.max(0, counted(after) - counted(before));
    res.both += Math.max(0, after.two.size - (before ? before.two.size : 0)); // (where lines ask more than one move)
    if (T.key === 'white') first = after.P[0].moves.split(' ')[0];
  }
  // lines that no screen shows afterwards: with another first move than 1.e4 the Open Sicilian and the gambits are off,
  // and a gambit is off too when his White no longer leads to it (applyRep, js/app.js)
  const now1 = res.writes.white && applyOwn(white.P, white.order, res.writes.white, white);
  if (now1) for (const T of trees) {
    if (T.key !== 'najdorf' && !T.gambit) continue;
    const off = (was === 'e4' && first !== 'e4') || (T.gambit && leadsTo(here ? { ...white, P: here.P } : white, T) && !leadsTo({ ...white, P: now1.P }, T));
    if (!off) continue;
    const r = applyOwn(T.P, T.order, docs[T.key] || emptyDoc(T.id), T), base = res.writes.white.base;
    stop(r ? r.P : T.P, [], T, !!base && base.on === false);
  }
  res.stops = { n: stopped.length, at: stopped.length && stopped.every(x => x === stopped[0]) ? stopped[0] : null };
  res.left = [...groups.values()].sort((a, b) => b.n - a.n || a.ply - b.ply);
  res.chapters = Object.values(res.rows).filter(r => r.add).length;
  return res;
}
