// Thin wrapper over cm-chessboard: legal tap/drag moves with move dots, last-move and check highlights, arrows.
import { Chess } from '../lib/chess.js';
import { Chessboard, COLOR, INPUT_EVENT_TYPE } from '../lib/cm-chessboard-src/Chessboard.js';
import { Markers } from '../lib/cm-chessboard-src/extensions/markers/Markers.js';
import { Arrows, ARROW_TYPE } from '../lib/cm-chessboard-src/extensions/arrows/Arrows.js';
import { PromotionDialog } from '../lib/cm-chessboard-src/extensions/promotion-dialog/PromotionDialog.js';
import { RightClickAnnotator } from '../lib/cm-chessboard-src/extensions/right-click-annotator/RightClickAnnotator.js';
import { resolveSet, coordColours, darkSet, paleSet, pieceFile, SHAPES } from './looks.js';

// the marks' sprites: round (lib/cm-assets/extensions/markers/marks.svg: dots, rings that take an outline, the check disc), pixel (square dots,
// square rings, a stepped check and arrowheads) or brush (round marks, a rough hand-drawn arrowhead for Chalkboard and Ink Wash), by the set's --mk-shape
const SPRITES = { round: ['extensions/markers/marks.svg', 'extensions/arrows/heads.svg'], pixel: ['extensions/markers/marks-px.svg', 'extensions/arrows/heads-px.svg'],
  brush: ['extensions/markers/marks.svg', 'extensions/arrows/heads-brush.svg'] };
