// The Grünfeld, Or's answer to 1.d4 since 2026-12-16 (it replaced his Slav): Bini's engine-checked tree (js/rep_bini.js D_PIECES),
// under its own ids (gd-...) so Or's Slav progress (d-...) stays separate.
import { BINI_PIECES } from './rep_bini.js';
const gid = id => 'g' + id;
export const GPIECES = BINI_PIECES.D_PIECES.map(p => ({ ...p, id: gid(p.id), requires: p.requires.map(gid) }));
export const GORDER = GPIECES.map(p => p.id);
