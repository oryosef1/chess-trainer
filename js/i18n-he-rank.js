// Hebrew for the ranks and the sound packs (docs/specs/2026-12-17-looks.md). Rank names: רגלי, פרש, רץ, צריח, מלכה, מלך, רב-אמן; tiers I, II, III.
const R = { Pawn: 'רגלי', Knight: 'פרש', Bishop: 'רץ', Rook: 'צריח', Queen: 'מלכה', King: 'מלך' };
export const HE_RANK = { Grandmaster: 'רב-אמן' };
for (const [en, he] of Object.entries(R)) for (const t of ['I', 'II', 'III']) HE_RANK[`${en} ${t}`] = `${he} ${t}`;
Object.assign(HE_RANK, {
  "Rank": "דרגה",
  "You reached": "הגעת לדרגה",
  "Next rank": "הדרגה הבאה",
  "⟦0⟧ XP to": "⟦0⟧ נק׳ ניסיון עד",
  "Top rank": "הדרגה הגבוהה ביותר",
  "Continue": "המשך",
  "Play": "נגן",
  "Club Night": "Club Night",
  "Classic": "Classic",
  "Study": "Study",
  "Arcade": "Arcade",
  "Moves, captures, check, right and wrong": "מסעים, לקיחות, שח, נכון ולא נכון",
  "Sound pack": "ערכת צלילים",
  "Rank ladder": "סולם הדרגות",
});
