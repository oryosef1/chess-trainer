// The "Human" opponent: Maia-1 (js/maia.js) picks the move a player of that rating would make (docs/specs/2026-12-19-human-bot.md).
//   await humanProbs({ fens, level })        -> [{ uci, p }]   the legal moves with the chance a human of `level` plays each
//   await humanMove({ fens, level, rng })    -> uci            one sampled from them (the opening comes from the model itself)
// fens: the game's positions up to the one to move, oldest first (the network sees the last 8 boards). The nets load on first use (1.3 MB each,
// from models/maia1/, cached by the service worker) and run in a Web Worker where there is one, else on the page. At most 2 nets stay in memory.
// A net that cannot load (offline, no DecompressionStream) throws from humanProbs/humanMove and is tried again on the next call: the caller says so and
// plays something else for that move. Only a real worker crash (onerror) makes the page run the net itself from then on. humanRelease() lets all of it go.
import { Chess } from '../lib/chess.js';
import * as M from './maia.js';
export const HUMAN_LEVELS = M.LEVELS;
export const HUMAN_CHIPS = [1100, 1300, 1500, 1700, 1900];
// Sampling temperature of a game's replies: 1 is the human distribution as Maia learned it (best at predicting a move), but it plays every blunder players make and is
// weaker than the human opponents met at the same rating; 0.5 keeps what a human plays most and drops the long tail (docs/specs/2026-12-19-human-bot.md section 4).
export const HUMAN_T = 0.5;
export const MAX_NETS = 2;
export const humanKey = l => 'h' + M.nearestLevel(l);
export const isHuman = k => /^h\d{4}$/.test(k || '');
export const humanLevel = k => +String(k).slice(1);
export const legalUcis = fen => new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || ''));

let nets = new Map(); // level -> Promise<net>, least recently used first
let loader = null, worker = null, workerBad = false, seq = 0;
const waiting = new Map();
// tests and tools: how a net's bytes come (level -> Promise<Uint8Array of the unzipped .pb>)
export function setLoader(fn) { loader = fn; nets.clear(); workerBad = true; }
const baseUrl = () => new URL('../models/maia1/', import.meta.url).href;
export const netsInMemory = () => nets.size;
async function netFor(level) {
  const l = M.nearestLevel(level), had = nets.get(l);
  if (had) { nets.delete(l); nets.set(l, had); return had; } // most recently used goes last
  const p = (loader ? loader(l).then(M.parseNet) : M.loadMaia(l, { base: baseUrl() })).catch(e => { nets.delete(l); throw e; });
  nets.set(l, p);
  while (nets.size > MAX_NETS) nets.delete(nets.keys().next().value);
  return p;
}
function getWorker() {
  if (worker || workerBad || typeof Worker === 'undefined') return worker;
  try {
    const w = worker = new Worker(new URL('./maia-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = e => { const x = waiting.get(e.data.id); if (!x) return; waiting.delete(e.data.id); e.data.error ? x.reject(new Error(e.data.error)) : x.resolve(e.data); };
    w.onerror = () => { if (worker === w) { workerBad = true; worker = null; } for (const [, x] of waiting) x.reject(new Error('worker crashed')); waiting.clear(); }; // a crash: from now on on the page
  } catch (e) { workerBad = true; worker = null; }
  return worker;
}
const ask = (w, msg) => new Promise((resolve, reject) => { const id = ++seq; waiting.set(id, { resolve, reject }); w.postMessage({ id, ...msg, base: baseUrl() }); });
// start downloading a level's net (the chip was tapped); never throws
export function humanPreload(level) { const w = getWorker(); return (w ? ask(w, { op: 'load', level }) : netFor(level)).catch(() => null); }
export async function humanProbs({ fens, level, temperature = 1, legal = legalUcis(fens[fens.length - 1]) }) {
  if (!legal.length) return [];
  const w = getWorker();
  if (w) {
    try { return (await ask(w, { op: 'probs', fens, level, legal, temperature })).probs; } // a failed fetch rejects here and is tried again next time
    catch (e) { if (workerBad) return M.moveProbs(await netFor(level), fens, legal, { temperature }); throw e; } // the worker died meanwhile: this move on the page
  }
  return M.moveProbs(await netFor(level), fens, legal, { temperature });
}
export async function humanMove({ fens, level, rng = Math.random, temperature = HUMAN_T }) {
  const ps = await humanProbs({ fens, level, temperature });
  return ps.length ? M.sample(ps, rng) : null;
}
// leaving the screen (or Home): the worker and the nets go; a new game starts them again
export function humanRelease() {
  if (worker) { try { worker.terminate(); } catch (e) { /* gone */ } worker = null; }
  for (const [, x] of waiting) x.reject(new Error('released')); waiting.clear();
  nets = new Map();
}
export const humanActive = () => !!worker || nets.size > 0;
