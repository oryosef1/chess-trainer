// Lessons: the idea in a few sentences, one example stepped through, then puzzles on that
// pattern from easy to hard. Tactics and mating patterns use the puzzle collection's themes.
export const LESSONS = [
  // Fundamentals: the basics that decide most games at your level
  { id: 'principles', track: 'Fundamentals', source: 'games', concept: 'develop', name: 'Opening principles', idea: [
    'In the opening, every move should do one of three jobs: take the centre, bring out a piece, or get your king safe.',
    'Knights and bishops first, before the queen and rooks. Don\'t move the same piece twice without a reason, and castle early.',
    'If a move does none of the three jobs, ask yourself what it is for. Usually the answer is "nothing".'] },
  { id: 'threats', track: 'Fundamentals', kind: 'threat', name: 'What does he want?', idea: [
    'Before every move, ask: if it were his move now, what would he play? That is his threat.',
    'Look at his checks, captures and attacks on your loose pieces and your king.',
    'Then deal with it: move the piece, defend it, block, or play something even stronger. Most games at your level are lost by not asking this question.'] },
  // Tactics
  { id: 'fork', track: 'Tactics', theme: 'fork', name: 'Forks', idea: [
    'One piece attacks two things at once, and he can only save one.',
    'Knights fork best, because nothing can block them. Pawns and queens fork too.',
    'Look for two loose pieces, or his king and a piece, that one of your pieces could hit together.'] },
  { id: 'pin', track: 'Tactics', theme: 'pin', name: 'Pins', idea: [
    'A piece can\'t move, or shouldn\'t, because a more valuable piece stands behind it on the same line.',
    'Once a piece is pinned, pile up on it: attack it again, ideally with a pawn, because it can\'t run.'] },
  { id: 'skewer', track: 'Tactics', theme: 'skewer', name: 'Skewers', idea: [
    'The reverse of a pin: you attack a valuable piece, it moves away, and you take what stood behind it.',
    'The classic is a check along a line: the king steps aside and the queen or rook behind it falls.'] },
  { id: 'discovered', track: 'Tactics', theme: 'discoveredAttack', name: 'Discovered attacks', idea: [
    'Move one piece out of the way and the piece behind it attacks.',
    'The piece that moves can make its own threat at the same time, so he faces two threats at once.'] },
  { id: 'doublecheck', track: 'Tactics', theme: 'doubleCheck', name: 'Double checks', idea: [
    'A discovered check where the moving piece also gives check.',
    'Two checks at once can\'t both be blocked or captured: the king must move. It often ends in mate.'] },
  { id: 'loose', track: 'Tactics', theme: 'hangingPiece', name: 'Loose pieces', idea: [
    'Loose pieces drop off. A piece with no defender can be taken, or hit by a fork.',
    'Before every move, ask: which of his pieces are undefended? And which of mine?'] },
  { id: 'defender', track: 'Tactics', theme: 'capturingDefender', name: 'Removing the defender', idea: [
    'Find the piece that guards something, and take it.',
    'Now the thing it guarded is loose, or the mate it stopped goes through.'] },
  { id: 'deflection', track: 'Tactics', theme: 'deflection', name: 'Deflection', idea: [
    'Pull a defender away from its job: attack it, or offer it something to take.',
    'When it leaves, the square or piece it was guarding falls.'] },
  { id: 'decoy', track: 'Tactics', theme: 'attraction', name: 'Decoys', idea: [
    'Lure a piece, often the king, onto a bad square, usually with a sacrifice.',
    'Then hit it there with a fork, a skewer or a mate.'] },
  { id: 'inbetween', track: 'Tactics', theme: 'intermezzo', name: 'In-between moves', idea: [
    'Before making the recapture everyone expects, play a stronger move first, usually a check or a bigger threat.',
    'The recapture is still there afterwards, but now on better terms.'] },
  { id: 'trapped', track: 'Tactics', theme: 'trappedPiece', name: 'Trapped pieces', idea: [
    'A piece with no safe squares can be attacked and won.',
    'Bishops and knights on the edge, and queens that grab pawns, get trapped most.'] },
  { id: 'xray', track: 'Tactics', theme: 'xRayAttack', name: 'X-ray attacks', idea: [
    'A rook, bishop or queen works through another piece on the same line.',
    'When the piece in between is exchanged or moves, the one behind takes over its attack or defence.'] },
  { id: 'clearance', track: 'Tactics', theme: 'clearance', name: 'Clearance', idea: [
    'Move a piece out of the way, ideally with a threat, so another piece can use that square or line.'] },
  { id: 'interference', track: 'Tactics', theme: 'interference', name: 'Interference', idea: [
    'Put a piece on the line between two of his pieces, cutting the connection between them.',
    'Now one of them is no longer defended, or can no longer guard a key square.'] },
  { id: 'quiet', track: 'Tactics', theme: 'quietMove', name: 'Quiet moves', idea: [
    'Not every winning move is a check or a capture.',
    'A calm move can set up a threat he can\'t meet. When the forcing moves don\'t work, look for one.'] },
  { id: 'defend', track: 'Tactics', theme: 'defensiveMove', name: 'Defending', idea: [
    'Sometimes the only good move is a defence.',
    'Before you attack, ask what he threatens. Then find the move that stops it, ideally with a threat of your own.'] },
  // Mating patterns
  { id: 'backrank', track: 'Mating patterns', theme: 'backRankMate', name: 'Back-rank mate', idea: [
    'A king behind its own unmoved pawns has no squares: a rook or queen on the back rank mates.',
    'Look for it in his position, and make an escape square for your own king when it matters (for White, a pawn move like h3 or g3).'] },
  { id: 'smothered', track: 'Mating patterns', theme: 'smotheredMate', name: 'Smothered mate', idea: [
    'A king boxed in by its own pieces is mated by a single knight check.',
    'The classic finish: a queen sacrifice on g8 forces the rook to block the king in, then the knight mates on f7.'] },
  { id: 'anastasia', track: 'Mating patterns', theme: 'anastasiaMate', name: 'Anastasia\'s mate', idea: [
    'A knight on e7 (or e2) takes the king\'s escape squares on the edge.',
    'A rook or queen then mates along the h-file.'] },
  { id: 'arabian', track: 'Mating patterns', theme: 'arabianMate', name: 'Arabian mate', idea: [
    'Rook and knight against a king in the corner.',
    'The knight covers the escape square and protects the rook, which mates right next to the king.'] },
  { id: 'hook', track: 'Mating patterns', theme: 'hookMate', name: 'Hook mate', idea: [
    'Rook, knight and pawn together.',
    'The rook mates next to the king, the knight protects the rook, and a pawn protects the knight.'] },
  { id: 'boden', track: 'Mating patterns', theme: 'bodenMate', name: 'Boden\'s mate', idea: [
    'Two bishops on crossing diagonals mate a king that castled queenside.',
    'It usually starts with a sacrifice that opens the king\'s diagonals.'] },
  { id: 'twobishops', track: 'Mating patterns', theme: 'doubleBishopMate', name: 'Two-bishop mate', idea: [
    'Two bishops on neighbouring diagonals sweep a king on the edge: one gives check, the other takes the escape squares.'] },
  { id: 'dovetail', track: 'Mating patterns', theme: 'dovetailMate', name: 'Dovetail mate', idea: [
    'The queen mates from a square diagonally next to the king, protected by another piece.',
    'The king\'s two escape squares behind it are blocked by its own pieces.'] },
  { id: 'kingattack', track: 'Attack', theme: 'kingsideAttack', name: 'Attacking the castled king', idea: [
    'Attack where his king is. Count attackers against defenders near his king: you need more.',
    'Typical tricks: a sacrifice on h7 or g7, a rook lift to the h-file, a queen and knight together.',
    'Open lines towards his king with pawn pushes or sacrifices before you start.'] },
  { id: 'exposed', track: 'Attack', theme: 'exposedKing', name: 'Hunting an exposed king', idea: [
    'A king without its pawn cover is a target. Keep checking with tempo and bring more pieces in.',
    'Checks force his answer, so you can calculate them. Look at every check first.'] },
  { id: 'openingtraps', track: 'Attack', theme: 'opening', name: 'Tricks in the opening', idea: [
    'In the opening, kings are still in the centre and pieces are loose. Many games end here.',
    'Look for loose pieces, an undefended f7 (or f2) and pins against the king or queen.'] },
  { id: 'zugzwang', track: 'Attack', theme: 'zugzwang', name: 'Zugzwang', idea: [
    'Zugzwang: he has to move, and every move makes his position worse.',
    'It happens most in endgames. Sometimes the strongest move is a quiet one that just takes his good moves away.'] },
  { id: 'pillsbury', track: 'Mating patterns', theme: 'pillsburysMate', name: 'Pillsbury\'s mate', idea: [
    'A rook mates on the g-file or h-file while a bishop on the long diagonal covers the escape square.',
    'Often a rook sacrifice on g7 opens the line first.'] },
  { id: 'opera', track: 'Mating patterns', theme: 'operaMate', name: 'Opera mate', idea: [
    'A rook mates on the back rank, protected by a bishop from far away, while his own pieces block his king.',
    'Named after Morphy\'s famous game at the Paris opera in 1858.'] },
  // Positional play and pawn structure: exercises from your own games (source: 'games'),
  // where the engine's clearly best move is a positional idea the code can check.
  { id: 'openfiles', track: 'Positional play', source: 'games', concept: 'openfile', name: 'Open files', idea: [
    'Rooks belong on open files (no pawns on them) or half-open files (none of your pawns, one of his).',
    'From there a rook can get into his position, often to the 7th rank, or press on the pawn at the end of the file.',
    'Put the rook there before he does: whoever controls the open file usually controls the game.'] },
  { id: 'breaks', track: 'Positional play', source: 'games', concept: 'break', name: 'Pawn breaks', idea: [
    'A pawn break is a pawn move that attacks one of his pawns, to open lines for your pieces.',
    'Pick the break on the side where your pieces are ready, and play it when the files it opens help you, not him.',
    'In the Caro-Kann the classic break is ...c5, hitting d4.'] },
  { id: 'outposts', track: 'Positional play', source: 'games', concept: 'outpost', name: 'Outposts', idea: [
    'An outpost is a square in his half that none of his pawns can ever attack, ideally protected by one of your pawns.',
    'A knight on an outpost is often as strong as a rook: it can\'t be chased away.',
    'Look for holes in his pawns (squares his pawns have passed), then bring a knight there, even if it takes three moves.'] },
  { id: 'seventh', track: 'Positional play', source: 'games', concept: 'rook7', name: 'Rooks on the 7th rank', idea: [
    'A rook on your 7th rank (his 2nd) attacks his pawns from the side, where they can\'t defend each other, and traps his king on the back rank.',
    'Two rooks on the 7th are often enough to win, or to force a draw by perpetual check.',
    'Get there through an open file: first the file, then the 7th.'] },
  { id: 'isolated', track: 'Pawn structure', source: 'games', concept: 'isolated', name: 'Isolated pawns', idea: [
    'A pawn with no pawns of its own colour on the files next to it is isolated: no pawn can ever defend it.',
    'Attack it with pieces, and blockade the square in front of it, ideally with a knight.',
    'With your own isolated pawn, it\'s the reverse: keep pieces active and look for its advance.'] },
  { id: 'chains', track: 'Pawn structure', source: 'games', concept: 'chain', name: 'Pawn chains', idea: [
    'A pawn chain is a diagonal line of pawns, each one protecting the next, like White\'s d4 and e5 in the French or Caro-Kann Advance.',
    'Attack the chain at its base: the last pawn, the one no other pawn protects. Against d4-e5 that means ...c5 and pieces aimed at d4 (...Nc6, ...Qb6).',
    'Attacking the head of the chain (e5) is harder, because the base defends it.'] },
  { id: 'storms', track: 'Pawn structure', source: 'games', concept: 'storm', name: 'Opposite-side castling', idea: [
    'When the kings castle on opposite sides, it is a race: each side attacks the other king.',
    'Push your pawns on the side where his king is. They open files for your rooks and queen, and moving them does not weaken your own king.',
    'Speed beats material here: a pawn sacrificed to open a file is often worth it. Check each move: is his attack faster than yours?'] },
  { id: 'passed', track: 'Pawn structure', theme: 'advancedPawn', name: 'Passed pawns', idea: [
    'A passed pawn has no enemy pawn in front of it, on its own file or on the files next to it.',
    'Push it when you can: every step forward forces his pieces into passive guarding.',
    'Against his passed pawn, blockade it: put a piece, ideally a knight, on the square right in front of it.',
    'The puzzles here are about pushing: your passed pawn goes on, and it queens or costs him a piece.'] },
];

