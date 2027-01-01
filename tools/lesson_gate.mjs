// The gate of docs/specs/2026-12-31-lesson-check.md: every position and question a lesson asks was read by a fresh reader, who said yes.
// The yes is kept in tests/fixtures/review/<set>.json with a hash of the item; a changed or new item has no matching hash, and
// tests/lessongate.test.mjs fails until it is read again.
//   node tools/lesson_gate.mjs                                    the sets and how far each is read
//   node tools/lesson_gate.mjs --sheet <set> [--todo] [--ids a,b] [--match regexp] [--sample N]     the reader's sheets
//   node tools/lesson_gate.mjs --stamp <set> <verdicts.json> [--by name]     write the reader's verdicts into the review file
// verdicts.json: { "by": "...", "items": { "<id>": { "ok": true, "h": "<hash on the sheet>", "note": "" } } }  (or an array of { id, ok, h, note })
// A set of hand-made items needs a yes for each. A machine-made set (`sample`) needs one yes for the file as it is now ("*"), given after
// reading `sample` random rows with at most 1 in 15 poor; a sampled row read as poor must be gone.
// A set named in NOT_READ only warns. The aim is an empty list: take a set out of it once its review file is complete.
import { easyThrGame, easyThrItem, thrFacts } from '../js/threat.js';
import { convLessonSteps } from '../js/convlesson.js';
import { nullMoveFen } from '../js/core.js';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { Chess } from '../lib/chess.js';
import { loadStore, key } from './swap_check.mjs';
import { COURSES, CTRADES_STEPS } from '../js/courses.js';
import { LESSONS, CONCEPT_ASK } from '../js/lessons.js';
import { ENDGAMES } from '../js/endgames.js';
import { LESSONS as ROOK_LESSONS, CARD_WHY } from '../js/rookcdata.js';
import { T as BC } from '../js/bctext.js';
import { T as THR, typeSays } from '../js/thrtext.js';
import { T as SWAP } from '../js/swaptext.js';
import { T as CONV } from '../js/convtext.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const REVIEW_DIR = path.join(ROOT, 'tests', 'fixtures', 'review');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

// ---- the hash
const canon = v => Array.isArray(v) ? `[${v.map(x => canon(x === undefined ? null : x)).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`
    : JSON.stringify(v);
export const itemHash = item => createHash('sha256').update(canon(item)).digest('hex').slice(0, 16);
const short = s => createHash('sha256').update(String(s)).digest('hex').slice(0, 8);

// ---- moves for the sheets
const moveOf = (c, m) => (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m) ? c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }) : c.move(m));
const sans = (fen, moves) => (moves || []).map(m => { try { return moveOf(new Chess(fen), m).san; } catch (e) { return `${m}(?)`; } });
const lineSan = (fen, moves) => {
  const c = new Chess(fen), out = [];
  for (const m of moves || []) { try { out.push(moveOf(c, m).san); } catch (e) { out.push(`${m}(?)`); break; } }
  return out.join(' ');
};
const fenAfter = (fen, moves) => { const c = new Chess(fen); for (const m of moves) moveOf(c, m); return c.fen(); };

// the board from the solver's side, in letters (capitals are White)
export function board(fen, side) {
  const rows = fen.split(' ')[0].split('/').map(r => [...r].flatMap(ch => (+ch ? Array(+ch).fill('.') : [ch])));
  const flip = side === 'b', ranks = rows.map((r, i) => [8 - i, flip ? [...r].reverse() : r]);
  if (flip) ranks.reverse();
  const files = flip ? 'h g f e d c b a' : 'a b c d e f g h';
  return [`    ${files}`, ...ranks.map(([n, r]) => `  ${n} ${r.join(' ')}`)].join('\n');
}

