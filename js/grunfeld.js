// The Grünfeld for Or, to try next to his Slav (2026-12-15): Bini's engine-checked tree (js/rep_bini.js D_PIECES),
// under its own ids (gd-...) so Or's Slav progress (d-...) stays separate.
import { BINI_PIECES } from './rep_bini.js';
const gid = id => 'g' + id;
export const GPIECES = BINI_PIECES.D_PIECES.map(p => ({ ...p, id: gid(p.id), requires: p.requires.map(gid) }));
export const GORDER = GPIECES.map(p => p.id);
