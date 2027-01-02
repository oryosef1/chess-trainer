// Merging what two devices saved (pure: no DOM, no store; tests/merge.test.mjs). The start from this device's copy (js/app.js startRefresh,
// mergeServer) and the held writes of a device that was offline (js/store.js journal) both end here, so a stale copy never replaces another
// device's newer progress: cards and deck items go one by one to the later review, the settings go three ways (the copy the start began from, ours,
// the server's), counters add what each side did, per-day and per-id maps merge key by key, id lists join, and a player's own opening changes
// ('own' documents) merge entry by entry (js/own.js).
import { mergeOwn, isOwnDoc } from './own.js';
export { isOwnDoc }; // (js/app.js applyJournal reads it from here, beside the merge it chooses)
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// the same document whatever the order of its keys (a database may hand a map's keys back in another order)
export const equalDoc = (a, b) => same(sorted(a), sorted(b));
const sorted = x => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sorted(x[k])])) : x);
const num = x => (typeof x === 'number' && Number.isFinite(x) ? x : 0);

// ---- cards: one card of a move-card map (js/cards.js) ----
// the later state of a card: reviewed later (`last`); a tie goes to the one with more reviews and slips, then to the one learned earlier (a card
// made fresh by a stale start must not beat the real one)
export function cardWins(a, b) {
  if (!b) return true; if (!a) return false;
  if (num(a.last) !== num(b.last)) return num(a.last) > num(b.last);
  const n = c => num(c.reps) + num(c.lapses);
  if (n(a) !== n(b)) return n(a) > n(b);
  return num(a.learnedAt || Infinity) < num(b.learnedAt || Infinity);
}
// -> the merged map (a new object): every card either side has, the later state of each
export function mergeCards(ours, theirs) {
  const out = {}, o = ours || {}, t = theirs || {};
  for (const id of new Set([...Object.keys(o), ...Object.keys(t)])) out[id] = cardWins(t[id], o[id]) && t[id] ? t[id] : (o[id] || t[id]);
  return out;
}
// ---- deck items ----
export const itemStamp = x => num(x.last) || num(x.learnedAt);
const count = x => num(x.reps) + num(x.lapses) + num(x.step);
export function itemWins(a, b) {
  if (!b) return true; if (!a) return false;
  if (itemStamp(a) !== itemStamp(b)) return itemStamp(a) > itemStamp(b);
  if (!!a.retired !== !!b.retired) return !!a.retired;
  if (!!a.off !== !!b.off) return !!a.off; // (the surprise of a put-away prep that was then deleted)
  return count(a) > count(b);
}
// -> the later of two states of one item (ours on a tie)
// a game's review: what either device went through counts (moves seen, summary opened, finished); any other field is ours where both have it
export function mergeReview(ours, theirs) {
  const o = ours || {}, t = theirs || {}, r = { ...t, ...o };
  for (const k of ['seen', 'right']) if (o[k] && t[k] && !same(o[k], t[k])) r[k] = [...new Set([...o[k], ...t[k]])].sort((a, b) => a - b); // (plies shown; plies answered right)
  if (o.flags || t.flags) r.flags = { ...t.flags, ...o.flags };
  for (const k of Object.keys(t)) if (t[k] === true) r[k] = true;
  if (t.done && t.at && !(o.done && o.at <= t.at)) r.at = t.at; // (the first finish: both devices must come to the same review, or they would write it in turns)
  return r;
}
export const mergeItem = (ours, theirs) => (isOwnDoc(ours) || isOwnDoc(theirs) ? mergeOwn(ours, theirs) : itemWins(theirs, ours) ? theirs : ours);

