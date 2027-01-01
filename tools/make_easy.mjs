// Makes the easy questions of three drills, for players whose level is low (js/level.js easyDrill): data/easy-swap.json (Count the swap),
// data/easy-threats.json (His threats) and data/easy-punish.json (Punish his mistake). Every position comes from the bundled puzzle rows
// (data/puzzles-low.json and data/puzzles.json: Lichess puzzles, CC0), so no player's games are in them. Every answer is computed: the
// swap by js/see.js, the threat and the punishment by native Stockfish, checked with the drills' own rules.
//   node tools/make_easy.mjs swap
//   node tools/make_easy.mjs punish|threats --raw raw.jsonl      (--raw: engine results kept, a rerun resumes)
//   --secs N: stop taking new positions after N seconds and write what there is
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Chess } from '../lib/chess.js';
import { winFor, nullMoveFen, captureNet, threatOf, quietOf, attacksFrom, tacticOf, VAL } from '../js/core.js';
import { swapOf, capturesOn } from '../js/see.js';
import { temptOf } from '../js/threat.js';
import { pzItem, pzRead, PZ_KINDS } from '../js/conv.js';
import { uci } from './sfnode.mjs';
import { loadStore, saveStore, engineFacts, swapFault, checked } from './swap_check.mjs';

const root = new URL('../', import.meta.url);
const arg = (name, d = null) => { const i = process.argv.indexOf(name); return i < 0 ? d : process.argv[i + 1]; };
const load = f => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const CC0 = 'Positions from the Lichess puzzle database (CC0). Made by tools/make_easy.mjs.';
const write = (file, about, items, head = '') => writeFileSync(new URL(file, root), `{"about":${JSON.stringify(about)},${head}"items":[\n${items.map(x => JSON.stringify(x)).join(',\n')}\n]}\n`);

