// Hebrew for every sentence template js/explain.js can produce (keys: English with moves, numbers and piece names as ⟦n⟧, as js/i18n.js looks them up).
// The templates have a few parts that change (how the position stands, how much material, how many pieces are hit), so the
// sentences are built here from those parts: every combination gets its own key, written exactly as mask() in js/i18n.js writes it.
// tests/explain-he.test.mjs runs js/explain.js on real games and checks that no sentence it makes is missing.
const E = {};
const ph = i => `⟦${i}⟧`;
const add = (en, he) => { E[en] = he; };
// his answer was impossible while my piece pinned his (pinLeft); written as a noun, so no word has to agree with the pieces
add('Your ⟦0⟧ on ⟦1⟧ was pinning his ⟦2⟧ on ⟦3⟧ to his ⟦4⟧.', 'היה כאן ריתוק אל ה⟦4⟧ שלו: ה⟦0⟧ שלך ב־⟦1⟧ נגד ה⟦2⟧ שלו ב־⟦3⟧.');
add('After ⟦0⟧ the pin is gone, so he can play ⟦1⟧.', 'אחרי ⟦0⟧ הריתוק נעלם, אז הוא יכול לשחק ⟦1⟧.');

// How a position stands (explain.js: stands). Each state is a function of the index of its first number: [English, Hebrew, how many numbers it holds].
const EVAL = [['winning', 'בעמדה מנצחת'], ['clearly better', 'בעמדה עדיפה בבירור'], ['a bit better', 'בעמדה עדיפה מעט'], ['about equal', 'בעמדה שקולה בערך'],
  ['a bit worse', 'בעמדה נחותה מעט'], ['clearly worse', 'בעמדה נחותה בבירור'], ['losing', 'בעמדה מפסידה']];
const LINE_STATES = [...EVAL.map(([en, he]) => () => [en, he, 0]),
  i => [`winning, with a forced mate in ${ph(i)}`, `בעמדה מנצחת, עם מט כפוי ב־${ph(i)}`, 1],
  i => [`getting mated in ${ph(i)}`, `בעמדה מפסידה, עם מט כפוי נגדך ב־${ph(i)}`, 1]];
const NO_LINE_STATES = [() => ['in stalemate (a draw)', 'בפט (תיקו)', 0], () => ['checkmated', 'מומט', 0], () => ['in a drawn position', 'בעמדת תיקו', 0], () => ['unclear', 'בעמדה לא ברורה', 0]];
const ALL_STATES = [...LINE_STATES, ...NO_LINE_STATES];

// "You were winning. After Bg5 you are a bit worse."  (and the endgame form, and "you still are, but by much less")
for (const [pre, hpre] of [['You were', 'היית'], ['In this endgame you were', 'בסיום הזה היית']]) {
  for (const s0 of LINE_STATES) {
    const [a0, h0, n0] = s0(0);
    add(`${pre} ${a0}. After ${ph(n0)} you still are, but by much less.`, `${hpre} ${h0}. אחרי ${ph(n0)} זה עדיין כך, אבל בהרבה פחות.`);
    for (const s1 of ALL_STATES) {
      const [a1, h1] = s1(n0 + 1);
      add(`${pre} ${a0}. After ${ph(n0)} you are ${a1}.`, `${hpre} ${h0}. אחרי ${ph(n0)} אתה ${h1}.`);
    }
  }
}
// "After the line Nf3 e5 you are a bit better."
for (const s of LINE_STATES) { const [a, h] = s(1); add(`After the line ${ph(0)} you are ${a}.`, `אחרי הווריאנט ${ph(0)} אתה ${h}.`); }
// "The line Nf3 e5 leaves you a bit better, instead of about equal after your move."
for (const g of LINE_STATES) {
  const [ga, gh, gn] = g(1);
  add(`The line ${ph(0)} leaves you ${ga}.`, `הווריאנט ${ph(0)} משאיר אותך ${gh}.`);
  for (const b of ALL_STATES) {
    const [ba, bh] = b(1 + gn);
    add(`The line ${ph(0)} leaves you ${ga}, instead of ${ba} after your move.`, `הווריאנט ${ph(0)} משאיר אותך ${gh}, במקום ${bh} אחרי המסע שלך.`);
  }
}

