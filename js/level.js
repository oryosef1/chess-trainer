// The player's level, from one place: what the coach, the drills, the verdicts and the warm-up go by for a beginner. Pure, no imports.
// Every number is a rating on the site's scale and an estimate. A level of null is "not known": then everything stays as it was.
export const LOW = 1200;        // above this nothing here changes anything
export const WEAK_UNDER = 1000; // below: the coach and the play-outs are a weak player (js/weakbot.js)
export const WEAK_MIN = 400, WEAK_MAX = 1100;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const to50 = x => Math.round(x / 50) * 50;

// what his games say (the median of the newest ones), else what he said himself; null when neither. js/app.js myLevel() is this.
export function ratedLevel(elos = [], self = null) {
  const e = elos.slice(0, 30).filter(Boolean).sort((a, b) => a - b);
  return e.length ? e[e.length >> 1] : self || null;
}

// The level the helpers go by. `unrated`: the number in `self` is the one the app assumed for him, so it does not count; then only a
// puzzle rating that ten puzzles have settled does.
export function playerLevel({ elos = [], self = null, unrated = false, puz = null } = {}) {
  const rated = ratedLevel(elos, unrated ? null : self);
  if (rated) return rated;
  return puz && puz.games >= 10 && puz.rating ? puz.rating : null;
}

export const isLow = level => level != null && level <= LOW;

// ---------- the weak coach ----------
export const weakCoach = level => level != null && level < WEAK_UNDER;
export const weakStart = level => clamp(to50(level), WEAK_MIN, WEAK_UNDER);
// after a game: score 1 = he won, 0 = he lost
export const weakNext = (elo, score) => clamp(elo + (score === 1 ? 50 : score === 0 ? -50 : 0), WEAK_MIN, WEAK_MAX);

// ---------- the drills ("Is it safe?", "His threats", "Count the swap", "Punish his mistake") ----------
export const DRILL_MIN = 400, QUICK_ANSWERS = 12;
// the rating a drill with no answers yet starts from: his puzzle rating once ten puzzles settled it, else his level; never above the usual
export function drillStart(level, puz, usual) {
  if (!isLow(level)) return usual;
  const from = puz && puz.games >= 10 && puz.rating ? puz.rating : level;
  return clamp(to50(from), DRILL_MIN, usual);
}
// The rating after an answer (`rate` is js/bc.js drillRate; D: { rating, games }). For a beginner: double steps for the first answers, and
// a hand-made item, whose scale starts at about 1250, never counts as harder than he is (a miss would cost next to nothing and a right
// answer lift him past what he can do). `real`: the item is a puzzle with a measured rating, which counts as it is.
export function nextDrillRating(rate, level, D, itemR, ok, mult = 1, real = false) {
  if (!isLow(level)) return rate(D.rating, D.games, itemR, ok, mult);
  const r = rate(D.rating, D.games, real ? itemR : Math.min(itemR, D.rating), ok, mult * (D.games < QUICK_ANSWERS ? 2 : 1));
  return Math.max(DRILL_MIN, r);
}

// "Count the swap", "His threats" and "Punish his mistake" have easy questions of their own (data/easy-*.json, tools/make_easy.mjs), for a
// beginner until the drill's rating reaches this: from there on the drill's usual questions fit him.
export const EASY_DRILL_UNDER = 1100;
export const easyDrill = (level, rating) => isLow(level) && rating < EASY_DRILL_UNDER;

// ---------- the warm-up (the day's 5 slow puzzles) ----------
export const EASY_WARM_UNDER = 800; // below: only mates in 1 or 2 and pieces that hang
export const easyWarm = level => level != null && level < EASY_WARM_UNDER;

// ---------- a run of misses (puzzles and the drills) ----------
export const MISS_RUN = 5;
export const EASIER = 'That was a hard run. Here is an easier one.', TAKE_TIME = 'That was a hard run. Take your time here.';
// Misses in a row, for a beginner. answered(ok, r): r is how hard the question was. ease(q, i, rate): call before q[i] is asked; after
// MISS_RUN misses it brings the easiest of what is left to q[i] and returns the sentence to show (true of it), else ''. Entries marked
// `replay` (a missed one asked once more) stay where they are.
export function missRun(level) {
  let run = 0, last = 0;
  const due = () => isLow(level) && run >= MISS_RUN;
  return {
    due,
    answered(ok, r) { run = ok ? 0 : run + 1; last = r; },
    ease(q, i, rate) {
      if (!due()) return '';
      run = 0;
      let best = i;
      for (let k = i + 1; k < q.length; k++) if (!q[k].replay && rate(q[k]) < rate(q[best])) best = k;
      [q[i], q[best]] = [q[best], q[i]];
      return rate(q[i]) < last ? EASIER : TAKE_TIME;
    },
  };
}

// ---------- "What is he threatening?" (the coach's game) ----------
// Asked only when he really threatens something clear (js/truth.js directThreat). `asks` is the player's choice: 'off'; 'few' (at most `max`
// a game, at least `gap` of his own moves apart, and not on a turn where the coach says something else); 'every' (each threat, no limit).
export const askLimits = level => (isLow(level) ? { max: 6, gap: 3 } : { max: 3, gap: 5 });
// threat: there is one to ask about. news: the coach says something else on this turn. asked: questions so far in this game;
// last: the move of his the latest one was on (null: none); move: this one. mate1: he has a mate in one, which comes before the limit and the
// spacing (the caller passes no `news` for the messages it comes before).
export function askThreat({ asks = 'few', threat = true, coached = true, level = null, asked = 0, last = null, move = 0, news = false, mate1 = false }) {
  if (asks === 'off' || !threat) return false;
  if (asks === 'every') return true;
  if (!coached || news) return false;
  const { max, gap } = askLimits(level);
  return mate1 || (asked < max && (last == null || move - last >= gap));
}
// A longer mate he threatens is not asked about: one line says it, at most once in MATE_GAP of his moves. last: the move of the latest line.
export const MATE_GAP = 5;
export const sayMate = ({ asks = 'few', coached = true, last = null, move = 0 }) => asks !== 'off' && (coached || asks === 'every') && (last == null || move - last >= MATE_GAP);

// ---------- verdicts ----------
export const KEEPS_WIN = 75, LOSES_LITTLE = 10, WINNING = 70, NOT_WINNING = 60; // win %
// For a player under 1000, is a move that is not the best good enough? best, tried: the chances after the best move and after his;
// bestMate, triedMate: each mates by force. -> 'wins' (it keeps a clearly winning position) | 'fine' (it loses little) | null (as before).
// Never a move that throws a win away or misses a forced mate.
export function nearEnough(level, { best, tried, bestMate = false, triedMate = false }) {
  if (!weakCoach(level) || best == null || tried == null || (bestMate && !triedMate)) return null;
  if (tried >= KEEPS_WIN) return 'wins';
  return best - tried <= LOSES_LITTLE && !(best >= WINNING && tried < NOT_WINNING) ? 'fine' : null;
}
