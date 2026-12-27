// Where he is in a multi-step screen, so a reload (or the phone closing the tab) comes back to it. Kept on this device only, never in the synced
// data: one localStorage key per flow, `ctAt:<scope>:<flow>` = { id, step, at, ...small state }. It is thrown away a day after its last step,
// when the flow is finished (clear), and when its content is not the one it was saved for (id). Without storage nothing is kept.
export const KEY = 'ctAt:';
export const TTL_MS = 24 * 3600 * 1000;

// what a flow's content is: change the number of steps, a step or a position and the kept place no longer fits
export function contentId(parts) {
  const s = parts.join('\n');
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  return `${parts.length}.${h.toString(36)}`;
}

export function makeResume({ storage = () => localStorage, now = () => Date.now(), scope = () => '' } = {}) {
  const key = flow => `${KEY}${scope()}:${flow}`;
  const clear = flow => { try { storage().removeItem(key(flow)); } catch (e) { /* no storage */ } };
  const save = (flow, id, step, state = {}) => { try { storage().setItem(key(flow), JSON.stringify({ ...state, id, step, at: now() })); } catch (e) { /* no storage */ } };
  const load = (flow, id) => {
    try {
      const s = JSON.parse(storage().getItem(key(flow)) || 'null');
      if (!s) return null;
      if (s.id === id && now() - s.at < TTL_MS && Number.isInteger(s.step) && s.step >= 0) return s;
      clear(flow);
    } catch (e) { /* no storage, or not ours */ }
    return null;
  };
  // A lesson page whose positions are played on a screen with the same address (an endgame, the rook course).
  // the place kept for this flow, as it is (whether it still fits its content is asked by load), and: is there one?
  const peek = flow => { try { const s = JSON.parse(storage().getItem(key(flow)) || 'null'); return !!s && now() - s.at < TTL_MS ? s : null; } catch (e) { return null; } };
  const has = flow => !!peek(flow);
  let shown = null; // the flow whose play screen is up, or was until the address changed
  return {
    save, load, clear, has, peek,
    playing(flow) { shown = flow; },
    away() { shown = null; }, // the address changed: the next time he opens the lesson is not a Back
    // the lesson page is about to be drawn. `straight`: he was on the play screen and the app has just loaded (`fresh`), so open that screen at once;
    // Back from the play screen also lands here, and must stay here
    page(flow, id, fresh) {
      const back = shown === flow; shown = null;
      const at = load(flow, id), straight = !!at && !!at.on && fresh && !back;
      if (at && !straight) save(flow, id, at.step, { ...at, on: false });
      return { at, straight };
    },
  };
}