// ---- the sets. An entry: { id, item, lesson, fen, side, ask, answers, why, more: [lines] }; `item` is what is hashed (the data as it is).
const demoLine = (fen, moves, notes) => { const san = lineSan(fen, moves).split(' '); return [`line: ${san.join(' ')}`, ...(notes || []).map((n, k) => n && `  after ${san[k]}: ${n}`).filter(Boolean)]; };
const course = (id, name, intro, steps) => steps.map((s, i) => ({
  id: `${id}:${i}`, item: i === 0 && intro ? { ...s, intro } : s, // (the lesson's opening claim is read and hashed with its first step)
  lesson: `${name}. ${intro}`, fen: s.fen, side: s.me,
  ask: s.ask || s.q || s.title || (s.t === 'sum' ? 'Remember' : ''),
  answers: s.accept ? s.accept : s.options ? s.options.map(o => `${o.ok ? '[right] ' : '[wrong] '}${o.t}`) : [],
  why: [].concat(s.why || [], s.text || [], s.points || []),
  more: [`step: ${s.t}${s.exact ? ' (tablebase position: only the stored move counts)' : ''}`,
    ...Object.entries(s.wrong || {}).map(([m, t]) => `if he plays ${m}: ${t}`),
    ...(s.options || []).map(o => `after "${o.t}": ${[].concat(o.why).join(' ')}`),
    ...(s.hint ? [`hint: ${s.hint}`] : []), ...(s.moves ? demoLine(s.fen, s.moves, s.notes) : []),
    ...(s.own ? [`his-opening wording: ${JSON.stringify(s.own.say)}`] : [])],
}));
const courses = () => [...COURSES.flatMap(c => course(c.id, c.name, c.intro, c.steps)), ...course('ctrades', 'Finishing a won game', '', CTRADES_STEPS)];

const fenId = (p, fen) => `${p}-${short(fen)}`;
const threat = () => read('lessons2.json').threat.map(x => ({
  id: fenId('t', x.fen), item: x, lesson: 'What does he want? Before every move, ask what he would play if it were his move: that is his threat. Then deal with it.',
  fen: x.fen, side: x.me, ask: `Step 1 (board with him to move): what would he play? Step 2: he threatens ${x.threatSan}. Stop it, or do something stronger.`,
  answers: [`threat: ${sans(x.nullFen, x.threat).join(', ')}`, `defence: ${sans(x.fen, x.defend).join(', ')}`], why: [],
  more: [`his threat line: ${x.threatLine}`, `defence line: ${x.defendLine}`],
}));

const convLesson = () => {
  const d = read('conv-lesson.json');
  return [
    ...d.examples.map(x => {
      const c = CONV.choose[x.key], q = convLessonSteps({ examples: [x] }).find(s => s.fen === x.fen && s.t !== 'show'); // the question the app asks
      return {
        id: `ex-${x.key}`, item: c ? { ...x, choose: c } : x, lesson: `Finishing a won game. ${CONV['idea' + x.idea + 'a']} ${CONV['idea' + x.idea + 'b']}`, fen: x.fen, side: x.me,
        ask: c ? q.q : q.ask, answers: c ? q.options.map(o => `${o.ok ? '[right]' : '[wrong]'} ${o.t}: ${o.why}`) : x.accept.map(a => `${a.san} (${a.win}% to win)`),
        why: c ? [] : q.why, more: [`line: ${x.line.join(' ')}`, `in the game: ${x.played} (${x.playedWin}%) ${(x.refute || []).join(' ')}`],
      };
    }),
    ...d.simplify.slice(0, 3).map(x => ({
      id: `s-${x.id}`, item: x, lesson: `Finishing a won game, idea "simplify". ${CONV.idea5a} ${CONV.idea5b}`, fen: x.fen, side: x.me, ask: CONV.simplifyAsk,
      answers: x.accept, why: [x.why], more: [], // (the lesson takes the first three: js/convlesson.js)
    })),
  ];
};

