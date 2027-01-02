// Every sentence of the skill card and its details (docs/specs/2026-12-18-skills.md). Pure: no DOM, no store. The skill names and the window
// are js/stats.js's (SKILL_NAMES, SKILL_TITLE, SKILL_WINDOW). The Hebrew is in js/i18n-he-skills.js; tests/skills-he.test.mjs checks every
// sentence through mask(). A placeholder holds only a number (js/i18n.js masks numbers); a skill name inside a sentence is part of its key.
import { SKILL_NAMES, SKILL_TITLE, SKILL_WINDOW } from './stats.js';

const P = (n, one, many) => (n === 1 ? one : many);
export const WORD = { below: 'Below your level', level: 'Your level', above: 'Above your level', few: 'Not enough games yet' };
// a gap as words: "74 below your level", "40 above your level", "At your level"
export const gapWords = D => { const d = Math.round(D); return d < 0 ? `${-d} below your level` : d > 0 ? `${d} above your level` : 'At your level'; };
export const K = {
  title: SKILL_TITLE, window: SKILL_WINDOW,
  legend: ['below', 'your level', 'above'],
  // the one sentence on how skills and the weekly weak spots relate (the single source of it)
  relate: "Weak spots are the mistakes you make most often; skills compare each part of your game with your opponents' in the same games, so a frequent mistake can still be at your level.",
  convRow: (w, n) => `won ${w} of ${n}`,
  convNone: 'No winning games yet',
  allIns: 'All insights', newTag: 'New',
  recheck: n => `Re-checking ${n} ${P(n, 'game', 'games')}`,
  reading: (k, n) => `Reading your games: ${k} of ${n}`,
  // Me's compact card
  sumLevel: 'Every skill at your level', sumBelow: 'Below your level:', sumAbove: 'Above your level:', sumFew: 'Not enough games yet',
  sumConv: (w, n) => (n === 1 ? (w ? 'Converting: you won your one winning game' : 'Converting: you did not win your one winning game') : `Converting: won ${w} of ${n} winning games`),
  meOpen: 'Every skill, its trend and the games behind it',
  // the day plan
  weekChip: 'Skill of the week:', weekWhy: 'Your skill of the week comes first.', weekTag: 'Skill of the week',
  // the detail
  gap: (D, se) => `${gapWords(D)}, ±${Math.round(se)}`,
  playsLike: r => `plays like ${r}`,
  winConv: (w, n, d) => (n === 1 ? (w ? 'You won your one winning game' : d ? 'You drew your one winning game' : 'You did not win your one winning game')
    : `Won ${w} of ${n} winning games (drew ${d})`),
  thrownN: (n, l, d) => `${n} thrown ${P(n, 'win', 'wins')}: ${l} lost, ${d} drawn`,
  chartT: 'The gap at each week end', chartConv: 'Won at each week end', chartLevel: 'your level', chartNone: 'The trend starts once a week end has 15 games of this skill.',
  howT: 'How it is measured',
  record: (a, b, e) => `Your loss was bigger in ${a} ${P(a, 'game', 'games')}, his in ${b}; ${e} even.`,
  gamesT: 'The games', gamesSub: 'The games of the last 4 weeks where your loss was bigger, worst first', thrownSub: 'Your thrown wins of the last 4 weeks, newest first', noGames: 'None in the last 4 weeks.',
  lossVs: (a, b) => `your loss ${a} · his ${b}`,
  res: { 1: 'Won', 0.5: 'Drew', 0: 'Lost' },
  movesT: 'What moves it', movesGames: 'Only your games move this number: it compares your moves with your opponents\' in the same games.',
  trainMin: m => `Training this week: ${m} min`, trainNone: 'No training of it this week yet.',
  trainers: 'What trains it:',
  rateCh: (d) => `${d >= 0 ? '+' : '-'}${Math.abs(d)} in 4 weeks`,
  insT: 'Insights', train: 'Train it now', noTask: 'Nothing to train here right now.',
  // the Skills page (docs/specs/2026-12-18-skills.md, "The Skills page"): a rating, a trend, the moments, one action per skill
  sumRating: r => `Your rating is ${r}. Each skill is your rating plus how you did in that part of the game against your opponents, from your last 4 weeks.`,
  conf: { firm: 'Solid estimate', fair: 'Fair estimate', rough: 'Rough estimate' },
  fewHint: (m, n) => `It needs ${m} games with this skill in them; so far ${n}.`,
  steady: 'Steady',
  upL: (d, w) => `Up ${d} in the last ${w} weeks`, downL: (d, w) => `Down ${d} in the last ${w} weeks`, flatL: w => `Steady over the last ${w} weeks`,
  upP: (d, w) => `Up ${d} points in the last ${w} weeks`, downP: (d, w) => `Down ${d} points in the last ${w} weeks`,
  noise: 'That is within the margin of error.', noTrend: 'The trend needs two weeks of games with this skill.',
  ratRose: d => `Your rating rose ${d} in the same time.`, ratFell: d => `Your rating fell ${d} in the same time.`,
  gapUp: d => `Against your own rating this skill gained ${d}.`, gapDown: d => `Against your own rating this skill lost ${d}.`,
  evT: 'Where it cost you', evNone: 'No costly moments in the last 4 weeks.',
  evSub: 'Your biggest losses in this part of the game over the last 4 weeks. Tap one to open it in the review.',
  evSubConv: 'Won positions that slipped away over the last 4 weeks. Tap one to open it in the review.',
  evBetter: m => `Better was ${m}`, evLost: n => `lost ${n}% of your winning chances`, evClock: s => `with ${s} seconds left on your clock`,
  evSlip: 'This move gave away winning chances.',
  trainThis: 'Train this', trainsLine: 'Trains:', todayMin: m => `Today's plan gives it ${m} min`, todayNone: "Not in today's plan", fullPic: 'The full picture',
  helpAria: 'What does this mean?', openAria: 'Show the moments and the training',
};
// one line on what each skill is (the Skills page's cards), in plain words
export const MEAN = {
  openings: 'How you play the first 10 moves.',
  tactics: 'Spotting tactics and not walking into them.',
  threats: 'Seeing what he is up to and keeping your pieces safe.',
  calculation: 'Whether your captures and trades work out.',
  positional: 'The quiet moves: plans and pawns.',
  endgames: 'How you play once most pieces are off.',
  converting: 'Winning the games where you were clearly winning.',
  time: 'How you play when the clock is low.',
};
// the tag of a costly moment when the classifier has no event there (by skill)
export const EV_TAG = { openings: 'an early slip', tactics: 'a tactic', threats: 'a threat', calculation: 'a miscount', positional: 'a positional slip', endgames: 'an endgame slip', time: 'a slip on the clock', converting: 'a thrown win' };
// what each window line counts: "Last 4 weeks: 52 games with a mistake under time pressure"
export const WINDOW = {
  all: n => `Last 4 weeks: ${n} ${P(n, 'game', 'games')}`,
  openings: n => `Last 4 weeks: ${n} ${P(n, 'game', 'games')} with a mistake in the first 10 moves`,
  tactics: n => `Last 4 weeks: ${n} ${P(n, 'game', 'games')} with a tactical mistake`,
  threats: n => `Last 4 weeks: ${n} ${P(n, 'game', 'games')} with a loose piece or an ignored threat`,
  calculation: n => `Last 4 weeks: ${n} ${P(n, 'game', 'games')} with a miscounted capture or trade`,
  positional: n => `Last 4 weeks: ${n} ${P(n, 'game', 'games')} with a positional mistake`,
  endgames: n => `Last 4 weeks: ${n} ${P(n, 'game', 'games')} with an endgame`,
  time: n => `Last 4 weeks: ${n} ${P(n, 'game', 'games')} with a mistake under time pressure`,
};
// How it is measured: one plain paragraph per skill (the lens table)
export const HOW = {
  all: 'Your accuracy in each game against your opponent\'s in the same game. You win a game\'s duel when your accuracy is more than 2 points higher.',
  openings: 'The winning chances you lose on your first 10 moves, against what he loses on his. A game counts when one of you lost 5% or more there.',
  tactics: 'The winning chances you lose when you walk into a tactic or miss a win of material, against what he loses the same way. A game counts when one of you lost 8% or more.',
  threats: 'The winning chances you lose when you leave a piece loose or ignore his threat, against what he loses the same way. A game counts when one of you lost 8% or more.',
  calculation: 'The winning chances you lose when a capture or a trade costs you material or your edge, against what he loses the same way. A game counts when one of you lost 8% or more.',
  positional: 'The winning chances you lose with mistakes that have no quick tactic (plans, pawns, king safety, long lines), against what he loses the same way. A game counts when one of you lost 8% or more.',
  endgames: 'The winning chances you lose on your moves in the endgame, against what he loses on his. A game counts when each of you made 3 or more endgame moves and one of you lost 5% or more.',
  time: 'The winning chances you lose on moves made with little time left (under 2 minutes in a 10-minute game), against what he loses with little time. A loss on time counts as 50%. A game counts when one of you lost 8% or more.',
  converting: 'The games where you had 80% or more winning chances before two of your moves, and how many of them you won. It is a plain rate: the only reference in your games would be his conversions against you, and those include your own defence.',
  gap: 'The gap is how much better or worse you did in those duels than your rating predicted, game by game: 0 is your level.',
};
// the drills that train each skill (their own names) and the rating it shows the change of
export const TRAINERS = {
  all: ['Everything you train'],
  openings: ['Move cards', 'New moves', 'Surprises'],
  tactics: ['Puzzles', 'Puzzles you missed', 'Weak-spot puzzles'],
  threats: ['Check his reply', 'Is it safe?', 'Find his reply', 'His threats', 'The blunder check'],
  calculation: ['Count the swap', 'Long lines', 'Forcing moves first'],
  positional: ['Positional play lessons', 'Pawn structure lessons', 'Master games'],
  endgames: ['Endgame lessons', 'Your endgames', 'Rook endings', 'Rook endgame course'],
  converting: ['Hold the win', 'Punish his mistake', 'Finishing a won game', 'Boss of the day'],
  time: ['Puzzle Rush'],
};
export const RATING_OF = { tactics: ['puz', 'Puzzle rating'], threats: ['bc', 'Is it safe? rating'], calculation: ['calc', 'Calculation rating'], converting: ['pun', 'Punish his mistake rating'] };
// the thrown wins' kinds (the biggest drop at 50%+)
export const THROWN_KIND = { tactic: 'a tactic against you', hung: 'a loose piece', ignored: 'an ignored threat', missed: 'a missed win', miscount: 'a miscount', trade: 'a miscount', slip: 'a slip', deep: 'a positional mistake', endgame: 'an endgame mistake', none: 'no single move' };

