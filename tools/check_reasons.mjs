// Are the app's "why that move is bad" sentences true? Runs every generator of them over real mistakes and checks each claim on the board and
// against a stronger engine than the app's (native Stockfish, many more nodes), with its own material count (not js/trade.js or js/see.js).
//
//   CT_BACKUP=<backup.json> node tools/check_reasons.mjs --cache <dir outside the repo> [--set tune|fresh|all] [--n 600]
//        [--only punish] [--app <dir>] [--examples 4] [--sample 60 --surface review|wrong|puzzle|best --lang en|he] [--out <file>] [--jobs 3]
//
// Mistakes: the moments classifyGame finds in the games of CT_BACKUP (read at run time, never written) and of data/games-seed*.json.
// Games are split in two by a hash of their id: "tune" (what a fix may be tuned on) and "fresh". Searches are cached in --cache.
// A surface is what one screen says after a bad move: review (the coach's sentence), wrong (drills, lessons, openings, key moments),
// puzzle, best (the answer of "find better"). Each sentence is one of:
//   false   a claim in it does not hold      reason  it names what happens on the board
//   vague   true, but no reason (only "worse", an evaluation, a general rule)      none    nothing, or only the better move
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { uci as startEngine } from './sfnode.mjs';

const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
// --app <dir>: run the generators of another checkout (a copy of an older commit's js/ and lib/), for a before and after
const APP = pathToFileURL(resolve(arg('app', new URL('..', import.meta.url).pathname)) + '/').href, load = f => import(APP + f);
const { Chess } = await load('lib/chess.js');
const { classifyGame, fensOf, uciToSan, winFor, threatOf, nullMoveFen } = await load('js/core.js');
const X = await load('js/explain.js');
const B = await load('js/bscreen.js');
const F = await load('js/facts.js').catch(() => null); // (an older checkout has none)
const { T: RT } = await load('js/reviewtext.js');
const { T: TT } = await load('js/thrtext.js');
const I18N = await load('js/i18n.js');

const ROOT = new URL('..', import.meta.url).pathname;
const CACHE = resolve(arg('cache', process.env.CT_CACHE || ''));
if (!arg('cache', process.env.CT_CACHE) || CACHE.startsWith(resolve(ROOT))) { console.error('give --cache <dir>, outside the repository'); process.exit(1); }
mkdirSync(CACHE, { recursive: true });
const SET = arg('set', 'tune'), N = +arg('n', 600), JOBS = +arg('jobs', 3), REF_NODES = +arg('ref-nodes', 700000), APP_NODES = 150000;

/* ---------- positions ---------- */
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
function sources() {
  const read = f => JSON.parse(readFileSync(f, 'utf8'));
  const out = [];
  if (process.env.CT_BACKUP) out.push(['backup', Object.values(read(process.env.CT_BACKUP).games)]);
  else console.error('CT_BACKUP is not set: the public games only');
  out.push(['seed', read(join(ROOT, 'data/games-seed.json'))], ['seed2', read(join(ROOT, 'data/games-seed-bi-p.json'))]);
  return out;
}
function mistakes() {
  const by = {};
  for (const [src, games] of sources()) for (const g of games) {
    if (!g.ev || !g.ev.length || g.startFen) continue;
    const half = hash(String(g.id)) % 2 ? 'fresh' : 'tune';
    // (the backup's games are few: all of them are tuned on, and the fresh set is public games only)
    if (SET !== 'all' && (src === 'backup' ? SET === 'fresh' : half !== SET)) continue;
    for (const e of classifyGame(g).events) if (g.ev[e.ply + 1] && g.ev[e.ply + 1].l.length) (by[src] ||= []).push({ src, g, e, key: hash(g.id + ':' + e.ply) });
  }
  // every mistake of the backup, the rest shared between the two public sets, in a fixed pseudo-random order
  for (const k in by) by[k].sort((a, b) => a.key - b.key);
  const mine = by.backup || [], rest = Math.max(0, N - mine.length);
  // --skip K: pass over the first K public mistakes of the order, for a set nobody has looked at
  const off = +arg('skip', 0) / 2;
  return [...(off ? [] : mine), ...(by.seed || []).slice(off, off + Math.ceil(rest / 2)), ...(by.seed2 || []).slice(off, off + Math.floor(rest / 2))];
}

/* ---------- engines (cached) ---------- */
const cacheFile = join(CACHE, 'searches.jsonl'), cache = new Map();
if (existsSync(cacheFile)) for (const l of readFileSync(cacheFile, 'utf8').split('\n')) if (l) try { const [k, v] = JSON.parse(l); cache.set(k, v); } catch (e) { /* a cut line */ }
function parse(fen, infos) {
  const white = fen.split(' ')[1] === 'w', lines = [];
  for (const s of infos) {
    if (/ (lowerbound|upperbound) /.test(s)) continue;
    const m = / score (cp|mate) (-?\d+)/.exec(s), pv = / pv (.+)$/.exec(s); if (!m || !pv) continue;
    const k = +(/ multipv (\d+)/.exec(s) || [0, 1])[1] - 1;
    lines[k] = { t: m[1] === 'mate' ? 'm' : 'c', v: (white ? 1 : -1) * +m[2], pv: pv[1].trim().split(' ') };
  }
  return { b: lines[0] ? lines[0].pv[0] : null, l: lines.filter(Boolean) };
}
const pool = { app: [], ref: [] };
async function search(kind, fen, multipv = 1) {
  const app = kind.startsWith('app'), nodes = app ? +(kind.split(':')[1] || APP_NODES) : REF_NODES, key = `${app ? 'app' : 'ref'}|${nodes}|${multipv}|${fen}`;
  if (cache.has(key)) return cache.get(key);
  const c = new Chess(fen);
  if (c.isGameOver() && !c.moves().length) return { b: null, l: [] };
  const p = pool[app ? 'app' : 'ref']; const e = p.pop() || await startEngine(app ? 'lite' : 'native', { hash: app ? 32 : 128 });
  const { infos } = await e.go(fen, nodes, multipv, { fresh: true });
  p.push(e);
  const r = parse(fen, infos);
  cache.set(key, r); appendFileSync(cacheFile, JSON.stringify([key, r]) + '\n');
  return r;
}

