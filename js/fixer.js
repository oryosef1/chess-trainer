// The opening fixer (docs/specs/2027-01-02-opening-fixer.md): keeps what js/openfix.js finds and what it was told by the engine, and draws its
// screens. Everything of the app comes in through `d` (js/app.js fixDeps): his games and lines, the stores, the board, the line lesson.
import * as F from './openfix.js';
import { checkPosition, capChecks, DEPTH } from './openfixcheck.js';
import * as UI from './fixui.js';
import { whyWrong, whyRight, rightLine } from './openfixwhy.js';
import { showStops } from './bscreen.js';
import { Chess } from '../lib/chess.js';
import { posKey } from './cards.js';
import { openingGroup } from './byopening.js';
import { nameOf } from './opening.js';
import { slicer, idleWait } from './idle.js';

export const CHECKS_ID = 'fix-checks', LOG_ID = 'fix-log';
export const PER_VISIT = 50; // positions tried in one visit of the app (on 430 real games: 48 suspects, all the real faults among them)
const LOW_DAYS = 7; // a position the engine could not judge deeply enough waits this long before it is tried again
const lowKey = key => `low-${key}`; // (its note, kept beside the checks: never over one of them)
const PAUSE = Symbol('pause'); // thrown between two searches when the app is busy (the page hidden, a board open)
const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const localDay = t => { const x = new Date(t); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };

