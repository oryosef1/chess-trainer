// The starter repertoire (docs/specs/2026-12-22-starter-repertoire.md): the trees a profile has when it has none of its own, and the switch
// between them and its own. Pure: no DOM, no store. The lines are in js/starter-white.js and js/starter-black.js; js/repcat.js lists them
// in the catalogue as 'starter-w', 'starter-e4' and 'starter-d' (each fills one of the app's trees, by key, as the second profile's own lines do).
// Which openings he learns from it (docs/specs/2026-12-28-choose-openings.md): per group, saved as S.meta.gambits = { [catalogue id]: { on, at } }.
// S.meta.repMode: 'starter' | 'own' | undefined. Undefined follows the profile: its own trees when it has any (the two legacy profiles),
// else the starter ones. The profile's own picks (S.meta.rep) are never changed by the switch, and their progress is kept.
import { hasRep, setGambit, repTrees } from './repcat.js';

export const STARTER_REP = { w: 'starter-w', e4: 'starter-e4', d: 'starter-d' };
// what he can choose from, per group, the default first. White: either or both. Against 1.e4 and against 1.d4: one of the two.
export const CHOICES = { w: ['starter-w', 'starter-qg'], e4: ['starter-e4', 'starter-sic'], d: ['starter-d', 'starter-kid'] };
const STARTER_IDS = Object.values(CHOICES).flat();
// The switches are saved one per id, and on sync the later one of each wins (js/merge.js), so two devices can leave a group in a state
// neither made: it is settled here, the same way on both. An id this version does not know is not looked at. -> { w: [ids], e4: id, d: id }
export function chosen(gambits) {
  const g = gambits || {};
  const one = ids => ids.reduce((best, id) => (g[id] && g[id].on && g[id].at > best.at ? { id, at: g[id].at } : best), { id: ids[0], at: -1 }).id;
  const w = CHOICES.w.filter((id, i) => (g[id] ? !!g[id].on : i === 0));
  if (!w.length) { // each device switched another one off: the one switched off first comes back
    const [a, b] = CHOICES.w.map(id => g[id]);
    w.push(CHOICES.w[a && b && b.at < a.at ? 1 : 0]);
  }
  return { w, e4: one(CHOICES.e4), d: one(CHOICES.d) };
}
// the switches after he turns `id` on or off, so that what is saved is what is shown. null: nothing changes (the only White opening stays on,
// and in a group of one answer it is switched only by choosing the other)
export function choose(gambits, id, on, now = Date.now()) {
  const group = Object.keys(CHOICES).find(k => CHOICES[k].includes(id));
  if (!group) return null;
  const was = [].concat(chosen(gambits)[group]);
  if (was.includes(id) === !!on || (group !== 'w' && !on)) return null;
  const want = group !== 'w' ? [id] : on ? [...was, id] : was.filter(x => x !== id);
  if (!want.length) return null;
  let g = gambits || {};
  CHOICES[group].forEach((x, i) => { if (x === id || (g[x] ? !!g[x].on : i === 0) !== want.includes(x)) g = setGambit(g, x, want.includes(x), now); });
  return g;
}
export const hasOwn = meta => !!meta && hasRep(meta.rep);
export const useStarter = meta => !!meta && (meta.repMode === 'starter' || (meta.repMode !== 'own' && !hasOwn(meta)));
// the rep the app builds its trees from: the starter sets he chose (the profile's own picks kept, switched off, and its preps) or its own
export function effRep(meta) {
  const own = (meta && meta.rep) || {};
  if (!useStarter(meta)) return own;
  const g = meta.gambits || {}, c = chosen(g), on = [...c.w, c.e4, c.d];
  const picks = ['w', 'e4', 'd'].map(s => own[s]).filter(id => id && !STARTER_IDS.includes(id));
  // a set he switched off keeps its lines; listed before his own picks, so where both fill one tree his own is the one kept there
  const off = STARTER_IDS.filter(id => g[id] && !on.includes(id));
  return { w: c.w[0], ...(c.w.length > 1 ? { also: c.w.slice(1) } : {}), e4: c.e4, d: c.d, prep: own.prep || [], kept: [...new Set([...off, ...picks, ...(own.kept || [])])] };
}

// Did he choose the set in this tree himself? His own openings and a gambit he started: yes. A starter set is only given to him until he
// touches its group in "Choose your openings" (or switches a profile that has openings of its own over to Starter).
export function pickedSet(meta, treeKey) {
  const id = repTrees(effRep(meta))[treeKey]?.id, group = Object.keys(CHOICES).find(k => CHOICES[k].includes(id));
  if (!group || (meta.repMode === 'starter' && hasOwn(meta))) return true;
  return CHOICES[group].some(x => (meta.gambits || {})[x]);
}
// May the app call this line "your line" to him (docs/specs/2027-01-01-first-run.md)? Only when he chose its set, learned it or a move of it
// (cardIds: the line's move cards, cards: the ones his deck has), or added it himself.
export const isYourLine = (meta, treeKey, P, { learned = false, cardIds = [], cards = {} } = {}) =>
  !!P.own || learned || cardIds.some(id => cards[id]) || pickedSet(meta, treeKey);
