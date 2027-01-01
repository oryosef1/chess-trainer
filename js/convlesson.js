// The steps of the lesson "Finishing a won game" (docs/specs/2026-12-16-converting.md), made from data/conv-lesson.json (tools/make_conv_lesson.py).
// Pure (no DOM): one block per idea, a plain sentence, then examples from his games: a find, then a show with the line. Idea 5 is short.
import { Chess } from '../lib/chess.js';
import { T } from './convtext.js';
import { CTRADES_STEPS } from './courses.js';
import { looseOf, looseFree } from './conv.js';

const uciOf = (fen, san) => { try { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion || ''); } catch (e) { return null; } };
const q = (qq, a, b, c, aw, bw, cw) => ({ t: 'pick', q: qq, options: [{ t: a, ok: true, why: aw }, { t: b, ok: false, why: bw }, { t: c, ok: false, why: cw }] });

// data = { examples: [{ key, idea, fen, me, moveNo, prev, punish, played, playedWin, accept: [{ san, win }], line: [san] }], simplify: [{ fen, me, accept: [san], why }] }
export function convLessonSteps(data, { simplifyHint = T.simplifyAsk, own = true } = {}) {
  const steps = [], ex = data.examples || [];
  for (let i = 1; i <= 5; i++) {
    steps.push({ t: 'show', title: T['ideaTitle' + i], text: [T['idea' + i + 'a'], T['idea' + i + 'b']] });
    if (i === 5) {
      steps.push({ ...CTRADES_STEPS[0], title: T.ideaTitle5 }, { ...CTRADES_STEPS[1] });
    }
    const list = ex.filter(e => e.idea === i);
    list.forEach((e, k) => {
      const best = e.accept[0], title = T.exTitle(k + 1, list.length);
      // the sentence about the idea: a loose piece is found on the board; the others are fixed sentences checked by tools/make_conv_lesson.py
      const lo = e.idea === 1 && e.prevUci ? looseOf(e.fen, e.prevUci, uciOf(e.fen, best.san)) : null;
      const note = lo ? (looseFree(lo) ? T.looseLine : T.looseLineHalf)(lo.piece, lo.square, lo.san, lo.net) : T.exNote[e.key];
      const why = [T.exBest(best.san, Math.round(best.win)), (own ? T.exPlayed : T.exPlayedReal)(e.played, Math.round(e.playedWin)), ...(e.refute && e.refute.length ? [T.exRefute(e.played, e.refute.join(' '))] : []), ...(note ? [note] : [])];
      const from = (own ? T.exFrom : T.exFromReal)(e.moveNo, e.me), c = T.choose[e.key];
      // where many moves pass, finding one teaches nothing: the safe one is picked against the tempting ones (the move of the game among them)
      if (c) steps.push({ t: 'pick', fen: e.fen, me: e.me, title, text: [from], q: c.q, chips: true, options: [{ t: best.san, san: best.san, ok: true, why: c.yes }, { t: e.played, san: e.played, ok: false, why: c.no }, { t: c.other, san: c.other, ok: false, why: c.otherWhy }] });
      else steps.push({ t: 'find', fen: e.fen, me: e.me, title, text: [from], ask: lo ? T.exFindPunish(e.prev) : T.exFind, // (a "punishment" is a real win: a recapture is only the best move)
        accept: e.accept.map(a => a.san), why: note ? [note] : [T.exBest(best.san, Math.round(best.win))], hint: T.exHint, hintSq: [] });
      steps.push({ t: 'show', fen: e.fen, me: e.me, title: T.exAfter, text: why, moves: e.line });
    });
    if (i === 5) for (const s of (data.simplify || []).slice(0, 3)) steps.push({ t: 'find', fen: s.fen, me: s.me, title: T.ideaTitle5, ask: T.simplifyAsk, accept: s.accept, why: [s.why], hint: simplifyHint, hintSq: [] });
  }
  steps.push(q(T.q1, T.q1a, T.q1b, T.q1c, T.q1a_why, T.q1b_why, T.q1c_why));
  steps.push(q(T.q2, T.q2a, T.q2b, T.q2c, T.q2a_why, T.q2b_why, T.q2c_why));
  steps.push(q(T.q3, T.q3a, T.q3b, T.q3c, T.q3a_why, T.q3b_why, T.q3c_why));
  steps.push({ t: 'sum', points: [T.sum1, T.sum2, T.sum3, T.sum4] });
  return steps;
}
