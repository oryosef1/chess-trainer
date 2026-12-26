// The part of Today that reads every game (its weak spots count the punish and swap drills' material): done a game at a time, so the page
// can do it in slices and stay alive. The lists are the ones punishPool, controlCandidates and swapCandidates give for all the games at once
// (tests/todaywork.test.mjs). Pure: no DOM, no store.
import { fensOf } from './core.js';
import { punishPool, controlCandidates } from './conv.js';
import { swapCandidates } from './swap.js';

// a generator: it yields between small steps and returns { punish, open, trouble, fine }. covered(g): games whose control candidates are not
// wanted (data/conv-ok.json has written theirs). each(g, i): what the page wants to do with every game on the way.
export function* poolSteps(games, eventsOf, { covered = () => false, each = null } = {}) {
  const punish = [], open = [], trouble = [], fine = [];
  for (let i = 0; i < games.length; i++) {
    const g = games[i];
    if (g.ev && g.ev.length && g.uci) { fensOf(g); yield; }
    if (each) { each(g, i); yield; }
    // a moment at a time: whether a punishment wins something real is played out on the board (js/punwin.js realPunish), some tens of ms each
    for (const e of eventsOf(g) || []) { for (const x of punishPool([g], () => [e])) punish.push(x); yield; }
    if (!covered(g)) for (const x of controlCandidates([g], eventsOf)) open.push(x);
    const c = swapCandidates([g], eventsOf);
    for (const x of c.trouble) trouble.push(x);
    for (const x of c.fine) fine.push(x);
    yield;
  }
  return { punish, open, trouble, fine };
}
