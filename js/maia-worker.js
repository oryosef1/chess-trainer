// Runs Maia-1 off the page's thread (js/human.js). Messages: { id, op: 'load' | 'probs', level, fens, legal, temperature, base } -> { id, probs? } or { id, error }.
import { loadMaia, moveProbs, nearestLevel } from './maia.js';
const nets = new Map();
const netFor = (level, base) => { const l = nearestLevel(level); if (!nets.has(l)) nets.set(l, loadMaia(l, { base }).catch(e => { nets.delete(l); throw e; })); return nets.get(l); };
self.onmessage = async e => {
  const { id, op, level, fens, legal, temperature, base } = e.data;
  try {
    const net = await netFor(level, base);
    self.postMessage(op === 'load' ? { id } : { id, probs: moveProbs(net, fens, legal, { temperature }) });
  } catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
};
