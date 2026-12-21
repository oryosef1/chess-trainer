// PGN export (js/pgn.js, js/pgnshare.js): the text the Share sheet gives. It must round-trip through chess.js (the main line's moves equal, the headers kept),
// keep the side lines as variations in brackets (chess.js drops those on loading, so they are read back by a small parser and replayed), carry the clocks and
// the engine's numbers the way Lichess writes them, and the words of the sheet have Hebrew.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const PGN = await import('../js/pgn.js');
const { Chess } = await import('../lib/chess.js');
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_PGN } = await import('../js/i18n-he-pgn.js');
const { allSamples, T } = await import('../js/pgntext.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');

// a game: the Italian, White is "oryosef2030"
const SAN = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Bb3 a6 Re1 Ba7 Nbd2 h6 Nf1 Be6 Bxe6 fxe6 Ng3 Qd7 Qe2 Rf7 Nh4 Raf8'.split(' ');
const mkGame = (o = {}) => {
  const c = new Chess(), uci = []; for (const s of SAN) { const m = c.move(s); uci.push(m.lan); }
  const line = (v, pv = []) => ({ t: 'c', v, pv });
  return { id: 'g1', rid: 'r1', url: 'https://www.chess.com/game/live/123', end: new Date(2026, 11, 21, 15, 30).getTime() / 1000, tc: '900+10', color: 'w', result: 'win', opp: 'Mir_nuiy', myElo: 1710, oppElo: 1742,
    term: 'oryosef2030 won by resignation', san: SAN.slice(), uci, clk: SAN.map((_, i) => 900 - i * 7.5), ev: [...SAN.map((_, i) => ({ l: [line(20 + i * 5)], b: null })), null], ...o };
};
const LB = SAN.map((_, i) => ({ ply: i, label: i === 2 ? 'great' : i === 9 ? 'blunder' : i === 11 ? 'mistake' : i === 13 ? 'inaccuracy' : i === 4 ? 'best' : null }));
// an alternative to the 6th White move (ply 10, O-O) and a two-move one to the 5th Black move (ply 9, d6)
const fenAt = n => { const c = new Chess(); for (const s of SAN.slice(0, n)) c.move(s); return c.fen(); };
const varOf = (at, sans) => { const c = new Chess(fenAt(at)), moves = sans.map(s => { const m = c.move(s); return { san: m.san, uci: m.lan, fen: c.fen(), lab: s === sans[0] ? { label: 'mistake' } : null }; }); return { id: at, at, moves }; };

// A small PGN reader: the main line's moves with the variations that follow each, comments and NAGs dropped. -> [{ san, vars: [[...]] }]
function parse(pgn) {
  const text = pgn.replace(/^\[.*\]$/gm, '').replace(/\{[^}]*\}/g, ' ').replace(/\$\d+/g, ' '), toks = text.match(/\(|\)|[^\s()]+/g) || [];
  let i = 0;
  const line = () => { const out = []; while (i < toks.length && toks[i] !== ')') { const t = toks[i++]; if (t === '(') { out[out.length - 1].vars.push(line()); i++; } else if (!/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) out.push({ san: t, vars: [] }); } return out; };
  return line();
}
// every variation replayed: it must be legal from the position before the move it replaces
function replay(moves, start = new Chess().fen()) {
  const c = new Chess(start); const out = [];
  for (const m of moves) { for (const v of m.vars) { const d = new Chess(c.fen()); for (const x of v) d.move(x.san); out.push(v.map(x => x.san)); } c.move(m.san); }
  return out;
}

