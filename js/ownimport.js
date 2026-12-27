// From a read PGN (js/pgntree.js) to lines of your own (docs/specs/2026-12-27-own-openings.md, step 2). Pure: no DOM, no store.
// The names and moves come from someone else's file: names are cleaned (own.js cleanName), moves were played on a board by the reader.
//   chaptersOf(games)                -> [{ i, n, name, color: 'w'|'b', skip, root, bad, on }]
//   linesOfChapter(chapter, color)   -> { lines: [{ m: 'e4 e5 Nf3', name }], marked }
//   planImport({ chapters, trees, docs, startersOff, now, imp }) -> what "Add" would write, and what the report says
import { applyOwn, cleanName, emptyDoc, lineKey, plyText } from './own.js';

export const MAX_LINES = 1000;          // own lines a tree: the cards of 2,000 would not fit in their document
export const MAX_DOC = 900 * 1024;      // of the 1 MiB a document holds

const mineAt = (color, i) => (color === 'w' ? i % 2 === 0 : i % 2 === 1);
const real = s => { const t = cleanName(s); return t && !/^[?.\s*-]*$/.test(t) ? t : ''; };

/* ---------- chapters ---------- */
// the study's name in front of every chapter's ("Study name: Chapter name") says nothing
function eventPrefix(games) {
  const events = games.map(g => g.tags.Event || '');
  const at = events[0] ? events[0].indexOf(': ') : -1;
  if (games.length < 2 || at < 1) return '';
  const head = events[0].slice(0, at + 2);
  return events.every(e => e.startsWith(head) && e.length > head.length) ? head : '';
}
function chapterNames(games) {
  const head = eventPrefix(games), same = games.length > 1 && games.every(g => (g.tags.Event || '') === (games[0].tags.Event || ''));
  return games.map((g, i) => real(g.tags.ChapterName)
    || (!same && real((g.tags.Event || '').slice(head.length)))
    || real(g.tags.White)           // (course exports: one Event for all, the chapter's name where White stands)
    || real(g.tags.Event)
    || `Chapter ${i + 1}`);
}

// the player's side has one move per position: the other side is where a chapter branches
function branches(node, ply, out) {
  if (node.kids.length > 1) out[ply % 2 ? 'b' : 'w']++;
  if (!node.kids.length && ply) out.ends[ply % 2 ? 'w' : 'b']++; // who moved last
  for (const k of node.kids) branches(k, ply + 1, out);
  return out;
}
function guessColors(games) {
  const counts = games.map(g => branches(g.root, 0, { w: 0, b: 0, ends: { w: 0, b: 0 } }));
  const sure = games.map((g, i) => {
    const o = String(g.tags.Orientation || '').toLowerCase();
    if (o === 'white' || o === 'black') return o[0];
    const c = counts[i];
    return c.w < c.b ? 'w' : c.b < c.w ? 'b' : null;
  });
  // chapters that do not say: as most of the file, else by who moves last
  const tally = { w: 0, b: 0 };
  for (const c of sure) if (c) tally[c]++;
  if (tally.w === tally.b) for (const c of counts) { tally.w += c.ends.w / 1000; tally.b += c.ends.b / 1000; }
  const most = tally.b > tally.w ? 'b' : 'w';
  return sure.map(c => c || most);
}

export function chaptersOf(games) {
  const names = chapterNames(games), colors = guessColors(games);
  return games.map((g, i) => ({ i, n: i + 1, name: names[i], color: colors[i], skip: g.skip, root: g.root, bad: g.bad, on: !g.skip }))
    .filter(c => c.skip || c.root.kids.length || c.bad.length);
}

/* ---------- lines ---------- */
const cache = new WeakMap(); // by chapter root: { w, b }
// Every way from the start to an end, for the side `color`: your moves marked ? or ?? are left out, and a line ends on your move.
export function linesOfChapter(chapter, color) {
  let both = cache.get(chapter.root);
  if (!both) cache.set(chapter.root, both = {});
  if (both[color]) return both[color];
  const paths = [], path = [];
  let marked = 0;
  const walk = node => {
    let went = false;
    for (const kid of node.kids) {
      if (mineAt(color, path.length) && (kid.q === 2 || kid.q === 4)) { marked++; continue; }
      went = true;
      path.push(kid.san); walk(kid); path.pop();
    }
    if (!went) {
      let n = path.length;
      while (n > 0 && !mineAt(color, n - 1)) n--;
      if (n) paths.push(path.slice(0, n));
    }
  };
  walk(chapter.root);
  // one line is enough where another goes the same way and further
  const longer = new Set(), seen = new Set();
  for (const p of paths) { let s = ''; for (let i = 0; i < p.length - 1; i++) { s = i ? s + ' ' + p[i] : p[i]; longer.add(s); } }
  const lines = [], heads = new Set();
  for (const p of paths) {
    const m = p.join(' ');
    if (longer.has(m) || seen.has(m)) continue;
    seen.add(m);
    // "Main line" for the first; another is named by the move where it leaves those before it
    let s = '', k = 0;
    for (; k < p.length; k++) { s = k ? s + ' ' + p[k] : p[k]; if (!heads.has(s)) break; }
    const name = !lines.length ? 'Main line' : `${mineAt(color, k) ? 'With' : 'Against'} ${plyText(k, p[k])}`;
    s = '';
    for (let i = 0; i < p.length; i++) { s = i ? s + ' ' + p[i] : p[i]; heads.add(s); }
    lines.push({ m, name });
  }
  return both[color] = { lines, marked };
}

