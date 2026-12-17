// What the coach says before and after a change, on every event of both seed files (2026-12-17 audit of the 6-ply line repair, fix-pv):
// runs explain() over every classified event twice, side A and side B, each with its own code and its own seeds, and lists the events whose
// text changed into "beyond what you can be expected to see" / "not counted", out of it, or to a different material claim ("he wins ___",
// "you get only ___", "an even trade", "you are ___ down"). With --bc it also tells drill A and the lesson "The blunder check" on every
// blunder item (CT_BACKUP adds the backup's games) and lists every text that falls back to the amount words ("a rook's worth of material").
//   node tools/explain_diff.mjs                                   A: code at HEAD, seeds at 03daa20 (before the repair); B: this checkout
//   node tools/explain_diff.mjs --a-code 8de4c80 --a-seeds 03daa20 --b-code . --b-seeds .  [--bc] [--json out.json] [--all]
// A ref is a git commit (its js/, lib/ and seeds are read with git, into a temporary folder), or "." for this checkout.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {} };
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SEEDS = ['games-seed.json', 'games-seed-bi-p.json'];
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 30 });

// the code of a ref: a folder holding its js/ and lib/
function codeDir(ref) {
  if (ref === '.') return ROOT;
  const dir = mkdtempSync(join(tmpdir(), `ct-code-${ref.replace(/\W/g, '')}-`)), tar = join(dir, 'code.tar');
  git('archive', '-o', tar, ref, 'js', 'lib/chess.js'); // (through a file: lib/ holds the piece sets, too big for a pipe)
  execFileSync('tar', ['-xf', tar, '-C', dir]);
  return dir;
}
const seedsOf = ref => SEEDS.map(f => ({ f, games: JSON.parse(ref === '.' ? readFileSync(join(ROOT, 'data', f), 'utf8') : git('show', `${ref}:data/${f}`).toString()) }));
async function side(code, seeds) {
  const dir = codeDir(code), imp = m => import(pathToFileURL(join(dir, 'js', m)).href);
  const [core, ex, bc, bt] = await Promise.all([imp('core.js'), imp('explain.js'), imp('bc.js'), imp('bctext.js')]);
  return { code, seedsRef: seeds, core, ex, bc, T: bt.T, seeds: seedsOf(seeds) };
}

