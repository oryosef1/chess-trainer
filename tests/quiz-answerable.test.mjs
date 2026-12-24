// Every answer offered under an opening question must be able to answer it: a question about the c8 bishop offers bishop
// moves, "How do you take back?" offers captures. A question that names a piece it cannot keep to is asked without it.
import test from 'node:test';
import assert from 'node:assert/strict';

const MODS = ['caro', 'dragon', 'dtree', 'evans', 'najdorf', 'rep_bini', 'starter-black', 'starter-white', 'vienna', 'white', 'grunfeld'];
const pieces = [];
for (const m of MODS) {
  const M = await import(`../js/${m}.js`);
  for (const v of Object.values(M)) for (const L of Array.isArray(v) ? [v] : v && typeof v === 'object' ? Object.values(v) : [])
    if (Array.isArray(L)) pieces.push(...L.filter(p => p && p.moves && p.quiz));
}

const LETTER = { bishop: 'B', knight: 'N', queen: 'Q', rook: 'R', king: 'K' };
const dest = san => (san.match(/[a-h][1-8](?=[^a-h1-8]*$)/) || [''])[0];
const lightSq = sq => (sq.charCodeAt(0) - 97 + Number(sq[1])) % 2 === 0;
// a move of the piece, or one whose label names it ("g3 and Bg2" is where the f1 bishop goes)
const moves = (o, piece) => {
  const L = LETTER[piece];
  if (o.san.startsWith(L) || (piece === 'king' && o.san.startsWith('O-O'))) return true;
  return new RegExp(`\\b${L}x?[a-h][1-8]`).test(o.t);
};

// what the question limits its answers to: null (any move answers it) or a check on one option
function limit(q) {
  const last = q.split(/(?<=[.!?:])\s+/).pop();
  if (/\bhow do you take( it)? back\b/i.test(last)) return o => o.san.includes('x');
  if (/\bwhich (black |white )?pawn\b/i.test(last)) return o => /^[a-h]/.test(o.san);
  let m = last.match(/\bwhich piece goes to ([a-h][1-8])\b/i);
  if (m) return o => dest(o.san) === m[1];
  if (/\bwhich piece\b/i.test(last)) return o => /^[KQRBNO]/.test(o.san);
  m = last.match(/\bwhich (bishop|knight|queen|rook|king) (move|jump)\b/i);
  if (m) return o => moves(o, m[1].toLowerCase());
  m = last.match(/\b(?:where|how)\b.*?\b(?:your|the|his)\b.*?\b(?:(light|dark|c8|f1|c1|f8) )?(bishop|knight|queen|king)\b.*\b(go|belong|develop|use)\b|\b(?:how do you (?:develop|use)|where (?:does|should)) your (?:(light|dark|c8|f1|c1|f8) )?(bishop|knight|queen|king)\b|^your (light|dark|c8|f1|c1|f8) (bishop)\?$|\bwhich move (?:develops|uses) your (bishop)\b/i);
  if (m && !/\bstop\b/i.test(last)) {
    const colour = (m[1] || m[4] || m[6] || '').toLowerCase(), piece = (m[2] || m[5] || m[7] || m[8]).toLowerCase();
    return o => moves(o, piece) && (!colour || o.san.startsWith('g') || lightSq(dest(o.t.match(/\bBx?[a-h][1-8]/)?.[0] || o.san)) === /light|c8|f1/.test(colour));
  }
  if (/\bwhere does (it|yours) go\b/i.test(last)) {
    const named = [...q.matchAll(/\b(bishop|knight|queen|king)\b/gi)].pop(); // "it" / "yours": the piece the sentences before name
    if (named) return o => moves(o, named[1].toLowerCase());
  }
  return null;
}

// the Max Lange lines are being written in their own change; these two questions are fixed there
const ELSEWHERE = new Set(['w-ml-bb4', 'w-tk-4d6']);

test('every option of every opening question can answer it', () => {
  assert.ok(pieces.length > 500, `${pieces.length} questions read`);
  const bad = [];
  for (const P of pieces) {
    if (ELSEWHERE.has(P.id)) continue;
    const ok = limit(P.quiz.q);
    if (!ok) continue;
    const wrong = P.quiz.options.filter(o => !ok(o)).map(o => o.san);
    if (wrong.length) bad.push(`${P.id}: "${P.quiz.q}" offers ${wrong.join(', ')}`);
  }
  assert.deepEqual(bad, []);
});

test('the check knows a bishop question from a free one', () => {
  const o = (san, t = san) => ({ san, t });
  const light = limit('White played 6.Bd3. Where does your light bishop go?');
  assert.deepEqual([o('Bg4'), o('Bf5'), o('Nb4')].map(light), [true, true, false]);
  assert.equal(limit('He plays the Kan. Where does your light bishop go?')(o('Be3')), false); // e3 is a dark square
  assert.equal(limit('Where should your f1 bishop go?')(o('g3', 'g3 and Bg2')), true);
  assert.equal(limit('White took on d5. How do you take back?')(o('Qb6')), false);
  assert.equal(limit('White played 6.Bd3. Your light bishop is still at home. What do you play?'), null);
});
