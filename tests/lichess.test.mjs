// Games from Lichess (docs/specs/2026-12-19-new-users.md D2, lane A2; js/sites.js): the NDJSON stream across chunk boundaries, the request,
// the game mapping (JSON and PGN agree), Lichess's evaluations made the app's lines (centipawns and mates, White's side: checked against
// Lichess's own judgments and accuracy), the since cursor over a mocked Lichess, dedupe by id, one request at a time and the 429 rule, and the
// modules downstream on Lichess games. No network: the fixture was recorded once, 20 games of the public account penguingim1 (blitz), with
//   curl -A 'chess-trainer/1.0 (+https://github.com/oryosef1/chess-trainer)' -H 'Accept: application/x-ndjson' \
//     'https://lichess.org/api/games/user/penguingim1?max=40&perfType=blitz,rapid,classical&pgnInJson=true&clocks=true&evals=true&accuracy=true&opening=true'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as LI from '../js/sites.js';
import { winFor, classifyGame, fensOf, recheckPlies } from '../js/core.js';
import { accuracy, labelGame, labelCounts, openingName, keyMoments } from '../js/review.js';
import { pickFresh, pickNew } from '../js/sync.js';
import { onChessCom, toCheck } from '../js/fairplay.js';
import { factsOfGame } from '../js/skills.js';
import { roastWeek, weekOf, openingGroup } from '../js/roast.js';
import { ratingRecent, ratingSpan, snapshot, onSite, siteOf, mainSiteOf, siteRating, skillsNow } from '../js/stats.js';
import { analyze, choices } from '../js/scout.js';
import { thrSearchGame, thrPool, threatPlies } from '../js/threat.js';
import { Chess } from '../lib/chess.js';

const RAW = readFileSync(new URL('./fixtures/lichess-penguingim1.ndjson', import.meta.url), 'utf8');
const LINES = RAW.split('\n').filter(Boolean).map(JSON.parse);
const USER = 'penguingim1';
const mapped = (mode = 'blitz') => LINES.map(j => LI.gameOf(j, USER, mode));

/* ---------- 1. the stream ---------- */
// a Response-like whose body arrives in chunks of `size` bytes (a line, and a letter of two bytes, cut between chunks)
const streamed = (text, size) => {
  const bytes = new TextEncoder().encode(text); let i = 0;
  return { body: new ReadableStream({ pull(c) { if (i >= bytes.length) { c.close(); return; } c.enqueue(bytes.slice(i, i + size)); i += size; } }) };
};
test('the NDJSON stream: lines and letters cut between chunks come out whole, at any chunk size; a bad line is skipped', async () => {
  assert.ok(/á/.test(RAW), 'the fixture has a two-byte letter (Hromádka)');
  for (const size of [1, 7, 64, 1000, 1 << 20]) {
    const got = [];
    const r = await LI.readNdjson(streamed(RAW, size), o => got.push(o));
    assert.deepEqual(r, { n: 20, clean: true }, `chunks of ${size}`);
    assert.deepEqual(got, LINES, `chunks of ${size}: the same objects`);
  }
  const sp = LI.lineSplitter();
  assert.deepEqual(sp.push('{"a":1}\n{"b"'), ['{"a":1}']);
  assert.deepEqual(sp.push(':2}\n\n{"c":3}'), ['{"b":2}']);
  assert.deepEqual(sp.end(), ['{"c":3}'], 'the last line without its newline');
  const got = []; const r = await LI.readNdjson({ text: async () => '{"x":1}\nnot json\n{"y":2}\n' }, o => got.push(o));
  assert.deepEqual(got, [{ x: 1 }, { y: 2 }], 'a body without a stream; a line that is not JSON is skipped');
  assert.deepEqual(r, { n: 2, clean: true });
});
test('the stream says whether the body came whole: cut inside a line, or after a whole line but before its newline, is not clean', async () => {
  const lines = RAW.split('\n').filter(Boolean), three = lines.slice(0, 3).join('\n');
  const read = async (text, size = 97) => { const got = []; const r = await LI.readNdjson(streamed(text, size), o => got.push(o)); return { ...r, got: got.length }; };
  assert.deepEqual(await read(three + '\n'), { n: 3, clean: true, got: 3 }, 'three lines, each with its newline');
  assert.deepEqual(await read(three + '\n' + lines[3].slice(0, 500)), { n: 3, clean: false, got: 3 }, 'cut inside the fourth line');
  assert.deepEqual(await read(three), { n: 3, clean: false, got: 3 }, 'cut right after a whole line (it parses), before its newline: it looks clean but is not');
  assert.deepEqual(await read(''), { n: 0, clean: true, got: 0 }, 'an empty answer (no games) is whole');
});
test('the stream gives up when no bytes come for a while', async () => {
  const res = { body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"a":1}\n')); } }) }; // never closes
  const got = [];
  await assert.rejects(LI.readNdjson(res, o => got.push(o), { idle: 50 }), e => e.code === 'li-idle');
  assert.deepEqual(got, [{ a: 1 }], 'what came before is read');
});

