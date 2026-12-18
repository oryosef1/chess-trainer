// Or's and Bini's profiles: the two that used the app before strangers could (docs/specs/2026-12-19-new-users.md section 0). Whatever the
// app once decided by their Chess.com names is now each profile's own config in its saved data (S.meta; the fields are listed at
// `configured` in js/app.js). This is the one module that knows their names: tests/deor.test.mjs fails when another file in js/ names them.
// migrate() writes a legacy profile's config once, so their trees, preps, games, rules, seeds and texts stay as they were.
const OR = 'oryosef2030', BINI = 'bi-p';

// the config's version: a profile whose meta has it is set up (Today is its plan, not the welcome)
export const CFG_V = 1;
const CONFIG = {
  // White 1.e4; the Accelerated Dragon (his Caro-Kann kept, off: Or, 2026-12-16 "it looks more comfy"); the Grünfeld (his Slav kept, off:
  // "grunfeld is meant to be instead of what i do now against d4"); the prep for one game against the Najdorf player (2026-12-18).
  // The game rules on; the lessons' "mine" positions are from his games (owner); his 219 games analysed offline.
  [OR]: { rep: { w: 'white', e4: 'dragon', d: 'gr', prep: ['najdorf'], kept: ['caro', 'd'] }, rules: true, seed: 'or', owner: 1, legacy: 1 },
  // his own White (2.Nf3 Sicilian, Italian, Classical Caro); his Dragon by 2...g6 (2026-12-18; his Scandinavian kept, off: 2026-12-16);
  // his Grünfeld; rapid and blitz games; his 237 games analysed offline
  [BINI]: { rep: { w: 'white-b', e4: 'dragon-b', d: 'd-b', kept: ['scand'] }, games: 'blitz', seed: 'bini', legacy: 1 },
};
// their games analysed offline, shipped with the app: requested only for a profile whose config names one
const SEEDS = { or: 'data/games-seed.json', bini: 'data/games-seed-bi-p.json' };
export const seedUrl = key => (key && Object.hasOwn(SEEDS, key) ? SEEDS[key] : null);

// localhost ?dev (memory mode, nothing saved) opens as Or, the player of the browser tests and their backups
export const DEV_USER = OR;

// Once per profile: a legacy profile's meta takes its config. Fields it already has are kept (his own later choices win: the games he
// brings in, the game rules switch). -> true when the meta changed. A stranger's meta is never touched.
export function migrate(meta, user) {
  if (!meta || (meta.cfg || 0) >= CFG_V) return false;
  const u = String(user || '').toLowerCase();
  if (!Object.hasOwn(CONFIG, u)) return false;
  for (const [k, v] of Object.entries(CONFIG[u])) if (meta[k] == null) meta[k] = JSON.parse(JSON.stringify(v));
  meta.cfg = CFG_V;
  return true;
}

// A name changed to a legacy one on a profile that has no trees or seed of its own yet (a typo fixed in Settings): it takes that legacy
// config in place of the defaults. -> true when it did.
export function adopt(meta, user) {
  const u = String(user || '').toLowerCase();
  if (!meta || !Object.hasOwn(CONFIG, u)) return false;
  for (const k of ['rep', 'games', 'rules', 'seed', 'owner', 'legacy']) delete meta[k];
  for (const [k, v] of Object.entries(CONFIG[u])) meta[k] = JSON.parse(JSON.stringify(v));
  meta.cfg = CFG_V;
  return true;
}
