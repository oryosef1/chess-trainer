// Which puzzles are right, and which each lesson may show. Puts together the detectors (tools/puzzle_themes.mjs: is the puzzle about the
// lesson?) and the engine's say (tools/puzzle_engine.mjs: is it right, and is there one answer?).
//   node tools/puzzle_lessons.mjs --work DIR          report, and DIR/deep.json (to search deeper) and DIR/null.json ("what if he passed")
//   node tools/puzzle_lessons.mjs --work DIR --write  write data/lesson-pz.json and take the wrong puzzles out of the data files
// DIR holds engine.jsonl, deep.jsonl and null.jsonl. DIR/wrong.json keeps every puzzle ever found wrong (they are gone from data/ after a
// --write, so it is the record of them).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Chess } from '../lib/chess.js';
import { winW } from '../js/core.js';
import { read, detect, detectIn, backRankIdea, openingKind, likeness, lastLook } from './puzzle_themes.mjs';
import { LESSONS } from '../js/lessons.js';
import { puzzleRows } from './puzzle_engine.mjs';

const root = new URL('../', import.meta.url);
export const FILES = ['puzzles', 'puzzles-low', 'puzzles-high'];
export const PER_LESSON = 400;
// themes whose detector reads the board alone well enough to look at every puzzle, not only those Lichess tagged (few tagged ones pass)
const ALL_ROWS = ['opening', 'interference', 'defensiveMove', 'quietMove', 'intermezzo', 'operaMate', 'pillsburysMate'];
export const MATE_THEMES = ['backRankMate', 'smotheredMate', 'anastasiaMate', 'arabianMate', 'hookMate', 'bodenMate', 'doubleBishopMate', 'dovetailMate', 'pillsburysMate', 'operaMate'];
// the lesson's worked example, picked by reading (motif at the first move, four plies at most)
export const EXAMPLES = {
  fork: 'reTIb', pin: 'XKWEk', skewer: 'yBtTa', discoveredAttack: 'lCrGp', doubleCheck: 'wL1ZD', hangingPiece: 'lVeNS', capturingDefender: 'lPAhl', deflection: 'EGOHZ', attraction: 'pelxC', intermezzo: 'l1SIZ', trappedPiece: 'Xipnm', xRayAttack: 'IQvKL', clearance: '8UOUp', interference: 'rcswL', quietMove: 'mZWWI', backRankMate: 'TRLW1', smotheredMate: 'ls6gb', anastasiaMate: 'zvgCL', arabianMate: 'RWFqT', hookMate: 'J0f7N', bodenMate: 'bO86r', doubleBishopMate: 'ru8e5', dovetailMate: 'f5d07', kingsideAttack: 'zUN1S', opening: 'RyQFR', zugzwang: 'waU2l', exposedKing: 'IsVgf', defensiveMove: 'Qdy78', pillsburysMate: 'z67sg', advancedPawn: 'WYSSU', operaMate: 'K2cTA',
};

/* ---------- the engine's words ---------- */
export const win = s => (s[0] === 'm' ? (+s.slice(1) > 0 ? 100 : 0) : winW(+s.slice(1)));
const mateIn = s => (s[0] === 'm' && +s.slice(1) > 0 ? +s.slice(1) : 0);
const readLines = f => { const out = []; if (existsSync(f)) for (const l of readFileSync(f, 'utf8').split('\n')) if (l) { try { out.push(JSON.parse(l)); } catch (e) { /* a cut line */ } } return out; };