// ---- one finished game analysed on two devices ----
// The deeper of two checks of the same moves: the full engine's over the lite one's, then the later rule (g.deep.r), then the later check.
const movesOf = g => g.uci || g.san;
const rankOf = d => [d.engine === 'lite' ? 0 : 1, d.r || 1, d.at || 0];
export function deeperThan(a, b) { // -> true: `a`'s analysis is to be kept over `b`'s
  if (!a || !a.deep || a.pending || !b || !same(movesOf(a), movesOf(b))) return false;
  if (!b.deep) return true;
  const x = rankOf(a.deep), y = rankOf(b.deep), i = x.findIndex((v, n) => v !== y[n]);
  return i >= 0 && x[i] > y[i];
}
// what a check leaves in a game: the evaluations and what was worked out from them (the threats found are put together)
export const ANALYSIS = ['ev', 'deep', 'anav', 'cls', 'clsv', 'lab', 'labv', 'labm', 'qp', 'skf', 'skfv', 'half', 'early'];
export function withDeeper(mine, theirs) { // `mine` itself, unless theirs is the deeper: then a copy of mine with their analysis
  if (!deeperThan(theirs, mine)) return mine;
  const out = { ...mine };
  for (const k of ANALYSIS) if (theirs[k] !== undefined) out[k] = theirs[k]; else delete out[k];
  if (theirs.thr) out.thr = { ...theirs.thr, p: { ...(mine.thr && mine.thr.v === theirs.thr.v ? mine.thr.p : {}), ...theirs.thr.p } };
  return out;
}

// ---- one coach game ended twice (two tabs on one unfinished game, docs/specs/2026-12-30-coach-games-kept.md) ----
// Both endings have the game's id. The longer one is the game; two of one length with other moves: the later. -> true when `a` takes `b`'s place
export const coachBeats = (a, b) => !!(a && b && a.coach && b.coach && a.san && b.san) && (a.san.length !== b.san.length ? a.san.length > b.san.length : a.end > b.end && a.san.join(' ') !== b.san.join(' '));
// What an ending adds to the coach's record: a game counts once, and the ending that takes the other's place takes its result's place too.
// seen (this device's last games, both tabs read it): [{ id, coach, san, end, score, rec }] -> { rec, seen, first }
export function countCoach(rec, seen, { id, san, end, score, mine = true }) {
  const key = s => (s === 1 ? 'wins' : s === 0 ? 'losses' : 'draws'), mark = { id, coach: true, san, end, score }, old = seen.find(x => x.id === id), out = { ...rec };
  if (old && !coachBeats(mark, old)) return { rec: out, seen, first: false };
  if (mine) { // (not a game against a person's bot: that one is not on the coach's record)
    if (!old) out.games++;
    else { if (out.games < old.rec.games) Object.assign(out, old.rec); out[key(old.score)] = Math.max(0, out[key(old.score)] - 1); } // (the other tab's count may not have arrived)
    out[key(score)]++;
  }
  const { games, wins, draws, losses } = out;
  return { rec: out, seen: [...seen.filter(x => x.id !== id), { ...mark, rec: { games, wins, draws, losses } }].slice(-20), first: !old };
}