/* ---------- the insights (js/skills.js insights: key and params) ---------- */
const below = (s, v) => (s === 'b' ? `${v} below your level` : `${v} above your level`);
export function insightText(c) {
  const p = c.params || {}, [id, a, b] = String(c.key).split('.'), nm = SKILL_NAMES[a];
  if (id === 'thrown') return a === 'tac'
    ? `${p.a} of your ${p.n} thrown wins in the last 4 weeks went at one tactical moment (a tactic, a loose piece, an ignored threat, a missed win or a miscount); ${p.b} at a quiet move.`
    : `${p.a} of your ${p.n} thrown wins in the last 4 weeks went at a quiet move; ${p.b} at one tactical moment.`;
  if (id === 'clock') return `You blunder ${p.x} times as often ${a === 'min' ? 'with under a minute on your clock' : 'with little time on your clock'}: ${p.n} blunders in ${p.m} moves from ${p.k} games, against ${p.r} per 100 moves with more time (last 4 weeks).`;
  if (id === 'fell' || id === 'rose') return `${nm}: ${below(b[0], p.a)} in the last 2 weeks; in the 2 weeks before, ${below(b[1], p.b)}.`;
  if (id === 'low') return `${nm}: you are below your level here, ${p.d} below (±${p.se}) over ${p.n} games in the last 4 weeks, and it was low the week before too.`;
  if (id === 'high') return `${nm}: you are above your level here, ${p.d} above (±${p.se}) over ${p.n} games in the last 4 weeks, and it was high the week before too.`;
  if (id === 'color') return `As Black you played about ${below(a[0], p.b)}, as White about ${below(a[1], p.w)} (last 4 weeks).`;
  if (id === 'book') return `In ${p.k} of your last ${p.n} ${BOOK_NAMES[a] || 'opening'} games you left the moves you have learned before he left them, on move ${p.mv} on average.`;
  return '';
}
export const BOOK_NAMES = { caro: 'Caro-Kann', dragon: 'Dragon', white: '1.e4', d: '1.d4', gr: 'Grünfeld', najdorf: 'Open Sicilian', evans: 'Evans Gambit', vienna: 'Vienna Gambit', qg: 'Queen\'s Gambit', sic: 'Sicilian', kid: 'King\'s Indian' };
// every key the insights can make, with sample params (the Hebrew test)
export function insightKeys() {
  const out = ['thrown.tac', 'thrown.quiet', 'clock.min', 'clock.low'];
  const pick = Object.keys(SKILL_NAMES).filter(id => id !== 'all' && id !== 'converting');
  for (const id of pick) { for (const s of ['bb', 'ba', 'ab', 'aa']) out.push(`fell.${id}.${s}`, `rose.${id}.${s}`); out.push(`low.${id}`, `high.${id}`); }
  for (const s of ['bb', 'ba', 'ab', 'aa']) out.push(`color.${s}`);
  for (const k of Object.keys(BOOK_NAMES)) out.push(`book.${k}`);
  return out;
}
export const SAMPLE = { a: 16, n: 20, b: 4, x: 1.6, m: 297, k: 5, r: 3.8, d: 74, se: 49, w: 60, mv: 4 };
// every sentence of this file with sample numbers (the Hebrew test), each count with 1 and with many
export function allSamples() {
  const out = [K.title, K.window, ...K.legend, K.relate, K.convNone, K.allIns, K.newTag, K.sumLevel, K.sumBelow, K.sumAbove, K.sumFew, K.meOpen, K.weekChip, K.weekWhy, K.weekTag,
    K.chartT, K.chartConv, K.chartLevel, K.chartNone, K.howT, K.gamesT, K.gamesSub, K.thrownSub, K.noGames, K.movesT, K.movesGames, K.trainNone, K.trainers, K.insT, K.train, K.noTask,
    ...Object.values(WORD), ...Object.values(SKILL_NAMES), ...Object.values(HOW), ...Object.values(TRAINERS).flat(), ...Object.values(RATING_OF).map(x => x[1]), ...Object.values(THROWN_KIND), ...Object.values(K.res)];
  for (const n of [1, 7]) out.push(K.convRow(n, 9), K.recheck(n), K.reading(n, 12), K.sumConv(n, 9), K.winConv(n, 9, 2), K.thrownN(n, 3, 2), K.record(n, 5, 2), K.trainMin(n), K.playsLike(1636), ...Object.values(WINDOW).map(f => f(n)));
  out.push(K.sumConv(0, 1), K.sumConv(1, 1), K.winConv(1, 1, 0), K.winConv(0, 1, 1), K.winConv(0, 1, 0)); // (one winning game has its own words)
  out.push(K.gap(-74, 49), K.gap(40, 30), K.gap(0.2, 30), K.lossVs(23.4, 4), K.rateCh(40), K.rateCh(-12));
  out.push(K.sumRating(1710), K.fewHint(15, 4), K.steady, K.noise, K.noTrend, K.evT, K.evNone, K.evSub, K.evSubConv, K.evSlip, K.trainThis, K.trainsLine, K.todayNone, K.fullPic, K.helpAria, K.openAria,
    ...Object.values(K.conf), ...Object.values(MEAN), ...Object.values(EV_TAG));
  for (const n of [2, 4]) out.push(K.upL(40, n), K.downL(20, n), K.flatL(n), K.upP(6, n), K.downP(6, n));
  out.push(K.ratRose(80), K.ratFell(30), K.gapUp(30), K.gapDown(30), K.evBetter('Rc3'), K.evLost(11), K.evClock(48), K.todayMin(10), K.todayMin(1));
  for (const key of insightKeys()) out.push(insightText({ key, params: SAMPLE }));
  return out;
}
