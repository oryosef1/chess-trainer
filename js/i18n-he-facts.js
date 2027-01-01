// Hebrew for the content review fixes of 2026-12-17 (lane fix-truth): trades told by piece (js/trade.js), "worse" and "better" in the absolute
// bands, the coach lines that replaced "punishes it" and "takes away his idea" where they were empty, whyNotText, and the corrected lesson texts.
// Keys are the English with moves, numbers and piece names as ⟦n⟧, as js/i18n.js looks them up. tests/facts.test.mjs checks every sentence.
const E = {};
const ph = i => `⟦${i}⟧`;
const add = (en, he) => { E[en] = he; };

// ---- how a position stands (explain.js stands): the same words as js/i18n-he-explain.js. Each is a function of the index of its first number.
const BANDS = [['winning', 'בעמדה מנצחת'], ['clearly better', 'בעמדה עדיפה בבירור'], ['a bit better', 'בעמדה עדיפה מעט'], ['about equal', 'בעמדה שקולה בערך'],
  ['a bit worse', 'בעמדה נחותה מעט'], ['clearly worse', 'בעמדה נחותה בבירור'], ['losing', 'בעמדה מפסידה']];
const STATES = [...BANDS.map(([en, he]) => () => [en, he, 0]),
  i => [`winning, with a forced mate in ${ph(i)}`, `בעמדה מנצחת, עם מט כפוי ב־${ph(i)}`, 1],
  i => [`getting mated in ${ph(i)}`, `בעמדה מפסידה, עם מט כפוי נגדך ב־${ph(i)}`, 1]];
const NO_LINE = [() => ['in stalemate (a draw)', 'בפט (תיקו)', 0], () => ['checkmated', 'מומט', 0], () => ['in a drawn position', 'בעמדת תיקו', 0], () => ['unclear', 'בעמדה לא ברורה', 0]];
const isUp = en => /^(winning|clearly better|a bit better)/.test(en), isDown = en => /^(a bit worse|clearly worse|losing|getting mated)/.test(en);

// ---- what a line wins (js/trade.js wonWords): the value words, or the trade named by piece. Piece names are placeholders.
const AMOUNTS = [() => ["a queen's worth of material", 'חומר בשווי מלכה', 0], () => ["a rook's worth of material", 'חומר בשווי צריח', 0], () => ['a piece', 'כלי', 0],
  () => ['two pawns', 'שני רגלים', 0], i => [`a ${ph(i)}`, ph(i), 1]];
const PLURAL = [['two pawns', 'שני רגלים'], ['three pawns', 'שלושה רגלים'], ['four pawns', 'ארבעה רגלים'], ['two knights', 'שני פרשים'], ['two bishops', 'שני רצים'], ['two rooks', 'שני צריחים']];
const ONE = [i => [`a ${ph(i)}`, ph(i), 1], ...PLURAL.map(([en, he]) => () => [en, he, 0])];
const join = (a, b, sep, hsep) => i => { const [x, hx, n] = a(i), [y, hy, k] = b(i + n); return [`${x}${sep}${y}`, `${hx}${hsep}${hy}`, n + k]; };
// a side's pieces: one kind, two kinds with one of the first ("a rook and a pawn", "a bishop and two pawns"), or three with one of each of the
// first two ("a rook, a bishop and a pawn", "a rook, a knight and two pawns")
const LISTS = [...ONE, join(ONE[0], ONE[0], ' and ', ' ו'), join(ONE[0], ONE[1], ' and ', ' ו'),
  join(ONE[0], join(ONE[0], ONE[0], ' and ', ' ו'), ', ', ', '), join(ONE[0], join(ONE[0], ONE[1], ' and ', ' ו'), ', ', ', ')];
const TRADES = [];
for (const a of LISTS) for (const b of LISTS) TRADES.push(join(a, b, ' for ', ' תמורת '));
TRADES.push(i => [`the exchange (a ${ph(i)} for a ${ph(i + 1)})`, `איכות (${ph(i)} תמורת ${ph(i + 1)})`, 2]);
// a trade too mixed to name: its value ("material worth 2 pawns", "material worth a pawn")
TRADES.push(i => [`material worth ${ph(i)} pawns`, `חומר בשווי ${ph(i)} רגלים`, 1], i => [`material worth a ${ph(i)}`, `חומר בשווי ${ph(i)}`, 1]);
const WON = [...AMOUNTS, ...TRADES];
// "your bishop", "your two pawns" (the side that gave more, when the line began with your capture)
const YOURS = [i => [`your ${ph(i)}`, `ה${ph(i)} שלך`, 1], ...[['your two pawns', 'שני הרגלים שלך'], ['your three pawns', 'שלושת הרגלים שלך'], ['your four pawns', 'ארבעת הרגלים שלך'], ['your two knights', 'שני הפרשים שלך'],
  ['your two bishops', 'שני הרצים שלך'], ['your two rooks', 'שני הצריחים שלך']].map(([en, he]) => () => [en, he, 0])];