/* ---------- 2. the request ---------- */
test('the request: the first import asks for 90 days and 100 games, newest first; a sync asks after `since`, 30, oldest first; every flag', () => {
  const now = Date.UTC(2026, 11, 19), q = u => Object.fromEntries(new URL(u).searchParams);
  const first = LI.gamesUrl('Bob_1', { mode: 'rapid', now });
  assert.ok(first.startsWith('https://lichess.org/api/games/user/Bob_1?'));
  assert.deepEqual(q(first), { max: '100', since: String(now - 90 * 86400000), perfType: 'rapid,classical', sort: 'dateDesc', pgnInJson: 'true', clocks: 'true', evals: 'true', accuracy: 'true', opening: 'true' });
  const sync = q(LI.gamesUrl('bob_1', { mode: 'blitz', since: 1791403169838, now }));
  assert.deepEqual([sync.max, sync.since, sync.perfType, sync.sort], ['30', '1791403169838', 'blitz,rapid,classical', 'dateAsc']);
  assert.equal(LI.userUrl('bob_1'), 'https://lichess.org/api/user/bob_1');
  // the browser sends no User-Agent of its own making; a node tool says who it is, with a contact
  assert.deepEqual(LI.headersFor(true), { Accept: 'application/x-ndjson' });
  assert.equal(LI.headersFor(false)['User-Agent'], LI.UA);
  assert.match(LI.UA, /^chess-trainer\/1\.0 \(\+https?:\/\/\S+\)$/);
  // the source of a profile
  assert.deepEqual([LI.sourceOf({}), LI.sourceOf({ source: 'lichess' }), LI.sourceOf({ source: 'x' })], ['chesscom', 'lichess', 'chesscom']);
  assert.deepEqual(LI.sitesOf({ source: 'both' }), ['chesscom', 'lichess']);
  assert.ok(LI.LI_NAME.test('penguingim1') && LI.LI_NAME.test('Dr-Ny_k') && !LI.LI_NAME.test('a') && !LI.LI_NAME.test('bad name') && !LI.LI_NAME.test('-x'));
});