// "The line Rg5 Rc7 leaves you losing either way, but 3.4 down instead of 7.9 after your move." (the same word both ways, with the size)
for (const st of LINE_STATES) { const [a, h] = st(1); add(`The line ${ph(0)} leaves you ${a} either way.`, `הווריאנט ${ph(0)} משאיר אותך ${h} בכל מקרה.`); }
for (const [en, he] of EVAL) {
  add(`The line ${ph(0)} leaves you ${en} either way.`, `הווריאנט ${ph(0)} משאיר אותך ${he} בכל מקרה.`);
  if (en === 'about equal') continue;
  const up = ['winning', 'clearly better', 'a bit better'].includes(en);
  add(`The line ${ph(0)} leaves you ${en} either way, but ${ph(1)} ${up ? 'up' : 'down'} instead of ${ph(2)} after your move.`,
    `הווריאנט ${ph(0)} משאיר אותך ${he} בכל מקרה, אבל ${up ? 'ביתרון' : 'בפיגור'} של ${ph(1)} במקום ${ph(2)} אחרי המסע שלך.`);
}

// How much material: a function of the index its number would have (a pawn is "a ⟦n⟧", because piece names are masked): [English, Hebrew]
const AMOUNTS = [() => ["a queen's worth of material", 'חומר בשווי מלכה'], () => ["a rook's worth of material", 'חומר בשווי צריח'], () => ['a piece', 'כלי'],
  () => ['two pawns', 'שני רגלים'], i => [`a ${ph(i)}`, ph(i)]];
for (const am of AMOUNTS) {
  const [a0, h0] = am(0), [a1, h1] = am(1), [a2, h2] = am(2);
  add(`The line wins him ${a0}.`, `הווריאנט מרוויח לו ${h0}.`);
  add(`In the end he wins ${a0}.`, `בסוף הוא מרוויח ${h0}.`);
  add(`The line ${ph(0)} wins ${a1}.`, `הווריאנט ${ph(0)} מרוויח ${h1}.`);
  add(`He captures it with ${ph(0)}, and the line wins him ${a1}.`, `הוא לוקח עם ${ph(0)}, והווריאנט מרוויח לו ${h1}.`);
  add(`He captures it with ${ph(0)}. You win some of it back, but at the end of the line you are ${a1} down.`, `הוא לוקח עם ${ph(0)}. אתה מחזיר חלק, אבל בסוף הווריאנט אתה בפיגור של ${h1}.`);
  add(`After ${ph(0)}, ${ph(1)} comes with check, and the follow-up wins him ${a2}.`, `אחרי ${ph(0)} בא ${ph(1)} עם שח, וההמשך מרוויח לו ${h2}.`);
  add(`After ${ph(0)}, the line ${ph(1)} wins him ${a2}.`, `אחרי ${ph(0)}, הווריאנט ${ph(1)} מרוויח לו ${h2}.`);
  add(`He answers ${ph(0)}, and the line ${ph(1)} wins him ${a2}.`, `הוא עונה ${ph(0)}, והווריאנט ${ph(1)} מרוויח לו ${h2}.`);
  add(`After ${ph(0)}, ${ph(1)} is a discovered check, and he wins ${a2} with the follow-up.`, `אחרי ${ph(0)}, ${ph(1)} הוא שח נגלה, וההמשך מרוויח לו ${h2}.`);
}

