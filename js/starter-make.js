// The shape of a starter piece (the same as a piece of js/caro.js, js/white.js: see the header of js/caro.js), written short.
//   quiz: { before, q, mark, fine?, ok: [text, why], bad: [[san, text, why], ...] }   plan: { text, q, a: [right answer, wrong, wrong] }
// The right option is first (answer 0): the app shuffles the options when it asks.
export function piece({ id, group, name, req = [], moves, from, why, quiz, plan, trap }) {
  const { before, q, mark = [], fine, ok, bad } = quiz;
  const out = {
    id, name, requires: req, moves, from, why,
    quiz: { before, q, mark, options: [{ san: before, t: ok[0], why: ok[1] }, ...bad.map(([san, t, w]) => ({ san, t, why: w }))], answer: 0, ...(fine ? { fine } : {}) },
    plan: { text: plan.text, q: plan.q, options: plan.a, answer: 0 },
    group,
  };
  if (trap) out.trap = trap;
  return out;
}
