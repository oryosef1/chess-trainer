// What a stored document must look like before the app builds on it. One damaged document (a bug, a cut-off write, a hand edit) must never block the
// account: what is good in it is used, and nothing of the rest is lost. A document that cannot be used, or a map of cards with a bad entry, stays in
// the database as it is (js/store.js never writes or deletes it); a wrong part of a game or a review, and a wrong settings field, move to `setAside` in
// the same document. Only what would break the app is refused: a field the app does not read, and one that is missing, are fine. Pure: no DOM, no store.
const obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const str = v => typeof v === 'string';
const num = v => typeof v === 'number' && Number.isFinite(v);
const arr = Array.isArray;
const strs = v => arr(v) && v.every(str);
const no = v => v === undefined || v === null;
const NOTHING = { doc: null, bad: true };
// d[k] moves into d.setAside (one already there under that name stays too), with `left` in its place
const move = (d, k, left) => {
  const aside = obj(d.setAside) ? d.setAside : (d.setAside = {}), value = d[k];
  let as = k;
  for (let n = 2; as in aside && JSON.stringify(aside[as]) !== JSON.stringify(value); n++) as = `${k}~${n}`;
  aside[as] = value;
  if (left === undefined) delete d[k]; else d[k] = left;
};

// `kept` (own(), below) joins what was set aside before: a map damaged again keeps its earlier entries, and two of one name stand side by side
export function addAside(before, kept) {
  const out = obj(before) ? { ...before } : {};
  const put = (m, k, v) => { let as = k; for (let n = 2; as in m && JSON.stringify(m[as]) !== JSON.stringify(v); n++) as = `${k}~${n}`; m[as] = v; };
  for (const [k, v] of Object.entries(obj(kept) ? kept : {})) {
    if (obj(v) && obj(out[k])) { const m = { ...out[k] }; for (const [key, e] of Object.entries(v)) put(m, key, e); out[k] = m; }
    else put(out, k, v);
  }
  return out;
}

/* ---- games ---- */
const FEN = /^([pnbrqkPNBRQK1-8]+\/){7}[pnbrqkPNBRQK1-8]+ [wb]( \S+){0,4}$/;
const evaluation = e => e === null || (obj(e) && (e.l === undefined || (arr(e.l) && e.l.every(x => obj(x) && (x.pv === undefined || arr(x.pv))))));
// parts the game can be shown without: a wrong one is set aside (`to`: what stands in its place)
const PARTS = [
  ['url opp tc eco term', str, ''], ['site labm', str], ['myElo oppElo anav', num], ['clk', arr, []], ['deep thr skf lab', obj], ['cls', v => obj(v) && arr(v.events)],
].flatMap(([names, ok, to]) => names.split(' ').map(k => [k, ok, to]));
function game(d, name) {
  if (d.id !== name || !strs(d.san) || !(no(d.uci) || strs(d.uci)) || !num(d.end) || (d.color !== 'w' && d.color !== 'b') || !(no(d.result) || str(d.result))
    || !(no(d.startFen) || d.startFen === '' || (str(d.startFen) && FEN.test(d.startFen)))
    || !(no(d.ev) ? d.pending : arr(d.ev) && d.ev.every(evaluation))) return NOTHING;
  let bad = false;
  delete d._fens; // (positions are worked out from the moves, never taken from storage)
  for (const [k, ok, to] of PARTS) {
    if (no(d[k]) || ok(d[k])) continue;
    bad = true;
    move(d, k, to);
    if (k === 'cls') delete d.clsv;
    if (k === 'skf') delete d.skfv;
    if (k === 'lab') delete d.labv;
  }
  return { doc: d, bad };
}

/* ---- reviews ---- */
function review(d, name) {
  if (d.id !== name) return NOTHING;
  let bad = false;
  if (!no(d.flags) && !obj(d.flags)) { move(d, 'flags', {}); bad = true; }
  for (const k of ['seen', 'right']) if (!no(d[k]) && !arr(d[k])) { move(d, k); bad = true; }
  return { doc: d, bad };
}

