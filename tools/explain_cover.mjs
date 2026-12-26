// Every sentence js/explain.js can produce, found by running it: for each move of each game (the 219 seed games, and any backup
// in CT_BACKUP) the explanation of every kind of mistake, the "why the better move works" lines and the refutation story.
// Keys are masked exactly as js/i18n.js masks them. Prints the ones with no Hebrew:
//   node tools/explain_cover.mjs            (seed games; CT_BACKUP=file.json adds a backup's games; --json for a JSON array)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {} };
const { mask, hasHebrew } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { fensOf, tacticOf } = await import('../js/core.js');
const { explain, explainBetter, narrate, _answerLine } = await import('../js/explain.js');

export const KINDS = ['hung', 'miscount', 'trade', 'ignored', 'tactic', 'missed', 'slip', 'endgame', 'deep'];

export function loadGames(extra = process.env.CT_BACKUP) {
  const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
  const games = [...read('../data/games-seed.json'), ...read('../data/games-seed-bi-p.json')];
  if (extra) { try { games.push(...JSON.parse(readFileSync(extra, 'utf8')).games); } catch (e) { /* no backup */ } }
  const all = games.filter(g => g.ev && g.san && g.uci);
  const n = Number(process.env.CT_GAMES || 0);
  return n ? all.filter((g, i) => i % Math.ceil(all.length / n) === 0) : all;
}

// -> Map(masked English -> one example sentence)
export function collect(games, { step = 1 } = {}) {
  const out = new Map();
  const add = s => { if (typeof s !== 'string' || !s.trim()) return; const t = mask(s.trim()).t; if (/[A-Za-z]{2}/.test(t) && !out.has(t)) out.set(t, s.trim()); };
  for (const g of games) {
    let fens; try { fens = fensOf(g); } catch (e) { continue; }
    const me = g.color;
    for (let i = 0; i < g.san.length; i += step) {
      const bef = g.ev[i], aft = g.ev[i + 1];
      if (!bef || !bef.l || !bef.l.length) continue;
      const best = bef.l[0].pv[0]; if (!best) continue;
      // 'hung' and 'ignored' only happen when his reply takes something (classifyGame decides the same way)
      let takes = false; try { takes = !!(aft && aft.l[0] && tacticOf(fens[i + 1], aft.l[0].pv[0], me).captured); } catch (err) { takes = false; }
      for (const kind of KINDS) for (const oppJustBlundered of [false, true]) {
        if ((kind === 'hung' || kind === 'ignored') && !takes) continue;
        const e = { ply: i, moveNo: Math.floor(i / 2) + 1, san: g.san[i], uci: g.uci[i], best, kind, oppJustBlundered, endgame: kind === 'endgame', spent: 4, clk: 125 };
        try {
          const x = explain(g, e);
          add(x.headline); x.lines.forEach(add); add(x.clock);
          const bw = explainBetter({ fenBefore: fens[i], best, betterLine: bef.l[0].pv, betterEval: bef.l[0], me, afterBadLine: aft && aft.l[0], punishFirst: aft && aft.l[0] ? aft.l[0].pv[0] : null, punishSan: x.punish[0], fenAfterBad: fens[i + 1] });
          bw.forEach(add);
          const bw2 = explainBetter({ fenBefore: fens[i], best, betterLine: bef.l[0].pv, betterEval: bef.l[0], me });
          bw2.forEach(add);
        } catch (err) { /* a position the explanation does not handle: not a sentence */ }
        if (oppJustBlundered) continue;
      }
      try {
        if (aft && aft.l[0]) { narrate(fens[i + 1], aft.l[0].pv, me).lines.forEach(add); add(_answerLine(fens[i + 1], aft.l[0].pv[0], me)); }
      } catch (err) { /* none */ }
    }
  }
  return out;
}

// "Better was X: it ..." has no key of its own: js/i18n.js reads it as the reason said after the move's name, so it is asked the same way
export const missing = map => [...map.entries()].filter(([t, ex]) => !HE[t] && !(/^Better was /.test(t) && hasHebrew(ex)));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const games = loadGames();
  const map = collect(games, { step: Number(process.env.CT_STEP || 1) });
  const miss = missing(map);
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(miss.map(([t, ex]) => ({ key: t, example: ex })), null, 1) + '\n');
  else { console.log(`${games.length} games, ${map.size} distinct sentences, ${miss.length} without Hebrew`); for (const [t, ex] of miss) console.log(t + '\n    e.g. ' + ex); }
}
