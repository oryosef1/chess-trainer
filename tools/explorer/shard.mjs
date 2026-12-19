// Pass 3 of the explorer build: merges the workers' partial aggregates, prunes, names the moves in SAN and writes the shards.
// A position is stored under cyrb53(posKey) (js/explorer.js computes the same); its shard is that number mod the shard count, so a lookup fetches one small file.
//   shard file  data/explorer/s<hex>.json = { "<cyrb53 in base 36>": [ [games1, games2, games3], [san, avgRating, w1,d1,l1, w2,d2,l2, w3,d3,l3], ... ] }   moves most played first
//   (w, d, l = white wins, draws, black wins, for the bands 1000-1400, 1400-1800, 1800-2300; "all" is their sum; avgRating = the games' mean of both players' ratings)
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from '../../lib/chess.js';
import { cyrb53, SQ } from './board.mjs';

export async function shard(work, out, o) {
  const t0 = Date.now(), pos = new Map();
  for (const f of readdirSync(work).filter(f => /^part-\d+\.tsv$/.test(f)).sort()) {
    for (const line of readFileSync(join(work, f), 'utf8').split('\n')) {
      if (!line) continue; const tab = line.indexOf('\t'), key = line.slice(0, tab); let e = pos.get(key); if (!e) pos.set(key, e = new Map());
      for (const mv of line.slice(tab + 1).split(';')) {
        const n = mv.split(',').map(Number), code = n[0]; let a = e.get(code);
        if (!a) e.set(code, a = new Float64Array(10)); for (let i = 0; i < 10; i++) a[i] += n[i + 1];
      }
    }
  }
  const total = a => { let s = 0; for (let i = 0; i < 9; i++) s += a[i]; return s; };
  let kept = 0, moves = 0, droppedPos = 0, droppedMoves = 0; const byShard = new Map(), ids = new Map(), keyShare = o.minshare || 0;
  for (const [key, e] of pos) {
    const all = [...e].map(([code, a]) => ({ code, a, n: total(a) })).sort((x, y) => y.n - x.n), tot = all.reduce((s, m) => s + m.n, 0);
    if (tot < o.minpos) { droppedPos++; continue; }
    const keep = all.length <= o.few ? all : all.filter(m => m.n >= o.minmove && m.n >= tot * keyShare);
    droppedMoves += all.length - keep.length; if (!keep.length) { droppedPos++; continue; }
    const bandTot = [0, 1, 2].map(b => all.reduce((x, m) => x + m.a[b * 3] + m.a[b * 3 + 1] + m.a[b * 3 + 2], 0)); // the games through the position per band, the rare moves left out below included
    const c = new Chess(key + ' - 0 1'), list = [bandTot];
    for (const m of keep) {
      const from = SQ(m.code & 63), to = SQ((m.code >> 6) & 63), pr = m.code >> 12, promotion = pr ? 'nbrq'[pr - 2] : undefined;
      let san; try { san = c.move({ from, to, promotion }).san; c.undo(); } catch (err) { // an en passant capture: the key has no en passant square
        try { const d = new Chess(key + ' ' + to + ' 0 1'); san = d.move({ from, to, promotion }).san; } catch (err2) { droppedMoves++; continue; } }
      list.push([san, Math.round(m.a[9] / m.n), ...[...m.a.slice(0, 9)]]);
    }
    if (list.length < 2) { droppedPos++; continue; }
    const h = cyrb53(key), id = h.toString(36), s = h % o.shards;
    if (ids.has(id)) throw new Error('hash collision ' + key + ' / ' + ids.get(id)); ids.set(id, key);
    let sh = byShard.get(s); if (!sh) byShard.set(s, sh = {}); sh[id] = list; kept++; moves += list.length - 1;
  }
  if (existsSync(out)) for (const f of readdirSync(out)) if (/^s[0-9a-f]+\.json$/.test(f)) rmSync(join(out, f));
  mkdirSync(out, { recursive: true });
  let bytes = 0, max = 0; const sizes = [];
  for (let s = 0; s < o.shards; s++) {
    const sh = byShard.get(s) || {}, text = JSON.stringify(sh); writeFileSync(join(out, 's' + s.toString(16).padStart(3, '0') + '.json'), text);
    bytes += text.length; max = Math.max(max, text.length); sizes.push(text.length);
  }
  sizes.sort((a, b) => a - b);
  const stats = { positions: kept, moves, shards: o.shards, bytes, maxShard: max, medianShard: sizes[sizes.length >> 1], droppedPositions: droppedPos, droppedMoves, seconds: Math.round((Date.now() - t0) / 1000) };
  // the manifest: where the numbers come from and how they were cut (workdir/source.json: month, file, bytes, sha256, listedGames; pass2.json: what the filters kept)
  const rd = f => { try { return JSON.parse(readFileSync(join(work, f), 'utf8')); } catch (e) { return null; } }, src = rd('source.json') || {}, p2 = rd('pass2.json') || {};
  const manifest = {
    v: 1, shards: o.shards, hash: 'cyrb53(posKey) -> base 36 id; shard = hash mod shards; file s<hex 3>.json', bands: [[1000, 1400], [1400, 1800], [1800, 2300]], month: src.month || null,
    source: { site: 'https://database.lichess.org/', file: src.file || null, bytes: src.bytes || null, sha256: src.sha256 || null, listedGames: src.listedGames || null },
    licence: 'CC0: the lichess.org open database is released under the Creative Commons CC0 licence; only counts per position and move are kept, no game and no player.',
    filters: { events: 'rated Blitz, Rapid, Classical (no bullet, no daily)', ratings: 'both players 1000-2300; band by the mean of the two', plies: 24, minPlies: 4, result: 'decisive or draw' },
    games: { seen: p2.seen || null, kept: p2.kept || null, kindOut: p2.kind || null, ratingOut: p2.elo || null, tooShort: p2.short || null },
    thresholds: { minPositionGames: o.minpos, minMoveGames: o.minmove, keepAllMovesIfAtMost: o.few, minMoveShare: keyShare, pass2MinSeen: p2.minseen || null },
    counts: { positions: kept, moves, droppedPositions: droppedPos, droppedMoves, bytes, maxShardBytes: max, medianShardBytes: sizes[sizes.length >> 1] },
    built: new Date().toISOString().slice(0, 10),
  };
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
  writeFileSync(join(work, 'shard-stats.json'), JSON.stringify({ ...stats, minpos: o.minpos, minmove: o.minmove, few: o.few, minshare: keyShare }, null, 1));
  console.log(JSON.stringify(stats));
}
