// A game typed in by hand on the analysis board (an over-the-board game), made into a game of the app. Pure: no DOM, no store.
// It has the shape of an imported game (parsePgn in js/app.js) plus `otb: true`, and no clock, rating, link, site or time control: its empty
// fields are '' or 0, which the older screens already skip.
import { Chess } from '../lib/chess.js';
import { fnv } from './cards.js';
import { isStart } from './pgn.js';
import { mergeMarks } from './merge.js';

export const MIN_PLIES = 20; // ten full moves
export const NAME_MAX = 40;
export const canReview = (startFen, ucis) => isStart(startFen) && ucis.length >= MIN_PLIES;

const move = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
// the moves as chess.js reads them from the normal start; it throws on a move that is not legal
function play(ucis) {
  const c = new Chess(), san = [], uci = [];
  for (const u of ucis) { const m = move(c, u); san.push(m.san); uci.push(m.lan); }
  return { c, san, uci };
}
// The end the board itself proves: mate (with its winner), stalemate, or too little material. A repetition or the 50-move rule is not proof
// that the game ended there, so he picks the result then. -> { winner: 'w' | 'b' | null, term } or null
export function certainEnd(ucis) {
  const { c } = play(ucis);
  if (c.isCheckmate()) return { winner: c.turn() === 'w' ? 'b' : 'w', term: 'checkmate' };
  if (c.isStalemate()) return { winner: null, term: 'stalemate' };
  if (c.isInsufficientMaterial()) return { winner: null, term: 'insufficient material' };
  return null;
}
// his result for a certain end: 'won' | 'draw' | 'lost'
export const outcomeFor = (end, color) => (!end ? null : !end.winner ? 'draw' : end.winner === color ? 'won' : 'lost');
const RESULT = { won: 'win', draw: 'agreed', lost: 'loss' }; // the words the games already use (js/core.js resultScore)

export const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f​-‏‪-‮⁠⁦-⁩]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
export const otbId = san => 'otb-' + fnv(san.join(' '));
export const ridOf = id => String(id).replace(/[^A-Za-z0-9]/g, ''); // (as addGame makes a game's route id)

// outcome: 'won' | 'draw' | 'lost'; now: seconds. The same moves give the same id, so typing a game again finds it.
export function makeGame({ ucis, color, outcome, opp = '', now }) {
  if (ucis.length < MIN_PLIES) throw new Error('too short');
  if (color !== 'w' && color !== 'b') throw new Error('no side');
  if (!RESULT[outcome]) throw new Error('no result');
  const { san, uci } = play(ucis), end = certainEnd(ucis);
  return { id: otbId(san), url: '', end: now, tc: '', color, result: RESULT[outcome], opp: cleanName(opp), myElo: 0, oppElo: 0, eco: '',
    term: end && outcomeFor(end, color) === outcome ? end.term : '', otb: true,
    san, uci, clk: [], ev: [], engine: 'sf19-lite-single', nodes: [100000, 60000] };
}
// ---- a finished game against the coach, or one of the app's bots (docs/specs/2026-12-30-coach-games-kept.md) ----
// Kept as a typed game (`otb: true`: every count of play on a site already leaves it out) plus `coach`, and held apart from S.games
// (js/app.js S.coachGames), so nothing that reads his games sees it unless it asks. `gid` is made when the game starts, so saving one game
// twice makes one copy. `said` is the sentence the game ended with; `level` the rating he played. Under COACH_MIN moves of his: null.
export const COACH_MIN = 5;
export const isCoachId = id => String(id).startsWith('otb-coach-');
export function makeCoachGame({ gid, ucis, color, score, said = '', opp = 'Coach', level = 0, mode, clock = null, bot = null, full = false, now }) {
  if ((color === 'w' ? Math.ceil(ucis.length / 2) : Math.floor(ucis.length / 2)) < COACH_MIN) return null;
  const { san, uci } = play(ucis), end = certainEnd(ucis);
  const term = end ? end.term : /resigned/.test(said) ? 'resigned' : /on time/.test(said) ? 'time' : /repetition/.test(said) ? 'repetition' : '';
  return { id: 'otb-coach-' + gid, url: '', end: now, tc: '', color, result: RESULT[score === 1 ? 'won' : score === 0 ? 'lost' : 'draw'], opp: cleanName(opp), myElo: 0, oppElo: level, eco: '', term, otb: true,
    coach: { mode, clock, ...(full ? { full: true } : {}), ...(bot ? { bot } : {}) }, san, uci, clk: [], ev: [], engine: 'sf19-lite-single', nodes: [100000, 60000] };
}
// The games list's order: his games and the coach's together, newest first
export const withCoach = (games, coach) => (coach && coach.length ? [...games, ...coach].sort((a, b) => b.end - a.end) : games);

// The game he already has with these moves (a finished one or one waiting in the queue), or null. A game entered by hand is the same game
// whatever side he says now; another game is the same one only if he played the same side in it.
export function findSame(games, ucis, color) {
  const key = ucis.join(' ');
  return games.find(g => g.otb && g.uci.join(' ') === key) || games.find(g => !g.otb && g.color === color && g.uci.join(' ') === key) || null;
}

// ---- deleting a typed game ----
// The settings keep a mark for it (meta.otbDel, id -> { at, off }, js/merge.js), so that a device that still holds the game does not bring it back.
// `off`: it is there again (Undo, or typed once more). Only typed games are ever marked: a mark never hides a game a site gave.
const typed = id => String(id).startsWith('otb-');
export const isDeleted = (meta, id) => { const m = typed(id) && meta && meta.otbDel && meta.otbDel[id]; return !!m && !m.off; };
export function markDeleted(meta, id, off, now = Date.now()) {
  if (!typed(id)) return;
  const was = meta.otbDel && meta.otbDel[id];
  if (off && !was) return; // (never deleted: nothing to switch off, and the marks kept stay deletions)
  meta.otbDel = mergeMarks(meta.otbDel, { [id]: { at: Math.max(now, was ? was.at + 1 : 0), off } }); // (later than the one it answers, whatever this device's clock says)
}

// ---- the date it was played ----
// The date field's value of a moment: the local day
export const dayOf = ms => { const d = new Date(ms), two = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
// The game's time (seconds) for the day he picked: an earlier day at this time of day (two games of one day keep the order they were typed in);
// today, no day, a day to come or a day that is none: now
export function playedAt(day, nowMs) {
  const m = /^((?:19|20)\d\d)-(\d\d)-(\d\d)$/.exec(day || '');
  if (m && day < dayOf(nowMs)) { const d = new Date(nowMs); d.setFullYear(+m[1], +m[2] - 1, +m[3]); if (dayOf(d.getTime()) === day) return Math.floor(d.getTime() / 1000); }
  return Math.floor(nowMs / 1000);
}
