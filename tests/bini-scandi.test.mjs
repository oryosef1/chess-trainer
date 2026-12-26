// The second profile's Scandinavian tree (js/rep_bini.js S_PIECES): structure, legality, and that old Nb6-line progress is harmless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import * as CD from '../js/cards.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { BINI_PIECES } = await import('../js/rep_bini.js');
const P = BINI_PIECES.S_PIECES, split = s => s.trim().split(/\s+/);

test('bini scandinavian: structure and legality', () => {
  const problems = [], ids = new Set(P.map(p => p.id));
  for (const p of P) {
    const moves = split(p.moves), c = new Chess(); let fen = [c.fen()];
    moves.forEach((m, i) => { let ok = null; try { ok = c.move(m); } catch (e) { /* illegal */ } if (!ok) problems.push(`${p.id}: illegal ${m} at ${i}`); else fen.push(c.fen()); });
    for (const r of p.requires) if (!ids.has(r)) problems.push(`${p.id}: unknown requires ${r}`);
    const taught = new Set(moves.filter((m, i) => i >= p.from && CD.isMine('b', i)));
    const why = Object.keys(p.why || {});
    if (why.some(w => !taught.has(w)) || [...taught].some(t => !why.includes(t))) problems.push(`${p.id}: why keys != taught moves`);
    const q = p.quiz;
    if (q) {
      if (q.options[q.answer].san !== q.before) problems.push(`${p.id}: quiz answer is not ${q.before}`);
      const idx = moves.findIndex((m, i) => i >= p.from && CD.isMine('b', i) && m === q.before);
      for (const o of q.options) { const cc = new Chess(fen[idx]); let ok = null; try { ok = cc.move(o.san); } catch (e) { /* illegal */ } if (!ok) problems.push(`${p.id}: quiz option ${o.san} illegal`); }
    }
  }
  assert.deepEqual(problems, []);
});

test('bini scandinavian: 4...Nxc3 is taught, 4...Nb6 is gone, and an old Nb6 card is ignored', () => {
  const nc3 = P.find(p => p.id === 's-nc3');
  assert.ok(nc3.moves.startsWith('e4 d5 exd5 Nf6 Nc3 Nxd5 Bc4 Nxc3 bxc3'));
  for (const id of ['s-nc3-dxc3', 's-nc3-qf3']) assert.ok(P.find(p => p.id === id).moves.startsWith('e4 d5 exd5 Nf6 Nc3 Nxd5 Bc4 Nxc3'));
  assert.ok(!/Trading on c3/.test(JSON.stringify(P)));
  assert.ok(!P.some(p => p.moves.includes('Bc4 Nb6')), 'no line plays 4...Nb6 any more');
  const reg = CD.buildRegistry({ key: 's', side: 'b', P });
  const oldId = 'c-s-oldnb6'; assert.ok(!reg.cards.has(oldId));
  const now = Date.now(), today = '2026-12-16';
  const stale = { ...CD.learningCard({ today, now }), due: '2000-01-01' };
  const ids = CD.dueIds(reg, { [oldId]: stale }, { today, now: now + 9e9, pending: true });
  assert.deepEqual(ids, []);
});
