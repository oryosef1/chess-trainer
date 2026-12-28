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
