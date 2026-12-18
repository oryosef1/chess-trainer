// Runs Maia-1 off the page's thread (js/human.js). Messages: { id, op: 'load' | 'probs', level, fens, legal, temperature, base } -> { id, probs? } or { id, error }.
// A net that fails to load is forgotten and asked for again next time; at most 2 nets stay in memory (the least recently used goes).
import { loadMaia, moveProbs, nearestLevel } from './maia.js';
const MAX = 2;
const nets = new Map();
const netFor = (level, base) => {
  const l = nearestLevel(level), had = nets.get(l);
  if (had) { nets.delete(l); nets.set(l, had); return had; }
  const p = loadMaia(l, { base }).catch(e => { nets.delete(l); throw e; });
  nets.set(l, p);
  while (nets.size > MAX) nets.delete(nets.keys().next().value);
  return p;
};
self.onmessage = async e => {
  const { id, op, level, fens, legal, temperature, base } = e.data;
  try {
    const net = await netFor(level, base);
    self.postMessage(op === 'load' ? { id } : { id, probs: moveProbs(net, fens, legal, { temperature }) });
  } catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
};
