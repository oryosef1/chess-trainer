// Looks: the names, boot colours and font links of the four looks, and the prefs migration. Pure (no DOM, no storage), node-tested.
// The head script of index.html repeats the boot colours and font links (it runs before any module); tests/looks.test.mjs checks they agree.
import { isVoice, DEFAULT_VOICE } from './voice.js';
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
// shape: the piece shapes, 'classic' (the diagram pieces, every set painted on them) or 'studio' (the set's own turned pieces); a save with none, Or's included, gets 'classic'
// voice: the coach's tone (js/voice.js): classic (today's, no tone layer), savage, gm, friend
// setSkin: "Match the app to the set" (Settings, under Board and pieces): one of the 20 extra sets also colours the whole app (SKINS below)
export const SHAPES = ['classic', 'studio'];
// the analysis board's options (the ⚙ sheet in js/app.js anaBoard): each is on unless it was turned off
export const ANA_PREFS = ['anaEngine', 'anaArrow', 'anaEval', 'anaLines', 'anaFeedback', 'anaExplorer'];
export const PREF_DEF = { anaEngine: true, anaArrow: true, anaEval: true, anaLines: true, anaFeedback: true, anaExplorer: true, board: 'look', set: 'look', shape: 'classic', setSkin: true, text: 'm', sound: true, vibe: true, coords: true, coach: true, voice: DEFAULT_VOICE, auto: false, speed: 'n', look: 'club', mode: 'auto', lookAsked: false };
// saved prefs (any older shape) -> the prefs to use. Once, when the save has no `look` key: board 'green' (the old default) becomes 'look'.
// Once, when it has no `set` key: pieces 'standard' becomes the set 'classic' (its board kept); Modern (removed: its licence forbids commercial use) and anything else the look's own.
export function migratePrefs(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const p = { ...PREF_DEF, ...s };
  if (!('look' in s) && (s.board === 'green' || !('board' in s))) p.board = 'look';
  if (!('set' in s)) p.set = s.pieces === 'standard' ? 'classic' : 'look';
  delete p.pieces;
  if (typeof p.set !== 'string' || !/^[a-z]+$/.test(p.set)) p.set = 'look'; // an id sets.json does not have falls back to the look's own (resolveSet)
  if (!SHAPES.includes(p.shape)) p.shape = PREF_DEF.shape;
  if (!LOOKS[p.look]) p.look = PREF_DEF.look;
  if (!['auto', 'light', 'dark'].includes(p.mode)) p.mode = 'auto';
  if (!['look', 'green', 'brown', 'blue', 'grey'].includes(p.board)) p.board = 'look';
  if (!isVoice(p.voice)) p.voice = DEFAULT_VOICE; // the coach's voice (js/voice.js): a save without one, or with an id that does not exist, gets Classic
  p.lookAsked = !!p.lookAsked; p.setSkin = p.setSkin !== false;
  for (const k of ANA_PREFS) p[k] = p[k] !== false; // a save from before the options has none: all on, as the board always was
  return p;
}
export const needsPicker = p => !p.lookAsked;
// S.meta.lookLog: {date, from, to}, the last 20
export function logLook(meta, from, to, date = new Date().toISOString().slice(0, 10)) {
  const log = Array.isArray(meta.lookLog) ? meta.lookLog : [];
  log.push({ date, from, to }); meta.lookLog = log.slice(-20); return meta.lookLog;
}