// frames that end with what the line wins: [English before, Hebrew before, English after, Hebrew after, placeholders before the amount,
// moves among them, new frame]. The value words of the old frames already have Hebrew (js/i18n-he-explain.js, i18n-he.js): only trades are added there.
const WIN_FRAMES = [
  ['In the end he wins ', 'בסוף הוא מרוויח ', '.', '.', 0, 0, false],
  ['The line wins him ', 'הווריאנט מרוויח לו ', '.', '.', 0, 0, false],
  ['It wins ', 'זה מרוויח ', '.', '.', 0, 0, false], // Check his reply (js/replytext.js)
  [`After ${ph(0)}, ${ph(1)} is a discovered check, and he wins `, `אחרי ${ph(0)}, ${ph(1)} הוא שח נגלה, וההמשך מרוויח לו `, ' with the follow-up.', '.', 2, 2, false],
  [`After ${ph(0)}, ${ph(1)} comes with check, and the follow-up wins him `, `אחרי ${ph(0)} בא ${ph(1)} עם שח, וההמשך מרוויח לו `, '.', '.', 2, 2, false],
  [`He captures it with ${ph(0)}, and the line wins him `, `הוא לוקח עם ${ph(0)}, והווריאנט מרוויח לו `, '.', '.', 1, 1, false],
  [`He captures it with ${ph(0)}. You win some of it back, but the line wins him `, `הוא לוקח עם ${ph(0)}. אתה מחזיר חלק, אבל הווריאנט מרוויח לו `, '.', '.', 1, 1, true],
  [`He answers ${ph(0)}, and the line ${ph(1)} wins him `, `הוא עונה ${ph(0)}, והווריאנט ${ph(1)} מרוויח לו `, '.', '.', 2, 2, false],
  // the cause of a bad move (js/coachwords.js): what the move that is now possible wins
  [`Now ${ph(0)} wins `, `עכשיו ${ph(0)} מרוויח `, '.', '.', 1, 1, true],
  [`Now he can play ${ph(0)}, and the line wins him `, `עכשיו הוא יכול לשחק ${ph(0)}, והווריאנט מרוויח לו `, '.', '.', 1, 1, true],
  [`The line ${ph(0)} wins `, `הווריאנט ${ph(0)} מרוויח `, '.', '.', 1, 1, false],
  // "Punish his mistake": what the punishment wins (js/punwin.js proofSays, js/convtext.js)
  [`${ph(0)} wins `, `${ph(0)} מרוויח `, '.', '.', 1, 1, true],
  [`The punishment: ${ph(0)}. It wins `, `העונש: ${ph(0)}. הוא מרוויח `, '.', '.', 1, 1, true],
  [`${ph(0)} is the move from your game. ${ph(1)} wins `, `${ph(0)} הוא המסע מהמשחק שלך. ${ph(1)} מרוויח `, '.', '.', 2, 2, true],
  [`${ph(0)}? He answers ${ph(1)} and wins `, `${ph(0)}? הוא עונה ${ph(1)} ומרוויח `, '.', '.', 2, 2, false],
  [`Then ${ph(0)} takes your ${ph(1)} on ${ph(2)}, and the line wins him `, `אחר כך ${ph(0)} לוקח את ה${ph(1)} שלך ב־${ph(2)}, והווריאנט מרוויח לו `, '.', '.', 3, 1, true],
  // His threats: what the threat wins, named by its pieces (js/threat.js thrFacts; the value-word forms are in js/i18n-he-thr.js)
  [`${ph(0)} gives check, and then he wins `, `${ph(0)} נותן שח, ואחר כך הוא זוכה ב`, '.', '.', 1, 1, true],
  [`${ph(0)} is not a capture or a check, but after it he wins `, `${ph(0)} הוא לא לקיחה ולא שח, אבל אחריו הוא זוכה ב`, '.', '.', 1, 1, true],
  // what a bad move allows, on the face of the coach (js/explain.js allowsLine)
  [`${ph(0)} allows ${ph(1)}, and he wins `, `אחרי ${ph(0)} יש לו ${ph(1)}, והוא מרוויח `, '.', '.', 2, 2, true],
  [`After ${ph(0)}, his line starting with ${ph(1)} wins him `, `אחרי ${ph(0)}, הווריאנט שלו שמתחיל ב־${ph(1)} מרוויח לו `, '.', '.', 2, 2, true],
  // the coach's two-sentence words (js/coachwords.js)
  [`His best answer is ${ph(0)}, and the line that follows wins him `, `התשובה הכי טובה שלו היא ${ph(0)}, וההמשך מרוויח לו `, '.', '.', 1, 1, true],
  [`After ${ph(0)}, his line wins him `, `אחרי ${ph(0)} הווריאנט שלו מרוויח לו `, '.', '.', 1, 1, true],
  // what a move missed, when his answer wins nothing (explain.js missedText, coachwords.js missedWin)
  [`You missed ${ph(0)}: it wins `, `פספסת את ${ph(0)}, שמרוויח `, '.', '.', 1, 1, true],
  [`${ph(0)} misses a move that wins `, `${ph(0)} מפספס מסע שמרוויח `, '.', '.', 1, 1, true],
  // a visible loss he gives some of back later (explain.js giveBackLines, whyNotText; 2026-12-17)
  ['Later he gives back ', 'אחר כך הוא מחזיר ', '.', '.', 0, 0, true],
  ['At the end of the line he has won ', 'בסוף הווריאנט הוא הרוויח ', '.', '.', 0, 0, true],
  ['In the end you have won ', 'בסוף הרווחת ', '.', '.', 0, 0, true], // the board screen's answer (js/bscreen.js solveSay)
  [`${ph(0)}? He answers ${ph(1)} and wins `, `${ph(0)}? הוא עונה ${ph(1)} ומרוויח `, '. He gives some of it back later.', '. אחר כך הוא מחזיר חלק מזה.', 2, 2, true],
];
add('At the end of the line the material is even.', 'בסוף הווריאנט החומר שווה.');
add('At the end of the line you are ahead in material.', 'בסוף הווריאנט אתה ביתרון חומרי.');
add(`${ph(0)} misses a forced mate in ${ph(1)}.`, `${ph(0)} מפספס מט כפוי ב־${ph(1)}.`);
add(`${ph(0)} misses a way to get a new ${ph(1)}.`, `${ph(0)} מפספס דרך לקבל ${ph(1)} חדשה.`);
const MOVES = {}; // per key: how many leading placeholders are moves (for the castling-with-check variants below)
// a clean win names its pieces ("a rook", "a rook and a pawn", "two knights": js/trade.js wonWords, 2026-12-17): the lists in every frame
const EXCHANGE = () => ['the exchange', 'איכות', 0]; // (named without its pieces: js/punwin.js provenWin)
const MATERIAL = () => ['material', 'חומר', 0]; // (what cannot be named: nothing is claimed beyond it)
// what a line can be said to win, for the files that have frames of their own (js/i18n-he-keyrev.js)
export const WIN_WORDS = [...TRADES, ...LISTS, EXCHANGE, MATERIAL];
for (const [en0, he0, en1, he1, n, moves, fresh] of WIN_FRAMES) for (const w of [...(fresh ? WON : TRADES), ...LISTS, EXCHANGE, MATERIAL]) { const [en, he] = w(n); add(en0 + en + en1, he0 + he + he1); MOVES[en0 + en + en1] = moves; }
// whyNotText says the value words of explain.js ("a rook's worth of material"; the old app words were "a rook's worth")
add(`${ph(0)}? He answers ${ph(1)} and wins a rook's worth of material.`, `${ph(0)}? הוא עונה ${ph(1)} ומרוויח חומר בשווי צריח.`);
// (and when only part of the loss is certain, no amount)
for (const [en, he] of [['', ''], [' He gives some of it back later.', ' אחר כך הוא מחזיר חלק מזה.']]) { const k = `${ph(0)}? He answers ${ph(1)} and wins material.${en}`; add(k, `${ph(0)}? הוא עונה ${ph(1)} ומרוויח חומר.${he}`); MOVES[k] = 2; }
// "In the end you get only a pawn for your bishop."
for (const a of LISTS) for (const y of YOURS) { const [x, hx, n] = a(0), [yy, hy] = y(n); add(`In the end you get only ${x} for ${yy}.`, `בסוף אתה מקבל רק ${hx} תמורת ${hy}.`); }
// a defended piece is a trade, and the next capture is the loss
add(`After ${ph(0)}, he can take your ${ph(1)} on ${ph(2)}, but you take back: ${ph(3)}.`, `אחרי ${ph(0)} הוא יכול לקחת את ה${ph(1)} שלך ב־${ph(2)}, אבל אתה לוקח בחזרה: ${ph(3)}.`);
MOVES[`After ${ph(0)}, he can take your ${ph(1)} on ${ph(2)}, but you take back: ${ph(3)}.`] = 1;

