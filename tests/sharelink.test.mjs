// A shared game with its analysis (docs/specs/2027-01-01-shared-analysis.md): format 2 of js/gamelink.js, what the app puts in it (js/shareana.js),
// what the page says about it (js/sharetext.js). Over the seed games: every part comes back, the page shows what the review shows, every sentence
// is true on the board, links stay short, links of format 1 open as before, and a cut, changed or made-up link never throws and never gives an illegal move.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { pack, read, gameLink, LINK_LABELS, LINK_MAX, LINE_PLIES } from '../js/gamelink.js';
import { gameAna, boardAna, endCode } from '../js/shareana.js';
import { sentences, plain, moveFacts, evsOf, BAD } from '../js/sharetext.js';
import { labelGame, accuracy, labelCounts, graphPoints, evShow, TABLE } from '../js/review.js';
import { fensOf } from '../js/core.js';

const json = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const GAMES = json('../data/games-seed.json').filter(g => g.san.length);
const NAMES = { white: 'white_player', black: 'black-player', whiteElo: '1710', blackElo: '1698', date: '2026-12-21', opening: 'B01 Scandinavian Defense', result: '1-0', flip: false };
const memo = new Map();
const made = g => { let m = memo.get(g); if (!m) { const LB = labelGame(g), a = gameAna(g, { LB }); memo.set(g, m = { LB, a }); } return m; };
const linkOf = (g, ana, labels) => pack({ ...NAMES, startFen: g.startFen || null, san: g.san, labels, ana });
const opened = new Map();
const openedOf = g => { let o = opened.get(g); if (!o) { const { a } = made(g); opened.set(g, o = read(linkOf(g, a.ana, a.labels))); } return o; };

const after = (fen, line) => { const c = new Chess(fen), out = []; for (const u of line) { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); out.push(c.fen()); } return out; };
const clean = (fen, line) => { const c = new Chess(fen), out = []; for (const u of (line || []).slice(0, LINE_PLIES)) { let m; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { break; } out.push(m.from + m.to + (m.promotion || '')); } return out.length ? out : null; };
const evText = (fen, l) => evShow(evsOf({ fens: [fen], san: [], uci: [] }, [l]), 0).text;

// what read() gives against what went in (an eval as the text the review writes, a clock as it is shown)
function same(g, ana, labels, o) {
  const fens = fensOf(g), a = o.ana;
  assert.deepEqual(o.uci, g.uci); assert.deepEqual(o.san, g.san);
  assert.deepEqual(o.labels, labels && labels.some(Boolean) ? labels : null);
  assert.equal(a.end, ana.end); assert.equal(a.tc, ana.tc);
  assert.deepEqual(a.acc, ana.acc ? { w: ana.acc.w == null ? null : Number(ana.acc.w.toFixed(1)), b: ana.acc.b == null ? null : Number(ana.acc.b.toFixed(1)) } : null);
  if (!ana.ev || !ana.ev.some(Boolean)) assert.equal(a.ev, null);
  else ana.ev.forEach((l, i) => { if (!l) return assert.equal(a.ev[i], null); assert.deepEqual(evText(fens[i], a.ev[i]), evText(fens[i], l), `eval ${i}`); });
  for (const [k, from] of [['best', 0], ['reply', 1]]) {
    const want = ana[k] && ana[k].map((l, i) => (l ? clean(fens[i + from], l) : null));
    assert.deepEqual(a[k], want && ana[k].some(Boolean) ? want : null, k);
  }
  const shown = c => (c == null ? null : c >= 10 ? Math.round(c) : Math.round(c * 10) / 10);
  assert.deepEqual(a.clk, ana.clk && ana.clk.some(x => x != null) ? ana.clk.map(shown) : null);
}
const PARTS = ['best', 'reply', 'clk', 'vars', 'acc', 'ev'];
function sideLine(g, at, seed) {
  const fens = fensOf(g), c = new Chess(fens[at]), moves = [];
  for (let k = 0; k < 1 + seed % 6 && !c.isGameOver(); k++) { const l = c.moves({ verbose: true }), m = c.move(l[(seed * 31 + k * 7) % l.length].san); moves.push({ uci: m.from + m.to + (m.promotion || ''), san: m.san, fen: c.fen(), label: k % 2 ? 'good' : null, ev: k % 3 === 2 ? null : k % 3 ? { t: 'm', v: -(1 + k) } : { t: 'c', v: 140 - k * 60 } }); }
  return { at, moves };
}

test('the format 1 links made before format 2 open exactly as they did', () => {
  const fx = json('./fixtures/gamelink-v1.json');
  assert.ok(fx.length >= 8);
  for (const f of fx) assert.deepEqual(read(f.link), f.game, f.name);
});