/* ---- the deck: review items, opening cards, his own opening changes, what an opening started over had ---- */
const TEXT = 'kind due fen piece pid lesson gameId lastUci his tree opp'.split(' ');
const MOVES = 'line book'.split(' '); // (a text or a list of moves)
const NUMBERS = 'step reps lapses last learnedAt ply wt'.split(' ');
function item(d, name) {
  if (d.id !== name || TEXT.some(k => !no(d[k]) && !str(d[k])) || MOVES.some(k => !no(d[k]) && !str(d[k]) && !arr(d[k])) || NUMBERS.some(k => !no(d[k]) && !num(d[k]))
    || !(no(d.best) || arr(d.best)) || !(no(d.mine) || str(d.mine))) return NOTHING;
  return { doc: d, bad: false };
}
export const goodCard = c => obj(c) && (no(c.due) || str(c.due)) && ['S', 'D', 'reps', 'lapses', 'learnedAt', 'last'].every(k => no(c[k]) || num(c[k]));
function cards(d, name) {
  if (d.id !== name || !obj(d.cards) || !(no(d.tree) || str(d.tree))) return NOTHING;
  let bad = false;
  for (const [k, c] of Object.entries(d.cards)) if (!goodCard(c)) { delete d.cards[k]; bad = true; }
  return { doc: d, bad, ...(bad ? { protect: true } : {}) }; // (a card map is written whole: over this one, never)
}
// his own openings are merged entry by entry in a transaction that keeps what the server has (js/own.js mergeOwn): a bad entry is left out of what
// is used, and what was there is handed back (`kept`) for the write to keep beside the rest
const OWN_MAPS = { own: 'lines ans acc keep picks', ownnote: 'notes', ownseen: 'checks', fixchk: 'checks', fixlog: 'fixes said' };
function own(d, name) {
  if (d.id !== name) return NOTHING;
  const kept = {};
  for (const k of OWN_MAPS[d.kind].split(' ')) {
    if (no(d[k])) continue;
    if (!obj(d[k])) { kept[k] = d[k]; d[k] = {}; continue; }
    for (const [key, e] of Object.entries(d[k])) if (!obj(e) || (k === 'lines' && !no(e.m) && !str(e.m))) { (kept[k] ||= {})[key] = e; delete d[k][key]; }
  }
  if (!no(d.base) && !obj(d.base)) { kept.base = d.base; delete d.base; }
  const bad = Object.keys(kept).length > 0;
  return { doc: d, bad, ...(bad ? { kept } : {}) };
}
function undo(d, name) {
  if (d.id !== name || !str(d.json)) return NOTHING;
  try { const v = JSON.parse(d.json); return obj(v) && obj(v.cards) && arr(v.items) ? { doc: d, bad: false } : NOTHING; } catch (e) { return NOTHING; }
}
function deck(d, name) {
  if (/^cards-/.test(name)) return cards(d, name);
  if (OWN_MAPS[d.kind]) return own(d, name);
  if (d.kind === 'opundo') return undo(d, name);
  return item(d, name);
}

// one stored document, unpacked, of the collection `coll`, stored under `name` -> { doc: what can be used of it (null: nothing), bad: something in it
// is wrong, protect: the stored one must not be written over (also when doc is null) }. The document is changed in place: it is the caller's own.
export function checkDoc(coll, name, d) {
  if (!obj(d)) return NOTHING;
  return coll === 'games' ? game(d, String(name)) : coll === 'reviews' ? review(d, String(name)) : coll === 'deck' ? deck(d, String(name)) : { doc: d, bad: false };
}

/* ---- the settings ---- */
const optional = (v, ok) => no(v) || ok(v);
const objects = v => arr(v) && v.every(obj);
const numbers = v => obj(v) && Object.values(v).every(num);
const rating = v => obj(v) && optional(v.rating, num) && optional(v.games, num) && optional(v.seen, arr);
const FIELDS = [
  ['calcDrill cardsAt coach coachPrefs convDrill convFail convOk daily devices devs focus fp fpRow fpSeen fpDay fzRight gambits hist learnDays lessonAt liCur models opReset otbDel pace prepOff refMigLog rep rookc rush see struct swapDrill thrDrill thrLog vision weekGoal skillWeek', obj],
  ['bcNoTempt bossBeaten caroFlag converted convBad egGames fzFixed learnFirst punIds roastSeen rookDone seenFeat wuSeen', arr],
  ['dayHours startedAt madeAt movedIn epoch deckAt itemsAt selfRating coachWindow coachWeak newMoves', num],
  ['ccUser liUser source mainSite games', str],
  ['acks dels', numbers],
  ['puz calc', rating],
  ['xp', v => obj(v) && optional(v.total, num) && optional(v.today, num)],
  ['spar', v => obj(v) && optional(v.lines, obj) && optional(v.log, arr)],
  ['slow', v => obj(v) && optional(v.days, obj)],
].flatMap(([names, ok]) => names.split(' ').map(k => [k, ok]));
// lists of entries: a bad entry leaves the others
const LISTS = 'preps scouts persons lookLog roastLog skillWeeks skillLog'.split(' ');
// The settings with each field of a wrong kind moved into `setAside`.
// -> { doc: the settings (a new object when something moved), bad }
export function checkMeta(m) {
  if (!obj(m)) return NOTHING;
  let out = m;
  const take = (k, left) => {
    if (out === m) out = { ...m, setAside: obj(m.setAside) ? { ...m.setAside } : {} };
    move(out, k, left);
  };
  for (const [k, ok] of FIELDS) if (!no(m[k]) && !ok(m[k])) take(k);
  for (const k of LISTS) if (!no(m[k]) && !objects(m[k])) take(k, arr(m[k]) ? m[k].filter(obj) : undefined);
  return { doc: out, bad: out !== m };
}

/* ---- the account's list of profiles ---- */
// -> { list: the profiles that can be used, aside: what was left out (null: nothing) }
export function checkProfiles(list) {
  if (no(list)) return { list: [], aside: null };
  if (!arr(list)) return { list: [], aside: list };
  const ok = p => obj(p) && str(p.id) && str(p.name), left = list.filter(p => !ok(p));
  return { list: list.filter(ok), aside: left.length ? left : null };
}
