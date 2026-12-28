// "Position from a photo" on the set-up screen (docs/specs/2026-12-28-position-from-photo.md): the sheet that takes a
// picture (chosen, pasted or dropped), the corner screen, and the reading itself in a worker. The picture never
// leaves the device and is not kept: it is gone when the set-up screen closes.
import { homography, project } from './photogrid.js';
import { trNow } from './i18n.js';

const MAX = 1600;                                     // the longest side that is read
const WEIGHTS = new URL('../models/photo/squares-v1.bin', import.meta.url).href;
const NAMES = ['Top left corner', 'Top right corner', 'Bottom right corner', 'Bottom left corner'];
const SAY = {
  corners: 'Drag the corners to the board.',
  nothing: 'No chessboard found: drag the corners to it, if there is one.',
  noboard: 'There is no chessboard between these corners.',
  empty: 'No pieces were found on this board.',
  open: 'This browser cannot open that picture: try a screenshot or a JPEG.',
  net: 'The first photo needs the internet once, to fetch the reader.',
  failed: 'The picture could not be read.',
};

/** The picture as pixels, upright (its EXIF says how) and no bigger than MAX. Downscaled while decoding when the
 *  browser can. Throws when it cannot be opened (HEIC on most browsers). */
export async function pixelsOf(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    let src = img;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); } catch (e) { /* drawn from the <img>, which turns it too */ }
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);            // (a see-through picture is read on white)
    g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h);
    if (src !== img) src.close();
    return { canvas, width: w, height: h, data: g.getImageData(0, 0, w, h).data };
  } finally { URL.revokeObjectURL(url); }
}

// the reading, in a worker; where a module worker cannot run, here, giving the page a turn every few squares
function reader() {
  let worker = null, dead = false, net = null, seq = 0;
  const waits = new Map();
  const stop = () => { if (worker) worker.terminate(); worker = null; };
  const inPage = async (img, corners, progress) => {
    const [{ readPhoto }, { readNet }] = await Promise.all([import('./photoread.js'), import('./photonet.js')]);
    if (!net) {
      let r = null;
      try { r = await fetch(WEIGHTS); } catch (e) { /* offline */ }
      if (!r || !r.ok) return { err: 'net' };
      net = readNet(await r.arrayBuffer());
    }
    const turn = () => new Promise((ok) => setTimeout(ok, 0));
    await turn();
    return { res: await readPhoto(net, img, { corners, pause: (n) => { progress(n); return turn(); } }) };
  };
  return {
    stop,
    read(img, corners, progress) {
      const plain = { data: img.data, width: img.width, height: img.height };
      if (!dead && typeof Worker === 'function') {
        try {
          if (!worker) {
            worker = new Worker(new URL('./photowork.js', import.meta.url), { type: 'module' });
            worker.onmessage = (e) => {
              const d = e.data || {}, w = waits.get(d.id);
              if (!w) return;
              if (d.done) return w.progress(d.done);
              waits.delete(d.id); w.ok(d);
            };
            worker.onerror = (e) => { if (e.preventDefault) e.preventDefault(); dead = true; stop(); for (const w of waits.values()) w.ok(null); waits.clear(); };
          }
          const id = ++seq;
          return new Promise((ok) => { waits.set(id, { ok, progress }); worker.postMessage({ id, url: WEIGHTS, img: plain, corners }); })
            .then((d) => d || inPage(plain, corners, progress));
        } catch (e) { dead = true; stop(); }
      }
      return inPage(plain, corners, progress);
    },
  };
}

/** The sheet on the set-up screen `host`. o.onRead({ pieces, unsure, blackBottom }) fills the board;
 *  o.onOpen() / o.onClose() keep the history entry the screen makes for the sheet. */