test('every seed game comes back with all of its analysis, with none of it, and with each part left out', () => {
  let parts = 0;
  GAMES.forEach((g, i) => {
    const { a } = made(g); assert.ok(a, `game ${i} has an analysis`);
    const ana = { ...a.ana, vars: i % 5 ? [] : [sideLine(g, i % g.san.length, i + 1), sideLine(g, g.san.length, i + 2)].filter(v => v.moves.length) };
    const o = read(linkOf(g, ana, a.labels)); same(g, ana, a.labels, o);
    assert.deepEqual(o.ana.vars.map(v => [v.at, v.moves.map(m => [m.uci, m.san, m.label])]), ana.vars.map(v => [v.at, v.moves.map(m => [m.uci, m.san, m.label])]));
    o.ana.vars.forEach((v, j) => v.moves.forEach((m, k) => { const l = ana.vars[j].moves[k].ev; if (!l) assert.equal(m.ev, null); else assert.deepEqual(evText(m.fen, m.ev), evText(m.fen, l)); }));
    const none = { end: '', tc: '', acc: null, ev: null, best: null, reply: null, clk: null, vars: [] };
    same(g, none, null, read(linkOf(g, none, null)));
    const k = PARTS[i % PARTS.length], less = { ...a.ana, [k]: k === 'vars' ? [] : null }; same(g, less, a.labels, read(linkOf(g, less, a.labels))); parts++;
  });
  assert.equal(parts, GAMES.length);
});

test('the page shows what the review shows: accuracy, labels, counts, every eval chip, the graph, the better move', () => {
  for (const g of GAMES) {
    const { LB } = made(g), o = openedOf(g), evg = evsOf(o, o.ana.ev);
    const labels = LB.map(x => x.label || null);
    assert.deepEqual(o.labels || labels.map(() => null), labels);
    const r = accuracy(g, { labels: LB });
    if (o.ana.acc) for (const c of ['w', 'b']) assert.equal(o.ana.acc[c] == null ? null : o.ana.acc[c].toFixed(1), r[c] == null ? null : r[c].toFixed(1));
    const t = labelCounts(g, { labels: LB }), mine = g.color, his = mine === 'w' ? 'b' : 'w';
    for (const l of TABLE) for (const [side, n] of [[mine, t], [his, t.opp]]) assert.equal(labels.filter((x, i) => x === l && fensOf(g)[i].split(' ')[1] === side).length, n[l] || 0, l);
    for (let i = 0; i <= g.san.length; i++) assert.equal(evShow(evg, i)?.text, evShow(g, i)?.text, `eval chip ${i} of ${g.id}`);
    graphPoints(evg).forEach((w, i) => assert.ok(Math.abs(w - graphPoints(g)[i]) < 2, `graph ${i}`));
    g.uci.forEach((u, i) => { const e = g.ev[i], best = e && e.l[0] && e.l[0].pv && e.l[0].pv[0]; if (best && best.slice(0, 4) !== u.slice(0, 4) && o.ana.best) assert.equal(o.ana.best[i] && o.ana.best[i][0].slice(0, 4), best.slice(0, 4), `best ${i} of ${g.id}`); });
  }
});

