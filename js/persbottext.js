// The words of Play a person (js/persbotui.js, js/persbot.js). Pure: no DOM. tests/persbot.test.mjs checks that every sentence of allSamples() has Hebrew
// (js/i18n-he-persbot.js) with its placeholders. A player's name or username is never inside a sentence here: the screens put it in its own element
// (a <bdi data-notr>), so it is never translated.
const s = (n, one, many) => (n === 1 ? one : many);
export const SPEEDS = { rapid: 'Rapid', blitz: 'Blitz', classical: 'Classical', daily: 'Daily' };
export const T = {
  // the entry (Play, Play a person)
  title: 'Play a person',
  rowSub: 'A bot built from one real player\'s games',
  heroH: 'Play a real player',
  heroP: 'The bot plays his openings the way he does, then plays like a player of his rating.',
  who: 'Who do you want to play?',
  meName: 'Me',
  biniSub: 'His games come with the app',
  builtFrom: n => s(n, 'Built from 1 game', `Built from ${n} games`),
  yourGames: n => s(n, 'Your 1 game', `Your ${n} games`),
  noOwn: 'Import your games first',
  recent: 'Recent players',
  recentSub: n => s(n, 'Chess.com · 1 game', `Chess.com · ${n} games`),
  another: 'Another player',
  anotherNote: 'Type a Chess.com username: your next opponent, a friend, anyone. The bot reads his public games from the last 6 months.',
  userAria: 'Chess.com username',
  build: 'Build the bot',
  badName: 'Type a Chess.com username: letters, numbers, - and _ only.',
  // building
  getting: 'Getting his games…',
  building: n => (n === 1 ? 'Building his book from one game…' : `Building his book from ${n} games…`),
  noPlayer: 'No Chess.com player with that username',
  chessAnswered: n => `Chess.com answered ${n}`,
  offline: 'Could not reach Chess.com. Check the connection and try again.',
  slow: 'Chess.com did not answer. Try again.',
  noGames: 'No games found for this player (bullet and variants are left out).',
  failed: 'Could not build the bot.',
  retry: 'Try again',
  // the setup card
  buildAgain: 'Build again',
  thin: n => s(n, 'Only 1 game: the book is very thin.', `Only ${n} games: the book is thin.`),
  strength: 'Strength',
  speedRating: (sp, r) => `${SPEEDS[sp]} ${r}`,
  plays: r => `He plays like a ${r} player.`,
  capped: r => `The strongest the bot goes is ${r}.`,
  style: 'His style',
  castleShort: p => `Castles short in ${p} of his games`,
  castleLong: p => `Castles long in ${p} of his games`,
  castleNone: p => `Does not castle in ${p} of his games`,
  tradeHigh: 'Likes to trade pieces', tradeMid: 'Trades like most players', tradeLow: 'Keeps the pieces on the board',
  aggrHigh: 'Attacks: many checks and wing pushes', aggrMid: 'Attacks like most players', aggrLow: 'Plays quietly',
  blunders: p => `Blunders in ${p} of his moves`,
  guessed: 'His games are not analysed: the bot uses his rating alone for his mistakes.',
  bookH: 'His book',
  bookSize: (w, b) => `${w} positions as White, ${b} as Black`,
  bookNote: 'In his book the bot plays what he played, as often as he played it. Out of it, it plays like a player of his rating.',
  colour: 'Your colour',
  coaching: 'Coaching',
  clock: 'Clock',
  noClock: 'No clock',
  clockNote: 'The clock stops while the coach talks to you.',
  playHim: 'Play him',
  playMe: 'Play me',
  repLink: 'His repertoire',
  repLinkMe: 'My repertoire',
  // the game
  inBook: p => `In his book: he plays this in ${p} of his games.`,
  left: r => `He left his book here — from now on he plays like a ${r} player`,
  leftMe: r => `Your bot left its book here — from now on it plays like a ${r} player`,
  endAll: 'He stayed in his book the whole game.',
  endNone: 'He was out of his book from the first move.',
  endAt: n => `His book ended at move ${n}.`,
  playAgain: 'Play him again',
  playAgainMe: 'Play my bot again',
  // a game left unfinished (kept a day on this device)
  leaveMsg: "Leave this game? You can continue it later from this player's page.",
  held: 'Unfinished game',
  heldLine: (c, n) => `You play ${c === 'w' ? 'White' : 'Black'}, ${n} ${s(n, 'move', 'moves')} played.`,
  cont: 'Continue',
  newGame: 'New game',
  // the repertoire
  repTitle: 'His repertoire',
  repTitleMe: 'My repertoire',
  repSub: n => s(n, 'From 1 game', `From ${n} games`),
  repW: 'As White',
  repB: 'As Black',
  repFirst: 'His first move',
  repAnswer: 'His answer to the first move',
  repLines: 'Main lines',
  repGames: (n, p) => s(n, `1 game · ${p}`, `${n} games · ${p}`),
  repScore: p => `He scores ${p}`,
  repScoreMe: p => `You score ${p}`,
  repEmpty: 'Not enough games to see his lines yet.',
  repNote: 'The percentage is his share of his games with that colour. The score is how he did in them: a win is 100%, a draw 50%.',
};
export function allSamples() {
  const out = [];
  for (const [k, v] of Object.entries(T)) {
    if (typeof v === 'string') { out.push(v); continue; }
    switch (k) {
      case 'builtFrom': case 'yourGames': case 'recentSub': case 'thin': case 'building': case 'repSub': case 'chessAnswered': case 'endAt': for (const n of [1, 2, 584]) out.push(v(n)); break;
      case 'speedRating': for (const sp of Object.keys(SPEEDS)) out.push(v(sp, 1680)); break;
      case 'plays': case 'capped': case 'left': case 'leftMe': out.push(v(1650)); break;
      case 'castleShort': case 'castleLong': case 'castleNone': case 'blunders': case 'inBook': case 'repScore': case 'repScoreMe': out.push(v('75%')); break;
      case 'bookSize': out.push(v(214, 180)); break;
      case 'heldLine': for (const c of ['w', 'b']) for (const n of [1, 2, 12]) out.push(v(c, n)); break;
      case 'repGames': out.push(v(1, '5%'), v(10, '48%')); break;
      default: throw new Error('allSamples: no sample for ' + k);
    }
  }
  return out;
}