// ---- the settings document (S.meta) ----
// Fields that count (both sides' work adds up: new - base from each side) and fields that only grow (the better of the two). A per-day map
// (hist) and a per-id map (devs) merge key by key, a list of ids (converted, fzFixed, rookDone, bossBeaten, convBad, puz.seen ...) joins. What is
// left, a scalar both sides changed (a rating, a setting), goes to ours: the open app's value, written last.
const COUNTERS = new Set(['xp.total', 'puz.games', 'puz.solved', 'calc.games', 'calc.solved', 'rush.runs']);
// Today's record counts too (both devices' answers add up, from what the base had of the same day). The days gone by (`hist`) take the better of two.
const DAY_COUNT = /^daily\.(newPos|newMoves|ref|convert|rush|spar|sparLines|puzzles|missedRev|calc|bc|bforce|thr|thrNew|swap|pun|coach|lesson|eg|rc|rcNew|rookc|rookend|runs|clean|warm|surFollow|reviewSecs|reviewItems)$|^daily\.(newBy|blockSecs|blockItems|ss)\./;
const counts = p => COUNTERS.has(p) || DAY_COUNT.test(p);
const MAXED = p => /^(rush|vision|hist|daily|devs|bcNoTempt|skillWeeks|see|spar|fpSeen|weekSeen|deckAt|itemsAt|cardsAt|lessonAt)\b/.test(p) || /(^|\.)(best|bestStreak|streak|longest)$/.test(p);
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const union = (a, b) => { const seen = new Set(a.map(x => JSON.stringify(x))), out = [...a]; for (const x of b) { const k = JSON.stringify(x); if (!seen.has(k)) { seen.add(k); out.push(x); } } return out; };
// ---- preps (S.meta.preps, docs/specs/2026-12-18-prep.md) ----
// One prep is one record, by its id: a union of the two lists would hold a changed prep twice and bring a deleted one back. A field one side
// changed is that side's (ours when both did); of two answers after the game the later one (answerAt), with its date, wins. A prep the copy the
// start began from holds and one side no longer has was deleted there.
function mergePreps(b, o, t) {
  const by = l => new Map((Array.isArray(l) ? l : []).filter(p => p && p.id).map(p => [p.id, p]));
  const B = by(b), O = by(o), T = by(t), out = [];
  for (const id of new Set([...O.keys(), ...T.keys()])) {
    const x = B.get(id), y = O.get(id), z = T.get(id);
    if (!y || !z) { if (!x) out.push(y || z); continue; }
    const m = {};
    for (const k of new Set([...Object.keys(y), ...Object.keys(z)])) { const v = x && same(y[k], x[k]) ? z[k] : y[k] !== undefined ? y[k] : z[k]; if (v !== undefined) m[k] = v; }
    if (y.spars && z.spars) m.spars = union(y.spars, z.spars).sort((p, q) => num(p.at) - num(q.at)).slice(-20); // (history only grows)
    if (y.drilled && z.drilled) m.drilled = y.drilled > z.drilled ? y.drilled : z.drilled;
    const last = num(z.answerAt) > num(y.answerAt) ? z : y;
    if (last.answerAt) Object.assign(m, { answer: last.answer, answerAt: last.answerAt, date: last.date });
    out.push(m);
  }
  return out.sort((p, q) => num(q.at) - num(p.at)).slice(0, 12); // (newest first, at most 12, as prepSave keeps them)
}
// ---- deletion marks of typed games (S.meta.otbDel, js/otb.js) ----
// id -> { at, off }: of two marks of one game the later one is the answer (a tie: off, so that nothing is lost), whatever the base says; only the
// latest DEL_KEPT are kept
export const DEL_KEPT = 200;
export function mergeMarks(ours, theirs) {
  const all = { ...(ours || {}) };
  for (const [id, m] of Object.entries(theirs || {})) { const o = all[id]; if (!o || num(m.at) > num(o.at) || (num(m.at) === num(o.at) && m.off)) all[id] = m; }
  return Object.fromEntries(Object.entries(all).sort(([i, a], [j, b]) => num(b.at) - num(a.at) || (i < j ? -1 : 1)).slice(0, DEL_KEPT));
}
function mg(path, b, o, t, apart, zero) {
  // (zero: inside `daily` and the base has a day's record: a count it lacks, or one of a day that began since, started at 0)
  if (path === 'daily') zero = isObj(b);
  // apart: ours' changes since the base are known not to be in theirs, so two equal counts are two pieces of work, not one seen twice
  if (zero && b === undefined && DAY_COUNT.test(path)) b = 0;
  if (same(o, t) && !(apart && isObj(o))) { return apart && counts(path) && typeof b === 'number' && o >= b ? o + o - b : o; }
  // proofs of delivery (js/store.js): the highest number of each page, and of each deletion, whatever the other side or the base say
  if (path === 'acks' || path === 'dels') { const out = { ...t }; for (const [k, n] of Object.entries(o || {})) out[k] = Math.max(num(out[k]), num(n)); return out; }
  if (path === 'preps') return mergePreps(b, o, t);
  if (path === 'otbDel' || path === 'wrongDel') return mergeMarks(o, t); // (wrongDel: games a wrong name brought, js/whois.js)
  if (same(o, b)) return t;
  if (same(t, b)) return o;
  if (path === 'xp' && isObj(o) && isObj(t)) {
    const B = isObj(b) ? b : {}, out = { ...t, ...o };
    out.total = typeof B.total === 'number' ? B.total + (num(o.total) - B.total) + (num(t.total) - B.total) : Math.max(num(o.total), num(t.total)); // (no base: the shared history must not be counted twice)
    if (o.day !== t.day) { const later = String(o.day) > String(t.day) ? o : t; out.day = later.day; out.today = later.today; }
    else if (B.day === o.day) out.today = num(B.today) + (num(o.today) - num(B.today)) + (num(t.today) - num(B.today));
    else out.today = Math.max(num(o.today), num(t.today));
    return out;
  }
  // a gambit started or put away (js/repcat.js setGambit): one device's whole switch, the later one
  if (/^gambits\.[^.]+$/.test(path) && isObj(o) && isObj(t)) return num(o.at) >= num(t.at) ? o : t;
  if (/^opReset\.[^.]+$/.test(path) && isObj(o) && isObj(t)) { // an opening started over (js/openreset.js): the later time, whole; the same one brought back on one side stays so
    if (num(o.at) !== num(t.at)) return num(o.at) > num(t.at) ? o : t;
    return o.undone || t.undone ? { ...o, undone: true } : o;
  }
  if (path === 'daily' && isObj(o) && isObj(t) && o.date !== t.date) return String(o.date) > String(t.date) ? o : t; // (another day: the later day's record is the day)
  // one week's choice, whole (the goal, the three focus spots, the skill of the week): the later week's, and for the same week the server's
  if ((path === 'weekGoal' || path === 'focus' || path === 'skillWeek') && isObj(o) && isObj(t)) return String(o.week) > String(t.week) ? o : t;
  if (Array.isArray(o) && Array.isArray(t)) return union(o, t);
  if (isObj(o) && isObj(t)) {
    const out = {}, B = isObj(b) && !(path === 'daily' && b.date !== o.date) ? b : {}; // (a base of another day says nothing about this one)
    for (const k of new Set([...Object.keys(o), ...Object.keys(t)])) { const v = mg(path ? path + '.' + k : k, B[k], o[k], t[k], apart, zero); if (v !== undefined) out[k] = v; }
    // a drill's record with no rated answer is a default the page made for itself (js/app.js puzState, drillState): it does not stand against a real one
    if (o.games === 0 && !num(B.games) && num(t.games) > 0) for (const k of ['rating', 'games', 'solved', 'right']) if (t[k] !== undefined && (k === 'rating' || !num(o[k]))) out[k] = t[k];
    return out;
  }
  if (typeof o === 'number' && typeof t === 'number') {
    if (counts(path) && typeof b === 'number' && o >= b && t >= b) return b + (o - b) + (t - b);
    if (MAXED(path)) return Math.max(o, t);
    if (/^learnDays\./.test(path)) return Math.min(o, t); // the day's learning was first done at the earlier time (js/day.js, the streak)
    return o;
  }
  if (o === undefined) return t; // (only the other side has it, and it changed it: kept)
  return o;
}
// May two equal counts be taken for two pieces of work? Yes when this page (`sid`) saved something since the base, theirs holds none of it, and
// theirs holds nothing that ours took in from a third page since the base (`acks`: the number of each page's latest write, js/store.js)
export function apartFrom(base, ours, theirs, sid) {
  const b = (base && base.acks) || {}, t = (theirs && theirs.acks) || {};
  return (((ours && ours.acks) || {})[sid] || 0) > (b[sid] || 0) && (t[sid] || 0) <= (b[sid] || 0) && !Object.entries((ours && ours.acks) || {}).some(([s, n]) => s !== sid && n > (b[s] || 0) && (t[s] || 0) >= n);
}
// base: the settings the start began from (null: none known); ours: the open app's; theirs: the server's -> the merged settings (a new object)
export function mergeMeta(base, ours, theirs, apart = false) { return mg('', base || {}, ours || {}, theirs || {}, apart); }
