// "Bring your own lines" (docs/specs/2026-12-27-own-openings.md, section 5): a PGN file or pasted text, the reading, the report, Add,
// Undo. Loaded when first opened. Every name and move here comes from someone else's file: all of it is escaped, none of it goes into
// an address. Every sentence is its own element, so it has its Hebrew (js/i18n.js translates text as it lands on the page).
import { sheet } from './ownui.js';
import { readPgn, decodePgn, MAX_BYTES } from './pgntree.js';
import { chaptersOf, linesOfChapter, planImport, MAX_LINES } from './ownimport.js';
import { plyText } from './own.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => String(n); // (no thousands comma: it would split a number in two for the Hebrew)
const TITLE = 'Bring your own lines';
const TOO_BIG = 'This file is over 5 MB. Split it and try again.';
const MOVE = /^(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[QRBN])?)[+#]?[!?]{0,2}$/;
const pause = () => new Promise(r => setTimeout(r, 0));

// the "things to know" of a plan, each a sentence
function things(plan) {
  const out = [], say = (n, one, many) => { if (n) out.push((n === 1 ? one : many)(num(n))); };
  say(plan.setup, n => `${n} chapter starts from a set-up position and is left out.`, n => `${n} chapters start from a set-up position and are left out.`);
  say(plan.variant, n => `${n} chapter is another kind of chess and is left out.`, n => `${n} chapters are another kind of chess and are left out.`);
  for (const b of plan.bad.slice(0, 5)) {
    const move = `${Math.floor(b.ply / 2) + 1}`;
    out.push(b.kind === 'null' ? `Chapter ${b.n}: a move is passed at move ${move}. The line stops there.`
      : MOVE.test(b.san) ? `Chapter ${b.n}: ${plyText(b.ply, b.san)} cannot be played there. The line stops before it.`
        : `Chapter ${b.n}: a move cannot be read at move ${move}. The line stops before it.`);
  }
  say(plan.bad.length - Math.min(plan.bad.length, 5), n => `And ${n} more place like these.`, n => `And ${n} more places like these.`);
  say(plan.also, n => `In ${n} position you have two moves. The first is asked, the other counts too.`, n => `In ${n} positions you have two moves. The first is asked, the other counts too.`);
  say(plan.kept, n => `In ${n} position you already have another move. Yours stays.`, n => `In ${n} positions you already have another move. Yours stays.`);
  say(plan.marked, n => `${n} of your moves is marked as a mistake. It is left out.`, n => `${n} of your moves are marked as mistakes. They are left out.`);
  say(plan.replaced, n => `${n} line of the app stops where yours goes another way.`, n => `${n} lines of the app stop where yours go another way.`);
  say(plan.noPlace, n => `${n} line has no opening to go into and is left out.`, n => `${n} lines have no opening to go into and are left out.`);
  say(plan.have, n => `${n} line is here already.`, n => `${n} lines are here already.`);
  return out;
}

// o: { tr, starters (the app's starter lines are in use), trees() -> planImport's trees, docs() -> { tree: its document },
//      add(writes, imp) -> undo(), learn(trees) -> start | null }
export function importSheet(o) {
  const s = sheet(o);
  let run = 0, text = '';
  const $ = id => s.el.querySelector('#' + id);

  const start = (error = '') => {
    run++;
    s.paint(TITLE, `<p><span>Use a PGN file from a study or a course.</span> <span>Only you can see it.</span></p>
      <p class="msg" id="oierr"${error ? '' : ' hidden'}>${esc(error)}</p>
      <div class="shacts"><button type="button" id="oifile">Choose a file</button><input type="file" id="oiinput" hidden></div>
      <label class="oilabel" for="oitext">Or paste it here</label>
      <textarea id="oitext" rows="5" spellcheck="false" autocomplete="off" autocapitalize="off" dir="ltr"></textarea>
      <div class="shacts"><button type="button" id="oicheck" hidden>Check the lines</button></div>`);
    const area = $('oitext'), input = $('oiinput'), main = () => { // one main button: the file, or the check once there is text
      const has = !!area.value.trim(); $('oicheck').hidden = !has; $('oifile').classList.toggle('alt', has);
    };
    area.value = text; main();
    area.oninput = () => { text = area.value; main(); };
    $('oifile').onclick = () => input.click();
    input.onchange = () => { const f = input.files && input.files[0]; if (f) read(f); };
    $('oicheck').onclick = () => read(null);
  };

  // file: a File, or null for the pasted text
  const read = async file => {
    const mine = ++run, stale = () => mine !== run || !s.open();
    if (file ? file.size > MAX_BYTES : new Blob([text]).size > MAX_BYTES) return start(TOO_BIG);
    s.paint(TITLE, `<p id="oiprog">Reading… 0%</p><div class="shacts"><button type="button" class="alt" id="oistop">Cancel</button></div>`);
    $('oistop').onclick = () => start();
    let got = null;
    try {
      const source = file ? decodePgn(await file.arrayBuffer()) : text;
      await pause();
      if (stale()) return;
      got = await readPgn(source, { cancelled: stale, onProgress: f => { const p = $('oiprog'); if (p && !stale()) p.textContent = `Reading… ${Math.round(f * 100)}%`; } });
    } catch (e) { if (!stale()) start('This file cannot be read.'); return; }
    if (!got || stale()) return;
    const chapters = chaptersOf(got.games);
    await pause();
    if (!stale()) report(chapters);
  };

  const report = chapters => {
    const imp = 'i' + Date.now().toString(36), open = chapters.filter(c => !c.skip);
    let off = true, shown = false;
    const plan = () => planImport({ chapters, trees: o.trees(), docs: o.docs(), startersOff: o.starters && off, imp });
    const count = c => { const n = linesOfChapter(c, c.color).lines.length; return `${num(n)} ${n === 1 ? 'line' : 'lines'}`; };
    const colorName = c => (c === 'w' ? 'White' : 'Black');
    const chips = (id, list) => `<div class="chips" role="group" id="${id}">${list.map(([v, label]) => `<button type="button" data-v="${v}" aria-pressed="false">${label}</button>`).join('')}</div>`;
    s.paint(TITLE, `<p class="msg" id="oiwarn" hidden></p>
      <div class="oirow" id="oicolorrow"${open.length ? '' : ' hidden'}><span>You play:</span>${chips('oicolor', [['w', 'White'], ['b', 'Black']])}</div>
      <div class="oirow" id="oistartrow" hidden><span>Starter lines:</span>${chips('oistart', [['off', 'Turn off'], ['keep', 'Keep']])}</div>
      <p class="oinote" id="oistartsay" hidden></p>
      <details id="oichs"${open.length > 1 ? '' : ' hidden'}><summary><span id="oichsum"></span></summary>
        <div class="chips"><button type="button" id="oiall">Choose all</button><button type="button" id="oinone">Choose none</button></div>
        <div class="list" id="oichlist">${open.map((c, i) => `<div class="item nochev oich"><label><input type="checkbox" data-c="${i}"${c.on ? ' checked' : ''}>
          <span><b${/^Chapter \d+$/.test(c.name) ? '' : ' data-notr'}>${esc(c.name)}</b><small>${count(c)}</small></span></label><button type="button" class="alt" data-k="${i}">${colorName(c.color)}</button></div>`).join('')}</div></details>
      <details id="oithings" hidden><summary><span id="oithsum"></span></summary><div id="oithlist"></div></details>
      <div class="shacts"><button type="button" id="oiadd" hidden></button></div>`);

    const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    const press = (id, v) => { for (const b of $(id).children) { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
    const update = () => {
      const p = plan(), on = open.filter(c => c.on).length;
      const n = num(p.lines), ch = p.chapters;
      set(s.el.querySelector('.sh b'), p.over ? TITLE
        : p.lines ? (p.lines === 1 ? `${n} line in ${ch} chapter` : ch === 1 ? `${n} lines in ${ch} chapter` : `${n} lines in ${ch} chapters`)
          : open.length && !on ? 'No lines chosen.' : p.kept ? 'Nothing new to add.' : p.have ? 'You have these lines already.' : 'No lines found in this text.');
      $('oiwarn').hidden = !p.over;
      if (p.over) set($('oiwarn'), p.over > MAX_LINES ? `${num(p.over)} lines. Choose chapters, up to ${num(MAX_LINES)}.` : 'Too much for one opening. Choose fewer chapters.');
      if (p.over && !shown) { shown = true; $('oichs').open = true; }
      const colors = new Set(open.filter(c => c.on).map(c => c.color));
      press('oicolor', colors.size === 1 ? [...colors][0] : '');
      $('oistartrow').hidden = !(o.starters && (p.lines || p.over));
      $('oistartsay').hidden = $('oistartrow').hidden || !off;
      set($('oistartsay'), 'The lines of the app there stop. Their progress is kept.');
      press('oistart', off ? 'off' : 'keep');
      set($('oichsum'), `Chapters: ${on} of ${open.length}`);
      const list = things(p);
      $('oithings').hidden = !list.length;
      set($('oithsum'), list.length === 1 ? '1 thing to know' : `${list.length} things to know`);
      $('oithlist').innerHTML = list.map(t => `<p>${esc(t)}</p>`).join('');
      $('oiadd').hidden = !p.lines;
      if (p.lines) set($('oiadd'), p.lines === 1 ? `Add ${n} line` : `Add ${n} lines`);
    };
    const row = i => {
      const c = open[i], el = $('oichlist').children[i];
      el.querySelector('input').checked = c.on;
      el.querySelector('small').textContent = count(c);
      el.querySelector('button').textContent = colorName(c.color);
    };
    $('oicolor').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; open.forEach((c, i) => { if (c.color !== v) { c.color = v; row(i); } }); update(); };
    $('oistart').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; off = v === 'off'; update(); };
    $('oichlist').onchange = e => { const i = e.target.dataset.c; if (i == null) return; open[+i].on = e.target.checked; update(); };
    $('oichlist').onclick = e => { const i = e.target.closest('button')?.dataset.k; if (i == null) return; const c = open[+i]; c.color = c.color === 'w' ? 'b' : 'w'; row(+i); update(); };
    const every = v => { open.forEach((c, i) => { if (c.on !== v) { c.on = v; row(i); } }); update(); };
    $('oiall').onclick = () => every(true);
    $('oinone').onclick = () => every(false);
    $('oiadd').onclick = () => {
      const p = plan();            // (again: his changes may have arrived from another device meanwhile)
      if (!p.lines) return update();
      done(p, o.add(p.writes, imp));
    };
    update();
  };

  const done = (p, undo) => {
    const go = o.learn(Object.keys(p.writes));
    s.paint(p.lines === 1 ? `${num(p.lines)} line added.` : `${num(p.lines)} lines added.`,
      `<div class="shacts">${go ? '<button type="button" id="oilearn">Learn the next line</button>' : ''}<button type="button" class="alt" id="ownundo">Undo</button></div>`);
    if (go) $('oilearn').onclick = () => { s.close(); go(); };
    $('ownundo').onclick = () => { undo(); s.close(); };
  };

  start();
}
