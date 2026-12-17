// Looks: the names, boot colours and font links of the four looks, and the prefs migration. Pure (no DOM, no storage), node-tested.
// The head script of index.html repeats the boot colours and font links (it runs before any module); tests/looks.test.mjs checks they agree.
export const LOOK_IDS = ['club', 'arcade', 'study', 'classic'];
const GF = 'https://fonts.googleapis.com/css2?';
export const LOOKS = {
  club: { name: 'Club Night', nameHe: 'Club Night', blurb: 'Felt and brass', blurbHe: 'לבד ופליז', bg: { light: '#eef0ec', dark: '#121413' },
    fonts: GF + 'family=Frank+Ruhl+Libre:wght@500;700;900&family=Assistant:wght@400;600;700&display=swap' },
  arcade: { name: 'Arcade', nameHe: 'Arcade', blurb: 'Bright, chunky, playful', blurbHe: 'בהיר, עבה ומשחקי', bg: { light: '#ffffff', dark: '#131f24' },
    fonts: GF + 'family=Fredoka:wght@500;600;700&family=Rubik:wght@400;500;700&display=swap' },
  study: { name: 'Study', nameHe: 'Study', blurb: 'Quiet paper and graphite', blurbHe: 'נייר וגרפיט שקטים', bg: { light: '#f7f7f6', dark: '#0f1011' },
    fonts: GF + 'family=IBM+Plex+Sans+Hebrew:wght@400;500;600&family=Cascadia+Mono:wght@400;600&display=swap' },
  classic: { name: 'Classic', nameHe: 'Classic', blurb: 'The original look', blurbHe: 'המראה המקורי', bg: { light: '#f3f5f2', dark: '#0d120f' },
    fonts: GF + 'family=Figtree:wght@400;600;800&family=Heebo:wght@400;600;800&display=swap' },
};
export const fontHref = id => (LOOKS[id] || LOOKS.club).fonts;
export const bootBg = (id, mode) => (LOOKS[id] || LOOKS.club).bg[mode === 'dark' ? 'dark' : 'light'];

// set: the board and piece set ('look' = the look's own, 'classic' = the old pieces on PREF.board, or an id of img/sets/sets.json)
export const PREF_DEF = { board: 'look', set: 'look', text: 'm', sound: true, vibe: true, coords: true, auto: false, speed: 'n', look: 'club', mode: 'auto', lookAsked: false };
// saved prefs (any older shape) -> the prefs to use. Once, when the save has no `look` key: board 'green' (the old default) becomes 'look'.
// Once, when it has no `set` key: pieces 'standard' becomes the set 'classic' (its board kept); Modern (removed: its licence forbids commercial use) and anything else the look's own.
export function migratePrefs(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const p = { ...PREF_DEF, ...s };
  if (!('look' in s) && (s.board === 'green' || !('board' in s))) p.board = 'look';
  if (!('set' in s)) p.set = s.pieces === 'standard' ? 'classic' : 'look';
  delete p.pieces;
  if (typeof p.set !== 'string' || !/^[a-z]+$/.test(p.set)) p.set = 'look'; // an id sets.json does not have falls back to the look's own (resolveSet)
  if (!LOOKS[p.look]) p.look = PREF_DEF.look;
  if (!['auto', 'light', 'dark'].includes(p.mode)) p.mode = 'auto';
  if (!['look', 'green', 'brown', 'blue', 'grey'].includes(p.board)) p.board = 'look';
  p.lookAsked = !!p.lookAsked;
  return p;
}
export const needsPicker = p => !p.lookAsked;
// S.meta.lookLog: {date, from, to}, the last 20
export function logLook(meta, from, to, date = new Date().toISOString().slice(0, 10)) {
  const log = Array.isArray(meta.lookLog) ? meta.lookLog : [];
  log.push({ date, from, to }); meta.lookLog = log.slice(-20); return meta.lookLog;
}

// ---- board and piece sets (our own art, img/sets/sets.json)
// the look's own set: Club Night, Arcade and Study have theirs; Classic's is the old pieces on PREF.board
export const LOOK_SET = { club: 'club', arcade: 'arcade', study: 'study', classic: 'classic' };
// the set a board shows: PREF.set, the current look (data-look) and the ids of sets.json (null before it has loaded) -> a set id or 'classic'
export function resolveSet(set, look, ids = null) {
  if (set === 'classic') return 'classic';
  if (set && set !== 'look' && (!ids || ids.includes(set))) return set;
  return LOOK_SET[look] || LOOK_SET.club;
}
// the Classic set's board: PREF.board when it is one of the four, else green (the default, and what 'look' meant for Classic)
export const CLASSIC_BOARDS = ['green', 'brown', 'blue', 'grey'];
export const classicBoard = b => CLASSIC_BOARDS.includes(b) ? b : 'green';
// coordinates that read on a set's squares: the other square's colour when it stands out enough (as on the Classic boards), else near-white or near-black
const lumOf = h => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const onSquare = (sq, other) => contrast(other, sq) >= 2.5 ? other : contrast('#f4f4f0', sq) >= contrast('#16181a', sq) ? '#f4f4f0' : '#16181a';
export function coordColours(light, dark) { return { onLight: onSquare(light, dark), onDark: onSquare(dark, light) }; }
// a set whose squares are both dark (Neon, Lava, Space, ...): the move dots are drawn light
export const darkSet = light => lumOf(light) < 0.15;
