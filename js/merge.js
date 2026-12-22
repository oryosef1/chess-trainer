// Merging what two devices saved (pure: no DOM, no store; tests/merge.test.mjs). The start from this device's copy (js/app.js startRefresh,
// mergeServer) and the held writes of a device that was offline (js/store.js journal) both end here, so a stale copy never replaces another
// device's newer progress: cards and deck items go one by one to the later review, the settings go three ways (the copy the start began from, ours,
// the server's), counters add what each side did, per-day and per-id maps merge key by key, id lists join.
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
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
const stamp = x => num(x.last) || num(x.learnedAt);
const count = x => num(x.reps) + num(x.lapses) + num(x.step);
export function itemWins(a, b) {
  if (!b) return true; if (!a) return false;
  if (stamp(a) !== stamp(b)) return stamp(a) > stamp(b);
  if (!!a.retired !== !!b.retired) return !!a.retired;
  return count(a) > count(b);
}
// -> the later of two states of one item (ours on a tie)
export const mergeItem = (ours, theirs) => (itemWins(theirs, ours) ? theirs : ours);

// ---- the settings document (S.meta) ----
// Fields that count (both sides' work adds up: new - base from each side) and fields that only grow (the better of the two). A per-day map
// (hist) and a per-id map (devs) merge key by key, a list of ids (converted, fzFixed, rookDone, bossBeaten, convBad, puz.seen ...) joins. What is
// left, a scalar both sides changed (a rating, a setting), goes to ours: the open app's value, written last.
const COUNTERS = new Set(['xp.total', 'puz.games', 'puz.solved', 'calc.games', 'calc.solved', 'rush.runs']);
const MAXED = p => /^(rush|vision|hist|daily|devs|bcNoTempt|skillWeeks|see|spar|fpSeen|weekSeen)\b/.test(p) || /(^|\.)(best|bestStreak|streak|longest)$/.test(p);
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const union = (a, b) => { const seen = new Set(a.map(x => JSON.stringify(x))), out = [...a]; for (const x of b) { const k = JSON.stringify(x); if (!seen.has(k)) { seen.add(k); out.push(x); } } return out; };
function mg(path, b, o, t) {
  if (same(o, t)) return o;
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
  if (path === 'daily' && isObj(o) && isObj(t) && o.date !== t.date) return String(o.date) > String(t.date) ? o : t; // (another day: the later day's record is the day)
  if (path === 'weekGoal' && isObj(o) && isObj(t) && o.week !== t.week) return String(o.week) > String(t.week) ? o : t; // (the later week's goal, whole)
  if (Array.isArray(o) && Array.isArray(t)) return union(o, t);
  if (isObj(o) && isObj(t)) {
    const out = {}, B = isObj(b) ? b : {};
    for (const k of new Set([...Object.keys(o), ...Object.keys(t)])) { const v = mg(path ? path + '.' + k : k, B[k], o[k], t[k]); if (v !== undefined) out[k] = v; }
    return out;
  }
  if (typeof o === 'number' && typeof t === 'number') {
    if (COUNTERS.has(path) && typeof b === 'number' && o >= b && t >= b) return b + (o - b) + (t - b);
    if (MAXED(path)) return Math.max(o, t);
    if (/^learnDays\./.test(path)) return Math.min(o, t); // the day's learning was first done at the earlier time (js/day.js, the streak)
    return o;
  }
  if (o === undefined) return t; // (only the other side has it, and it changed it: kept)
  return o;
}
// base: the settings the start began from (null: none known); ours: the open app's; theirs: the server's -> the merged settings (a new object)
export function mergeMeta(base, ours, theirs) { return mg('', base || {}, ours || {}, theirs || {}); }