/* ---------- 3. a game ---------- */
test('the mapping: colour, result, how it ended, ratings, time control, clocks, opening, URL, site and its own id namespace', () => {
  const gs = mapped();
  assert.equal(gs.filter(Boolean).length, 20, 'every game of the fixture is his, standard and blitz');
  const by = Object.fromEntries(gs.map(g => [g.id, g]));
  const draw = by['li-rF6gn01H'];
  assert.deepEqual([draw.color, draw.result, draw.term, draw.tc, draw.opp, draw.myElo, draw.oppElo], ['w', 'agreed', 'Game drawn by agreement', '180', 'Heisenberg01', 2808, 2816]);
  assert.equal(draw.url, 'https://lichess.org/rF6gn01H'); assert.equal(draw.site, 'lichess');
  assert.equal(draw.end, Math.floor(LINES[0].lastMoveAt / 1000), 'the end is the last move');
  assert.equal(draw.opening, 'Modern Defense: Averbakh System');
  assert.equal(draw.san.length, 73); assert.equal(draw.uci[0], 'd2d4'); assert.equal(draw.san[0], 'd4');
  assert.equal(draw.clk.length, 73); assert.equal(draw.clk[2], 179.1, 'clocks in seconds, from the centiseconds'); assert.deepEqual(draw.ev, []);
  const mate = by['li-BLyW4wWB'];
  assert.deepEqual([mate.color, mate.result, mate.term], ['b', 'win', 'penguingim1 won by checkmate']);
  const flag = by['li-YdLOZpcg'];
  assert.deepEqual([flag.color, flag.result, flag.term], ['w', 'win', 'penguingim1 won on time']);
  const lost = by['li-CDCLO226'];
  assert.deepEqual([lost.color, lost.result, lost.term, lost.tc, lost.opp], ['w', 'loss', 'evilhamburger won by resignation', '180+2', 'evilhamburger']);
  assert.deepEqual(lost.lacc, [59, 98], "Lichess's accuracy of both sides is kept");
  // what is not his, or not wanted
  assert.equal(LI.gameOf(LINES[0], 'someone_else', 'blitz'), null, 'not his game');
  assert.ok(mapped('rapid').every(g => g === null), 'blitz games stay out of a rapid profile (rapid and classical only)');
  assert.equal(LI.gameOf({ ...LINES[0], variant: 'chess960' }, USER, 'blitz'), null, 'another variant');
  assert.equal(LI.gameOf({ ...LINES[0], status: 'aborted' }, USER, 'blitz'), null, 'an aborted game');
  assert.equal(LI.gameOf({ ...LINES[0], players: { ...LINES[0].players, black: { aiLevel: 5 } } }, USER, 'blitz'), null, 'a game against the computer');
  assert.equal(LI.gameOf({ ...LINES[0], speed: 'bullet' }, USER, 'blitz'), null, 'bullet never comes in');
  // other endings, in Chess.com's words (the game screen, the roast and the skills read them)
  assert.equal(LI.termOf('outoftime', ''), 'Game drawn by timeout vs insufficient material');
  assert.equal(LI.termOf('timeout', 'bob'), 'bob won - game abandoned');
  assert.equal(LI.termOf('stalemate', ''), 'Game drawn by stalemate');
  const rep = new Chess(); for (const m of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']) rep.move(m);
  assert.equal(LI.termOf('draw', '', rep), 'Game drawn by repetition');
  assert.deepEqual([LI.speedOf(180, 0), LI.speedOf(300, 3), LI.speedOf(480, 0), LI.speedOf(600, 5), LI.speedOf(1800, 0), LI.speedOf(60, 0)], ['blitz', 'blitz', 'rapid', 'rapid', 'classical', 'bullet']);
});
test('a pasted Lichess PGN gives the same game as its export line (its end from the clocks, within a minute)', () => {
  for (const j of LINES) {
    const a = LI.gameOf(j, USER, 'blitz'), b = LI.gameOfPgn(j.pgn, ['nobody', USER], 'blitz');
    assert.ok(b, j.id);
    for (const k of ['id', 'url', 'color', 'result', 'term', 'tc', 'opp', 'myElo', 'oppElo', 'opening', 'site']) assert.equal(b[k], a[k], `${j.id} ${k}`);
    assert.deepEqual(b.san, a.san); assert.deepEqual(b.uci, a.uci);
    const vals = lev => lev.map(e => e && `${e.l[0].t}${e.l[0].v}`);
    assert.deepEqual(vals(b.lev), vals(a.lev), `${j.id}: the PGN's [%eval] (pawns) gives the same evaluations as the export's analysis (centipawns)`);
    assert.ok(b.clk.every((c, i) => Math.abs(c - a.clk[i]) <= 1), `${j.id}: the PGN's clocks are whole seconds`);
    assert.ok(Math.abs(b.end - a.end) <= 60, `${j.id}: end ${b.end - a.end} s off`);
  }
  assert.ok(LI.pgnIsLichess(LINES[0].pgn) && !LI.pgnIsLichess('[Site "Chess.com"]'));
  assert.equal(LI.pgnGameId('[Site "https://lichess.org/abcdEFGH"]'), 'abcdEFGH');
  assert.equal(LI.gameOfPgn(LINES[0].pgn, ['someone'], 'blitz'), null, 'not his');
});

/* ---------- 4. Lichess's evaluations ---------- */
test('evaluations: centipawns and mates from White\'s side become the app\'s lines, one position later; never pawns, never the mover\'s side', () => {
  assert.deepEqual(LI.lineOf({ eval: 17 }), { t: 'c', v: 17 });
  assert.deepEqual(LI.lineOf({ eval: -1892 }), { t: 'c', v: -1892 });
  assert.deepEqual(LI.lineOf({ mate: -3 }), { t: 'm', v: -3 }, 'Black mates in 3');
  assert.equal(LI.lineOf({}), null); assert.equal(LI.lineOf(null), null);
  // the PGN writes pawns: [%eval 0.17] is 17 centipawns, [%eval #-3] a mate in 3 for Black
  const sl = LI.pgnSlots('1. e4 { [%eval 0.17] [%clk 0:03:00] } 1... e5 { [%eval #-3] [%clk 0:02:59.5] } 2. Nf3 { [%eval -18.92] } (2. Nc3 { [%eval 9.99] }) 2... Nc6 1-0');
  assert.deepEqual(sl.map(x => x.san), ['e4', 'e5', 'Nf3', 'Nc6'], 'a variation is left out');
  assert.deepEqual(sl.map(x => x.ev), [{ eval: 17 }, { mate: -3 }, { eval: -1892 }, null]);
  assert.deepEqual(sl.map(x => x.clk), [180, 179.5, null, null]);
  // laid out as g.ev: analysis[i] is the position after ply i; its best move was for ply i, from position i
  const lev = LI.evalsOf([{ eval: 20 }, { eval: 35, best: 'g8f6' }, { mate: 2 }], 3);
  assert.equal(lev.length, 4); assert.equal(lev[0], null);
  assert.deepEqual(lev[1], { b: 'g8f6', l: [{ t: 'c', v: 20, pv: ['g8f6'] }] });
  assert.deepEqual(lev[3].l[0], { t: 'm', v: 2, pv: [] });
  assert.equal(LI.evalsOf(undefined, 10), null, 'a game nobody analysed on Lichess');
  assert.equal(winFor(lev[1].l[0], 'w'), winFor({ t: 'c', v: 20 }, 'w'));
  assert.ok(winFor(lev[3].l[0], 'w') > 97 && winFor({ t: 'm', v: -1 }, 'w') < 3, 'a mate for White is White\'s win');
  // the scale, against Lichess's own words: every move it called a Blunder loses 15 points of winning chances or more in the app's terms,
  // every Mistake 10 to 15, and a move it said nothing about less than 10 (Lichess's thresholds: 0.3 and 0.2 of its -1..1 scale)
  const by = { Blunder: [], Mistake: [], none: [] };
  for (const j of LINES) {
    const lev = LI.evalsOf(j.analysis, j.moves.split(' ').length); lev[0] = { b: null, l: [{ t: 'c', v: 15, pv: [] }] }; // (Lichess starts from +0.15)
    j.analysis.forEach((a, i) => {
      const b = lev[i], af = lev[i + 1]; if (!b || !af || b.l[0].t === 'm' || af.l[0].t === 'm') return;
      const mover = i % 2 ? 'b' : 'w', drop = winFor(b.l[0], mover) - winFor(af.l[0], mover), k = a.judgment ? a.judgment.name : 'none';
      if (by[k]) by[k].push(drop);
    });
  }
  assert.ok(by.Blunder.length > 20 && by.Mistake.length > 10);
  assert.ok(by.Blunder.every(d => d >= 15 - 1e-9), 'Blunders: ' + Math.min(...by.Blunder));
  assert.ok(by.Mistake.every(d => d >= 10 && d < 15), 'Mistakes: ' + by.Mistake.map(d => d.toFixed(1)).join(' '));
  assert.ok(by.none.every(d => d < 10), 'unjudged moves: ' + Math.max(...by.none));
});
test("evaluations: the app's accuracy (Lichess's formula) over Lichess's evaluations is Lichess's own accuracy, both sides, every game", () => {
  for (const g of mapped()) {
    const ev = g.lev.map((e, i) => e || (i === 0 ? { b: null, l: [{ t: 'c', v: 15, pv: [] }] } : null));
    const a = accuracy({ ...g, ev });
    assert.ok(Math.abs(a.me - g.lacc[0]) <= 1.5 && Math.abs(a.opp - g.lacc[1]) <= 1.5, `${g.id}: app ${a.me.toFixed(1)}/${a.opp.toFixed(1)}, Lichess ${g.lacc}`);
  }
});
test('evaluations seed the analysis: where Lichess flags a move the quick pass does not, the deep check looks there too', () => {
  const g = mapped().find(x => x.id === 'li-CDCLO226'); // he lost in 24 plies: Lichess saw his blunder
  assert.ok(LI.levWorst(g) >= 20, 'Lichess saw a big mistake of his: ' + LI.levWorst(g));
  // a quick pass that saw nothing (every position level): Lichess's flags are added, before and after each move, biggest first, at most LEV_MAX
  const flat = { ...g, ev: g.san.concat('').map(() => ({ b: null, l: [{ t: 'c', v: 0, pv: [] }] })) };
  assert.deepEqual(recheckPlies(flat), [], 'the quick pass flags nothing');
  const ps = LI.levPlies(flat);
  assert.ok(ps.length >= 2 && ps.length <= LI.LEV_MAX, JSON.stringify(ps));
  const fens = fensOf(g), worstPly = (() => { let w = -1, d = -1; for (let i = 0; i < g.san.length; i++) { if (fens[i].split(' ')[1] !== g.color || !g.lev[i] || !g.lev[i + 1]) continue; const x = winFor(g.lev[i].l[0], g.color) - winFor(g.lev[i + 1].l[0], g.color); if (x > d) { d = x; w = i; } } return w; })();
  assert.ok(ps.includes(worstPly) && ps.includes(worstPly + 1), `his worst move by Lichess (ply ${worstPly}) is deep-checked`);
  // a quick pass that agrees adds nothing (recheckPlies has it); a position already deep-checked is not done again
  assert.deepEqual(LI.levPlies({ ...g, ev: g.lev.map((e, i) => e || { b: null, l: [{ t: 'c', v: 15, pv: [] }] }) }), []);
  const deep = { ...flat, ev: flat.ev.map((e, i) => (i === worstPly ? { ...e, d: 1 } : e)) };
  assert.ok(!LI.levPlies(deep).includes(worstPly));
  assert.deepEqual(LI.levPlies({ ...g, ev: [] }), [], 'no quick pass yet: nothing');
  // the order of a batch: the games with a big mistake by Lichess first, newest first in each part
  const ord = LI.queueOrder(mapped());
  const k = ord.findIndex(x => LI.levWorst(x) < 20);
  assert.ok(k > 0 && ord.slice(k).every(x => LI.levWorst(x) < 20), 'the games with a big mistake first');
  assert.ok(ord.slice(0, k).every((x, i, a) => !i || a[i - 1].end >= x.end) && ord.slice(k).every((x, i, a) => !i || a[i - 1].end >= x.end), 'newest first');
});

/* ---------- 5. the since cursor, over a mocked Lichess ---------- */
// Lichess's export, mocked: `since` and `max` by creation time, `sort`, `perfType`; one request at a time is checked (two at once fail the test).
// cut(body) may shorten an answer (a connection that drops).
function mockLichess(lines, { cut = null } = {}) {
  let open = 0; const asked = [];
  const fetchFn = async url => {
    open++; assert.equal(open, 1, 'one request at a time'); asked.push(url);
    const u = new URL(url), q = Object.fromEntries(u.searchParams), perfs = (q.perfType || '').split(',');
    let gs = lines.filter(j => j.createdAt >= +(q.since || 0) && perfs.includes(j.speed)).sort((a, b) => (q.sort === 'dateAsc' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt));
    gs = gs.slice(0, +q.max || gs.length);
    let body = gs.map(j => JSON.stringify(j) + '\n').join('');
    if (cut) { body = cut(body); cut = null; }
    return { status: 200, ok: true, body: streamed(body, 997).body, done: () => { open--; } };
  };
  return { fetchFn, asked };
}
// one sync as app.js fetchLichess does it: the kept cursor, the export read as it comes, the cursor moved only by a whole export
async function syncOnce(Q, have, cur, { mode = 'blitz', now }) {
  const since = LI.sinceOf(have, { user: USER, cur }), max = since ? LI.SYNC_MAX : LI.FIRST_MAX, url = LI.gamesUrl(USER, { mode, now, since });
  const got = []; let newest = 0, r = null;
  await Q.run(url, {}, async res => { r = await LI.readNdjson(res, j => { newest = Math.max(newest, j.createdAt); const g = LI.gameOf(j, USER, mode); if (g) got.push(g); }); res.done(); });
  return { url, since, ...pickFresh(got, have), cur: LI.nextCursor({ user: USER, since, read: r.n, max, clean: r.clean, newest }) };
}
const at = (h, m = 0) => Date.UTC(2026, 11, 18, h, m);
// a game of the fixture moved to [from, to) (ms)
const timed = (j, id, from, to) => ({ ...j, id, createdAt: from, lastMoveAt: to });
test('since: the first import takes the last 90 days; the next sync asks after the newest game (by its creation) and gets only what is new', async () => {
  const sorted = LINES.slice().sort((a, b) => a.createdAt - b.createdAt), newest = sorted[sorted.length - 1], held = sorted.slice(0, -1);
  const now = newest.lastMoveAt + 3600e3, M = mockLichess(held), Q = LI.liQueue({ fetchFn: M.fetchFn });
  assert.equal(LI.sinceOf([]), null, 'no Lichess game yet: the first import');
  const one = await syncOnce(Q, [], null, { now });
  const in90 = held.filter(j => j.createdAt >= now - 90 * 86400000);
  assert.ok(in90.length >= 2 && in90.length < held.length, 'the fixture spans more than 90 days');
  assert.deepEqual(one.fresh.map(g => g.id).sort(), in90.map(j => 'li-' + j.id).sort(), 'the first import: the last 90 days');
  const have = one.fresh.slice();
  assert.ok(have.every(g => g.createdAt === LINES.find(j => 'li-' + j.id === g.id).createdAt), 'a game keeps its creation time');
  // the cursor: the newest game's creation + 1 ms (not its end); a Chess.com game does not move it
  assert.deepEqual(one.cur, { u: USER, t: Math.max(...in90.map(j => j.createdAt)) + 1 });
  assert.equal(LI.sinceOf([...have, { id: '9999', end: 4e9, createdAt: 5e12, san: [] }]), Math.max(...have.map(g => g.createdAt)) + 1, 'without a kept cursor: from the games here');
  // nothing new yet
  const two = await syncOnce(Q, have, one.cur, { now });
  assert.match(two.url, /sort=dateAsc/); assert.match(two.url, /max=30/);
  assert.equal(new URL(two.url).searchParams.get('since'), String(one.cur.t));
  assert.equal(two.fresh.length, 0, 'the second sync brings nothing'); assert.deepEqual(two.cur, one.cur, 'and the cursor stays');
  // a new game on Lichess: the third sync brings it alone
  held.push(newest);
  const three = await syncOnce(Q, have, two.cur, { now });
  assert.deepEqual(three.fresh.map(g => g.id), ['li-' + newest.id]);
  assert.equal(M.asked.length, 3);
  // the kept cursor is per user; t null (a new name, new speeds) asks as a first import
  assert.equal(LI.sinceOf(have, { user: 'other', cur: { u: USER, t: 5 } }), Math.max(...have.map(g => g.createdAt)) + 1);
  assert.equal(LI.sinceOf(have, { user: USER, cur: { u: USER, t: null } }), null);
});
test('since by creation: a game from 10:00 to 10:30 and one from 10:10 (still going at the first sync) are both brought in', async () => {
  const A = timed(LINES[0], 'AAAAAAAA', at(10), at(10, 30)), B = timed(LINES[1], 'BBBBBBBB', at(10, 10), at(10, 40)), server = [A];
  const M = mockLichess(server), Q = LI.liQueue({ fetchFn: M.fetchFn });
  const one = await syncOnce(Q, [], null, { now: at(10, 35) }); // B is still going: the export has A alone
  assert.deepEqual(one.fresh.map(g => g.id), ['li-AAAAAAAA']);
  assert.equal(one.cur.t, at(10) + 1, 'the cursor is after A began, not after it ended');
  server.push(B); // B ends at 10:40
  const two = await syncOnce(Q, one.fresh, one.cur, { now: at(10, 45) });
  assert.deepEqual(two.fresh.map(g => g.id), ['li-BBBBBBBB'], 'B, begun at 10:10 (before A ended), comes in');
  // the old rule (the newest end + 1) would have asked from 10:30 and lost B
  assert.ok(B.createdAt < A.lastMoveAt);
});
test('a first import cut short keeps no cursor, so the next sync asks for the whole window again; a whole one moves it', async () => {
  const gs = LINES.slice(0, 6).map((j, i) => timed(j, 'G000000' + i, at(9 + i), at(9 + i, 20))), now = at(18);
  // cut after three whole lines, before the third one's newline: every line read parses, but the answer is not whole
  const cutAt = body => body.split('\n').slice(0, 3).join('\n');
  const M = mockLichess(gs, { cut: cutAt }), Q = LI.liQueue({ fetchFn: M.fetchFn });
  const one = await syncOnce(Q, [], null, { now });
  assert.equal(one.fresh.length, 3, 'the three games read are kept');
  assert.deepEqual(one.cur, { u: USER, t: null }, 'no cursor: the first import is asked again');
  const two = await syncOnce(Q, one.fresh, one.cur, { now });
  assert.equal(new URL(M.asked[1]).searchParams.get('sort'), 'dateDesc', 'the same window again (90 days, newest first)');
  assert.equal(two.fresh.length, 3, 'the other three come in'); assert.equal(two.dups.length, 3, 'the first three are known');
  assert.deepEqual(two.cur, { u: USER, t: at(14) + 1 }, 'a whole answer moves the cursor');
  // a sync cut short keeps its cursor; one with as many games as asked for moves it even without its last newline
  assert.deepEqual(LI.nextCursor({ user: USER, since: 500, read: 7, max: 30, clean: false, newest: 900 }), { u: USER, t: 500 });
  assert.deepEqual(LI.nextCursor({ user: USER, since: 500, read: 30, max: 30, clean: false, newest: 900 }), { u: USER, t: 901 });
  assert.deepEqual(LI.nextCursor({ user: 'Bob', since: null, read: 0, max: 100, clean: true, newest: 0 }), { u: 'bob', t: null }, 'no games yet: a first import next time too');
});
test('dedupe: by id across both ways in (the export, a pasted PGN), and Chess.com and Lichess ids never meet', () => {
  const gs = mapped().slice(0, 5), have = [gs[0], gs[1]];
  const pasted = LI.gameOfPgn(LINES[2].pgn, [USER], 'blitz');
  const r = pickFresh([...gs, pasted], have, [gs[3]]);
  assert.deepEqual(r.fresh.map(g => g.id).sort(), [gs[2].id, gs[4].id].sort(), 'new: the ones in neither list, the pasted copy once');
  assert.deepEqual(r.dups.map(g => g.id).sort(), [gs[0].id, gs[1].id].sort(), 'already in the list');
  // a Chess.com game whose id is the digits of nothing on Lichess, and a game in the queue, are told apart by namespace
  assert.ok(gs.every(g => /^li-[A-Za-z0-9]{8}$/.test(g.id)));
  // a pasted Lichess PGN goes through the import's own parser too (pickNew), and a game the parser knows by id comes back as { id }
  const known = new Set(have.map(g => g.id)), parse = b => { const id = 'li-' + LI.pgnGameId(b); return known.has(id) ? { id } : LI.gameOfPgn(b, [USER], 'blitz'); };
  const p = pickNew([LINES[0].pgn, LINES[3].pgn].join('\n\n'), parse, have);
  assert.deepEqual(p.fresh.map(g => g.id), [gs[3].id]); assert.deepEqual(p.dups.map(g => g.id), [gs[0].id]);
});

/* ---------- 6. one request at a time, and the 429 rule ---------- */
test('429: wait a minute and ask once more; a second 429 stops asking for a while', async () => {
  const waits = [];
  let n = 0;
  const ok = { status: 200, ok: true, text: async () => 'fine' };
  const said = [];
  const Q = LI.liQueue({ fetchFn: async () => (n++ === 0 ? { status: 429 } : ok), sleep: async ms => { said.push('sleep'); waits.push(ms); } });
  Q.onWait = ms => said.push(ms);
  assert.equal(await Q.run('u', {}, r => r.text()), 'fine');
  assert.deepEqual(waits, [60000]); assert.equal(Q.asked(), 2); assert.equal(Q.stopped(), false);
  assert.deepEqual(said, [60000, 'sleep', 0], 'the screens are told the pause begins (a minute) and ends');
  const Q2 = LI.liQueue({ fetchFn: async () => ({ status: 429 }), sleep: async () => {} });
  await assert.rejects(Q2.run('u', {}, r => r), e => e.code === 'li-429');
  assert.equal(Q2.stopped(), true); assert.equal(Q2.asked(), 2);
  await assert.rejects(Q2.run('u', {}, r => r), e => e.code === 'li-429');
  assert.equal(Q2.asked(), 2, 'stopped: nothing more is asked');
  const Q3 = LI.liQueue({ fetchFn: async () => ({ status: 429 }), sleep: async ms => { waits.push(ms); } }); Q3.wait = 5;
  await assert.rejects(Q3.run('u', {}, r => r)); assert.equal(waits[waits.length - 1], 5, 'the wait can be shortened (?dev&li429)');
});
test('429: ten minutes after the second one a single request goes; another 429 starts the pause again, an answer ends it', async () => {
  let t = 1e12, status = 429, sent = 0;
  const waits = [], Q = LI.liQueue({ fetchFn: async () => { sent++; return { status, ok: status === 200, text: async () => 'fine' }; }, sleep: async ms => { waits.push(ms); }, now: () => t });
  const run = () => Q.run('u', {}, r => r.text()), slowDown = e => e.code === 'li-429';
  await assert.rejects(run(), slowDown); assert.equal(sent, 2); assert.deepEqual(waits, [60000]);
  t += LI.PAUSE_429 - 1;
  await assert.rejects(run(), slowDown); assert.equal(sent, 2, 'while it is paused nothing is sent'); assert.equal(Q.stopped(), true);
  t += 1;
  assert.equal(Q.stopped(), false, 'the pause ends after ten minutes');
  const a = run(), b = run(); // two wait: one request goes, its 429 pauses the other
  await assert.rejects(a, slowDown); await assert.rejects(b, slowDown);
  assert.equal(sent, 3, 'one request after the pause, no second try'); assert.deepEqual(waits, [60000]);
  assert.equal(Q.stopped(), true);
  t += LI.PAUSE_429; status = 200;
  assert.equal(await run(), 'fine'); assert.equal(sent, 4);
  status = 429;
  await assert.rejects(run(), slowDown);
  assert.deepEqual(waits, [60000, 60000], 'after an answer the rule starts over: a minute, then once more'); assert.equal(sent, 6);
});
test('an answer that stalls midway ends, and the queue is free again; a slow one that keeps arriving is read whole', async () => {
  const bytes = x => new TextEncoder().encode(x), later = ms => new Promise(r => setTimeout(r, ms));
  const stalls = () => ({ status: 200, ok: true, body: new ReadableStream({ start(c) { c.enqueue(bytes('[Event "x"]')); } }) });
  const slow = () => { let n = 0; return { status: 200, ok: true, body: new ReadableStream({ async pull(c) { if (n === 6) { c.close(); return; } await later(15); c.enqueue(bytes(String(n++))); } }) }; };
  const Q = LI.liQueue({ fetchFn: async u => (u === 'stall' ? stalls() : u === 'slow' ? slow() : { status: 200, ok: true, text: () => new Promise(() => {}) }) });
  Q.timeout = 60;
  const a = assert.rejects(Q.run('stall', {}, r => r.text()), e => e.code === 'li-idle', 'a body that stops midway');
  const b = Q.run('slow', {}, r => r.text());
  await a;
  assert.equal(await b, '012345', '90 ms in all, never 60 without a piece: not cut');
  await assert.rejects(Q.run('silent', {}, r => r.text()), e => e.code === 'li-idle');
});
test('one request at a time: the next waits until the one before has read its answer, even when that one fails', async () => {
  const log = [], gate = {};
  const Q = LI.liQueue({ fetchFn: async u => { log.push('ask ' + u); return { status: 200, ok: true }; } });
  const a = Q.run('a', {}, () => new Promise(r => { gate.a = r; }));
  const b = Q.run('b', {}, async () => { log.push('read b'); throw new Error('b failed'); });
  const c = Q.run('c', {}, async () => { log.push('read c'); return 'c'; });
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(log, ['ask a'], 'b and c wait while a reads');
  gate.a('a'); assert.equal(await a, 'a');
  await assert.rejects(b, /b failed/); assert.equal(await c, 'c');
  assert.deepEqual(log, ['ask a', 'ask b', 'read b', 'ask c', 'read c']);
  const slow = LI.liQueue({ fetchFn: () => new Promise(() => {}) }); slow.timeout = 30;
  await assert.rejects(slow.run('x', {}, r => r), e => e.code === 'li-idle', 'no answer: an error');
});

/* ---------- 7. downstream ---------- */
// the Lichess games with Lichess's evaluations as their analysis (one line a position: the shape the app's screens read)
const analysed = () => mapped().map(g => ({ ...g, ev: g.lev.map((e, i) => { const l = (e && e.l[0]) || (i === 0 ? { t: 'c', v: 15 } : null); if (!l) return null; const b = (e && e.b) || g.uci[i] || null; return { b, l: [{ t: l.t, v: l.v, pv: b ? [b] : [] }] }; }) }));
test('downstream on Lichess games: review, labels, accuracy, key moments, classification, His threats, skills, roast, stats, opening name, fair play, scout', async () => {
  const gs = analysed(), cls = {}, labels = {};
  for (const g of gs) {
    cls[g.id] = classifyGame(g);
    const L = labelGame(g); labels[g.id] = labelCounts(g, { labels: L });
    assert.equal(cls[g.id].score, g.result === 'win' ? 1 : g.result === 'loss' ? 0 : 0.5, g.id + ' score');
    assert.equal(L.length, g.san.length); assert.ok(Array.isArray(keyMoments(g, L)));
    const a = accuracy(g, { labels: L }); assert.ok(a.me > 0 && a.me <= 100, g.id + ' accuracy');
    const f = factsOfGame(g); assert.ok(f && typeof f === 'object', g.id + ' skill facts');
    assert.equal(onChessCom(g), false, g.id + ': fair play (Chess.com only) leaves it alone');
    assert.ok(openingName(g).length > 3, g.id + ': opening name');
  }
  assert.equal(openingName(gs[0]), 'Modern Defense Averbakh System', "Lichess's name, written as the app writes Chess.com's");
  assert.equal(openingGroup(openingName(gs[0])), 'Modern Defense');
  assert.ok(gs.some(g => labels[g.id].blunders > 0), 'blunders are found in his games');
  // His threats: its searches (a stand-in engine: the first capture, else the first move) and its pool read Lichess games as any other
  const stub = fen => { const ms = new Chess(fen).moves({ verbose: true }), m = ms.find(x => x.captured) || ms[0]; return { l: m ? [{ t: 'c', v: 0, pv: [m.lan] }] : [] }; };
  for (const g of gs) { assert.ok(Array.isArray(threatPlies(g, cls[g.id].events))); assert.equal((await thrSearchGame(g, cls[g.id].events, stub)).done, true, g.id + ' threat searches'); }
  const pool = thrPool(gs, g => cls[g.id].events);
  assert.ok(pool.threats.length > 0 && pool.threats.concat(pool.nones).every(it => it.gameId.startsWith('li-')), 'His threats has items from his Lichess games');
  // fair play: even with something that looks like Chess.com's, a Lichess game is never asked about
  assert.equal(onChessCom({ ...gs[0], eco: 'https://www.chess.com/openings/X' }), false);
  assert.deepEqual(toCheck(gs, {}, Date.now()), []);
  // the roast of the week of his newest games
  const r = roastWeek(gs, cls, labels, { weekKey: weekOf(gs[0].end * 1000).key });
  assert.ok(r && r.n >= 3 && r.cards.length > 0, 'the roast has its cards');
  // stats: a Lichess-only player's numbers are his Lichess ones
  const save = { games: gs, cls, labels, voided: new Set(), reviews: {}, imported: new Set(gs.map(g => g.id)), skf: {}, site: 'lichess', now: gs[0].end * 1000 + 3600e3 };
  const snap = snapshot(save); assert.equal(snap.recent.now, gs[0].myElo); assert.equal(snap.recent.n, 20);
  assert.ok(gs.every(g => siteOf(g) === 'lichess') && siteOf({ id: '1' }) === 'chesscom' && siteOf({ site: 'chess.com' }) === 'chesscom');
  // both sites: each site is its own series, and the main site's alone feeds the numbers, whichever site's game is newest
  const ccs = [0, 1, 2, 3].map(i => ({ id: 'c' + i, site: 'chess.com', end: gs[0].end - 600 * (i - 1), myElo: 1500 + i, oppElo: 1500, san: [], ev: [] })); // c0 is the newest game of all
  const both = [...gs, ...ccs], clsB = { ...cls, ...Object.fromEntries(ccs.map(c => [c.id, { score: 0.5, events: [] }])) };
  assert.deepEqual(onSite(both, 'lichess').map(g => g.id), gs.map(g => g.id)); assert.deepEqual(onSite(both, 'chesscom'), ccs); assert.equal(onSite(both, null), both);
  const rl = ratingRecent({ ...save, games: both, site: 'lichess' });
  assert.equal(rl.now, gs[0].myElo, 'main Lichess: a newer Chess.com game does not switch the series');
  assert.ok(rl.elo.every(e => e > 2000) && rl.elo.length === 20, 'no Chess.com rating in the Lichess line');
  const rc = ratingRecent({ ...save, games: both, site: 'chesscom' });
  assert.deepEqual([rc.now, rc.elo.length], [1500, 4], 'main Chess.com: its own line');
  assert.equal(ratingSpan(both, 0, Infinity, null, 'chesscom').to, 1500); assert.equal(ratingSpan(both, 0, Infinity, null, 'lichess').to, gs[0].myElo);
  assert.equal(snapshot({ ...save, games: both, cls: clsB, site: 'lichess' }).week.rating.to, gs[0].myElo, "This week's A -> B: the main site's");
  assert.equal(snapshot({ ...save, games: both, cls: clsB, site: 'chesscom' }).week.rating.to, 1500);
  assert.deepEqual([siteRating(both, 'chesscom'), siteRating(both, 'lichess')], [1500, gs[0].myElo], "Me's small figure: the other site's rating now");
  // the default main site: the most rated games in the last 90 days (a tie: Chess.com)
  const now = gs[0].end * 1000 + 1000;
  assert.equal(mainSiteOf(both, now), 'lichess', '20 Lichess games against 4');
  assert.equal(mainSiteOf(ccs, now), 'chesscom'); assert.equal(mainSiteOf([], now), 'chesscom');
  assert.equal(mainSiteOf([...gs.slice(0, 4), ...ccs], now), 'chesscom', 'a tie stays on Chess.com');
  assert.equal(mainSiteOf(both, now + 400 * 86400000), 'chesscom', 'games older than 90 days do not count');
  // the skills' anchor: the main site's rating
  const gsk = gs.map(g => ({ ...g })); const fo = Object.fromEntries(gsk.map(g => [g.id, factsOfGame(g)]));
  assert.equal(skillsNow({ ...save, games: [...gsk, ...ccs.map(c => ({ ...c, ev: [{ b: null, l: [] }], oppElo: 1500 }))], skf: fo, site: 'lichess' }).rating, gs[0].myElo);
  // scout (prep): his Lichess games summarised the way the scout reads Lichess's export
  const sc = gs.map(g => ({ color: g.color, score: g.result === 'win' ? 1 : g.result === 'loss' ? 0 : 0.5, san: g.san.slice(0, 48), speed: 'blitz', end: g.end, hisElo: g.myElo, oppElo: g.oppElo }));
  const A = analyze(sc); assert.equal(A.n, 20); assert.ok(choices(A, new Chess()).length > 0);
});
test('sw.js SHELL has js/sites.js; the version and the art cache are kept', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  assert.ok(shell.includes("'./js/sites.js'"));
});
test("the source and the Lichess username are the profile's config: a Lichess name alone configures a fresh profile, and the device keeps them", async () => {
  const PF = await import('../js/profile.js');
  const m = { source: 'lichess', liUser: 'penguingim1' };
  assert.equal(PF.configure(m, ''), true, 'a profile with only a Lichess name is configured (the defaults)');
  assert.ok(m.cfg && m.games === 'rapid' && m.rules === false);
  assert.equal(PF.configure({}, ''), false, 'a fresh profile with no name at all still waits for the welcome');
  const c = PF.cfgCopy({ ...m, mainSite: 'lichess' });
  assert.deepEqual([c.source, c.liUser, c.mainSite], ['lichess', 'penguingim1', 'lichess']);
  assert.equal(PF.cfgRestore({}, c).liUser, 'penguingim1', 'a start whose saved data did not load keeps his Lichess name');
});

test('a web page instead of the games is a failure, never an empty answer', async () => {
  await assert.rejects(LI.readNdjson(new Response('<!doctype html><title>Sign in</title>'), () => {}), e => e.code === 'web-page');
  assert.equal((await LI.readNdjson(new Response('\n'), () => {})).n, 0); // (no games: an empty answer, not a failure)
});
