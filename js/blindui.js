// See it blind: the screens (docs/specs/2026-12-19-visualise.md). The questions, levels, scores and the move picker's logic are js/blind.js
// (pure); the words are js/blindtext.js. This file draws them and holds a round's state. app.js gives it what it needs (makeSeeUI(env)):
// the store (S), the shell (topbar, resultScreen, go, enterSession, cleanup, sfx, addXP, saveMeta), a board, and the opening trees' lines.
import { Chess } from '../lib/chess.js';
import * as B from './blind.js';
import { T } from './blindtext.js';
import { trNow } from './i18n.js';

const EMPTY_FEN = null, START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';   // a peek with no position shows the empty board
const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
// on a button the name is capitalised: a lower-case name alone is a placeholder the translator leaves in English (js/i18n.js), a capitalised one is a word with its own Hebrew
const CAP = Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [k, v[0].toUpperCase() + v.slice(1)]));
const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function makeSeeUI(env) {
  const { S, view, $, esc } = env;
  const alive = sid => sid === env.sid();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const bdi = x => `<bdi dir="ltr" data-notr>${esc(x)}</bdi>`;
  const dev = f => { if (window.__ct) f(window.__ct); };   // dev only: the e2e reads what the screen is asking
  const state = () => B.seeState(S.meta);
  const save = see => { S.meta.see = see; env.saveMeta(); };

  /* ---------- the words on the buttons ---------- */
  const pieceHtml = code => `${env.pi(code)}<span>${esc(T.coloured(code[0], CAP[code[1]]))}</span>`;
  function optLabel(o) {
    if (o === 'yes') return esc(T.yes); if (o === 'no') return esc(T.no); if (o === 'light') return esc(T.light); if (o === 'dark') return esc(T.dark);
    if (o === 'never') return esc(T.never); if (o === 'empty') return esc(T.empty);
    if (typeof o === 'number') return String(o);
    if (/^[wb][pnbrqk]@[a-h][1-8]$/.test(o)) return `${env.pi(o.slice(0, 2))}<span>${esc(T.pieceOn(CAP[o[1]], o.slice(3)))}</span>`;
    if (/^[wb][pnbrqk]$/.test(o)) return pieceHtml(o);
    return bdi(o);   // a square
  }
  function questionText(q) {
    const a = q.args || {}, k = q.kind, A = T.ask;
    if (k === 'knon') return a.line === 'file' ? A.knonFile(a.from, a.at) : A.knonRank(a.from, a.at);
    return A[k](...(k === 'colour' || k === 'on' || k === 'take' ? [a.sq] : k === 'check' ? [a.side] : k === 'count' ? [a.color] : k === 'attacked' ? [a.sq, a.by] : k === 'kntwo' ? [a.from] : [a.a, a.b]));
  }
  function answerText(q) {
    const v = q.answer, W = T.answer;
    if (v === 'yes') return W.yes; if (v === 'no') return W.no; if (v === 'never') return W.never; if (v === 'light') return W.light; if (v === 'dark') return W.dark; if (v === 'empty') return W.empty;
    if (/^[wb][pnbrqk]@/.test(String(v))) return W.pieceOn(NAMES[v[1]], v.slice(3));
    if (/^[wb][pnbrqk]$/.test(String(v))) return W.piece(NAMES[v[1]]);
    return W.val(v);
  }

  /* ---------- a round's state ---------- */
  function newRound(drill, total) {
    const st = state(), d = st.d[drill];
    return { drill, sid: env.sid(), level: d.lvl, total, i: 0, right: 0, score: 0, streak: d.streak, peeks: 0, illegals: 0, qPeeks: 0, qIll: 0, misses: [], t0: Date.now(), qStart: Date.now(), peekFen: null, peekOrient: 'w', clock: null };
  }
  const head = s => {
    const c = $('.topbar .cnt'); if (c) c.textContent = `${Math.min(s.i + 1, s.total)} / ${s.total} · ${mmss(Date.now() - s.t0)}`;
    const p = $('.topbar .progress i'); if (p) p.style.width = Math.round(s.i / s.total * 100) + '%';
  };
  const startClock = s => { s.clock = setInterval(() => { if (!alive(s.sid)) return clearInterval(s.clock); head(s); }, 500); };
  // one answer: the points, the streak, what was missed
  function record(s, q, ok, secs, par) {
    s.score += B.scoreAnswer({ ok, secs, par, streak: s.streak, peeks: s.qPeeks, illegals: s.qIll });
    s.peeks += s.qPeeks; s.illegals += s.qIll; s.qPeeks = 0; s.qIll = 0;
    if (ok) { s.right++; s.streak++; } else { s.streak = 0; if (q) s.misses.push(q); }
  }

  /* ---------- the card ---------- */
  function card(s, { prompt = '', extra = '', opts = true, pick = false, level = true, side = '' } = {}) {
    const lv = level ? `<p class="seelevel"><span class="tag">${esc(T.level(s.level))}</span> <span class="tag${s.streak ? ' win' : ''}">${esc(T.streak(s.streak))}</span></p>` : '';
    view.innerHTML = `${env.topbar(T.names[s.drill], { sub: T.level(s.level), cnt: '…', pct: s.i / s.total * 100, close: 'tr-see' })}
      <section class="seecard${env.motion.on() ? ' seein' : ''}${side ? ' seetwo' : ''}" data-drill="${s.drill}">${lv}<p class="prompt seeprompt" id="prompt">${prompt}</p>${side ? `<aside class="seeside">${side}</aside>` : ''}<div class="seex" id="seex">${extra}</div>
      <p class="msg" id="msg" aria-live="polite"></p>${opts ? '<div class="seeopts" id="seeopts"></div>' : ''}${pick ? pickerHtml() : ''}<p class="note soft seenote" id="seenote">${esc(T.peekCost(B.PEEK_COST))}</p></section>
      <div class="row" id="act"></div>`;
    head(s);
  }
  const setAct = html => { $('#act').innerHTML = html; };
  const say = (text, cls = '') => { const m = $('#msg'); if (m) { m.className = 'msg ' + cls; m.textContent = text; } };
  const peekBtn = () => `<button type="button" class="alt" id="peek">${esc(T.peek)}</button>`;
  function wirePeek(s) { const b = $('#peek'); if (b) b.onclick = () => peek(s); }

  // the board for 2 s, at a cost (the true position; an empty board where there is none)
  function peek(s) {
    if (document.getElementById('peekov')) return;
    s.qPeeks++; const n = $('#seenote'); if (n) n.textContent = T.peeked(B.PEEK_COST * s.qPeeks);
    const ov = document.createElement('div'); ov.id = 'peekov'; ov.className = 'peekov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', T.boardNow);
    ov.innerHTML = `<div class="peekbox"><div class="board" id="peekb"></div><p class="soft">${esc(T.boardNow)}</p></div>`;
    document.body.appendChild(ov);
    const b = new env.Board($('#peekb'), { fen: s.peekFen || START_FEN, orientation: s.peekOrient || 'w', coords: true });
    if (!s.peekFen) { try { b.cb.setPosition('8/8/8/8/8/8/8/8', false); } catch (e) { /* the start position stays */ } }   // no position to show: the empty board
    const close = () => { if (!ov.isConnected) return; try { b.destroy(); } catch (e) { /* gone */ } ov.remove(); };
    ov.onclick = close; setTimeout(close, B.PEEK_MS);
  }

  /* ---------- answering by a button ---------- */
  function choose(s, q) {
    return new Promise(resolve => {
      const wrap = $('#seeopts'); wrap.dataset.n = q.opts.length; wrap.dataset.kind = q.kind;
      wrap.innerHTML = q.opts.map(o => `<button type="button" class="alt seeopt" data-v="${esc(o)}">${optLabel(o)}</button>`).join('');
      s.qStart = Date.now(); setAct(peekBtn()); wirePeek(s); dev(c => { c.seeNow = { kind: 'choose', answer: String(q.answer), opts: q.opts.map(String) }; });
      wrap.onclick = e => {
        const b = e.target.closest('.seeopt'); if (!b || b.disabled || !alive(s.sid)) return;
        const ok = B.isRight(q, b.dataset.v), secs = (Date.now() - s.qStart) / 1000;
        for (const x of wrap.querySelectorAll('.seeopt')) { x.disabled = true; if (B.isRight(q, x.dataset.v)) x.classList.add('good'); }
        if (!ok) b.classList.add('bad');
        ok ? env.sfx.good() : env.sfx.bad();
        resolve({ ok, secs, v: b.dataset.v });
      };
    });
  }
  // after an answer: right goes on by itself, wrong waits so he can read the answer
  async function afterAnswer(s, q, ok) {
    if (ok) { say(T.right, 'ok'); await sleep(450); return; }
    $('#msg').className = 'msg bad'; $('#msg').innerHTML = `<span>${esc(T.notQuite)}</span> <span>${esc(answerText(q))}</span>`;
    await waitNext(s, T.next);
  }
  function waitNext(s, label = T.next) {
    return new Promise(res => { setAct(`<button type="button" id="nx">${esc(label)}</button>`); $('#nx').onclick = () => res(); });
  }

  /* ---------- the move picker ---------- */
  function pickerHtml() {
    const k = (key, cls = '', label = key) => `<button type="button" class="pkkey ${cls}" data-k="${esc(key)}">${esc(label)}</button>`;
    return `<div class="picker" id="picker">
      <div class="pkrow"><input id="sanin" class="pkin" type="text" inputmode="none" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" dir="ltr" maxlength="10" placeholder="${esc(trNow(T.typeMove))}" aria-label="${esc(trNow(T.typeMove))}">
        <button type="button" class="pkkey alt pkback" data-k="back" aria-label="${esc(trNow(T.back))}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 5H9l-6 7 6 7h11z"/><path d="M13 9l4 6M17 9l-4 6"/></svg></button><button type="button" class="pkkey alt pkclear" data-k="clear">${esc(T.clear)}</button></div>
      <div class="pkkeys pieces">${B.PIECES.map(p => k(p, 'alt')).join('')}${k('x', 'alt')}</div>
      <div class="pkkeys files">${[...B.FILES].map(f => k(f, 'alt')).join('')}</div>
      <div class="pkkeys ranks">${[1, 2, 3, 4, 5, 6, 7, 8].map(r => k(String(r), 'alt')).join('')}</div>
      <div class="pkkeys more">${k('O-O', 'alt')}${k('O-O-O', 'alt')}${['=Q', '=R', '=B', '=N'].map(p => k(p, 'alt')).join('')}</div></div>`;
  }
  // ask for a move on the position of `chess`: resolves { move } for a legal move, { gave: true } for Give up, { many: true } after `maxIll` illegal ones
  function askMove(s, { chess, getFen, giveLabel = '', maxIll = Infinity, orient = 'w', expect = '' }) {
    return new Promise(resolve => {
      s.peekFen = null; s.peekOrient = orient;
      dev(c => { c.seeNow = { kind: 'move', fen: chess.fen(), expect, legal: chess.moves() }; });
      const input = $('#sanin'), setV = v => { input.value = v; };
      for (const b of view.querySelectorAll('.pkkey')) b.onclick = () => { setV(B.pickerPress(input.value, b.dataset.k)); input.focus({ preventScroll: true }); if (matchMedia('(pointer: coarse)').matches) input.blur(); };
      setAct(`${peekBtn()}${giveLabel ? `<button type="button" class="alt" id="give">${esc(giveLabel)}</button>` : ''}<button type="button" id="pkplay">${esc(T.play)}</button>`);
      const bp = $('#peek'); if (bp) bp.onclick = () => { s.peekFen = getFen ? getFen() : chess.fen(); peek(s); };
      if (giveLabel) $('#give').onclick = () => resolve({ gave: true });
      let n = 0;
      const submit = () => {
        if (!alive(s.sid)) return;
        const r = B.resolveMove(chess, input.value);
        if (r.ok) { env.sfx.move(); resolve({ move: r.move }); return; }
        say(r.why === 'empty' ? T.writeFirst : r.why === 'ambiguous' ? T.ambiguous : T.illegal, 'bad');
        if (r.why !== 'empty') { s.qIll++; n++; env.sfx.bad(); if (n >= maxIll) resolve({ many: true }); }
      };
      $('#pkplay').onclick = submit;
      input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
      if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true });
    });
  }

  /* ---------- the summary ---------- */
  function summary(s) {
    clearInterval(s.clock);
    const today = env.localDate(), r = B.finishRound(S.meta, s.drill, { score: s.score, right: s.right, total: s.total, streak: s.streak, today });
    save(r.see); env.addXP(Math.min(20, s.right * 2), T.xpSee);
    const d = r.see.d[s.drill], lv = r.to > r.from ? T.up(r.to) : r.to < r.from ? T.down(r.to) : T.stays(r.to);
    const missed = s.misses.slice(0, 5).map(q => `<li><span>${esc(questionText(q))}</span> <span class="soft">${esc(answerText(q))}</span></li>`).join('');
    const body = `<p class="seesum"><b>${esc(T.score(s.score))}</b> · <span>${esc(T.time(mmss(Date.now() - s.t0)))}</span></p>
      <p>${r.newBest ? `<b>${esc(T.newBest)}</b>` : `<span>${esc(T.best(d.best))}</span>`}</p><p>${esc(lv)}</p>
      <p class="soft"><span>${esc(T.streak(s.streak))}</span> · <span>${esc(T.bestStreak(d.bestStreak))}</span> · <span>${esc(T.days(r.see.days.run))}</span></p>
      ${s.peeks ? `<p class="soft">${esc(T.peeks(s.peeks))}</p>` : ''}${s.illegals ? `<p class="soft">${esc(T.illegals(s.illegals))}</p>` : ''}
      ${missed ? `<p class="soft seemissed">${esc(T.missed)}</p><ul class="seemisses">${missed}</ul>` : ''}`;
    env.resultScreen(T.names[s.drill], 'tr-see', esc(T.headline(s.right, s.total)), body, `<button type="button" class="alt" id="hub">${esc(T.otherDrills)}</button><button type="button" id="again">${esc(T.again)}</button>`);
    $('#hub').onclick = () => env.go('tr-see'); $('#again').onclick = () => run(s.drill);
  }

  /* ---------- Squares and Paths ---------- */
  async function qaRound(drill) {
    const s = newRound(drill, B.ROUND[drill]); env.paceStart('see', 1); startClock(s);
    const gen = drill === 'sq' ? B.squaresQuestion : B.pathsQuestion;
    s.peekFen = EMPTY_FEN;
    for (s.i = 0; s.i < s.total; s.i++) {
      const q = gen(s.level);
      card(s, { prompt: esc(questionText(q)) }); s.peekFen = EMPTY_FEN; s.peekOrient = Math.random() < 0.5 ? 'w' : 'b';
      const r = await choose(s, q); if (!alive(s.sid)) return;
      record(s, q, r.ok, r.secs, q.par); head(s);
      await afterAnswer(s, q, r.ok); if (!alive(s.sid)) return;
    }
    s.i = s.total; summary(s);
  }

  /* ---------- Follow the moves ---------- */
  function sources() {
    const out = [];
    for (const g of S.games.slice(0, 80)) if (g.san && g.san.length >= 16) out.push({ kind: 'game', san: g.san, color: g.color });
    for (const l of env.lines(false)) out.push({ kind: 'line', san: l.moves.split(' '), color: l.side, name: l.name });
    return out;
  }
  async function showBoard(s, fen, orient, ms) {
    card(s, { prompt: esc(T.lookFirst), extra: '<div class="boardwrap seeboard"><div class="board" id="sb"></div></div>', opts: false });
    env.makeBoard($('#sb'), { fen, orientation: orient, coords: true });
    $('#seenote').textContent = '';
    setAct(`<button type="button" id="rdy">${esc(T.ready)}</button>`);
    await new Promise(res => { const t = setTimeout(res, ms); $('#rdy').onclick = () => { clearTimeout(t); res(); }; });
  }
  async function followRound() {
    const s = newRound('fm', B.ROUND.fm * 3); env.paceStart('see', 1); startClock(s);
    const src = sources();
    for (let p = 0; p < B.ROUND.fm; p++) {
      const sc = B.followScenario({ sources: src, level: s.level });
      s.peekOrient = sc.orient; s.i = p * 3; head(s);
      await showBoard(s, sc.fen0, sc.orient, B.showMs(s.level)); if (!alive(s.sid)) return;
      const fens = []; { const c = new Chess(sc.fen0); fens.push(c.fen()); for (const m of sc.moves) { c.move(m); fens.push(c.fen()); } }
      for (let k = 0; k < sc.moves.length; k++) {
        s.peekFen = fens[k];   // before this move: what he should be holding
        card(s, { prompt: esc(T.followIntro), extra: `<p class="seemoves" dir="ltr"><bdi data-notr>${sc.labels.slice(0, k).map(esc).join(' ')}</bdi> <b class="seecur" data-notr>${esc(sc.labels[k])}</b></p><p class="soft">${esc(T.moveOf(k + 1, sc.moves.length))}</p>`, opts: false });
        setAct(`${peekBtn()}<button type="button" id="nx">${esc(k + 1 < sc.moves.length ? T.nextMove : T.next)}</button>`); wirePeek(s);
        await new Promise(res => { $('#nx').onclick = () => res(); }); if (!alive(s.sid)) return;
      }
      s.peekFen = sc.fen1;
      const qs = B.followQuestions(sc.fen1, sc.touched, s.level);
      for (let k = 0; k < qs.length; k++) {
        const q = qs[k]; s.i = p * 3 + k;
        card(s, { prompt: esc(questionText(q)), side: `<p class="soft seehead">${esc(T.moves)}</p><p class="seemoves seegrey" dir="ltr"><bdi data-notr>${sc.labels.map(esc).join(' ')}</bdi></p>` }); s.peekFen = sc.fen1; s.peekOrient = sc.orient;
        const r = await choose(s, q); if (!alive(s.sid)) return;
        record(s, q, r.ok, r.secs, 0); head(s);
        await afterAnswer(s, q, r.ok); if (!alive(s.sid)) return;
      }
    }
    s.i = s.total; summary(s);
  }

  /* ---------- Blind puzzles ---------- */
  async function puzzleRound() {
    const s = newRound('bp', B.ROUND.bp); env.paceStart('see', 1);
    card(s, { prompt: esc(T.loading), opts: false });
    const puzzles = await env.puzzles(); if (!alive(s.sid)) return;
    const seen = new Set(S.meta.see && S.meta.see.seenBp || []);
    let list = B.blindPuzzles({ puzzles, level: s.level, n: s.total, seen });
    if (list.length < s.total) list = B.blindPuzzles({ puzzles, level: s.level, n: s.total });
    if (!list.length) { env.resultScreen(T.names.bp, 'tr-see', esc(T.noPuzzles), '', `<button type="button" id="hub">${esc(T.otherDrills)}</button>`); $('#hub').onclick = () => env.go('tr-see'); return; }
    s.total = list.length; startClock(s);
    S.meta.see = { ...state(), seenBp: [...seen, ...list.map(p => p.id)].slice(-400) };
    for (s.i = 0; s.i < s.total; s.i++) {
      const bp = B.blindPuzzle(list[s.i]), c = new Chess(bp.fen);
      const lists = `<div class="plists"><p><span class="soft">${esc(T.whiteList)}</span> <bdi class="plist" dir="ltr" data-notr>${esc(bp.white)}</bdi></p><p><span class="soft">${esc(T.blackList)}</span> <bdi class="plist" dir="ltr" data-notr>${esc(bp.black)}</bdi></p></div>`;
      let ok = true, k = 0, ended = false;
      const sans = [];
      for (let step = 0; step < bp.steps && !ended; step++) {
        card(s, { prompt: esc(T.toMove(c.turn(), bp.kind)), extra: `${lists}<p class="seeml" dir="ltr">${sans.length ? `<span class="soft">${esc(T.hePlays(sans[0]))}</span>` : ''}</p><p class="soft">${esc(step ? T.yourSecond : T.yourMove)}</p>`, opts: false, pick: true });
        s.qStart = Date.now();
        const r = await askMove(s, { chess: c, giveLabel: T.giveUp, maxIll: 3, orient: bp.side, expect: (() => { const t = new Chess(c.fen()), u = bp.sol[k]; return t.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san; })() }); if (!alive(s.sid)) return;
        const solSan = (idx) => { const t = new Chess(c.fen()); const u = bp.sol[idx]; return t.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san; };
        if (r.gave || r.many || !B.puzzleMoveOk(c.fen(), bp.sol, k, r.move.san)) {
          ok = false; ended = true; env.sfx.bad();
          $('#msg').className = 'msg bad'; $('#msg').innerHTML = `<span>${esc(T.notQuite)}</span> <span>${esc(T.theMove(solSan(k)))}</span>`;
          break;
        }
        c.move(r.move.san); k++;
        if (c.isCheckmate()) { say(T.mated, 'ok'); env.sfx.good(); ended = true; break; }
        if (step + 1 < bp.steps) { const u = bp.sol[k]; const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); sans.length = 0; sans.push(m.san); k++; }
        else ended = true;   // the last move of a tactic: it was the solution
      }
      record(s, null, ok, 0, 0); head(s);
      if (ok) { say(T.solved, 'ok'); env.sfx.good(); await sleep(500); } else await waitNext(s, T.nextPuzzle);
      if (!alive(s.sid)) return;
    }
    s.i = s.total; summary(s);
  }

  /* ---------- Your lines, blind ---------- */
  async function linesRound() {
    const s = newRound('ln', 0); env.paceStart('see', 1);
    const all = env.lines(true);
    if (!all.length) { env.resultScreen(T.names.ln, 'tr-see', esc(T.noLines), '', `<button type="button" id="hub">${esc(T.otherDrills)}</button>`); $('#hub').onclick = () => env.go('tr-see'); return; }
    const picked = B.shuffle(all).slice(0, B.ROUND.ln);
    const tasks = picked.map(l => ({ l, steps: B.lineTask(l.moves, l.side, s.level) }));
    s.total = tasks.reduce((a, t) => a + t.steps.filter(x => x.mine).length, 0); startClock(s); s.i = 0;
    for (let ti = 0; ti < tasks.length; ti++) {
      const { l, steps } = tasks[ti], c = new Chess(), shown = [];
      let clean = true, gave = false, lastShown = '';
      const list = () => shown.map((m, i) => B.moveLabel(steps[i].ply, m)).join(' ');
      const draw = (msg = '') => {
        card(s, { prompt: esc(T.recite), extra: `<p class="soft"><span>${esc(T.youPlay(l.side))}</span>${l.opening ? ` <b class="seeopening">${esc(l.opening)}</b>` : ''}</p><p class="seeml" dir="ltr"><bdi data-notr>${esc(list())}</bdi></p>${lastShown}`, opts: false, pick: true });
        if (msg) say(msg, 'bad');
      };
      for (const st of steps) {
        if (!st.mine) { c.move(st.san); shown.push(st.san); lastShown = `<p class="soft">${esc(T.hePlays(st.san))}</p>`; continue; }
        draw();
        const accept = new Set(env.accept(l, c.fen())); accept.add(st.san);
        s.qStart = Date.now();
        let r;
        for (;;) {
          r = await askMove(s, { chess: c, giveLabel: T.giveUp, maxIll: Infinity, orient: l.side, expect: st.san }); if (!alive(s.sid)) return;
          // the move of my other opening from here (a gambit beside my White lines): not a miss, he says again
          const other = !r.gave && !accept.has(r.move.san) && env.other && env.other(l, c.fen(), r.move.san);
          if (!other) break;
          draw(); $('#msg').className = 'msg warn'; $('#msg').innerHTML = `<span>That move is from your other opening:</span> <b>${esc(other)}</b><span>. Try again.</span>`;
        }
        if (r.gave) { gave = true; clean = false; break; }
        const right = accept.has(r.move.san);
        if (s.qPeeks) clean = false;
        record(s, null, right, 0, 0); s.i++; head(s);
        if (!right) { clean = false; env.sfx.bad(); lastShown = `<p class="msg bad"><span>${esc(T.notMove(r.move.san, st.san))}</span></p>`; } else lastShown = '';
        c.move(st.san); shown.push(st.san);
      }
      if (gave) {
        s.streak = 0;
        const rest = steps.slice(shown.length).map(x => B.moveLabel(x.ply, x.san)).join(' ');
        view.innerHTML = `${env.topbar(T.names.ln, { sub: T.level(s.level), cnt: '…', pct: s.i / s.total * 100, close: 'tr-see' })}<section class="seecard"><p class="prompt">${esc(T.gaveUp)}</p><div class="boardwrap seeboard"><div class="board" id="sb"></div></div>
          <p class="seeml" dir="ltr"><bdi data-notr>${esc(list())}</bdi></p><p class="soft">${esc(T.theLine(rest || '…'))}</p></section><div class="row" id="act"></div>`;
        env.makeBoard($('#sb'), { fen: c.fen(), orientation: l.side, coords: true }); head(s);
        // the moves he did not play are in the round's total and are not right
        await waitNext(s, ti + 1 < tasks.length ? T.nextLine : T.next);
      } else {
        draw(); $('#prompt').textContent = T.lineDone; setAct('');
        const nm = document.createElement('p'); nm.className = 'soft'; nm.textContent = l.name; nm.dataset.line = '1'; $('#seex').appendChild(nm);
        if (clean) { const g = document.createElement('p'); g.className = 'soft'; g.textContent = T.graded; $('#seex').appendChild(g); env.gradeLine(l, steps.filter(x => x.mine).length); env.sfx.good(); }
        else { const g = document.createElement('p'); g.className = 'soft'; g.textContent = T.slipNote; $('#seex').appendChild(g); }
        $('#picker').hidden = true; await waitNext(s, ti + 1 < tasks.length ? T.nextLine : T.next);
      }
      if (!alive(s.sid)) return;
    }
    s.i = s.total; summary(s);
  }

  /* ---------- the blind game ---------- */
  function gameSetup() {
    const st = state(), last = st.game.last, hasGames = S.games.filter(g => g.san && g.san.length >= 16).length > 0;
    let color = last.color === 'b' ? 'b' : 'w', strength = B.GAME_STRENGTHS.includes(last.strength) ? last.strength : '1800', start = hasGames && last.start === 'game' ? 'game' : 'normal';
    let view_ = B.GAME_VIEWS.includes(last.view) ? last.view : 'hidden', fade = B.GAME_FADES.includes(last.fade) ? last.fade : '5';
    const chip = (grp, v, label) => `<button type="button" class="opt" data-g="${grp}" data-v="${v}" aria-pressed="false">${label}</button>`;
    view.innerHTML = `${env.topbar(T.gameTitle, { close: 'tr-see' })}
      <section class="seecard seesetup"><p class="prompt">${esc(T.how.gm)}</p>
        <h3 class="seeh">${esc(T.youAre)}</h3><div class="chips" role="group">${chip('color', 'w', esc(T.white))}${chip('color', 'b', esc(T.black))}</div>
        <h3 class="seeh">${esc(T.strength)}</h3><div class="chips" role="group">${B.GAME_STRENGTHS.map(k => chip('strength', k, k === 'club' ? esc(T.club) : k)).join('')}</div>
        <h3 class="seeh">${esc(T.startFrom)}</h3><div class="chips" role="group">${chip('start', 'normal', esc(T.startNormal))}${hasGames ? chip('start', 'game', esc(T.startGame)) : ''}</div>
        ${hasGames ? '' : `<p class="note soft">${esc(T.noGames)}</p>`}
        <h3 class="seeh">${esc(T.boardView)}</h3><div class="chips" role="group">${chip('view', 'hidden', esc(T.viewHidden))}${chip('view', 'last', esc(T.viewLast))}${chip('view', 'ghost', esc(T.viewGhost))}</div>
        <p class="note soft" id="viewnote"></p>
        <div id="fadebox"><h3 class="seeh">${esc(T.pieceStays)}</h3><div class="chips" role="group">${chip('fade', '3', esc(T.secs(3)))}${chip('fade', '5', esc(T.secs(5)))}${chip('fade', 'next', esc(T.untilNext))}</div></div></section>
      <div class="actions"><button type="button" id="go">${esc(T.startBtn)}</button></div>`;
    const mark = () => { for (const b of view.querySelectorAll('.opt[data-g]')) { const on = ({ color, strength, start, view: view_, fade })[b.dataset.g] === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
      $('#viewnote').textContent = T.viewNote[view_]; $('#fadebox').hidden = view_ !== 'last'; };
    for (const b of view.querySelectorAll('.opt[data-g]')) b.onclick = () => { const g = b.dataset.g; if (g === 'color') color = b.dataset.v; else if (g === 'strength') strength = b.dataset.v; else if (g === 'view') view_ = b.dataset.v; else if (g === 'fade') fade = b.dataset.v; else start = b.dataset.v; mark(); };
    mark(); $('#go').onclick = () => gameRun({ color, strength, start, view: view_, fade });
  }
  async function gameRun({ color, strength, start, view: bview = 'hidden', fade = '5' }) {
    const sid = env.sid(); env.paceStart('see', 1);
    const s = { sid, drill: 'gm', level: 0, total: 1, i: 0, streak: 0, qPeeks: 0, qIll: 0, peekFen: null, peekOrient: color, peeks: 0, illegals: 0, t0: Date.now() };
    let startFen = new Chess().fen(), startPly = 0, fromLabel = '';
    if (start === 'game') {
      const gs = S.games.filter(g => g.san && g.san.length >= 16).map(g => ({ san: g.san }));
      const gp = B.gameStart(gs); if (gp) { startFen = gp.fen; startPly = gp.ply; fromLabel = gp.label; }
    }
    const c = new Chess(startFen), sans = [], ucis = [];
    const text = () => { const parts = []; sans.forEach((m, i) => { const ply = startPly + i; parts.push(ply % 2 === 0 ? `${ply / 2 + 1}.${m}` : i === 0 ? `${(ply - 1) / 2 + 1}...${m}` : m); }); return parts.join(' '); };
    if (fromLabel) {
      view.innerHTML = `${env.topbar(T.gameTitle, { close: 'tr-see' })}<section class="seecard"><p class="prompt">${esc(T.lookFirst)}</p><p class="soft">${esc(T.fromGame(fromLabel))}</p><div class="boardwrap seeboard"><div class="board" id="sb"></div></div></section><div class="row" id="act"><button type="button" id="rdy">${esc(T.ready)}</button></div>`;
      env.makeBoard($('#sb'), { fen: startFen, orientation: color, coords: true });
      await new Promise(res => { const t = setTimeout(res, 8000); $('#rdy').onclick = () => { clearTimeout(t); res(); }; }); if (!alive(sid)) return;
    }
    const strengthWord = strength === 'club' ? T.club : strength;
    // the board view (decided 2026-12-19): 'last' = an empty board with the piece that just moved (it goes after `fade` s or at the next move), 'ghost' = every piece at 15%
    const boardOn = bview === 'last' || bview === 'ghost';
    let gb = null, fadeT = 0, lastM = null;
    const paintBoard = () => {
      clearTimeout(fadeT); const el = $('#gbd'); if (!el) return;
      if (gb) { try { gb.destroy(); } catch (e) { /* the old board is gone */ } }
      gb = new env.Board(el, { fen: START_FEN, orientation: color, coords: true, noFlip: true });
      el.style.setProperty('--ghost-op', B.GHOST_OPACITY);
      gb.cb.setPosition(bview === 'ghost' ? c.fen().split(' ')[0] : B.lastPieceFen(lastM), false);
      if (lastM) gb.lastMove(lastM.from + lastM.to);
      if (bview === 'last' && lastM && fade !== 'next') fadeT = setTimeout(() => {
        if (!el.isConnected) return; el.classList.add('seefade');
        setTimeout(() => { if (el.isConnected) gb.cb.setPosition(B.lastPieceFen(null), false); }, 600);
      }, +fade * 1000);
    };
    const draw = (msg = '', cls = '') => {
      view.innerHTML = `${env.topbar(T.gameTitle, { sub: T.youPlay(color), cnt: `${Math.floor((startPly + sans.length) / 2) + 1}`, close: 'tr-see' })}
        <section class="seecard seegame"><p class="seelevel"><span class="tag">${esc(T.strength)}</span> <span class="tag">${esc(strengthWord)}</span></p>
        <p class="soft seehead">${esc(T.moves)}</p><p class="seeml seebig" id="bgml" dir="ltr"><bdi data-notr>${esc(text() || '…')}</bdi></p>
        <p class="prompt seeprompt" id="prompt"></p><p class="msg ${cls}" id="msg" aria-live="polite">${esc(msg)}</p>
        ${boardOn ? `<div class="boardwrap seeboard seegb"><div class="board${bview === 'ghost' ? ' seeghost' : ''}" id="gbd" role="img" aria-label="${esc(trNow(T.boardLabel))}"></div></div><details class="bgtype" id="bgtype"><summary>${esc(T.typeInstead)}</summary>${pickerHtml()}</details>` : pickerHtml()}
        <p class="note soft seenote" id="seenote">${esc(T.peekCost(B.PEEK_COST))}</p></section><div class="row" id="act"></div>`;
      const ml = $('#bgml'); if (ml) ml.scrollTop = ml.scrollHeight;
      if (boardOn) paintBoard();
    };
    const play = async uci => { const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); sans.push(m.san); ucis.push(uci); lastM = m; return m; };
    let resigned = false;
    const engineMove = async () => {
      draw(); $('#prompt').textContent = T.thinking; setAct(''); for (const b of view.querySelectorAll('.pkkey')) b.disabled = true;
      const t0 = Date.now();
      let u = null;
      for (;;) { // (no answer is said, never played as a random move under the strength's name; Try again asks again)
        try { u = await env.reply(c.fen(), strength); } catch (e) { u = null; }
        if (!alive(sid)) return false;
        if (u) break;
        $('#prompt').textContent = ''; $('#msg').className = 'msg bad'; $('#msg').textContent = 'The engine did not answer.'; setAct('<button type="button" class="alt" id="bgretry">Try again</button>');
        await new Promise(res => { $('#bgretry').onclick = res; });
        if (!alive(sid)) return false;
        $('#msg').textContent = ''; $('#prompt').textContent = T.thinking; setAct('');
      }
      if (boardOn) await sleep(Math.max(0, 700 - (Date.now() - t0)));   // his own piece stays in sight for a moment
      if (!alive(sid)) return false;
      const legal = c.moves({ verbose: true });
      if (!u || !legal.some(m => m.from + m.to + (m.promotion || '') === u)) { const m = legal[Math.floor(Math.random() * legal.length)]; u = m.from + m.to + (m.promotion || ''); }
      await play(u); return true;
    };
    while (!c.isGameOver() && !resigned) {
      if (c.turn() !== color) { if (!(await engineMove())) return; if (c.isGameOver()) break; }
      draw(sans.length ? T.hisMove(sans[sans.length - 1]) : ''); $('#prompt').textContent = T.yourMove;
      const r = await askMoveGame(s, c, color, boardOn ? { get board() { return gb; }, el: $('#gbd') } : null); if (!alive(sid)) return;
      if (r.resign) { resigned = true; break; }
      await play(r.move.from + r.move.to + (r.move.promotion || ''));
    }
    const res = resigned ? 'resign' : B.gameResult(c, color);
    const out = B.finishGame(S.meta, { result: res, peeks: s.peeks, illegals: s.illegals, color, strength, start, view: bview, fade, today: env.localDate() });
    save(out.see); env.addXP(res === 'win' ? 15 : res === 'draw' ? 8 : 3, T.xpGame);
    const why = resigned ? T.results.resign : c.isCheckmate() ? T.results.mate : c.isStalemate() ? T.results.stalemate : T.results.draw;
    const head2 = res === 'win' ? T.results.win : res === 'loss' ? T.results.loss : res === 'resign' ? T.results.resign : T.results.draw;
    const body = `${why === head2 ? '' : `<p><span>${esc(why)}</span></p>`}<p class="soft">${esc(T.gameScore(out.score))}${out.newBest ? ` · <b>${esc(T.newBest)}</b>` : ''}</p>
      ${s.peeks ? `<p class="soft">${esc(T.peeks(s.peeks))}</p>` : ''}${s.illegals ? `<p class="soft">${esc(T.illegals(s.illegals))}</p>` : ''}
      <div class="boardwrap seeboard"><div class="board" id="sb"></div></div><p class="soft seehead">${esc(T.theGame)}</p><p class="seeml" dir="ltr"><bdi data-notr>${esc(text())}</bdi></p>`;
    env.resultScreen(T.gameTitle, 'tr-see', esc(head2), body, `<button type="button" class="alt" id="hub">${esc(T.otherDrills)}</button><button type="button" class="alt" id="rev">${esc(T.review)}</button><button type="button" id="again">${esc(T.newGame)}</button>`);
    env.makeBoard($('#sb'), { fen: c.fen(), orientation: color, coords: true });
    $('#hub').onclick = () => env.go('tr-see'); $('#again').onclick = () => run('gm');
    $('#rev').onclick = () => env.openAnalysis(startFen, color, 'tr-see', { moves: ucis });
  }
  // his move in the game: the picker (or, with a board view, taps and drags on the board), Peek and Resign; an illegal one costs a point and is asked again.
  // bd: { board, el } when the board is shown (last move only, ghost): a tap on a square picks his piece from memory, a second tap or a drag moves it
  function askMoveGame(s, chess, color, bd = null) {
    return new Promise(resolve => {
      const input = $('#sanin'); s.peekOrient = color;
      dev(c => { c.seeNow = { kind: 'move', fen: chess.fen(), legal: chess.moves(), ucis: chess.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')) }; });
      for (const b of view.querySelectorAll('.pkkey')) b.onclick = () => { input.value = B.pickerPress(input.value, b.dataset.k); if (matchMedia('(pointer: coarse)').matches) input.blur(); };
      setAct(`${peekBtn()}<button type="button" class="alt" id="give">${esc(T.resign)}</button><button type="button" id="pkplay"${bd ? ' hidden' : ''}>${esc(T.play)}</button>`);
      $('#peek').onclick = () => { peekGame(s, chess.fen()); };
      $('#give').onclick = () => resolve({ resign: true });
      const miss = text => { say(text, 'bad'); s.illegals++; env.sfx.bad(); };
      const submit = () => {
        if (!alive(s.sid)) return;
        const r = B.resolveMove(chess, input.value);
        if (r.ok) { env.sfx.move(); resolve({ move: r.move }); return; }
        if (r.why === 'empty') say(T.writeFirst, 'bad'); else miss(r.why === 'ambiguous' ? T.ambiguous : T.illegal);
      };
      $('#pkplay').onclick = submit; input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
      if (bd) {
        const det = $('#bgtype'); if (det) det.ontoggle = () => { $('#pkplay').hidden = !det.open; if (det.open) input.focus({ preventScroll: true }); };
        const el = bd.el; let from = '', down = '', asking = false;
        const mark = () => { const b = bd.board; if (!b) return; b.clearSelection(); if (from) b.mark(from, 'sel'); };
        const squareOf = e => { const svg = el.querySelector('svg'); if (!svg) return ''; const r = svg.getBoundingClientRect(); return B.squareAtPoint((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, color); };
        const fail = text => { miss(text); from = ''; mark(); };
        const pick = sq => { const c = B.pickCheck(chess, sq); if (!c.ok) { fail(c.why === 'stuck' ? T.stuck : T.noPiece); return false; } from = sq; mark(); say('', ''); return true; };
        const finish = m => { env.sfx.move(); resolve({ move: m }); };
        const attempt = to => {
          const ms = B.movesBetween(chess, from, to);
          if (!ms.length) return fail(T.illegal);
          if (ms.length === 1) return finish(ms[0]);
          asking = true; const msg = $('#msg'); msg.className = 'msg';   // a promotion: the four pieces to choose from
          msg.innerHTML = `<span>${esc(T.promoteTo)}</span> <span class="promo">${['q', 'r', 'b', 'n'].map(p => `<button type="button" class="alt promobtn" data-p="${p}">${pieceHtml(color + p)}</button>`).join('')}</span>`;
          for (const b of msg.querySelectorAll('.promobtn')) b.onclick = () => finish(ms.find(m => m.promotion === b.dataset.p) || ms[0]);
        };
        el.style.touchAction = 'none';
        el.onpointerdown = e => { if (e.button || asking) return; down = squareOf(e); try { el.setPointerCapture(e.pointerId); } catch (err) { /* no capture: the release still lands on the board */ } };
        el.onpointerup = e => {
          const up = squareOf(e), d = down; down = ''; if (!d || !up || asking || !alive(s.sid)) return;
          if (d !== up) { from = ''; if (pick(d)) attempt(up); return; }   // a drag from d to up
          if (!from) { pick(up); return; }                                  // a tap picks
          if (up === from) { from = ''; mark(); return; }                   // the same square again puts it down
          if (!B.movesBetween(chess, from, up).length && chess.get(up) && chess.get(up).color === chess.turn()) { pick(up); return; }   // another piece of his: pick that one
          attempt(up);
        };
      } else if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true });
    });
  }
  function peekGame(s, fen) { s.peeks++; s.peekFen = fen; const q = s.qPeeks; peek(s); s.qPeeks = q; const n = $('#seenote'); if (n) n.textContent = T.peeked(B.PEEK_COST * s.peeks); }

  /* ---------- the doors ---------- */
  // #see-<drill>: one round. A dev-only hook lets the e2e read the round's state.
  async function run(drill) {
    env.enterSession();
    if (drill === 'gm') return gameSetup();
    if (!B.DRILLS.includes(drill)) return env.go('tr-see');
    const s0 = newRound(drill, B.ROUND[drill]), st = state(), d = st.d[drill];
    view.innerHTML = `${env.topbar(T.names[drill], { sub: T.level(s0.level), close: 'tr-see' })}
      <section class="hero seehero" style="margin-top:12px"><h2>${esc(T.names[drill])}</h2><p>${esc(T.how[drill])}</p>
      <p class="seelevel"><span class="tag">${esc(T.level(d.lvl))}</span>${d.best ? ` <span class="tag win">${esc(T.best(d.best))}</span>` : ''}${d.streak ? ` <span class="tag">${esc(T.streak(d.streak))}</span>` : ''}</p></section>
      <div class="actions"><button type="button" id="go">${esc(T.start)}</button></div>`;
    $('#go').onclick = () => (drill === 'sq' || drill === 'pa' ? qaRound(drill) : drill === 'fm' ? followRound() : drill === 'bp' ? puzzleRound() : linesRound());
  }
  return { run, tiles: () => null };
}