// Why a puzzle is wrong (it teaches a wrong answer, or its answer does not win or hold), or ''. p: the engine's solver moves.
// A second winning move is no fault here: the app judges any other move by the engine and accepts it (js/played.js).
export function wrongWhy(p, themes) {
  for (const [, s, , o] of p) {
    if (s === 'mate' || s === 'only' || s === '?') continue;
    if (win(o) - win(s) > 10) return 'another move is clearly better';
    if (mateIn(o) && mateIn(s) && mateIn(o) < mateIn(s) && /mateIn/.test(themes)) return 'a faster mate than the answer';
    if (win(s) < 35) return 'the answer does not win or hold';
  }
  return '';
}
// the last move of the answer leaves the solver no better than level
export const endsLevel = p => { const s = p[p.length - 1][1]; return s !== 'mate' && s !== 'only' && s !== '?' && win(s) < 60; };
export function doubtfulWhy(p) {
  for (const [, s, , o] of p) {
    if (s === 'mate' || s === 'only') continue;
    if (s === '?') return true;
    if (win(o) - win(s) > 4 || win(s) < 55) return true;
  }
  return false;
}

// Is there one answer, up to and with the motif's move? -> '' | why not | 'deeper' is told by `edge`
export function unique(theme, row, p, at) {
  const line = row[2].split(' '), mateTheme = MATE_THEMES.includes(theme);
  for (const rec of p) {
    const [ply, s, ...rest] = rec;
    if (ply > 2 * at) break;
    if (s === 'only') continue;
    if (s === '?') return 'not searched';
    if (s === 'mate') { // the other mating moves
      if (!rest.length) continue;
      if (!mateTheme) return 'another move mates';
      for (const u of rest) { const l = line.slice(0, ply + 1); l.push(u); if (!detectIn(theme, read([row[0], row[1], l.join(' '), row[3], row[4]]))) return 'another mate, without the pattern'; }
      continue;
    }
    const [, o] = rest, ws = win(s), wo = win(o);
    // a defence: nothing else holds (the answer only holds), or nothing else keeps the win (the answer wins)
    if (theme === 'defensiveMove') { if (!(ws >= 40 && ws - wo >= 25 && wo < (ws >= 70 ? 60 : 35))) return 'more than one defence'; continue; }
    if (ply === 0 && ws < 70) return 'does not win';
    if (mateTheme) { if (mateIn(o) && mateIn(s) && mateIn(o) <= mateIn(s)) return 'another mate as fast'; if (!mateIn(s) && wo >= 70) return 'a second move wins'; continue; }
    if (wo >= 70) return 'a second move wins';
    if (ws - wo < 20) return 'the second move is nearly as good';
  }
  return '';
}

// the positions whose "what if he passed" the lesson needs: [id, ply]
export const needsPass = (theme, at) => (theme === 'defensiveMove' ? -1 : theme === 'zugzwang' ? 2 * at : null);
export function passOk(theme, p, at, r) {
  if (!r) return false;
  const s = p.find(x => x[0] === 2 * at)?.[1];
  const ws = !s || s === 'mate' ? 100 : s === 'only' ? 100 : win(s);
  if (theme === 'defensiveMove') return win(r.s) >= 70; // (his side after the solver passes: there is a real threat)
  return win(r.s) <= 65 && ws - win(r.s) >= 25;         // (the solver to move again: not winning without the zugzwang)
}

/* ---------- the pools ---------- */
const themesOf = () => LESSONS.filter(L => L.theme).map(L => L.theme);
export function detectAll(rows) {
  const out = {}; for (const t of themesOf()) out[t] = [];
  for (const row of rows.values()) {
    const tags = row[4].split(' '), matey = /mate/i.test(row[4]);
    if (tags.includes('veryLong')) continue;
    const want = themesOf().filter(t => tags.includes(t) || (ALL_ROWS.includes(t) && (!MATE_THEMES.includes(t) || matey)));
    if (!want.length) continue;
    const A = read(row);
    for (const t of want) { const d = detectIn(t, A); if (d) out[t].push([row[0], d.at]); }
  }
  return out;
}