// ---- set skins (lane F): each of the 20 extra sets also colours the whole app (css/set-skins.css, html[data-skin=<id>]) and gives the page titles,
// Today's headline and the big numbers its display font (body text keeps the look's). mode: the set's own mode, which decides data-theme while its skin is on;
// bg: its --bg (the boot colour); font: a Google Fonts family with a hebrew subset (checked 2026-12-17 with the css2 API); q: its css2 family parameter.
// The head script of index.html repeats mode, bg and q (tests/skins.test.mjs checks they agree).
export const SKINS = {
  neon: { name: 'Neon', mode: 'dark', bg: '#0e0c1e', font: 'Rubik Vinyl' },
  marble: { name: 'Marble', mode: 'light', bg: '#f2f1ed', font: 'Bellefair' },
  lava: { name: 'Lava', mode: 'dark', bg: '#140e0d', font: 'Rubik Burned' },
  metal: { name: 'Gold & Silver', mode: 'dark', bg: '#1d0910', font: 'Bona Nova SC', q: 'Bona+Nova+SC:wght@700' },
  ice: { name: 'Ice', mode: 'light', bg: '#eaf6fb', font: 'Rubik Gemstones' },
  glass: { name: 'Glass', mode: 'light', bg: '#efe9dd', font: 'Miriam Libre', q: 'Miriam+Libre:wght@700' },
  candy: { name: 'Candy', mode: 'light', bg: '#fff1f5', font: 'Rubik Bubbles' },
  pixel: { name: 'Pixel', mode: 'light', bg: '#fdf0dc', font: 'Handjet', q: 'Handjet:ELSH,wght@0..16,700' },
  gameboy: { name: 'Game Boy', mode: 'light', bg: '#c8d67a', font: 'Handjet', q: 'Handjet:ELSH,wght@0..16,700' },
  blueprint: { name: 'Blueprint', mode: 'dark', bg: '#163f6e', font: 'Rubik Iso' },
  chalk: { name: 'Chalkboard', mode: 'dark', bg: '#232c29', font: 'Amatic SC', q: 'Amatic+SC:wght@700' },
  comic: { name: 'Comic', mode: 'light', bg: '#fff6d5', font: 'Rubik Doodle Shadow' },
  bauhaus: { name: 'Bauhaus', mode: 'light', bg: '#f3ecd9', font: 'Secular One' },
  jade: { name: 'Jade & Coral', mode: 'light', bg: '#f7efdc', font: 'David Libre', q: 'David+Libre:wght@700' },
  steam: { name: 'Steampunk', mode: 'dark', bg: '#1a1c1e', font: 'Suez One' },
  space: { name: 'Space', mode: 'dark', bg: '#0b0a1e', font: 'Rubik Moonrocks' },
  ink: { name: 'Ink Wash', mode: 'light', bg: '#f5f0e4', font: 'Gveret Levin' },
  cyber: { name: 'Cyber', mode: 'dark', bg: '#08150e', font: 'Rubik Glitch' },
  spooky: { name: 'Halloween', mode: 'dark', bg: '#120c1c', font: 'Rubik Wet Paint' },
  ocean: { name: 'Ocean', mode: 'light', bg: '#e6f6fa', font: 'Varela Round' },
};
export const SKIN_IDS = Object.keys(SKINS);
const skinQ = id => SKINS[id].q || SKINS[id].font.replace(/ /g, '+');
export const skinFontHref = id => GF + 'family=' + skinQ(id) + '&display=swap';
// the skin on screen for these prefs: the chosen set when it is one of the 20 and "Match the app to the set" is on, else none
export const skinOf = p => p && p.setSkin !== false && Object.hasOwn(SKINS, p.set) ? p.set : null;
// the head script's table K ({id: [mode, bg, q]}); index.html holds a copy (tests/skins.test.mjs)
export const skinTable = () => Object.fromEntries(SKIN_IDS.map(id => [id, [SKINS[id].mode, SKINS[id].bg, skinQ(id)]]));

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
// the sprite file of a set in a shape (pieces/<id>.svg is the studio family, <id>-classic.svg the classic family painted in the set's own style); the old Classic set
// (the diagram pieces on PREF.board colours) is one file in both shapes
export const pieceFile = (id, shape) => id === 'classic' ? 'pieces/standard.svg' : `pieces/${id}${shape === 'studio' ? '' : '-classic'}.svg`;
export const classicBoard = b => CLASSIC_BOARDS.includes(b) ? b : 'green';
// coordinates that read on a set's squares: the other square's colour when it stands out at 4.5:1 (as on the Classic boards), else near-white or
// near-black, whichever stands out more (they are small: 8 of the square's 40 units; art/readcheck.py checks every set)
const lumOf = h => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
export const contrast = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const onSquare = (sq, other) => contrast(other, sq) >= 4.5 ? other : contrast('#f4f4f0', sq) >= contrast('#16181a', sq) ? '#f4f4f0' : '#16181a';
export function coordColours(light, dark) { return { onLight: onSquare(light, dark), onDark: onSquare(dark, light) }; }
// lightness in OKLab (0 black .. 100 white) of a #rrggbb colour: the gap between two fills or a fill and a square (tests/shapes.test.mjs)
export function oklab(h) {
  const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = [1, 3, 5].map(i => f(parseInt(h.slice(i, i + 2), 16)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [100 * (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s), 100 * (1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s), 100 * (0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)];
}
export const oklabL = h => oklab(h)[0];
// the OKLab distance of two colours (lightness and chroma together, 0..100)
export const oklabE = (a, b) => Math.hypot(...oklab(a).map((v, i) => v - oklab(b)[i]));
// a set whose squares are both dark (Neon, Lava, Space, ...): the move dots are drawn light
export const darkSet = light => lumOf(light) < 0.15;
