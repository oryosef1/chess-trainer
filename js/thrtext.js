// Every sentence of His threats (docs/specs/2026-12-18-his-threats.md), one finite sentence each: the Hebrew is in js/i18n-he-thr.js.
// A sentence with an amount takes what the threat wins named by its pieces (js/trade.js wonWords: "a rook", "a knight for a pawn"), or the value
// words after a promotion; AMOUNTS are samples of both. Hebrew: js/i18n-he-thr.js, and the trades in js/i18n-he-facts.js. tests/thr-he.test.mjs.
export const AMOUNTS = ['a pawn', 'two pawns', 'a piece', 'a rook\'s worth of material', 'a queen\'s worth of material', 'a rook', 'a queen', 'a rook and a pawn', 'a knight for a pawn', 'the exchange (a rook for a bishop)'];
const PIECES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
export const T = {
  // the drill
  drill: 'His threats', sub: 'What does his last move want?', drillRating: r => `Drill rating ${r}`,
  step1: san => `His last move: ${san}. If he could move again, what would he play? Play it for him, or tap No threat.`,
  youMove: 'You move his pieces here.',
  noThreat: 'No threat',
  right: san => `He threatens ${san}.`,
  rightAlt: san => `Yes, that works too. His strongest threat is ${san}.`,
  half: san => `That is a threat too, but a smaller one. His strongest is ${san}.`,
  wrong: san => `He threatens ${san}.`,
  noneOnThreat: san => `There was a threat: ${san}.`,
  noneRight: 'Right: no real threat.',
  noneWrong: 'There was no real threat.',
  temptLoses: t => `${t} looks like a threat, but the swap loses for him.`,
  temptEven: t => `${t} is only an even trade: he gets back what he gives.`,
  typeCapture: (san, piece, sq) => `${san} takes your ${piece} on ${sq}.`,
  typeFork: (san, p1, s1, p2, s2) => `${san} hits two pieces: your ${p1} on ${s1} and your ${p2} on ${s2}.`,
  typeForkAlso: (p1, s1, p2, s2) => `It also hits two pieces: your ${p1} on ${s1} and your ${p2} on ${s2}.`,
  typeCheck: (san, amount) => `${san} gives check, and then he wins ${amount}.`,
  // (the line shown is cut after a few moves: when it does not end in mate, only the first move is named)
  typeMate: line => (line.endsWith('#') ? `He threatens mate: ${line}.` : `He threatens mate, starting with ${line.split(' ')[0]}.`),
  typeQuiet: (san, amount) => `${san} is not a capture or a check, but after it he wins ${amount}.`,
  roleMoved: (piece, sq, target, tsq) => `His last move brought his ${piece} to ${sq}. From there it hits your ${target} on ${tsq}.`,
  roleLine: (piece, sq) => `His last move opened a line for his ${piece} on ${sq}.`,
  roleGuard: (piece, sq) => `His last move took a piece that guarded your ${piece} on ${sq}.`,
  roleOld: 'The threat was there before his last move too.',
  toStep2: 'Now deal with it',
  step2: 'Your move: deal with the threat.',
  arrowIs: 'The red arrow is his threat.',
  rightStop: san => `${san} stops it.`,
  rightHit: san => `${san} hits back harder: he must answer it first.`,
  rightOk: san => `${san} is a good answer.`,
  wayMove: (san, piece) => `${san} moves your ${piece} out of the attack.`,
  wayGuard: (san, piece, sq) => `${san} guards your ${piece} on ${sq}.`,
  wayBlock: san => `${san} blocks the line.`,
  wayTake: san => `${san} takes the piece that attacks.`,
  notDealt: (san, t) => `${san} does not deal with it: he plays ${t}.`,
  half2: (san, best) => `${san} deals with it, but ${best} is better.`,
  drops: (san, best) => `${san} loses material: ${best} is better.`,
  mated: (san, best) => `${san} allows mate: ${best} is better.`,
  worse: (san, best) => `${san} is a big mistake: ${best} is better.`,
  odds: (best, a, b) => `With ${best} your winning chances are ${a}%, with your move ${b}%.`,
  gameMissed: (san, t) => `In the game you played ${san}, and he answered ${t}.`,
  gameSeen: san => `In the game you dealt with it: ${san}.`,
  gamePlayed: san => `In the game you played ${san}.`,
  endLine: 'Before every move: what does his last move want?',
  checking: 'Checking…', comesBack: 'This one comes back at the end of the session.', next: 'Next', done: 'Done', another: n => `Another ${n}`,
  rightOf: (r, n) => `${r} of ${n} right`, ratingMove: (r, d) => `Drill rating ${r} (${d >= 0 ? '+' : '-'}${Math.abs(d)}).`,
  nothingYet: 'Nothing to practise yet', needGames: 'Import your games first: this drill uses positions from your own games.',
  noneLeft: 'Nothing is due right now. New positions come back on their own schedule.',
  stillChecking: 'Your games are still being checked for threats. The newest games are checked first.',
  xp: 'his threat',
  // the day and the Train hub
  lessonRow: 'Lesson: His threats', dueRow: n => `His threats: ${n} due`, newRow: n => `His threats: ${n} new`,
  // the weak spot
  weakTitle: 'You miss his threats',
  weakWhy: (n, N) => `${n} times in your last ${N} games a threat was on the board and your move did not stop it.`,
  weakLabel: 'His threats: the ones you missed', weakUnit: 'positions from your games',
  villain: "doesn't see the threat on the board", villainYou: "You don't see the threat on the board",
  // the game review (explain)
  revMissed: t => `A threat was on the board: ${t}. Your move did not stop it.`,
  revFinds: 'The "His threats" drill trains this: ask what his last move wants.',
  revPrep: (last, reply) => `His last move, ${last}, set this up: before it, ${reply} did not work.`,
  practise: 'Practise: His threats',
  // the lesson
  lesson: 'His threats', lessonTrack: 'Calculation', lessonIdea: 'Before every move, ask what his last move wants.',
  ideaTitle: 'What does his last move want?',
  idea1: 'Before every move, ask what his last move wants. Put it as a move: if he could move again, what would he play?',
  idea2: 'Not every move threatens. Many captures he could make lose for him or are only an even trade: then play your own move.',
  idea3: 'Deal with it the best way, not any way: move the piece, guard it, block the line, take the attacker, or hit back harder. Before you defend, check whether his last move was also a mistake.',
  idea4: 'Quiet moves threaten too. Many threats come with a move that captures nothing and gives no check.',
  idea5: 'The next positions are from your own games. In each one he had a threat, and you lost to it.',
  exTitle: (i, n) => `Example ${i} of ${n}: from your games`,
  exText: (no, san) => `On move ${no} he played ${san}. Now you are him, and he may move again.`,
  exAsk: 'If he could move again, what would he play?',
  exHint: 'Look at what his last move attacks.',
  exAfter: 'What his threat does', // the line on the board is the threat played out; the game's own answer is said after it
  q1: 'He attacks your knight. Which answer deals with it?',
  q1a: 'Move it, guard it, block the line or take the attacker', q1b: 'Make my own plan and ignore it', q1c: 'Always move the knight away',
  q1a_why: 'Yes. Any of these can be best: pick the one that leaves you best placed.',
  q1b_why: 'Ignoring it can lose the knight: count the capture first.',
  q1c_why: 'Moving it is one way. Guarding it, blocking or taking the attacker can be better.',
  q2: 'He just played a quiet move. What do you ask?',
  q2a: 'If he could move again, what would he play?', q2b: 'Nothing: a quiet move threatens nothing', q2c: 'Which of his pieces can I take?',
  q2a_why: 'Yes. Many threats come with a quiet move.',
  q2b_why: 'Quiet moves threaten too: many threats come with a move that captures nothing and gives no check.',
  q2c_why: 'First see what he wants. Then look at your own captures.',
  sum1: 'Before every move: what does his last move want?',
  sum2: 'Put it as a move: if he could move again, what would he play?',
  sum3: 'Not every capture he has is a threat: a swap that loses for him is not one.',
  sum4: 'Deal with it the best way: move, guard, block, take the attacker, or hit back harder.',
  sum5: 'Practise it in "His threats" in Calculation.',
};
// what kind of threat it is, in the coach's words (F: js/threat.js thrFacts). A piece taken is named before anything else the move does.
export function typeSays(F) {
  if (F.type === 'capture') return [T.typeCapture(F.threatSan, F.piece, F.sq)];
  if (F.takes) return [T.typeCapture(F.threatSan, F.takes, F.sq), ...(F.type === 'fork' ? [T.typeForkAlso(F.p1, F.s1, F.p2, F.s2)] : [])];
  if (F.type === 'fork') return [T.typeFork(F.threatSan, F.p1, F.s1, F.p2, F.s2)];
  if (F.type === 'check') return [T.typeCheck(F.threatSan, F.amount)];
  if (F.type === 'mate') return [T.typeMate(F.line.join(' '))];
  return F.type === 'quiet' ? [T.typeQuiet(F.threatSan, F.amount)] : [];
}
// one sample of every sentence (every amount and every piece), for the Hebrew coverage test
export function allSamples() {
  const out = [];
  const one = { drillRating: [1450], step1: ['Rhc8'], right: ['Rxc1#'], rightAlt: ['Rxc1#'], half: ['Qxd5'], wrong: ['Bxf7+'], noneOnThreat: ['Bxf7+'], temptLoses: ['Qxd4'], temptEven: ['Nxd2'],
    typeMate: ['Rxc1#'], wayBlock: ['Rc2'], wayTake: ['Nxe5'], rightStop: ['Rc2'], rightHit: ['Qd8+'], rightOk: ['Rc2'], notDealt: ['Rxb7', 'Rxc1#'], half2: ['Kd8', 'Rc2'], drops: ['Qh3', 'c6'], mated: ['Qh3', 'c6'], worse: ['Qh3', 'c6'], odds: ['Rc2', 62, 55],
    gameMissed: ['Rxb7', 'Rxc1#'], gameSeen: ['Rc2'], gamePlayed: ['Rc2'], another: [10], rightOf: [7, 10], dueRow: [4], newRow: [3], weakWhy: [6, 40], revMissed: ['Rxc1#'], revPrep: ['Nd5', 'Nxe7'],
    exTitle: [1, 3], exText: [27, 'Rhc8'] };
  for (const [k, v] of Object.entries(T)) {
    if (typeof v === 'string') { out.push(v); continue; }
    if (k === 'ratingMove') { out.push(v(1462, 12), v(1438, -12)); continue; }
    if (k === 'typeCheck' || k === 'typeQuiet') { for (const a of AMOUNTS) out.push(v('Bxf7+', a)); continue; }
    if (k === 'typeCapture') { for (const p of PIECES) out.push(v('Bxc3', p, 'c3')); continue; }
    if (k === 'typeFork') { out.push(v('Nc5', 'queen', 'd7', 'rook', 'e6')); continue; }
    if (k === 'typeForkAlso') { out.push(v('queen', 'd7', 'rook', 'e6')); continue; }
    if (k === 'roleMoved') { out.push(v('rook', 'c8', 'rook', 'c1')); continue; }
    if (k === 'roleLine' || k === 'roleGuard') { for (const p of PIECES) out.push(v(p, 'c8')); continue; }
    if (k === 'wayMove') { for (const p of PIECES) out.push(v('Nd2', p)); continue; }
    if (k === 'wayGuard') { for (const p of PIECES) out.push(v('Nd2', p, 'e4')); continue; }
    out.push(v(...(one[k] || [])));
  }
  return out;
}