/* ---------- this tool's own board facts ---------- */
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const TYPE = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
const mv = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const san = (c, s) => { try { return c.move(s); } catch (e) { return null; } };
const after = (fen, ...ucis) => { const c = new Chess(fen); for (const u of ucis) if (!mv(c, u)) return null; return c; };
const flip = col => (col === 'w' ? 'b' : 'w');
const counts = (c, col) => { const k = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }; for (const row of c.board()) for (const s of row) if (s && s.color === col) k[s.type]++; return k; };
const balance = (c, me) => { const a = counts(c, me), b = counts(c, flip(me)); let s = 0; for (const t in VAL) s += VAL[t] * (a[t] - b[t]); return s; };
// material for the side to move once the captures are played out (either side may stop); the counts where that leaves the board
function quiet(c, alpha = -99, beta = 99, depth = 0) {
  const me = c.turn();
  let best = balance(c, me), at = [counts(c, 'w'), counts(c, 'b')];
  if (best >= beta || depth >= 8) return { v: best, at };
  if (best > alpha) alpha = best;
  const caps = c.moves({ verbose: true }).filter(m => m.captured).sort((a, b) => (VAL[b.captured] * 10 - VAL[b.piece]) - (VAL[a.captured] * 10 - VAL[a.piece]));
  for (const m of caps) {
    c.move(m); const r = quiet(c, -beta, -alpha, depth + 1); c.undo();
    if (-r.v > best) { best = -r.v; at = r.at; }
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return { v: best, at };
}
// Along a line from `fen`, what `me` is down (pawns) and which pieces, settled after 6, 8, 10 and 12 moves: the middle one of the four.
function settled(fen, pv, me, base = fen) {
  const b = new Chess(base), b0 = balance(b, me), mine0 = counts(b, me), his0 = counts(b, flip(me));
  const out = [];
  for (const k of [6, 8, 10, 12]) {
    const c = new Chess(fen); for (const u of pv.slice(0, k)) if (!mv(c, u)) break;
    const q = quiet(c), v = c.turn() === me ? q.v : -q.v, at = { w: q.at[0], b: q.at[1] };
    const lost = {}, won = {};
    for (const t in NAME) { lost[t] = mine0[t] - at[me][t]; won[t] = his0[t] - at[flip(me)][t]; }
    out.push({ down: b0 - v, lost, won, mated: c.isCheckmate() && c.turn() === me });
  }
  const s = [...out].sort((x, y) => x.down - y.down);
  return { down: s[2].down, low: s[1].down, lost: s[2].lost, won: s[2].won, all: out };
}
// does the piece on `from` attack `to`, as the board has it now (whoever's turn)?
function attacks(c, from, to) {
  const p = c.get(from); if (!p) return false;
  const dx = to.charCodeAt(0) - from.charCodeAt(0), dy = +to[1] - +from[1], ax = Math.abs(dx), ay = Math.abs(dy);
  const clear = () => { const sx = Math.sign(dx), sy = Math.sign(dy); for (let i = 1; i < Math.max(ax, ay); i++) if (c.get(String.fromCharCode(from.charCodeAt(0) + sx * i) + (+from[1] + sy * i))) return false; return true; };
  if (p.type === 'p') return ax === 1 && dy === (p.color === 'w' ? 1 : -1);
  if (p.type === 'n') return (ax === 1 && ay === 2) || (ax === 2 && ay === 1);
  if (p.type === 'k') return Math.max(ax, ay) === 1;
  if ((p.type === 'b' && ax !== ay) || (p.type === 'r' && ax && ay) || (p.type === 'q' && ax !== ay && ax && ay) || (!ax && !ay)) return false;
  return clear();
}
const squareOf = (c, type, color) => { for (const row of c.board()) for (const s of row) if (s && s.type === type && s.color === color) return s.square; return null; };
// what `by` wins by capturing on `sq` (legal captures, either side may stop); 0 when no capture there pays
function exchange(c, sq) {
  const t = c.get(sq); if (!t) return 0;
  let best = 0;
  for (const m of c.moves({ verbose: true }).filter(x => x.to === sq && x.captured)) { c.move(m); best = Math.max(best, VAL[m.captured] - exchange(c, sq)); c.undo(); }
  return best;
}
const otherToMove = fen => { const p = fen.split(' '); p[1] = flip(p[1]); p[3] = '-'; try { return new Chess(p.join(' ')); } catch (e) { return null; } };

/* ---------- reading the claims ---------- */
const S = '(?:O-O-O|O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?';
const PC = '(pawn|knight|bishop|rook|queen|king)';
// what a phrase like "a knight for a pawn" says is lost: { value (pawns), lost: [types], got: [types] }
function claimed(words) {
  const num = { a: 1, two: 2, three: 3, four: 4 };
  const list = s => { const out = []; for (const m of s.matchAll(/(a|two|three|four|your) (pawn|knight|bishop|rook|queen)s?/g)) for (let i = 0; i < (num[m[1]] || 1); i++) out.push(TYPE[m[2]]); return out; };
  const sum = l => l.reduce((a, t) => a + VAL[t], 0);
  let m;
  if (words === 'a piece') return { value: 3, lost: [], got: [] };
  if (words === 'material') return { value: 1, lost: [], got: [] };
  if ((m = /^a (queen|rook)'s worth of material$/.exec(words))) return { value: VAL[TYPE[m[1]]], lost: [], got: [] };
  if (words === 'material worth a pawn') return { value: 1, lost: [], got: [] };
  if ((m = /^material worth (\d+) pawns$/.exec(words))) return { value: +m[1], lost: [], got: [] };
  if ((m = /^the exchange \(a rook for a (knight|bishop)\)$/.exec(words))) return { value: 2, lost: ['r'], got: [TYPE[m[1]]] };
  if (words === 'the exchange') return { value: 2, lost: ['r'], got: [] };
  const [a, b] = words.split(' for '), lost = list(a), got = b ? list(b) : [];
  if (!lost.length) return null;
  return { value: sum(lost) - sum(got), lost, got };
}

async function refAfterMove(ctx, sanOrUci, fromFen = ctx.fenAfter) {
  const c = new Chess(fromFen), m = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(sanOrUci) ? mv(c, sanOrUci) : san(c, sanOrUci);
  if (!m) return null;
  const u = m.from + m.to + (m.promotion || '');
  if (fromFen === ctx.fenAfter && ctx.ref.after.l[0] && ctx.ref.after.l[0].pv[0] === u) return { u, pv: ctx.ref.after.l[0].pv, line: ctx.ref.after.l[0], c, m };
  if (!c.moves().length) return { u, pv: [u], line: null, c, m };
  const r = await search('ref', c.fen());
  return { u, pv: [u, ...(r.l[0] ? r.l[0].pv : [])], line: r.l[0] || null, c, m };
}
const w = (line, me) => (line ? winFor(line, me) : null);
const bandOf = (l, me) => { if (!l) return null; if (l.t === 'm') return (l.v > 0) === (me === 'w') ? 7 : -7; const v = (me === 'w' ? l.v : -l.v) / 100; return v >= 3 ? 3 : v >= 1.5 ? 2 : v >= 0.5 ? 1 : v > -0.5 ? 0 : v > -1.5 ? -1 : v > -3 ? -2 : -3; };
const BAND = { winning: 3, 'clearly better': 2, 'a bit better': 1, 'about equal': 0, 'a bit worse': -1, 'clearly worse': -2, losing: -3 };
// a band word holds when the stronger engine's evaluation is that band or the next, on the same side of level
function bandHolds(word, line, me) {
  const b = bandOf(line, me); if (b == null) return true;
  if (/forced mate|getting mated/.test(word)) return /getting/.test(word) ? b === -7 || line.v === 0 : b === 7;
  const a = BAND[word.replace(/^(only|still) /, '')]; if (a == null) return true;
  const v = line.t === 'm' ? b > 0 ? 3 : -3 : b;
  return Math.abs(a - v) <= 1;
}

// The claims of one sentence -> { claims: [{ what, ok }], reason: it names something that happens, none: it gives no reason at all }
async function check(sentence, ctx) {
  const claims = [], me = ctx.me, him = flip(me);
  const claim = (what, ok) => { claims.push({ what, ok: !!ok }); return !!ok; };
  let reason = false, none = false, rest = String(sentence).replace(/⁦|⁩/g, '').trim();
  const ref = ctx.ref, bestW = w(ref.before.l[0], me), playedW = ref.after.l[0] ? w(ref.after.l[0], me) : null;
  const drop = bestW != null && playedW != null ? bestW - playedW : null;
  // the material a line costs me, from the position before my move (the piece I took counts)
  const costOf = pv => settled(ctx.fenAfter, pv, me, ctx.fenBefore);
  const material = (what, words, st) => {
    const C = claimed(words); if (!C) return claim(`${what}: unreadable "${words}"`, false);
    let ok = st.down >= Math.max(1, C.value - (C.value >= 3 ? 1 : 0));
    claim(`${what}: ${C.value} pawns`, ok || st.all.every(x => x.mated));
    // the pieces it names are the ones that go, and do not come back
    for (const t of new Set(C.lost)) claim(`${what}: loses the ${NAME[t]}`, st.lost[t] >= 1 || st.all.filter(x => x.lost[t] >= 1).length >= 2);
    for (const t of new Set(C.got)) claim(`${what}: gets a ${NAME[t]} back`, st.won[t] >= 1 || st.all.filter(x => x.won[t] >= 1).length >= 2);
    return ok;
  };
  const replyLine = async s => { const r = await refAfterMove(ctx, s); if (!claim(`reply ${s} is legal`, r)) return null; return r; };
  const better = s => { // `s` is named as the better move
    const c = new Chess(ctx.fenBefore), m = san(c, s);
    if (!claim(`${s} is legal`, m)) return;
    ctx.betterNamed = m.from + m.to + (m.promotion || '');
  };
  const checkBetter = async () => {
    if (!ctx.betterNamed || ctx.betterNamed === ctx.uci) return;
    let line = ref.before.l.find(l => l.pv[0] === ctx.betterNamed);
    if (!line) { const c = after(ctx.fenBefore, ctx.betterNamed); if (!c.moves().length) return; line = (await search('ref', c.fen())).l[0]; }
    claim('the better move is better', w(line, me) - playedW >= 3 || (line.t === 'm' && w(line, me) > 50));
    claim('the better move is a good one', bestW - w(line, me) <= 10);
  };
  // the story ("Here is what happens: ...") is replayed move by move along the app's own line
  let story = null, si = 0;
  const step = s => {
    if (!story) return null;
    const c = new Chess(story.fen()), x = mv(c, ctx.appReply.pv[si] || '');
    if (!x || x.san !== s) return null;
    story = c; si++; return { board: c, moved: x };
  };
  let m;
  const eat = re => { const x = re.exec(rest); if (x) rest = rest.slice(x[0].length).trim(); return x; };
  while (rest) {
    ctx.betterNamed = null;
    if ((m = eat(new RegExp(`^(?:${S}\\? )?He answers (${S}), (pinning|trapping) your ${PC} on ([a-h][1-8])(?: to your king)?\\.`))) || (m = eat(new RegExp(`^After ${S}, (${S}) (pins|traps) your ${PC} on ([a-h][1-8])(?: to your king)?\\.`)))) {
      const r = await replyLine(m[1]); reason = true;
      // ("pins" claims the pin and no more; "traps" claims the piece is lost)
      if (r && /^pin/.test(m[2])) { const [there, , , pinned] = trapClaims(r.c, m[4], TYPE[m[3]], me, true); claim(there[0], there[1]); claim(pinned[0], pinned[1]); claim('good for him', holdsFor(r, ctx)); }
      else if (r) { for (const [what, ok] of trapClaims(r.c, m[4], TYPE[m[3]], me)) claim(what, ok); claim('the trap costs material', (r.line && r.line.t === 'm') || costOf(r.pv).down >= 1); }
    } else if (await fact(eat, ctx, claim, better)) reason = true;
    else if ((m = eat(new RegExp(`^(${S}) is not bad, but there is (?:a stronger move|something much stronger)\\.`)))) claim('not a big drop', drop >= 0 && drop <= 20);
    else if ((m = eat(new RegExp(`^Best was (${S})\\.`)))) { better(m[1]); none = true; }
    else if ((m = eat(new RegExp(`^The best move was (${S})\\.`)))) { better(m[1]); none = true; }
    else if (eat(/^(That was a good move\.|That was the best move\.)/)) none = true;
    else if (eat(/^Here is what happens:/)) { story = new Chess(ctx.fenAfter); si = 0; }
    else if ((m = eat(new RegExp(`^(${S})\\? He has (${S}), and it leads to mate\\.`)))) {
      const r = await replyLine(m[2]); reason = true;
      if (r) claim('leads to mate', (r.c.isCheckmate()) || (r.line && r.line.t === 'm' && (r.line.v > 0) === (him === 'w')));
    } else if ((m = eat(new RegExp(`^(${S})\\? He answers (${S}) and wins (.+?)\\.(?!\\d)( He gives some of it back later\\.)?(?=$| [A-Z])`)))) {
      const r = await replyLine(m[2]); reason = true;
      if (r) { const st = costOf(r.pv); if (m[4]) claim('wins material at first', st.all.some(x => x.down >= 1) || settled(ctx.fenAfter, r.pv.slice(0, 2), me, ctx.fenBefore).down >= 1); else material('he wins', m[3], st); claim('the move is bad', drop >= 5); }
    } else if ((m = eat(new RegExp(`^(${S}) misses a forced mate in (\\d+)\\.`)))) {
      reason = true; const b = ref.before.l[0];
      claim('a forced mate was there', b.t === 'm' && (b.v > 0) === (me === 'w') && Math.abs(b.v) <= +m[2] + 1);
      claim('and is gone', !(ref.after.l[0] && ref.after.l[0].t === 'm' && (ref.after.l[0].v > 0) === (me === 'w')));
    } else if ((m = eat(new RegExp(`^(${S}) misses a way to get a new queen\\.`)))) {
      reason = true; claim('the best line queens', ref.before.l[0].pv.slice(0, 16).some((u, i) => i % 2 === 0 && u[4]) && drop >= 5);
    } else if ((m = eat(new RegExp(`^(${S}) misses a move that wins (.+?)\\.(?!\\d)`)))) {
      reason = true; const C = claimed(m[2]), st = settled(ctx.fenBefore, ref.before.l[0].pv, me);
      claim('the better move wins that', C && -st.down >= Math.max(1, C.value - (C.value >= 3 ? 1 : 0)));
      claim('the played move does not', ref.after.l[0] && costOf(ref.after.l[0].pv).down > -Math.max(1, (C ? C.value : 1)));
    } else if ((m = eat(new RegExp(`^(${S}) is an even trade after (${S}), but your chances fall from (\\d+)% to (\\d+)%\\.`)))) {
      const r = await replyLine(m[2]); reason = true;
      if (r) claim('material comes out even', Math.abs(costOf(r.pv).down) <= 1);
      claim('chances fall', drop >= 5 && Math.abs(bestW - +m[3]) <= 20 && Math.abs(playedW - +m[4]) <= 20);
    } else if ((m = eat(new RegExp(`^(${S}) is an even trade after (${S}), but it leaves you (.+?)\\.(?!\\d)`)))) {
      const r = await replyLine(m[2]);
      if (r) claim('material comes out even', Math.abs(costOf(r.pv).down) <= 1);
      claim(`leaves you ${m[3]}`, bandHolds(m[3], ref.after.l[0], me));
    } else if ((m = eat(new RegExp(`^(${S}) is clearly weaker: he answers (${S}) and your position gets worse\\.`)))) {
      await replyLine(m[2]); claim('clearly weaker', drop >= 8);
    } else if ((m = eat(new RegExp(`^(${S}) is not the best: he answers (${S})(, and your chances fall from (\\d+)% to (\\d+)%)?\\.`)))) {
      await replyLine(m[2]); claim('not the best', drop > 2);
    } else if ((m = eat(new RegExp(`^(${S}) is a mistake: your winning chances drop from (\\d+)% to (\\d+)%\\.`)))) {
      claim('chances fall', drop >= 5 && Math.abs(bestW - +m[2]) <= 20 && Math.abs(playedW - +m[3]) <= 20);
    } else if ((m = eat(new RegExp(`^(${S}) allows a back-rank mate: (${S})\\.`)))) {
      const r = await replyLine(m[2]); reason = true; if (r) claim('is mate', r.c.isCheckmate());
    } else if ((m = eat(new RegExp(`^(${S}) allows checkmate: (${S})\\.`)))) {
      const r = await replyLine(m[2]); reason = true; if (r) claim('is mate', r.c.isCheckmate());
    } else if ((m = eat(new RegExp(`^(${S}) allows mate in (\\d+): (${S}) starts it\\.`)))) {
      await replyLine(m[3]); reason = true; const l = ref.after.l[0];
      claim('the mate is forced', l && l.t === 'm' && (l.v > 0) === (him === 'w'));
    } else if ((m = eat(new RegExp(`^(${S}) misses checkmate: (${S})\\.`)))) {
      reason = true; const c = new Chess(ctx.fenBefore), x = san(c, m[2]); claim('is mate', !!x && c.isCheckmate());
    } else if ((m = eat(new RegExp(`^(${S}) is checkmate\\.`)))) {
      reason = true; const st = step(m[1]); const c = st ? st.board : new Chess(ctx.lineFen || ctx.fenBefore), x = st ? st.moved : san(c, m[1]); claim('is mate', x ? c.isCheckmate() : /#$/.test(m[1]));
    } else if (eat(/^It ends in checkmate\./)) { reason = true; claim('mate', ref.before.l[0].t === 'm'); }
    else if ((m = eat(/^At the end of the line you have won (.+?)\.(?!\d)/))) {
      reason = true; const C = claimed(m[1]), st = settled(ctx.fenBefore, ref.before.l[0].pv, me); claim('wins that', C && -st.down >= C.value - 1);
    } else if ((m = eat(new RegExp(`^After (${S}), your ${PC} on ([a-h][1-8]) can be taken\\.`)))) {
      reason = true; const c = new Chess(ctx.fenAfter), p = c.get(m[3]);
      claim(`your ${m[2]} stands on ${m[3]}`, p && p.color === me && p.type === TYPE[m[2]]);
      claim('can be taken with profit', p && exchange(c, m[3]) >= 1);
      claim('the loss is real', ref.after.l[0] && costOf(ref.after.l[0].pv).down >= 1 && drop >= 5);
    } else if ((m = eat(new RegExp(`^Your ${PC} on ([a-h][1-8]) was already under attack, and (${S}) didn't deal with it\\.`)))) {
      reason = true; const n = otherToMove(ctx.fenBefore);
      claim('was attacked before', n && n.moves({ verbose: true }).some(x => x.to === m[2] && x.captured === TYPE[m[1]]));
      claim('can be taken now', exchange(new Chess(ctx.fenAfter), m[2]) >= 1);
    } else if ((m = eat(new RegExp(`^He captures it with (${S})\\. You win some of it back, but (at the end of the line you are (.+?) down|the line wins him (.+?))\\.(?!\\d)`)))) {
      const r = await replyLine(m[1]); reason = true;
      if (r) material('at the end', m[3] || m[4], costOf(r.pv));
    } else if ((m = eat(new RegExp(`^He captures it with (${S})(, and the line wins him (.+?))?\\.`)))) {
      const r = await replyLine(m[1]); reason = true;
      if (r) { claim('it captures', r.m.captured); if (m[3]) material('the line wins him', m[3], costOf(r.pv)); }
    } else if ((m = eat(new RegExp(`^After (${S}), he can take your ${PC} on ([a-h][1-8]), but you take back: (${S}) (${S})\\.`)))) {
      reason = true; const c = new Chess(ctx.fenAfter); claim('the trade is legal', san(c, m[4]) && san(c, m[5])); ctx.lineFen = c.fen(); ctx.tradeSans = [m[4], m[5]];
    } else if ((m = eat(new RegExp(`^Then (${S}) takes your ${PC} on ([a-h][1-8]), and the line wins him (.+?)\\.(?!\\d)`)))) {
      reason = true; const c = new Chess(ctx.fenAfter); for (const s of ctx.tradeSans || []) san(c, s);
      const x = san(c, m[1]); claim('the next capture is legal', x && x.captured === TYPE[m[2]] && x.to === m[3]);
      const r = ctx.tradeSans && await replyLine(ctx.tradeSans[0]); if (r) material('the line wins him', m[4], costOf(r.pv));
    } else if ((m = eat(new RegExp(`^After (${S}), (${S}) is a (knight fork|pawn fork|double attack): it hits your (.+?)\\.(?!\\d)`)))) {
      const r = await replyLine(m[2]); reason = true;
      if (r) {
        for (const x of m[4].split(' and ')) { const y = new RegExp(`${PC} on ([a-h][1-8])`).exec(x); const p = y && r.c.get(y[2]); claim(`hits your ${x}`, p && p.color === me && p.type === TYPE[y[1]] && attacks(r.c, r.m.to, y[2])); }
        ctx.forkReply = r; claim('the fork wins something', costOf(r.pv).down >= 1 || drop >= 10);
      }
    } else if ((m = eat(/^The line wins him (.+?)\.(?!\d)/))) {
      reason = true; material('the line wins him', m[1], costOf((ctx.forkReply || { pv: (ref.after.l[0] || { pv: [] }).pv }).pv));
    } else if ((m = eat(new RegExp(`^After (${S}), (${S}) is a discovered check, and he wins (.+?) with the follow-up\\.`)))) {
      const r = await replyLine(m[2]); reason = true;
      if (r) { const k = squareOf(r.c, 'k', me); claim('discovered check', r.c.inCheck() && !attacks(r.c, r.m.to, k)); material('he wins', m[3], costOf(r.pv)); }
    } else if ((m = eat(new RegExp(`^After (${S}), (${S}) comes with check, and the follow-up (wins him (.+?)|leaves you (.+?))\\.(?!\\d)`)))) {
      const r = await replyLine(m[2]);
      if (r) { claim('gives check', r.c.inCheck()); if (m[4]) { reason = true; material('he wins', m[4], costOf(r.pv)); } else claim(`leaves you ${m[5]}`, stand(m[5], ctx)); }
    } else if ((m = eat(new RegExp(`^After (${S}), the line ((?:${S} ?)+?) leaves you (.+?)\\.(?!\\d)`)))) {
      claim(`leaves you ${m[3]}`, stand(m[3], ctx));
    } else if ((m = eat(new RegExp(`^He answers (${S}), checkmate\\.`)))) {
      const r = await replyLine(m[1]); reason = true; if (r) claim('is mate', r.c.isCheckmate());
    } else if ((m = eat(new RegExp(`^He answers (${S})( with check)?, and moving that piece uncovers an attack by his ${PC} on ([a-h][1-8]) against your ${PC} on ([a-h][1-8]): a discovered attack\\.( It comes with check, so you must answer the check first\\.)?`)))) {
      const r = await replyLine(m[1]); reason = true;
      if (r) { claim('uncovered attack', attacks(r.c, m[4], m[6]) && r.m.to !== m[4] && !attacks(new Chess(ctx.fenAfter), m[4], m[6])); claim('the discovered attack costs something', drop >= 5); }
    } else if ((m = eat(new RegExp(`^He answers (${S}), taking your ${PC} on ([a-h][1-8])( with check)?\\.`)))) {
      const r = await replyLine(m[1]); reason = true;
      if (r) { claim('takes that', r.m.captured === TYPE[m[2]] && r.m.to === m[3]); claim('good for him', holdsFor(r, ctx)); claim('it is a loss, not a trade', costOf(r.pv).down >= 1); }
    } else if ((m = eat(new RegExp(`^He answers (${S}) with check\\.`)))) {
      const r = await replyLine(m[1]); if (r) { claim('gives check', r.c.inCheck()); claim('good for him', holdsFor(r, ctx)); }
    } else if ((m = eat(new RegExp(`^He answers (${S}), attacking your ${PC} on ([a-h][1-8])\\.`)))) {
      const r = await replyLine(m[1]); reason = true;
      if (r) { claim('attacks that', r.c.get(m[3]) && attacks(r.c, r.m.to, m[3])); const n = otherToMove(r.c.fen()); claim('the attack is a threat', !n || exchange(n, m[3]) >= 1); claim('good for him', holdsFor(r, ctx)); }
    } else if ((m = eat(new RegExp(`^His best answer is (${S})\\.`)))) {
      const r = await replyLine(m[1]); if (r) claim('a good answer', holdsFor(r, ctx)); none = true;
    } else if ((m = eat(new RegExp(`^He answers (${S}), and the line ((?:${S} ?)+?) (wins him (.+?)|leaves you (.+?))\\.(?!\\d)`)))) {
      const r = await replyLine(m[1]);
      if (r) { if (m[4]) { reason = true; material('the line wins him', m[4], costOf(r.pv)); } else claim(`leaves you ${m[5]}`, stand(m[5], ctx)); }
    } else if ((m = eat(new RegExp(`^The problem only shows a few moves later: ((?:${S} ?)+)\\.`)))) none = true;
    else if ((m = eat(new RegExp(`^After (${S}) you are still (.+?), but a little worse off than after (${S})\\.`)))) { claim(`leaves you ${m[2]}`, stand(m[2], ctx)); better(m[3]); none = true; }
    else if ((m = eat(new RegExp(`^After (${S}) you are (.+? instead (?:of )?.+?)\\.(?!\\d)`)))) { claim(`leaves you ${m[2]}`, stand(m[2], ctx)); none = true; }
    else if (eat(/^This one is beyond what you can be expected to see, so it is not counted against you\./)) { /* a note */ }
    else if ((m = eat(new RegExp(`^(His|You) (king walks towards the centre\\. In an endgame an active king is worth a lot|pawn moves forward( with check)?, deep into your half|rook becomes active\\. In rook endings an active rook is often worth a pawn)\\.`)))) { /* a general remark */ }
    else if ((m = eat(/^The better move was (a capture|a check|a pawn move|a king move|a rook move|a queen move|a bishop move|a knight move)\. Before you move, look at what each pawn push, check and capture does\./))) { /* a general rule */ }
    else if ((m = eat(new RegExp(`^His last move, (${S}), was a mistake(, and (${S}) punishes it)?\\.`)))) {
      claim('his last move was a mistake', ctx.ref.prev && ctx.ref.prev.l[0] && bestW - winFor(ctx.ref.prev.l[0], me) >= 7);
      if (m[3]) { better(m[3]); reason = true; }
    } else if ((m = eat(new RegExp(`^(${S}) was there for you\\.`)))) better(m[1]);
    else if ((m = eat(new RegExp(`^(${S}) was the best (answer|move), but you stay (.+?)\\.(?!\\d)`)))) { better(m[1]); claim(`you stay ${m[3]}`, bandHolds(m[3], ref.before.l[0], me)); }
    else if ((m = eat(new RegExp(`^(${S}) was the best (answer|move): it leaves you (.+?) instead of (.+?)\\.(?!\\d)`)))) { better(m[1]); claim(`bands ${m[3]} / ${m[4]}`, bandHolds(m[3], ref.before.l[0], me) && bandHolds(m[4], ref.after.l[0], me)); }
    else if ((m = eat(new RegExp(`^The line ((?:${S} ?)+?) wins (.+?)\\.(?!\\d)`)))) {
      reason = true; const C = claimed(m[2]), st = settled(ctx.fenBefore, ref.before.l[0].pv, me);
      claim('the line wins that', C && -st.down >= Math.max(1, C.value - (C.value >= 3 ? 1 : 0)));
    } else if ((m = eat(new RegExp(`^After the line ((?:${S} ?)+?) you are (.+?)\\.(?!\\d)`)))) claim(`you are ${m[2]}`, bandHolds(m[2], ref.before.l[0], me));
    else if ((m = eat(new RegExp(`^(In this endgame you were|You were) (.+?)\\.(?!\\d) After (${S}) you (still are, but by much less|are (.+?))\\.(?!\\d)`)))) {
      claim(`you were ${m[2]}`, bandHolds(m[2], ref.before.l[0], me));
      claim(m[5] ? `now ${m[5]}` : 'much less', m[5] ? bandHolds(m[5], ref.after.l[0], me) : drop >= 8);
    } else if ((m = eat(new RegExp(`^(${S}) (kept the advantage|kept the balance|held on best): ((?:${S} ?)+)\\.`)))) { better(m[1]); claim(m[2], m[2] === 'held on best' || bandOf(ref.before.l[0], me) >= (m[2] === 'kept the balance' ? -1 : 1)); }
    else if ((m = eat(new RegExp(`^Then (${S})\\.`)))) claim(`the story: ${m[1]} is the next move`, !story || step(m[1]));
    else if ((m = eat(new RegExp(`^(?:You have to move it|You take it|You must answer the check|You play):? (${S})\\.`)))) claim(`the story: ${m[1]} is the next move`, !story || step(m[1]));
    else if ((m = eat(new RegExp(`^(${S}) ((?:takes your ${PC}|takes his ${PC}|gives check|gives check and also hits your .+?|attacks your .+?|attacks his .+?|pins his .+?)(?: and (?:takes your ${PC}|gives check and also hits your .+?|gives check|attacks your .+?|attacks his .+?|pins his .+?))*)\\.`)))) {
      reason = true; const c = story ? step(m[1]) : sentenceBoard(ctx, m[1]);
      if (claim(`${m[1]} is legal`, c)) {
        const piece = c.moved, mineSide = piece.color;
        for (const x of m[2].matchAll(new RegExp(`takes (your|his) ${PC}`, 'g'))) claim(x[0], piece.captured === TYPE[x[2]]);
        if (/gives check/.test(m[2])) claim('gives check', c.board.inCheck());
        for (const part of m[2].split(/(?=attacks|hits|pins|takes|gives)/)) {
          if (/^(attacks|hits)/.test(part)) for (const y of part.matchAll(new RegExp(`${PC} on ([a-h][1-8])`, 'g'))) { const p = c.board.get(y[2]); claim(`attacks the ${y[0]}`, p && p.color !== mineSide && p.type === TYPE[y[1]] && attacks(c.board, piece.to, y[2])); }
          const pin = new RegExp(`^pins his ${PC} on ([a-h][1-8]) to his (king|queen)`).exec(part);
          if (pin) { const p = c.board.get(pin[2]), k = squareOf(c.board, TYPE[pin[3]], flip(mineSide)); claim('the pin', p && p.color !== mineSide && attacks(c.board, piece.to, pin[2]) && k && (() => { const d = new Chess(c.board.fen()); d.remove(pin[2]); return attacks(d, piece.to, k); })()); }
        }
        if (ctx.sentenceIsBetter) better(m[1]);
      }
    } else if ((m = eat(/^In the end he wins (.+?)\.(?!\d)/))) { reason = true; material('in the end', m[1], costOf((ref.after.l[0] || { pv: [] }).pv)); }
    else if ((m = eat(/^In the end you get only (.+?) for (.+?)\.(?!\d)/))) {
      reason = true; const a = claimed(m[1]), b = claimed(m[2].replace('your', 'a'));
      if (claim('readable trade', a && b)) { const st = costOf((ref.after.l[0] || { pv: [] }).pv); claim('the trade', st.down >= b.value - a.value - 1 && st.down >= 1); }
    } else if ((m = eat(/^Later he gives back (.+?)\.(?!\d)/))) { /* told from the app's line */ }
    else if ((m = eat(/^At the end of the line (he has won (.+?)|you are ahead in material|the material is even)\./))) {
      const st = costOf((ref.after.l[0] || { pv: [] }).pv), C = m[2] && claimed(m[2]);
      claim('the end of the line', m[2] ? C && st.down >= C.value - 1 : /ahead/.test(m[1]) ? st.down <= 0 : Math.abs(st.down) <= 1);
    } else if ((m = eat(new RegExp(`^Your ${PC} on ([a-h][1-8]) was pinning his ${PC} on ([a-h][1-8]) to his king\\.`)))) {
      reason = true; const c = new Chess(ctx.fenBefore), a = c.get(m[2]), p = c.get(m[4]), k = squareOf(c, 'k', him);
      claim('it was pinned', a && a.color === me && p && p.color === him && attacks(c, m[2], m[4]) && (() => { c.remove(m[4]); return attacks(c, m[2], k); })());
    } else if ((m = eat(new RegExp(`^After (${S}) the pin is gone, so he can play (${S})\\.`)))) { const r = await replyLine(m[2]); if (r) claim('a good answer', holdsFor(r, ctx)); }
    else if ((m = eat(new RegExp(`^(His last move left the ${PC} on ([a-h][1-8]) loose: (${S}) wins it\\.|His last move lets you win material on ([a-h][1-8]): (${S}) comes out (\\d+) points? ahead in the exchange\\.)`)))) {
      reason = true; const s = m[4] || m[6], sq = m[3] || m[5]; better(s);
      const c = new Chess(ctx.fenBefore); claim('wins it on the board', exchange(c, sq) >= (m[2] ? Math.min(VAL[TYPE[m[2]]], 3) : 1));
    } else if ((m = eat(/^A threat was on the board: (\S+?)\. Your move did not stop it\./))) {
      reason = true; const r = await refAfterMove(ctx, m[1]); claim('the threat still works', r && costOf(r.pv).down >= 1);
    } else if ((m = eat(new RegExp(`^His last move, (${S}), set this up: before it, (${S}) did not work\\.`)))) { /* checked by the threat rules */ }
    else if ((m = eat(/^It takes away his idea: (.+?) is no longer possible\./)) || (m = eat(new RegExp(`^Your move allowed (${S})\\. (${S}) does not\\.`)))) {
      const reply = m[1], best = m[2] || uciToSan(ctx.fenBefore, ctx.best), c = new Chess(ctx.fenBefore);
      if (san(c, best)) claim(`${reply} is no longer possible`, !san(c, reply));
      const n = otherToMove(ctx.fenBefore), had = n && san(n, reply);
      if (m[2]) claim('it was not possible before my move', !had || !had.captured);
      reason = true;
    } else if ((m = eat(new RegExp(`^Your ${PC} on ([a-h][1-8]) is now safe: taking it no longer wins anything\\.`)))) {
      reason = true; const c = after(ctx.fenBefore, ctx.best); claim('it is safe', c && exchange(c, m[2]) < 1); claim('it could be won after my move', exchange(new Chess(ctx.fenAfter), m[2]) >= 1);
    } else if ((m = eat(new RegExp(`^The line ((?:${S} ?)+?) leaves you (.+?)\\.(?!\\d)`)))) claim(`leaves you ${m[2]}`, stand(m[2], ctx, true));
    else if (eat(new RegExp(`^(The swap: (${S} ?)+\\.|You take material worth \\d+\\.|He takes material worth \\d+\\.|He takes nothing back\\.|You end (even|\\d+ points? (up|down))\\.|Your chances went from \\d+% to \\d+%\\.|With an edge, trade only if it keeps it\\.|Count the swap finds it\\.|Punish his mistake finds it\\.)`))) reason = reason || /The swap|material worth|points? (up|down)/.test(sentence);
    else if ((m = eat(new RegExp(`^Miscounted capture: (${S}) loses (\\d+) points?\\.`)))) { reason = true; const r = ref.after.l[0]; claim('loses that', r && costOf(r.pv).down >= Math.max(1, +m[2] - 1)); }
    else if (eat(/^(Even trade that gave up your edge|Even trade that cost you chances)/)) { claim('it cost chances', drop >= 5); const r = ref.after.l[0]; claim('material comes out even', r && Math.abs(costOf(r.pv).down) <= 1); reason = true; }
    else if (eat(new RegExp(`^(Starting with (${S}) would end .+?\\.|(You|He) stops?: (${S}) would win \\d+ but lose \\d+ back\\.|Nothing more can be taken there, so the swap ends\\.|The cheaper piece goes first\\.|(His|Your) ${PC} on [a-h][1-8] (was behind another piece on the line\\. It joins once that piece has gone\\.|is pinned to (his|your) king, so it cannot take\\.)|(${S}) gives check, so it has to be answered first\\.)`))) { /* count the swap: tests/swap.test.mjs */ }
    else { claim(`not read: "${rest.slice(0, 60)}"`, false); break; }
    await checkBetter();
  }
  return { claims, reason, none };
}
// "only clearly better, instead of winning", "still winning, but 4.4 up instead of 7.8", "losing, 4.2 down instead of 2.0", "about equal (…)"
function stand(words, ctx, ofBest = false) {
  const x = /^(.*?)(?:, instead of (.+?)(?: after your move)?)?$/.exec(words.replace(/ either way(, but .*)?$/, ''));
  const size = /^(?:still )?(.+?), (?:but )?\d+\.\d (?:up|down) instead of/.exec(words);
  const mine = ofBest ? ctx.ref.before.l[0] : ctx.ref.after.l[0], other = ofBest ? ctx.ref.after.l[0] : ctx.ref.before.l[0];
  const a = size ? size[1] : x[1].replace(/^(only|still) /, '');
  return bandHolds(a, mine, ctx.me) && (size || !x[2] || bandHolds(x[2], other, ctx.me));
}
// "traps" / "pins to the king", judged here without js/facts.js: `c` is after the move named, `owner` (to move) has the piece on `sq`.
// Attacked at a profit now, and whichever square it goes to it can be taken at a profit (what it takes on the way counted).
function trapClaims(c, sq, type, owner, pin) {
  const p = c.get(sq), out = [['the piece is there', p && p.color === owner && p.type === type]];
  const n = otherToMove(c.fen());
  out.push(['it is attacked', !!n && exchange(n, sq) >= 1]);
  out.push(['nowhere safe to go', c.moves({ square: sq, verbose: true }).every(x => { const d = new Chess(c.fen()); d.move(x.san); return exchange(d, x.to) - (x.captured ? VAL[x.captured] : 0) >= 1; })]);
  if (pin) { const k = squareOf(c, 'k', owner), bare = new Chess(c.fen()); bare.remove(sq); out.push(['it is pinned to the king', bare.attackers(k, flip(owner)).length > c.attackers(k, flip(owner)).length]); }
  return out;
}
// mate in one for `col` if the other side passed
const mateNext = (c, col) => { const p = c.fen().split(' '); p[1] = col; p[3] = '-'; let d; try { d = new Chess(p.join(' ')); } catch (e) { return false; } return !c.inCheck() && d.moves().some(x => x.endsWith('#')); };
const mine = c => c.board().flat().filter(Boolean);
const centre = sq => Math.max(Math.abs(sq.charCodeAt(0) - 100.5), Math.abs(+sq[1] - 4.5));
const rank = (sq, col) => (col === 'w' ? +sq[1] : 9 - +sq[1]);
// the facts of js/facts.js, checked on the board with this file's own helpers -> [matched, names something]
async function fact(eat, ctx, claim, better) {
  const me = ctx.me, him = flip(me);
  let m;
  const named = s => { better(s); const c = new Chess(ctx.fenBefore), x = san(c, s); return x && { c, x }; };
  if ((m = eat(new RegExp(`^He answers (${S}), threatening mate\\.`)))) {
    const r = await refAfterMove(ctx, m[1]); if (claim(`reply ${m[1]} is legal`, r)) { claim('threatens mate', mateNext(r.c, him)); claim('good for him', holdsFor(r, ctx)); } return true;
  }
  if ((m = eat(new RegExp(`^He answers (${S}), pinning your ${PC} on ([a-h][1-8]) to your ${PC}\\.`)))) {
    const r = await refAfterMove(ctx, m[1]); if (claim(`reply ${m[1]} is legal`, r)) {
      const front = r.c.get(m[3]), bare = new Chess(r.c.fen()); bare.remove(m[3]);
      const behind = bare.board().flat().filter(p => p && p.color === me && p.type === TYPE[m[4]] && bare.attackers(p.square, him).includes(r.m.to) && !r.c.attackers(p.square, him).includes(r.m.to));
      claim('pins it', front && front.color === me && front.type === TYPE[m[2]] && behind.length); claim('good for him', holdsFor(r, ctx));
    } return true;
  }
  if ((m = eat(new RegExp(`^He answers (${S}), and his pawn is one step from queening\\.`)))) {
    const r = await refAfterMove(ctx, m[1]); if (claim(`reply ${m[1]} is legal`, r)) { claim('a pawn on his seventh', r.m.piece === 'p' && r.m.to[1] === (him === 'w' ? '7' : '2')); claim('good for him', holdsFor(r, ctx)); } return true;
  }
  if ((m = eat(new RegExp(`^(${S}) threatens mate\\.`)))) { const a = named(m[1]); if (a) claim('threatens mate', mateNext(a.c, me)); return true; }
  if ((m = eat(new RegExp(`^(${S}) (?:moves your ${PC} out of danger|keeps your ${PC} on ([a-h][1-8]) safe)\\.`)))) {
    const a = named(m[1]); if (!a) return true;
    const sq = m[4] || a.x.from, now = m[4] ? sq : a.x.to, piece = m[2] || m[3], before = otherToMove(ctx.fenBefore);
    claim('it is that piece', new Chess(ctx.fenBefore).get(sq)?.type === TYPE[piece]);
    claim('it was in danger', !before || exchange(before, sq) >= 1);
    claim('it is safe after', exchange(a.c, now) < 1);
    const d = after(ctx.fenBefore, ctx.uci); // the move made instead did leave it
    if (d && d.get(sq)?.color === me) claim('the move made left it in danger', exchange(d, sq) >= 1);
    return true;
  }
  if ((m = eat(new RegExp(`^(${S}) takes your king out of the centre\\.`)))) { const a = named(m[1]); if (a) claim('it castles', /[kq]/.test(a.x.flags)); return true; }
  if ((m = eat(new RegExp(`^(${S}) pushes your passed pawn\\.`)))) {
    const a = named(m[1]); if (a) claim('a passed pawn', a.x.piece === 'p' && !mine(a.c).some(q => q.type === 'p' && q.color === him && Math.abs(q.square.charCodeAt(0) - a.x.to.charCodeAt(0)) <= 1 && rank(q.square, me) > rank(a.x.to, me))); return true;
  }
  if ((m = eat(new RegExp(`^(${S}) puts your rook on (the seventh rank|an open file)\\.`)))) {
    const a = named(m[1]); if (a) claim(`rook on ${m[2]}`, a.x.piece === 'r' && (m[2] === 'an open file' ? !mine(a.c).some(q => q.type === 'p' && q.square[0] === a.x.to[0]) : rank(a.x.to, me) === 7)); return true;
  }
  if ((m = eat(new RegExp(`^(${S}) adds a defender to your ${PC} on ([a-h][1-8])\\.`)))) {
    const a = named(m[1]); if (!a) return true;
    claim('it is that piece', a.c.get(m[3])?.color === me && a.c.get(m[3])?.type === TYPE[m[2]] && a.x.to !== m[3]);
    const before = otherToMove(ctx.fenBefore); claim('it was attacked', !before || before.moves({ verbose: true }).some(x => x.to === m[3]) || new Chess(ctx.fenBefore).attackers(m[3], him).length);
    // whatever he takes it with (when anything may), the move's piece may take back: tried with each of his captures
    const takes = a.c.moves({ verbose: true }).filter(x => x.to === m[3] && x.captured);
    claim('one more than before', a.c.attackers(m[3], me).length > new Chess(ctx.fenBefore).attackers(m[3], me).length);
    claim('it may take back', takes.some(x => { const d = new Chess(a.c.fen()); d.move(x.san); return d.moves({ verbose: true }).some(y => y.from === a.x.to && y.to === m[3]); }));
    return true;
  }
  if ((m = eat(new RegExp(`^(${S}) puts your rook on a half-open file\\.`)))) {
    const a = named(m[1]); if (a) { const f = mine(a.c).filter(q => q.type === 'p' && q.square[0] === a.x.to[0]); claim('a half-open file', a.x.piece === 'r' && f.length && f.every(q => q.color === him)); } return true;
  }
  if ((m = eat(new RegExp(`^(${S}) keeps your ${PC} on ([a-h][1-8]) defended\\.`)))) {
    const a = named(m[1]); if (!a) return true;
    claim('it is that piece, and he hits it', a.c.get(m[3])?.color === me && a.c.get(m[3])?.type === TYPE[m[2]] && a.c.attackers(m[3], him).length);
    claim('it cannot be won', exchange(a.c, m[3]) < 1);
    const d = after(ctx.fenBefore, ctx.uci); claim('after the move made it can', d && d.get(m[3])?.color === me && exchange(d, m[3]) >= 1);
    return true;
  }
  if ((m = eat(new RegExp(`^(${S}) moves your ${PC} away from his ${PC}\\.`)))) {
    const a = named(m[1]); if (!a) return true;
    const before = otherToMove(ctx.fenBefore);
    claim('that piece moves', a.x.piece === TYPE[m[2]]);
    claim('his piece could take it', before && before.moves({ verbose: true }).some(x => x.to === a.x.from && x.piece === TYPE[m[3]]));
    claim('nothing of his hits it after', !a.c.attackers(a.x.to, him).length);
    return true;
  }
  if ((m = eat(new RegExp(`^(${S}) gives your king an escape square\\.`)))) {
    const a = named(m[1]); if (!a) return true;
    // his turn after the move: could the king step forward if it were mine? (a null move from the position after)
    const ways = fen => { const c = new Chess(fen); return c.moves({ verbose: true }).filter(x => x.piece === 'k' && rank(x.from, me) === 1 && rank(x.to, me) === 2).length; };
    const was = ways(ctx.fenBefore), now = otherToMove(a.c.fen());
    claim('no step forward before, one after', was === 0 && now && ways(now.fen()) > 0); return true;
  }
  if ((m = eat(new RegExp(`^(${S}) connects your rooks\\.`)))) {
    const a = named(m[1]); if (a) { const r = mine(a.c).filter(q => q.type === 'r' && q.color === me); claim('the rooks see each other', r.length === 2 && a.c.attackers(r[0].square, me).includes(r[1].square)); } return true;
  }
  if ((m = eat(new RegExp(`^(${S}) brings out your ${PC}\\.`)))) { const a = named(m[1]); if (a) claim('develops it', a.x.piece === TYPE[m[2]] && rank(a.x.from, me) === 1); return true; }
  if ((m = eat(new RegExp(`^(${S}) brings your king towards the centre\\.`)))) { const a = named(m[1]); if (a) claim('the king comes in', a.x.piece === 'k' && centre(a.x.to) < centre(a.x.from)); return true; }
  // what the move made gave up: a move that keeps it must be a clearly better one
  const worth = async (filter, what) => {
    const moves = new Chess(ctx.fenBefore).moves({ verbose: true }).filter(filter);
    if (!claim(`${what}: there is such a move`, moves.length)) return;
    const ids = moves.map(x => x.from + x.to + (x.promotion || ''));
    let line = ctx.ref.before.l.find(l => ids.includes(l.pv[0])), top = line ? w(line, me) : -999;
    if (!line) for (const x of moves.slice(0, 3)) { const c = new Chess(ctx.fenBefore); c.move(x); if (!c.moves().length) continue; const l = (await search('ref', c.fen())).l[0]; if (l) top = Math.max(top, w(l, me)); }
    claim(`${what} was better`, ctx.ref.after.l[0] && top - winFor(ctx.ref.after.l[0], me) >= 3);
  };
  const rights = fen => fen.split(' ')[2].split('').filter(x => x !== '-' && (x === x.toUpperCase()) === (me === 'w')).length;
  if ((m = eat(new RegExp(`^After (${S}) you can no longer castle\\.`)))) {
    claim('the right is gone', rights(ctx.fenBefore) && !rights(ctx.fenAfter));
    await worth(x => { const c = new Chess(ctx.fenBefore); c.move(x); return /[kq]/.test(x.flags) || rights(c.fen()) > 0; }, 'keeping the right'); return true;
  }
  if ((m = eat(new RegExp(`^(${S}) misses a chance to castle\\.`)))) { await worth(x => /[kq]/.test(x.flags), 'castling'); return true; }
  if ((m = eat(new RegExp(`^(${S}) misses a chance to threaten mate\\.`)))) { await worth(x => { const c = new Chess(ctx.fenBefore); c.move(x); return mateNext(c, me); }, 'the mate threat'); return true; }
  return false;
}
// his reply is (nearly) as good for him as his best
const holdsFor = (r, ctx) => !ctx.ref.after.l[0] || !r.line || winFor(r.line, ctx.me) - winFor(ctx.ref.after.l[0], ctx.me) <= 8;
// the board a "<move> takes / attacks / gives check" sentence speaks of: his reply (after my move), or my move (before it)
function sentenceBoard(ctx, s) {
  for (const fen of [ctx.lineFen, ...(ctx.sentenceIsBetter ? [ctx.fenBefore, ctx.fenAfter] : [ctx.fenAfter, ctx.fenBefore])]) {
    if (!fen) continue;
    const c = new Chess(fen), m = san(c, s); if (m) return { board: c, moved: m };
  }
  // a later move of the story: along the app's own line
  const c = new Chess(ctx.fenAfter);
  for (const u of ctx.appReply.pv) { const d = new Chess(c.fen()), m = san(d, s); if (m && d.history().length) return { board: d, moved: m }; if (!mv(c, u)) break; }
  return null;
}
// the status of one sentence shown to him (a story is several)
async function judge(text, ctx, opts = {}) {
  if (!text) return { status: 'none', failed: [], text: '' };
  const parts = [].concat(text), C = { ...ctx, ...opts };
  const res = await check(parts.join(' '), C);
  const failed = res.claims.filter(c => !c.ok).map(c => c.what);
  return { status: failed.length ? 'false' : res.reason ? 'reason' : res.none ? 'none' : 'vague', failed, text: parts.join(' '), parts };
}

/* ---------- the surfaces, as the app builds them ---------- */
const words = B.words;
function reviewSentences({ g, e }, fens) {
  const x = X.explain(g, e), me = g.color, p = e.ply;
  const bestSan = uciToSan(fens[p], e.best), differs = e.best.slice(0, 4) !== g.uci[p].slice(0, 4);
  // app.js coachData0
  const ls = []; x.lines.forEach((l, i) => { if (/not counted against you/.test(l)) return; if (x.storyAt != null && i >= x.storyAt && i < x.storyAt + x.storyLen) { if (i === x.storyAt) ls.push(x.lines.slice(i, i + x.storyLen)); } else ls.push(l); });
  const named = ls.slice(0, 2).some(l => [].concat(l).some(t => t.includes(bestSan)));
  let all = x.swap ? [x.headline, ...ls] : differs && !named ? [RT.bestWas(bestSan), ...ls] : ls;
  const nm = g.thr && g.thr.p && g.thr.p[p] && g.thr.p[p].nm;
  if (e.thr === 'missed' && nm) { const T = threatOf(fens[p], nm, me, winFor(g.ev[p].l[0], me)); if (T && (!F || F.threatStands(fens[p + 1], g.ev[p + 1].l[0] && g.ev[p + 1].l[0].pv, T.move, uciToSan(T.nm, T.move).endsWith('#')))) all = [TT.revMissed(uciToSan(T.nm, T.move)), ...all]; }
  const lines = all.slice(0, 3), bw = RT.bestWas(bestSan);
  const t = lines.filter(l => typeof l === 'string'); // app.js oneOf
  const one = t.find(l => l !== bw && words(l) <= 22) || t.find(l => words(l) <= 22) || t[0] || lines.find(Array.isArray) || '';
  return { one, all, x };
}

async function run(item) {
  const { g, e } = item, fens = fensOf(g), p = e.ply, me = g.color;
  const fenBefore = fens[p], fenAfter = fens[p + 1], uci = g.uci[p], played = g.san[p];
  if (new Chess(fenAfter).isGameOver()) return null;
  const mine = g.ev[p];
  const [appAfter, refBefore, refAfter, refPrev] = [await search('app', fenAfter), await search('ref', fenBefore, 2), await search('ref', fenAfter), p > 0 && e.oppJustBlundered ? await search('ref', fens[p - 1]) : null];
  if (!appAfter.l.length || !refBefore.l.length || !refAfter.l.length) return null;
  const stored = g.ev[p + 1].l[0];
  const base = { g, e, me, fenBefore, fenAfter, uci, best: e.best, ref: { before: refBefore, after: refAfter, prev: refPrev } };
  const out = { id: `${item.src}:${g.id}:${p}`, src: item.src, fen: fenBefore, san: played, kind: e.kind, surfaces: {} };
  const bestW = winFor(refBefore.l[0], me), playedW = winFor(refAfter.l[0], me);
  out.agreed = bestW - playedW >= 5; // does the stronger engine call it a mistake too?
  // review: the coach's one sentence, and every other line it can show
  const R = reviewSentences(item, fens), storedCtx = { ...base, appReply: stored };
  out.surfaces.review = await judge(R.one, storedCtx);
  out.more = [];
  let lineFen = null, tradeSans = null, forkReply = null;
  for (const l of R.all) { const C = { ...storedCtx, lineFen, tradeSans, forkReply }; const j = await judge(l, C); ({ lineFen = lineFen, tradeSans = tradeSans, forkReply = forkReply } = C); out.more.push(j); }
  // wrong: drills, lessons, openings, key moments
  const appCtx = { ...base, appReply: appAfter.l[0] };
  out.surfaces.wrong = await judge(X.wrongWhy({ before: fenBefore, uci, me, san: played, after: fenAfter, reply: appAfter.l[0], mine }), appCtx);
  // puzzle: a reason is given when the move leaves him under 40%
  const w0 = winFor(mine.l[0], me), w1 = winFor(appAfter.l[0], me);
  if (w1 < 40 && uci !== mine.l[0].pv[0]) out.surfaces.puzzle = await judge(B.puzzleWhy({ before: fenBefore, after: fenAfter, uci, san: played, me, mine, reply: appAfter.l[0], hide: [uciToSan(fenBefore, mine.l[0].pv[0]), uciToSan(fenBefore, e.best)], w0, w1 }), appCtx);
  // best: the answer of "find better" (the better move on the board)
  if (mine.l[0].pv[0] === e.best && e.best !== uci) {
    const bw = X.explainBetter({ fenBefore, best: e.best, betterLine: mine.l[0].pv, betterEval: mine.l[0], me, afterBadLine: stored, punishFirst: stored.pv[0], punishSan: stored.pv[0] ? uciToSan(fenAfter, stored.pv[0]) : '', fenAfterBad: fenAfter });
    const say = B.moveSay(fenBefore, e.best, true, uci) || B.oneSentence(bw.filter(B.concrete), 14) || `The best move was ${uciToSan(fenBefore, e.best)}.`;
    out.surfaces.best = await judge(say, { ...base, appReply: stored }, { sentenceIsBetter: true });
    if (out.surfaces.best.status !== 'false') { const b = await judge(`The best move was ${uciToSan(fenBefore, e.best)}.`, base); if (b.status === 'false') out.surfaces.best = { ...out.surfaces.best, status: 'false', failed: b.failed }; }
    out.betterLines = []; for (const l of bw) out.betterLines.push(await judge(l, { ...base, appReply: stored }, { sentenceIsBetter: true }));
  }
  return out;
}

/* ---------- cards that step a line under their sentence: both must be about the same move ---------- */
// The blunder check's answer (app.js bcAsk), for safe moves with a tempting reply and for blunders: every move the text names as his try, his
// reply or your answer must be the move the board steps there. (The other drills step the line their sentences are made from.)
const BC = await load('js/bc.js'), { T: BCT } = await load('js/bctext.js');
async function cards() {
  const safes = [], blunders = [];
  for (const [src, games] of sources()) for (const g of games) {
    if (!g.ev || !g.ev.length || g.startFen) continue;
    if (SET !== 'all' && (src === 'backup' ? SET === 'fresh' : (hash(String(g.id)) % 2 ? 'fresh' : 'tune') !== SET)) continue;
    for (const c of BC.safeCandidates([g], x => classifyGame(x).events)) { const it = BC.safeItem(c.g, c.ply); if (it) safes.push({ g, it, key: hash(it.id) }); }
    for (const it of BC.blunderPool([g], x => classifyGame(x).events)) blunders.push({ g, it, key: hash(it.id) });
  }
  const pick = a => a.sort((x, y) => x.key - y.key).slice(0, Math.min(150, N));
  const out = [];
  for (const { g, it } of [...pick(safes), ...pick(blunders)]) {
    const fens = fensOf(g), me = g.color, fenAfter = fens[it.ply + 1], pv = g.ev[it.ply + 1].l[0].pv, F = BC.bcFacts(g, it);
    let R = null, tv = null, text;
    if (it.kind === 'blunder') { R = BC.bcRows(g, it); text = R.rows.join(' '); }
    else {
      const c = new Chess(fenAfter); c.move({ from: it.tempt.slice(0, 2), to: it.tempt.slice(2, 4), promotion: it.tempt[4] || 'q' });
      const st = BC.temptStored(g, it);
      if (st) tv = { ...st, fenT: c.fen() };
      else if (!c.isGameOver()) {
        const res = await search('app', c.fen()), l = res.l[0];
        if (l && l.pv && l.pv.length && winFor(l, me) - winFor(g.ev[it.ply + 1].l[0], me) >= 10) tv = { answer: l.pv[0], winAfter: winFor(l, me), fenT: c.fen() };
      }
      text = tv ? BCT.temptStory(F.temptSan, F.temptLabel, uciToSan(tv.fenT, tv.answer), Math.round(tv.winAfter)) : BCT.bestOnly(F.replySan);
    }
    const shownUci = BC.bcShownLine ? BC.bcShownLine(it, tv, pv, R) : pv.slice(0, R ? R.moves.length : 6); // (an older checkout stepped his best line)
    const shown = [], b = new Chess(fenAfter);
    for (const u of shownUci) { try { shown.push(b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }).san); } catch (e) { break; } }
    const named = [[0, /He can try (\S+?)\. /], [0, /His (?:best )?reply(?: is)? (\S+?)(?:,| is )/], [1, /you answer (\S+?), /]];
    const failed = named.flatMap(([k, re]) => { const m = text.match(re); return m && m[1] !== shown[k] ? [`says ${m[1]}, steps ${shown[k]}`] : []; });
    if (!named.some(([, re]) => re.test(text))) failed.push('no move read in the card');
    out.push({ kind: it.kind === 'blunder' ? 'blunder' : tv ? 'safe, try' : 'safe, best', failed, fen: fenAfter, text, shown: shown.join(' ') });
  }
  return out;
}

/* ---------- the punish drill ---------- */
// Every punish position the two seed games give (js/conv.js punishPool), with the record the drill reads (data/conv-ok.json, else the app engine's
// line, as for a game the file has not seen). "Quiet" answers are counted against the stronger engine's line: does one win 2 points within 12 moves?
// Each claim of the new sentences (what the move saves, attacks, threatens or wins) is checked with this file's own board helpers.
async function punish() {
  const C = await load('js/conv.js'), { T: CT } = await load('js/convtext.js');
  const file = JSON.parse(readFileSync(join(ROOT, 'data/conv-ok.json'), 'utf8')), seen = new Set(file.games);
  const games = sources().filter(s => s[0] !== 'backup').flatMap(s => s[1]), byId = Object.fromEntries(games.map(g => [g.id, g]));
  const out = [], todo = C.punishPool(games, g => classifyGame(g).events), total = todo.length;
  let asked = 0;
  await Promise.all(Array.from({ length: JOBS }, async () => { while (todo.length) await one(todo.shift()); }));
  return out.sort((a, b) => (a.id < b.id ? -1 : 1));
  async function one(it) {
    if (++asked % 50 === 0) console.error(`  punish ${asked}/${total}`);
    const g = byId[it.gameId], fens = fensOf(g), fen = fens[it.ply], me = g.color, him = flip(me);
    const rec = file.items[it.id]; if (!rec && seen.has(g.id)) return; // (dropped by the file's check: the drill never asks it)
    const stored = rec && rec.lines[0].pv && rec.lines[0].pv.length ? rec.lines[0].pv.slice(0, 8) : (await search('app', fen)).l[0].pv.slice(0, 8);
    const c1 = after(fen, stored[0]), ref = c1.isGameOver() ? { l: [] } : await search('ref', c1.fen());
    const best = [stored[0], ...(ref.l[0] ? ref.l[0].pv : [])];
    const wins2 = c1.isCheckmate() || (ref.l[0] && ref.l[0].t === 'm' && (ref.l[0].v > 0) === (me === 'w')) || settled(fen, best, him).down >= 2;
    const lo = it.loose ? (C.looseFree(it.loose) ? CT.looseFree : CT.looseHalf)(it.loose.piece, it.loose.square, it.loose.san, it.loose.net) : null;
    const san0 = uciToSan(fen, stored[0]);
    let rows, shownUci, quietSaid;
    if (F && F.punSay) {
      const long = await F.extendLine(fen, stored, f => search('app', f));
      const W = F.punSay(CT, fen, it, long, lo); rows = W.rows; shownUci = W.pv; quietSaid = rows.includes(CT.isQuiet());
    } else { // an older checkout: the sentence went by the label alone, the line was six moves
      shownUci = stored.slice(0, 6); quietSaid = !it.loose && it.label === 'quiet';
      rows = [CT.answerIs(san0), lo || (it.label === 'capture' ? CT.isCapture(san0) : it.label === 'check' ? CT.isCheck(san0) : CT.isQuiet(san0))];
    }
    // the claims, on the board
    const failed = [], unkept = [], here = new Chess(fen), now = after(fen, stored[0]), pass = otherToMove(now.fen()), m0 = after(fen).move({ from: stored[0].slice(0, 2), to: stored[0].slice(2, 4), promotion: stored[0][4] || 'q' });
    const is = (c, sq, type, col) => { const x = c.get(sq); return !!x && x.type === type && x.color === col; };
    for (const r of rows) {
      let m;
      if (F && F.punSay && (m = /^\S+ moves your (\w+) out of danger/.exec(r))) { const t = TYPE[m[1]], was = otherToMove(fen); if (!(is(now, m0.to, t, me) && m0.piece === t && !now.inCheck() && exchange(now, m0.to) === 0 && (!was || exchange(was, m0.from) > 0))) failed.push('saves: ' + r); }
      if (m = /^\S+ keeps your (\w+) on (\w\d) safe/.exec(r)) { const t = TYPE[m[1]], was = otherToMove(fen); if (!(is(now, m[2], t, me) && !now.inCheck() && exchange(now, m[2]) === 0 && (!was || exchange(was, m[2]) > 0))) failed.push('keeps: ' + r); }
      for (const h of r.matchAll(/his (pawn|knight|bishop|rook|queen) on (\w\d)/g)) if (/is still attacked|attacks/.test(r) && !(pass && is(pass, h[2], TYPE[h[1]], him) && exchange(pass, h[2]) > 0)) failed.push('attacks: ' + r);
      if ((m = /^\S+ (traps|pins) his (\w+) on (\w\d)(?: to his king)?\.$/.exec(r))) for (const [what, ok] of trapClaims(now, m[3], TYPE[m[2]], him, m[1] === 'pins')) if (!ok) failed.push(`${what}: ${r}`);
      if (/still attacked/.test(r)) { const h = /his (\w+) on (\w\d) is still/.exec(r); if (h && !(exchange(here, h[2]) > 0)) failed.push('still: ' + r); }
      if (/threatens mate\.$/.test(r) && !mateNext(now, me)) failed.push('mate threat: ' + r);
      if (/stops his mate threat/.test(r) && !(mateNext(here, him) && !now.moves().some(x => x.endsWith('#')))) failed.push('stops: ' + r);
      if (m = /^The line (.+) (?:wins (.+)|ends in checkmate)\.$/.exec(r)) {
        const c = new Chess(fen), ok = m[1].split(' ').every(x => san(c, x));
        if (!ok || m[1] !== shownSan(fen, shownUci)) failed.push('line not the one shown: ' + r);
        else if (!m[2]) { if (!c.isCheckmate()) failed.push('no mate: ' + r); }
        else {
          const w = claimed(m[2]), got = balance(c, me) - balance(new Chess(fen), me);
          if (!w || got < w.value) failed.push(`on the board ${got}: ${r}`);
          const end = c.isGameOver() ? { l: [] } : await search('ref', c.fen()), kept = settled(fen, [...shownUci, ...(end.l[0] ? end.l[0].pv : [])], him).down;
          if (w && kept < w.value - 1 && !(end.l[0] && end.l[0].t === 'm')) unkept.push(`the stronger engine keeps ${kept}: ${r}`);
        }
      }
    }
    out.push({ id: it.id, set: hash(String(g.id)) % 2 ? 'fresh' : 'tune', fen, opp: it.oppSan, answer: san0, label: it.label, loose: !!it.loose, rows, shown: shownSan(fen, shownUci), quietSaid, wins2, failed, unkept });
  }
}
const shownSan = (fen, ucis) => { const c = new Chess(fen), out = []; for (const u of ucis) { const m = mv(c, u); if (!m) break; out.push(m.san); } return out.join(' '); };
function punishReport(P) {
  const q = P.filter(x => x.quietSaid), qw = q.filter(x => x.wins2);
  console.log(`
punish drill: ${P.length} positions; "quiet" said of ${q.length}, of which the answer wins 2 points or more within 12 moves (stronger engine): ${qw.length}`);
  console.log(`  lines that say what is won: ${P.filter(x => x.rows.some(r => /^The line /.test(r))).length}; false claims on the board: ${P.filter(x => x.failed.length).length}; wins the stronger engine does not keep: ${P.filter(x => x.unkept.length).length}`);
  for (const x of P.filter(x => x.failed.length || x.unkept.length).slice(0, +arg('examples', 0))) console.log(`  ${x.fen} | ${[...x.failed, ...x.unkept].join('; ')}`);
  for (const x of qw.slice(0, +arg('examples', 0))) console.log(`  quiet but wins: ${x.fen} | ${x.answer} | ${x.shown}`);
}

/* ---------- the wrong-move sentence alone, searched several ways (--only wrong --ways 150,300,600,150e) ---------- */
// --only wrong: the wrong-move sentence alone, with the position after the move searched at several node counts (--ways 150,300,600, in
// thousands), to see what depth alone buys.
async function wrongOnly() {
  const ways = String(arg('ways', '150,300,600')).split(','), items = mistakes(), rows = [];
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: JOBS }, async () => {
    while (next < items.length) {
      const it = items[next++];
      try {
        const { g, e } = it, fens = fensOf(g), p = e.ply, me = g.color, fenBefore = fens[p], fenAfter = fens[p + 1], uci = g.uci[p];
        if (new Chess(fenAfter).isGameOver()) continue;
        const refBefore = await search('ref', fenBefore, 2), refAfter = await search('ref', fenAfter);
        if (!refBefore.l.length || !refAfter.l.length || winFor(refBefore.l[0], me) - winFor(refAfter.l[0], me) < 5) continue;
        const base = { g, e, me, fenBefore, fenAfter, uci, best: e.best, ref: { before: refBefore, after: refAfter, prev: null } };
        const row = { id: `${it.src}:${g.id}:${p}`, src: it.src, fen: fenBefore, san: g.san[p], best: g.ev[p].l[0].pv.slice(0, 8), ways: {} };
        for (const way of ways) {
          const reply = (await search(`app:${parseInt(way, 10) * 1000}`, fenAfter)).l[0]; if (!reply) continue;
          row.ways[way] = await judge(X.wrongWhy({ before: fenBefore, uci, me, san: g.san[p], after: fenAfter, reply, mine: g.ev[p] }), { ...base, appReply: reply });
        }
        rows.push(row);
      } catch (err) { console.error('failed', it.g.id, it.e.ply, err.stack); }
      if (++done % 100 === 0) console.error(`  ${done}`);
    }
  }));
  rows.sort((a, b) => hash(a.id) - hash(b.id));
  writeFileSync(arg('out', join(CACHE, `wrong-${SET}${+arg('skip', 0) ? '-unseen' : ''}.json`)), JSON.stringify(rows));
  console.log(`${rows.length} mistakes (${SET})\n${'way'.padEnd(8)}${'false'.padStart(7)}${'vague'.padStart(7)}${'none'.padStart(7)}${'reason'.padStart(7)}`);
  for (const way of ways) {
    const js = rows.map(r => r.ways[way]).filter(Boolean);
    console.log(way.padEnd(8) + ['false', 'vague', 'none', 'reason'].map(s => (100 * js.filter(j => j.status === s).length / js.length).toFixed(1).padStart(6) + '%').join(''));
  }
}

