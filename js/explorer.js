// The opening explorer ("what people play here"): what rated players of 1000-2300 played from a position, from a month of lichess games
// (data/explorer/, built by tools/explorer/build.mjs; the manifest there says which month). No server: the data is static files, a position's
// moves sit in one small shard file found from the position's key, fetched the first time it is needed and cached by the service worker.
//   shard file = { "<cyrb53(key) in base 36>": [[total1, total2, total3], [san, avgRating, w1,d1,l1, w2,d2,l2, w3,d3,l3], ...] }
//   key = placement, side to move, castling (the posKey of js/cards.js); the bands are 1000-1400, 1400-1800 and 1800-2300 by the two players' mean rating;
//   w d l = white wins, draws, black wins; totals = all games through the position, rare moves left out of the list included.
// No DOM at import: the node tests and the build tools use the pure parts (cyrb53, keyOf, shardOf, decode, lookup with setLoader).

import { fetchIdle } from './neterr.js';
export const SHARDS = 1024;
export const BANDS = [[1000, 1400], [1400, 1800], [1800, 2300]];
export const ALL = 3; // the band index of "all ratings"
export const MIN_SHOWN = 30; // under this many games the panel says there are not enough

// the 53-bit string hash that names a position's shard and its entry in it (the build uses this same function)
export function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
export const keyOf = fen => String(fen).split(' ').slice(0, 3).join(' ');
export const shardOf = (key, shards = SHARDS) => { const h = cyrb53(key); return { id: h.toString(36), file: 's' + (h % shards).toString(16).padStart(3, '0') + '.json' }; };
// the band a rating falls in (no rating: all ratings)
export const bandFor = r => (!(r > 0) ? ALL : r < BANDS[0][1] ? 0 : r < BANDS[1][1] ? 1 : 2);

// white / draw / black as whole percentages that add up to 100 (largest remainder)
export function wdl(w, d, l) {
  const n = w + d + l; if (!n) return [0, 0, 0];
  const raw = [w, d, l].map(x => x * 100 / n), out = raw.map(Math.floor);
  for (let k = 100 - out.reduce((a, b) => a + b, 0); k > 0; k--) { let j = 0, best = -1; raw.forEach((r, i) => { const f = r - out[i]; if (f > best) { best = f; j = i; } }); out[j]++; }
  return out;
}
// A stored position -> { n, moves: [{ san, n, share, w, d, l, wn, dn, ln, avg }] } for one band (0..2, or ALL). n = games through the position in that band, share = percent
// of them that played the move (one decimal), w d l = percentages, wn dn ln = game counts, avg = the mean rating of the move's games in all bands together (the data holds one number a move), so 0 for a single band. Most played first. null: no data.
export function decode(entry, band = ALL) {
  if (!entry || !entry.length) return { n: 0, moves: [] };
  const [tot, ...list] = entry, n = band === ALL ? tot[0] + tot[1] + tot[2] : tot[band], moves = [];
  for (const m of list) {
    const c = m.slice(2); let wn = 0, dn = 0, ln = 0;
    for (let b = 0; b < 3; b++) if (band === ALL || band === b) { wn += c[b * 3]; dn += c[b * 3 + 1]; ln += c[b * 3 + 2]; }
    const mn = wn + dn + ln; if (!mn) continue;
    const [w, d, l] = wdl(wn, dn, ln);
    moves.push({ san: m[0], n: mn, share: Math.round(mn * 1000 / n) / 10, w, d, l, wn, dn, ln, avg: band === ALL ? m[1] : 0 });
  }
  moves.sort((a, b) => b.n - a.n);
  return { n, moves };
}

// ---- the shards: fetched once, kept; a failed fetch is forgotten so that the next look tries again ----
const cache = new Map();
let loader = file => fetchIdle(new URL('data/explorer/' + file, document.baseURI)).then(r => { if (!r.ok) throw new Error('explorer shard ' + file + ': ' + r.status); return r.json(); });
export const setLoader = f => { loader = f; cache.clear(); };
export const loaded = () => cache.size;
const shard = file => { let p = cache.get(file); if (!p) { p = loader(file); cache.set(file, p); p.catch(() => { if (cache.get(file) === p) cache.delete(file); }); } return p; };
// what people played from `fen`: { key, band, n, moves, all } for the band (default: all ratings). Rejects when the shard cannot be fetched (offline and not cached yet).
export async function lookup(fen, { band = ALL } = {}) {
  const key = keyOf(fen), { id, file } = shardOf(key), data = await shard(file);
  const e = data[id];
  return { key, band, ...decode(e, band), all: e && e[0] ? e[0][0] + e[0][1] + e[0][2] : 0 }; // all: the games in every band (the panel drops its band chips where there are none)
}
// the manifest (month, counts, licence), for the panel's footer
let manifest = null;
export const meta = () => manifest || (manifest = fetchIdle(new URL('data/explorer/manifest.json', document.baseURI)).then(r => r.json()).catch(e => { manifest = null; return null; }));

// ---- the panel: a block for the analysis board, the game review and the opening line screen ----
let picked = null; // the band he chose (kept across positions and screens until the app reloads)
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(n);
const LABELS = ['1000–1400', '1400–1800', '1800–2300'];
const mon = (m, lang) => { if (!m || !m.month) return ''; const [y, mo] = m.month.split('-'); return new Date(Date.UTC(+y, +mo - 1, 1)).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }); };

