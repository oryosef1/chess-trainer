// The words of the weekly roast (docs/specs/2026-12-16-weekly-roast.md). Pure: no DOM, no store.
// SETS: for each situation 3 to 5 variants; {name} is filled with a real fact (a number, a move, a piece). The variant is picked by a seed from
// the week key, so the same week always reads the same. Savage about the moves, never about the person; no swearing.
// A placeholder holds only a number, a move or a piece name, because js/i18n.js masks exactly those: the Hebrew of every sentence is in
// js/i18n-he-roast.js, found through mask(sentence filled with SAMPLE). Names of people and openings are never inside a sentence (they sit in
// their own data-notr nodes on the screen).

export const SETS = {
  // 1. cover: by the direction of the rating
  'cover.up': [
    'Up {d} points. Do not tell the blunders, they will want credit.',
    'Rating up {d}. The board has no notes.',
    'Plus {d} points in {n} games. Somebody up there is being generous.',
    'Up {d}. Try to look surprised, your opponents certainly were.',
  ],
  'cover.flat': [
    '{n} games and the rating moved {d} points. A very busy way of standing still.',
    'Net change: {d} points. All that effort for a rounding error.',
    'Won {wins} of {n} and the rating barely noticed.',
    'A journey of {n} games, and you ended up almost exactly where you started.',
  ],
  'cover.down': [
    'Down {d} points. The rating has filed a complaint.',
    'Minus {d}. The week took it back with interest.',
    'Down {d} points in {n} games. Let us find out who did it.',
    '{d} points gone. Do not worry, the moves are about to be named.',
  ],
  'cover.noelo': [
    '{n} games, won {wins}. The rest is a story.',
    'Won {wins} of {n}. Let us look at the rest.',
    '{n} games played. The moves would like a word.',
  ],
  // 2. the worst move of the week
  'worst.still': [
    '{move} dropped you from {wb} to {wa}. You still won. The engine is not angry, it is just disappointed.',
    'Worst move of your week, and you won anyway. {move}. Your opponent must have been busy.',
    '{move} cost you {loss} points of winning chance. The game was kind enough not to mind.',
    'You played {move}, fell from {wb} to {wa}, and still took the win. Please do not make this a habit.',
  ],
  'worst.stillFast': [
    '{s} seconds on {move}, down from {wb} to {wa}. And you still won. Chess is generous.',
    '{move} took {s} seconds to play and {loss} points of winning chance to regret. You still won.',
    'You thought {s} seconds about {move}. The win was a gift, the move was not.',
  ],
  'worst.mate': [
    '{move}. That allowed a mate. The court was not consulted.',
    'After {move} the engine saw a mate. Nobody asked the monarch.',
    '{move} left your monarch alone with a mating attack. A bold way to say goodbye.',
  ],
  'worst.hung': [
    '{move} left the {piece} hanging. It was last seen being taken.',
    'You hung the {piece} with {move}. No discussion, no vote.',
    '{move}: the {piece} was loose and it was taken. {wb} fell to {wa}.',
    'A {piece} just standing there after {move}. Hanging. Taken. Next.',
  ],
  'worst.hungOpen': [
    '{move} left the {piece} there for the taking.',
    'After {move} the {piece} was there for the taking. {wb} fell to {wa}.',
    '{move}: a free {piece} on the board, and {wb} became {wa}.',
  ],
  'worst.trade': [
    '{move} miscounted the trade: {wb} before, {wa} after. The numbers did not add up.',
    'You looked at the trade after {move} and counted wrong. The engine counted: {wb} became {wa}.',
    '{move} was meant as a trade. The numbers disagree: {wb} down to {wa}.',
  ],
  'worst.threw': [
    'You were {wb} to win. Then {move} happened. Now it says {wa}.',
    '{wb} to win, and then {move}. Winning positions are delicate, and you carried this one like a bag of groceries.',
    '{move} turned {wb} into {wa}. That is quite a conversion rate.',
    'From {wb} to {wa} in one move: {move}. Impressive, in its way.',
  ],
  'worst.threwFast': [
    'You were {wb} to win. Then {move} happened. {s} seconds of thought. Stockfish had to sit down.',
    '{move}: {s} seconds of thought, {wb} down to {wa}. A very fast way to throw away a win.',
    'You spent {s} seconds on {move}, and it cost you {wb} down to {wa}. The clock did its part.',
  ],
  'worst.slow': [
    'The thinking time was {s} seconds. The move was {move}. The two do not seem to know each other.',
    'You spent {s} seconds on {move}. The clock got a long story and the board got a bad move.',
    '{s} seconds on {move}. Great effort. Poor result: {wb} down to {wa}.',
  ],
  'worst.quick': [
    '{s} seconds on {move}. That is not thinking, that is a reflex.',
    '{move} in {s} seconds. The position deserved more.',
    'You played {move} after {s} seconds and lost {loss} points of winning chance. Fast and expensive.',
  ],
  'worst.plain': [
    '{move}: {wb} before, {wa} after. The worst move of your week, in a strong field.',
    '{move} is the worst move of the week. It was a competitive category.',
    '{wb} down to {wa} in a single move: {move}. The engine looked away.',
  ],
  // 3. the fastest blunder
  'fast.one': [
    'One second. That is how long you looked at {move}.',
    '{move} in one second. Respect for the confidence.',
    'One second on {move}. The position barely had time to say hello.',
  ],
  'fast.few': [
    '{s} seconds. That is how long you looked at {move}.',
    'You gave {move} {s} seconds of your clock, and it gave you a blunder back.',
    '{s} seconds for {move}. The clock was fine. The move was not.',
  ],
  'fast.quick': [
    '{s} seconds. That is how long you looked at {move}.',
    '{move} took {s} seconds. A blunder this quick takes practice.',
    'You gave {move} {s} seconds of your clock, and it gave you a blunder back.',
    '{s} seconds for {move}. Not a thought, a reflex.',
  ],
  // 4. thrown wins
  'thrown.many': [
    '{n} games where you were clearly winning and the win went missing.',
    'In {n} games you had it. Then you did something else.',
  ],
  'thrown.manyW': [
    '{n} winning positions, no wins. The worst one: {move}, {wb} down to {wa}.',
    '{n} games slipped out of your hands. The worst exit was {move}.',
  ],
  'thrown.manyO': [
    '{n} winning positions, no wins. Another one: {move}, {wb} down to {wa}.',
    '{n} games slipped out of your hands. Another exit was {move}.',
  ],
  'thrown.one': [
    'You were clearly winning once, and the win went missing.',
    'One game you had in your pocket. It did not stay there.',
  ],
  'thrown.oneW': [
    'One game you had in your pocket. Then {move}: {wb} down to {wa}.',
    'One winning position, no win. {move} was the exit.',
  ],
  'thrown.oneO': [
    'One winning position, no win. {move} did damage too: {wb} down to {wa}.',
    'One game you had in your pocket. {move} was another bad step: {wb} down to {wa}.',
  ],
  // 5. no thanks
  'miss.many': [
    '{n} times he slipped and you handed it straight back.',
    '{n} of his slips went unpunished.',
    '{n} times he made a mistake and you let it pass.',
    'He slipped with {oppmove} and you said: no thanks.',
  ],
  'miss.one': [
    'He slipped once and you handed it straight back.',
    'One of his slips went unpunished.',
    'He slipped with {oppmove}. You said: no thanks.',
  ],
  // 6. tilt
  'tilt.worse': [
    '{n} games started within {t} minutes of a loss. You scored {p} in them and {q} in the rest.',
    'After a loss you sat right back down {n} times. Score: {p}. The rest of the week: {q}.',
    '{p} after a loss, {q} otherwise, over {n} quick restarts. A short walk was an option.',
  ],
  'tilt.even': [
    '{n} games started within {t} minutes of a loss: {p} in them against {q} in the rest. No real difference.',
    'You sat right back down {n} times after a loss and scored {p}, against {q} otherwise. Tilt does not seem to be the problem.',
    '{n} quick restarts after a loss. Score {p} against {q} in the rest. Nothing to see here.',
  ],
  'tilt.ok': [
    '{n} games started within {t} minutes of a loss, and you scored {p} against {q} in the rest. Tilt, apparently, is for other people.',
    'You played {n} games right after a loss and scored {p}. Fine. Annoying, but fine.',
    'Back in the chair within {t} minutes of a loss {n} times: {p} against {q} otherwise. Resilience is not a bug.',
  ],
  // 7. the opening that betrayed you
  'opening.any': [
    '{n} games, {p} score. At this point it is a hobby, not an opening.',
    'You scored {p} in {n} games with it. It keeps coming back, and so do the losses.',
    '{p} over {n} games. There are other openings. They are not shy.',
    '{n} games and {p}. This one is not working out, and you keep playing it.',
  ],
  'opening.vs': [
    '{n} games against it and a {p} score. It keeps beating you.',
    '{p} over {n} games against it. Time to learn what it wants.',
    '{n} games against it, {p} score. This one has your number.',
  ],
  'opening.d5': [
    'You played {pm} {n} times and scored {p}. It is not a phase.',
    '{pm}, {n} games, {p}. At some point it is a lifestyle.',
    '{n} times {pm} and {p} to show for it. You are loyal. The results are not.',
  ],
  // 8. fine, this one was good
  'good.brilliant': [
    'Fine. {move} was brilliant. We checked twice.',
    '{move}. A brilliant move, from you. The engine nodded, quietly.',
    'Brilliant: {move}. Frame it.',
  ],
  'good.great': [
    'Fine, {move} was a great move. Only one move did the job, and you found it.',
    '{move}: a great move. This is the part where we say well done.',
    'A great move, {move}. Dry applause.',
  ],
  // 9. against last week
  'trend.better': [
    'Better than last week on all three counts. Last week called, it wants its blunders back.',
    'Accuracy up, blunders down, Misses down. Suspicious. We will keep an eye on this.',
    'Everything improved. Do not get used to the feeling.',
  ],
  'trend.mixed': [
    'A mixed week. Some numbers got better, some got worse. They are below.',
    'Mixed results against last week. Chess is a patient teacher.',
    'One step forward, one step back. Compare the numbers.',
  ],
  'trend.up': [
    'Something got better and nothing got worse. Quietly good.',
    'A small step forward, and no step back.',
    'Nothing slipped, something improved. Suspicious.',
  ],
  'trend.down': [
    'Something got worse and nothing got better. Last week sends its regards.',
    'Nothing improved, something slipped. The numbers are below.',
    'A small step back, and no step forward.',
  ],
  'trend.same': [
    'The same as last week on every count. Consistency, at least.',
    'Not one of the three numbers moved. Remarkable.',
    'Exactly like last week. Stable.',
  ],
  'trend.worse': [
    'Worse than last week on all three counts. Consistency is a skill, just not this one.',
    'Accuracy down, blunders up, Misses up. Last week is looking better every minute.',
    'A clean sweep, in the wrong direction.',
  ],
  // 10. the fix, by the kind of mistake that cost the most
  'fix.hung': [
    'Pieces left hanging cost you the most. One question before every move: what can he take?',
    'Your pieces keep standing where they can be taken. Before you move, ask what he can capture.',
    'The drill: look for loose pieces before you touch anything.',
  ],
  'fix.miscount': [
    'You miscount trades. Count the captures out loud: take, retake, take. It is five seconds.',
    'The trades did not add up. Count every capture to the end before you start one.',
    'The drill: count the swap, then decide.',
  ],
  'fix.punish': [
    'He made mistakes and you did not punish them. Ask what his last move allowed.',
    'He gave you chances and you did not collect. Look at what changed after his move.',
    'The drill: find the punishment before you plan anything.',
  ],
  'fix.missed': [
    'Wins were on the board and you walked past them. Look for his weakness before you follow your plan.',
    'The win was there. Checks, captures, threats: look at all of them first.',
    'The drill: find the win you missed.',
  ],
  'fix.slip': [
    'Winning positions slipped away. Converting is a skill: trade pieces, remove his counterplay, finish.',
    'You get the win in your hands and then put it down. Practise converting.',
    'The drill: keep the won position won.',
  ],
  'fix.tactic': [
    'He had tactics and you let them happen. Check his forks and mates before every move.',
    'You walked into tactics. Before you move, look at every check and capture he has.',
    'The drill: spot his tactic before he plays it.',
  ],
  'fix.ignored': [
    'A threat was on the board and your move did not stop it. His threats: ten minutes a day.',
    'Before every move, ask what his last move wants. His threats: ten minutes a day.',
    'The drill: His threats, ten minutes a day. His threat first, your plan second.',
  ],
  'fix.endgame': [
    'Your endgames let you down. Practise the endings you actually play.',
    'The endgame is where your games went wrong. Replay your own endings.',
    'The drill: your own endgames, again.',
  ],
};