/* ---------- report ---------- */
if (arg('only', '') === 'punish') {
  const P = await punish();
  for (const p of [...pool.app, ...pool.ref]) p.quit();
  writeFileSync(arg('out', join(CACHE, 'punish.json')), JSON.stringify(P));
  punishReport(P);
  process.exit(0);
}
if (arg('only', '') === 'wrong') { await wrongOnly(); for (const p of [...pool.app, ...pool.ref]) p.quit(); process.exit(0); }
const items = mistakes();
console.error(`${items.length} mistakes (${SET})`);
const results = [];
let next = 0, done = 0;
await Promise.all(Array.from({ length: JOBS }, async () => {
  while (next < items.length) {
    const it = items[next++];
    try { const r = await run(it); if (r) results.push(r); } catch (err) { console.error('failed', it.g.id, it.e.ply, err.stack); }
    if (++done % 50 === 0) console.error(`  ${done}/${items.length}`);
  }
}));
const shownCards = await cards();
const punished = await punish();
for (const p of [...pool.app, ...pool.ref]) p.quit();
results.sort((a, b) => hash(a.id) - hash(b.id));
const out = arg('out', join(CACHE, `results-${SET}.json`));
writeFileSync(out, JSON.stringify(results));
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-').padStart(7);
const table = (title, rows) => {
  console.log(`\n${title.padEnd(12)}${'n'.padStart(6)}${'false'.padStart(7)}${'vague'.padStart(7)}${'none'.padStart(7)}${'reason'.padStart(7)}`);
  for (const [name, js] of rows) console.log(name.padEnd(12) + String(js.length).padStart(6) + ['false', 'vague', 'none', 'reason'].map(s => pct(js.filter(j => j.status === s).length, js.length)).join(''));
};
console.log(`${results.length} mistakes; the stronger engine agrees ${results.filter(r => r.agreed).length} are mistakes (5 points or more); the tables count those only`);
const good = results.filter(r => r.agreed);
const surfaces = ['review', 'wrong', 'puzzle', 'best'];
table('surface', surfaces.map(s => [s, good.map(r => r.surfaces[s]).filter(Boolean)]));
table('lines', [['review more', good.flatMap(r => r.more)], ['better why', good.flatMap(r => r.betterLines || [])]]);
table('by kind', [...new Set(good.map(r => r.kind))].sort().map(k => [k, good.filter(r => r.kind === k).map(r => r.surfaces.review)]));
console.log(`\ncard and line${'n'.padStart(6)}  disagree`);
for (const k of ['blunder', 'safe, try', 'safe, best']) { const v = shownCards.filter(c => c.kind === k), bad = v.filter(c => c.failed.length); console.log(k.padEnd(13) + String(v.length).padStart(6) + pct(bad.length, v.length).padStart(10)); for (const c of bad.slice(0, +arg('examples', 0))) console.log(`  ${c.fen} | ${c.failed.join('; ')} | ${c.text}`); }
punishReport(punished);
for (const s of [...surfaces, 'more', 'betterLines']) {
  const js = good.flatMap(r => s === 'more' || s === 'betterLines' ? (r[s] || []).map(j => [r, j]) : r.surfaces[s] ? [[r, r.surfaces[s]]] : []);
  const why = {};
  for (const [r, j] of js) for (const f of j.failed) { const k = f.replace(/[a-h][1-8]/g, 'sq').replace(/\b(O-O-O|O-O|[KQRBN]?[a-h]?x?sq(=Q)?[+#]?)/g, 'M').replace(/\d+/g, 'n').replace(/(pawn|knight|bishop|rook|queen)/g, 'piece'); (why[k] ||= []).push([r, j]); }
  const top = Object.entries(why).sort((a, b) => b[1].length - a[1].length).slice(0, 12);
  if (top.length) console.log(`\nfalse claims, ${s}: ` + top.map(([k, v]) => `${k} (${v.length})`).join('; '));
  for (const [k, v] of top.slice(0, +arg('examples', 0) ? 6 : 0)) for (const [r, j] of v.filter(x => x[0].src !== 'backup').slice(0, +arg('examples', 0))) console.log(`  [${k}] ${r.fen} | ${r.san} | ${j.text}`);
}
if (+arg('examples', 0)) for (const s of surfaces) for (const st of ['vague', 'none']) {
  const v = good.filter(r => r.surfaces[s] && r.surfaces[s].status === st && r.src !== 'backup');
  if (v.length) console.log(`\n${st}, ${s}:\n` + v.slice(0, +arg('examples', 0)).map(r => `  ${r.fen} | ${r.san} | ${r.surfaces[s].text}`).join('\n'));
}
if (+arg('sample', 0)) {
  const s = arg('surface', 'wrong'), he = arg('lang', 'en') === 'he';
  // (Hebrew as the page shows it: each part is its own text node, looked up whole)
  const { HE } = he ? await load('js/i18n-he.js') : {};
  const inHe = p => { const { t, keep } = I18N.mask(p); return HE[t] ? I18N.unmaskHe(HE[t], keep) : `(NO HEBREW) ${p}`; };
  console.log(`\n${arg('sample')} random ${s} sentences (${he ? 'Hebrew' : 'English'}):`);
  for (const r of results.filter(x => x.surfaces[s]).slice(0, +arg('sample'))) {
    const j = r.surfaces[s], c = new Chess(r.fen);
    console.log(`\n${j.status}${r.agreed ? '' : ' (engine disagrees)'} | ${r.fen} | played ${r.san}\n${c.ascii()}\n${he ? (j.parts || []).map(inHe).join(' ') : j.text}`);
  }
}
process.exit(0);