test('a game with no options: chess.js reads it, the main line is the game, the headers are his', () => {
  const g = mkGame(), pgn = PGN.gamePgn(g, { me: 'oryosef2030', score: 1, opening: 'Italian Game', eco: 'C54' });
  const c = new Chess(); c.loadPgn(pgn);
  assert.deepEqual(c.history(), SAN);
  const h = c.getHeaders();
  assert.equal(h.White, 'oryosef2030'); assert.equal(h.Black, 'Mir_nuiy'); assert.equal(h.Result, '1-0'); assert.equal(h.Date, '2026.12.21'); assert.equal(h.WhiteElo, '1710'); assert.equal(h.BlackElo, '1742');
  assert.equal(h.TimeControl, '900+10'); assert.equal(h.ECO, 'C54'); assert.equal(h.Opening, 'Italian Game'); assert.equal(h.Link, 'https://www.chess.com/game/live/123'); assert.equal(h.Site, 'Chess.com');
  assert.match(pgn, /\[%clk 0:15:00\]/); assert.match(pgn, /\[%clk 0:14:52\.5\]/); // the clock after ply 0 and ply 1
  assert.doesNotMatch(pgn, /\[%eval|\$\d|\(/); // nothing of the options
  assert.equal(PGN.fileName(g, 'oryosef2030'), 'oryosef2030-vs-Mir_nuiy-2026-12-21.pgn');
});

test('black: his colour decides who is White; a loss, a draw and an unfinished game give their results', () => {
  const g = mkGame({ color: 'b' }), h = pgn => { const c = new Chess(); c.loadPgn(pgn); return c.getHeaders(); };
  assert.deepEqual([h(PGN.gamePgn(g, { me: 'me1', score: 0 })).White, h(PGN.gamePgn(g, { me: 'me1', score: 0 })).Black, h(PGN.gamePgn(g, { me: 'me1', score: 0 })).Result], ['Mir_nuiy', 'me1', '1-0']);
  assert.equal(h(PGN.gamePgn(g, { me: 'me1', score: 1 })).Result, '0-1');
  assert.equal(h(PGN.gamePgn(g, { me: 'me1', score: 0.5 })).Result, '1/2-1/2');
  assert.equal(h(PGN.gamePgn({ ...g, pending: true }, { me: 'me1', score: 1 })).Result, '*');
  assert.equal(PGN.resultOf(null, 'w'), '*');
});

test('labels on: NAGs and words on the labelled moves, the engine number after each move, still the same game for chess.js', () => {
  const g = mkGame(), pgn = PGN.gamePgn(g, { me: 'me', score: 1, LB, opts: { labels: true } });
  const c = new Chess(); c.loadPgn(pgn); assert.deepEqual(c.history(), SAN);
  assert.match(pgn, /2\. Nf3 \$1 \{\[%eval 0\.35\] \[%clk 0:14:45\] Great\}/); // ply 2: the eval after it is ev[3] (20 + 3 x 5 = 35 cp), its clock 900 - 2 x 7.5 x ... = 885
  assert.match(pgn, /\$4\s+\{[^}]*Blunder\}/); assert.match(pgn, /\$2\s+\{[^}]*Mistake\}/); assert.match(pgn, /\$6\s+\{[^}]*Inaccuracy\}/);
  assert.doesNotMatch(pgn, /Best|\$5|\$3/); // a quiet label gives no word and no NAG
  const comments = c.getComments(); assert.equal(comments.length, SAN.length); // a comment on every move (the last one has the clock only)
  const off = PGN.gamePgn(g, { me: 'me', score: 1, LB, opts: { labels: false } }); assert.doesNotMatch(off, /\[%eval|\$\d|Blunder/);
});

test('the engine numbers: centipawns as pawns, a mate as #n, nothing for what is not known', () => {
  assert.equal(PGN.evText({ t: 'c', v: 125 }), '1.25'); assert.equal(PGN.evText({ t: 'c', v: -7 }), '-0.07'); assert.equal(PGN.evText({ t: 'm', v: 3 }), '#3'); assert.equal(PGN.evText({ t: 'm', v: -2 }), '#-2');
  assert.equal(PGN.evText(null), null); assert.equal(PGN.evText({ t: 'm', v: 0 }), null); assert.equal(PGN.evText({ t: 'c', v: 'x' }), null);
  assert.equal(PGN.clkText(594), '0:09:54'); assert.equal(PGN.clkText(7.4), '0:00:07.4'); assert.equal(PGN.clkText(3725), '1:02:05'); assert.equal(PGN.clkText(null), null);
});

