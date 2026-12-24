// Shared by e2e/he.mjs and the Hebrew sweep of e2e/fixb.mjs: read a screen as text and keep what is wrong with it.
import { BANNED, badPlural } from '../tests/he-glossary.mjs';
import { englishLeft, loadedOpponents } from './helpers.mjs';
const isName = s => /^[\p{L}.'’ -]+ vs [\p{L}.'’ -]+(, \d{4})?$/u.test(s) || /^vs [\p{L}0-9_.-]+( \(\d+\))?$/u.test(s);

// what the screen shows right now: the lines of text (a line per text node), the English ones, the moves that are not isolated left-to-right
// runs in the page: the visible lines, the English ones, the moves inside Hebrew that are not isolated left-to-right
export const scanScreen = (cheap = false) => {
    const SKIP = '.board, .moves, .linemoves, #seq, #lm, svg, textarea, input, script, style, [data-notr], #lines, .cm-chessboard';
    const SAN = /(?<![\w-])(?:\d+\.{1,3}\s*|\.\.\.|…)?(?:O-O(?:-O)?[+#]?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)(?![\w])/g;
    const isolated = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (e.tagName === 'BDI' || /isolate|override|embed/.test(cs.unicodeBidi) && cs.direction === 'ltr' || e.getAttribute('dir') === 'ltr') return true; if (/^(P|DIV|LI|H\d|SMALL|BUTTON|A|SECTION)$/.test(e.tagName) && e.children.length === 0 && false) return false; } return false; };
    const lines = [], english = [], bare = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, el = n.parentElement; if (!el || el.closest(SKIP)) continue;
      if (!cheap) { const r = el.getBoundingClientRect(); if (r.width === 0 && r.height === 0) continue; if (getComputedStyle(el).visibility === 'hidden') continue; }
      const raw = n.nodeValue, s = raw.trim(); if (!s) continue;
      lines.push(s);
      const t = s.replace(/Chess\.com|Lichess/g, '').replace(SAN, '').replace(/\d+/g, '');
      if (/[A-Za-z]{3}/.test(t) && !/[֐-׿]/.test(s)) english.push(s);
      // a move inside Hebrew: the text node has Hebrew and the move is not between U+2066 and U+2069, or the node is a bare move whose container is not isolated
      const heb = /[֐-׿]/.test(raw);
      if (heb) { let m; SAN.lastIndex = 0; while ((m = SAN.exec(raw))) { const before = raw.slice(0, m.index), open = before.lastIndexOf('⁦'), close = before.lastIndexOf('⁩'); if (!(open > close)) bare.push(s.slice(0, 100) + '  <<' + m[0] + '>>'); } }
      else if (SAN.test(s) && !/^[\s\d.+−:%,·()\-–→/]*$/.test(s)) { SAN.lastIndex = 0; const par = el.closest('p,li,div,button,a,small,span.item,h2,h3') || el; if (/[֐-׿]/.test(par.textContent) && !isolated(el) && !raw.includes('⁦')) bare.push(s.slice(0, 100) + '  <<bare node>>'); }
    }
    return { lines, english, bare };
  };