// the material of a side, by piece
const count = (fen, color) => { const n = { p: 0, n: 0, b: 0, r: 0, q: 0 }; for (const ch of fen.split(' ')[0]) { const k = ch.toLowerCase(); if (k in n && (ch === k) === (color === 'b')) n[k]++; } return n; };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 }, WORD = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
// `text` says `winner` wins something along the line from `from` to `to`: true by the pieces on the two boards
function wins(text, from, to, winner) {
  const loser = winner === 'w' ? 'b' : 'w', net = {};
  for (const k of Object.keys(VAL)) net[k] = (count(from, loser)[k] - count(to, loser)[k]) - (count(from, winner)[k] - count(to, winner)[k]);
  const points = Object.keys(VAL).reduce((s, k) => s + net[k] * VAL[k], 0);
  assert.ok(points >= 1, `${text}: ${points} points (${from} -> ${to})`);
  if (/material/.test(text)) return;
  if (/the exchange/.test(text)) return assert.deepEqual([net.r, net.n + net.b], [1, -1], text);
  // a knight for a bishop is no gain to name: they cancel, as a player counts
  for (const [x, y] of [['n', 'b'], ['b', 'n']]) { const k = Math.max(0, Math.min(net[x], -net[y])); net[x] -= k; net[y] += k; }
  const said = text.split(/wins /)[1], [got, paid = ''] = said.split(' for ');
  for (const k of Object.keys(VAL)) {
    assert.equal(got.includes(WORD[k]), net[k] > 0, `${text}: ${WORD[k]} ${net[k]}`);
    assert.equal(paid.includes(WORD[k]), net[k] < 0, `${text}: for ${WORD[k]} ${net[k]}`);
  }
}
test('every sentence is true on the board, over all the seed games, and has its Hebrew', () => {
  const seen = { mate: 0, wins: 0, threat: 0, hits: 0, better: 0, betterWins: 0, slight: 0 };
  for (const g of GAMES) {
    const o = openedOf(g), G = { fens: o.fens, san: o.san, uci: o.uci, labels: o.labels, best: o.ana.best, reply: o.ana.reply };
    for (let i = 0; i < g.san.length; i++) {
      const f = moveFacts(G, i), en = sentences('en', G, i, f), he = sentences('he', G, i, f);
      assert.equal(he.length, en.length);
      en.forEach((s, j) => {
        const text = plain(s.parts), h = plain(he[j].parts), where = `${g.id} ${i}: ${text}`;
        assert.ok(!/\b(you|your|he|his|him)\b/i.test(text), where);
        assert.match(h, /[א-ת]/, where); assert.ok(!/[⟦⟧]|undefined|null|\byou\b/.test(text + h), where + ' ' + h);
        const line = s.line, ends = after(line.fen, line.pv), end = new Chess(ends.at(-1)), mover = line.fen.split(' ')[1];
        const first = new Chess(line.fen).move({ from: line.pv[0].slice(0, 2), to: line.pv[0].slice(2, 4), promotion: line.pv[0][4] });
        assert.ok(text.includes(first.san), where);
        if (/checkmate|ends in mate/.test(text)) { seen.mate++; assert.ok(end.isCheckmate() && end.turn() !== mover, where); if (/, checkmate/.test(text)) assert.equal(line.pv.length, 1, where); }
        else if (s.kind === 'allows' && /wins /.test(text)) { seen.wins++; const took = new Chess(o.fens[i]).move(o.san[i]).captured; wins(text, took ? o.fens[i] : line.fen, ends.at(-1), mover); }
        else if (/wins /.test(text)) { seen.betterWins++; const took = i && new Chess(o.fens[i - 1]).move(o.san[i - 1]).captured; wins(text, took ? o.fens[i - 1] : o.fens[i], ends.at(-1), mover); }
        else if (/threatening mate/.test(text)) { seen.threat++; const p = ends[0].split(' '); p[1] = mover; p[3] = '-'; const c = new Chess(p.join(' ')); assert.ok(c.moves().some(m => m.endsWith('#')), where); }
        else if (/attacking the/.test(text)) {
          seen.hits++; const m = /attacking the (\w+) on ([a-h][1-8])/.exec(text), c = new Chess(ends[0]), p = c.get(m[2]);
          assert.ok(p && p.color !== mover && WORD[p.type] === m[1], where);
          assert.ok(c.attackers(m[2], mover).includes(first.to), where);
        } else if (/Better was/.test(text)) { seen.better++; assert.notEqual(line.pv[0].slice(0, 4), o.uci[i].slice(0, 4), where); }
        else { seen.slight++; assert.match(text, /^The engine (slightly )?preferred /, where); assert.ok(!BAD.includes(o.labels && o.labels[i])); }
      });
    }
  }
  assert.ok(seen.mate > 0 && seen.wins > 100 && seen.betterWins > 20 && seen.hits > 50 && seen.better > 50, JSON.stringify(seen));
});