test('side lines: kept as variations after the move they replace; chess.js reads the same main line; every variation is legal there', () => {
  const g = mkGame(), vars = [varOf(10, ['Bg5', 'h6']), varOf(9, ['d5']), varOf(10, ['Nbd2'])];
  const pgn = PGN.gamePgn(g, { me: 'me', score: 1, LB, vars, opts: { vars: true, labels: true } });
  const c = new Chess(); c.loadPgn(pgn); assert.deepEqual(c.history(), SAN);
  const tree = parse(pgn);
  assert.deepEqual(tree.map(m => m.san), SAN, 'the main line, brackets and all');
  assert.deepEqual(tree[9].vars.length, 1); assert.deepEqual(tree[9].vars[0].map(m => m.san), ['d5']);
  assert.deepEqual(tree[10].vars.map(v => v.map(m => m.san)), [['Bg5', 'h6'], ['Nbd2']]);
  assert.deepEqual(replay(tree), [['d5'], ['Bg5', 'h6'], ['Nbd2']]);
  assert.match(pgn, /\(6\. Bg5 \$2/); // ply 10 is White's 6th move: the line opens with its number (and its label)
  assert.match(pgn, /\(5\.\.\. d5 \$2/); // Black's alternative opens with "n..."
  // the same without the option: no brackets at all
  const plain = PGN.gamePgn(g, { me: 'me', score: 1, LB, vars, opts: { vars: false } }); assert.doesNotMatch(plain, /[()]/);
  const c2 = new Chess(); c2.loadPgn(plain); assert.deepEqual(c2.history(), SAN);
});

test('a line at the end of the game replaces nothing and is left out; an empty line too', () => {
  const g = mkGame(), pgn = PGN.gamePgn(g, { me: 'me', score: 1, vars: [{ id: 1, at: SAN.length, moves: [{ san: 'Qe2', uci: 'd1e2', fen: '' }] }, { id: 2, at: 3, moves: [] }], opts: { vars: true } });
  assert.doesNotMatch(pgn, /\(/);
});

test('a move that follows a comment or a line carries its number again (Black: 7... c3)', () => {
  const pgn = PGN.buildPgn({ headers: PGN.analysisHeaders({ now: 0 }), moves: [{ san: 'e4', clk: 600 }, { san: 'e5', vars: [[{ san: 'c5' }]] }, { san: 'Nf3' }, { san: 'Nc6', clk: 590 }, { san: 'Bb5' }] }, {});
  assert.match(pgn, /1\. e4 \{\[%clk 0:10:00\]\} 1\.\.\. e5 \(1\.\.\. c5\) 2\. Nf3 Nc6 \{\[%clk 0:09:50\]\} 3\. Bb5/);
  const c = new Chess(); c.loadPgn(pgn); assert.deepEqual(c.history(), ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']);
});

test('a position that is not the start: FEN and SetUp headers, Black to move numbers its first move 7...', () => {
  const start = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 4 4';
  const pgn = PGN.buildPgn({ headers: PGN.analysisHeaders({ now: 0 }), startFen: start, moves: [{ san: 'Nxe4' }, { san: 'Nxe5', vars: [[{ san: 'O-O' }]] }] }, {});
  assert.match(pgn, /\[SetUp "1"\]\n\[FEN "r1bqkb1r/); assert.match(pgn, /4\.\.\. Nxe4/);
  const c = new Chess(); c.loadPgn(pgn); assert.deepEqual(c.history(), ['Nxe4', 'Nxe5']); assert.equal(c.getHeaders().FEN, start);
  assert.deepEqual(replay(parse(pgn), start), [['O-O']]);
});

test('tag values never break the tag; a name stays as it is; the file name is safe', () => {
  const pgn = PGN.gamePgn(mkGame({ opp: 'Mi"r\\x' }), { me: 'me' });
  const c = new Chess(); c.loadPgn(pgn); assert.equal(c.getHeaders().Black, "Mi'r/x");
  assert.equal(PGN.gamePgn(mkGame({ opp: 'Mir_nuiy' }), { me: 'm' }).match(/\[Black "([^"]*)"\]/)[1], 'Mir_nuiy');
  assert.equal(PGN.fileName(mkGame({ opp: 'a b/c' }), 'Me.1'), 'Me.1-vs-a-b-c-2026-12-21.pgn');
});

test('the ECO code: the last named position of the opening book the game passes through', async () => {
  const { fnv, posKey } = await import('../js/cards.js');
  const g = mkGame(), n = {}; n[fnv(posKey(fenAt(3)))] = 'C40 King\'s Knight Opening'; n[fnv(posKey(fenAt(9)))] = 'C50 Italian Game';
  assert.equal(PGN.ecoCode(g, { n }), 'C50'); assert.equal(PGN.ecoCode(g, { n: {} }), ''); assert.equal(PGN.ecoCode(g, null), '');
});

test('the Lichess address: /analysis/pgn/ and the PGN encoded, names without "_", read back by chess.js; too long gives the lines up, then the link', () => {
  const g = mkGame(), me = 'my_name', headers = PGN.gameHeaders(g, { me, score: 1 }), moves = PGN.gameMoves(g, { vars: [varOf(10, ['Bg5', 'h6'])] });
  const u = PGN.lichessUrl({ headers, moves }, { vars: true });
  assert.ok(u.startsWith('https://lichess.org/analysis/pgn/')); const back = decodeURIComponent(u.slice('https://lichess.org/analysis/pgn/'.length));
  assert.doesNotMatch(back, /_/); assert.match(back, /\[White "my-name"\]/); assert.doesNotMatch(back, /%clk|\[Link|\[Site/); assert.doesNotMatch(back.split('\n\n')[1], /\n./, 'the moves on one line');
  const c = new Chess(); c.loadPgn(back); assert.deepEqual(c.history(), SAN); assert.match(back, /\(6\. Bg5 h6\)/);
  assert.doesNotMatch(decodeURIComponent(PGN.lichessUrl({ headers, moves }, { vars: false })), /Bg5/);
  const huge = Array.from({ length: 1200 }, (_, i) => ({ san: i % 2 ? 'Ng8' : 'Nf6' }));
  assert.equal(PGN.lichessUrl({ headers, moves: huge }, { vars: true }), null);
  const setup = PGN.lichessUrl({ headers, startFen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 4 4', moves: [], fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 4 4' });
  assert.equal(setup, 'https://lichess.org/analysis/r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R_b_KQkq_-_4_4');
});

test('long lines are wrapped at 80 columns, never inside a comment', () => {
  const pgn = PGN.gamePgn(mkGame(), { me: 'me', score: 1, LB, opts: { labels: true } }), body = pgn.split('\n\n')[1];
  assert.ok(body.split('\n').every(l => l.length <= 100), 'a line can run over by one token'); assert.ok(body.split('\n').length > 3);
  assert.ok([...body.matchAll(/\{[^}]*\}/g)].every(m => !m[0].includes('\n')));
});

test('the share sheet: the words, Hebrew for each, its files in the shell and the page', () => {
  for (const s of allSamples()) { const t = mask(s).t; assert.ok(HE[t], t); }
  for (const [k, v] of Object.entries(HE_PGN)) { assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k); assert.ok(Object.values(T).includes(k), 'unused ' + k); }
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  for (const f of ['pgn.js', 'pgntext.js', 'pgnshare.js', 'i18n-he-pgn.js']) assert.ok(shell.includes(`./js/${f}`), f);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'); assert.ok(app.includes("'שתף'") && app.includes("'Share'") || app.includes('shareLabel'));
});