// ---- a move that loses material ----
add(`After ${ph(0)}, ${ph(1)} is a discovered check, and he wins material with the follow-up.`, `אחרי ${ph(0)}, ${ph(1)} הוא שח נגלה, וההמשך מרוויח לו חומר.`);
add(`After ${ph(0)}, ${ph(1)} comes with check, and the follow-up leaves you worse.`, `אחרי ${ph(0)} בא ${ph(1)} עם שח, וההמשך משאיר אותך במצב גרוע יותר.`);
add(`After ${ph(0)}, the line ${ph(1)} leaves you worse.`, `אחרי ${ph(0)}, הווריאנט ${ph(1)} משאיר אותך במצב גרוע יותר.`);
add(`He answers ${ph(0)}, and the line ${ph(1)} leaves you worse.`, `הוא עונה ${ph(0)}, והווריאנט ${ph(1)} משאיר אותך במצב גרוע יותר.`);
add(`He captures it with ${ph(0)}.`, `הוא לוקח עם ${ph(0)}.`);
add(`The problem only shows a few moves later: ${ph(0)}.`, `הבעיה מתגלה רק כמה מסעים אחר כך: ${ph(0)}.`);
add('This one is beyond what you can be expected to see, so it is not counted against you.', 'את זה קשה מאוד לראות ברמה שלך, אז זה לא נחשב לך כטעות.');
add(`After ${ph(0)}, your ${ph(1)} on ${ph(2)} can be taken.`, `אחרי ${ph(0)} אפשר לקחת את ה${ph(1)} שלך ב־${ph(2)}.`);
add(`Your ${ph(0)} on ${ph(1)} was already under attack, and ${ph(2)} didn't deal with it.`, `כבר הייתה התקפה על ה${ph(0)} שלך ב־${ph(1)}, ו־${ph(2)} לא טיפל בזה.`);
add(`${ph(0)} allows a back-rank mate: ${ph(1)}.`, `${ph(0)} מאפשר מט בשורה האחורית: ${ph(1)}.`);
// mate goes before every other description (explain.js mateWords, 2026-12-24)
add(`${ph(0)} allows checkmate: ${ph(1)}.`, `${ph(0)} מאפשר מט: ${ph(1)}.`);
add(`${ph(0)} allows mate in ${ph(1)}: ${ph(2)} starts it.`, `${ph(0)} מאפשר מט ב־${ph(1)} מסעים: זה מתחיל ב־${ph(2)}.`);
add(`${ph(0)} misses checkmate: ${ph(1)}.`, `${ph(0)} מפספס מט: ${ph(1)}.`);
for (const [en, he] of [['White', 'הלבן'], ['Black', 'השחור']]) add(`Threat: ${en} now threatens ${ph(0)}, winning material.`, `איום: ${he} מאיים עכשיו ב־${ph(0)}, ומרוויח חומר.`);
add(`You played ${ph(0)}. Better was ${ph(1)}.`, `שיחקת ${ph(0)}. טוב יותר היה ${ph(1)}.`);
add(`You spent ${ph(0)} s on ${ph(1)}, with ${ph(2)} left on your clock.`, `השקעת ${ph(0)} שניות ב־${ph(1)}, ונשארו לך ${ph(2)} בשעון.`);
add(`His last move, ${ph(0)}, was a mistake, and ${ph(1)} punishes it.`, `המסע האחרון שלו, ${ph(0)}, היה טעות, ו־${ph(1)} מעניש אותו.`);
add(`${ph(0)} was there for you.`, `היה לך ${ph(0)}.`);
// forks and double attacks hit 2 to 4 pieces: "it hits your ⟦3⟧ on ⟦4⟧ and ⟦5⟧ on ⟦6⟧ ..."
for (const [en, he, first] of [['a ⟦2⟧ fork', 'מזלג של ⟦2⟧', 3], ['a double attack', 'התקפה כפולה', 2]]) {
  for (let n = 2; n <= 4; n++) {
    const pe = [], pu = [];
    for (let k = 0; k < n; k++) { const a = first + k * 2; pe.push(`${ph(a)} on ${ph(a + 1)}`); pu.push(`ה${ph(a)} ${k ? '' : 'שלך '}ב־${ph(a + 1)}`); }
    add(`After ${ph(0)}, ${ph(1)} is ${en}: it hits your ${pe.join(' and ')}.`, `אחרי ${ph(0)}, ${ph(1)} הוא ${he}: הוא תוקף את ${pu.join(' ואת ')}.`);
  }
}