// ---- the follow-up "leaves you ..." in the absolute bands (explain.js worseWords)
const LEAVES = [];
for (const a of STATES) for (const b of STATES) LEAVES.push(i => { const [ea, ha, n] = a(i), [eb, hb, k] = b(i + n); return [`${isUp(ea) ? 'only ' : ''}${ea}, instead of ${eb}`, `${isUp(ea) ? 'רק ' : ''}${ha}, במקום ${hb}`, n + k]; });
for (const [en, he] of BANDS) {
  if (isUp(en)) LEAVES.push(i => [`still ${en}, but ${ph(i)} up instead of ${ph(i + 1)}`, `עדיין ${he}, אבל ביתרון של ${ph(i)} במקום ${ph(i + 1)}`, 2]);
  if (isDown(en)) LEAVES.push(i => [`${en}, ${ph(i)} down instead of ${ph(i + 1)}`, `${he}, בפיגור של ${ph(i)} במקום ${ph(i + 1)}`, 2]);
}
for (const s of STATES) LEAVES.push(i => { const [en, he, n] = s(i); return isUp(en) ? [`still ${en}`, `עדיין ${he}`, n] : [en, he, n]; });
for (const [en0, he0] of [[`After ${ph(0)}, ${ph(1)} comes with check, and the follow-up leaves you `, `אחרי ${ph(0)} בא ${ph(1)} עם שח, וההמשך משאיר אותך `],
  [`After ${ph(0)}, the line ${ph(1)} leaves you `, `אחרי ${ph(0)}, הווריאנט ${ph(1)} משאיר אותך `],
  [`He answers ${ph(0)}, and the line ${ph(1)} leaves you `, `הוא עונה ${ph(0)}, והווריאנט ${ph(1)} משאיר אותך `]]) {
  for (const l of LEAVES) { const [en, he] = l(2); add(`${en0}${en}.`, `${he0}${he}.`); MOVES[`${en0}${en}.`] = 2; }
}

