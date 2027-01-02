import { HE_STEPNOTES } from './i18n-he-stepnotes.js';
import { HE_LESSONS } from './i18n-he-lessons.js';
import { HE_WEEKLY } from './i18n-he-weekly.js';
import { HE_TODAY } from './i18n-he-today.js';
import { HE_PAGES } from './i18n-he-pages.js';
import { HE_OPENINGS } from './i18n-he-openings.js';
import { HE_CARO } from './i18n-he-caro.js';
import { HE_DTREE } from './i18n-he-dtree.js';
import { HE_WHITE } from './i18n-he-white.js';
import { HE_DRAGON } from './i18n-he-dragon.js';
import { HE_CARO2 } from './i18n-he-caro2.js';
import { HE_GRUNFELD } from './i18n-he-grunfeld.js';
import { HE_DTREE2 } from './i18n-he-dtree2.js';
import { HE_WHITE2 } from './i18n-he-white2.js';
import { HE_UI } from './i18n-he-ui.js';
import { HE_CARDS } from './i18n-he-cards.js';
import { HE_FIXA } from './i18n-he-fixa.js';
import { HE_FIXB } from './i18n-he-fixb.js';
import { HE_EXPLAIN } from './i18n-he-explain.js';
import { HE_PLAN } from './i18n-he-plan.js';
import { HE_CALC } from './i18n-he-calc.js';
import { HE_SWAP } from './i18n-he-swap.js';
import { HE_CONV } from './i18n-he-conv.js';
import { HE_SYNC } from './i18n-he-sync.js';
import { HE_REVIEW } from './i18n-he-review.js';
import { HE_RVLINES } from './i18n-he-rvlines.js';
import { HE_OTB } from './i18n-he-otb.js';
import { HE_PGN } from './i18n-he-pgn.js';
import { HE_ROAST } from './i18n-he-roast.js';
import { HE_FXLEARN } from './i18n-he-fxlearn.js';
import { HE_FXHE } from './i18n-he-fxhe.js';
import { HE_BINI } from './i18n-he-bini.js';
import { HE_OPENING } from './i18n-he-opening.js';
import { HE_OPENFIX } from './i18n-he-openfix.js';
import { HE_TRUTH } from './i18n-he-truth.js';
import { HE_LOOKS } from './i18n-he-looks.js';
import { HE_RANK } from './i18n-he-rank.js';
import { HE_BSCREEN } from './i18n-he-bscreen.js';
import { HE_GAPS } from './i18n-he-gaps.js';
import { HE_KEYREV } from './i18n-he-keyrev.js';
import { HE_SLOWPZ } from './i18n-he-slowpz.js';
import { HE_COACH, afterHisAnswer } from './i18n-he-coach.js';
import { HE_FACTS } from './i18n-he-facts.js';
import { HE_SPAR } from './i18n-he-spar.js';
import { HE_BLIND } from './i18n-he-blind.js';
import { HE_SETUP } from './i18n-he-setup.js';
import { HE_FIXUX } from './i18n-he-fixux.js';
import { HE_ENDS } from './i18n-he-ends.js';
import { HE_NAJDORF } from './i18n-he-najdorf.js';
import { HE_GAMBITS } from './i18n-he-gambits.js';
import { HE_SCANDI } from './i18n-he-scandi.js';
import { HE_THR } from './i18n-he-thr.js';
import { HE_LEVEL } from './i18n-he-level.js';
import { HE_FIRST } from './i18n-he-first.js';
import { HE_REPLY } from './i18n-he-reply.js';
import { HE_STRUCT } from './i18n-he-struct.js';
import { HE_FP } from './i18n-he-fp.js';
import { HE_PREP } from './i18n-he-prep.js';
import { HE_STATS } from './i18n-he-stats.js';
import { HE_STARTER } from './i18n-he-starter.js';
import { HE_PICK } from './i18n-he-pick.js';
import { HE_OPENINGS2 } from './i18n-he-openings2.js';
import { HE_SKILLS } from './i18n-he-skills.js';
import { HE_HEBREW } from './i18n-he-hebrew.js';
import { HE_HUMAN } from './i18n-he-human.js';
import { HE_PERSBOT } from './i18n-he-persbot.js';
import { HE_READY } from './i18n-he-ready.js';
import { HE_EXPLORER } from './i18n-he-explorer.js';
import { HE_POLISH } from './i18n-he-polish.js';
import { HE_ROOKC } from './i18n-he-rookc.js';
import { HE_OWN } from './i18n-he-own.js';
import { HE_MAIL } from './i18n-he-mail.js';
// Hebrew for the game-review explanations, translated once and kept here (no translation service needed).
// Keys are the English sentences with moves, numbers and piece names replaced by ⟦n⟧ (see mask() in i18n.js).
const S = {
  'He answers ⟦0⟧, attacking your ⟦1⟧ on ⟦2⟧.': 'הוא עונה ⟦0⟧ ותוקף את ה⟦1⟧ שלך ב־⟦2⟧.',
  'The problem only shows a few moves later: ⟦0⟧.': 'הבעיה מתגלה רק כמה מסעים אחר כך: ⟦0⟧.',
  'The problem only shows a few moves later: .': 'הבעיה מתגלה רק כמה מסעים אחר כך.',
  'This one is beyond what you can be expected to see, so it is not counted against you.': 'את זה קשה מאוד לראות ברמה שלך, אז זה לא נחשב לך כטעות.',
  'His best answer is ⟦0⟧.': 'התשובה הכי טובה שלו היא ⟦0⟧.',
  'After ⟦0⟧, your ⟦1⟧ on ⟦2⟧ can be taken.': 'אחרי ⟦0⟧ אפשר לקחת את ה⟦1⟧ שלך ב־⟦2⟧.',
  'He captures it with ⟦0⟧, and the line wins him a piece.': 'הוא לוקח עם ⟦0⟧, והווריאנט מרוויח לו כלי.',
  'His last move, ⟦0⟧, was a mistake, and ⟦1⟧ punishes it.': 'המסע האחרון שלו, ⟦0⟧, היה טעות, ו־⟦1⟧ מעניש אותו.',
  'The line ⟦0⟧ wins a ⟦1⟧.': 'הווריאנט ⟦0⟧ מרוויח ⟦1⟧.',
  'The line ⟦0⟧ wins a piece.': 'הווריאנט ⟦0⟧ מרוויח כלי.',
  'The line ⟦0⟧ wins two pawns.': 'הווריאנט ⟦0⟧ מרוויח שני רגלים.',
  "The line ⟦0⟧ wins a rook's worth of material.": 'הווריאנט ⟦0⟧ מרוויח חומר בשווי צריח.',
  'He answers ⟦0⟧, taking your ⟦1⟧ on ⟦2⟧.': 'הוא עונה ⟦0⟧ ולוקח את ה⟦1⟧ שלך ב־⟦2⟧.',
  'He answers ⟦0⟧, taking your ⟦1⟧ on ⟦2⟧ and attacking your ⟦3⟧ on ⟦4⟧.': 'הוא עונה ⟦0⟧, לוקח את ה⟦1⟧ שלך ב־⟦2⟧ ותוקף את ה⟦3⟧ שלך ב־⟦4⟧.',
  'He answers ⟦0⟧, taking your ⟦1⟧ on ⟦2⟧ with check.': 'הוא עונה ⟦0⟧, לוקח את ה⟦1⟧ שלך ב־⟦2⟧ ונותן שח.',
  'The better move was a ⟦0⟧ move. Before you move, look at what each ⟦1⟧ push, check and capture does.': 'המסע הטוב יותר היה מסע של ה⟦0⟧. לפני שאתה משחק, תבדוק מה עושים כל דחיפת ⟦1⟧, כל שח וכל לקיחה.',
  'The better move was a capture. Before you move, look at what each ⟦0⟧ push, check and capture does.': 'המסע הטוב יותר היה לקיחה. לפני שאתה משחק, תבדוק מה עושים כל דחיפת ⟦0⟧, כל שח וכל לקיחה.',
  'The better move was a check. Before you move, look at what each ⟦0⟧ push, check and capture does.': 'המסע הטוב יותר היה שח. לפני שאתה משחק, תבדוק מה עושים כל דחיפת ⟦0⟧, כל שח וכל לקיחה.',
  '⟦0⟧ kept the balance: ⟦1⟧.': '⟦0⟧ היה שומר על האיזון: ⟦1⟧.',
  '⟦0⟧ kept the advantage: ⟦1⟧.': '⟦0⟧ היה שומר על היתרון: ⟦1⟧.',
  '⟦0⟧ held on best: ⟦1⟧.': '⟦0⟧ היה מחזיק הכי טוב: ⟦1⟧.',
  '⟦0⟧ was there for you.': 'היה לך ⟦0⟧.',
  'After ⟦0⟧, the line ⟦1⟧ wins him a piece.': 'אחרי ⟦0⟧, הווריאנט ⟦1⟧ מרוויח לו כלי.',
  'After ⟦0⟧, the line ⟦1⟧ wins him two pawns.': 'אחרי ⟦0⟧, הווריאנט ⟦1⟧ מרוויח לו שני רגלים.',
  "After ⟦0⟧, the line ⟦1⟧ wins him a rook's worth of material.": 'אחרי ⟦0⟧, הווריאנט ⟦1⟧ מרוויח לו חומר בשווי צריח.',
  "After ⟦0⟧, the line ⟦1⟧ wins him a queen's worth of material.": 'אחרי ⟦0⟧, הווריאנט ⟦1⟧ מרוויח לו חומר בשווי מלכה.',
  'Your ⟦0⟧ on ⟦1⟧ was already under attack, and ⟦2⟧ didn\'t deal with it.': 'ה⟦0⟧ שלך ב־⟦1⟧ כבר היה מותקף, ו־⟦2⟧ לא טיפל בזה.',
  "He captures it with ⟦0⟧, and the line wins him a rook's worth of material.": 'הוא לוקח עם ⟦0⟧, והווריאנט מרוויח לו חומר בשווי צריח.',
  "He captures it with ⟦0⟧, and the line wins him a queen's worth of material.": 'הוא לוקח עם ⟦0⟧, והווריאנט מרוויח לו חומר בשווי מלכה.',
  'He captures it with ⟦0⟧, and the line wins him two pawns.': 'הוא לוקח עם ⟦0⟧, והווריאנט מרוויח לו שני רגלים.',
  'He captures it with ⟦0⟧. You win some of it back, but at the end of the line you are two pawns down.': 'הוא לוקח עם ⟦0⟧. אתה מחזיר חלק, אבל בסוף הווריאנט אתה בפיגור של שני רגלים.',
  'He captures it with ⟦0⟧. You win some of it back, but at the end of the line you are a piece down.': 'הוא לוקח עם ⟦0⟧. אתה מחזיר חלק, אבל בסוף הווריאנט אתה בפיגור של כלי.',
  "He captures it with ⟦0⟧. You win some of it back, but at the end of the line you are a rook's worth of material down.": 'הוא לוקח עם ⟦0⟧. אתה מחזיר חלק, אבל בסוף הווריאנט אתה בפיגור של חומר בשווי צריח.',
  'He answers ⟦0⟧ with check.': 'הוא עונה ⟦0⟧ עם שח.',
  'His ⟦0⟧ becomes active. In ⟦1⟧ endings an active ⟦2⟧ is often worth a ⟦3⟧.': 'ה⟦0⟧ שלו נהיה פעיל. בסיומי ⟦1⟧, ⟦2⟧ פעיל שווה הרבה פעמים ⟦3⟧.',
  'His ⟦0⟧ moves forward, deep into your half.': 'ה⟦0⟧ שלו מתקדם עמוק לחצי שלך.',
  'His ⟦0⟧ moves forward with check, deep into your half.': 'ה⟦0⟧ שלו מתקדם עם שח, עמוק לחצי שלך.',
  'His ⟦0⟧ walks towards the centre. In an endgame an active ⟦1⟧ is worth a lot.': 'ה⟦0⟧ שלו הולך למרכז. בסיום, ⟦1⟧ פעיל שווה הרבה.',
  "After ⟦0⟧, ⟦1⟧ comes with check, and the follow-up wins him a rook's worth of material.": 'אחרי ⟦0⟧ בא ⟦1⟧ עם שח, וההמשך מרוויח לו חומר בשווי צריח.',
  "After ⟦0⟧, ⟦1⟧ comes with check, and the follow-up wins him a queen's worth of material.": 'אחרי ⟦0⟧ בא ⟦1⟧ עם שח, וההמשך מרוויח לו חומר בשווי מלכה.',
  'After ⟦0⟧, ⟦1⟧ comes with check, and the follow-up wins him two pawns.': 'אחרי ⟦0⟧ בא ⟦1⟧ עם שח, וההמשך מרוויח לו שני רגלים.',
  'After ⟦0⟧, ⟦1⟧ comes with check, and the follow-up wins him a piece.': 'אחרי ⟦0⟧ בא ⟦1⟧ עם שח, וההמשך מרוויח לו כלי.',
  'The line wins him a piece.': 'הווריאנט מרוויח לו כלי.',
  'The line wins him two pawns.': 'הווריאנט מרוויח לו שני רגלים.',
  "The line wins him a rook's worth of material.": 'הווריאנט מרוויח לו חומר בשווי צריח.',
  "The line wins him a queen's worth of material.": 'הווריאנט מרוויח לו חומר בשווי מלכה.',
  'He answers ⟦0⟧, and moving that piece uncovers an attack by his ⟦1⟧ on ⟦2⟧ against your ⟦3⟧ on ⟦4⟧: a discovered attack.': 'הוא עונה ⟦0⟧, והכלי שזז פותח התקפה של ה⟦1⟧ שלו מ־⟦2⟧ על ה⟦3⟧ שלך ב־⟦4⟧: התקפה נגלית.',
  'He answers ⟦0⟧ with check, and moving that piece uncovers an attack by his ⟦1⟧ on ⟦2⟧ against your ⟦3⟧ on ⟦4⟧: a discovered attack. It comes with check, so you must answer the check first.': 'הוא עונה ⟦0⟧ עם שח, והכלי שזז פותח התקפה של ה⟦1⟧ שלו מ־⟦2⟧ על ה⟦3⟧ שלך ב־⟦4⟧: התקפה נגלית. זה בא עם שח, אז אתה חייב לטפל בשח קודם.',
  '⟦0⟧ allows a back-rank mate: ⟦1⟧.': '⟦0⟧ מאפשר מט בשורה האחורית: ⟦1⟧.',
  'After ⟦0⟧, ⟦1⟧ is a discovered check, and he wins two pawns with the follow-up.': 'אחרי ⟦0⟧, ⟦1⟧ הוא שח נגלה, וההמשך מרוויח לו שני רגלים.',
  'After ⟦0⟧, ⟦1⟧ is a discovered check, and he wins a piece with the follow-up.': 'אחרי ⟦0⟧, ⟦1⟧ הוא שח נגלה, וההמשך מרוויח לו כלי.',
  "After ⟦0⟧, ⟦1⟧ is a discovered check, and he wins a rook's worth of material with the follow-up.": 'אחרי ⟦0⟧, ⟦1⟧ הוא שח נגלה, וההמשך מרוויח לו חומר בשווי צריח.',
};
// forks and double attacks hit 2 to 4 pieces: "it hits your ⟦3⟧ on ⟦4⟧ and ⟦5⟧ on ⟦6⟧ ..."
for (const [en, he] of [['a ⟦2⟧ fork', 'מזלג של ⟦2⟧'], ['a double attack', 'התקפה כפולה']]) {
  for (let n = 2; n <= 4; n++) {
    const first = en.includes('⟦2⟧') ? 3 : 2;
    const pairsEn = [], pairsHe = [];
    for (let k = 0; k < n; k++) { const a = first + k * 2; pairsEn.push(`⟦${a}⟧ on ⟦${a + 1}⟧`); pairsHe.push(`ה⟦${a}⟧ ב־⟦${a + 1}⟧`); }
    S[`After ⟦0⟧, ⟦1⟧ is ${en}: it hits your ${pairsEn.join(' and ')}.`] = `אחרי ⟦0⟧, ⟦1⟧ הוא ${he}: הוא תוקף את ${pairsHe.join(' ואת ')} שלך.`;
  }
}
// "You were winning. After Bg5 you are a bit worse." and its endgame and "still" forms, for every pair of states
const ST = { 'winning': 'בעמדה מנצחת', 'clearly better': 'בעמדה עדיפה בבירור', 'a bit better': 'בעמדה עדיפה מעט', 'about equal': 'בעמדה שקולה בערך',
  'a bit worse': 'בעמדה נחותה מעט', 'clearly worse': 'בעמדה נחותה בבירור', 'losing': 'בעמדה מפסידה' };