// A puzzle is in one lesson: its main motif, the first of these that takes it (also when that lesson is full: it is no other lesson's then). The named mates and the rare motifs first, the wide ones (a loose piece, an open
// king, an attack on the castled king) last.
export const ORDER = [...MATE_THEMES.filter(t => t !== 'backRankMate'), 'backRankMate', 'interference', 'defensiveMove', 'xRayAttack', 'capturingDefender',
  'deflection', 'quietMove', 'attraction', 'intermezzo', 'zugzwang', 'trappedPiece', 'clearance', 'doubleCheck', 'opening', 'skewer', 'pin', 'discoveredAttack',
  'fork', 'advancedPawn', 'hangingPiece', 'exposedKing', 'kingsideAttack'];
// a reader said no to these and no rule catches why: in no lesson (data/lesson-pz.json is read: tools/lesson_gate.mjs, set puzzles)
export const REFUSED = new Set([
  'TUvbD', // reads as a counter-pin that wins a bishop, not a defence
  'vAam1', // the point is back-rank pressure, not the pin
  'fe3tL', // a battery and a discovered check, no quiet move
  'pSgxo', // a back-rank pin, nothing is lured
]);
// a lesson holds few puzzles that look the same (likeness says how many), and the quiet moves only a few with a back-rank idea
export const BACK_RANK_QUIET = 5;
// spread over the ratings: at most PER_LESSON, taken in turn from each band; in a band the motif at the first move first, then the main set
// (the one every player has), then short lines
const band = r => Math.max(0, Math.min(8, Math.floor((r - 600) / 200)));
const hash = s => createHash('sha1').update(s).digest('hex').slice(0, 8);
export function choose(cands, rows, main, per = PER_LESSON, { theme = '', seen = new Map() } = {}) {
  const bands = Array.from({ length: 9 }, () => []);
  for (const c of cands) bands[band(rows.get(c[0])[3])].push(c);
  const key = ([id, at]) => `${at}${main.has(id) ? 0 : 1}${String(rows.get(id)[2].split(' ').length).padStart(2, '0')}${hash(id)}`;
  for (const b of bands) b.sort((x, y) => key(x).localeCompare(key(y)));
  const out = [], fits = id => {
    const A = read(rows.get(id)), keys = likeness(A);
    if (theme === 'quietMove' && backRankIdea(A)) keys.push(['back rank', BACK_RANK_QUIET]);
    if (keys.some(([k, n]) => (seen.get(k) || 0) >= n)) return false;
    for (const [k] of keys) seen.set(k, (seen.get(k) || 0) + 1);
    return true;
  };
  for (let i = 0; out.length < per && bands.some(b => i < b.length); i++) for (const b of bands) if (i < b.length && out.length < per && fits(b[i][0])) out.push(b[i]);
  return out;
}
// "Tricks in the opening" is a mix (loose pieces, f7, pins, forks, mates): mates are at most half of it
export function chooseOpening(cands, rows, main, per = PER_LESSON) {
  const mate = c => openingKind(read(rows.get(c[0]))) === 'mate', seen = new Map();
  const other = choose(cands.filter(c => !mate(c)), rows, main, per, { seen });
  const mates = choose(cands.filter(mate), rows, main, Math.max(0, Math.min(other.length - 1, per / 2)), { seen }); // (- 1: the worked example may be a mate)
  return [...other.slice(0, per - mates.length), ...mates];
}

// Each lesson's list from what passed: one lesson a puzzle, in ORDER; a worked example is kept for its own lesson.
export function assign(passing, rows, main, eng, wrong = {}) {
  const lists = {}, used = new Set(Object.values(EXAMPLES));
  const order = [...ORDER.filter(t => passing[t]), ...Object.keys(passing).filter(t => !ORDER.includes(t))];
  for (const theme of order) {
    const hand = EXAMPLES[theme], hp = hand && eng.get(hand);
    const cands = passing[theme].filter(c => !used.has(c[0]) && c[0] !== hand);
    // the hand-picked example is listed when it passes, even if the spread would leave it out (or Lichess did not give it the tag)
    const isHand = !!hp && !wrong[hand] && needsPass(theme, 0) === null && detect(theme, rows.get(hand))?.at === 0 && !unique(theme, rows.get(hand), hp.p, 0);
    const held = isHand || passing[theme].some(c => c[0] === hand && !c[1]);
    const seen = new Map(); if (held) for (const [k] of likeness(read(rows.get(hand)))) seen.set(k, 1);
    const per = PER_LESSON - (held ? 1 : 0);
    const chosen = theme === 'opening' ? chooseOpening(cands, rows, main, per) : choose(cands, rows, main, per, { theme, seen });
    if (held) chosen.push([hand, 0]);
    for (const c of [...passing[theme], ...chosen]) used.add(c[0]);
    lists[theme] = chosen;
  }
  return Object.fromEntries(themesOf().filter(t => lists[t]).map(t => [t, lists[t]]));
}