const trades = () => read('trades.json').map(x => ({
  id: x.id, item: x, lesson: 'Trade or keep? Before you trade the last pieces, look at the pawn ending.', fen: x.fen, side: x.fen.split(' ')[1],
  ask: `${x.tradeSan} trades off the last pieces. Is the pawn ending good for you?`, answers: [x.yes ? 'Yes, trade' : 'No, keep them'],
  why: x.later ? [`Not yet: if you trade now, the pawn ending is only as above. ${x.altSan} is much stronger.`] : [], more: [`after the trade: ${x.tradeEval} centipawns for the solver; line: ${x.tradeLine.join(' ')}`, `the other move ${x.altSan}: ${x.altEval}; line: ${x.altLine.join(' ')}`, `pawns, solver minus him: ${x.pawnDiff}`],
}));

// (positions marked `off` are never asked: js/conv.js rookNext)
const rookend = () => read('rookend.json').filter(x => !x.off).map(x => ({
  id: fenId('r', x.fen), item: x, lesson: 'Real rook endings: win the won ones, hold the drawn ones against the full engine.', fen: x.fen, side: x.me,
  ask: x.goal === 'draw' ? 'Hold the draw.' : 'Win it (or keep the win).', answers: [], why: [], more: [`goal: ${x.goal}; source: ${x.src}${x.title ? `, ${x.title}` : ''}; stored eval ${x.cp}`],
}));

const endgames = () => ENDGAMES.flatMap(L => [
  { id: `${L.id}:idea`, item: { name: L.name, idea: L.idea, hint: L.hint, marks: L.marks, demo: L.demo }, lesson: L.name, fen: L.demo.fen, side: L.demo.fen.split(' ')[1],
    ask: 'The idea and the example line', answers: [], why: L.idea, more: [`hint: ${L.hint}`, `marked: ${(L.marks || []).join(' ')}`, ...demoLine(L.demo.fen, L.demo.moves.split(' '), L.demo.notes)] },
  ...L.positions.map((p, k) => ({ id: `${L.id}:p${k}`, item: { lesson: L.id, ...p }, lesson: `${L.name}. ${L.idea.join(' ')}`, fen: p.fen, side: p.color || 'w', ask: p.task,
    answers: [], why: [], more: [`played out against the engine; goal: ${JSON.stringify(p.goal)}`] })),
]);

const rookc = () => ROOK_LESSONS.flatMap(L => [
  { id: `${L.id}:idea`, item: { name: L.name, rule: L.rule, take: L.take, hint: L.hint, idea: L.idea, task: L.task, bar: L.bar }, lesson: `Rook endgames: ${L.name}`,
    ask: 'The idea', answers: [], why: L.idea, more: [L.rule, L.take, `hint: ${L.hint}`, L.task].filter(Boolean) },
  ...L.demos.map((d, k) => ({ id: `${L.id}:demo${k}`, item: d, lesson: `Rook endgames: ${L.name}`, fen: d.fen, side: d.me, ask: d.title || 'Example line', answers: [], why: [],
    more: [`verdict: ${d.verdict}`, ...demoLine(d.fen, d.moves.split(' '), d.notes), ...(d.marks ? [`marked: ${d.marks.join(' ')}`] : [])] })),
  ...L.practice.map((p, k) => {
    const why = CARD_WHY[p.fen];
    return { id: p.card ? `${L.id}:${short(p.fen)}` : `${L.id}:p${k}`, item: why ? { ...p, why } : p, lesson: `Rook endgames: ${L.name}. ${L.rule || ''}`, fen: p.fen, side: p.me,
      ask: p.card ? `Find the move that keeps the ${p.loss ? 'result' : 'position'} (in the game: ${p.played}).` : p.verdict === 'win' ? 'Win it.' : 'Hold the draw.',
      answers: p.ok ? sans(p.fen, p.ok) : [], why: why ? Object.values(why) : [], more: p.goal ? [`goal: ${JSON.stringify(p.goal)}`] : [] };
  }),
]);

