// Every sentence of the calculation module (docs/specs/2026-12-16-calculation.md), one finite sentence each: the Hebrew is in js/i18n-he-calc.js.
// Labels are whole sentences (one per kind), never fragments glued into a sentence. tests/calc-he.test.mjs checks that each one has Hebrew.
const LABEL = ['check', 'capture', 'quiet'];
const pick = (label, o) => o[label] || o.quiet;
export const T = {
  // drill A
  drillA: 'Is it safe?', drillAsub: 'His checks and captures, before you move', drillRating: r => `Drill rating ${r}`,
  want: san => `You are thinking about ${san}.`,
  askFirst: 'Find his best answer, or tap It is safe.',
  safeBtn: 'It is safe',
  rightBlunder: san => `His best reply is ${san}.`,
  wrongTap: san => `Not his best reply. His best reply is ${san}.`,
  wrongSafe: san => `It was not safe. His best reply is ${san}.`,
  safeRight: 'It is safe.', safeWrong: 'It was safe: your move did not make your position worse.',
  safeWorse: 'It was safe: you were already worse, and your move did not change that.',
  replyIs: (san, label) => pick(label, { check: `His reply ${san} is a check.`, capture: `His reply ${san} is a capture.`, quiet: `His reply ${san} is not a check or a capture.` }),
  itIs: label => pick(label, { check: 'It is a check.', capture: 'It is a capture.', quiet: 'It is not a check or a capture.' }), // under a sentence that names the move
  finds: (san, label) => pick(label, { check: `Checking his replies would catch this: ${san} is a check.`, capture: `Checking his replies would catch this: ${san} is a capture.`, quiet: `Checking his replies would catch this. ${san} is not a check or a capture, so look at quiet moves too.` }),
  temptStory: (t, label, y, w) => pick(label, { check: `He can try ${t}. It is a check. If he does, you answer ${y}, and your winning chances rise to ${w}%.`, capture: `He can try ${t}. It is a capture. If he does, you answer ${y}, and your winning chances rise to ${w}%.`, quiet: `He can try ${t}. If he does, you answer ${y}, and your winning chances rise to ${w}%.` }),
  verdict: (b, a) => `Your move is safe. Your winning chances stay about the same: ${b}% before, ${a}% after.`,
  bestOnly: san => `His best reply is ${san}, and your winning chances stay about the same.`,
  leadsMate: 'It leads to mate.', wins: a => `In the end he wins ${a}.`, checking: 'Checking…',
  hisLine: 'This is the engine\'s best line for him. Step through it with the arrows.',
  lineIs: moves => `His line: ${moves}.`, // the refutation as moves, after its story (drill A and the lesson)
  after: moves => `After ${moves}:`, // before a step of that story said alone (bcLead)
  comesBack: 'This one comes back at the end of the session.',
  nothingYet: 'Nothing to practise yet', needGames: 'Import your games first: this drill uses positions from your own games.',
  noneLeft: 'Nothing is due right now. New positions come back on their own schedule.',
  rightOf: (r, n) => `${r} of ${n} right`,
  ratingMove: (r, d) => `Drill rating ${r} (${d >= 0 ? '+' : '-'}${Math.abs(d)}).`,
  askEvery: 'Before every move, ask: what are his checks and captures after my move?',
  // drill A items from Lichess puzzles, and the line on its end screen (learning review 2026-12-17)
  askPz: san => `Is it safe to play ${san}?`, pzSrc: 'A position from another player\'s game.',
  replyRate: (a, n) => `In your last ${n} games, your move let him win material or mate ${a} times a game.`,
  fzWait: 'The rest come back on another day: a position counts as fixed after right answers on two different days.',
  replyRate2: (a, n, b, m) => `In your last ${n} games, your move let him win material or mate ${a} times a game. In the ${m} before: ${b}.`,
  done: 'Done', another: n => `Another ${n}`, next: 'Next',
  // drill B
  drillB: 'Forcing moves first', drillBsub: 'Find every check and capture',
  bPrompt: color => `${color === 'w' ? 'White' : 'Black'} to move. Find every check and capture you have.`,
  bMsg: 'Move each check and capture on the board. Tap Done when you have them all.',
  bFound: n => `Found ${n} so far.`, bNot: san => `${san} is not a check or a capture.`, bAlready: san => `You already found ${san}.`,
  bResult: (a, b) => `You found ${a} of ${b}.`,
  bMissed: (san, check, capture) => check && capture ? `You missed ${san}. It is a capture with check.` : check ? `You missed ${san}. It is a check.` : `You missed ${san}. It is a capture.`,
  bColors: 'Green arrows are the ones you found. Orange arrows are the ones you missed.',
  bAll: 'You found them all.', bThreat: 'Threats are not counted here, but look for them too: a quiet move can threaten something.',
  bSolve: 'Solve it', bDone: 'Done', bPuzzleOk: 'Puzzle solved.', bPuzzleNo: 'Puzzle missed.', bNoPuzzle: 'No puzzle is ready. Try again in a moment.',
  bSummary: (a, b) => `Forcing moves: ${a} of ${b} found.`, bRow: n => `Forcing moves first: ${n}`, bPuzzles: (k, n) => `${k} of ${n} puzzles solved.`,
  // calculation puzzles
  before: 'Before you move', c1: 'List your checks and captures first.', c2: 'For each move you like, look at his checks and captures.', c3: 'At the end of your line, look again.',
  how: 'How to calculate',
  // the line in the head: the board stays still while he enters the line (learning review 2026-12-17)
  frozen: 'The pieces stay still: picture your line. Tap a piece where it stands in your line, then its new square: your move, his reply, your next move. Nothing is checked until you tap Check.',
  peekHelp: 'Peek shows the position after your line for 3 seconds, for half credit.',
  enterFirst: 'Enter your line first: your move, his reply, your next move.',
  noPiece: 'In your line, no piece of the side to move stands there.', notLegal: 'That move is not legal in your line.',
  peek: 'Peek', peekMsg: 'Your line on the board for 3 seconds. A peek gives half credit.',
  peekRight: d => `You saw the whole line, with a peek: half credit. Rating +${d}.`,
  // the lesson
  lesson: 'The blunder check', lessonIdea: 'Before you move, look at his checks and captures after your move.', lessonTrack: 'Calculation',
  ideaTitle: 'Look at his replies',
  idea1: 'Before you move, look at his checks and captures after your move.',
  idea2: 'Forcing moves first: list your checks and captures before you choose a move.',
  idea3: 'At the end of a line you calculated, look again at his checks and captures.',
  idea4: 'The next positions are from your own games. In each one you made a move, and he had a strong reply.',
  exTitle: (i, n) => `Example ${i} of ${n}: from your games`,
  exText: (no, san) => `On move ${no} you played ${san}. Now you are him. Find his best reply.`,
  exAsk: 'Look at his checks and captures first. Find his best reply.',
  exHint: 'Look at his checks and captures. One of them hurts.',
  exAfter: 'His best line', // the engine's line: never titled as what happened
  gameReply: san => `In the game he answered ${san}.`,
  q1: 'You found a strong move in a long line. What now?', q1a: 'Check his replies to it', q1b: 'Play it before I start to doubt', q1c: 'Look deeper into my own line',
  q1a_why: 'Yes. Your line can be right and still lose to one reply you did not look at.', q1b_why: 'A strong move still needs a look at his replies. That takes a few seconds.', q1c_why: 'More of your own moves do not help if you skip his reply at the end.',
  q2: 'Which moves do you list first?', q2a: 'My checks and captures', q2b: 'Only the quiet moves', q2c: 'The ones that look natural',
  q2a_why: 'Yes. Checks and captures are the most forcing moves, so they are the easiest to calculate.', q2b_why: 'Quiet moves come later. Start with the moves that force his answer.', q2c_why: 'Natural moves are easy to see, but the forcing ones can be better.',
  sum1: 'Before you move, look at his checks and captures after your move.', sum2: 'Forcing moves first: list your checks and captures.', sum3: 'At the end of your line, look again at his checks and captures.',
  sum4: 'Practise it in "Is it safe?" in Calculation.',
  practice: 'Practise: Is it safe?', lessonRow: 'Lesson: The blunder check', newRow: n => `Is it safe?: ${n} new`, lessonSub: 'A short lesson from your own games',
};
export const LABELS = LABEL;
// one sample of every sentence, for the Hebrew coverage test
export function allSamples() {
  const out = [];
  for (const [k, v] of Object.entries(T)) {
    if (typeof v === 'string') { out.push(v); continue; }
    const args = { rightBlunder: ['Qxd5'], newRow: [10], bestOnly: ['Qxd5'], wins: ['a pawn'], want: ['Qxd5'], wrongTap: ['Qxd5'], wrongSafe: ['Qxd5'], gameReply: ['Qxd5'], drillRating: [1400], verdict: [60, 58], rightOf: [3, 10], another: [10], bFound: [2], bNot: ['Qxd5'], bAlready: ['Qxd5'], bResult: [2, 3], bSummary: [2, 3], exTitle: [1, 3], exText: [14, 'Nxg5'], askPz: ['Qxd5'], lineIs: ['Qxc5 Bxc5 Rxe4 f3 Re2 Bf8'], after: ['c3 Kd4 c2'], replyRate: ['0.55', 20], replyRate2: ['0.55', 20, '0.90', 20], bRow: [5], bPuzzles: [3, 5], peekRight: [6] }[k];
    if (k === 'ratingMove') { out.push(v(1412, 12), v(1388, -12)); continue; }
    if (k === 'bPrompt') { out.push(v('w'), v('b')); continue; }
    if (k === 'bMissed') { out.push(v('Qxd5', true, false), v('Qxd5', false, true), v('Qxd5', true, true)); continue; }
    if (k === 'temptStory') { for (const l of LABEL) out.push(v('Bh7+', l, 'Nxh7', 92)); continue; }
    if (k === 'wins') { for (const a of ['a pawn', 'two pawns', 'a piece', 'a rook', 'a queen', 'a rook and a pawn', 'a bishop for a pawn', 'a rook\'s worth of material', 'a queen\'s worth of material']) out.push(v(a)); continue; }
    if (k === 'itIs') { for (const l of LABEL) out.push(v(l)); continue; }
    if (['replyIs', 'finds'].includes(k)) { for (const l of LABEL) out.push(v('Qxd5', l)); continue; }
    out.push(v(...args));
  }
  return out;
}
