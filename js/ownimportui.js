// "Bring your own lines" (docs/specs/2026-12-27-own-openings.md, section 5): a PGN file or pasted text, the reading, the report, Add,
// Undo. Loaded when first opened. Every name and move here comes from someone else's file: all of it is escaped, none of it goes into
// an address. Every sentence is its own element, so it has its Hebrew (js/i18n.js translates text as it lands on the page).
import { sheet } from './ownui.js';
import { readPgn, decodePgn, MAX_BYTES, MAX_GAMES } from './pgntree.js';
import { chaptersOf, linesOfChapter, readLines, planImport, MAX_LINES, LINE_CAP } from './ownimport.js';
import { plyText } from './own.js';
import { notesFor, freshNotes, addNotes } from './learnown.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => String(n); // (no thousands comma: it would split a number in two for the Hebrew)
const TITLE = 'Bring your own lines';
const TOO_BIG = 'This file is over 5 MB. Split it and try again.';
const MOVE = /^(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[QRBN])?)[+#]?[!?]{0,2}$/;
const pause = () => new Promise(r => setTimeout(r, 0));
// a chapter's name, as its list row and its warnings show it (the player's own words are never translated; "Chapter 2" is the app's)
const nameAttr = name => (/^Chapter \d+$/.test(name) ? '' : ' data-notr');

// would the choice about the starter lines that `p` does not show add lines, or bring the app's back? args: planImport's
export const otherAdds = (p, args) => { const q = planImport({ ...args, startersOff: !p.off }); return q.lines > 0 || q.back > 0; };
export const STOPS = "In the openings these lines go into, the app's lines stop. Their progress is kept.";
// a White set of the app's he had not chosen, which adding chooses (planImport's turnOn; one at most, as one of the two is always chosen)
export const SET_SAY = {
  qg: { also: "This also adds the Queen's Gambit to your openings.", add: "Add the Queen's Gambit", done: "The Queen's Gambit is in your openings." },
  white: { also: 'This also adds White with 1.e4 to your openings.', add: 'Add White with 1.e4', done: 'White with 1.e4 is in your openings.' },
};

// the "things to know" of a plan, each a sentence; one about a chapter is { name, text }: its name (as the list shows it) and what of it
export function things(plan) {
  const out = [], say = (n, one, many) => { if (n) out.push((n === 1 ? one : many)(num(n))); };
  say(plan.setup, n => `${n} chapter starts from a set-up position and is left out.`, n => `${n} chapters start from a set-up position and are left out.`);
  say(plan.variant, n => `${n} chapter is another kind of chess and is left out.`, n => `${n} chapters are another kind of chess and are left out.`);
  for (const b of plan.bad.slice(0, 5)) {
    const move = `${Math.floor(b.ply / 2) + 1}`;
    out.push({ name: b.name, text: b.kind === 'open' ? 'a note is not closed. The rest of that chapter is not read.'
      : b.kind === 'null' ? `a move is passed at move ${move}. The line stops there.`
      : MOVE.test(b.san) ? `${plyText(b.ply, b.san)} cannot be played there. The line stops before it.`
        : `a move cannot be read at move ${move}. The line stops before it.` });
  }
  say(plan.bad.length - Math.min(plan.bad.length, 5), n => `And ${n} more place like these.`, n => `And ${n} more places like these.`);
  say(plan.also, n => `In ${n} position you have more than one move. The first is asked; any other counts as right when you play it.`, n => `In ${n} positions you have more than one move. The first is asked; any other counts as right when you play it.`);
  say(plan.both, n => `In ${n} position you have more than one move. Each line asks its own, and any other of them counts as right when you play it.`, n => `In ${n} positions you have more than one move. Each line asks its own, and any other of them counts as right when you play it.`);
  say(plan.marked, n => `${n} of your moves is marked as a mistake. It is left out.`, n => `${n} of your moves are marked as mistakes. They are left out.`);
  say(plan.noPlace, n => `${n} line has no opening to go into and is left out.`, n => `${n} lines have no opening to go into and are left out.`);
  say(plan.have, n => `${n} line is here already.`, n => `${n} lines are here already.`);
  return out;
}

// what adding also stops, said openly above the button ('' when nothing stops). stops: { n, at: the first move gone, or null }
function stopsHtml({ n, at }) {
  if (!n) return '';
  const where = at ? (n === 1 ? `${num(n)} of your lines stops at ${at}.` : `${num(n)} of your lines stop at ${at}.`)
    : n === 1 ? `${num(n)} of your lines stops early.` : `${num(n)} of your lines stop early.`;
  return `<span>${esc(where)}</span> <span>${n === 1 ? 'Its progress is kept.' : 'Their progress is kept.'}</span>`;
}

// Lines of the file that are not (or not whole) in his lines, because his move in a position is another: { list, notes }
// list: [{ text, path }] (path: the moves that lead there), notes: what he can do
function leftOut(plan) {
  if (!plan.left.length) return { list: [], notes: [] };
  const numbered = path => (path ? path.split(' ').map((m, i) => (i % 2 ? m : `${i / 2 + 1}.${m}`)).join(' ') : '');
  const order = [...plan.left].sort((a, b) => a.cut - b.cut);
  const list = order.slice(0, 5).map(g => {
    const n = num(g.n), one = g.n === 1, a = plyText(g.ply, g.san), b = plyText(g.ply, g.his);
    const text = g.cut ? (one ? `${n} line stops before ${a}: your move there is ${b}.` : `${n} lines stop before ${a}: your move there is ${b}.`)
      : g.ply === 0 ? (one ? `${n} line starts with ${a} and is left out: your first move is ${b}.` : `${n} lines start with ${a} and are left out: your first move is ${b}.`)
        : one ? `${n} line plays ${a} and is left out: your move there is ${b}.` : `${n} lines play ${a} and are left out: your move there is ${b}.`;
    return { text, path: numbered(g.path) };
  });
  const more = order.slice(5).reduce((a, g) => a + g.n, 0);
  if (more) list.push({ text: more === 1 ? `And ${num(more)} more line is left out or stops early in another position.` : `And ${num(more)} more lines are left out or stop early in other positions.`, path: '' });
  const notes = plan.left.some(g => g.file) ? ['The move that comes first in the file is asked.'] : [];
  notes.push('To change your move: open a line, tap Change a move, play the other move, then import the file again.');
  return { list, notes };
}

// o: { tr, starters (the app's starter lines are in use), trees() -> planImport's trees, docs() -> { tree: its document },
//      add(writes, imp, note documents, turnOn) -> undo(), notes() -> { tree: its note documents }, noteId(tree), pieces(tree, its new document),
//      learn(trees, this import) -> start (its first line with something to learn) | 'known' | null, open(tree) (its opening's page) }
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
    if (stale() || !(await readLines(chapters, { cancelled: stale }))) return; // (a huge chapter is read in slices, so Cancel works)
    report(chapters, got.cut);
  };

  const report = (chapters, cut) => {
    const imp = 'i' + Date.now().toString(36), open = chapters.filter(c => !c.skip);
    let off = null, shown = false; // off: what he chose about the starter lines (null: the plan says, js/ownimport.js)
    const plan = () => planImport({ chapters, trees: o.trees(), docs: o.docs(), startersOff: o.starters && (off ?? 'auto'), starters: !!o.starters, imp });
    const found = c => linesOfChapter(c, c.color);
    const lineCount = n => `${num(n)} ${n === 1 ? 'line' : 'lines'}`;
    // a chosen chapter: what of it is added, and what is not; another one: what is in it
    const rowText = (c, p) => {
      if (!c.on || p.over) return [found(c).more ? `over ${num(LINE_CAP)} lines` : lineCount(found(c).lines.length)];
      const { add = 0, left = 0, have = 0, twin = 0 } = p.rows[c.i] || {}, out = [];
      if (add) out.push(lineCount(add));
      if (left) out.push(add || have || twin ? `${num(left)} left out` : left === 1 ? 'Left out' : `All ${num(left)} left out`);
      if (!out.length) out.push(have ? 'Already here' : twin ? 'Same lines as another chapter' : lineCount(0));
      return out;
    };
    const spans = list => list.map(t => `<span>${esc(t)}</span>`).join('');
    const colorName = c => (c === 'w' ? 'White' : 'Black');
    const chips = (id, list) => `<div class="chips" role="group" id="${id}">${list.map(([v, label]) => `<button type="button" data-v="${v}" aria-pressed="false">${label}</button>`).join('')}</div>`;
    s.paint(TITLE, `<p class="msg" id="oiwarn" hidden></p>
      ${cut ? `<p class="msg">Only the first ${num(MAX_GAMES)} games of this file are read.</p>` : ''}
      <div class="oirow" id="oicolorrow"${open.length ? '' : ' hidden'}><span>You play:</span>${chips('oicolor', [['w', 'White'], ['b', 'Black']])}</div>
      <div class="oirow" id="oistartrow" hidden><span>Starter lines:</span>${chips('oistart', [['off', 'Turn off'], ['keep', 'Keep']])}</div>
      <p class="oinote" id="oistartsay" hidden></p>
      <div id="oileft" hidden></div>
      <details id="oichs"${open.length > 1 ? '' : ' hidden'}><summary><span id="oichsum"></span></summary>
        <div class="chips"><button type="button" id="oiall">Choose all</button><button type="button" id="oinone">Choose none</button></div>
        <div class="list" id="oichlist">${open.map((c, i) => `<div class="item nochev oich"><label><input type="checkbox" data-c="${i}"${c.on ? ' checked' : ''}>
          <span><b${nameAttr(c.label)}>${esc(c.label)}</b><small></small></span></label><button type="button" class="alt" data-k="${i}">${colorName(c.color)}</button></div>`).join('')}</div></details>
      <details id="oithings" hidden><summary><span id="oithsum"></span></summary><div id="oithlist"></div></details>
      <p class="oinote" id="oiopens" hidden></p>
      <p class="oinote" id="oistops" hidden></p>
      <div class="shacts"><button type="button" id="oiadd" hidden></button><button type="button" id="oiagain" hidden>Choose another file</button></div>`);

    const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    // (compared with what was written, not with what is on the page: there it may stand in Hebrew)
    const html = (el, t) => { if (el.oiHtml !== t) el.innerHTML = el.oiHtml = t; };
    let told = false;
    const press = (id, v) => { for (const b of $(id).children) { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
    // the file's notes this adds, by opening. One that gets lines takes all of them on its moves (each import keeps its own); one that only has
    // these lines already takes the ones not there yet -> { by: [[tree, Map(move -> text)]], count: the notes that are new here }
    const notesOf = p => {
      const docs = o.docs(), have = o.notes(), by = [], moves = new Set();
      for (const k of p.over ? [] : p.placed) {
        const all = notesFor(chapters, o.pieces(k, p.writes[k] || docs[k])), fresh = freshNotes(have[k] || [], all);
        const n = Object.values(p.writes[k]?.lines || {}).some(e => e.imp === imp) ? all : fresh; // (all of them only beside new lines)
        if (!n.size) continue;
        by.push([k, n]);
        for (const key of fresh.keys()) moves.add(key);
      }
      return { by, count: moves.size };
    };
    const update = () => {
      const p = plan(), on = open.filter(c => c.on).length, alone = p.lines || p.over ? 0 : notesOf(p).count; // notes with no new line
      const n = num(p.lines), ch = p.chapters;
      set(s.el.querySelector('.sh b'), p.over ? TITLE
        : p.lines ? (p.lines === 1 ? `${n} line in ${ch} chapter` : ch === 1 ? `${n} lines in ${ch} chapter` : `${n} lines in ${ch} chapters`)
          : open.length && !on ? 'No lines chosen.' : p.turnOn.length ? 'No new lines to add.' : alone ? (p.have && !p.left.length && !p.noPlace ? 'These lines are already yours.' : 'No new lines to add.')
            : p.left.length || p.noPlace ? 'Nothing new to add.' : p.have ? 'You have these lines already.'
            : open.every(c => !found(c).lines.length) && !p.marked && !p.setup && !p.variant && !p.bad.length ? 'No lines found in this text.' : 'Nothing new to add.');
      $('oiwarn').hidden = !p.over;
      if (p.over) set($('oiwarn'), p.more ? (open.length > 1 ? `Over ${num(LINE_CAP)} lines. Choose chapters, up to ${num(MAX_LINES)}.` : `Over ${num(LINE_CAP)} lines. An opening holds up to ${num(MAX_LINES)}. Split the chapter and try again.`)
        : p.over > MAX_LINES ? `${num(p.over)} lines${p.had ? ' with the ones you have' : ''}. Choose chapters, up to ${num(MAX_LINES)}.` : 'Too much for one opening. Choose fewer chapters.');
      if (p.over && !shown) { shown = true; $('oichs').open = true; }
      const colors = new Set(open.filter(c => c.on).map(c => c.color));
      press('oicolor', colors.size === 1 ? [...colors][0] : '');
      // the choice is there whenever the other one would add something: a file whose lines the app's already hold (with the app's off they
      // would be added as his), or one that only the other choice has a place for
      const could = !!o.starters && !p.lines && !p.over && otherAdds(p, { chapters, trees: o.trees(), docs: o.docs(), imp });
      $('oistartrow').hidden = !(o.starters && (p.lines || p.over || p.back || could));
      $('oistartsay').hidden = $('oistartrow').hidden || !p.off || !(p.lines || p.over);
      set($('oistartsay'), STOPS);
      press('oistart', p.off ? 'off' : 'keep');
      set($('oichsum'), `Chapters: ${on} of ${open.length}`);
      open.forEach((c, i) => html($('oichlist').children[i].querySelector('small'), spans(rowText(c, p))));
      const out = leftOut(p);
      $('oileft').hidden = !out.list.length;
      html($('oileft'), out.list.map(x => `<p class="oiout"><span>${esc(x.text)}</span>${x.path ? `<small data-notr dir="ltr">${esc(x.path)}</small>` : ''}</p>`).join('')
        + out.notes.map(t => `<p class="oinote">${esc(t)}</p>`).join(''));
      const list = things(p);
      if (list.length && !p.lines && !told) { told = true; $('oithings').open = true; } // (the reason nothing is added is not folded away)
      $('oithings').hidden = !list.length;
      set($('oithsum'), list.length === 1 ? '1 thing to know' : `${list.length} things to know`);
      $('oithlist').innerHTML = list.map(t => (t.name ? `<p><bdi${nameAttr(t.name)}>${esc(t.name)}</bdi><span>: ${esc(t.text)}</span></p>` : `<p>${esc(t)}</p>`)).join('');
      const stops = p.lines ? stopsHtml(p.stops) : '';
      $('oistops').hidden = !stops;
      html($('oistops'), stops);
      const set1 = p.over ? null : SET_SAY[p.turnOn[0]];
      $('oiopens').hidden = !set1 || !p.lines;
      if (set1) set($('oiopens'), set1.also);
      $('oiadd').hidden = !p.lines && !alone && !p.back && !set1;
      // nothing to add as the page stands: the way on is another file (or a choice above)
      $('oiagain').hidden = !$('oiadd').hidden || (open.length > 0 && !on) || (!!p.over && open.length > 1);
      if (p.lines) set($('oiadd'), p.lines === 1 ? `Add ${n} line` : `Add ${n} lines`);
      else if (p.back) set($('oiadd'), "Bring back the app's lines"); // (Keep, over lines that are here already)
      else if (set1) set($('oiadd'), set1.add); // (the app's set has these lines already)
      else if (alone) set($('oiadd'), alone === 1 ? `Add ${num(alone)} note` : `Add ${num(alone)} notes`);
    };
    const row = i => {
      const c = open[i], el = $('oichlist').children[i];
      el.querySelector('input').checked = c.on;
      el.querySelector('button').textContent = colorName(c.color);
    };
    $('oicolor').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; open.forEach((c, i) => { if (c.color !== v) { c.color = v; row(i); } }); update(); };
    $('oistart').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; off = v === 'off'; update(); };
    $('oichlist').onchange = e => { const i = e.target.dataset.c; if (i == null) return; open[+i].on = e.target.checked; update(); };
    $('oichlist').onclick = e => { const i = e.target.closest('button')?.dataset.k; if (i == null) return; const c = open[+i]; c.color = c.color === 'w' ? 'b' : 'w'; row(+i); update(); };
    const every = v => { open.forEach((c, i) => { if (c.on !== v) { c.on = v; row(i); } }); update(); };
    $('oiall').onclick = () => every(true);
    $('oinone').onclick = () => every(false);
    $('oiagain').onclick = () => { text = ''; start(); $('oiinput').click(); }; // (the text that gave nothing does not come back)
    $('oiadd').onclick = () => {
      const p = plan(), add = notesOf(p); // (again: his changes may have arrived from another device meanwhile)
      if (!p.lines && !add.count && !p.back && !p.turnOn.length) return update();
      const have = o.notes(), noted = [], added = new Set();
      let left = 0;
      for (const [k, notes] of add.by) {
        const n = addNotes(have[k] || [], o.noteId(k), notes, imp, Date.now());
        noted.push(...n.writes); left += n.left; n.added.forEach(k => added.add(k));
      }
      done(p, o.add(p.writes, imp, noted, p.turnOn), left, added.size, imp);
    };
    update();
  };

  // notes: how many new notes were written; beside new lines they are said under them
  const done = (p, undo, left, notes, imp) => {
    const keys = Object.keys(p.writes), next = p.lines ? o.learn(keys, imp) : null, known = next === 'known';
    const go = known ? () => o.open(keys[0]) : next;
    const said = !notes ? '' : notes === 1 ? `${num(notes)} note added.` : `${num(notes)} notes added.`;
    const head = p.lines ? (p.lines === 1 ? `${num(p.lines)} line added.` : `${num(p.lines)} lines added.`) : p.back ? "The app's lines are asked too." : SET_SAY[p.turnOn[0]]?.done || said || 'No notes added.';
    s.paint(head, `${(p.lines || p.back) && said ? `<p class="oinote">${said}</p>` : ''}${left ? `<p class="oinote">${left === 1 ? '1 note does not fit and is left out.' : `${num(left)} notes do not fit and are left out.`}</p>` : ''}${known ? `<p class="oinote">${p.lines === 1 ? 'You know this line already.' : 'You know these lines already.'}</p>` : ''}<div class="shacts">${go ? `<button type="button" id="oilearn">${known ? 'Open the opening' : 'Learn the next line'}</button>` : ''}<button type="button" class="alt" id="ownundo">Undo</button></div>`);
    if (go) $('oilearn').onclick = () => { s.close(); go(); };
    $('ownundo').onclick = () => { undo(); s.close(); };
  };

  start();
}
