// Words a newcomer may not know. A dotted line shows that a word can be tapped, and a tap gives one short meaning.
// The page's text is not changed (the translator works on whole text nodes): the line is drawn with the CSS Custom Highlight
// API, and the tap reads the word under the finger. A word inside a button or a link keeps the button's own action.

const HE_START = '(?<![א-ת])[ובהלמשכ]{0,3}';
const HE_END = '(?![א-ת])';
const he = w => new RegExp(`${HE_START}(?:${w})${HE_END}`);

// (a move or a number inside Hebrew is one left-to-right unit: U+2066 ... U+2069)
export const WORDS = [
  { id: 'repertoire', find: [/\brepertoire\b/i, he('רפרטואר')], en: 'Repertoire: the openings and answers you chose to play.', he: 'רפרטואר: הפתיחות והתשובות שבחרת לשחק.' },
  { id: 'line', find: [he('וריאנט(?:ים)?')], en: 'Line: a known series of opening moves.', he: 'וריאנט: סדרה מוכרת של מסעים בפתיחה.' },
  { id: 'miss', find: [he('החמצ(?:ה|ות)')], en: 'Missed chance: he made a mistake and you did not use it.', he: 'החמצה: היריב טעה ולא ניצלת את זה.' },
  { id: 'inaccuracy', find: [/\binaccurac(?:y|ies)\b/i, he('אי[־-]דיוק(?:ים)?')], en: 'Inaccuracy: a move a little worse than the best one.', he: 'אי־דיוק: מסע קצת פחות טוב מהטוב ביותר.' },
  { id: 'material', find: [/\bmaterial\b/i, he('חומר')], en: 'Material: what each side\'s pieces are worth, added up.', he: 'חומר: כמה שווים ביחד הכלים של כל צד.' },
  { id: 'score', find: [/(?<![\w.,\/])[+−-]\d{1,2}\.\d(?!\w|\.\d)/], en: 'A score in pawns: how far one side is ahead. 1.0 is about one pawn.', he: 'מספר כזה הוא יתרון ברגלים: ⁦1.0⁩ שווה בערך לרגלי אחד.' },
  { id: 'alapin', find: [/\bAlapin\b/, he('אלא?פין')], en: 'Alapin: White answers 1...c5 with 2.c3.', he: 'אלאפין: הלבן עונה על ⁦1...c5⁩ עם ⁦2.c3⁩.' },
  { id: 'theory', find: [/\btheory\b/i, he('תי?אוריה')], en: 'Theory: opening moves that players have studied and written down.', he: 'תיאוריה: מסעי פתיחה ששחקנים כבר חקרו ורשמו.' },
  { id: 'counterplay', find: [/\bcounterplay\b/i, he('משחק נגדי')], en: 'Counterplay: the other side\'s chances to hit back.', he: 'משחק נגדי: הסיכויים של הצד השני להחזיר מכה.' },
  { id: 'isolated', find: [/\bisolated\b/i, he('מבודד(?:ים)?')], en: 'Isolated pawn: no pawn of its own side is on the files next to it.', he: 'רגלי מבודד: אין בטורים שלידו רגלי מאותו צבע.' },
  { id: 'fen', find: [/\bFEN\b/], en: 'FEN: one position written as a line of text.', he: '⁦FEN⁩: עמדה אחת שכתובה כשורת טקסט.' },
  { id: 'pgn', find: [/\bPGN\b/], en: 'PGN: a whole game written as text.', he: '⁦PGN⁩: משחק שלם שכתוב כטקסט.' },
];

// -> the words of a text a newcomer may not know: [{ id, start, end }] in order
export function wordsIn(text) {
  const out = [];
  for (const w of WORDS) for (const re of w.find) for (const m of String(text).matchAll(new RegExp(re.source, re.flags + 'g'))) out.push({ id: w.id, start: m.index, end: m.index + m[0].length });
  return out.sort((a, b) => a.start - b.start);
}
export const meaning = (id, lang) => { const w = WORDS.find(x => x.id === id); return w ? (lang === 'he' ? w.he : w.en) : ''; };

// where a tap already does something, or the text is moves and boards
const NOT_HERE = 'button, a, input, textarea, select, label, summary, [role="button"], [data-uci], .board, svg, script, style, .moves, .linemoves, #seq, #lm, #lines, #wordtip';

// `on()`: is this a player the words are for (js/app.js: a new profile below WORDS_TO). For anybody else nothing is drawn, read or opened.
export const WORDS_TO = 1200;
export function initWords(on = () => true) {
  if (typeof document === 'undefined') return;
  const close = () => document.getElementById('wordtip')?.remove();
  // the first of each word on the page gets the dotted line (all of them would cover the page)
  const mark = () => {
    if (!globalThis.CSS?.highlights || !globalThis.Highlight) return;
    if (!on()) { CSS.highlights.delete('word'); return; }
    const hl = new Highlight(), seen = new Set(), walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const found = wordsIn(n.nodeValue).filter(f => !seen.has(f.id)), el = n.parentElement;
      if (!found.length || !el || el.closest(NOT_HERE) || !(el.checkVisibility ? el.checkVisibility() : el.getClientRects().length)) continue; // (a closed section's words are not on the page)
      for (const f of found) { if (seen.has(f.id)) continue; seen.add(f.id); const r = document.createRange(); r.setStart(n, f.start); r.setEnd(n, f.end); hl.add(r); }
    }
    CSS.highlights.set('word', hl);
  };
  let t = 0;
  const soon = () => { if (!t) t = setTimeout(() => { t = 0; mark(); }, 400); };
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, characterData: true });
  document.addEventListener('toggle', soon, true); // (a section opened)
  mark();
  // the word under a point: the caret there, and the point inside that word's own box
  const wordAt = (x, y) => {
    const p = document.caretPositionFromPoint?.(x, y), c = p ? null : document.caretRangeFromPoint?.(x, y);
    const node = p ? p.offsetNode : c?.startContainer;
    if (!node || node.nodeType !== 3) return null;
    for (const f of wordsIn(node.nodeValue)) {
      const r = document.createRange(); r.setStart(node, f.start); r.setEnd(node, f.end);
      if ([...r.getClientRects()].some(b => x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 4 && y <= b.bottom + 4)) return { id: f.id, box: r.getBoundingClientRect() };
    }
    return null;
  };
  document.addEventListener('click', e => {
    close();
    if (!e.target.closest || e.target.closest(NOT_HERE) || !on()) return;
    const w = wordAt(e.clientX, e.clientY);
    if (!w) return;
    const tip = document.createElement('p');
    tip.id = 'wordtip'; tip.setAttribute('role', 'status'); tip.dataset.notr = ''; tip.dir = 'auto';
    tip.textContent = meaning(w.id, document.documentElement.lang);
    document.body.append(tip);
    const h = tip.offsetHeight, below = w.box.bottom + 8;
    tip.style.top = `${below + h > innerHeight - 8 ? Math.max(8, w.box.top - h - 8) : below}px`;
  });
  addEventListener('hashchange', close);
  addEventListener('scroll', close, { passive: true });
}