async function main() {
  const work = process.argv[process.argv.indexOf('--work') + 1], write = process.argv.includes('--write');
  if (!process.argv.includes('--work')) throw new Error('--work DIR');
  const rows = puzzleRows();
  const main_ = new Set(JSON.parse(readFileSync(new URL('data/puzzles.json', root), 'utf8')).map(r => r[0]));
  const eng = new Map(), deep = new Set();
  for (const r of readLines(join(work, 'engine.jsonl'))) eng.set(r.id, r);
  for (const r of readLines(join(work, 'deep.jsonl'))) { eng.set(r.id, r); deep.add(r.id); }
  const pass = new Map(); for (const r of readLines(join(work, 'null.jsonl'))) pass.set(r.id + ' ' + r.ply, r.r);

  const wrongFile = join(work, 'wrong.json'), wrong = existsSync(wrongFile) ? JSON.parse(readFileSync(wrongFile, 'utf8')) : {};
  const toDeep = new Set(), toPass = new Map();
  let unseen = 0, first = 0;
  for (const [id, row] of rows) {
    const e = eng.get(id);
    if (!e) { unseen++; continue; }
    if (!deep.has(id)) { if (doubtfulWhy(e.p)) toDeep.add(id); }
    else { first++; const why = wrongWhy(e.p, row[4]); if (why) wrong[id] = why; else delete wrong[id]; }
  }

  const detected = detectAll(rows), passing = {}, report = [];
  for (const [theme, found] of Object.entries(detected)) {
    const why = {}, ok = [];
    for (const [id, at] of found) {
      const e = eng.get(id), row = rows.get(id), no = w => { why[w] = (why[w] || 0) + 1; };
      if (wrong[id]) { no('wrong'); continue; }
      if (REFUSED.has(id)) { no('refused by a reader'); continue; }
      if (!e) { no('not searched'); continue; }
      if (!deep.has(id) && toDeep.has(id)) { no('to search deeper'); continue; }
      const w = unique(theme, row, e.p, at);
      if (w) { // close to the line: looked at again, deeper, before it is left out or let in
        if (!deep.has(id) && e.p.some(([ply, s, , o]) => ply <= 2 * at && s[0] === 'c' && o && o[0] === 'c' && win(o) >= 55 && win(o) <= 80)) toDeep.add(id);
        no(w); continue;
      }
      const ply = needsPass(theme, at);
      if (ply !== null) {
        const k = id + ' ' + ply;
        if (!pass.has(k)) { toPass.set(k, [id, ply]); no('passing not searched'); continue; }
        if (!passOk(theme, e.p, at, pass.get(k))) { no(theme === 'zugzwang' ? 'no zugzwang' : 'no real threat'); continue; }
      }
      ok.push([id, at]);
    }
    passing[theme] = ok;
    report.push({ theme, found: found.length, pass: ok.length, why });
  }
  const lists = assign(passing, rows, main_, eng, wrong);
  // the last look takes out, and puts nothing in its place
  for (const [theme, chosen] of Object.entries(lists)) {
    lists[theme] = chosen.filter(([id]) => {
      const w = lastLook(theme, read(rows.get(id))) || (theme === 'advancedPawn' && endsLevel(eng.get(id).p) ? 'it ends in a draw' : '');
      if (w) { const why = report.find(r => r.theme === theme).why; why[w] = (why[w] || 0) + 1; }
      return !w;
    });
  }
  for (const r of report) { r.kept = lists[r.theme].length; r.first = lists[r.theme].filter(c => !c[1]).length; }
  for (const [theme, id] of Object.entries(EXAMPLES)) if (lists[theme] && !lists[theme].some(c => c[0] === id)) console.log('the worked example picked by hand is not in its list:', theme, id);

  writeFileSync(join(work, 'deep.json'), JSON.stringify([...toDeep]));
  writeFileSync(join(work, 'null.json'), JSON.stringify([...toPass.values()]));
  writeFileSync(wrongFile, JSON.stringify(wrong, null, 0));
  const counts = {}; for (const w of Object.values(wrong)) counts[w] = (counts[w] || 0) + 1;
  console.log(`puzzles ${rows.size}, not searched ${unseen}, to search deeper ${toDeep.size}, passing to search ${toPass.size}`);
  console.log('wrong', Object.keys(wrong).length, counts);
  for (const r of report) console.log(r.theme.padEnd(18), 'found', String(r.found).padStart(5), 'pass', String(r.pass).padStart(5), 'kept', String(r.kept).padStart(4), 'first', String(r.first).padStart(4), JSON.stringify(r.why));
  writeFileSync(join(work, 'lists.json'), JSON.stringify(lists));

  if (!write) return;
  // the lesson file: for each theme the ids with the motif at the first move (a), at the second (b), and the worked example (ex)
  const out = {};
  for (const [theme, chosen] of Object.entries(lists)) {
    const a = chosen.filter(c => !c[1]).map(c => c[0]).sort(), b = chosen.filter(c => c[1]).map(c => c[0]).sort();
    const short = a.filter(id => main_.has(id) && rows.get(id)[2].split(' ').length <= 5).sort((x, y) => rows.get(x)[3] - rows.get(y)[3] || x.localeCompare(y));
    const ex = a.includes(EXAMPLES[theme]) ? EXAMPLES[theme] : short[Math.min(3, short.length - 1)] || a[0];
    out[theme] = { ex, a: a.join(' '), b: b.join(' ') };
    if (!main_.has(ex)) out[theme].x = rows.get(ex); // (an example from the easier or harder set, which not every player loads: its row)
  }
  writeFileSync(new URL('data/lesson-pz.json', root), `{\n${Object.entries(out).map(([t, v]) => `"${t}":${JSON.stringify(v)}`).join(',\n')}\n}\n`);
  for (const f of FILES) {
    const url = new URL(`data/${f}.json`, root), text = readFileSync(url, 'utf8'), list = JSON.parse(text), kept = list.filter(r => !wrong[r[0]]);
    const lines = text.startsWith('[\n'); // (puzzles.json is a row a line: js/puzzles.js reads it in slices)
    if (kept.length !== list.length) writeFileSync(url, lines ? `[\n${kept.map(r => JSON.stringify(r)).join(',\n')}\n]\n` : JSON.stringify(kept));
    console.log(f, list.length, '->', kept.length);
  }
  // the drills that teach a puzzle's answer lose the wrong ones too; the others made from puzzle positions have their own answers: counted only
  for (const f of ['conv-pz', 'easy-punish', 'easy-threats']) {
    const url = new URL(`data/${f}.json`, root), file = JSON.parse(readFileSync(url, 'utf8')), idOf = x => (Array.isArray(x) ? x[0] : x.id);
    const kept = file.items.filter(x => !wrong[idOf(x)]);
    console.log(f, file.items.length, 'items,', file.items.length - kept.length, 'from a wrong puzzle');
    if (f !== 'easy-threats' && kept.length !== file.items.length) writeFileSync(url, `{"about":${JSON.stringify(file.about)},"items":[\n${kept.map(x => JSON.stringify(x)).join(',\n')}\n]}\n`);
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