// the same order on every run
const order = (rows, salt) => rows.map(r => [createHash('sha1').update(salt + r[0]).digest('hex'), r]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(x => x[1]);
const puzzles = () => [...load('data/puzzles-low.json'), ...load('data/puzzles.json').filter(r => r[3] < 1300)];

const other = s => (s === 'w' ? 'b' : 'w');
const play = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
const after = (fen, u) => { const c = new Chess(fen); play(c, u); return c.fen(); };
const uciOf = m => m.from + m.to + (m.promotion || '');
const mates1 = c => c.moves({ verbose: true }).filter(m => m.san.endsWith('#'));
const men = c => c.board().flat().filter(Boolean);
// a position that looks like a beginner's game: early or middle game, most pieces on, material not far apart
export function looksReal(fen, { diff = 5, pieces = 18 } = {}) {
  const no = +fen.split(' ')[5]; if (!(no >= 4 && no <= 35)) return false;
  const c = new Chess(fen), all = men(c); if (all.length < pieces) return false;
  if (['w', 'b'].some(s => all.filter(p => p.color === s && p.type === 'q').length > 1)) return false;
  return Math.abs(all.reduce((a, p) => a + (p.color === 'w' ? 1 : -1) * VAL[p.type], 0)) <= diff;
}

/* ---------- Count the swap ---------- */
// level -> how many, and what the exchange must be (mine: my pieces that can take; his: his pieces that can take back)
export const SWAP_STEPS = [
  { level: 400, want: 44, ok: s => s.mine === 1 && s.seq === 1 },
  { level: 500, want: 40, ok: s => s.mine === 1 && s.his === 1 && s.seq === 2 && s.net > 0 && !s.king },
  { level: 600, want: 40, ok: s => s.mine === 1 && s.his === 1 && s.seq === 2 && s.net < 0 },
  { level: 700, want: 32, ok: s => s.mine === 2 && s.his === 1 && s.seq === 3 && s.net > 0 && s.all },
  { level: 800, want: 32, ok: s => s.mine === 2 && s.his === 1 && s.seq === 3 && s.net <= 0 && s.all },
  { level: 950, want: 24, ok: s => s.mine === 2 && ((s.his === 1 && s.seq === 3 && !s.all) || (s.his === 2 && s.seq === 4 && s.all)) },
];
// the facts of his capture `u` in `fen`, or null when it is not a clear question
export function swapShape(fen, u) {
  const c = new Chess(fen); if (c.inCheck()) return null;
  const S = swapOf(fen, u); if (!S || S.flags.xray || S.flags.pin || S.flags.check || S.bestStart.net !== S.net) return null;
  const sq = u.slice(2, 4), mine = capturesOn(c, sq).length;
  play(c, u);
  return { mine, his: capturesOn(c, sq).length, seq: S.seq.length, net: S.net, all: S.stopAt >= S.seq.length, king: S.seq.some(x => x.piece === 'k'), target: S.seq[0].takes, piece: S.seq[0].piece };
}
// A saved card names a swap row by its number: an unchanged position (same fen and move) keeps the number it had, any other takes one never
// used before. `next` stays in the file, so the number of a dropped row is not given out again by a later rebuild.
export function numberSwaps(prev, rows) {
  const old = new Map(prev.items.map(r => [`${r.fen}|${r.uci}`, r.n]));
  let next = Math.max(prev.next || 200000, ...prev.items.map(r => r.n + 1));
  const items = rows.map(x => ({ n: old.get(`${x.fen}|${x.uci}`) ?? next++, fen: x.fen, uci: x.uci, net: x.net, level: x.level }));
  return { next, items };
}
// The rows in the file that still pass stay, with their numbers; each step is then filled up from the puzzles. Every row, old or new, must
// pass tools/swap_check.mjs (the whole board, not the count alone): a quick search first, then the stored one the unit test holds it to.
async function makeSwap() {
  const store = loadStore(), prev = load('data/easy-swap.json'), got = SWAP_STEPS.map(() => []), seen = new Set();
  engine ||= await uci('native', { hash: 64 });
  for (const r of prev.items) {
    seen.add(r.fen.split(' ')[0]);
    const i = SWAP_STEPS.findIndex(s => s.level === r.level), s = swapShape(r.fen, r.uci);
    if (i >= 0 && s && SWAP_STEPS[i].ok(s) && !(await checked(store, engine, r.fen, r.uci, r.net))) got[i].push({ fen: r.fen, uci: r.uci, net: r.net, level: r.level, target: s.target });
  }
  saveStore(store);
  console.log('swap kept', got.map((g, i) => `${SWAP_STEPS[i].level}:${g.length}`).join(' '));
  const until = Date.now() + 1000 * +arg('--secs', 1e6), rows = [...order(puzzles(), 'swap'), ...order(load('data/puzzles.json').filter(r => r[3] >= 1300), 'swap')];   // (the harder puzzles' boards last: few easy ones pass)
  const full = () => got.every((g, i) => g.length >= SWAP_STEPS[i].want);
  let at = 0;
  // (`--workers` engines at once, one puzzle each; the quotas are looked at again after every search)
  const engines = [engine, ...await Promise.all(Array.from({ length: +arg('--workers', 1) - 1 }, () => uci('native', { hash: 64 })))];
  await Promise.all(engines.map(async eng => {
    while (at < rows.length && !full() && Date.now() < until) {
      const [, fen0, moves] = rows[at++], fens = [fen0, after(fen0, moves.split(' ')[0])];
      const found = [];
      for (const fen of fens) {
        if (!looksReal(fen) || seen.has(fen.split(' ')[0])) continue;
        for (const m of new Chess(fen).moves({ verbose: true })) {
          if (!m.captured || m.promotion || m.flags.includes('e')) continue;
          const s = swapShape(fen, uciOf(m)); if (!s) continue;
          SWAP_STEPS.forEach((st, i) => { if (st.ok(s)) found.push({ i, fen, uci: uciOf(m), s }); });
        }
      }
      // one question from a puzzle, the step that is shortest of its quota first; no one piece taken in more than 45% of a step
      found.sort((a, b) => got[a.i].length / SWAP_STEPS[a.i].want - got[b.i].length / SWAP_STEPS[b.i].want);
      for (const f of found) {
        const st = SWAP_STEPS[f.i], g = got[f.i], key = f.fen.split(' ')[0];
        const open = () => g.length < st.want && !seen.has(key) && g.filter(x => x.target === f.s.target).length < Math.ceil(st.want * 0.45);
        if (!open()) continue;
        if (swapFault(f.fen, f.uci, f.s.net, await engineFacts(eng, f.fen, f.uci, 100000))) continue;
        if (await checked(store, eng, f.fen, f.uci, f.s.net)) continue;
        if (!open()) continue;
        seen.add(key); g.push({ fen: f.fen, uci: f.uci, net: f.s.net, level: st.level, target: f.s.target }); saveStore(store);
        if (got.flat().length % 10 === 0) console.log('swap', got.map((x, i) => `${SWAP_STEPS[i].level}:${x.length}`).join(' '), 'puzzle', at);
        break;
      }
    }
  }));
  for (const e of engines.slice(1)) e.quit();
  const { next, items } = numberSwaps(prev, got.flat());
  write('data/easy-swap.json', CC0 + ' net: points won or lost on the square, by js/see.js; every row also passes tools/swap_check.mjs.', items, `"next":${next},`);
  console.log('swap', got.map((g, i) => `${SWAP_STEPS[i].level}:${g.length}`).join(' '), 'total', items.length);
}

/* ---------- the engine ---------- */
function linesOf(infos, fen) {
  const flip = fen.split(' ')[1] === 'b' ? -1 : 1, by = new Map();
  for (const l of infos) {
    const m = / score (cp|mate) (-?\d+)/.exec(l), k = +(/ multipv (\d+)/.exec(l)?.[1] || 1), pv = l.split(' pv ')[1];
    if (m && pv && !/ (lowerbound|upperbound) /.test(l)) by.set(k, { t: m[1] === 'mate' ? 'm' : 'c', v: flip * +m[2], pv: pv.split(' ').slice(0, 6) });
  }
  return [...by.keys()].sort((a, b) => a - b).map(k => by.get(k));
}
let engine = null, cachedOnly = false;
const rawFile = arg('--raw'), raw = new Map();
if (rawFile && existsSync(rawFile)) for (const l of readFileSync(rawFile, 'utf8').split('\n')) if (l) { const r = JSON.parse(l); raw.set(r.k, r.l); }
async function search(fen, nodes, multipv) {
  const k = `${fen}|${nodes}|${multipv}`; if (raw.has(k)) return raw.get(k);
  if (cachedOnly) return [];
  engine ||= await uci('native', { hash: 64 });
  const r = await engine.go(fen, nodes, multipv, { fresh: true }), l = linesOf(r.infos, fen);
  raw.set(k, l); if (rawFile) appendFileSync(rawFile, JSON.stringify({ k, l }) + '\n');
  return l;
}
const r1 = x => Math.round(x * 10) / 10;

/* ---------- Punish his mistake ---------- */
export const PUNISH_KINDS = [
  { kind: 'hanging', theme: 'hangingPiece', want: 40, lo: 400, hi: 750 },
  { kind: 'mate1', theme: 'mateIn1', want: 30, lo: 500, hi: 850 },
  { kind: 'fork', theme: 'fork', want: 26, lo: 650, hi: 950 },
  { kind: 'mate2', theme: 'mateIn2', want: 18, lo: 800, hi: 1100 },
];
// the cheap tests of the board: -> the moves that give the same punishment (the puzzle's first), or null
function punishShape(kind, fenAfter, line) {
  const c = new Chess(fenAfter), answer = line[0];
  if (kind === 'mate1') { const all = mates1(c).map(uciOf); return line.length === 1 && all.includes(answer) && all.length <= 4 ? [answer, ...all.filter(u => u !== answer)] : null; }
  if (mates1(c).length) return null;
  if (kind === 'mate2') return line.length === 3 ? [answer] : null;
  if (kind === 'hanging') {
    const S = swapOf(fenAfter, answer); if (!S || S.seq.length !== 1 || S.net < 3) return null; // nothing takes back
    return [answer, ...c.moves({ verbose: true }).filter(m => m.to === answer.slice(2, 4) && m.captured && !m.promotion && uciOf(m) !== answer && captureNet(fenAfter, uciOf(m)) >= S.net).map(uciOf)];
  }
  const t = tacticOf(fenAfter, answer, other(c.turn()));
  return /fork|double attack/.test(t.type) && !play(c, answer).captured ? [answer] : null;
}
// The engine's say: before the mistake the position did not already give this (his chance at least 20 points lower), after it the puzzle's
// move is best; every other move of the same punishment is as good; no move outside them keeps a clear advantage (a mate: no other mate as
// fast). -> [[uci, win], ...] or a word for why it is left out
export function punishJudge(kind, same, me, before, lines) {
  const win = l => winFor(l, me), isMate = (l, n) => l.t === 'm' && win(l) > 50 && Math.abs(l.v) <= n;
  if (!lines.length || !same.includes(lines[0].pv[0])) return 'another best move';
  const top = win(lines[0]), w0 = 100 - winFor(before[0], other(me));
  if (top < 80) return 'not winning';
  if (top - w0 < 20) return 'was there before';
  if (kind === 'mate1' && !isMate(lines[0], 1)) return 'no mate';
  if (kind === 'mate2') { if (!isMate(lines[0], 2) || lines.some(l => isMate(l, 1))) return 'no mate'; }
  const n = kind === 'mate2' ? 2 : 1, good = lines.filter(l => same.includes(l.pv[0]) || (kind === 'mate2' && isMate(l, n)));
  for (const l of lines) {
    if (good.includes(l)) { if (top - win(l) > 5) return 'a same move is worse'; continue; }
    if (kind.startsWith('mate')) { if (isMate(l, n)) return 'another mate'; if (top - win(l) < 5) return 'as good without mate'; }
    else if (win(l) > 60 || top - win(l) < 25) return 'another good move';
  }
  if (kind.startsWith('mate') && good.length === lines.length && lines.length >= 6) return 'too many';
  return lines.map(l => [l.pv[0], r1(win(l))]);
}
// he gave a check with a capture and there are two moves at most, one of them taking it back: the answer asks nothing
export function forcedTake(fen, line) {
  const c = new Chess(fen); play(c, line[0]);
  return c.inCheck() && c.moves().length <= 2 && line[1].slice(2, 4) === line[0].slice(2, 4);
}
async function makePunish() {
  const out = [], why = {}, used = new Set([...load('data/conv-pz.json').items.map(r => r[0])]);
  const rows = order([...load('data/puzzles-low.json'), ...load('data/puzzles.json').filter(r => r[3] < 1500)], 'punish');
  const stop = arg('--secs') ? Date.now() + 1000 * +arg('--secs') : Infinity;
  for (const P of PUNISH_KINDS) {
    let n = 0;
    for (const row of rows) {
      if (n >= P.want || Date.now() > stop) break;
      const [pid, fen, moves, rating, themes] = row, line = moves.split(' ');
      if (used.has(pid) || !themes.split(' ').includes(P.theme) || !looksReal(fen, { diff: 6, pieces: 14 })) continue;
      const fenAfter = after(fen, line[0]), same = punishShape(P.kind, fenAfter, line.slice(1)); if (!same) continue;
      if (forcedTake(fen, line)) continue;
      const base = [pid, fen, moves, rating], read = pzRead(base); if (!read || !read.proof) continue;
      if (P.kind === 'fork' && !(read.proof.mate === false && read.proof.gain >= 3)) continue;
      const me = read.color, before = await search(fen, 200000, 1), lines = await search(fenAfter, 500000, 6);
      const j = punishJudge(P.kind, same, me, before, lines);
      if (typeof j === 'string') { why[j] = (why[j] || 0) + 1; continue; }
      const full = [pid, fen, moves, base[3], PZ_KINDS.indexOf(read.kind), j];
      if (!pzItem(full)) continue;
      out.push(full); used.add(pid); n++;
    }
    // the levels of a kind: its puzzles easiest first, spread evenly from lo to hi
    const mine = out.slice(out.length - n).sort((a, b) => a[3] - b[3] || (a[0] < b[0] ? -1 : 1));
    mine.forEach((r, i) => { r[3] = P.lo + Math.round((P.hi - P.lo) * i / Math.max(1, n - 1) / 10) * 10; });
    console.log('punish', P.kind, n);
  }
  write('data/easy-punish.json', CC0 + ' rows: [puzzle id, fen before the mistake, "mistake punishment...", level, kind, [[move, win chance], ...]].', out);
  console.log('punish total', out.length, JSON.stringify(why));
}

/* ---------- His threats ---------- */
export const THREAT_KINDS = [
  { kind: 'loose', want: 36 },   // the moved piece attacks a piece nothing defends
  { kind: 'bigger', want: 24 },  // a pawn, knight or bishop attacks something worth more
  { kind: 'mate', want: 24 },    // a mate in one
  { kind: 'none', want: 26 },    // the move threatens nothing
];
const CASTLE = new Set(['e1g1', 'e1c1', 'e8g8', 'e8c8']);
// What his move `m` (verbose, in fen0 = before it) sets up, from the board alone: [{ kind, level, target }] (none: [{ kind: 'none' }])
export function threatShape(fen0, m) {
  if (m.promotion || m.flags.includes('e') || (m.piece === 'k' && CASTLE.has(m.from + m.to))) return [];
  const c = new Chess(fen0); play(c, uciOf(m)); if (c.inCheck()) return [];
  const fen1 = c.fen(), nm = nullMoveFen(fen1); if (!nm) return [];
  const n = new Chess(nm), me = other(m.color), out = [];
  const hit = [];
  for (const sq of attacksFrom(n, m.to)) { const p = n.get(sq); if (p && p.color === me && p.type !== 'k' && n.moves({ square: m.to, verbose: true }).some(x => x.to === sq)) hit.push({ sq, p }); }
  const mate = mates1(n).length > 0;
  if (mate) { if (!mates1(new Chess(fen0)).length) out.push({ kind: 'mate', level: 700 }); return out; }
  const wins = hit.map(h => ({ ...h, net: captureNet(nm, m.to + h.sq) })).filter(h => h.net >= 2).sort((a, b) => b.net - a.net);
  if (wins.length === 1) {
    const h = wins[0], defended = n.attackers(h.sq, me).length > 0;
    if (!defended && VAL[h.p.type] >= 3) out.push({ kind: 'loose', level: h.p.type === 'q' ? 400 : h.p.type === 'r' ? 480 : 560, target: h.sq });
    else if (defended && 'pnb'.includes(m.piece) && VAL[h.p.type] > VAL[m.piece]) out.push({ kind: 'bigger', level: h.p.type === 'q' ? 600 : 700, target: h.sq });
  }
  if (!wins.length && !m.captured) out.push({ kind: 'none', level: 0 });
  return out;
}
// a position still worth asking about: the game is not over (a mate threat is as clear when you are far ahead or far behind)
const threatBand = (kind, wb) => (kind === 'mate' ? wb >= 8 && wb <= 95 : wb >= 12 && wb <= 80);
// The engine's say, with the drill's own rules (js/core.js threatOf, quietOf). wb: his chance in fen1, w0: the mover's chance before his
// move; nmLines: the search of the position where he passes. -> true or a word for why it is left out
export function threatJudge(shape, fen1, moved, nmLines, me, wb, w0) {
  if (!threatBand(shape.kind, wb)) return 'one-sided';
  if (wb - (100 - w0) > 15) return 'his move is a mistake';
  const nm = nullMoveFen(fen1), win = l => winFor(l, me);
  if (shape.kind === 'none') {
    if (quietOf(fen1, nmLines, me, wb) !== true) return 'not quiet';
    if (nmLines.some(l => win(l) < wb - 8)) return 'something there';
    if (new Chess(nm).moves({ verbose: true }).some(x => x.captured && captureNet(nm, uciOf(x)) > 0)) return 'something to take';
    return temptOf(nm) ? true : 'nothing tempts';
  }
  const T = threatOf(fen1, nmLines, me, wb);
  if (!T || !T.real) return 'not real';
  if (T.cost < 25 && shape.kind !== 'mate') return 'cheap'; // (a mate threat is real by the drill's own rule, whatever it costs on the scale)
  const acc = new Set(T.accepted.map(u => u.slice(0, 4)));
  if (shape.kind === 'mate') {
    const all = mates1(new Chess(nm)).map(uciOf);
    if (!T.mate || !all.includes(T.move) || all.some(u => !acc.has(u.slice(0, 4)))) return 'mate not named';
    if ([...acc].some(u => !all.some(a => a.startsWith(u)))) return 'another answer';
  } else {
    if (T.mate || T.move.slice(0, 4) !== moved + shape.target) return 'another threat';
    if ([...acc].some(u => u.slice(2, 4) !== shape.target)) return 'another answer';
  }
  // nothing else of his is a threat: every other line leaves you about as you are (beside a mate in one, anything short of the drill's own
  // bar for a threat is not one), and every capture that wins something is an answer
  const slack = shape.kind === 'mate' ? 25 : 8;
  if (nmLines.some(l => !acc.has(l.pv[0].slice(0, 4)) && win(l) < wb - slack)) return 'two threats';
  for (const x of new Chess(nm).moves({ verbose: true })) if (x.captured && !acc.has(x.from + x.to) && captureNet(nm, uciOf(x)) >= 1 && !(shape.kind !== 'mate' && x.to === shape.target)) return 'another capture';
  return true;
}
// the cheap test before any search: a move that lets you win something at once is a mistake, not a threat
function givesAway(fen1, m) {
  const got = m.captured ? VAL[m.captured] : 0;
  return new Chess(fen1).moves({ verbose: true }).some(x => x.captured && captureNet(fen1, uciOf(x)) > (x.to === m.to ? got : 0));
}
async function makeThreats() {
  const got = new Map(THREAT_KINDS.map(k => [k.kind, []])), why = {}, seen = new Set();
  const full = k => got.get(k.kind).length >= k.want;
  let tried = 0;
  const stop = arg('--secs') ? Date.now() + 1000 * +arg('--secs') : Infinity;
  const rows = order(puzzles(), 'threat'), have = new Set();
  // one question from the position `fen0` (before his move) of puzzle `pid`, from the candidate moves `cands`
  async function consider(pid, fen0, cands) {
    const mover = fen0.split(' ')[1], me = other(mover);
    const base = await search(fen0, 200000, 3); if (!base.length) return;
    const w0 = winFor(base[0], mover); if (w0 < 5 || w0 > 92) return;
    // only moves he might really play: a quiet one must be one of the engine's first three, a threat must not lose ground
    const real = cands.filter(x => x.s.kind !== 'none' || base.some(l => l.pv[0] === uciOf(x.m)));
    const rank = x => ['mate', 'bigger', 'loose', 'none'].indexOf(x.s.kind); // the rarest first
    real.sort((a, b) => rank(a) - rank(b));
    let looked = 0;
    for (const { m, s } of real) {
      if (looked >= 3 && !cachedOnly) break;
      if (s.kind === 'none' && got.get('none').length * 3 > have.size + 3) continue;
      const u = uciOf(m), fen1 = after(fen0, u), key = fen1.split(' ')[0]; if (seen.has(key)) continue;
      const lines = await search(fen1, 200000, 1); if (!lines.length) continue;
      looked++; tried++;
      const wb = winFor(lines[0], me);
      if (!threatBand(s.kind, wb) || wb - (100 - w0) > 15) { why['not a position'] = (why['not a position'] || 0) + 1; continue; }
      const nm = await search(nullMoveFen(fen1), 400000, 6); if (!nm.length) continue;
      const j = threatJudge(s, fen1, m.to, nm, me, wb, w0);
      if (j !== true) { why[`${s.kind}: ${j}`] = (why[`${s.kind}: ${j}`] || 0) + 1; continue; }
      const i = got.get(s.kind).length;
      const level = s.kind === 'mate' ? 700 + (i % 6) * 50 : s.kind === 'none' ? 500 + (i % 8) * 50 : s.level;
      const line = l => [l.t, l.v, l.pv.join(' ')];
      got.get(s.kind).push({ id: pid, fen: fen0, m: u, k: s.kind, level, w0: r1(w0), ev: line(lines[0]), nm: nm.map(line) });
      seen.add(key); have.add(pid);
      return;
    }
  }
  const movesOf = (fen, salt) => order(new Chess(fen).moves({ verbose: true }).map(x => [uciOf(x), x]), salt).map(x => x[1]);
  const usable = fen => looksReal(fen, { diff: 4 }) && !new Chess(fen).inCheck();
  const say = label => console.log(label, THREAT_KINDS.map(k => `${k.kind}:${got.get(k.kind).length}`).join(' '), 'tried', tried);
  // the moves that set up a mate in one (kept with the engine results: the look is slow). Only where his king has two free squares or fewer
  function matingMoves(fen) {
    const k = `mates|${fen}`;
    if (raw.has(k) && !raw.get(k).length) return [];
    const all = movesOf(fen, fen);
    if (!raw.has(k)) {
      const found = !boxed(fen) || mates1(new Chess(fen)).length ? [] : all.filter(m => { if ('pk'.includes(m.piece)) return false; const n = nullMoveFen(after(fen, uciOf(m))); return !!n && new Chess(n).moves().some(x => x.endsWith('#')); }).map(uciOf);
      raw.set(k, found); if (rawFile) appendFileSync(rawFile, JSON.stringify({ k, l: found }) + '\n');
    }
    return all.filter(m => raw.get(k).includes(uciOf(m)));
  }
  function boxed(fen) {
    const c = new Chess(fen), mover = c.turn(), him = other(mover), at = c.board().flat().find(p => p && p.type === 'k' && p.color === him).square;
    const f = at.charCodeAt(0) - 97, r = +at[1] - 1; let free = 0;
    for (let x = f - 1; x <= f + 1; x++) for (let y = r - 1; y <= r + 1; y++) {
      if ((x === f && y === r) || x < 0 || x > 7 || y < 0 || y > 7) continue;
      const sq = 'abcdefgh'[x] + (y + 1), p = c.get(sq);
      if (!(p && p.color === him) && !c.attackers(sq, mover).length) free++;
    }
    return free <= 2;
  }
  // first everything the kept results already answer, then new searches for the kinds still short
  async function pass(cached, only) {
    cachedOnly = cached;
    for (const row of rows) {
      const wanted = THREAT_KINDS.filter(k => !full(k) && (!only || only.includes(k.kind))).map(k => k.kind);
      if (!wanted.length || (!cached && Date.now() > stop)) break;
      const [pid, fen0, moves] = row;
      if (have.has(pid)) continue;
      // a mate threat is rare: it is looked for after every move of the puzzle too
      const fens = [fen0];
      if (only) { const c = new Chess(fen0); for (const u of moves.split(' ')) { play(c, u); fens.push(c.fen()); } }
      for (const fen of fens) {
        if (have.has(pid)) break;
        if (cached && !raw.has(`${fen}|200000|3`)) continue;
        if (!cached && only && Date.now() > stop) break;
        if (!usable(fen)) continue;
        const cands = [];
        for (const m of only ? matingMoves(fen) : movesOf(fen, pid)) {
          for (const s of threatShape(fen, m)) {
            if (!wanted.includes(s.kind)) continue;
            if (s.kind !== 'none' && givesAway(after(fen, uciOf(m)), m)) continue;
            cands.push({ m, s });
          }
          if (only && cands.length >= 2) break;
        }
        if (cands.length) await consider(pid, fen, cands);
      }
    }
  }
  await pass(true); say('kept:');
  await pass(true, ['mate']); say('kept mates:');
  await pass(false, ['mate']); say('new mates:');
  await pass(false); say('new:');
  const items = [...got.values()].flat();
  write('data/easy-threats.json', CC0 + ' fen: before his move m. ev: the line after it; nm: the lines if you pass ([type, value for White, moves]).', items);
  console.log('threats', THREAT_KINDS.map(k => `${k.kind}:${got.get(k.kind).length}`).join(' '), 'total', items.length, JSON.stringify(why));
}

if (process.argv[1] && process.argv[1].endsWith('make_easy.mjs')) {
  const what = process.argv[2];
  if (what === 'swap') await makeSwap();
  else if (what === 'punish') await makePunish();
  else if (what === 'threats') await makeThreats();
  else { console.error('usage: node tools/make_easy.mjs swap|punish|threats [--raw file]'); process.exit(1); }
  if (engine) engine.quit();
}
