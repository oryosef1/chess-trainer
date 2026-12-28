// The app's own pictures (drawn in code with artgen2, exported by art/export_app.py): the weekly roast's stickers (img/stickers), the opening
// crests (img/crests) and the coach, a knight with a teal scarf (img/mascot). Pure: which picture goes where, its alt text in English and
// Hebrew, and its <img> markup (lazy, with its width and height, so nothing moves when it arrives). No DOM, no store. Styles: css/pics.css;
// the effects that go with them (the sticker's slap, sparkles, the crack, confetti, the flame): js/motion.js.

export const STICKERS = ['cover', 'worst', 'fast', 'thrown', 'miss', 'tilt', 'opening', 'good', 'trend', 'fix']; // one per roast card id (js/roast.js)
export const CRESTS = ['dragon', 'e4', 'grunfeld', 'slav', 'caro', 'scandi'];
export const FACES = ['neutral', 'happy', 'proud', 'shocked', 'thinking', 'sad'];
export const DIR = { sticker: 'stickers', crest: 'crests', mascot: 'mascot' };
export const NATURAL = { sticker: 256, crest: 192, mascot: 192 }; // the files' own size (px); shown smaller, sharp on a 2x-3x screen
export const src = (kind, id) => `img/${DIR[kind]}/${id}.webp`;

// every face of the coach and every opening crest, fetched once (12 files, ~60 KB) when a screen with a coach box opens (the review): a face swap on a tap then finds its picture
// in the cache, and never fetches or shifts the page (the <img> keeps its width and height). No DOM in node: a no-op there.
let preloaded = false; const KEPT = []; // kept alive: a freed picture is fetched again by the next <img> (the test server sends no-store)
export function preloadReviewArt() {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const [kind, ids] of [['mascot', FACES], ['crest', CRESTS]]) for (const id of ids) { const i = new Image(); i.decoding = 'async'; i.src = src(kind, id); KEPT.push(i); }
}

/* ---- the coach's face ---- */
// a move's label -> the face. mine: the move is his. On the review an opponent's move reads the other way round: his blunder is your chance.
const MINE = { brilliant: 'proud', great: 'proud', best: 'happy', excellent: 'happy', good: 'happy', inaccuracy: 'thinking', mistake: 'shocked', miss: 'shocked', blunder: 'sad' };
const THEIRS = { brilliant: 'shocked', great: 'shocked', inaccuracy: 'thinking', mistake: 'happy', miss: 'happy', blunder: 'happy' };
export const faceOf = (label, mine = true) => (mine ? MINE : THEIRS)[label] || 'neutral';

/* ---- the end of a session ---- */
// a result screen's score, read from its headline (built in English; the dictionary translates it later): "8 of 10 found first time",
// "Calculation: 4 of 5 lines right", "5 right, 2 wrong" -> { right, total }; a headline without one ("Done", "Nothing to do") -> null
export function scoreOf(headline) {
  const t = String(headline ?? '').replace(/<[^>]*>/g, ' ');
  let m = /(\d+)\s+of\s+(\d+)/.exec(t);
  if (m && +m[2] > 0) return { right: +m[1], total: +m[2] };
  m = /(\d+)\s+right(?:,\s*(\d+)\s+wrong)?/.exec(t);
  if (m && m[2] != null && +m[1] + +m[2] > 0) return { right: +m[1], total: +m[1] + +m[2] };
  return null;
}
// confetti: a drill session with 80% or more right
export const cheers = sc => !!sc && sc.total > 0 && sc.right / sc.total >= 0.8;
// the face at the end: 80% or more proud, half or more happy, less thinking (never sad at the end of a session); no score: happy when
// the screen says it is done, else (an empty state: nothing due, nothing to do yet) neutral
export function endFace(sc, headline = '') {
  if (sc && sc.total > 0) { const p = sc.right / sc.total; return p >= 0.8 ? 'proud' : p >= 0.5 ? 'happy' : 'thinking'; }
  return /^\s*(all\s+)?done\b/i.test(String(headline).replace(/<[^>]*>/g, '')) ? 'happy' : 'neutral';
}