// ---- what his answer does ----
add(`He answers ${ph(0)}, checkmate.`, `הוא עונה ${ph(0)}, מט.`);
add(`He answers ${ph(0)} with check.`, `הוא עונה ${ph(0)} עם שח.`);
add(`His best answer is ${ph(0)}.`, `התשובה הכי טובה שלו היא ${ph(0)}.`);
add(`He answers ${ph(0)}, taking your ${ph(1)} on ${ph(2)}.`, `הוא עונה ${ph(0)} ולוקח את ה${ph(1)} שלך ב־${ph(2)}.`);
add(`He answers ${ph(0)}, taking your ${ph(1)} on ${ph(2)} with check.`, `הוא עונה ${ph(0)}, לוקח את ה${ph(1)} שלך ב־${ph(2)} ונותן שח.`);
for (const [chk, hchk] of [['', ''], [' with check', ' עם שח']]) {
  for (const [extra, hextra] of [['', ''], [' It comes with check, so you must answer the check first.', ' זה בא עם שח, אז קודם חייבים לענות על השח.']])
    add(`He answers ${ph(0)}${chk}, and moving that piece uncovers an attack by his ${ph(1)} on ${ph(2)} against your ${ph(3)} on ${ph(4)}: a discovered attack.${extra}`,
      `הוא עונה ${ph(0)}${hchk}, והכלי שזז פותח התקפה של ה${ph(1)} שלו מ־${ph(2)} על ה${ph(3)} שלך ב־${ph(4)}: התקפה נגלית.${hextra}`);
}
add(`He answers ${ph(0)}, attacking your ${ph(1)} on ${ph(2)}.`, `הוא עונה ${ph(0)} ותוקף את ה${ph(1)} שלך ב־${ph(2)}.`);

// ---- the story of how he wins material: one short sentence per step ----
add('Here is what happens:', 'הנה מה שקורה:');
add(`${ph(0)} is checkmate.`, `${ph(0)} הוא מט.`);
add(`Then ${ph(0)}.`, `אחר כך ${ph(0)}.`);
add(`You must answer the check: ${ph(0)}.`, `אתה חייב לענות על השח: ${ph(0)}.`);
add(`You take it: ${ph(0)}.`, `אתה לוקח אותו: ${ph(0)}.`);
add(`You have to move it: ${ph(0)}.`, `אתה חייב להזיז את הכלי: ${ph(0)}.`);
add(`You play ${ph(0)}.`, `אתה משחק ${ph(0)}.`);
{
  // his move: [takes your P] and [gives check and also hits your ... | gives check | attacks your ...]
  const hitsEn = (from, n) => Array.from({ length: n }, (_, k) => `${ph(from + 2 * k)} on ${ph(from + 2 * k + 1)}`).join(' and your ');
  const hitsHe = (from, n) => Array.from({ length: n }, (_, k) => `ה${ph(from + 2 * k)} ${k ? '' : 'שלך '}ב־${ph(from + 2 * k + 1)}`).join(' ואת '); // "את המלכה שלך ב־d8", never "ב־d8 שלך"
  for (const taking of [false, true]) for (const promo of [false, true]) {
    const en = [], he = []; let f = 1; // the first free index
    if (taking) { en.push(`takes your ${ph(f)}`); he.push(`לוקח את ה${ph(f)} שלך`); f++; }
    if (promo) { en.push(`makes a ${ph(f)}`); he.push(`הופך ל${ph(f)}`); f++; }
    const tEn = en.join(' and '), tHe = he.join(' ו'), andEn = tEn ? `${tEn} and ` : '', andHe = tHe ? `${tHe} ו` : '';
    if (tEn) add(`${ph(0)} ${tEn}.`, `${ph(0)} ${tHe}.`);
    add(`${ph(0)} ${andEn}gives check.`, `${ph(0)} ${andHe}נותן שח.`);
    for (let n = 1; n <= 6; n++) {
      add(`${ph(0)} ${andEn}gives check and also hits your ${hitsEn(f, n)}.`, `${ph(0)} ${andHe}נותן שח וגם תוקף את ${hitsHe(f, n)}.`);
      add(`${ph(0)} ${andEn}attacks your ${hitsEn(f, n)}.`, `${ph(0)} ${andHe}תוקף את ${hitsHe(f, n)}.`);
    }
  }
}