// ---- the evaluation change on its own (js/reason.js costLine)
for (const l of LEAVES) { const [en, he] = l(1); add(`After ${ph(0)} you are ${en}.`, `אחרי ${ph(0)} אתה ${he}.`); MOVES[`After ${ph(0)} you are ${en}.`] = 1; }
for (const st of STATES) {
  const [en, he, n] = st(1), k = `After ${ph(0)} you are still ${en}, but a little worse off than after ${ph(1 + n)}.`;
  add(k, `אחרי ${ph(0)} אתה עדיין ${he}, אבל מצבך קצת פחות טוב מאשר אחרי ${ph(1 + n)}.`);
}

// ---- a missed chance that only limits the damage (no "punishes it" while you stay worse)
add(`His last move, ${ph(0)}, was a mistake.`, `המסע האחרון שלו, ${ph(0)}, היה טעות.`);
for (const [w, hw, hwas] of [['answer', 'התשובה הטובה ביותר', 'הייתה'], ['move', 'המסע הטוב ביותר', 'היה']]) {
  for (const k of STATES) {
    const [ek, hk, nk] = k(1); if (!isDown(ek)) continue;
    add(`${ph(0)} was the best ${w}, but you stay ${ek}.`, `${ph(0)} ${hwas} ${hw}, אבל אתה נשאר ${hk}.`);
    for (const l of [...STATES, ...NO_LINE]) { const [el, hl] = l(1 + nk); add(`${ph(0)} was the best ${w}: it leaves you ${ek} instead of ${el}.`, `${ph(0)} ${hwas} ${hw}: ${w === 'answer' ? 'היא משאירה' : 'הוא משאיר'} אותך ${hk} במקום ${hl}.`); }
  }
}
// ---- why the better move works: his reply that your move made possible
add(`Your move allowed ${ph(0)}. ${ph(1)} does not.`, `המסע שלך איפשר את ${ph(0)}. ${ph(1)} לא מאפשר אותו.`);
MOVES[`Your move allowed ${ph(0)}. ${ph(1)} does not.`] = 2;

