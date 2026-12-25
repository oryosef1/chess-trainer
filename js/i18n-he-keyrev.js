// Hebrew of the game review (js/keyrev.js, js/keyrevui.js). Keys are the English with moves, numbers and single piece names as ⟦n⟧, the way
// js/i18n.js looks them up. tests/keyrev.test.mjs checks every sentence the picker says over the analysed games.
const E = {};
const ph = i => `⟦${i}⟧`;
const add = (en, he) => { E[en] = he; };

// ---- the screens
add('Find a better move.', 'תמצא מסע טוב יותר.');
add(`Find a better move than ${ph(0)}.`, `תמצא מסע טוב יותר מ־${ph(0)}.`);
add('That is the move you played.', 'זה המסע ששיחקת.');
add('Better move', 'המסע הטוב יותר');
add(`Move ${ph(0)}`, `מסע ${ph(0)}`);
add('Full game', 'המשחק המלא');
add('Review again', 'סקירה נוספת');
add('Remember this', 'לזכור מהמשחק');
add('You left your line at ⟦0⟧ (your line: ⟦1⟧).', 'עזבת את הווריאנט שלך ב־⟦0⟧ (הווריאנט שלך: ⟦1⟧).');
add('Look at captures and threats first.', 'קודם תבדוק לקיחות ואיומים.');
add('Look at every check first.', 'קודם תבדוק כל שח.');
add('Before you move, ask what he threatens.', 'לפני שתזיז, תשאל את עצמך מה הוא מאיים.');
add('Before you move, look for a forced mate.', 'לפני שתזיז, תחפש מט כפוי.');
add('Before you move, check what he can answer.', 'לפני שתזיז, תבדוק מה הוא יכול לענות.');
add('You won', 'ניצחת');
add('You lost', 'הפסדת');
add('A draw', 'תיקו');

// ---- the start: what decided the game
add('You ran out of time in a winning position.', 'נגמר לך הזמן בעמדה מנצחת.');
add('You ran out of time in a position that was not lost.', 'נגמר לך הזמן בעמדה שלא הייתה אבודה.');
add('You resigned in a position that was not lost.', 'נכנעת בעמדה שלא הייתה אבודה.');
add('No single move lost it: the position slipped bit by bit.', 'אף מסע לבדו לא הפסיד את המשחק: העמדה הידרדרה לאט לאט.');
add(`Your biggest slip came on move ${ph(0)}.`, `הטעות הגדולה ביותר שלך הייתה במסע ${ph(0)}.`);
add('He ran out of time while you were worse.', 'נגמר לו הזמן כשהעמדה שלך הייתה נחותה.');
add('You came back from a losing position.', 'חזרת מעמדה מפסידה.');
add(`From move ${ph(0)} on you were winning.`, `ממסע ${ph(0)} והלאה העמדה שלך הייתה מנצחת.`);
add(`The game turned on move ${ph(0)}: from then on you were winning.`, `המשחק התהפך במסע ${ph(0)}: מאז העמדה שלך הייתה מנצחת.`);
add('The position was still open when it ended.', 'העמדה עדיין הייתה פתוחה כשהמשחק נגמר.');
add(`You had a winning position on move ${ph(0)}, and it ended level.`, `במסע ${ph(0)} העמדה שלך הייתה מנצחת, והמשחק נגמר בשוויון.`);
add('You saved a losing position.', 'הצלת עמדה מפסידה.');
add('The game stayed close from start to finish.', 'המשחק נשאר צמוד מההתחלה ועד הסוף.');
add('Both sides had chances.', 'לשני הצדדים היו סיכויים.');
add('The key moments show what decided it.', 'הרגעים המרכזיים מראים מה הכריע.');
add('The mistakes came when the game was already lost.', 'הטעויות הגיעו כשהמשחק כבר היה אבוד.');
add('No real mistakes in this game.', 'במשחק הזה לא היו טעויות של ממש.');
// the bands of js/keyrev.js BANDS, after "עמדה"
const BANDS = [['winning', 'מנצחת'], ['clearly better', 'עדיפה בבירור'], ['a bit better', 'עדיפה מעט'], ['about equal', 'שקולה בערך'],
  ['a bit worse', 'נחותה מעט'], ['clearly worse', 'נחותה בבירור'], ['losing', 'מפסידה']];
for (const [a, ha] of BANDS) for (const [b, hb] of BANDS) {
  if (a === b) continue;
  add(`The game turned on move ${ph(0)}: from ${a} to ${b}.`, `המשחק התהפך במסע ${ph(0)}: מעמדה ${ha} לעמדה ${hb}.`);
  add(`${ph(0)} keeps you ${a}; after ${ph(1)} you were ${b}.`, `${ph(0)} משאיר אותך בעמדה ${ha}; אחרי ${ph(1)} העמדה שלך הייתה ${hb}.`);
  add(`With ${ph(0)} you are ${a}; after ${ph(1)} you were ${b}.`, `עם ${ph(0)} העמדה שלך ${ha}; אחרי ${ph(1)} היא הייתה ${hb}.`);
}

