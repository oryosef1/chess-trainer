// The placeholders a Hebrew string keeps from its English key (keys are made by mask() in js/i18n.js), shared by the Hebrew tests.
// One exception: a number the English says is one ("1 hour", "1 point up", "1 blunder", "1 task": the English singular is only made for 1) is written
// as a Hebrew word after its noun ("שעה אחת", "נקודה אחת", "טעות גסה אחת"), so that placeholder must be gone and the word for one must be there.
// ("give your ⟦2⟧ time" is a piece, not a count)
export const ONE = /⟦(\d+)⟧ (?:hour|point|blunder|miss|mistake|inaccuracy|slip|must-do|game|chance|task|key moment|move(?= flagged)|new move|play-out|long line|rapid game|rapid or blitz game|more line|thrown win|Puzzle Rush run|line(?= learned| taught| to learn| · readiness)|move(?= known)|(?:position|puzzle|endgame)(?=$))(?![\w-])|(?<=(?:in|for) )⟦(\d+)⟧ move(?![\w-])|(?<!(?:your|his|the) )⟦(\d+)⟧ time(?![\w-])/g;
export const ph = s => (s.match(/⟦\d+⟧/g) || []).sort().join();
export const ones = k => [...k.matchAll(ONE)].map(m => `⟦${m[1] ?? m[2] ?? m[3]}⟧`);
// the placeholders the Hebrew must have: those of the key, less the numbers that are one
export const phHe = k => { const o = new Set(ones(k)); return (k.match(/⟦\d+⟧/g) || []).filter(x => !o.has(x)).sort().join(); };
// A piece name that Hebrew needs in the plural ("rook ending" is "סיום צריחים", "pawn chain" is "שרשרת רגלים") may be written out as that plural.
export const PLURAL = /⟦(\d+)⟧ (?:chain|pair|majority|storm|structure|break|ending|endings|trade|race)\b/g;
const PL_HE = /רגלים|רצים|פרשים|צריחים|מלכות|מלכים/;
export const keepsPlaceholders = (k, v) => {
  if (ones(k).length && !/אחד|אחת/.test(v)) return false;
  if (ph(v) === phHe(k)) return true;
  const pl = new Set([...k.matchAll(PLURAL)].map(m => `⟦${m[1]}⟧`)), o = new Set(ones(k));
  return pl.size > 0 && PL_HE.test(v) && ph(v) === (k.match(/⟦\d+⟧/g) || []).filter(x => !o.has(x) && !(pl.has(x) && !v.includes(x))).sort().join();
};