// ---- whyNotText: an even trade that still costs
add(`${ph(0)} is an even trade after ${ph(1)}, but your chances fall from ${ph(2)} to ${ph(3)}.`, `${ph(0)} הוא החלפה שווה אחרי ${ph(1)}, אבל הסיכויים שלך יורדים מ־${ph(2)} ל־${ph(3)}.`);
for (const s of STATES) { const [en, he] = s(2); add(`${ph(0)} is an even trade after ${ph(1)}, but it leaves you ${en}.`, `${ph(0)} הוא החלפה שווה אחרי ${ph(1)}, אבל הוא משאיר אותך ${he}.`); }

// mask() leaves the "+" of a castling check outside its placeholder ("O-O-O+" is "⟦0⟧+", and the moves after it are a new run): as in
// js/i18n-he-explain.js, every key with moves also exists with a "+" after a move placeholder, and with a run of moves split in two.
const PH = /⟦(\d+)⟧/g;
const plusAt = (s, k) => s.replace(PH, (m, d) => (+d === k ? `${m}+` : m));
const splitAt = (s, k) => s.replace(PH, (m, d) => (+d === k ? `${ph(k)}+ ${ph(k + 1)}` : +d > k ? ph(+d + 1) : m));
for (const [en, n] of Object.entries(MOVES)) {
  const he = E[en];
  for (let k = 0; k < n; k++) { E[plusAt(en, k)] = plusAt(he, k); E[splitAt(en, k)] = splitAt(he, k); }
}

// ---- the review coach while the deeper check runs (content review S5)
add('This moment is being double-checked with a deeper search. Its explanation comes when that is done.', 'הרגע הזה נבדק שוב בחיפוש עמוק יותר. ההסבר שלו יגיע כשהבדיקה תסתיים.');
add('Double-checking this moment with a deeper search…', 'בודק את הרגע הזה שוב בחיפוש עמוק יותר…');