for (const [a, ha] of Object.entries(ST)) {
  for (const [pre, hpre] of [['You were', 'היית'], ['In this endgame you were', 'בסיום הזה היית']]) {
    for (const [b, hb] of Object.entries(ST)) S[`${pre} ${a}. After ⟦0⟧ you are ${b}.`] = `${hpre} ${ha}. אחרי ⟦0⟧ אתה ${hb}.`;
    S[`${pre} ${a}. After ⟦0⟧ you still are, but by much less.`] = `${hpre} ${ha}. אחרי ⟦0⟧ זה עדיין כך, אבל בהרבה פחות.`;
    S[`${pre} ${a}, with a forced mate in ⟦0⟧. After ⟦1⟧ you are in stalemate (a draw).`] = `${hpre} ${ha}, עם מט כפוי ב־⟦0⟧. אחרי ⟦1⟧ זה פט (תיקו).`;
    for (const [b, hb] of Object.entries(ST)) S[`${pre} ${a}, with a forced mate in ⟦0⟧. After ⟦1⟧ you are ${b}.`] = `${hpre} ${ha}, עם מט כפוי ב־⟦0⟧. אחרי ⟦1⟧ אתה ${hb}.`;
  }
  S[`After the line ⟦0⟧ you are ${a}.`] = `אחרי הווריאנט ⟦0⟧ אתה ${ha}.`;
}
S['Move ⟦0⟧: find better'] = 'מסע ⟦0⟧: מצא מסע טוב יותר';
S['Move ⟦0⟧: you played ⟦1⟧. Find something better.'] = 'מסע ⟦0⟧: שיחקת ⟦1⟧. תמצא משהו טוב יותר.';
S['Here is the answer, and what happened in the game.'] = 'הנה התשובה, ומה קרה במשחק.';
S['You played ⟦0⟧. Better was ⟦1⟧.'] = 'שיחקת ⟦0⟧. טוב יותר היה ⟦1⟧.';
S['What happened after ⟦0⟧'] = 'מה קרה אחרי ⟦0⟧';
S['In the game'] = 'במשחק';
S['Now'] = 'עכשיו';
S['Play on from ⟦0⟧'] = 'המשך לשחק מ־⟦0⟧';
S['You spent ⟦0⟧ s on ⟦1⟧, with ⟦2⟧ left on your clock.'] = 'השקעת ⟦0⟧ שניות ב־⟦1⟧, ונשארו לך ⟦2⟧ בשעון.';
S['Key moments'] = 'רגעים חשובים';
S['Start position'] = 'עמדת פתיחה';
S['Open the line'] = 'פתח את הווריאנט';
S['You left your line with ⟦0⟧. The line goes ⟦1⟧.'] = 'יצאת מהווריאנט שלך עם ⟦0⟧. הווריאנט ממשיך ⟦1⟧.';
Object.assign(S, HE_BSCREEN, HE_LESSONS, HE_CARO, HE_DTREE, HE_WHITE, HE_DRAGON, HE_CARO2, HE_GRUNFELD, HE_DTREE2, HE_WHITE2, HE_UI, HE_CARDS, HE_FIXA, HE_FIXB, HE_EXPLAIN, HE_PLAN, HE_CALC, HE_SWAP, HE_CONV, HE_SYNC, HE_REVIEW, HE_RVLINES, HE_PGN, HE_ROAST, HE_FXLEARN, HE_FXHE, HE_BINI, HE_ROAST, HE_LOOKS, HE_RANK, HE_OPENING, HE_SPAR, HE_BLIND, HE_SLOWPZ, HE_SETUP, HE_OTB, HE_OPENFIX);
Object.assign(S, HE_TRUTH);
Object.assign(S, HE_FIXUX); // the UX fixes of 2026-12-17 (the break banner on Today)
Object.assign(S, HE_FACTS); // the content review fixes (js/trade.js and the coach's absolute words): after the older files, so a corrected sentence wins
Object.assign(S, HE_ENDS); // the line-end extensions of the opening trees (2026-12-18)
Object.assign(S, HE_THR); // His threats (docs/specs/2026-12-18-his-threats.md)
Object.assign(S, HE_REPLY); // Check his reply (docs/specs/2026-12-21-check-his-reply.md)
Object.assign(S, HE_STRUCT); // Structure of the week (docs/specs/2026-12-22-structures.md)
Object.assign(S, HE_FP); // fair play: games against accounts Chess.com closed for cheating (js/fairplay.js)
Object.assign(S, HE_PREP); // Prep for an opponent (docs/specs/2026-12-18-prep.md)
Object.assign(S, { 'Drill': 'תרגול' }); // the drill button on many pages (weak spots, the week, the trainers); it came with the prep words before
Object.assign(S, HE_NAJDORF); // the Najdorf prep tree and its Prep card (2026-12-18)
Object.assign(S, HE_GAMBITS); // the Evans and Vienna gambits (2026-12-24)
Object.assign(S, HE_SCANDI); // the Scandinavian 2...Nf6 tree
S['After ⟦0⟧:'] = 'אחרי ⟦0⟧:'; // the heading of a wrong move's box on a line's page (two nodes: this and the move's own text)
Object.assign(S, HE_STARTER); // the starter repertoire and its switch on Openings (2026-12-22)
Object.assign(S, HE_OPENINGS2); // the Queen's Gambit, the Sicilian and the King's Indian for beginners (2026-12-28)
Object.assign(S, HE_STATS); // one truth about him (docs/specs/2026-12-19-one-truth.md): the glossary's names, Me, the report
Object.assign(S, HE_SKILLS); // skill ratings and insights (docs/specs/2026-12-18-skills.md): the card, the Skills page, each skill's detail
// opening tree names, subtitles and counts (Openings and Me pages)
Object.assign(S, {
  'Caro-Kann': 'קארו-קאן', 'Accelerated Dragon': 'הדרקון המואץ', 'Grünfeld': 'גרינפלד', 'White repertoire': 'הרפרטואר בלבן',
  'White with ⟦0⟧': 'לבן עם ⟦0⟧', 'Black against ⟦0⟧ and the rest': 'שחור נגד ⟦0⟧ והשאר',
  'Your answer to ⟦0⟧': 'התשובה שלך ל־⟦0⟧', 'Max Lange, Alapin, Advance': 'מקס לאנגה, אלאפין, המתקדמת', 'Slav, London, ⟦0⟧, ⟦1⟧': 'סלאבית, לונדון, ⟦0⟧, ⟦1⟧',
  'Your other answer to ⟦0⟧: trying it out': 'התשובה השנייה שלך ל־⟦0⟧: בניסיון',
  'Your other answer to ⟦0⟧, ⟦1⟧ and ⟦2⟧: trying it out': 'התשובה השנייה שלך ל־⟦0⟧, ⟦1⟧ ו־⟦2⟧: בניסיון',
  'Your answer to every first move except ⟦0⟧': 'התשובה שלך לכל מסע ראשון חוץ מ־⟦0⟧', 'Your answer to every first move except ⟦0⟧ · you play Black': 'התשובה שלך לכל מסע ראשון חוץ מ־⟦0⟧ · אתה משחק שחור',
  'Your answer to ⟦0⟧, ⟦1⟧ and ⟦2⟧': 'התשובה שלך ל־⟦0⟧, ⟦1⟧ ו־⟦2⟧', 'Your answer to ⟦0⟧, ⟦1⟧ and ⟦2⟧ · you play Black': 'התשובה שלך ל־⟦0⟧, ⟦1⟧ ו־⟦2⟧ · אתה משחק שחור',
  'White lines': 'וריאנטים בלבן', 'Slav lines': 'וריאנטים בסלאבית', 'Black vs ⟦0⟧ lines': 'וריאנטים בשחור נגד ⟦0⟧',
  'Caro-Kann lines': 'וריאנטים בקארו-קאן', 'Accelerated Dragon lines': 'וריאנטים בדרקון המואץ', 'Grünfeld lines': 'וריאנטים בגרינפלד',
});
Object.assign(S, HE_HEBREW, HE_HUMAN);
Object.assign(S, HE_POLISH); // the short captions of the UI polish pass (js/i18n-he-polish.js)
Object.assign(S, HE_ROOKC); // the rook-endgame course (js/rookc*.js, js/i18n-he-rookc.js)
Object.assign(S, HE_PERSBOT); // Play a person (js/persbottext.js)
Object.assign(S, HE_LEVEL); // a beginner's level (js/level.js)
Object.assign(S, HE_FIRST); // what a newcomer meets (js/whois.js, js/firstrunui.js)
Object.assign(S, HE_EXPLORER); // the opening explorer panel (js/explorer.js)
Object.assign(S, HE_READY); // the calendar reminder and Delete my data (2026-12-19)
Object.assign(S, HE_WEEKLY); // Your week (docs/specs/2026-12-22-weekly.md)
Object.assign(S, HE_KEYREV); // the game review (js/keyrev.js, js/keyrevui.js)
Object.assign(S, HE_TODAY); // the day in four steps and the four tabs (docs/specs/2026-12-22-ui-plan.md): last, so its words win
Object.assign(S, HE_PAGES); // Games, Learn and Profile (step 5)
Object.assign(S, HE_OPENINGS); // the Openings pages (step 4)
Object.assign(S, HE_GAPS);
Object.assign(S, HE_COACH, afterHisAnswer({ ...S, ...HE_COACH })); // the coach's two-sentence words (js/coachwords.js)
Object.assign(S, HE_OWN); // your own openings (js/own.js)
Object.assign(S, HE_MAIL); // sign-in with an email address (js/mailsign.js)
Object.assign(S, HE_PICK);
Object.assign(S, HE_STEPNOTES); // the notes under a line stepped through (js/stepnotes.js)
export const HE = S;
