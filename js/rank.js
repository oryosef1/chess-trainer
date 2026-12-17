// Ranks (docs/specs/2026-12-17-looks.md, "Sounds and ranks"): the XP level maps to a rank. Pure: no DOM, no storage.
// Levels 1-3 Pawn I-III, 4-6 Knight, 7-9 Bishop, 10-12 Rook, 13-15 Queen, 16-18 King, 19 and up Grandmaster.
export const RANK_NAMES = ['Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'];
const TIERS = ['I', 'II', 'III'];
export const GM_LEVEL = 19;
// all 19 rank ids in ladder order: pawn1 ... king3, grandmaster (img/ranks/<id>.webp)
export const RANK_IDS = [...RANK_NAMES.flatMap(r => [1, 2, 3].map(t => r.toLowerCase() + t)), 'grandmaster'];
const nameOf = i => i >= RANK_IDS.length - 1 ? 'Grandmaster' : `${RANK_NAMES[Math.floor(i / 3)]} ${TIERS[i % 3]}`;
// level -> { index (0-18), rank (0-6), tier (1-3, 0 for Grandmaster), id, name }
export function rankOf(level) {
  const lv = Math.max(1, Math.floor(+level) || 1), index = Math.min(lv, GM_LEVEL) - 1;
  return { index, rank: Math.floor(index / 3), tier: index >= 18 ? 0 : index % 3 + 1, id: RANK_IDS[index], name: nameOf(index) };
}
export const rankAt = index => rankOf(index + 1);
// the first level of the rank after this one, or 0 at the top
export const nextRankLevel = level => { const i = rankOf(level).index; return i >= RANK_IDS.length - 1 ? 0 : i + 2; };
export const rankImg = id => `img/ranks/${id}.webp`;