const shapeOf = el => { const v = cssVar(el, '--mk-shape'); return SPRITES[v] ? v : 'round'; };
// the marks' and arrowheads' sprites are inlined too, like the pieces' (ensureSprite, ids prefixed per file: "ct-x-marks-px-markerDot"): as files
// (assetsCache off) every new mark or arrowhead <use> fetched its file again on each tap or move. A shape swap only switches the prefix.
const markPrefix = file => 'ct-x-' + file.replace(/^.*\//, '').replace(/\.svg$/, '').replace(/[^a-z0-9-]/gi, '') + '-';
const markProps = shape => SPRITES[shape].map(f => ({ sprite: f, inline: ensureSprite(f, markPrefix(f)) }));
const cssVar = (el, n) => { try { return getComputedStyle(el).getPropertyValue(n).trim(); } catch (e) { return ''; } };
// arrows drawn at the set's width (--ar-w, x cm-chessboard's) and dashes (--ar-dash: dash and gap lengths in widths, uneven for chalk or a dry brush),
// with the set's outline (--ar-halo-w, in widths; --mk-halo) and, on a busy board, a rim outside it (--ar-rim, a colour or none):
// the same line and head again under the arrow, wider on each side (real geometry, so it shows in every browser), read once per redraw
class MarkArrows extends Arrows {
  onRedrawBoard() {
    const svg = this.chessboard.view && this.chessboard.view.svg, v = n => svg ? cssVar(svg, n) : '';
    this.k = parseFloat(v('--ar-w')) || 1; this.halo = parseFloat(v('--ar-halo-w')) || 0; this.px = v('--mk-shape') === 'pixel'; this.rim = /^#/.test(v('--ar-rim'));
    const d = v('--ar-dash').split(/\s+/).map(Number); this.dash = d.length >= 2 && d.every(x => x > 0) ? d : null;
    super.onRedrawBoard();
  }
  drawArrow(arrow, index) {
    super.drawArrow(arrow, index);
    const g = this.arrowGroup.lastChild, line = g && g.querySelector('.arrow-line'), head = g && g.querySelector('marker'); if (!line || !head) return;
    const w = parseFloat(line.getAttribute('stroke-width')) * (this.k || 1);
    if (!(w > 0)) return; // a board not laid out yet (0 wide): drawn again at its first resize
    line.setAttribute('stroke-width', w + 'px');
    if (this.dash) line.setAttribute('stroke-dasharray', this.dash.map(x => x * w).join(' '));
    if (!(this.halo > 0)) return;
    const h = this.halo * w;
    // one outline layer e wide: the line again, wider by e on each side, and its head (the marker scaled back to the arrow's size, as markers
    // scale with the wider line) with a stroke of 2e; drawn just under the arrow, so a rim added first ends up under the outline
    const layer = (cls, e) => {
      const hw = w + 2 * e, hm = head.cloneNode(true), hl = line.cloneNode(false);
      hm.id = `${head.id}-${cls}`; hm.setAttribute('class', cls + '-head');
      for (const a of ['markerWidth', 'markerHeight']) hm.setAttribute(a, String(this.props.headSize * w / hw));
      hm.setAttribute('stroke-width', String(2 * e * 40 / (this.props.headSize * w))); hm.setAttribute('stroke-linejoin', this.px ? 'miter' : 'round');
      head.parentNode.appendChild(hm);
      hl.setAttribute('class', cls); hl.setAttribute('stroke-width', hw + 'px'); hl.setAttribute('marker-end', `url(#${hm.id})`);
      g.insertBefore(hl, line);
    };
    if (this.rim) layer('arrow-rim', 2 * h);
    layer('arrow-halo', h);
  }
}
// the marks' colours, opacities and styles are the board's set's tokens (css: [data-marks=<id>], docs/specs/2026-12-17-looks.md "Board marks");
// last move: two markers, from and to, both also .mk-last
const MK = {
  from: { class: 'mk-last mk-from', slice: 'markerSquare' },
  to: { class: 'mk-last mk-to', slice: 'markerSquare' },
  sel: { class: 'mk-sel', slice: 'markerSquare' },
  dot: { class: 'mk-dot', slice: 'markerDot', position: 'above' },
  cap: { class: 'mk-cap', slice: 'markerCircle', position: 'above' },
  check: { class: 'mk-check', slice: 'markerCircleFilled' },
  hint: { class: 'mk-hint', slice: 'markerSquare' },
  zone: { class: 'mk-zone', slice: 'markerSquare' },
  unsure: { class: 'mk-unsure', slice: 'markerSquare' }, // a square read from a photo that may be wrong (js/setupview.js)
  key: { class: 'mk-key', slice: 'markerSquare' }, // the endgame lessons' squares: their words say blue, so blue on every set
};
const ARROWS = {
  success: { class: 'ar-good' }, good: { class: 'ar-good' }, danger: { class: 'ar-bad' }, bad: { class: 'ar-bad' },
  warning: { class: 'ar-warn' }, info: { class: 'ar-info' },
};

// the look's piece glide (--glide, a plain number of ms), read when a board is created
const glideMs = () => { try { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--glide')); return v >= 0 ? v : 160; } catch (e) { return 160; } };

// ---- the board and piece set (our own art): img/sets/sets.json lists the sets; a set with a board image shows it under transparent squares,
// one without (Study) fills the squares with its colours, Classic is the old pieces on the PREF.board colours (body bt-*).
// Every board follows the app's set (body data-set = PREF.set, the look's own resolved by html data-look) unless it is given its own (opts.set).
const SETS = new Map(); // id -> { id, name, board, light, dark, pixel }
const LIVE = new Set(); // the boards on screen, restyled at once when the set or the look changes
export const setsReady = fetch(new URL('../img/sets/sets.json', import.meta.url)).then(r => r.json()).then(list => { for (const s of list) SETS.set(s.id, s); restyleBoards(); return list; }).catch(() => []);
export const setList = () => [...SETS.values()];
// pref: 'look' | 'classic' | a set id -> what a board draws
function artOf(pref, shape = 'classic') {
  const id = resolveSet(pref, document.documentElement.dataset.look, SETS.size ? [...SETS.keys()] : null);
  return { id, own: pref === 'look', file: pieceFile(id, shape), s: SETS.get(id) || null };
}
// the sprite of a set in a shape, inlined (once), for the Settings chips: -> the id prefix ("ct-neon-classic-"); the page then has #ct-neon-classic-wk ...
export const inlinePieces = (id, shape) => ensureSprite(pieceFile(id, shape));
// -> a promise that is done when that sprite is in the page (the Settings chips draw a placeholder until then, never an empty box)
export const piecesReady = (id, shape) => { ensureSprite(pieceFile(id, shape)); return INLINED.get(pieceFile(id, shape)) || Promise.resolve(); };
export const piecesInlined = (id, shape) => { const w = document.getElementById(spritePrefix(pieceFile(id, shape)) + 'sprite'); return !!(w && w.querySelector('svg')); };
// Flip (the top bar's, F): the app says whether its boards are turned from their screen's own orientation (a new board of the same
// drill session comes turned too); a board made with noFlip (the analysis board, which turns itself) never is
let flippedNow = () => false;
export const flipHook = f => { flippedNow = f; };
export function restyleBoards() { for (const b of LIVE) if (b.el.isConnected && b.cb) b.restyle(); else LIVE.delete(b); }
// any change that can change a board's tokens without a call to restyleBoards (the system's light or dark, the look, the mode, the skin, the app's
// set): the boards re-read them (marks drawn from js read them once per redraw: arrow width, dashes, outline, shapes), once per frame
let restyleQueued = false;
const restyleSoon = () => { if (restyleQueued) return; restyleQueued = true; requestAnimationFrame(() => { restyleQueued = false; restyleBoards(); }); };
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', restyleSoon); } catch (e) { /* old browser */ }
try {
  new MutationObserver(restyleSoon).observe(document.documentElement, { attributes: true, attributeFilter: ['data-look', 'data-theme', 'data-skin'] });
  const watchBody = () => new MutationObserver(restyleSoon).observe(document.body, { attributes: true, attributeFilter: ['data-set', 'data-shape'] });
  if (document.body) watchBody(); else addEventListener('DOMContentLoaded', watchBody);
} catch (e) { /* no DOM (node) */ }
// The pieces' sprites, inlined into the page once per set, every id prefixed with the set ("ct-neon-wk"), so a piece is <use href="#ct-neon-wk">
// (and the marks' sprites, once per file, with markPrefix).
// As an external file (assetsCache off) every new piece element re-resolved the file and its embedded images, and the pieces flickered on each
// move (decided 2026-12-18). Prefixed ids let two sets live on one page. -> the prefix for `file` ("pieces/neon.svg" -> "ct-neon-").
const INLINED = new Map();
export const spritePrefix = file => 'ct-' + file.replace(/^.*\//, '').replace(/\.svg$/, '').replace(/[^a-z0-9-]/gi, '') + '-';
function ensureSprite(file, prefix = spritePrefix(file)) {
  if (!INLINED.has(file)) {
    const wrap = document.createElement('div'); wrap.id = prefix + 'sprite'; wrap.setAttribute('aria-hidden', 'true');
    wrap.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.appendChild(wrap);
    INLINED.set(file, fetch(new URL('../lib/cm-assets/' + file, import.meta.url)).then(r => r.ok ? r.text() : Promise.reject(r.status)).then(txt => {
      wrap.innerHTML = txt.replace(/^<\?xml[^>]*>\s*/, '').replace(/\bid="([^"]+)"/g, `id="${prefix}$1"`).replace(/((?:xlink:)?href)="#([^"]+)"/g, `$1="#${prefix}$2"`);
    }).catch(() => { INLINED.delete(file); wrap.remove(); }));
  }
  return prefix;
}

export class Board {
  // set: this board's own set (an id, 'classic' or 'look'); none = the app's set, followed when it changes
  constructor(el, { fen, orientation = 'w', onMove = null, coords = true, set = null, shape = null, noFlip = false } = {}) {
    this.chess = new Chess(fen); window.__tb = this; // lets the automated tests read the position
    if (!noFlip && flippedNow()) orientation = orientation === 'w' ? 'b' : 'w';
    this.el = el; this.orient = orientation;
    this.onMove = onMove;
    this.ownSet = set; this.ownShape = SHAPES.includes(shape) ? shape : null; this.art = artOf(this.setPref(), this.shapePref());
    el.dataset.marks = this.art.id; // the set's mark tokens reach the svg and the review's label layer before the first draw
    this.shape = shapeOf(el);
    // assetsCache off; the pieces, the marks and the arrowheads use inlined sprites (ensureSprite): no flicker, no fetch on moves and taps
    const [mkP, arP] = markProps(this.shape);
    this.cb = new Chessboard(el, {
      position: this.chess.fen(), orientation: orientation === 'w' ? COLOR.white : COLOR.black,
      assetsUrl: './lib/cm-assets/', assetsCache: false,
      style: { cssClass: 'trainer', showCoordinates: coords && document.body.dataset.coords !== 'off', animationDuration: glideMs(), pieces: { file: this.art.file, inline: ensureSprite(this.art.file) } },
      extensions: [{ class: Markers, props: { autoMarkers: null, ...mkP } }, { class: MarkArrows, props: { ...arP } }, { class: PromotionDialog }, { class: RightClickAnnotator }],
    });
    this.paintSet(); LIVE.add(this);
    // right-click and drag draws your own arrows and circles (plain, Shift, Alt, Shift+Alt: the set's --rc-ok, --rc-bad, --rc-info, --rc-warn); a left click clears them
    this.onDown = e => { if (e.button === 0 && this.cb && this.cb.setAnnotations) try { this.cb.setAnnotations({}); } catch (err) { /* board gone */ } };
    el.addEventListener('mousedown', this.onDown);
    // a finger or the mouse held on the board (a drag): the board is never turned under it
    this.held = false; this.onHold = () => { this.held = true; }; this.onFree = () => { this.held = false; };
    el.addEventListener('pointerdown', this.onHold); window.addEventListener('pointerup', this.onFree); window.addEventListener('pointercancel', this.onFree);
    this.inputOn = false; this.busy = Promise.resolve(); this.want = null; this.snap = null; // want: the colour input is meant to be on for (kept while a position is only being viewed)
    this.showCheck();
  }
  fen() { return this.chess.fen(); }
  setPref() { return this.ownSet || document.body.dataset.set || 'look'; }
  shapePref() { return this.ownShape || document.body.dataset.shape || 'classic'; }
  // the set's look on the board's svg: classes (set-img: a board image under transparent squares, set-flat: the set's square colours,
  // set-classic: the bt-* colours, set-px: pixelated, set-own: the look's own set, set-dark: both squares dark), the board image, the colours for squares and coordinates;
  // data-marks on the container: the set's board marks (colours, outline, glow, width, dashes, round or pixel shapes)
  paintSet() {
    const svg = this.cb && this.cb.view && this.cb.view.svg; if (!svg) return;
    const { id, own, s } = this.art, cl = svg.classList;
    this.el.dataset.marks = id;
    const shape = shapeOf(this.el), mk = this.cb.getExtension(Markers), ar = this.cb.getExtension(Arrows);
    if (shape !== this.shape) { this.shape = shape; const [mkP, arP] = markProps(shape); if (mk) Object.assign(mk.props, mkP); if (ar) Object.assign(ar.props, arP); }
    if (mk) mk.onRedrawBoard(); if (ar) ar.onRedrawBoard();
    cl.toggle('set-classic', id === 'classic'); cl.toggle('set-img', !!(s && s.board)); cl.toggle('set-flat', !!(s && !s.board));
    cl.toggle('set-px', !!(s && s.pixel)); cl.toggle('set-own', own); cl.toggle('set-dark', !!(s && darkSet(s.light))); cl.toggle('set-pale', !!(s && paleSet(s.light)));
    svg.dataset.set = id;
    svg.style.backgroundImage = s && s.board ? `url("img/boards/${id}.webp")` : '';
    if (s) { const c = coordColours(s.light, s.dark); svg.style.setProperty('--set-l', s.light); svg.style.setProperty('--set-d', s.dark); svg.style.setProperty('--co-l', c.onLight); svg.style.setProperty('--co-d', c.onDark); }
    else for (const k of ['--set-l', '--set-d', '--co-l', '--co-d']) svg.style.removeProperty(k);
  }
  // the app's set or the look changed (or sets.json arrived): the same board, its pieces redrawn from the new sprite
  restyle() {
    const was = this.art.file; this.art = artOf(this.setPref(), this.shapePref());
    this.cb.props.style.pieces.file = this.art.file; this.cb.props.style.pieces.inline = ensureSprite(this.art.file); this.paintSet();
    if (this.art.file !== was) this.cb.view.redrawPieces();
  }
  // busy: the move or position that is still being drawn; view() and the move browser wait for it
  set(fen, animate = true) {
    const run = (async () => {
      this.chess.load(fen);
      this.clear();
      await this.cb.setPosition(fen, animate);
      this.showCheck();
    })();
    this.busy = run.catch(() => {}); return run;
  }
  clear() { this.cb.removeArrows(); this.cb.removeMarkers(); }
  // an open promotion dialog is put away (the screen is moving to another position)
  closePromotion() { const d = this.cb.getExtension(PromotionDialog); if (d && d.isPromotionDialogShown()) d.setDisplayState('hidden'); }
  arrow(uci, kind = 'good') { if (uci) this.cb.addArrow(ARROWS[kind] || ARROW_TYPE.success, uci.slice(0, 2), uci.slice(2, 4)); }
  mark(sq, kind = 'hint') { this.cb.addMarker(MK[kind] || MK.hint, sq); }
  clearArrows() { this.cb.removeArrows(); }
  clearMarks(kind = 'hint') { this.cb.removeMarkers(MK[kind] || MK.hint); }
  lastMove(uci) {
    this.cb.removeMarkers(MK.from); this.cb.removeMarkers(MK.to);
    if (!uci) return;
    this.cb.addMarker(MK.from, uci.slice(0, 2)); this.cb.addMarker(MK.to, uci.slice(2, 4));
  }
  showCheck() {
    this.cb.removeMarkers(MK.check);
    if (!this.chess.inCheck()) return;
    for (const row of this.chess.board()) for (const p of row) if (p && p.type === 'k' && p.color === this.chess.turn()) this.cb.addMarker(MK.check, p.square);
  }
  // the dragged piece is drawn outside the board (on <body>): it takes this board's --mk-ghost filter and, for a pixel set, pixelated pieces
  ghost() {
    const b = document.body.style;
    b.setProperty('--mk-ghost-now', cssVar(this.el, '--mk-ghost') || 'none');
    b.setProperty('--mk-ghost-ir', this.art.s && this.art.s.pixel ? 'pixelated' : 'auto');
  }
  clearSelection() { this.cb.removeMarkers(MK.sel); this.cb.removeMarkers(MK.dot); this.cb.removeMarkers(MK.cap); }
  // Tap a square (for questions like "which piece is in danger?"). Returns a function that stops listening.
  onTap(cb) {
    const h = e => {
      const svg = this.el.querySelector('svg'); if (!svg) return;
      const r = svg.getBoundingClientRect();
      let f = Math.floor((e.clientX - r.left) / (r.width / 8)), k = 7 - Math.floor((e.clientY - r.top) / (r.height / 8));
      if (f < 0 || f > 7 || k < 0 || k > 7) return;
      if (this.orient === 'b') { f = 7 - f; k = 7 - k; }
      cb('abcdefgh'[f] + (k + 1));
    };
    this.el.addEventListener('click', h);
    return () => this.el.removeEventListener('click', h);
  }
  // Look at another position, read-only: input is off, the live position, marks and arrows are kept for unview().
  async view(fen, lastUci = null, animate = true) {
    await this.busy;
    if (!this.snap) {
      this.snap = { fen: this.chess.fen(), markers: this.cb.getMarkers(), arrows: this.cb.getArrows() };
      if (this.inputOn) { this.cb.disableMoveInput(); this.inputOn = false; } this.clearSelection();
    }
    this.cb.removeArrows(); this.cb.removeMarkers();
    this.lastMove(lastUci);
    await this.cb.setPosition(fen, animate);
  }
  get viewing() { return !!this.snap; }
  // animate: the live position glides back in like any step (▶ onto the last move used to just appear: fixed 2026-12-20)
  async unview(animate = true) {
    const sn = this.snap; if (!sn) return;
    this.snap = null;
    this.cb.removeArrows(); this.cb.removeMarkers();
    await this.cb.setPosition(this.chess.fen(), animate);
    for (const m of sn.markers) this.cb.addMarker(m.type, m.square);
    for (const a of sn.arrows) this.cb.addArrow(a.type, a.from, a.to);
    this.showCheck();
    if (this.want != null) this.enable(this.want === 'any' ? null : this.want);
  }
  enable(color) {
    this.want = color == null ? 'any' : color;
    if (this.snap) return; // viewing: input comes back with unview()
    if (this.inputOn) this.cb.disableMoveInput();
    this.inputOn = true;
    this.cb.enableMoveInput(ev => this.handle(ev), color == null ? undefined : color === 'w' ? COLOR.white : COLOR.black);
  }
  disable() { this.want = null; if (this.inputOn) { this.cb.disableMoveInput(); this.inputOn = false; } this.clearSelection(); }
  handle(ev) {
    if (ev.type === INPUT_EVENT_TYPE.moveInputStarted) {
      const p = this.chess.get(ev.squareFrom);
      const ok = !!p && p.color === this.chess.turn();
      this.clearSelection();
      if (ok) {
        this.ghost();
        this.cb.addMarker(MK.sel, ev.squareFrom);
        for (const m of this.chess.moves({ square: ev.squareFrom, verbose: true })) this.cb.addMarker(m.captured ? MK.cap : MK.dot, m.to);
      }
      return ok;
    }
    if (ev.type === INPUT_EVENT_TYPE.moveInputCanceled) { this.clearSelection(); return true; }
    if (ev.type === INPUT_EVENT_TYPE.validateMoveInput) {
      if (this.noDrop) { this.noDrop = false; this.clearSelection(); return false; } // a flick of a finger the screen read as a swipe: the piece is not dropped (the review)
      let moves = this.chess.moves({ square: ev.squareFrom, verbose: true }).filter(m => m.to === ev.squareTo);
      // king onto his own rook = castle that side (the way Chess.com allows it)
      const from = this.chess.get(ev.squareFrom), to = this.chess.get(ev.squareTo);
      if (!moves.length && from && from.type === 'k' && to && to.type === 'r' && to.color === from.color) {
        const side = ev.squareTo[0] > ev.squareFrom[0] ? 'k' : 'q';
        moves = this.chess.moves({ square: ev.squareFrom, verbose: true }).filter(m => m.flags.includes(side));
        if (moves.length) ev = { ...ev, squareTo: moves[0].to };
      }
      if (!moves.length) { this.clearSelection(); return false; }
      this.clearSelection();
      const promo = moves.find(m => m.promotion);
      const finish = piece => {
        let mv; // (the position may have been changed under an open promotion dialog: then the move is dropped)
        try { mv = this.chess.move({ from: ev.squareFrom, to: ev.squareTo, promotion: piece || 'q' }); } catch (e) { this.cb.setPosition(this.chess.fen(), false); return; }
        this.busy = Promise.resolve(this.cb.setPosition(this.chess.fen(), true)).catch(() => {});
        this.lastMove(mv.lan); this.showCheck();
        if (this.onMove) this.onMove(mv.lan, mv.san, mv);
      };
      if (promo && this.cb.showPromotionDialog) {
        this.cb.showPromotionDialog(ev.squareTo, this.chess.turn() === 'w' ? COLOR.white : COLOR.black, r => {
          if (r && r.piece) finish(r.piece.charAt(1)); else this.cb.setPosition(this.chess.fen(), false);
        });
        return true;
      }
      setTimeout(() => finish('q'), 0);
      return true;
    }
    return true;
  }
  play(uci, animate = true) {
    let mv = null;
    try { mv = this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { return Promise.resolve(null); }
    const run = (async () => {
      await this.cb.setPosition(this.chess.fen(), animate);
      this.lastMove(mv.lan); this.showCheck();
      return mv;
    })();
    this.busy = run.catch(() => {}); return run;
  }
  // Turn the board (coordinates, pieces, arrows and marks redrawn by cm-chessboard). Never during a drag; a half-made tap move is dropped
  // and his input comes back as it was. -> true when it turned
  async flip() {
    if (this.held || this.turning || !this.cb || this.cb.boardTurning) return false;
    this.turning = true;
    const on = this.inputOn, want = this.want;
    if (on) { this.cb.disableMoveInput(); this.inputOn = false; }
    this.clearSelection();
    this.orient = this.orient === 'w' ? 'b' : 'w';
    try { await this.cb.setOrientation(this.orient === 'w' ? COLOR.white : COLOR.black, false); } finally { this.turning = false; }
    if (on && want != null) this.enable(want === 'any' ? null : want);
    return true;
  }
  destroy() { LIVE.delete(this); this.el.removeEventListener('mousedown', this.onDown); this.el.removeEventListener('pointerdown', this.onHold); window.removeEventListener('pointerup', this.onFree); window.removeEventListener('pointercancel', this.onFree); try { this.cb.destroy(); } catch (e) { /* ignore */ } }
}
