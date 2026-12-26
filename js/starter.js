// The starter repertoire (docs/specs/2026-12-22-starter-repertoire.md): the trees a profile has when it has none of its own, and the switch
// between them and its own. Pure: no DOM, no store. The lines are in js/starter-white.js and js/starter-black.js; js/repcat.js lists them
// in the catalogue as 'starter-w', 'starter-e4' and 'starter-d' (each fills one of the app's trees, by key, as the second profile's own lines do).
// S.meta.repMode: 'starter' | 'own' | undefined. Undefined follows the profile: its own trees when it has any (the two legacy profiles),
// else the starter ones. The profile's own picks (S.meta.rep) are never changed by the switch, and their progress is kept.
import { hasRep } from './repcat.js';

export const STARTER_REP = { w: 'starter-w', e4: 'starter-e4', d: 'starter-d' };
const STARTER_IDS = Object.values(STARTER_REP);
export const hasOwn = meta => !!meta && hasRep(meta.rep);
export const useStarter = meta => !!meta && (meta.repMode === 'starter' || (meta.repMode !== 'own' && !hasOwn(meta)));
// the rep the app builds its trees from: the starter picks (the profile's own picks kept, switched off, and its preps) or its own
export function effRep(meta) {
  const own = (meta && meta.rep) || {};
  if (!useStarter(meta)) return own;
  const picks = ['w', 'e4', 'd'].map(s => own[s]).filter(id => id && !STARTER_IDS.includes(id));
  return { ...STARTER_REP, prep: own.prep || [], kept: [...new Set([...picks, ...(own.kept || [])])] };
}