// ---- why a move is the better one (explainBetter): "Qxe5 takes his knight and gives check and attacks his bishop on c4 and queen on d1." ----
{
  const attacksEn = (from, n) => `attacks his ${Array.from({ length: n }, (_, k) => `${ph(from + 2 * k)} on ${ph(from + 2 * k + 1)}`).join(' and ')}`;
  const attacksHe = (from, n) => `תוקף את ${Array.from({ length: n }, (_, k) => `ה${ph(from + 2 * k)} ${k ? '' : 'שלו '}ב־${ph(from + 2 * k + 1)}`).join(' ואת ')}`;
  const pinEn = from => `pins his ${ph(from)} on ${ph(from + 1)} to his ${ph(from + 2)}`;
  const pinHe = from => `מרתק את ה${ph(from)} שלו ב־${ph(from + 1)} אל ה${ph(from + 2)} שלו`;
  for (const taking of [false, true]) for (const check of [false, true]) for (let hits = 0; hits <= 4; hits++) for (let pins = 0; pins <= 2; pins++) {
    const en = [], he = [];
    let idx = 1;
    if (taking) { en.push(`takes his ${ph(idx)}`); he.push(`לוקח את ה${ph(idx)} שלו`); idx++; }
    if (check) { en.push('gives check'); he.push('נותן שח'); }
    if (hits) { en.push(attacksEn(idx, hits)); he.push(attacksHe(idx, hits)); idx += 2 * hits; }
    for (let p = 0; p < pins; p++) { en.push(pinEn(idx)); he.push(pinHe(idx)); idx += 3; }
    if (!en.length) continue;
    add(`${ph(0)} ${en.join(' and ')}.`, `${ph(0)} ${he.join(' ו')}.`);
  }
}
add(`It takes away his idea: ${ph(0)} is no longer possible.`, `זה לוקח ממנו את הרעיון: ${ph(0)} כבר לא אפשרי.`);
add('It takes away his idea: his strong reply is no longer possible.', 'זה לוקח ממנו את הרעיון: התשובה החזקה שלו כבר לא אפשרית.');
add(`Your ${ph(0)} on ${ph(1)} is now safe: taking it no longer wins anything.`, `עכשיו ה${ph(0)} שלך ב־${ph(1)} לא בסכנה: לקיחה שם כבר לא מרוויחה כלום.`);

// ---- plain-words reasons in an endgame ----
add(`His ${ph(0)} walks towards the centre. In an endgame an active ${ph(1)} is worth a lot.`, `ה${ph(0)} שלו הולך למרכז. בסיום, ${ph(1)} פעיל שווה הרבה.`);
add(`His ${ph(0)} moves forward, deep into your half.`, `ה${ph(0)} שלו מתקדם עמוק לחצי שלך.`);
add(`His ${ph(0)} moves forward with check, deep into your half.`, `ה${ph(0)} שלו מתקדם עם שח, עמוק לחצי שלך.`);
add(`His ${ph(0)} becomes active. In ${ph(1)} endings an active ${ph(2)} is often worth a ${ph(3)}.`, `הוא מפעיל את ה${ph(0)} שלו. בסיום שבו לכל צד נשאר ${ph(1)}, ${ph(2)} פעיל שווה הרבה פעמים ${ph(3)}.`);
add(`The better move was a capture. Before you move, look at what each ${ph(0)} push, check and capture does.`, `המסע הטוב יותר היה לקיחה. לפני שאתה משחק, תבדוק כל דחיפת ${ph(0)}, כל שח וכל לקיחה.`);
add(`The better move was a check. Before you move, look at what each ${ph(0)} push, check and capture does.`, `המסע הטוב יותר היה שח. לפני שאתה משחק, תבדוק כל דחיפת ${ph(0)}, כל שח וכל לקיחה.`);
add(`The better move was a ${ph(0)} move. Before you move, look at what each ${ph(1)} push, check and capture does.`, `המסע הטוב יותר היה מסע של ה${ph(0)}. לפני שאתה משחק, תבדוק כל דחיפת ${ph(1)}, כל שח וכל לקיחה.`);
add(`${ph(0)} kept the advantage: ${ph(1)}.`, `${ph(0)} היה שומר על היתרון: ${ph(1)}.`);
add(`${ph(0)} kept the balance: ${ph(1)}.`, `${ph(0)} היה שומר על האיזון: ${ph(1)}.`);
add(`${ph(0)} held on best: ${ph(1)}.`, `${ph(0)} היה מחזיק הכי טוב: ${ph(1)}.`);