// Fixed strings on the roast and the pages around it (labels, facts, buttons). They go through the same Hebrew lookup as the sentences.
export const STATIC = {
  hint: 'Tap or swipe for the next one',
  close: 'Close',
  cardOf: 'Card {a} of {b}',
  loading: 'Reading your week…', loadingN: 'Reading your week: {a} of {b} games',
  'o.asB': 'as Black:', 'o.asW': 'as White:', 'o.vsB': 'as Black, against:', 'o.vsW': 'as White, against:',
  'tm.combination': 'combinations: {a}', 'tm.quiet': 'quiet moves: {a}', 'tm.check': 'checks that won material: {a}', 'tm.mating': 'mating attacks: {a}', 'tm.knightfork': 'forks by a {k}: {a}', 'tm.mate': 'mates: {a}', 'tm.double': 'double attacks: {a}', 'tm.backrank': 'back-rank mates: {a}', 'tm.pawnfork': 'forks by a {k}: {a}', 'tm.discovered': 'discovered attacks: {a}', 'tm.other': 'other: {a}',
  nothing: 'Not enough games for a roast yet.',
  games: 'games', game: 'game', won: 'won', rating: 'rating',
  'u.tilt': 'games after a loss', 'u.miss': 'chances you let pass',
  'u.points': 'points of winning chance lost',
  'h.worst': 'The worst move of the week',
  'h.fast': 'The fastest blunder',
  'h.tilt': 'Back in the chair',
  'h.opening': 'The opening that betrayed you',
  'h.good': 'Fine, this one was good',
  'h.trend': 'Against the week before', // the columns are the two weeks' dates (docs/specs/2026-12-19-one-truth.md D2)
  'h.fix': 'The fix',
  seconds: 'seconds', second: 'second',
  scored: 'score', afterLoss: 'after a loss', theRest: 'the rest',
  'f.chance': 'win chance {a} to {b}',
  'f.thought': 'thought for {s} seconds', 'f.thought1': 'thought for one second',
  'f.against': 'against',
  'f.won': 'game won', 'f.drawn': 'game drawn', 'f.lost': 'game lost', 'f.lostTime': 'lost on time',
  'f.tiltN': '{a} of {b} games',
  // a weak spot's "times" are costly moves, never "blunders" (docs/specs/2026-12-19-one-truth.md D2)
  'f.fixN': '{a} costly moves of this kind', 'f.fixN1': 'one costly move of this kind', 'f.tacN': '{a} tactics against you', 'f.tacN1': 'one tactic against you',
  'f.fixD': '{a} points of winning chance lost',
  'f.opening': '{a} games, {b} score',
  'f.misses': 'the most expensive one',
  'f.restart': 'quickest restart: {a} minutes after a loss', 'f.restart1': 'quickest restart: one minute after a loss',
  'f.great': 'the only good move',
  'f.brilliant': 'a sacrifice that worked',
  accuracy: 'Accuracy', blPerGame: 'Blunders a game', missPerGame: 'Misses a game',
  minutes: 'Do this {m} minutes a day this week.',
  // the Me page
  'me.row': 'Weekly roast',
  'me.rowSub': 'Your worst moves of the week, with commentary',
  'me.only': 'Only {n} games this week. The roast needs material.',
  'me.only1': 'Only one game this week. The roast needs material.',
  'me.none': 'No games this week yet. The roast needs material.',
  'me.past': 'Past weeks',
  'me.rowStat': '{a} games, {b} won',
  'me.blStat': '{a} blunders a game',
};