/* ---------- where they go ---------- */
// trees: the player's openings, [{ key, id (its document), side: 'w'|'b', slot: 'w'|'e4'|'d', skip, gambit, P, order }] (P: without his changes)
function treeFor(trees, color, m) {
  if (color === 'w') return (m.startsWith('e4 c5 ') && trees.find(t => t.key === 'najdorf')) || trees.find(t => t.key === 'white') || null;
  const slot = m.startsWith('e4 ') ? 'e4' : 'd';
  return trees.find(t => t.side === 'b' && t.slot === slot && !t.gambit) || null;
}
const liveCount = lines => Object.values(lines || {}).reduce((n, e) => n + (e && !e.off ? 1 : 0), 0);
export const bytesOf = doc => new TextEncoder().encode(JSON.stringify(doc)).length;

export function planImport({ chapters, trees, docs = {}, startersOff = false, now = Date.now(), imp = 'i' + now.toString(36) }) {
  const res = { lines: 0, chapters: 0, writes: {}, over: null, also: 0, kept: 0, replaced: 0, marked: 0, have: 0, noPlace: 0, setup: 0, variant: 0, bad: [], colors: new Set() };
  const by = new Map(); // tree -> Map(hash -> line)
  for (const ch of chapters) {
    if (ch.skip) { res[ch.skip]++; continue; }
    if (!ch.on) continue;
    for (const b of ch.bad) res.bad.push({ n: ch.n, ply: b.ply, san: b.san, kind: b.kind });
    const { lines, marked } = linesOfChapter(ch, ch.color);
    res.marked += marked;
    for (const L of lines) {
      const T = treeFor(trees, ch.color, L.m + ' ');
      if (!T) { res.noPlace++; continue; }
      const map = by.get(T) || by.set(T, new Map()).get(T), h = lineKey(L.m);
      if (!map.has(h)) map.set(h, { m: L.m, n: L.name, g: ch.name, ch: ch.i });
    }
  }
  // the limit first: what is over it is not worked out
  for (const [T, map] of by) {
    const old = (docs[T.key] || {}).lines || {};
    const n = liveCount(old) + [...map.keys()].filter(h => !old[h] || old[h].off).length;
    if (n > MAX_LINES && (!res.over || n > res.over)) res.over = n;
  }
  if (res.over) return res;
  const used = new Set();
  for (const [T, map] of by) {
    const doc = docs[T.key] || emptyDoc(T.id), out = { ...doc, lines: { ...doc.lines }, ans: { ...doc.ans } };
    let i = 0, last = out.last || 0;
    // one time for the whole import, after whatever it replaces: among its lines only the place in the file says which is first
    // (and after every line that is here: what was imported before stays asked, also against a device whose clock is behind)
    const at = Object.values(out.lines).reduce((a, e) => Math.max(a, ((e && e.at) || 0) + 1), now);
    for (const [h, L] of map) {
      const old = out.lines[h];
      if (old && !old.off) { res.have++; continue; }
      out.lines[h] = { m: L.m, n: L.n, g: L.g, src: 'pgn', at, i: i++, imp };
      last = Math.max(last, at);
    }
    if (!i) continue;
    if (startersOff && !(doc.base && doc.base.on === false)) {
      const at = Math.max(now, ((doc.base && doc.base.at) || 0) + 1);
      out.base = { on: false, at, imp };
      last = Math.max(last, at);
    }
    out.last = last;
    if (bytesOf(out) > MAX_DOC) { res.over = liveCount(out.lines); res.writes = {}; res.lines = 0; return res; }
    const after = applyOwn(T.P, T.order, out, T), before = applyOwn(T.P, T.order, doc, T);
    let taught = 0;
    for (const P of after ? after.P : []) {
      const e = P.own && out.lines[P.own];
      if (!e || e.imp !== imp) continue;
      taught++; used.add(map.get(P.own).ch);
    }
    res.kept += Math.max(0, after.kept - (before ? before.kept : 0));
    if (!taught) continue; // nothing of the file would be seen here: nothing is written
    res.lines += taught;
    res.writes[T.key] = out;
    // two moves in one position: written down, so that no later order of lines changes which one is asked
    for (const [pos, set] of after.also || []) {
      const old = out.acc && out.acc[pos], too = { ...(old && !old.off ? old.too : null) };
      const san = old && !old.off ? old.san : after.ans.get(pos);
      const more = [...set].filter(m => m !== san && !too[m]);
      if (!more.length) continue;
      for (const m of more) too[m] = imp;
      const when = Math.max(now, ((old && old.at) || 0) + 1);
      out.acc = { ...out.acc, [pos]: { san, too, at: when } };
      out.last = Math.max(out.last, when);
    }
    res.colors.add(T.side);
    // positions, not moves: "In 3 positions you have two moves"
    res.also += Math.max(0, (after.also ? after.also.size : 0) - (before && before.also ? before.also.size : 0));
    if (!(out.base && out.base.on === false)) res.replaced += Math.max(0, after.cut.length + after.gone.length - (before ? before.cut.length + before.gone.length : 0));
  }
  res.chapters = used.size;
  return res;
}
