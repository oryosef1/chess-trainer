// Thin wrapper over cm-chessboard: legal tap/drag moves with move dots, last-move and check highlights, arrows.
import { Chess } from '../lib/chess.js';
import { Chessboard, COLOR, INPUT_EVENT_TYPE } from '../lib/cm-chessboard-src/Chessboard.js';
import { Markers } from '../lib/cm-chessboard-src/extensions/markers/Markers.js';
import { Arrows, ARROW_TYPE } from '../lib/cm-chessboard-src/extensions/arrows/Arrows.js';
import { PromotionDialog } from '../lib/cm-chessboard-src/extensions/promotion-dialog/PromotionDialog.js';
import { RightClickAnnotator } from '../lib/cm-chessboard-src/extensions/right-click-annotator/RightClickAnnotator.js';

const MK = {
  last: { class: 'mk-last', slice: 'markerSquare' },
  sel: { class: 'mk-sel', slice: 'markerSquare' },
  dot: { class: 'mk-dot', slice: 'markerDot', position: 'above' },
  cap: { class: 'mk-cap', slice: 'markerCircle', position: 'above' },
  check: { class: 'mk-check', slice: 'markerCircleFilled' },
  hint: { class: 'mk-hint', slice: 'markerSquare' },
  zone: { class: 'mk-zone', slice: 'markerSquare' },
};
const ARROWS = {
  success: { class: 'ar-good' }, good: { class: 'ar-good' }, danger: { class: 'ar-bad' }, bad: { class: 'ar-bad' },
  warning: { class: 'ar-warn' }, info: { class: 'ar-info' },
};

// the look's piece glide (--glide, a plain number of ms), read when a board is created
const glideMs = () => { try { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--glide')); return v >= 0 ? v : 160; } catch (e) { return 160; } };

export class Board {
  constructor(el, { fen, orientation = 'w', onMove = null, coords = true } = {}) {
    this.chess = new Chess(fen); window.__tb = this; // lets the automated tests read the position
    this.el = el; this.orient = orientation;
    this.onMove = onMove;
    this.cb = new Chessboard(el, {
      position: this.chess.fen(), orientation: orientation === 'w' ? COLOR.white : COLOR.black,
      assetsUrl: './lib/cm-assets/',
      style: { cssClass: 'trainer', showCoordinates: coords && document.body.dataset.coords !== 'off', animationDuration: glideMs(), pieces: { file: `pieces/${document.body.dataset.pieces === 'standard' ? 'standard' : 'staunty'}.svg` } },
      extensions: [{ class: Markers, props: { autoMarkers: null } }, { class: Arrows }, { class: PromotionDialog }, { class: RightClickAnnotator }],
    });
    // right-click and drag draws your own arrows and circles (Shift: red, Alt: blue); a left click clears them
    this.onDown = e => { if (e.button === 0 && this.cb && this.cb.setAnnotations) try { this.cb.setAnnotations({}); } catch (err) { /* board gone */ } };
    el.addEventListener('mousedown', this.onDown);
    this.inputOn = false; this.busy = Promise.resolve(); this.want = null; this.snap = null; // want: the colour input is meant to be on for (kept while a position is only being viewed)
    this.showCheck();
  }
  fen() { return this.chess.fen(); }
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
  arrow(uci, kind = 'good') { if (uci) this.cb.addArrow(ARROWS[kind] || ARROW_TYPE.success, uci.slice(0, 2), uci.slice(2, 4)); }
  mark(sq, kind = 'hint') { this.cb.addMarker(MK[kind] || MK.hint, sq); }
  clearArrows() { this.cb.removeArrows(); }
  clearMarks(kind = 'hint') { this.cb.removeMarkers(MK[kind] || MK.hint); }
  lastMove(uci) {
    this.cb.removeMarkers(MK.last);
    if (!uci) return;
    this.cb.addMarker(MK.last, uci.slice(0, 2)); this.cb.addMarker(MK.last, uci.slice(2, 4));
  }
  showCheck() {
    this.cb.removeMarkers(MK.check);
    if (!this.chess.inCheck()) return;
    for (const row of this.chess.board()) for (const p of row) if (p && p.type === 'k' && p.color === this.chess.turn()) this.cb.addMarker(MK.check, p.square);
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
  async unview() {
    const sn = this.snap; if (!sn) return;
    this.snap = null;
    this.cb.removeArrows(); this.cb.removeMarkers();
    await this.cb.setPosition(this.chess.fen(), false);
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
        this.cb.addMarker(MK.sel, ev.squareFrom);
        for (const m of this.chess.moves({ square: ev.squareFrom, verbose: true })) this.cb.addMarker(m.captured ? MK.cap : MK.dot, m.to);
      }
      return ok;
    }
    if (ev.type === INPUT_EVENT_TYPE.moveInputCanceled) { this.clearSelection(); return true; }
    if (ev.type === INPUT_EVENT_TYPE.validateMoveInput) {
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
        const mv = this.chess.move({ from: ev.squareFrom, to: ev.squareTo, promotion: piece || 'q' });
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
  destroy() { this.el.removeEventListener('mousedown', this.onDown); try { this.cb.destroy(); } catch (e) { /* ignore */ } }
}
