// "Position from a photo" off the main thread (docs/specs/2026-12-28-position-from-photo.md). A module worker: it
// imports only the pure modules and fetches the weight file itself, the first time it is needed. One message is one
// reading: { id, url, img: { data, width, height }, corners } -> { id, done } (how far), then { id, res } or
// { id, err } ('net' when the weight file could not be had).
import { readNet } from './photonet.js';
import { readPhoto } from './photoread.js';

let net = null;

async function answer(e) {
  const { id, url, img, corners } = e.data || {};
  try {
    if (!net) {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error('missing');
        net = readNet(await r.arrayBuffer());
      } catch (x) { self.postMessage({ id, err: 'net' }); return; }
    }
    const res = await readPhoto(net, img, { corners, pause: (done) => self.postMessage({ id, done }) });
    self.postMessage({ id, res });
  } catch (x) {
    self.postMessage({ id, err: String((x && x.message) || x) });
  }
}
if (typeof self !== 'undefined') self.onmessage = answer;   // (a test loads every module without a worker)