const pct = (a, q) => a[Math.min(a.length - 1, Math.floor(a.length * q))];
test('lengths: a 40 move game with its analysis is at most about 1300 characters, no link passes 6000', t => {
  const withIt = [], without = [], forty = [];
  for (const g of GAMES) {
    const { a } = made(g), url = 'https://player12.github.io/chess-trainer/', headers = [['White', 'white_player'], ['Black', 'black-player'], ['Date', '2026.12.21'], ['Result', '1-0'], ['WhiteElo', '1710'], ['BlackElo', '1698'], ['Opening', 'Scandinavian Defense: Modern Variation']];
    const u = gameLink({ headers, san: g.san, labels: a.labels, ana: a.ana }, url), p = gameLink({ headers, san: g.san }, url);
    assert.match(u, /\/view\.html#g=2[A-Za-z0-9_-]+$/); assert.match(p, /\/game\.html#g=1[A-Za-z0-9_-]+$/);
    assert.ok(u.length <= 6000 && read(u.split('#g=')[1]), `${u.length}`); withIt.push(u.length); without.push(p.length);
    if (g.san.length >= 70 && g.san.length <= 80) forty.push(u.length);
  }
  for (const a of [withIt, without, forty]) a.sort((x, y) => x - y);
  t.diagnostic(`with the analysis: median ${pct(withIt, 0.5)}, 90th ${pct(withIt, 0.9)}, longest ${withIt.at(-1)}; 35 to 40 moves: longest ${forty.at(-1)}; without: median ${pct(without, 0.5)}, 90th ${pct(without, 0.9)}, longest ${without.at(-1)}`);
  assert.ok(forty.length > 5 && forty.at(-1) <= 1300, `${forty.at(-1)}`);
});
test('a link too long loses the side lines first, then the clocks, then the reply lines, and the best lines last', () => {
  const g = GAMES.reduce((a, b) => (b.san.length > a.san.length ? b : a)), { a } = made(g), ana = { ...a.ana, vars: [sideLine(g, 10, 5), sideLine(g, 30, 11)] };
  const has = o => [o.ana.vars.length > 0, !!o.ana.clk, !!o.ana.reply, !!o.ana.best].map(Number).join('');
  const at = max => { const p = pack({ ...NAMES, san: g.san, labels: a.labels, ana }, { max }); assert.ok(p.length <= max, `${p.length} > ${max}`); return { p, o: read(p) }; };
  const all = at(LINK_MAX); assert.equal(has(all.o), '1111');
  const seen = [];
  for (let max = all.p.length - 1, last = '1111'; ; ) { const p = pack({ ...NAMES, san: g.san, labels: a.labels, ana }, { max }); if (!p || p.length > max) break; const h = has(read(p)); if (h !== last) seen.push(last = h); max = p.length - 1; }
  assert.deepEqual(seen, ['0111', '0011', '0001', '0000']);
});

test('the analysis board: what was searched goes, positions never searched have no eval, variations go along', () => {
  const g = GAMES[3], fens = fensOf(g), main = g.uci.slice(0, 12).map((u, i) => ({ uci: u, san: g.san[i], fen: fens[i + 1] }));
  assert.equal(boardAna({ start: fens[0], main }), null);
  assert.equal(boardAna({ start: fens[0], main, done: { [fens[0]]: g.ev[0] } }), null, 'the start alone is no analysis');
  const bare = sideLine(g, 4, 9), only = boardAna({ start: fens[0], main, vars: [{ id: 1, at: 4, moves: bare.moves.map(({ uci, san, fen }) => ({ uci, san, fen })) }] });
  assert.equal(only.ana.vars.length, 1, 'variations go along with nothing searched'); assert.ok(only.ana.ev.every(x => !x));
  const done = { [fens[2]]: g.ev[2], [fens[3]]: g.ev[3] }, some = boardAna({ start: fens[0], main, done });
  assert.equal(some.ana.acc, null); assert.deepEqual(some.ana.ev.map(Boolean), fens.slice(0, 13).map((f, i) => i === 2 || i === 3));
  const o = read(pack({ ...NAMES, san: main.map(m => m.san), labels: some.labels, ana: some.ana }));
  assert.equal(o.ana.clk, null); assert.equal(o.ana.ev.filter(Boolean).length, 2);
  const v = sideLine(g, 4, 9), vars = [{ id: 1, at: 4, moves: v.moves.map(({ uci, san, fen }) => ({ uci, san, fen })) }];
  const withVars = boardAna({ start: fens[0], main, done: { [v.moves[0].fen]: { l: [{ t: 'c', v: 55, pv: [] }] } }, vars });
  const o2 = read(pack({ ...NAMES, san: main.map(m => m.san), labels: withVars.labels, ana: withVars.ana }));
  assert.equal(o2.ana.vars.length, 1); assert.equal(o2.ana.vars[0].at, 4); assert.deepEqual(o2.ana.vars[0].moves.map(m => m.uci), v.moves.map(m => m.uci)); assert.deepEqual(o2.ana.vars[0].moves[0].ev, { t: 'c', v: 60 });
});
test('a game handed to the board whole is sent with its stored analysis and the board\'s variations; one that leaves it keeps the shared moves\'', () => {
  const g = GAMES[7], fens = fensOf(g), main = g.uci.map((u, i) => ({ uci: u, san: g.san[i], fen: fens[i + 1] })), v = sideLine(g, 6, 13);
  const whole = boardAna({ start: fens[0], main, vars: [v], base: { g, LB: made(g).LB } });
  assert.deepEqual({ ...whole.ana, vars: [] }, made(g).a.ana); assert.equal(whole.ana.vars.length, 1);
  const c = new Chess(fens[10]), m = c.move(c.moves().find(s => s !== g.san[10])), other = [...main.slice(0, 10), { uci: m.from + m.to + (m.promotion || ''), san: m.san, fen: c.fen() }];
  const left = boardAna({ start: fens[0], main: other, base: { g, LB: made(g).LB } });
  assert.deepEqual(left.ana.ev.slice(0, 11), made(g).a.ana.ev.slice(0, 11)); assert.equal(left.ana.ev[11], null); assert.equal(left.ana.end, ''); assert.equal(left.ana.clk, null);
  assert.deepEqual(left.labels.slice(0, 10), made(g).a.labels.slice(0, 10));
});

test('how a game ended', () => {
  for (const [term, want] of [['x won by checkmate', 'checkmate'], ['x won by resignation', 'resigned'], ['x won on time', 'time'], ['Game drawn by repetition', 'repetition'], ['Game drawn by agreement', 'agreed'], ['Game drawn by stalemate', 'stalemate'], ['Game drawn by insufficient material', 'material'], ['x won - game abandoned', 'abandoned'], ['', '']]) assert.equal(endCode({ term }), want, term);
  assert.equal(endCode({ otb: true, result: 'agreed' }), '');
});

// a link written by hand: the header of format 2, any bytes, and a checksum that fits
const forged = (n, body) => {
  const b = [0, 0, 0, 0, 0, 0, 0, n >> 8, n & 255, ...body]; let x = 1, y = 0; for (const v of b) { x = (x + v) % 251; y = (y + x) % 251; }
  return '2' + Buffer.from([...b, x, y]).toString('base64url');
};
const legal = o => { let f = o.fens[0]; o.uci.forEach((u, i) => { const c = new Chess(f); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); f = c.fen(); assert.equal(f, o.fens[i + 1]); }); for (const k of ['best', 'reply']) (o.ana[k] || []).forEach((l, i) => l && after(o.fens[i + (k === 'reply' ? 1 : 0)], l)); for (const v of o.ana.vars) after(o.fens[v.at], v.moves.map(m => m.uci)); if (o.ana.ev) for (const e of o.ana.ev) if (e) assert.ok((e.t === 'c' && Math.abs(e.v) <= 10000) || (e.t === 'm' && Math.abs(e.v) <= 255)); if (o.labels) for (const l of o.labels) assert.ok(l === null || LINK_LABELS.includes(l)); };
test('a cut, changed or made-up link with analysis never throws and never gives an illegal move', () => {
  let seed = 7; const r = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  const g = GAMES.find(x => x.san.length >= 40 && x.san.length < 60), { a } = made(g), p = linkOf(g, { ...a.ana, vars: [sideLine(g, 8, 4)] }, a.labels);
  for (let i = 0; i < p.length; i += 7) assert.equal(read(p.slice(0, i)), null);
  let lived = 0;
  for (let i = 0; i < 300; i++) { const k = 1 + Math.floor(r() * (p.length - 1)), ch = 'ABCxyz019-_'[Math.floor(r() * 11)], q = p.slice(0, k) + ch + p.slice(k + 1); if (q !== p && read(q)) lived++; }
  assert.ok(lived <= 1, `${lived} changed links still opened`);
  // with the checksum made right: what opens at all is a legal game
  let open = 0;
  for (let i = 0; i < 400; i++) {
    const o = read(forged(1 + Math.floor(r() * 30), Array.from({ length: 1 + Math.floor(r() * 200) }, () => Math.floor(r() * 256))));
    if (o) { open++; legal(o); }
  }
  const raw = Buffer.from(p.slice(1), 'base64url').subarray(0, -2);
  for (let i = 0; i < 300; i++) {
    const b = Buffer.from(raw), k = 20 + Math.floor(r() * (b.length - 20)); b[k] ^= 1 << Math.floor(r() * 8);
    let x = 1, y = 0; for (const v of b) { x = (x + v) % 251; y = (y + x) % 251; }
    const o = read('2' + Buffer.from([...b, x, y]).toString('base64url')); if (o) legal(o);
  }
  assert.equal(read(forged(2000, [1, 2, 3])), null); assert.equal(read(forged(0, [1])), null);
});
test('view.html is game.html under another name, and the new files are the page\'s own', () => {
  const page = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/content="Tap to see[^"]*"/g, '');
  assert.equal(page('view.html'), page('game.html'));
  for (const f of ['shareana.js', 'sharetext.js']) assert.ok(!/from '\.\/app\.js'|firebase|innerHTML/.test(readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')), f);
});