// whyNotText's forms without "Try again." (the review's Retry, 2026-12-18)
add('⟦0⟧ is not the best: he answers ⟦1⟧, and your chances fall from ⟦2⟧ to ⟦3⟧.', '⟦0⟧ זה לא הכי טוב: הוא עונה ⟦1⟧, והסיכויים שלך יורדים מ־⟦2⟧ ל־⟦3⟧.');
add('⟦0⟧ is not the best: he answers ⟦1⟧.', '⟦0⟧ זה לא הכי טוב: הוא עונה ⟦1⟧.');
add('⟦0⟧ is an even trade after ⟦1⟧, but it leaves you winning.', '⟦0⟧ היא החלפה שווה אחרי ⟦1⟧, אבל היא משאירה אותך מנצח.');
add('⟦0⟧ is an even trade after ⟦1⟧, but it leaves you clearly better.', '⟦0⟧ היא החלפה שווה אחרי ⟦1⟧, אבל היא משאירה אותך טוב יותר בבירור.');
add('⟦0⟧ is an even trade after ⟦1⟧, but it leaves you a bit better.', '⟦0⟧ היא החלפה שווה אחרי ⟦1⟧, אבל היא משאירה אותך עדיפה מעט.');
add('⟦0⟧ is an even trade after ⟦1⟧, but it leaves you about equal.', '⟦0⟧ היא החלפה שווה אחרי ⟦1⟧, אבל היא משאירה אותך בשוויון בערך.');
add('⟦0⟧ is an even trade after ⟦1⟧, but it leaves you a bit worse.', '⟦0⟧ היא החלפה שווה אחרי ⟦1⟧, אבל היא משאירה אותך קצת גרוע יותר.');
add('⟦0⟧ is an even trade after ⟦1⟧, but it leaves you clearly worse.', '⟦0⟧ היא החלפה שווה אחרי ⟦1⟧, אבל היא משאירה אותך גרוע יותר בבירור.');
add('⟦0⟧ is an even trade after ⟦1⟧, but it leaves you losing.', '⟦0⟧ היא החלפה שווה אחרי ⟦1⟧, אבל היא משאירה אותך מפסיד.');

