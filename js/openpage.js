// The Openings pages (docs/specs/2026-12-22-ui-plan.md, step 4), pure: an opening's chapters, which line is next, and which surprise may
// follow a line. No DOM and no app state: js/app.js gives it the trees, js/openui.js draws what it returns.
import { Chess } from '../lib/chess.js';

export const MAX_CHAPTERS = 8;    // back, two buttons, the chapters and one more row: 12 actions before a chapter is opened
export const SUR_PER_DAY = 3;     // surprises that may follow a line, a day

const groupsOf = P => [...new Set(P.map(x => x.group || ''))];
const inGroup = (P, g) => P.filter(x => (x.group || '') === g);

// parts: [{ key, name, P }]. The first is the opening; each other one is one chapter of it (the Open Sicilian in White).
// -> [{ id, title, subs: [{ key, sid, title, lines }] }]; sid is the sparring scope of that group (<key>-g<n>, js/app.js vSpar)
export function chaptersOf(parts, { max = MAX_CHAPTERS } = {}) {
  const [main, ...joined] = parts;
  if (!main) return [];
  const sub = (part, g, i, title) => ({ key: part.key, sid: `${part.key}-g${i}`, title, lines: inGroup(part.P, g) });
  let list = groupsOf(main.P).map((g, i) => ({ id: `${main.key}-g${i}`, title: g || 'Lines', subs: [sub(main, g, i, null)] }));
  for (const part of joined) {
    const chapter = { id: part.key, title: part.name, joined: true, subs: groupsOf(part.P).map((g, i) => sub(part, g, i, g || null)) };
    // where its moves come up: after the other answers to 1...c5 (the parked Alapin's place, before the French)
    let at = list.findIndex(c => c.title.startsWith('Against the French'));
    if (at < 0) { const s = list.findIndex(c => c.title.includes('Sicilian')); at = s < 0 ? list.length : s + 1; }
    list.splice(at, 0, chapter);
  }
  if (list.length > max) {
    // the smallest groups become one chapter at the end, their names kept inside it (the first group and a joined opening stay)
    const size = c => c.subs.reduce((a, s) => a + s.lines.length, 0);
    const small = list.map((c, i) => ({ c, i })).filter(x => x.i > 0 && !x.c.joined).sort((a, b) => size(a.c) - size(b.c) || b.i - a.i).slice(0, list.length - max + 1);
    const gone = new Set(small.map(x => x.c));
    const subs = list.filter(c => gone.has(c)).flatMap(c => c.subs.map(s => ({ ...s, title: c.title })));
    list = [...list.filter(c => !gone.has(c)), { id: `${main.key}-more`, title: 'Other lines', subs }];
  }
  return list;
}

export const linesIn = chapter => chapter.subs.flatMap(s => s.lines);
export const chapterWith = (chapters, pred) => chapters.find(c => c.subs.some(s => s.lines.some(pred))) || null;

// The opening whose new line comes next, of those with a line to learn (in the plan's order): while the Alapin is parked the Open Sicilian is
// his only answer to 1...c5, so its moves of the day come first; else they take turns, every 8 new moves. (Today's plan uses it too.)
export function pickNew(learnable, { parked = false, newMoves = 0, left = () => 1 } = {}) {
  if (!learnable.length) return null;
  const sic = parked ? learnable.find(t => t.key === 'najdorf' && left(t) > 0) : null;
  return sic || learnable[Math.floor(newMoves / 8) % learnable.length];
}

// The one thing to do next: review what is due, else learn a line. block(t): why that opening takes no new moves now, or ''.
export function nextStep({ due = 0, learnable = [], block = () => '', ...pick }) {
  if (due > 0) return { kind: 'review', n: due };
  const open = learnable.filter(t => !block(t));
  if (open.length) return { kind: 'learn', tree: pickNew(open, pick) };
  return learnable.length ? { kind: 'blocked', why: block(learnable[0]) } : { kind: 'done' };
}

// the first sentence of a plan, for the one line under the board (the whole text stays under "More"); in Hebrew the stop may sit
// inside a move's isolate. A sentence of one to three words ("The main line.", "Equal.") is a label: the next one goes with it.
export function firstSentence(text) {
  const [one = '', two] = String(text || '').split(/(?<=[.!?]\u2069?)\s+(?=[A-Z\u0590-\u05FF\u2066])/);
  return two && one.split(/\s+/).length <= 3 ? `${one} ${two}` : one;
}

const posOf = c => c.fen().split(' ').slice(0, 3).join(' ');
const bare = san => (san || '').replace(/[+#!?]/g, '');   // (the line's own move is no surprise)
// the deepest ply of a line where his surprise (item: the position after it, and the move) starts, or -1. side: the player's colour.
export function surpriseStart(moves, side, item) {
  const c = new Chess(), sans = moves.split(' '), want = item.fen.split(' ').slice(0, 3).join(' '), u = item.lastUci || '';
  if (u.length < 4 || item.fen.split(' ')[1] !== side) return -1;
  let at = -1;
  for (let i = 0; i <= sans.length; i++) {
    if (c.turn() !== side) {
      const d = new Chess(c.fen());
      try { const m = d.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); if (posOf(d) === want && bare(m.san) !== bare(sans[i])) at = i; } catch (e) { /* not a move here */ }
    }
    if (i === sans.length) break;
    try { c.move(sans[i]); } catch (e) { break; }
  }
  return at;
}

// The one surprise to ask after these lines were learned or reviewed, or null. lines: [{ moves, side }] in the order they were done;
// due: the due surprise items; asked: how many followed a line today; skip: ids he passed on. The last line's deepest one first.
export function followUp({ lines, due, asked = 0, skip = new Set() }) {
  if (asked >= SUR_PER_DAY) return null;
  for (let k = lines.length - 1; k >= 0; k--) {
    let best = null, ply = -1;
    for (const item of due) {
      if (skip.has(item.id)) continue;
      const at = surpriseStart(lines[k].moves, lines[k].side, item);
      if (at > ply) { ply = at; best = item; }
    }
    if (best) return best;
  }
  return null;
}