// the material claims of a text, normalised: what he wins, what you get for what, an even trade, how much you are down
export function claims(lines) {
  const out = [];
  for (const l of lines) {
    let m;
    if ((m = /In the end you get only (.+) for (.+)\.$/.exec(l))) out.push(`you get ${m[1]} for ${m[2]}`);
    else if ((m = /\bwins (?:him )?(.+?)(?: with the follow-up)?\.$/.exec(l))) out.push(`wins ${m[1]}`);
    if ((m = /you are (.+) down\.$/.exec(l))) out.push(`down ${m[1]}`);
    if (/is an even trade/.test(l)) out.push('even trade');
  }
  return out.sort();
}
// the value in pawns a claim says he wins ("a rook and a pawn for a knight" 3, "the exchange (a rook for a knight)" 2), null when it names none
const N = { a: 1, an: 1, your: 1, two: 2, three: 3, four: 4 }, V = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, piece: 3 };
const sideVal = s => s.split(/, | and /).reduce((a, w) => { const x = w.trim().split(' '); const k = V[x[x.length - 1].replace(/s$/, '')]; return a == null || !k ? null : a + (N[x[0]] || 1) * k; }, 0);
export function claimValue(c) {
  let m;
  if ((m = /^you get (.+) for (.+)$/.exec(c))) { const a = sideVal(m[1]), b = sideVal(m[2].replace(/^your /, '')); return a == null || b == null ? null : b - a; }
  if (!/^wins /.test(c)) return c === 'even trade' ? 0 : null;
  const w = c.slice(5);
  if ((m = /^the exchange/.exec(w))) return 2;
  if ((m = /^material worth (\d+) pawns$/.exec(w))) return +m[1];
  if (/^material worth a pawn$/.test(w)) return 1;
  if (/queen's worth/.test(w)) return 9;
  if (/rook's worth/.test(w)) return 5;
  if ((m = /^(.+) for (.+)$/.exec(w))) { const a = sideVal(m[1]), b = sideVal(m[2]); return a == null || b == null ? null : a - b; }
  return sideVal(w);
}
const BEYOND = /beyond what you can be expected to see|not counted against you/;
const AMOUNT = /worth of material/;

// every event of every seed game, explained: Map(key -> { kind, sev, text: [headline, ...lines], san })
function explainAll(S) {
  const out = new Map();
  for (const { f, games } of S.seeds) for (const g of games) {
    if (!g.ev || !g.ev.length) continue;
    let events; try { events = S.core.classifyGame(g).events; } catch (e) { continue; }
    for (const e of events) {
      let x; try { x = S.ex.explain(g, e); } catch (err) { x = { headline: 'ERROR ' + err.message, lines: [] }; }
      out.set(`${f}|${g.id}|${e.ply}`, { kind: e.kind, sev: e.sev, san: `${e.moveNo}${e.ply % 2 ? '...' : '.'}${e.san}`, text: [x.headline, ...x.lines] });
    }
  }
  return out;
}

// drill A and the lesson on every blunder item: { drill: rows after his reply, lesson: the lesson's answer text }. Side A may predate bcRows:
// then the old screens are rebuilt from its parts (the drill: reply, story, consequence; the lesson: reply and consequence only).
function bcAll(S, extra) {
  const out = new Map(), { bc, T, core, ex } = S;
  const games = [...S.seeds[0].games]; const have = new Set(games.map(g => g.id)); for (const g of extra) if (!have.has(g.id)) games.push(g);
  const cons = (g, it) => { const c = bc.bcConsequence(g, it); return !c ? [] : c.mate ? [T.leadsMate] : [T.wins(c.words || bc.amountWords(c.loss))]; };
  for (const g of games) {
    if (!g.ev || !g.ev.length) continue;
    let events; try { events = (g.cls && g.clsv === core.CLSV && g.cls.events) || core.classifyGame(g).events; } catch (e) { continue; }
    for (const it of bc.blunderPool([g], () => events)) {
      let drill, lesson;
      if (bc.bcRows) { const R = bc.bcRows(g, it); drill = R.rows; lesson = R.rows; }
      else {
        const fens = core.fensOf(g), fenAfter = fens[it.ply + 1], pv = g.ev[it.ply + 1].l[0].pv, cr = core.takenOf(fens[it.ply], g.uci[it.ply]);
        const lines = ex.narrate(fenAfter, pv, g.color, 16, cr).lines, mated = lines.some(l => /is checkmate\.$/.test(l));
        const story = lines.filter(l => !(mated && /^In the end (he wins|you get only)/.test(l))), F = bc.bcFacts(g, it);
        drill = [T.replyIs(F.replySan, F.label), ...story, ...(story.some(l => /checkmate\.$|^In the end (he wins|you get only)/.test(l)) ? [] : cons(g, it))];
        lesson = [T.replyIs(F.replySan, F.label), ...cons(g, it)];
      }
      out.set(it.id, { san: `${Math.floor(it.ply / 2) + 1}${it.ply % 2 ? '...' : '.'}${it.san}`, drill, lesson });
    }
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const A = await side(arg('--a-code', 'HEAD'), arg('--a-seeds', '03daa20')), B = await side(arg('--b-code', '.'), arg('--b-seeds', '.'));
  const ea = explainAll(A), eb = explainAll(B), rows = { beyondIn: [], beyondOut: [], claim: [], named: [], kind: [], other: [], onlyA: [], onlyB: [] };
  for (const [k, b] of eb) {
    const a = ea.get(k); if (!a) { rows.onlyB.push({ k, b }); continue; }
    const ta = a.text.join(' | '), tb = b.text.join(' | ');
    if (a.kind !== b.kind) rows.kind.push({ k, a, b });
    if (ta === tb) continue;
    const r = { k, a, b, ca: claims(a.text), cb: claims(b.text) };
    if (BEYOND.test(tb) && !BEYOND.test(ta)) rows.beyondIn.push(r);
    else if (BEYOND.test(ta) && !BEYOND.test(tb)) rows.beyondOut.push(r);
    else if (r.ca.join(';') !== r.cb.join(';')) (r.ca.map(claimValue).sort().join(';') === r.cb.map(claimValue).sort().join(';') && r.ca.length ? rows.named : rows.claim).push(r);
    else rows.other.push(r);
  }
  for (const [k, a] of ea) if (!eb.has(k)) rows.onlyA.push({ k, a });
  const show = (r) => `  ${r.k} ${(r.b || r.a).san} [${r.a ? r.a.kind : '-'} -> ${r.b ? r.b.kind : '-'}]\n    A: ${r.a ? r.a.text.slice(1).join(' | ') : ''}\n    B: ${r.b ? r.b.text.slice(1).join(' | ') : ''}`;
  console.log(`A: code ${A.code}, seeds ${A.seedsRef} (${ea.size} events)   B: code ${B.code}, seeds ${B.seedsRef} (${eb.size} events)`);
  console.log(`changed into "beyond / not counted": ${rows.beyondIn.length}; out of it: ${rows.beyondOut.length}; a different material claim: ${rows.claim.length}; the same amount named differently: ${rows.named.length}; other wording: ${rows.other.length}; kind changed: ${rows.kind.length}; only in A: ${rows.onlyA.length}; only in B: ${rows.onlyB.length}`);
  for (const [name, list] of [['INTO "beyond / not counted"', rows.beyondIn], ['OUT OF "beyond / not counted"', rows.beyondOut], ['A DIFFERENT MATERIAL CLAIM', rows.claim]]) {
    console.log(`\n== ${name} (${list.length})`); for (const r of list) console.log(show(r));
  }
  if (process.argv.includes('--all')) for (const [name, list] of [['THE SAME AMOUNT NAMED DIFFERENTLY', rows.named], ['OTHER WORDING', rows.other]]) { console.log(`\n== ${name} (${list.length})`); for (const r of list) console.log(show(r)); }
  const out = { explain: rows };
  if (process.argv.includes('--bc')) {
    const extra = process.env.CT_BACKUP ? JSON.parse(readFileSync(process.env.CT_BACKUP, 'utf8')).games : [];
    const ba = bcAll(A, extra), bb = bcAll(B, extra), amt = { a: [], b: [] };
    for (const [id, x] of ba) if (x.drill.concat(x.lesson).some(l => AMOUNT.test(l))) amt.a.push(id);
    for (const [id, x] of bb) if (x.drill.concat(x.lesson).some(l => AMOUNT.test(l))) amt.b.push(id);
    console.log(`\n== DRILL A AND THE LESSON: ${ba.size} blunder items in A, ${bb.size} in B; the amount words ("worth of material") in ${amt.a.length} of A, ${amt.b.length} of B`);
    for (const id of new Set([...amt.a, ...amt.b])) {
      const a = ba.get(id), b = bb.get(id);
      console.log(`  ${id} ${(b || a).san}\n    A drill:  ${a ? a.drill.join(' ') : '-'}\n    A lesson: ${a ? a.lesson.join(' ') : '-'}\n    B:        ${b ? b.drill.join(' ') : '-'}`);
    }
    out.bc = { a: Object.fromEntries(ba), b: Object.fromEntries(bb), amount: amt };
  }
  const j = arg('--json', null); if (j) { mkdirSync(join(j, '..'), { recursive: true }); writeFileSync(j, JSON.stringify(out, null, 1)); }
}