const STRUCTS = ['sicilian', 'iqp', 'caro', 'chain', 'sicblack', 'carlsbad']; // (js/struct.js)
const struct = () => STRUCTS.flatMap(sid => {
  const d = read(`struct-${sid}.json`), out = [];
  d.day1.steps.forEach((s, i) => out.push({ id: `${sid}:day1:${i}`, item: s, lesson: `Structure of the week (${sid}), day 1: the shape and the plans`, fen: s.fen, side: s.me || s.fen?.split(' ')[1],
    ask: s.ask || s.q || s.title || '', answers: s.accept || (s.options || []).map(o => `${o.ok ? '[right] ' : '[wrong] '}${o.t}`), why: [].concat(s.text || [], s.why || []),
    more: [`step: ${s.t}`, ...(s.options || []).map(o => `after "${o.t}": ${[].concat(o.why).join(' ')}`), ...(s.moves ? [`shown line: ${[].concat(s.moves).join(' ')}`] : [])] }));
  for (const [day, games] of Object.entries(d.games)) games.forEach((g, n) => {
    for (const m of g.moments) {
      const c = new Chess(); for (let i = 0; i < m.ply; i++) c.move(g.san[i]);
      out.push({ id: `${sid}:${day}:${n}:${m.ply}`, item: { ...m, game: `${g.w}-${g.b}-${g.year}` }, lesson: `Structure of the week (${sid}), ${day}: guess the master's move. ${g.plan || ''}`, fen: c.fen(), side: c.turn(),
        ask: `${g.w} vs ${g.b}, ${g.year}: what did the master play?`, answers: [`master: ${m.san}`, `accepted: ${sans(c.fen(), m.accept).join(', ')}`], why: [m.note], more: [] });
    }
  });
  d.day4.forEach((x, i) => out.push({ id: `${sid}:day4:${i}`, item: x, lesson: `Structure of the week (${sid}), day 4: which plan fits?`, fen: x.fen, side: x.fen.split(' ')[1], ask: x.note,
    answers: [`moves: ${x.accept.join(', ')}`], why: [x.why], more: ['(In the app he first picks one of the three plans, then plays the move. A good move that is not listed is called good, never wrong.)', ...x.plans.map(p => `${p.ok ? '[right]' : '[wrong]'} ${p.t} (${p.move}) ${p.why}${p.line ? ` line: ${p.line.join(' ')}` : ''}`)] }));
  for (const day of ['day5', 'day6']) {
    const x = d[day];
    out.push({ id: `${sid}:${day}`, item: x, lesson: `Structure of the week (${sid}), ${day}: play it out`, fen: x.fen, side: x.me, ask: `${x.text} Goal: ${x.goalText}`, answers: [], why: [],
      more: [`goal: ${JSON.stringify(x.goal)}`, `line: ${x.line.join(' ')}`, x.src] });
  }
  d.check.forEach(x => out.push({ id: `${sid}:check:${x.key}`, item: x, lesson: `Structure of the week (${sid}), day 7: the check`, fen: x.fen, side: x.fen.split(' ')[1], ask: x.ask || x.q || 'Find the move.',
    answers: x.accept || (x.options || []).map(o => `${o.ok ? '[right] ' : '[wrong] '}${o.t}`), why: [].concat(x.why || []), more: (x.options || []).map(o => `after "${o.t}": ${[].concat(o.why).join(' ')}`) }));
  return out;
});

const models = () => read('models.json').filter(g => !g.off).flatMap(g => {
  const key = `${g.kind}:${g.w}-${g.b}-${g.year}`, c = new Chess(), at = new Map(g.moments.map(m => [m.ply, m])), title = `${g.w} vs ${g.b}, ${g.year}`;
  const out = [{ id: `${key}:intro`, item: { intro: g.intro, outro: g.outro, introFacts: g.introFacts }, lesson: `Master game (${g.kind}): ${title}`, ask: 'Intro and ending', answers: [], why: [].concat(g.intro || [], g.outro || []), more: [`moves: ${g.san.join(' ')}`, `result ${g.result}`] }];
  g.san.forEach((san, ply) => {
    const m = at.get(ply);
    if (m) out.push({ id: `${key}:${ply}`, item: m, lesson: `Master game (${g.kind}): ${title}. ${g.intro || ''}`, fen: c.fen(), side: c.turn(), ask: m.ask || (m.accept ? 'What did the master play?' : 'Shown, not asked'),
      answers: m.accept ? [`master: ${m.san || san}`, `accepted: ${sans(c.fen(), m.accept).join(', ')}`] : [`played: ${san}`], why: [m.note], more: [] });
    c.move(san);
  });
  return out;
});