// ---- a moment: the reason
add(`Better was ${ph(0)}.`, `עדיף היה ${ph(0)}.`);
add(`${ph(0)} was stalemate; ${ph(1)} keeps the game going.`, `${ph(0)} היה פט; ${ph(1)} משאיר את המשחק חי.`);
add(`${ph(0)} starts a forced mate in ${ph(1)}.`, `${ph(0)} מתחיל מט כפוי ב־${ph(1)}.`);
add(`${ph(0)} allows mate in one; ${ph(1)} does not.`, `${ph(0)} מאפשר מט במסע אחד; ${ph(1)} לא.`);
add(`${ph(0)} allows a forced mate in ${ph(1)}; ${ph(2)} does not.`, `${ph(0)} מאפשר מט כפוי ב־${ph(1)}; ${ph(2)} לא.`);
add(`${ph(0)} was about a ${ph(1)} better than ${ph(2)}.`, `${ph(0)} היה טוב מ־${ph(2)} בערך ברגלי אחד.`);
add(`${ph(0)} was about ${ph(1)} pawns better than ${ph(2)}.`, `${ph(0)} היה טוב מ־${ph(2)} בערך ב־${ph(1)} רגלים.`);
add(`${ph(0)} was stronger than ${ph(1)}.`, `${ph(0)} היה חזק יותר מ־${ph(1)}.`);

// ---- his answer to the move you played (js/keyrev.js punishOf)
for (const [b, hb] of BANDS) add(`Now you are ${b}.`, `עכשיו העמדה שלך ${hb}.`);
add(`After ${ph(0)}, ${ph(1)} forks your ${ph(2)} and ${ph(3)}.`, `אחרי ${ph(0)}, ${ph(1)} עושה מזלג על ה${ph(2)} וה${ph(3)} שלך.`);
add(`${ph(0)} forks your ${ph(1)} and ${ph(2)}.`, `${ph(0)} עושה מזלג על ה${ph(1)} וה${ph(2)} שלך.`);
add(`After ${ph(0)}, ${ph(1)} takes the only defender of your ${ph(2)}.`, `אחרי ${ph(0)}, ${ph(1)} לוקח את המגן היחיד של ה${ph(2)} שלך.`);
add(`${ph(0)} takes the only defender of your ${ph(1)}.`, `${ph(0)} לוקח את המגן היחיד של ה${ph(1)} שלך.`);
add(`After ${ph(0)} he answers ${ph(1)}, threatening mate.`, `אחרי ${ph(0)} הוא עונה ${ph(1)} ומאיים במט.`);
add(`After ${ph(0)} he answers ${ph(1)}, attacking your ${ph(2)} on ${ph(3)}.`, `אחרי ${ph(0)} הוא עונה ${ph(1)} ותוקף את ה${ph(2)} שלך ב־${ph(3)}.`);
add(`After ${ph(0)} he answers ${ph(1)}, pinning your ${ph(2)} on ${ph(3)} to your ${ph(4)}.`, `אחרי ${ph(0)} הוא עונה ${ph(1)} ומרתק את ה${ph(2)} שלך ב־${ph(3)} ל${ph(4)} שלך.`);
add(`After ${ph(0)} he answers ${ph(1)}, and his ${ph(2)} is one step from queening.`, `אחרי ${ph(0)} הוא עונה ${ph(1)}, וה${ph(2)} שלו במרחק צעד אחד מהכתרה.`);

// ---- what is won (js/keyrev.js WON_PHRASES): a single piece is a placeholder
const WON = [...['two pawns|שני רגלים', 'the exchange|איכות', 'a piece|כלי', 'a rook\'s worth of material|חומר בשווי צריח', 'a queen\'s worth of material|חומר בשווי מלכה']
  .map(x => { const [en, he] = x.split('|'); return () => [en, he, 0]; }), i => [`a ${ph(i)}`, ph(i), 1]];
for (const w of WON) {
  { const [en, he] = w(1); add(`${ph(0)} wins ${en}.`, `${ph(0)} מרוויח ${he}.`); add(`${ph(0)} wins back ${en}.`, `${ph(0)} מרוויח בחזרה ${he}.`); }
  { const [en, he, n] = w(1); add(`After ${ph(0)} he wins ${en}; after ${ph(1 + n)} he does not.`, `אחרי ${ph(0)} הוא מרוויח ${he}; אחרי ${ph(1 + n)} לא.`); add(`After ${ph(0)} he wins ${en}.`, `אחרי ${ph(0)} הוא מרוויח ${he}.`); }
  { const [en, he] = w(2); add(`Look at captures and threats first: on move ${ph(0)}, ${ph(1)} would have won ${en}.`, `קודם תבדוק לקיחות ואיומים: במסע ${ph(0)}, ${ph(1)} היה מרוויח ${he}.`);
    add(`Look at captures and threats first: on move ${ph(0)}, ${ph(1)} would have won back ${en}.`, `קודם תבדוק לקיחות ואיומים: במסע ${ph(0)}, ${ph(1)} היה מרוויח בחזרה ${he}.`); }
  { const [en, he] = w(1); add(`Before you move, ask what he can take: ${ph(0)} gave him ${en}.`, `לפני כל מסע תשאל מה הוא יכול לקחת: ${ph(0)} נתן לו ${he}.`); }
}

// ---- the end: one thing to remember
add(`Look at every check first: on move ${ph(0)}, ${ph(1)} would have led to mate.`, `קודם תבדוק כל שח: במסע ${ph(0)}, ${ph(1)} היה מוביל למט.`);
add(`When you are winning, check that he still has a move: ${ph(0)} was stalemate.`, `כשהעמדה שלך מנצחת תבדוק שעוד יש לו מסע: ${ph(0)} היה פט.`);
add(`Before you move, look at his checks: ${ph(0)} allowed a mate.`, `לפני כל מסע תבדוק את השחים שלו: ${ph(0)} אפשר מט.`);
add(`You spent ${ph(0)} seconds on move ${ph(1)}. Next time, check his replies.`, `חשבת ${ph(0)} שניות על מסע ${ph(1)}. בפעם הבאה תבדוק את התשובות שלו.`);

export const HE_KEYREV = E;
