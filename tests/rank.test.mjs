// Ranks and sound packs (docs/specs/2026-12-17-looks.md, "Sounds and ranks"): level -> rank, every rank has its emblem, every pack has its five cues.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { rankOf, rankAt, nextRankLevel, RANK_IDS } from '../js/rank.js';
import { PACKS, FILE_PACKS, CUES, packFor, cueFile, SOUND_CHOICES } from '../js/sounds.js';
import { HE_RANK } from '../js/i18n-he-rank.js';

const here = f => new URL('../' + f, import.meta.url);

test('level -> rank for levels 1, 3, 4, 9, 18, 19, 40', () => {
  const want = { 1: ['pawn1', 'Pawn I'], 3: ['pawn3', 'Pawn III'], 4: ['knight1', 'Knight I'], 8: ['bishop2', 'Bishop II'], 9: ['bishop3', 'Bishop III'], 18: ['king3', 'King III'], 19: ['grandmaster', 'Grandmaster'], 40: ['grandmaster', 'Grandmaster'] };
  for (const [lv, [id, name]] of Object.entries(want)) { const r = rankOf(+lv); assert.equal(r.id, id, 'id of level ' + lv); assert.equal(r.name, name, 'name of level ' + lv); }
  assert.deepEqual(rankOf(9), { index: 8, rank: 2, tier: 3, id: 'bishop3', name: 'Bishop III' });
  assert.equal(rankOf(0).id, 'pawn1'); assert.equal(rankOf(NaN).id, 'pawn1');
  assert.equal(RANK_IDS.length, 19); assert.equal(rankAt(18).id, 'grandmaster');
  assert.equal(nextRankLevel(1), 2); assert.equal(nextRankLevel(8), 9); assert.equal(nextRankLevel(18), 19); assert.equal(nextRankLevel(19), 0); assert.equal(nextRankLevel(40), 0);
});

test('every rank id has its emblem file, and a Hebrew name', () => {
  const files = readdirSync(here('img/ranks')).filter(f => f.endsWith('.webp')).map(f => f.replace('.webp', '')).sort();
  assert.deepEqual(files, [...RANK_IDS].sort());
  for (let i = 0; i < 19; i++) { const n = rankAt(i).name; assert.ok(HE_RANK[n] && /[֐-׿]/.test(HE_RANK[n]), 'Hebrew for ' + n); }
  assert.equal(HE_RANK['Bishop II'], 'רץ II'); assert.equal(HE_RANK.Grandmaster, 'רב-אמן');
});

test('every pack has the five cues, Classic needs no file, the pack follows the look', () => {
  assert.deepEqual(CUES, ['move', 'capture', 'check', 'good', 'bad']);
  for (const p of FILE_PACKS) for (const c of CUES) { assert.ok(existsSync(here(cueFile(p, c))), cueFile(p, c)); assert.ok(readFileSync(here(cueFile(p, c))).subarray(0, 4).toString() === 'RIFF', cueFile(p, c) + ' is a WAV'); }
  assert.ok(PACKS.includes('classic') && !existsSync(here('sounds/classic')));
  assert.deepEqual(SOUND_CHOICES, ['look', 'club', 'arcade', 'study', 'classic']);
  for (const l of ['club', 'arcade', 'study', 'classic']) { assert.equal(packFor(undefined, l), l); assert.equal(packFor('look', l), l); }
  assert.equal(packFor('arcade', 'club'), 'arcade'); assert.equal(packFor('junk', 'club'), 'classic');
});

test('sw.js: the new files are in SHELL, the WAVs are cache-first in a cache kept across versions, not precached', () => {
  const sw = readFileSync(here('sw.js'), 'utf8'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  for (const f of ['./js/rank.js', './js/sounds.js', './js/i18n-he-rank.js', './css/rank.css', './img/ranks/pawn1.webp', './img/ranks/grandmaster.webp']) assert.ok(shell.includes(f), f);
  assert.ok(!/\.wav/.test(shell)); assert.match(sw, /cacheFirstSounds/); assert.match(sw, /k !== 'sounds-ct'/);
});