// A Hebrew line whose own letters are all inside isolated pieces (spans, bdi, LRI runs) has nothing to take its direction from: it is
// laid out left to right. Two or more pieces then read in the wrong order; a lone piece in a block that is not flush right sits on the
// wrong side. -> those lines on the screen now (self-contained: runs in the page).
export const hebrewLtrLines = () => {
  const out = [];
  const isolated = e => e.tagName === 'BDI' || e.hasAttribute('dir') || /isolate|plaintext/.test(getComputedStyle(e).unicodeBidi);
  const inline = e => /^(inline|contents)$/.test(getComputedStyle(e).display);
  const word = s => /[\p{L}\p{N}]/u.test(s);
  for (const box of [document.body, ...document.body.querySelectorAll('*')]) {
    const cs = getComputedStyle(box);
    if (cs.unicodeBidi !== 'plaintext' || cs.textAlign === 'center' || !box.checkVisibility() || box.closest('svg, .board, .cm-chessboard')) continue;
    const flush = inline(box) || cs.textAlign === 'right' || cs.textAlign === 'end';   // an inline piece is placed by its line
    const paras = [], next = () => paras.push({ strong: '', text: '', pieces: 0 });
    next();
    const walk = (node, iso) => {
      for (const c of node.childNodes) {
        const p = paras[paras.length - 1];
        if (c.nodeType === 3) {
          p.text += c.nodeValue;
          if (iso) continue;
          const own = c.nodeValue.replace(/[⁦-⁨][^⁩]*⁩/g, '');
          p.pieces += (c.nodeValue.match(/[⁦-⁨]/g) || []).length + (word(own) ? 1 : 0);
          if (!p.strong) { const m = own.match(/[֐-׿]|[A-Za-z]/); if (m) p.strong = /[A-Za-z]/.test(m[0]) ? 'L' : 'R'; }
        } else if (c.nodeType === 1) {
          if (c.tagName === 'BR') next();
          else if (!c.checkVisibility() || c.tagName === 'svg') continue;
          else if (!inline(c)) next();
          else { const alone = !iso && isolated(c); if (alone && word(c.textContent)) p.pieces++; walk(c, iso || alone); }
        }
      }
    };
    walk(box, false);
    for (const p of paras) if (p.strong !== 'R' && /[֐-׿]/.test(p.text) && (p.pieces > 1 || !flush)) out.push(`${box.tagName.toLowerCase()}${box.id ? '#' + box.id : ''}.${String(box.className).trim().split(/\s+/).join('.')}: ${p.text.trim().slice(0, 70)}`);
  }
  return [...new Set(out)];
};
export async function readScreen(page, ign = []) {
  const names = [...ign, ...await loadedOpponents(page)];   // names are cut out of a line, the rest of it is still read
  return page.evaluate(scanScreen, false).then(r => ({ ...r, english: r.english.filter(s => !isName(s) && englishLeft(s.replace(/Chess\.com|Lichess/g, ''), names)) }));
}

// Passive watch for every Hebrew session of every e2e file (helpers.mjs launch() installs it when lang is 'he'): the page scans itself every two seconds
// and keeps the moves that are not isolated left-to-right, the banned words and the wrong plurals it has shown; close() collects them (see hePassive in run.mjs).
export const watchScript = () => `(() => { const scan = ${scanScreen.toString()}; window.__hewatch = { bare: {}, lines: {} }; setInterval(() => { try { const r = scan(true); for (const s of r.bare) window.__hewatch.bare[s] = 1; for (const l of r.lines) if (/[\u0590-\u05ff]/.test(l)) window.__hewatch.lines[l] = 1; } catch (e) { /* page is going */ } }, 2000); })();`;
export const checkWatched = w => { const out = []; for (const s of Object.keys(w.bare || {})) out.push('move not isolated: ' + s); for (const l of Object.keys(w.lines || {})) { const b = BANNED.find(([re]) => re.test(l)); if (b) out.push(`${b[1]}: ${l.slice(0, 100)}`); const p = badPlural(l); if (p) out.push(`plural ${p}: ${l.slice(0, 100)}`); } return out; };

// A collector: see(page, where) reads the screen; its maps hold the English left, the moves not isolated, the banned words and wrong plurals,
// the lines laid out left to right, and the lines (by screen).
export function collector(ign = []) {
  const by = new Map(), eng = new Map(), bares = new Map(), bad = new Map(), ltr = new Map();
  const add = (m, k, w) => (m.get(k) || m.set(k, new Set()).get(k)).add(w);
  const see = async (page, where) => {
    const r = await readScreen(page, ign);
    { const a = by.get(where) || by.set(where, []).get(where); for (const l of r.lines) if (/[֐-׿]/.test(l) && !a.includes(l)) a.push(l); }
    for (const s of r.english) add(eng, s, where);
    for (const s of r.bare) add(bares, s, where);
    for (const s of await page.evaluate(hebrewLtrLines)) add(ltr, s, where);
    for (const l of r.lines) { const b = BANNED.find(([re]) => re.test(l)); if (b) add(bad, `${b[1]}: ${l.slice(0, 100)}`, where); const p = badPlural(l); if (p) add(bad, `plural ${p}: ${l.slice(0, 100)}`, where); }
  };
  const fmt = m => [...m.entries()].map(([s, w]) => `${s}   <=  ${[...w].slice(0, 2).join(', ')}`);
  return { by, eng, bares, bad, ltr, see, fmt };
}