/* ---- the crest of an opening tree ---- */
// TREES in js/app.js: the key, and the name for the trees a profile swaps (a profile's caro tree may be a Scandinavian, its d tree a Grünfeld).
// A prep tree uses the crest of the repertoire tree it sits beside (the Najdorf prep is White's 1.e4).
export function crestOf(T) {
  if (!T) return null;
  const k = T.key, n = String(T.name || '');
  if (T.starter) return T.side === 'w' && T.key === 'white' ? 'e4' : null; // the starter repertoire's trees sit under the keys of others: no crest of theirs
  if (k === 'caro') return /Scandinavian/i.test(n) ? 'scandi' : 'caro';
  if (k === 'd') return /Gr[uü]nfeld/i.test(n) ? 'grunfeld' : 'slav';
  if (k === 'gr') return 'grunfeld';
  if (k === 'dragon') return 'dragon';
  if (k === 'white' || k === 'evans' || k === 'vienna') return 'e4'; // the gambits are 1.e4 openings too
  if (T.prep || T.slot === 'prep' || k === 'najdorf') return T.side === 'w' ? 'e4' : null;
  return null;
}
// the crests of a set of trees (a prep's lines name the trees they go through), one each, in order
export const crestsOf = trees => [...new Set(trees.map(crestOf).filter(Boolean))];

/* ---- alt text, English and Hebrew ---- */
export const ALT = {
  en: {
    sticker: { cover: 'Sticker: a pawn on fire', worst: 'Sticker: a king on fire', fast: 'Sticker: a stopwatch struck by lightning', thrown: 'Sticker: a trophy in the bin',
      miss: 'Sticker: a gift left unopened', tilt: 'Sticker: a tilted pawn', opening: 'Sticker: an opening book', good: 'Sticker: a gold star', trend: 'Sticker: a rising chart', fix: 'Sticker: a wrench and a pawn' },
    crest: { dragon: 'Dragon crest', e4: '1.e4 crest', grunfeld: 'Grünfeld crest', slav: 'Slav crest', caro: 'Caro-Kann crest', scandi: 'Scandinavian crest' },
    mascot: { neutral: 'The coach', happy: 'The coach, happy', proud: 'The coach, proud', shocked: 'The coach, shocked', thinking: 'The coach, thinking', sad: 'The coach, sad' },
  },
  he: {
    sticker: { cover: 'מדבקה: רגלי בוער', worst: 'מדבקה: מלך בוער', fast: 'מדבקה: שעון עצר שפגע בו ברק', thrown: 'מדבקה: גביע בפח',
      miss: 'מדבקה: מתנה שלא נפתחה', tilt: 'מדבקה: רגלי מוטה', opening: 'מדבקה: ספר פתיחות', good: 'מדבקה: כוכב זהב', trend: 'מדבקה: גרף עולה', fix: 'מדבקה: מפתח ברגים ורגלי' },
    crest: { dragon: 'סמל הדרקון', e4: 'סמל 1.e4', grunfeld: 'סמל הגרינפלד', slav: 'סמל הסלאבית', caro: 'סמל הקארו-קאן', scandi: 'סמל הסקנדינבית' },
    mascot: { neutral: 'המאמן', happy: 'המאמן, שמח', proud: 'המאמן, גאה', shocked: 'המאמן, המום', thinking: 'המאמן, חושב', sad: 'המאמן, עצוב' },
  },
};
export const altOf = (kind, id, lang = 'en') => ((ALT[lang === 'he' ? 'he' : 'en'][kind] || {})[id]) || '';

const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// <img> of a picture: lazy (eager: the coach beside a review's words, below the fold but swapped on every tap: a lazy one is fetched at the first tap), its width and height (the size it is shown at, px), the alt in the language. cls: its classes.
// data-pic="<kind>:<id>" lets a screen (and the tests) find it; data-notr keeps the alt out of the dictionary's way (it is written in the language).
export function img(kind, id, { size = NATURAL[kind], lang = 'en', cls = '', eager = false } = {}) {
  if (!DIR[kind] || !id) return '';
  return `<img class="pic pic-${kind}${cls ? ' ' + cls : ''}" src="${src(kind, id)}" width="${size}" height="${size}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" alt="${attr(altOf(kind, id, lang))}" data-pic="${kind}:${id}" data-notr draggable="false">`;
}