export function photoSheet(host, o) {
  const read = reader();
  let el = null, picture = null, corners = null, run = 0;

  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*'; input.hidden = true; input.id = 'suphfile';
  host.appendChild(input);
  input.onchange = () => { const f = input.files && input.files[0]; input.value = ''; if (f) take(f); };

  const body = (html) => { el.querySelector('.su-ph-body').innerHTML = html; };
  const show = () => {
    if (el) return;
    el = document.createElement('div'); el.className = 'looksheet su-ph';
    el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="su-ph-t"><h2 id="su-ph-t">From a photo</h2><div class="su-ph-body"></div></div>';
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]');
      if (b) ({ choose: () => input.click(), cancel: () => api.close(), go: () => look(corners) })[b.dataset.do]();
      else if (e.target === el) api.close();
    });
    host.appendChild(el);
    o.onOpen();
  };
  const hide = () => { run++; if (el) el.remove(); el = null; };

  const CANCEL = '<button type="button" class="ghost" data-do="cancel">Cancel</button>';
  const start = () => {
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches, mac = /Mac/.test(navigator.platform);
    body(`<p class="note">The photo stays on this device.</p>${fine ? `<p class="note">${mac ? 'Or paste it (⌘V), or drop it on this page.' : 'Or paste it (Ctrl+V), or drop it on this page.'}</p>` : ''}
      <button type="button" class="su-ph-main" data-do="choose">Choose a picture</button>${CANCEL}`);
    el.querySelector('[data-do="choose"]').focus();
  };
  const trouble = (what) => body(`<p class="su-ph-say" role="status">${SAY[what]}</p><button type="button" class="su-ph-main" data-do="choose">Choose another picture</button>${CANCEL}`);

  async function take(file) {
    show();
    const mine = ++run;
    body(`<p class="su-ph-say" role="status">Reading the picture…</p><progress max="64"></progress>${CANCEL}`);
    try { picture = await pixelsOf(file); } catch (e) { picture = null; }
    if (mine !== run) return;
    if (!picture) return trouble('open');
    corners = null;
    look(null);
  }

  async function look(at) {
    const mine = ++run;
    body(`<p class="su-ph-say" role="status">Reading the picture…</p><progress max="64"></progress>${CANCEL}`);
    let d;
    try {
      d = await read.read(picture, at, (n) => { const p = mine === run && el && el.querySelector('progress'); if (p) p.value = n; });
    } catch (e) { d = { err: 'failed' }; }
    if (mine !== run || !el) return;
    if (d.err) return trouble(d.err === 'net' ? 'net' : 'failed');
    const r = d.res;
    if (r.status === 'ok') { corners = r.corners; o.onRead(r); return api.close(); }
    const found = r.corners;
    cornerScreen(found || (corners = corners || inset()), r.status === 'noboard' ? 'noboard' : r.status === 'empty' ? 'empty' : found ? 'corners' : 'nothing');
  }

  const inset = () => {
    const { width: w, height: h } = picture, s = Math.min(w, h) * 0.8;
    return [[(w - s) / 2, (h - s) / 2], [(w + s) / 2, (h - s) / 2], [(w + s) / 2, (h + s) / 2], [(w - s) / 2, (h + s) / 2]];
  };

  function cornerScreen(at, why) {
    const { canvas, width: W, height: H } = picture;
    corners = at.map(([x, y]) => [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))]);
    body(`<p class="su-ph-say" role="status">${SAY[why]}</p>
      <div class="su-ph-pic" dir="ltr"><div class="su-ph-fit" style="aspect-ratio:${W}/${H};width:min(100%, calc(52vh * ${(W / H).toFixed(4)}))">
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="su-ph-halo"/><path class="su-ph-grid"/></svg>
        ${NAMES.map((n, i) => `<button type="button" class="su-ph-h" data-c="${i}" aria-label="${trNow(n)}"><i></i></button>`).join('')}
        <canvas class="su-ph-loupe" width="120" height="120" hidden></canvas>
      </div></div>
      <button type="button" class="su-ph-main" data-do="go">Read the board</button>
      <button type="button" class="ghost" data-do="choose">Choose another picture</button>${CANCEL}`);
    const fit = el.querySelector('.su-ph-fit'), svg = fit.querySelector('svg'), loupe = fit.querySelector('.su-ph-loupe');
    fit.prepend(canvas);
    const handles = [...fit.querySelectorAll('.su-ph-h')];
    const paint = () => {
      handles.forEach((h, i) => { h.style.left = `${100 * corners[i][0] / W}%`; h.style.top = `${100 * corners[i][1] / H}%`; });
      const M = homography([[0, 0], [8, 0], [8, 8], [0, 8]], corners);
      let d = '';
      if (M) for (let i = 0; i <= 8; i++) for (const [a, b] of [[[i, 0], [i, 8]], [[0, i], [8, i]]]) {
        const p = project(M, ...a), q = project(M, ...b);
        d += `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
      }
      for (const path of svg.querySelectorAll('path')) path.setAttribute('d', d);
      el.dataset.corners = JSON.stringify(corners.map((c) => c.map(Math.round)));
    };
    // the finger hides the corner it moves: a round window above shows it, three times as big
    const magnify = (i) => {
      const box = fit.getBoundingClientRect(), [x, y] = corners[i], src = 40 * W / box.width;
      const g = loupe.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, 120, 120);
      g.drawImage(canvas, x - src / 2, y - src / 2, src, src, 0, 0, 120, 120);
      g.strokeStyle = '#ff2d55'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(60, 40); g.lineTo(60, 80); g.moveTo(40, 60); g.lineTo(80, 60); g.stroke();
      loupe.hidden = false;
      loupe.classList.toggle('su-ph-right', x < W / 2);
    };
    const move = (i, x, y) => { corners[i] = [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))]; paint(); };
    handles.forEach((h, i) => {
      let grip = null;
      h.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        grip = { id: e.pointerId, x: e.clientX, y: e.clientY, from: corners[i].slice() };
        try { h.setPointerCapture(e.pointerId); } catch (x) { /* no capture */ }
        magnify(i);
      });
      h.addEventListener('pointermove', (e) => {
        if (!grip || e.pointerId !== grip.id) return;
        const k = W / fit.getBoundingClientRect().width;       // moved by as much as the finger, not to it
        move(i, grip.from[0] + (e.clientX - grip.x) * k, grip.from[1] + (e.clientY - grip.y) * k);
        magnify(i);
      });
      const up = () => { grip = null; loupe.hidden = true; };
      h.addEventListener('pointerup', up);
      h.addEventListener('pointercancel', up);
      h.addEventListener('keydown', (e) => {
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!step) return;
        e.preventDefault();
        const k = (e.shiftKey ? 10 : 1) * W / fit.getBoundingClientRect().width;
        move(i, corners[i][0] + step[0] * k, corners[i][1] + step[1] * k);
      });
    });
    paint();
  }

  // paste (a computer) and drop: a picture opens the sheet; pasted text stays the text field's
  const pictureIn = (list) => [...(list || [])].find((f) => f && /^image\//.test(f.type));
  const onPaste = (e) => {
    const f = pictureIn([...(e.clipboardData?.items || [])].filter((i) => i.kind === 'file').map((i) => i.getAsFile()));
    if (f) { e.preventDefault(); take(f); }
  };
  const files = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  const onOver = (e) => { if (files(e)) e.preventDefault(); };
  const onDrop = (e) => {
    if (!files(e)) return;
    e.preventDefault();                                     // (or the browser leaves the app to show the file)
    const list = [...e.dataTransfer.files], f = pictureIn(list) || list[0];
    if (f) take(f);
  };
  // Esc closes the sheet and only the sheet (before the screen's own keys)
  const onKey = (e) => { if (el && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) api.close(); } };
  document.addEventListener('paste', onPaste);
  window.addEventListener('dragover', onOver);
  window.addEventListener('drop', onDrop);
  window.addEventListener('keydown', onKey, true);

  const api = {
    open() { show(); start(); },
    close() { if (el) o.onClose(); },                      // the screen takes its history step, then calls hide()
    hide,
    /** The corner screen again, for the picture already read. */
    again(at) { if (!picture) return api.open(); show(); run++; cornerScreen(at || corners || inset(), 'corners'); },
    destroy() {
      hide(); read.stop(); picture = null; input.remove();
      document.removeEventListener('paste', onPaste);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('keydown', onKey, true);
    },
  };
  return api;
}