// o: { fen, rating (the profile's, for the default band), onPlay(san), mark: { san } (the move his own tree plays here), tr (translate a word: the app's trNow), esc, lang, man (manifest, once loaded) }
function panelHtml(o, res, band, man) {
  const tr = o.tr || (s => s), esc = o.esc || (s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  const chips = res && !res.error && res.all < MIN_SHOWN ? '' : [0, 1, 2, ALL].map(b => `<button type="button" data-b="${b}" class="${b === band ? 'on' : ''}" aria-pressed="${b === band}">${b === ALL ? '<span>All</span>' : `<bdi dir="ltr" data-notr>${LABELS[b]}</bdi>`}</button>`).join('');
  let body;
  if (!res) body = `<p class="note expmsg"><span>Loading…</span></p>`;
  else if (res.error) body = `<p class="note expmsg"><span>Can't load this right now. Try again when you're online.</span></p>`;
  else if (res.n < MIN_SHOWN || !res.moves.length) body = `<p class="note expmsg expnone"><span>Not enough games here</span></p>`;
  else {
    const mk = o.mark && o.mark.san, hit = mk && res.moves.find(m => m.san === mk);
    const rows = res.moves.slice(0, 8).map(m => {
      const seg = (cls, p) => `<i class="${cls}" style="width:${p}%">${p >= 12 ? `<bdi data-notr>${p}%</bdi>` : ''}</i>`;
      return `<button type="button" class="expm${m.san === mk ? ' mine' : ''}" data-san="${esc(m.san)}" aria-label="${esc(tr('Play') + ' ' + m.san)}">
        <span class="expl"><bdi class="expsan" dir="ltr" data-notr>${esc(m.san)}</bdi>${m.san === mk ? `<span class="tag acc expyours">${esc(o.markLabel || 'Your move')}</span>` : ''}<span class="expsh"><bdi dir="ltr" data-notr>${m.share}%</bdi></span><span class="expct"><bdi dir="ltr" data-notr>${fmt(m.n)}</bdi> <span>games</span>${m.avg ? ` · <span>avg</span> <bdi dir="ltr" data-notr>${m.avg}</bdi>` : ''}</span></span>
        <span class="expbar" dir="ltr" role="img" aria-label="${esc(`${tr('White wins')} ${m.w}%, ${tr('draws')} ${m.d}%, ${tr('Black wins')} ${m.l}%`)}">${seg('w', m.w)}${seg('d', m.d)}${seg('b', m.l)}</span></button>`;
    }).join('');
    const note = mk ? (hit ? `<p class="expmark">${esc(`${o.markSays || 'Your line plays'} ${hit.san}, chosen in ${hit.share}% of games here.`)}</p>` : `<p class="expmark">${esc(`${o.markSays || 'Your line plays'} ${mk}, which almost nobody plays here.`)}</p>`) : '';
    body = `${note}<div class="explist">${rows}</div><p class="note expfoot"><bdi dir="ltr" data-notr>${res.n.toLocaleString('en')}</bdi> <span>games reached this position</span></p>`;
  }
  const src = man ? `<small class="soft expsrc" dir="ltr" data-notr>lichess.org · ${esc(mon(man, o.lang))}</small>` : '';
  return `<div class="exph"><b>What people play here</b>${src}</div>${chips ? `<div class="chips expbands" role="group" aria-label="${esc(tr('Rating'))}">${chips}</div>` : ''}${body}`;
}
// Fills `el` (a container the app keeps for it) with the panel for o.fen. Nothing is fetched until the container is on screen (IntersectionObserver),
// then every position after it loads at once. Calling it again for another position is cheap; a stale answer never replaces a newer one.
export function explorerPanel(el, o) {
  if (!el) return;
  const st = el._exp || (el._exp = { seen: false, token: 0, io: null });
  const token = ++st.token; st.o = o;
  const band = () => (picked != null ? picked : bandFor(st.o.rating));
  const draw = (res, man, my) => { if (el.isConnected && st.token === my) { el.innerHTML = `<div class="exp helpbox" id="exp-panel">${panelHtml(st.o, res, band(), man)}</div>`; wire(); } };
  const wire = () => {
    for (const b of el.querySelectorAll('.expbands [data-b]')) b.onclick = () => { picked = +b.dataset.b; run(); };
    for (const b of el.querySelectorAll('.expm')) b.onclick = () => { if (st.o.onPlay) st.o.onPlay(b.dataset.san); };
  };
  const run = async () => {
    st.seen = true; const my = ++st.token, fen = st.o.fen, bd = band();
    if (!el.querySelector('.explist, .expmsg')) draw(null, null, my); // (the first time: the chips and "Loading" at once; later positions keep the old moves until the new ones are here)
    const [man, res] = await Promise.all([meta(), lookup(fen, { band: bd }).catch(() => ({ error: true }))]);
    draw(res, man, my);
  };
  if (st.seen) return run();
  if (st.io) st.io.disconnect();
  if (typeof IntersectionObserver === 'undefined') return run();
  el.innerHTML = '<div class="exp helpbox" id="exp-panel"><div class="exph"><b>What people play here</b></div></div>';
  st.io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { st.io.disconnect(); st.io = null; run(); } }, { rootMargin: '200px' });
  st.io.observe(el);
}
