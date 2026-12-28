// The day's record (app.js daily()) on two devices whose dates differ: who replaces whose, and that it ends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mergeMeta } from '../js/merge.js';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const line = start => { const a = app.indexOf(start); assert.ok(a >= 0, start); return app.slice(a, app.indexOf('\n', a)); };
const source = [line('const addDays = '), app.slice(app.indexOf('const daysAhead'), app.indexOf('\n}\n', app.indexOf('function daily()')) + 3)].join('\n');

// one open page whose calendar says `date`, over a server holding one settings record
function page(server, date) {
  const S = { meta: structuredClone(server.meta) };
  const localDate = t => { if (t === undefined) return date; const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const daily = new Function('S', 'localDate', 'drillRatings', `${source}\nreturn daily;`)(S, localDate, () => ({}));
  let base = structuredClone(S.meta);
  return {
    S, daily,
    // hears the server, draws, saves what drawing changed
    turn() {
      S.meta = mergeMeta(base, S.meta, server.meta);
      base = structuredClone(server.meta);
      daily();
      if (JSON.stringify(S.meta) === JSON.stringify(server.meta)) return false;
      server.meta = structuredClone(S.meta); base = structuredClone(S.meta);
      return true;
    },
  };
}
const turns = (a, b) => { let writes = 0; for (let i = 0; i < 20; i++) writes += a.turn() + b.turn(); return writes; };

for (const far of ['2026-01-12', '2026-01-25']) {
  test(`a device dated ${far} beside one dated 2026-01-10: the writing ends, on one record, with the day's counts kept`, () => {
    const server = { meta: {} };
    const here = page(server, '2026-01-10');
    here.daily().puzzles = 7;
    server.meta = structuredClone(here.S.meta);
    const there = page(server, far);
    const writes = turns(there, here);
    assert.ok(writes <= 4, `${writes} writes`);
    assert.deepEqual(here.S.meta.daily, there.S.meta.daily);
    const m = server.meta, days = [m.daily, ...Object.entries(m.hist || {}).map(([date, x]) => ({ date, ...x }))];
    assert.equal(days.find(x => x.date === '2026-01-10').puzzles, 7);
    assert.equal(new Set(days.map(x => x.date)).size, days.length, 'no day twice');
  });
}

test('a record from a clock that was wrong is replaced, and a day ahead is counted on', () => {
  const server = { meta: { daily: { date: '2026-03-01', puzzles: 2 } } };
  const a = page(server, '2026-01-10');
  assert.equal(a.daily().date, '2026-01-10');
  assert.equal(a.S.meta.hist['2026-03-01'].puzzles, 2);
  const next = page({ meta: { daily: { date: '2026-01-11', puzzles: 3 } } }, '2026-01-10');
  assert.equal(next.daily().date, '2026-01-11');
  const past = page({ meta: { daily: { date: '2026-01-09', puzzles: 4 } } }, '2026-01-10');
  assert.equal(past.daily().date, '2026-01-10');
  assert.equal(past.S.meta.hist['2026-01-09'].puzzles, 4);
});
