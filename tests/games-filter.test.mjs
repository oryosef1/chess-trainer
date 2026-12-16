import test from 'node:test';
import assert from 'node:assert/strict';
import { wantGame } from '../js/core.js';

test('which games come in', () => {
  for (const tc of ['600', '900+10', '600+5', '1800']) { assert.ok(wantGame(tc, 'rapid'), tc); assert.ok(wantGame(tc, 'blitz'), tc); assert.ok(wantGame(tc), tc); }
  for (const tc of ['180', '180+2', '300', '300+3', '420']) { assert.ok(!wantGame(tc, 'rapid'), 'rapid ' + tc); assert.ok(wantGame(tc, 'blitz'), 'blitz ' + tc); }
  for (const tc of ['60', '60+1', '120+1', '30', '', '1/86400', undefined]) for (const m of ['rapid', 'blitz']) assert.ok(!wantGame(tc, m), `${m} ${tc}`);
});