// The fixed words of the four lessons built from his games (their positions are made live; js/app.js bcCourse, thrCourse, swapCourse,
// finishCourse): the ideas, the questions and the summary.
const quizzes = () => [['bc', 'The blunder check', BC], ['thr', 'His threats', THR], ['swap', 'Count the swap', SWAP], ['conv', 'Finishing a won game', CONV]].flatMap(([p, name, T]) => {
  const pick = re => Object.fromEntries(Object.entries(T).filter(([k, v]) => re.test(k) && typeof v !== 'function'));
  const groups = { ideas: pick(/^idea(Title)?\d*[a-z]?$/), q1: pick(/^q1([abc](_why)?)?$/), q2: pick(/^q2([abc](_why)?)?$/), q3: pick(/^q3([abc](_why)?)?$/), sum: pick(/^sum\d$/) };
  if (p === 'conv') groups.notes = T.exNote || {};
  return Object.entries(groups).filter(([, v]) => Object.keys(v).length).map(([g, v]) => ({
    id: `${p}:${g}`, item: v, lesson: name, ask: v[g] || g, answers: v[g] ? [`[right] ${v[g + 'a']}`, `[wrong] ${v[g + 'b']}`, `[wrong] ${v[g + 'c']}`] : [],
    why: v[g] ? ['a', 'b', 'c'].map(o => `after ${o}: ${v[`${g}${o}_why`]}`) : Object.entries(v).map(([k, t]) => `${k}: ${t}`), more: [],
  }));
});

const positional = () => read('positional.json').map(x => {
  const L = LESSONS.find(l => l.concept === x.concept);
  return { id: x.id, item: x, lesson: L ? `${L.name}. ${L.idea.join(' ')}` : x.concept, fen: x.fen, side: x.color, ask: CONCEPT_ASK[x.concept] || 'Find the best move.',
    answers: [`best: ${x.bestSan}`, `accepted: ${sans(x.fen, x.accept).join(', ')}`], why: [x.why], more: [] };
});

// machine-made sets: the rows as they are, shown with what the question is made of
const pz = (file, lesson, ask, row) => () => read(file).items.map(r => ({ item: r, lesson, ask, why: [], more: [], answers: [], ...row(r) }));
const punRow = r => {
  const [id, fen, two, rating, kind, lines] = r, [mistake, pun] = two.split(' '), after = fenAfter(fen, [mistake]);
  return { id, fen: after, side: after.split(' ')[1], answers: [sans(after, [pun])[0]], more: [`he just played ${sans(fen, [mistake])[0]}`, `engine (move, win %): ${lines.map(([u, w]) => `${sans(after, [u])[0]} ${w}`).join(', ')}`, `rating ${rating}, kind ${kind}`] };
};
// the position the player sees is the one after his move; the answer is what js/threat.js makes of the stored lines
const thrRow = x => {
  const g = easyThrGame(x), it = easyThrItem(g, x), after = fenAfter(x.fen, [x.m]);
  const ans = !it ? 'NOT SHOWN: the lines no longer give an item' : it.kind === 'none' ? `nothing (it looks like he threatens ${sans(nullMoveFen(after), [it.tempt])[0]}, but it wins nothing)` : `${sans(nullMoveFen(after), [it.move])[0]} (worth ${it.cost}, ${it.type || 'threat'}${it.mate ? ', mate' : ''})`;
  const why = it && it.kind !== 'none' ? typeSays(thrFacts(g, it)) : [];
  return { id: x.id, fen: after, side: after.split(' ')[1], answers: [ans], why, more: [`he just played ${g.san[0]}`, `kind ${x.k}, level ${x.level}`, `eval for White now: ${x.ev[0] === 'm' ? 'mate ' : ''}${x.ev[1]}`, `if you pass (eval for White, line): ${x.nm.slice(0, 3).map(l => l.join(' ')).join(' | ')}`] };
};
// (the engine's lines behind a swap row, for the reader: tools/swap_engine.json)
let swapStore = null;
const swapLines = x => {
  const f = (swapStore ||= loadStore())[key(x.fen, x.uci)]; if (!f) return [];
  const c = new Chess(x.fen); c.move({ from: x.uci.slice(0, 2), to: x.uci.slice(2, 4), promotion: x.uci[4] || 'q' });
  return [`best move here: ${sans(x.fen, [f.b[0][0]])[0]}`, `after the capture: ${sans(c.fen(), f.a[2].slice(0, 1))[0] || ''} is his best reply`];
};
const swapRow = x => ({ id: String(x.n), fen: x.fen, side: x.fen.split(' ')[1], answers: [x.net < 0 ? 'No: the capture loses' : x.net > 0 ? 'Yes: it wins' : 'Even'],
  more: [`capture ${sans(x.fen, [x.uci])[0]}, net ${x.net} points`, ...swapLines(x)] });

