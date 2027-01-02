// One ordered list of the lessons with a level each, for a newcomer (docs/specs/2027-01-01-first-run.md, Level): mates, forks and loose
// pieces first; Réti, Vancura, triangulation and the like from 1400; "Defending" and "Quiet moves" not under 1600 (their puzzles start
// near 1750 and 2000). A level is a rating on the site's scale. Pure.
export const BANDS = [600, 900, 1200, 1400, 1600];
const LIST = {
  600: ['backrank', 'fork', 'loose', 'principles', 'threats', 'bcheck', 'arabian', 'anastasia', 'smothered', 'histhreats'],
  900: ['pin', 'skewer', 'discovered', 'hook', 'boden', 'twobishops', 'dovetail', 'doublecheck', 'trapped', 'defender', 'openingtraps', 'swap', 'finish', 'passed'],
  1200: ['deflection', 'decoy', 'inbetween', 'kingattack', 'exposed', 'openfiles', 'seventh', 'opera', 'pillsbury', 'xray', 'clearance', 'interference'],
  1400: ['outposts', 'breaks', 'isolated', 'chains', 'storms', 'zugzwang', 'cbishops', 'cworst', 'cprophylaxis', 'choles', 'cchain', 'cspace', 'cstorm', 'creti', 'cvancura', 'ctriangle'],
  1600: ['defend', 'quiet'],
};
export const ORDER = BANDS.flatMap(b => LIST[b]);
const LEVEL = Object.fromEntries(BANDS.flatMap(b => LIST[b].map(id => [id, b])));
export const levelOf = id => LEVEL[id] || 1200; // (a lesson added later and not placed yet)
const HARD = new Set(LIST[1600]);
export const listed = (id, level) => level >= 1600 || !HARD.has(id);
export const bandOf = level => BANDS.filter(b => level >= b).pop() || BANDS[0];
const at = id => { const i = ORDER.indexOf(id); return i < 0 ? ORDER.length : i; };
export const inOrder = lessons => lessons.slice().sort((a, b) => at(a.id) - at(b.id));
// the order they are offered in: his own band and up, then the bands below, the nearest first
export function offer(lessons, level) {
  const mine = bandOf(level), L = inOrder(lessons).filter(x => listed(x.id, level));
  const up = L.filter(x => levelOf(x.id) >= mine), below = L.filter(x => levelOf(x.id) < mine).sort((a, b) => levelOf(b.id) - levelOf(a.id));
  return [...up, ...below];
}
export const levelWords = n => `For ${n} and up`;