export function makeFixer(d) {
  let positions = null, book = null, sig = '', pending = null, running = false, version = 0, looked = 0; // (looked: positions tried in this visit)
  let current = null, waiting = false, broken = false; // the position being searched; a run cut short by busy(); the engine failed
  const tried = new Set(); // positions tried in this visit
  let memo = null; // the view, until something it reads changes
  const log = () => d.S.deck[LOG_ID] || { id: LOG_ID, kind: 'fixlog', last: 0, fixes: {}, said: {} };
  const checks = () => (d.S.deck[CHECKS_ID] || {}).checks || {};
  const save = (id, doc) => { d.S.deck[id] = doc; d.store.put('deck', id, doc).catch(() => {}); version++; };

  /* ---------- finding ---------- */
  const signature = () => { const g = d.games(); return `${g.length}:${g[0] ? g[0].id : ''}:${g.filter(x => x.ev && x.ev.length).length}:${d.trees().map(T => `${T.key}.${T.P.length}`).join()}`; };
  // -> true when something changed
  async function refresh() {
    if (pending) return pending;
    const s = signature();
    if (positions && s === sig) return false;
    return pending = (async () => {
      await d.openings(); // (the positions' names)
      const found = await F.collectAsync(d.games().slice(), slicer());
      positions = found; book = F.bookOf(d.trees()); sig = s; version++; pending = null;
      return true;
    })();
  }
  // his lines changed (a line added): the book again, the positions stay
  const rebook = () => { book = F.bookOf(d.trees()); sig = signature(); version++; };

  // what is left to ask the engine: not tried in this visit, and not lately too shallow
  const untried = list => { const c = checks(), now = Date.now(); return list.filter(x => !tried.has(x.key) && !(c[lowKey(x.key)] && now - c[lowKey(x.key)].at < LOW_DAYS * 86400000)); };

  /* ---------- what to show ---------- */
  const nameAt = moves => openingGroup(nameOf(moves, d.S.openings).name) || '';
  function choiceList() {
    const learned = (color, pos) => {
      const sans = new Set(); let name = '';
      for (const T of d.trees()) {
        if (T.side !== color) continue;
        const m = F.lineMoves(F.bookOf([T]), color, pos); if (!m) continue;
        for (const [san, at] of m) if (at.some(a => d.learned(T.key, a.id))) { sans.add(san); name = color === 'w' ? `1.${san}` : T.name; }
      }
      return sans.size ? { sans, name } : null;
    };
    return F.choices(d.games(), { book, learned, scoreOf: d.scoreOf, isVoid: d.isVoid });
  }
  // -> { open: [item] (to fix, the dearest first), done: [item], choice: the first-choice note or null, checking, byKey }
  // item: { key, f (null: fixed and a fault no more), fix, ply, path, opening, color, done, since }
  function view() {
    if (!positions) return null;
    const stamp = `${version}:${d.S.openings ? 1 : 0}:${log().last}:${(d.S.deck[CHECKS_ID] || {}).last || 0}`; // (another device's copy moves `last`)
    if (memo && memo.stamp === stamp) return memo.view;
    const now = Date.now(), c = checks(), fixes = log().fixes || {}, faults = F.faults(positions, { book, checks: c, now });
    const open = [], fixed = [], seen = new Set();
    const item = (key, f, fix) => {
      seen.add(key);
      const x = positions.get(f ? f.pos : fix.pos), since = fix ? F.since(fix, x, { book, checks: c }) : null;
      const ply = f ? f.ply : fix.ply, path = f ? f.path : fix.m ? fix.m.split(' ') : [];
      return { key, f, fix, ply, path, opening: nameAt([...path, f ? f.right.san : fix.san]), color: f ? f.color : fix.color, done: F.isDone(fix, since || {}), since };
    };
    for (const f of faults) { const it = item(f.key, f, fixes[f.key] || null); (it.done ? fixed : open).push(it); }
    for (const [key, fix] of Object.entries(fixes)) {
      if (seen.has(key) || !fix || !fix.pos) continue;
      const it = item(key, null, fix); if (it.done) fixed.push(it);
    }
    const said = log().said || {}, today = localDay(now);
    const choice = choiceList().find(x => !said[x.key] || localDay(said[x.key].at) === today) || null;
    const suspects = F.candidates(positions, { book, checks: c, now });
    const v = { open, done: fixed, choice, byKey: new Map([...open, ...fixed].map(x => [x.key, x])), faults,
      // a check is running, or one will run in this visit (looked at when asked: the engine and the analysis change without a new view)
      get checking() { return !broken && !d.blocked() && (current !== null || (looked < PER_VISIT && untried(suspects).length > 0)); } };
    memo = { stamp, view: v };
    return v;
  }

  const emptyText = v => (v.checking ? UI.CHECKING : UI.NOTHING);
  function cardHtml() {
    const v = view(); if (!v) return '';
    const first = v.open.find(x => x.f);
    return UI.cardHtml({ n: v.open.length, first: first && { opening: first.opening, f: first.f }, choice: v.choice ? UI.choiceHtml(v.choice) : '', empty: emptyText(v), done: v.done.length });
  }
  const firstKey = () => { const v = view(), x = v && v.open.find(i => i.f); return x ? x.key : null; };
  const wireCard = root => { const b = root.querySelector('#fxgo'); if (b) b.onclick = () => d.go(`fixer-${firstKey()}`); };

  // one fix a day: Today's entry, or null
  function todayKey() {
    const today = localDay(Date.now());
    if (Object.values(log().fixes || {}).some(x => x && localDay(x.at) === today)) return null;
    return firstKey();
  }

  // the review's line on a move that repeats a fault, '' when it does not
  function reviewNote(g, ply) {
    const v = view(); if (!v) return '';
    for (const f of v.faults) {
      const here = f.visits.find(x => x.g.id === g.id && x.p === ply);
      if (!here) continue;
      const times = F.timesHere(f, g.id);
      return times >= 2 ? UI.reviewHtml(f.key, times) : '';
    }
    return '';
  }

  // one opening's page in By opening: the faults that came up in its games -> { html, first } or null
  function openingFaults(games) {
    const v = view(); if (!v) return null;
    const ids = new Set(games.map(g => g.id));
    const rows = v.open.filter(x => x.f && x.f.wrongGames.some(id => ids.has(id))).map(x => ({ key: x.key, f: x.f }));
    return rows.length ? { html: UI.sectionHtml({ rows: rows.slice(0, 5) }), first: rows[0].key } : null;
  }

  // the week's games that reached a position fixed: -> { right, total } or null
  function since(from) {
    const v = view(); if (!v) return null;
    let right = 0, total = 0;
    for (const x of Object.values(log().fixes || {})) {
      if (!x || !x.pos) continue;
      const s = F.since({ ...x, at: Math.max(x.at, from) }, positions.get(x.pos), { book, checks: checks() });
      right += s.right; total += s.total;
    }
    return total ? { right, total } : null;
  }

  // games arrived: a fixed move missed again goes back to due, once for each such game (noted in `said`)
  function afterGames() {
    const v = view(); if (!v) return;
    const doc = log(), add = {};
    for (const x of v.byKey.values()) {
      if (!x.fix || !x.since || !x.since.lastWrong) continue;
      const missed = (x.since.wrong[0].g.end || 0) * 1000, k = `due-${x.key}`;
      if (doc.said && doc.said[k] && doc.said[k].at >= missed) continue;
      d.dueAt(x.color, x.fix.pos, x.fix.san);
      add[k] = { at: missed };
    }
    if (Object.keys(add).length) save(LOG_ID, { ...doc, last: Date.now(), said: { ...doc.said, ...add } });
  }

  /* ---------- the engine, in the background ---------- */
  // one search at a time, each position once a visit; the page is drawn again once, when the run ends
  async function run() {
    if (running || broken || !positions) return;
    running = true; waiting = false;
    const before = tried.size;
    const search = (fen, o) => { if (d.busy()) throw PAUSE; return d.search(fen, { ...o, depth: DEPTH, movetime: 8000, bg: true, owner: 'fixchk' }); };
    const keep = (key, rec) => {
      const doc = d.S.deck[CHECKS_ID] || { id: CHECKS_ID, kind: 'fixchk', last: 0, checks: {} };
      save(CHECKS_ID, { ...doc, last: Date.now(), checks: capChecks({ ...doc.checks, [key]: rec }) });
    };
    try {
      while (looked < PER_VISIT) {
        if (d.busy()) { waiting = true; break; }
        const next = untried(F.candidates(positions, { book, checks: checks(), now: Date.now() }))[0];
        if (!next) break;
        current = next.key;
        await d.engineUp();
        let shallow = false;
        const rec = await checkPosition(next, { book, checks: checks(), positions, search, low: () => { shallow = true; } });
        tried.add(next.key); looked++; current = null;
        if (rec) keep(next.key, rec);
        else if (shallow) keep(lowKey(next.key), { at: Date.now() });
        await idleWait(400);
      }
    } catch (e) {
      if (e === PAUSE) waiting = true; // (not counted: the position is asked whole next time)
      else broken = true; // (no engine: nothing more until the next visit)
    } finally {
      running = false; current = null;
      if (tried.size !== before || broken) { version++; d.changed(); } // (nothing looked at: nothing to draw again, or every redraw would start another)
    }
  }
  // the app may be free again: go on with a run that was cut short
  const resume = async () => { if (waiting) await run(); };

  /* ---------- the list ---------- */
  function listScreen() {
    const v = view();
    if (!v) { d.show(UI.listPage({ groups: [], choice: '', empty: UI.CHECKING }, d.tr('Back'))); d.wireBack('openings'); refresh().then(() => d.isAt('fixes') && listScreen()); return; }
    const by = new Map();
    for (const x of [...v.open, ...v.done]) (by.get(x.opening) || by.set(x.opening, []).get(x.opening)).push(x);
    const groups = [...by].sort((a, b) => a[0].localeCompare(b[0])).map(([opening, rows]) => ({ opening, rows: rows.map(x => ({ key: x.key, f: x.f, ply: x.ply, path: x.path, done: x.done, since: x.since })) }));
    d.show(UI.listPage({ groups, choice: v.choice ? UI.choiceHtml(v.choice) : '', empty: emptyText(v) }, d.tr('Back')));
    d.wireBack('openings');
    if (v.choice && !(log().said || {})[v.choice.key]) { const doc = log(); save(LOG_ID, { ...doc, last: Date.now(), said: { ...doc.said, [v.choice.key]: { at: Date.now() } } }); }
  }

  /* ---------- one fix: the position, his try, the move, then the line ---------- */
  function fixed(item, rec) {
    const doc = log(), f = item.f;
    save(LOG_ID, { ...doc, last: Date.now(), fixes: { ...doc.fixes, [item.key]: { at: Date.now(), pos: f.pos, color: f.color, ply: f.ply, m: f.path.join(' '), uci: rec.uci, san: rec.san, kind: f.kind } } });
    d.changed();
  }
  // the moves `m` (from the start) reach the fault's position and play the right move there
  function teaches(m, f) {
    const c = new Chess();
    for (const san of m.split(' ')) { if (san === f.right.san && posKey(c.fen()) === f.pos) return true; c.move(san); }
    return false;
  }
  // what the lesson will play for this fault: the line of his through it (kind a), or the new line to add (kind b) -> { P, write } or null
  function lineFor(f) {
    const right = f.right;
    if (f.kind === 'a') {
      const at = F.lineMoves(book, f.color, f.pos).get(right.san) || [];
      const replies = new Map(); for (const v of f.visits) if (v.uci === right.uci && v.next) replies.set(v.next, (replies.get(v.next) || 0) + 1);
      const followed = a => { const T = d.tree(a.tree), P = T && T.P.find(x => x.id === a.id); if (!P) return -1; const c = new Chess(); let i = 0; for (const san of P.moves.split(' ')) { const m = c.move(san); if (i++ === a.ply + 1) return replies.get(m.from + m.to + (m.promotion || '')) || 0; } return 0; };
      const best = at.map(a => [followed(a), a]).sort((a, b) => b[0] - a[0])[0];
      if (!best || best[0] < 0) return null;
      const T = d.tree(best[1].tree);
      return { T, P: T.P.find(x => x.id === best[1].id), write: null };
    }
    const c = new Chess(f.fen), sans = [];
    for (const u of f.ln || [right.uci]) { const m = play(c, u); if (!m) break; sans.push(m.san); }
    let offer = d.ownOffer([...f.path, ...sans], f.color);
    // their lines are changed at the fault's own move and nowhere else: a later move of theirs that the engine's line meets stays, and the
    // new line stops before it
    const elsewhere = o => o && o.kind === 'change' && o.pos !== f.pos;
    if (elsewhere(offer) && offer.ply > f.ply) offer = d.ownOffer(offer.m.split(' ').slice(0, offer.ply), f.color);
    if (!offer || elsewhere(offer) || !teaches(offer.m, f)) return null;
    return { T: null, P: null, write: offer };
  }
  function lesson(item) {
    const f = item.f, plan = lineFor(f);
    const start = () => {
      let { T, P } = plan;
      if (plan.write) {
        const w = d.ownWrite(plan.write); rebook();
        T = w.T; const m = plan.write.m;
        P = T.P.find(x => x.own && x.moves === m) || T.P.find(x => x.moves.startsWith(m + ' ') || x.moves === m) || T.P.find(x => { const at = F.bookOf([{ ...T, P: [x] }]); return F.lineMoves(at, f.color, f.pos)?.has(f.right.san); });
        if (!P) return finish(item);
      }
      d.putDue(T, P, f.ply);
      d.lesson({ ...P, from: Math.min(P.from || 0, f.ply) }, () => finish(item));
    };
    return plan ? start : null;
  }
  function finish(item) {
    fixed(item, item.f.right);
    const next = view().open.find(x => x.f && x.key !== item.key);
    d.result('Things to fix', 'openings', 'Fixed', `<p>${UI.NEXT_TIME}</p>`,
      next ? `<button type="button" class="alt" id="fxback">Back to Openings</button><button type="button" id="fxnext">Fix the next one</button>` : `<button type="button" id="fxback">Done</button>`);
    d.on('#fxback', () => d.go('openings'));
    d.on('#fxnext', () => d.go(`fixer-${next.key}`));
  }

  // the words his line has for its move, '' for a move of no line
  function authored(f) {
    const at = (f.kind === 'a' && F.lineMoves(book, f.color, f.pos).get(f.right.san)) || [];
    for (const x of at) { const T = d.tree(x.tree), P = T && T.P.find(p => p.id === x.id), t = P && P.why && P.why[f.right.san]; if (t) return t; }
    return '';
  }

  async function fixScreen(key) {
    if (!view()) { d.show(''); await refresh(); if (!d.isAt(`fixer-${key}`)) return; }
    const item = view().byKey.get(key);
    if (!item || !item.f) return d.go('fixes');
    const f = item.f, right = f.right, sid = d.sid();
    const bookHere = F.lineMoves(book, f.color, f.pos), go = lesson(item);
    const small = `${item.opening ? `<bdi data-notr>${d.esc(item.opening)}</bdi><i data-notr> · </i>` : ''}<span>Move ${UI.moveNo(f.ply)}</span>`;
    const ui = d.board(item.opening, f.color, f.fen, uci => attempt(uci));
    // (beside a line's own move number only the opening's name: two numbers there read as one)
    const where = item.opening ? `<bdi data-notr>${d.esc(item.opening)}</bdi>` : '';
    const newest = f.visits[0], rec = F.checkOf(checks(), f.pos), usual = f.usual;
    const prev = f.ply > 0 && newest.g.uci ? newest.g.uci[f.ply - 1] : null;
    const why = usual && rec ? whyWrong(f, rec, usual.uci) : null, better = rec ? whyRight(f, rec, usual && usual.uci, authored(f)) : { say: '', arrows: [], marks: [] };
    const p = list => list.filter(Boolean).map(t => `<p>${d.esc(t)}</p>`).join('');
    const clear = () => { ui.board.clearArrows(); ui.board.clearMarks(); ui.board.clearMarks('zone'); };
    const show = s => { for (const [u, kind] of s.arrows) ui.board.arrow(u, kind); for (const sq of s.marks) ui.board.mark(sq, 'zone'); };
    let over = true;
    const line = why && why.missed ? rightLine(f, rec, authored(f)) : null; // (nothing was lost: the right move's line is the lesson)
    // the wrong move and what punishes it: the board plays, and stops only where there is something to say; `count` opens it, `next`: [id,
    // label] of the button at its end
    const punish = (w, count, next, go2) => {
      over = true; ui.board.disable(); clear();
      const stops = w.stops.map((s, i) => {
        const step = i ? s : { arrows: [[w.moves[0], 'bad']], marks: [] };
        return { at: s.at, box: p([i ? s.say : count]), draw: () => show(step) };
      });
      return showStops(ui.root, { demo: d.demo, start: f.fen, moves: w.moves, me: f.color, stops, done: next, onDone: go2, tail: where });
    };
    // a move that lost nothing: it is shown, not played
    async function missed(w) {
      over = true; ui.board.disable(); clear();
      ui.set('show', { msg: '', say: '', why: p([UI.missedText(!!line && line.wins)]), small: where, act: ui.btns(['fxfind', 'Find it']) });
      d.on('#fxfind', ask);
      await ui.board.set(f.fen, false);
      if (sid !== d.sid()) return;
      ui.board.arrow(w.moves[0], 'bad');
    }
    // their turn to find the move
    async function ask() {
      ui.set('ask', { prompt: why ? (why.missed ? UI.FIND_IT : UI.FIND) : UI.headText(f), msg: why ? '' : 'Find the move.', say: '', why: '', small, act: ui.btns(['fxshow', 'Show me', 'alt']) });
      d.on('#fxshow', () => reveal('shown', null));
      clear();
      await ui.board.set(f.fen, true);
      if (sid !== d.sid()) return;
      if (prev) ui.board.lastMove(prev);
      over = false;
      ui.board.enable(f.color);
    }
    function attempt(uci) {
      if (over) return;
      const c = new Chess(f.fen), m = play(c, uci);
      if (!m) return;
      if (uci === right.uci || (bookHere && bookHere.has(m.san))) return reveal('right', uci);
      const cp = rec && rec.w[uci];
      if (cp !== undefined && cp !== null && !F.isWrong(F.winCp(rec.w[right.uci]) - F.winCp(cp), f.ply)) return reveal('fine', uci);
      over = true; ui.board.disable(); d.sfx.bad();
      const w = rec ? whyWrong(f, rec, uci) : null, times = f.played.find(x => x.uci === uci);
      if (!w || w.missed) return reveal('wrong', uci);
      // (another wrong move of theirs has its own answer: first that, then the move)
      punish(w, [UI.NOT_THIS, times ? UI.againText(times.n) : ''].filter(Boolean).join(' '), ['fxmove', 'See the right move'], () => reveal('wrong', uci, true));
    }
    async function reveal(kind, uci, heard = false) {
      over = true; ui.board.disable(); clear();
      const times = f.played.find(m => m.uci === uci);
      if (kind === 'right') d.sfx.good(); else if (kind === 'wrong' && !heard) d.sfx.bad();
      const noLine = !go && f.kind === 'b' && d.trees().some(T => T.side === f.color); // (with no lines there is no other way to speak of)
      const title = kind === 'right' ? 'Right' : kind === 'fine' ? 'Good' : kind === 'wrong' ? 'Not this' : 'The move';
      const before = [kind === 'fine' ? UI.FINE : '', kind === 'fine' ? UI.TO_LEARN : '', kind === 'wrong' && times && times.uci !== right.uci ? UI.againText(times.n) : ''];
      // (the one place the lesson names the move to learn, small)
      const named = `${small}<i data-notr> · </i><bdi dir="ltr" data-notr>${d.esc(right.san)}</bdi>`, done = ['fxline', go ? 'Now the line' : 'Done'], on = () => (go ? go() : finish(item));
      if (line) { // what there was to win: the right move's line, played on
        const stops = line.stops.map((s, i) => ({ at: s.at, box: p([...(i === 1 ? before : []), s.say, i === line.stops.length - 1 && noLine ? UI.NO_LINE : '']), draw: () => { if (s.at === 1) ui.board.arrow(right.uci, 'good'); show(s); } }));
        return showStops(ui.root, { demo: d.demo, start: f.fen, moves: line.moves, me: f.color, stops, begin: 1, done, onDone: on, head: title, tail: named, state: kind === 'right' || kind === 'fine' ? 'right' : kind === 'wrong' ? 'wrong' : 'show' });
      }
      ui.set(kind === 'right' || kind === 'fine' ? 'right' : kind === 'wrong' ? 'wrong' : 'show', {
        msg: title,
        // (a paragraph a sentence, and not in the prompt: it is not shown after an answer, css/bscreen.css)
        say: '', why: p([...before, better.say, noLine ? UI.NO_LINE : '', why ? why.rule : '']), small: named, act: ui.btns(done),
      });
      d.on('#fxline', on);
      await ui.board.set(f.fen, false);
      if (sid !== d.sid()) return;
      await ui.board.play(right.uci, true);
      if (sid !== d.sid()) return;
      ui.board.arrow(right.uci, 'good');
      show(better);
    }
    d.hook({ item, right, go: !!go, why, better, usual });
    if (line) missed(why); else if (why && !why.missed) punish(why, UI.usualText(f), ['fxfind', 'Find a better move'], ask); else ask();
  }

  return { refresh, view, run, resume, cardHtml, wireCard, todayKey, reviewNote, openingFaults, since, afterGames, listScreen, fixScreen, checks, log, firstKey };
}