// ---- corrected lesson texts: the rook on the 7th (data/positional.json), the space course (js/courses.js), the Anderssen Attack (js/white.js), the second profile
Object.assign(E, {
  '⟦0⟧ puts the ⟦1⟧ on the ⟦2⟧th rank with check. When his ⟦3⟧ moves, the ⟦4⟧ guards your ⟦5⟧ ⟦6⟧ from the side, one step from queening.':
    '⟦0⟧ מציב את ה⟦1⟧ בשורה ה־⟦2⟧ עם שח. כשה⟦3⟧ שלו זז, ה⟦4⟧ שומר מהצד על ה⟦6⟧ שלך ב־⟦5⟧, צעד אחד מהכתרה.',
  '⟦0⟧ puts the ⟦1⟧ on the ⟦2⟧th rank with check, with your other ⟦3⟧ behind it on ⟦4⟧. When his ⟦5⟧ moves, the ⟦6⟧ attacks his ⟦7⟧ ⟦8⟧ from the side.':
    '⟦0⟧ מציב את ה⟦1⟧ בשורה ה־⟦2⟧ עם שח, וה⟦3⟧ השני שלך מאחוריו ב־⟦4⟧. כשה⟦5⟧ שלו זז, ה⟦6⟧ תוקף מהצד את ה⟦8⟧ שלו ב־⟦7⟧.',
  '⟦0⟧ puts the ⟦1⟧ on the ⟦2⟧th rank, where it attacks his ⟦3⟧ on ⟦4⟧.': '⟦0⟧ מציב את ה⟦1⟧ בשורה ה־⟦2⟧, שם הוא תוקף את ה⟦3⟧ שלו ב־⟦4⟧.',
  '⟦0⟧ puts the ⟦1⟧ on the ⟦2⟧th rank with check. When his ⟦3⟧ moves, the ⟦4⟧ attacks his ⟦5⟧ ⟦6⟧ from the side.':
    '⟦0⟧ מציב את ה⟦1⟧ בשורה ה־⟦2⟧ עם שח. כשה⟦3⟧ שלו זז, ה⟦4⟧ תוקף מהצד את ה⟦6⟧ שלו ב־⟦5⟧.',
  '⟦0⟧ puts the ⟦1⟧ on the ⟦2⟧th rank, where it attacks his ⟦3⟧ on ⟦4⟧. Down the f-file it also attacks his ⟦5⟧ on ⟦6⟧.':
    '⟦0⟧ מציב את ה⟦1⟧ בשורה ה־⟦2⟧, שם הוא תוקף את ה⟦3⟧ שלו ב־⟦4⟧. לאורך הטור f הוא תוקף גם את ה⟦5⟧ שלו ב־⟦6⟧.',
  '⟦0⟧ puts the ⟦1⟧ on the ⟦2⟧th rank, where it protects your ⟦3⟧ on ⟦4⟧. When the ⟦5⟧ moves, the ⟦6⟧ gives check.':
    '⟦0⟧ מציב את ה⟦1⟧ בשורה ה־⟦2⟧, שם הוא מגן על ה⟦3⟧ שלך ב־⟦4⟧. כשה⟦5⟧ זז, ה⟦6⟧ נותן שח.',
  '⟦0⟧ puts the ⟦1⟧ on the ⟦2⟧th rank with check. When his ⟦3⟧ moves, the ⟦4⟧ attacks his ⟦5⟧ on ⟦6⟧.':
    '⟦0⟧ מציב את ה⟦1⟧ בשורה ה־⟦2⟧ עם שח. כשה⟦3⟧ שלו זז, ה⟦4⟧ תוקף את ה⟦5⟧ שלו ב־⟦6⟧.',
  // the same course texts for someone who does not play that opening (js/courses.js `own`)
  'The Accelerated Dragon, met by ⟦0⟧. White\'s pawns on ⟦1⟧ and ⟦2⟧ grip the ⟦3⟧ square.': 'הדרקון המואץ, מול ⟦0⟧. הרגלים של הלבן ב־⟦1⟧ וב־⟦2⟧ אוחזים במשבצת ⟦3⟧.',
  'A Caro-Kann Advance. Black to move. Same idea: strike at the base.': 'קארו-קאן מתקדמת. תור השחור. אותו רעיון: תכה בבסיס.',
  '...⟦0⟧ hits ⟦1⟧, the base. Next come ...⟦2⟧ and ...⟦3⟧, piling up on ⟦4⟧. This is the main plan in the French and in the Caro-Kann Advance.': '...⟦0⟧ תוקף את ⟦1⟧, הבסיס. אחר כך באים ...⟦2⟧ ו־...⟦3⟧, ולוחצים על ⟦4⟧. זו התוכנית המרכזית בצרפתית ובקארו-קאן המתקדמת.',
  'Your Accelerated Dragon, met by ⟦0⟧. White\'s pawns on ⟦1⟧ and ⟦2⟧ grip the ⟦3⟧ square.': 'הדרקון המואץ שלך, מול ⟦0⟧. הרגלים של הלבן ב־⟦1⟧ וב־⟦2⟧ אוחזים במשבצת ⟦3⟧.',
  '...⟦0⟧ trades a pair of knights, so you have one piece less to squeeze into a small space. After ⟦1⟧, your ⟦2⟧ aims at ⟦3⟧ behind the ⟦4⟧ ⟦5⟧: when the ⟦6⟧ moves, it hits the ⟦7⟧.':
    '...⟦0⟧ מחליף זוג פרשים, אז יש לך כלי אחד פחות לדחוס במקום קטן. אחרי ⟦1⟧ ה⟦2⟧ שלך מכוון ל־⟦3⟧ מאחורי ה⟦5⟧ ב־⟦4⟧: כשה⟦6⟧ זז, הוא תוקף את ה⟦7⟧.',
  '⟦0⟧ wins material: the line nets about a ⟦1⟧. The engine\'s line: ⟦2⟧.': '⟦0⟧ זוכה בחומר: הווריאנט מרוויח בערך ⟦1⟧. הווריאנט של המנוע: ⟦2⟧.',
  'Anderssen Attack: ⟦0⟧': 'התקפת אנדרסן: ⟦0⟧',
  'Anderssen Attack: ⟦0⟧? ⟦1⟧': 'התקפת אנדרסן: ⟦0⟧? ⟦1⟧',
  'It takes ⟦0⟧ away from your ⟦1⟧ ⟦2⟧ and weakens the ⟦3⟧-⟦4⟧ diagonal. White is a bit better (engine: about +⟦5⟧).':
    'זה לוקח את ⟦0⟧ מה⟦2⟧ שלך ב־⟦1⟧ ומחליש את האלכסון ⟦3⟧-⟦4⟧. הלבן עדיף מעט (מנוע: בערך +⟦5⟧).',
});

export const HE_FACTS = E;