// the puzzles the lessons show (data/lesson-pz.json), each with its line as the data has it now
const puzzles = () => {
  const rows = new Map(['puzzles', 'puzzles-low', 'puzzles-high'].flatMap(f => read(`${f}.json`)).map(r => [r[0], r]));
  return Object.entries(read('lesson-pz.json')).flatMap(([theme, list]) => {
    const L = LESSONS.find(l => l.theme === theme);
    return [['a', 1], ['b', 2]].flatMap(([k, at]) => list[k].split(' ').filter(Boolean).map(id => {
      const [, fen, moves, rating] = rows.get(id), [first, ...line] = moves.split(' '), after = fenAfter(fen, [first]);
      return { id: `${theme}:${id}`, item: [at, id === list.ex, fen, moves], lesson: `${L.name}. ${L.idea.join(' ')}`, fen: after, side: after.split(' ')[1], ask: 'Find the best move.',
        answers: [lineSan(after, line)], why: [], more: [`rating ${rating}; the motif at the solver's move ${at}${id === list.ex ? '; the worked example' : ''}`] };
    }));
  });
};

export const SETS = [
  { id: 'courses', what: 'js/courses.js: the step lessons', items: courses },
  { id: 'positional', what: 'data/positional.json: the positional and pawn-structure lessons', items: positional },
  { id: 'threat', what: 'data/lessons2.json threat: "What does he want?"', items: threat,
    note: 'A move not listed is not marked wrong for that: the app searches it, and takes it when it is within 7 win % of the first listed one.' },
  { id: 'conv-lesson', what: 'data/conv-lesson.json: "Finishing a won game"', items: convLesson },
  { id: 'quizzes', what: 'js/*text.js: the fixed words of the lessons built from his games', items: quizzes },
  { id: 'endgames', what: 'js/endgames.js: the endgame lessons', items: endgames },
  { id: 'rookc', what: 'js/rookcdata.js, js/rookccards.js: the rook-ending course', items: rookc },
  { id: 'rookend', what: 'data/rookend.json: real rook endings', items: rookend },
  { id: 'trades', what: 'data/trades.json: "Trade or keep?"', items: trades },
  { id: 'struct', what: 'data/struct-*.json: Structure of the week', items: struct },
  { id: 'models', what: 'data/models.json: master games with questions', items: models },
  { id: 'puzzles', what: 'data/lesson-pz.json: the puzzles of the lessons', sample: 100, items: puzzles },
  { id: 'swaps', what: 'data/swaps.json: count the swap', sample: 30, items: () => read('swaps.json').items.map(r => ({ item: r, lesson: 'Count the swap: take, or keep?', ask: 'Is the capture good?', why: [], more: [], ...swapRow(r) })) },
  { id: 'easy-swap', what: 'data/easy-swap.json: count the swap, for a beginner', sample: 30, items: pz('easy-swap.json', 'Count the swap: take, or keep?', 'Is the capture good?', x => ({ id: String(x.n), fen: x.fen, side: x.fen.split(' ')[1], answers: [x.net > 0 ? 'Yes: it wins' : x.net < 0 ? 'No: it loses' : 'Even'], more: [`capture ${sans(x.fen, [x.uci])[0]}, net ${x.net} points`, ...swapLines(x)] })) },
  { id: 'easy-punish', what: 'data/easy-punish.json: punish his mistake, for a beginner', sample: 30, items: pz('easy-punish.json', 'Punish his mistake', 'He has just made a mistake: punish it.', punRow) },
  { id: 'conv-pz', what: 'data/conv-pz.json: punish his mistake, from puzzles', sample: 30, items: pz('conv-pz.json', 'Punish his mistake', 'He has just made a mistake: punish it.', punRow) },
  { id: 'easy-threats', what: 'data/easy-threats.json: his threats, for a beginner', sample: 30, items: pz('easy-threats.json', 'His threats', 'What does he threaten? Then deal with it.', thrRow) },
];