// Which positions a lesson from games shows (data/positional.json, `level` 1 easy to 3 hard): up to 9 of them, his own misses among them
// (up to 3, the costliest first), the rest at random. The easiest is the example; the others are asked from easy to hard, a miss first
// within its level. own(x): is it a position from his own game. rnd(list): a shuffled copy.
export function gamePick(all, { own = () => false, rnd = a => a, n = 9 } = {}) {
  const lost = x => (own(x) && x.game && x.game.lost >= 40 ? x.game.lost : 0), level = x => x.level || 2;
  const missed = all.filter(lost).sort((a, b) => lost(b) - lost(a)).slice(0, 3);
  const picked = [...missed, ...rnd(all.filter(x => !missed.includes(x)))].slice(0, n)
    .sort((a, b) => level(a) - level(b) || lost(b) - lost(a));
  const example = picked.find(x => !lost(x)) || picked[0];
  return { example, list: picked.length > 1 ? picked.filter(x => x !== example) : picked };
}

// The question of a position from games, by concept: it names the lesson's idea, never "the best move" (docs/specs/2026-12-31-lesson-check.md).
export const CONCEPT_ASK = { openfile: 'Put a rook on the file that matters.', break: 'Which pawn break opens the game for you?', isolated: 'Attack or block his isolated pawn.', chain: 'Hit the base of his pawn chain.', storm: 'Push a pawn at his king.', develop: 'Get a piece out, or castle.', outpost: 'Which knight has an outpost, and where? Play it.', rook7: 'Bring a rook to his second rank.' };
