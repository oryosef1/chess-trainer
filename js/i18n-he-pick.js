// Hebrew for Choose your openings and the starter's other sets (js/i18n-he.js merges it; docs/specs/2026-12-28-choose-openings.md).
export const HE_PICK = {
  'Choose your openings': 'בחר את הפתיחות שלך',
  'An opening you switch off keeps its lines and progress.': 'פתיחה שתכבה שומרת על הווריאנטים ועל ההתקדמות שלה.',
  'At least one stays on.': 'לפחות אחת נשארת דלוקה.',
  'The Italian and ⟦0⟧': 'האיטלקית ו־⟦0⟧',
  "The Queen's Gambit": 'גמביט המלכה',
  'The Sicilian': 'הסיציליאנית',
  "Queen's Gambit Declined": 'גמביט המלכה המסורב',
  "King's Indian": 'ההודית המלכותית',
  "Queen's Gambit": 'גמביט המלכה',
  'Open games: develop fast, then take the centre.': 'משחקים פתוחים: תפתח מהר, ואז תיקח את המרכז.',
  'Offer a wing ⟦0⟧ to win the centre.': 'תציע ⟦0⟧ מהאגף כדי לזכות במרכז.',
  'Meet the centre head on and develop your pieces.': 'תתמודד על המרכז חזיתית ותפתח את הכלים.',
  'Fight back from the side and play for a win.': 'תילחם מהצד ותשחק על ניצחון.',
  'A solid centre that is hard to break.': 'מרכז יציב שקשה לשבור.',
  'Let White take the centre, then strike at it.': 'תיתן ללבן לתפוס את המרכז, ואז תכה בו.',
  // the trees of the new sets
  "Starter repertoire — Queen's Gambit": 'רפרטואר המתחילים — גמביט המלכה',
  'Starter repertoire — Sicilian': 'רפרטואר המתחילים — סיציליאנית',
  "Starter repertoire — King's Indian": 'רפרטואר המתחילים — ההודית המלכותית',
  "Queen's Gambit lines": 'וריאנטים בגמביט המלכה',
  "King's Indian lines": 'וריאנטים בהודית המלכותית',
  'Sicilian lines': 'וריאנטים בסיציליאנית',
  'When you have White: ⟦0⟧': 'כשאתה לבן: ⟦0⟧',
};
// the insight about leaving a learned opening (js/skilltext.js), for the new sets
for (const [en, he] of [["Queen's Gambit", 'בגמביט המלכה'], ['Sicilian', 'בסיציליאנית'], ["King's Indian", 'בהודית המלכותית']])
  HE_PICK[`In ⟦0⟧ of your last ⟦1⟧ ${en} games you left the moves you have learned before he left them, on move ⟦2⟧ on average.`] = `ב־⟦0⟧ מתוך ⟦1⟧ המשחקים האחרונים שלך ${he} יצאת מהמסעים שלמדת לפני שהוא יצא מהם, בממוצע במסע ⟦2⟧.`;