// Sets whose review file is not complete yet: the test warns instead of failing.
export const NOT_READ = new Set(['swaps', 'easy-swap']);

export const reviewFile = id => path.join(REVIEW_DIR, `${id}.json`);
export const reviewOf = id => (fs.existsSync(reviewFile(id)) ? JSON.parse(fs.readFileSync(reviewFile(id), 'utf8')) : {});
const fileHash = items => itemHash(items.map(x => x.item));
export const MAX_POOR = n => Math.floor(n / 15);

// -> the reasons this set may not be shown as it is ([] = all read)
export function problems(set, items = set.items(), review = reviewOf(set.id)) {
  const out = [];
  if (set.sample) {
    const all = review['*'];
    if (!all) out.push('*: no sample was read');
    else if (all.h !== fileHash(items)) out.push('*: the file changed since its sample was read');
    else if (!all.ok) out.push(`*: the sample was read as poor: ${all.note || ''}`);
    else if ((all.sample || []).length < Math.min(set.sample, items.length)) out.push('*: the sample is too small');
    for (const x of items) { const r = review[x.id]; if (r && !r.ok && r.h === itemHash(x.item)) out.push(`${x.id}: read as not right and still there: ${r.note || ''}`); }
    return out;
  }
  for (const x of items) {
    const r = review[x.id];
    if (!r) out.push(`${x.id}: not read`);
    else if (r.h !== itemHash(x.item)) out.push(`${x.id}: changed since it was read`);
    else if (!r.ok) out.push(`${x.id}: read as not right: ${r.note || ''}`);
    else if (!r.by) out.push(`${x.id}: no reader named`);
  }
  return out;
}

// the rows a reader of a machine-made set gets: the same for the same file
export const sampleOf = (items, n) => { const h = fileHash(items); return [...items].sort((a, b) => short(h + a.id).localeCompare(short(h + b.id))).slice(0, n); };

export function sheet(set, { ids = null, todo = false, match = null, sample = 0 } = {}) {
  const all = set.items(), review = reviewOf(set.id);
  let items = set.sample || sample ? sampleOf(all, sample || set.sample) : all;
  if (ids) items = all.filter(x => ids.includes(x.id));
  if (match) items = items.filter(x => new RegExp(match).test(x.id));
  if (todo && !set.sample) items = items.filter(x => !review[x.id] || review[x.id].h !== itemHash(x.item) || !review[x.id].ok);
  const head = [`SET ${set.id}: ${set.what}`, `${items.length} of ${all.length} items${set.sample && !ids ? ` (a random sample; the file is read as poor if more than ${MAX_POOR(items.length)} are)` : ''}`,
    'For each: would a 1500 player who solved this have learned this lesson? Is the question clear, is every sentence true on the board?', ...(set.note ? [set.note] : []), ''];
  return head.concat(items.map(x => [
    `===== ${x.id}  [${itemHash(x.item)}]`, `Lesson: ${x.lesson}`,
    ...(x.fen ? [board(x.fen, x.side), `${(x.fen.split(' ')[1] === 'w' ? 'White' : 'Black')} to move. You are ${x.side === 'b' ? 'Black' : 'White'}. FEN ${x.fen}`] : []),
    ...(x.ask ? [`Question: ${x.ask}`] : []), ...(x.answers?.length ? [`Answers: ${x.answers.join(' | ')}`] : []),
    ...(x.why?.filter(Boolean).length ? [`Explanation: ${x.why.filter(Boolean).join(' ')}`] : []), ...(x.more || []).filter(Boolean), '',
  ].join('\n'))).join('\n');
}