// ---- what the board itself shows (js/facts.js, 2026-12-24). The subject of each is the move, so no word has to agree with a piece. A castling
// move that gives check keeps its "+" outside the placeholder, so the move-first keys exist in that form too.
add(`He answers ${ph(0)}, threatening mate.`, `הוא עונה ${ph(0)} ומאיים במט.`);
add(`He answers ${ph(0)}, trapping your ${ph(1)} on ${ph(2)}.`, `הוא עונה ${ph(0)} ולוכד את ה${ph(1)} שלך ב־${ph(2)}.`);
add(`${ph(0)}? He answers ${ph(1)}, trapping your ${ph(2)} on ${ph(3)}.`, `${ph(0)}? הוא עונה ${ph(1)} ולוכד את ה${ph(2)} שלך ב־${ph(3)}.`);
add(`${ph(0)}? He answers ${ph(1)}, pinning your ${ph(2)} on ${ph(3)} to your ${ph(4)}.`, `${ph(0)}? הוא עונה ${ph(1)} ומרתק את ה${ph(2)} שלך ב־${ph(3)} ל${ph(4)} שלך.`);
add(`After ${ph(0)}, ${ph(1)} traps your ${ph(2)} on ${ph(3)}.`, `אחרי ${ph(0)}, ${ph(1)} לוכד את ה${ph(2)} שלך ב־${ph(3)}.`);
add(`After ${ph(0)}, ${ph(1)} pins your ${ph(2)} on ${ph(3)} to your ${ph(4)}.`, `אחרי ${ph(0)}, ${ph(1)} מרתק את ה${ph(2)} שלך ב־${ph(3)} ל${ph(4)} שלך.`);
add(`${ph(0)} traps his ${ph(1)} on ${ph(2)}.`, `${ph(0)} לוכד את ה${ph(1)} שלו ב־${ph(2)}.`);
add(`${ph(0)} pins his ${ph(1)} on ${ph(2)} to his ${ph(3)}.`, `${ph(0)} מרתק את ה${ph(1)} שלו ב־${ph(2)} ל${ph(3)} שלו.`);
add(`${ph(0)} adds a defender to your ${ph(1)} on ${ph(2)}.`, `${ph(0)} מוסיף מגן ל${ph(1)} שלך ב־${ph(2)}.`);
add(`${ph(0)} puts your ${ph(1)} on a half-open file.`, `${ph(0)} שם את ה${ph(1)} שלך בטור חצי פתוח.`);
add(`${ph(0)} connects your rooks.`, `${ph(0)} מחבר את הצריחים שלך.`);
add(`${ph(0)} keeps your ${ph(1)} on ${ph(2)} defended.`, `${ph(0)} שומר על ה${ph(1)} שלך ב־${ph(2)} מוגן.`);
add(`${ph(0)} moves your ${ph(1)} away from his ${ph(2)}.`, `${ph(0)} מרחיק את ה${ph(1)} שלך מה${ph(2)} שלו.`);
add(`${ph(0)} gives your ${ph(1)} an escape square.`, `${ph(0)} נותן ל${ph(1)} שלך משבצת בריחה.`);
add(`He answers ${ph(0)}, pinning your ${ph(1)} on ${ph(2)} to your ${ph(3)}.`, `הוא עונה ${ph(0)} ומרתק את ה${ph(1)} שלך ב־${ph(2)} ל${ph(3)} שלך.`);
add(`He answers ${ph(0)}, and his ${ph(1)} is one step from queening.`, `הוא עונה ${ph(0)}, וה${ph(1)} שלו במרחק צעד אחד מהכתרה.`);
for (const [en, he, moveFirst] of [
  [`${ph(0)} threatens mate.`, `${ph(0)} מאיים במט.`],
  [`${ph(0)} moves your ${ph(1)} out of danger.`, `${ph(0)} מוציא את ה${ph(1)} שלך מסכנה.`],
  [`${ph(0)} keeps your ${ph(1)} on ${ph(2)} safe.`, `${ph(0)} שומר על ה${ph(1)} שלך ב־${ph(2)}.`],
  [`${ph(0)} takes your ${ph(1)} out of the centre.`, `${ph(0)} מוציא את ה${ph(1)} שלך מהמרכז.`],
  [`${ph(0)} pushes your passed ${ph(1)}.`, `${ph(0)} מקדם את ה${ph(1)} החופשי שלך.`],
  [`${ph(0)} puts your ${ph(1)} on the seventh rank.`, `${ph(0)} מציב את ה${ph(1)} שלך בשורה השביעית.`],
  [`${ph(0)} puts your ${ph(1)} on an open file.`, `${ph(0)} מציב את ה${ph(1)} שלך בטור פתוח.`],
  [`${ph(0)} brings out your ${ph(1)}.`, `${ph(0)} מוציא את ה${ph(1)} שלך למשחק.`],
  [`${ph(0)} brings your ${ph(1)} towards the centre.`, `${ph(0)} מקרב את ה${ph(1)} שלך למרכז.`],
  [`${ph(0)} misses a chance to castle.`, `${ph(0)} מפספס הזדמנות להצריח.`],
  [`${ph(0)} misses a chance to threaten mate.`, `${ph(0)} מפספס הזדמנות לאיים במט.`]]) { add(en, he); add(en.replace(ph(0), `${ph(0)}+`), he.replace(ph(0), `${ph(0)}+`)); }
add(`After ${ph(0)} you can no longer castle.`, `אחרי ${ph(0)} כבר אי אפשר להצריח.`);

export const HE_EXPLAIN = E;
