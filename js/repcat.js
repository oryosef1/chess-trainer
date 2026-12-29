// The opening trees a profile can have, by catalogue id (docs/specs/2026-12-19-new-users.md D4). A profile names its trees in its saved
// data, S.meta.rep = { w, e4, d, prep, kept }:
//   w, e4, d  one id per slot, or none: White, Black against 1.e4, Black against 1.d4 and the rest
//   prep      trees for one game against one opponent, next to the repertoire (the Openings page shows them under Prep)
//   kept      earlier picks, switched off: their progress (markers, move cards, notes) is kept, so picking one again restores it
// An entry's `with` names a second tree that comes and goes with it (the owner's White: its 1.e4 tree and the Open Sicilian).
// Each entry fills one of the app's trees (TREES in js/app.js, whose key also keys its move cards). An entry with `lines` puts its own
// lines into that tree: the second profile's versions live under the keys of the owner's trees, where its move cards are.
import { WPIECES, WORDER } from './white.js';
import { BINI_DRPIECES, BINI_DRORDER } from './dragon.js';
import { binifyRep } from './rep_bini.js';
import { SW_PIECES, SW_ORDER } from './starter-white.js';
import { SB_E4PIECES, SB_E4ORDER, SB_DPIECES, SB_DORDER } from './starter-black.js';
import { SQ_PIECES, SQ_ORDER } from './starter-qg.js';
import { SS_PIECES, SS_ORDER } from './starter-sic.js';
import { SK_PIECES, SK_ORDER } from './starter-kid.js';

// his lines are made once, so every walk, registry and index of them is of the same pieces
let BINI = null;
const bini = () => (BINI ||= binifyRep({ WPIECES, WORDER }));
export const REPCAT = {
  white: { slot: 'w', tree: 'white', with: 'najdorf' }, // 1.e4: Max Lange, Advance (the Alapin: parked, js/app.js applyRep)
  'white-b': { slot: 'w', tree: 'white', lines: () => bini().white }, // 1.e4: 2.Nf3 Sicilian, Italian, Classical Caro (the second profile's)
  dragon: { slot: 'e4', tree: 'dragon' }, // the Accelerated Dragon
  'dragon-b': { slot: 'e4', tree: 'dragon', lines: () => ({ P: BINI_DRPIECES, order: BINI_DRORDER }) }, // the Dragon by 2...g6 (the second profile's)
  caro: { slot: 'e4', tree: 'caro' }, // the Caro-Kann
  scand: { slot: 'e4', tree: 'caro', lines: () => bini().caro }, // the Scandinavian with 2...Nf6 (the second profile's)
  gr: { slot: 'd', tree: 'gr' }, // the Grünfeld
  d: { slot: 'd', tree: 'd' }, // the Slav and the rest
  'd-b': { slot: 'd', tree: 'd', lines: () => bini().d }, // the Grünfeld and the rest (the second profile's own copy)
  najdorf: { slot: 'w', tree: 'najdorf' }, // the Open Sicilian: it began as a prep against one Najdorf player (2026-12-18), hence the name
  // The starter repertoire (js/starter.js, docs/specs/2026-12-22-starter-repertoire.md): what a profile without trees of its own has. Its lines sit under
  // the keys of other trees, as the second profile's do (`starter` marks them: no crest of the other tree, no personal copy of its texts).
  'starter-w': { slot: 'w', tree: 'white', lines: () => ({ P: SW_PIECES, order: SW_ORDER, name: 'Starter repertoire — White', sub: 'Italian, Petrov, Alapin, Advance', starter: true }) },
  'starter-e4': { slot: 'e4', tree: 'caro', lines: () => ({ P: SB_E4PIECES, order: SB_E4ORDER, name: 'Starter repertoire — Black vs 1.e4', sub: 'Two Knights, Berlin, Scotch', starter: true }) },
  'starter-d': { slot: 'd', tree: 'd', lines: () => ({ P: SB_DPIECES, order: SB_DORDER, name: 'Starter repertoire — Black vs 1.d4', sub: 'Queen\'s Gambit Declined, London-proof', starter: true }) },
  // the other sets a starter player can choose (js/starter.js CHOICES, docs/specs/2026-12-28-choose-openings.md)
  'starter-qg': { slot: 'w', tree: 'qg', lines: () => ({ P: SQ_PIECES, order: SQ_ORDER, name: 'Starter repertoire — Queen\'s Gambit', sub: '1.d4 and 2.c4', starter: true }) },
  'starter-sic': { slot: 'e4', tree: 'dragon', lines: () => ({ P: SS_PIECES, order: SS_ORDER, name: 'Starter repertoire — Sicilian', sub: 'Your answer to 1.e4', starter: true }) },
  'starter-kid': { slot: 'd', tree: 'kid', lines: () => ({ P: SK_PIECES, order: SK_ORDER, name: 'Starter repertoire — King\'s Indian', sub: 'Your answer to every first move except 1.e4', starter: true }) },
};
export const SLOTS = ['w', 'e4', 'd'];
// Gambits to try (docs/specs/2026-12-24-gambits.md): two small White openings next to a 1.e4 repertoire, each off until he starts it and put
// away again without losing its progress. A profile whose White is a 1.e4 tree may start them (js/app.js mayGambit). Saved as S.meta.gambits = { [id]: { on, at } }, apart from `rep`, so an older version that does not know
// them keeps the field as it is, and the later of two devices' switches wins (js/merge.js).
export const GAMBITS = ['evans', 'vienna'];
// offered on the Openings page before a start: only what keeps White's second move (2.Nf3); one already started is always listed
export const OFFERED = ['evans'];
export const gambitListed = (g, k) => OFFERED.includes(k) || !!(g || {})[k];
export const gambitOn = (gambits, id) => !!(gambits && gambits[id] && gambits[id].on);
export const setGambit = (gambits, id, on, now = Date.now()) => ({ ...(gambits || {}), [id]: { on: !!on, at: Math.max(now, ((gambits && gambits[id] && gambits[id].at) || 0) + 1) } });
// does this rep pick any tree of the repertoire? (a profile without one sees no opening trees)
export const hasRep = rep => !!rep && SLOTS.some(s => !!REPCAT[rep[s]]);
// -> { [tree key]: { id, on, lines } }: the trees a rep fills, each with its catalogue id, whether it is switched on, and its own lines
// (null: the tree's own). A tree picked in a slot or as a prep is on; a kept one is off.
export function repTrees(rep) {
  const out = {};
  if (!rep) return out;
  const put = (id, on) => {
    const c = REPCAT[id]; if (!c) return;
    if (out[c.tree] && out[c.tree].on && !on) return; // a pick wins over a kept tree with the same key
    out[c.tree] = { id, on, lines: c.lines ? c.lines() : null };
    if (c.with) put(c.with, on);
  };
  for (const id of rep.kept || []) put(id, false);
  for (const s of SLOTS) if (rep[s]) put(rep[s], true);
  for (const id of rep.also || []) put(id, true); // a second White opening, next to the slot's (the starter's 1.d4)
  // (only preps: a saved rep may still list 'najdorf' there, which now comes with White and is switched off with it)
  for (const id of rep.prep || []) if (REPCAT[id] && REPCAT[id].slot === 'prep') put(id, true);
  // two White starter sets side by side: each is named by its opening ("White" alone would not tell them apart)
  if (out.white?.id === 'starter-w' && out.qg?.id === 'starter-qg') out.white.lines.name = 'Starter repertoire — Italian';
  return out;
}