export function stamp(set, verdicts, by) {
  const items = set.items(), at = new Map(items.map(x => [x.id, x])), review = reviewOf(set.id);
  const list = Array.isArray(verdicts) ? verdicts : Array.isArray(verdicts.items) ? verdicts.items : Object.entries(verdicts.items || verdicts).filter(([k]) => k !== 'by').map(([id, v]) => ({ id, ...(typeof v === 'object' ? v : { ok: v }) }));
  const who = by || verdicts.by;
  if (!who) throw new Error('name the reader: --by <name>, or "by" in the verdicts');
  for (const v of list) {
    const x = at.get(v.id);
    if (!x) throw new Error(`${set.id}: no item ${v.id}`);
    const h = itemHash(x.item);
    if (v.h && v.h !== h) throw new Error(`${set.id} ${v.id}: the item changed since its sheet was printed; read it again`);
    if (typeof v.ok !== 'boolean') throw new Error(`${set.id} ${v.id}: ok must be true or false`);
    review[v.id] = { h, ok: v.ok, by: who, note: v.note || '' };
  }
  if (set.sample) {
    const want = sampleOf(items, set.sample).map(x => x.id), have = new Set(list.map(v => v.id)), missing = want.filter(id => !have.has(id));
    if (missing.length) throw new Error(`${set.id}: the sample is not all read, missing ${missing.join(', ')}`);
    const poor = list.filter(v => want.includes(v.id) && !v.ok);
    review['*'] = { h: fileHash(items), ok: poor.length <= MAX_POOR(want.length), by: who, note: poor.length ? `${poor.length} of ${want.length} poor` : '', sample: want };
  }
  for (const k of Object.keys(review)) if (k !== '*' && !at.has(k)) delete review[k]; // (items that are gone)
  fs.mkdirSync(REVIEW_DIR, { recursive: true });
  fs.writeFileSync(reviewFile(set.id), JSON.stringify(Object.fromEntries(Object.entries(review).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + '\n');
  return problems(set, items, review);
}

// ---- the command
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), opt = n => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : null; };
  const setOf = id => { const s = SETS.find(x => x.id === id); if (!s) { console.error(`no set "${id}": ${SETS.map(x => x.id).join(', ')}`); process.exit(1); } return s; };
  if (args[0] === '--sheet') {
    console.log(sheet(setOf(args[1]), { ids: opt('ids')?.split(','), todo: args.includes('--todo'), match: opt('match'), sample: +opt('sample') || 0 }));
  } else if (args[0] === '--stamp') {
    const left = stamp(setOf(args[1]), JSON.parse(fs.readFileSync(args[2], 'utf8')), opt('by'));
    console.log(left.length ? `${left.length} still open:\n  ${left.join('\n  ')}` : `${args[1]}: all read${NOT_READ.has(args[1]) ? ' (take it out of NOT_READ in tools/lesson_gate.mjs)' : ''}`);
  } else {
    for (const s of SETS) { const items = s.items(), left = problems(s, items); console.log(`${s.id.padEnd(13)} ${String(items.length).padStart(4)} items  ${s.sample ? (left.length ? 'sample not read' : 'sample read') : `${items.length - left.length} read`}${NOT_READ.has(s.id) ? '  (not read yet: warns only)' : ''}`); }
  }
}
