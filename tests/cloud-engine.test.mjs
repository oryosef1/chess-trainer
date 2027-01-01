// What reaches the engine from the cloud job (tools/sfnode.mjs, tools/cloud/game.mjs): positions only, made from the moves, and no search
// that can hang a worker. The engine here is a stand-in that notes every line it is sent, so no Stockfish is needed.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'ct-fake-sf-')), LOG = join(dir, 'log'), FAKE = join(dir, 'engine.mjs');
// answers the handshake; a search of a position with no queens is never answered, one with no rooks ends the engine
writeFileSync(FAKE, `#!${process.execPath}
import { appendFileSync } from 'node:fs';
let buf = '', fen = '';
process.stdin.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); appendFileSync(${JSON.stringify(LOG)}, l + '\\n');
  if (l === 'uci') console.log('uciok'); else if (l === 'isready') console.log('readyok'); else if (l.startsWith('position fen ')) fen = l.split(' ')[2];
  else if (l.startsWith('go')) { if (!/r/i.test(fen)) process.exit(1); if (/q/i.test(fen)) console.log('bestmove e2e4'); } else if (l === 'quit') process.exit(0); } });
`);
chmodSync(FAKE, 0o755); writeFileSync(LOG, '');
process.env.CT_STOCKFISH = FAKE;
const { uci } = await import('../tools/sfnode.mjs');
const { unpack, finishedGame } = await import('../tools/cloud/game.mjs');
const { fensOf } = await import('../js/core.js');
after(() => rmSync(dir, { recursive: true, force: true }));

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', EVIL = START + '\nsetoption name Debug Log File value x';
const sent = () => readFileSync(LOG, 'utf8');

test('only a position and moves reach the engine', async () => {
  const e = await uci('native', { limit: 10000 });
  try {
    for (const fen of [EVIL, START + '\r', 'startpos', START + ' moves e2e4', 'x; quit', '', null, [START]]) await assert.rejects(e.go(fen, 1), /not a position/, String(fen));
    await assert.rejects(e.go(START, 1, 1, { only: ['e2e4\nquit'] }), /not a search/);
    await assert.rejects(e.go(START, '1\nquit'), /not a search/);
    assert.doesNotMatch(sent(), /Debug Log|position fen x|startpos/);
    assert.equal((await e.go(START, 1)).bestmove, 'e2e4'); // (a refusal leaves the engine as it was)
    assert.equal((await e.go('4k3/8/8/3pP3/8/8/8/R2QK2r w Q d6 0 2', 1, 1, { only: ['e5d6'] })).bestmove, 'e2e4');
  } finally { e.quit(); }
});

test('a search that does not end, or an engine that stops, rejects in time', async () => {
  const stuck = await uci('native', { limit: 1500 }), t0 = Date.now();
  await assert.rejects(stuck.go('r3k3/8/8/8/8/8/8/R3K3 w - - 0 1', 1), /did not answer in time/);
  assert.ok(Date.now() - t0 < 8000);
  await assert.rejects(stuck.go(START, 1), /did not answer in time/); // (it was killed: nothing more is asked of it)
  const gone = await uci('native', { limit: 20000 }), t1 = Date.now();
  await assert.rejects(gone.go('4k3/8/8/8/8/8/8/Q3K3 w - - 0 1', 1), /the engine stopped/);
  assert.ok(Date.now() - t1 < 10000);
});

test('the positions of a stored game come from its moves, whatever the document says they are', async () => {
  const doc = { id: 'g', v: 1, color: 'w', san: ['e4', 'e5'], uci: ['e2e4', 'e7e5'], ev: [], _fens: [EVIL, EVIL, EVIL] };
  for (const g of [unpack(doc), unpack({ id: 'g', v: 1, __json: JSON.stringify(doc) })]) {
    assert.equal(g._fens, undefined);
    assert.equal(fensOf(g)[0], START);
  }
  const seen = [], lite = { go: async f => { seen.push(f); throw new Error('enough'); } };
  await assert.rejects(finishedGame(structuredClone(doc), { lite }, { deep: false }), /enough/);
  assert.deepEqual(seen, [START]);
});