export const SAMPLE = { d: '23', n: '6', wins: '11', s: '4', move: '24.Qg4', oppmove: '18...Nxe4', wb: '89%', wa: '31%', loss: '58', p: '17%', q: '52%',
  piece: 'knight', acc: '84%', accPrev: '79%', bl: '1.2', blPrev: '1.8', a: '12', b: '23', m: '10', t: '30', pm: '1...d5', k: 'knight' };

const placeholders = t => [...t.matchAll(/\{(\w+)\}/g)].map(x => x[1]);
export const fill = (t, params) => t.replace(/\{(\w+)\}/g, (_, k) => (params[k] == null ? `{${k}}` : String(params[k])));
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; }

// One sentence for a situation: the variant is picked by `seed` (the week key and the card), among those whose placeholders are all known.
// -> { text, tpl, i (index in the set) } or null
export function say(sets, seed, params) {
  const names = [].concat(sets), ok = [];
  for (const set of names) (SETS[set] || []).forEach((t, i) => { if (placeholders(t).every(k => params[k] != null)) ok.push({ t, i, set }); });
  if (!ok.length) return null;
  const pick = ok[hash(seed + '|' + names[0]) % ok.length];
  return { text: fill(pick.t, params), tpl: pick.t, i: pick.i, set: pick.set };
}
export const stat = (key, params = {}) => fill(STATIC[key], params);

// Every sentence of the roast, filled with the sample facts (for the Hebrew test and the toxicity test): [{ set, tpl, text }]
export function allSamples() {
  const out = [];
  for (const [set, list] of Object.entries(SETS)) list.forEach((tpl, i) => out.push({ set, i, tpl, text: fill(tpl, SAMPLE) }));
  for (const [k, tpl] of Object.entries(STATIC)) out.push({ set: 'static', i: k, tpl, text: fill(tpl, SAMPLE) });
  return out;
}
export const placeholdersOf = placeholders;
