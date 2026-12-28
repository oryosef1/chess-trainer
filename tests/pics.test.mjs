// The app's own pictures (js/pics.js, README "Our own pictures"): every file is there at its size, the rules that pick a picture (the coach's
// face, the end screens' score and confetti, the crest of every tree of both profiles), the alt text in English and Hebrew, the <img> markup
// (lazy, with its size), the service worker (cached when first used, not precached), the page links, and the effects in js/motion.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { STICKERS, CRESTS, FACES, DIR, NATURAL, src, faceOf, scoreOf, cheers, endFace, crestOf, crestsOf, ALT, altOf, img } from '../js/pics.js';
import { roastWeek } from '../js/roast.js';
import { LABELS } from '../js/review.js';
import { PREF_DEF, migratePrefs } from '../js/looks.js';
import { V as VJS } from '../js/version.js'; // the one version (bumped at each release); tests compare to it, never to a literal

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const HE = /[֐-׿]/;
// a WebP's own size (VP8X canvas, or VP8 / VP8L frame)
function webpSize(file) {
  const d = readFileSync(new URL('../' + file, import.meta.url)), tag = d.toString('ascii', 12, 16);
  assert.equal(d.toString('ascii', 0, 4), 'RIFF'); assert.equal(d.toString('ascii', 8, 12), 'WEBP');
  if (tag === 'VP8X') return [1 + d.readUIntLE(24, 3), 1 + d.readUIntLE(27, 3)];
  if (tag === 'VP8L') { const v = d.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  return [d.readUInt16LE(26) & 0x3fff, d.readUInt16LE(28) & 0x3fff];
}

test('every sticker, crest and face is a WebP of its size (256, 192, 192)', () => {
  for (const [kind, ids] of [['sticker', STICKERS], ['crest', CRESTS], ['mascot', FACES]]) for (const id of ids) {
    const f = src(kind, id);
    assert.ok(existsSync(new URL('../' + f, import.meta.url)), `${f} exists`);
    assert.deepEqual(webpSize(f), [NATURAL[kind], NATURAL[kind]], `${f} is ${NATURAL[kind]} px`);
  }
  assert.deepEqual(Object.keys(DIR).sort(), ['crest', 'mascot', 'sticker']);
});

test('a sticker for every card the roast can make (the card ids of js/roast.js)', () => {
  const ids = new Set([...read('js/roast.js').matchAll(/cards\.push\(\{ id: '(\w+)'/g)].map(m => m[1]));
  assert.ok(ids.size >= 10, 'the roast has its 10 cards');
  assert.deepEqual([...ids].sort(), [...STICKERS].sort());
  assert.equal(typeof roastWeek, 'function');
});

test("the coach's face follows the moment: his moves, and an opponent's read from his side", () => {
  const mine = { brilliant: 'proud', great: 'proud', best: 'happy', good: 'happy', excellent: 'happy', inaccuracy: 'thinking', mistake: 'shocked', miss: 'shocked', blunder: 'sad', book: 'neutral', forced: 'neutral' };
  for (const [l, f] of Object.entries(mine)) assert.equal(faceOf(l), f, `his ${l}`);
  for (const l of LABELS) assert.ok(FACES.includes(faceOf(l)) && FACES.includes(faceOf(l, false)), `${l} has a face both ways`);
  assert.equal(faceOf(null), 'neutral'); assert.equal(faceOf(undefined, false), 'neutral');
  assert.equal(faceOf('blunder', false), 'happy', "his opponent's blunder is his chance");
  assert.equal(faceOf('mistake', false), 'happy'); assert.equal(faceOf('miss', false), 'happy');
  assert.equal(faceOf('brilliant', false), 'shocked'); assert.equal(faceOf('inaccuracy', false), 'thinking');
});

test('end screens: the score in the headline, confetti from 80%, the face; empty states are neutral', () => {
  assert.deepEqual(scoreOf('8 of 10 found first time'), { right: 8, total: 10 });
  assert.deepEqual(scoreOf('Calculation: 4 of 5 lines right'), { right: 4, total: 5 });
  assert.deepEqual(scoreOf('<span>2 of 3 lines clean</span> · <span>no mistakes in 1 play-out</span>'), { right: 2, total: 3 });
  assert.deepEqual(scoreOf('5 right, 2 wrong'), { right: 5, total: 7 });
  for (const h of ['Done', 'All done', 'Nothing to do', 'Nothing due right now', 'No endgame mistakes yet', '12 solved', '5 right', '0 of 0 right', '', null]) assert.equal(scoreOf(h), null, h);
  assert.ok(cheers({ right: 8, total: 10 })); assert.ok(cheers({ right: 4, total: 5 })); assert.ok(cheers({ right: 1, total: 1 }));
  assert.ok(!cheers({ right: 7, total: 10 })); assert.ok(!cheers(null)); assert.ok(!cheers({ right: 0, total: 0 }));
  assert.equal(endFace({ right: 9, total: 10 }), 'proud'); assert.equal(endFace({ right: 8, total: 10 }), 'proud');
  assert.equal(endFace({ right: 5, total: 10 }), 'happy'); assert.equal(endFace({ right: 4, total: 10 }), 'thinking'); assert.equal(endFace({ right: 0, total: 6 }), 'thinking');
  assert.equal(endFace(null, 'Done'), 'happy'); assert.equal(endFace(null, 'All done'), 'happy');
  assert.equal(endFace(null, 'Nothing to do'), 'neutral'); assert.equal(endFace(null, 'Coming soon'), 'neutral');
});

test('the crest of every tree: the owner\'s, the second profile\'s swapped ones, and the prep tree (it reuses e4)', () => {
  // the keys and names of TREES in js/app.js, and the second profile's names from js/rep_bini.js
  const app = read('js/app.js'), T = {};
  for (const m of app.matchAll(/^\s+(\w+): \{ key: '(\w+)', name: '([^']+)'[^\n]*?side: '([wb])'[^\n]*$/gm)) T[m[2]] = { key: m[2], name: m[3], side: m[4], prep: /prep: true/.test(m[0]), slot: (/slot: '(\w+)'/.exec(m[0]) || [])[1] };
  assert.deepEqual(Object.keys(T).sort(), ['caro', 'd', 'dragon', 'evans', 'gr', 'kid', 'najdorf', 'qg', 'vienna', 'white']);
  const want = { white: 'e4', dragon: 'dragon', gr: 'grunfeld', d: 'slav', caro: 'caro', najdorf: 'e4', evans: 'e4', vienna: 'e4' };
  for (const [k, id] of Object.entries(want)) assert.equal(crestOf(T[k]), id, k);
  assert.equal(crestOf(T.qg), null); assert.equal(crestOf(T.kid), null); // (no picture of their own yet)
  const bini = read('js/rep_bini.js'), bn = k => (new RegExp(`${k}: \\{ name: '([^']+)'`).exec(bini) || [])[1];
  assert.equal(crestOf({ ...T.caro, name: bn('caro') }), 'scandi', "the second profile's caro tree is its Scandinavian");
  assert.equal(crestOf({ ...T.d, name: bn('d') }), 'grunfeld', "the second profile's d tree is its Grünfeld");
  assert.equal(crestOf({ ...T.white, name: bn('white') }), 'e4');
  for (const id of Object.values(want)) assert.ok(CRESTS.includes(id));
  assert.equal(crestOf(null), null); assert.equal(crestOf({ key: 'x', name: 'Other' }), null);
  assert.deepEqual(crestsOf([T.dragon, T.gr, T.dragon, null, T.najdorf, T.white]), ['dragon', 'grunfeld', 'e4']);
});

test('alt text for every picture, in English and in Hebrew', () => {
  for (const [kind, ids] of [['sticker', STICKERS], ['crest', CRESTS], ['mascot', FACES]]) for (const id of ids) {
    const en = altOf(kind, id, 'en'), he = altOf(kind, id, 'he');
    assert.ok(en && /[A-Za-z]{3}/.test(en) && !HE.test(en), `${kind} ${id}: English alt`);
    assert.ok(he && HE.test(he), `${kind} ${id}: Hebrew alt`);
  }
  assert.equal(Object.keys(ALT.en.sticker).length, STICKERS.length); assert.equal(Object.keys(ALT.he.mascot).length, FACES.length);
});

test('<img> markup: lazy, async decoding, its width and height, its alt in the language, findable by data-pic', () => {
  const h = img('mascot', 'sad', { size: 52, lang: 'he', cls: 'coachfig' });
  assert.match(h, /^<img class="pic pic-mascot coachfig" src="img\/mascot\/sad\.webp" width="52" height="52" loading="lazy" decoding="async" alt="[^"]*[֐-׿][^"]*" data-pic="mascot:sad" data-notr/);
  assert.match(img('mascot', 'sad', { size: 52, eager: true }), /width="52" height="52" loading="eager"/, 'the review coach is eager: no fetch at the first tap');
  assert.match(img('sticker', 'worst'), /width="256" height="256"/, 'the file size by default');
  assert.match(img('crest', 'e4', { size: 26 }), /alt="1\.e4 crest"/);
  assert.equal(img('nope', 'x'), ''); assert.equal(img('crest', ''), '');
  assert.doesNotMatch(img('sticker', 'cover', { lang: 'en' }), /style=/, 'no inline style: the frames are tokens in css/pics.css');
});

test('the service worker caches the pictures when first used (ART, kept), never in the precache; the page links pics.js and pics.css', () => {
  const sw = read('sw.js'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  assert.ok(!/img\/(stickers|crests|mascot)\//.test(shell), 'no sticker, crest or face is precached');
  assert.ok(shell.includes("'./js/pics.js'") && shell.includes("'./css/pics.css'"), 'the code and the styles are in SHELL');
  const pick = sw.slice(sw.indexOf('const pick = '), sw.indexOf('\n', sw.indexOf('const pick = ')));
  assert.match(pick, /img\\\/\(\?:stickers\|crests\|mascot\)\\\/[^?]*\? cacheFirstArt\(req\)/, 'the three folders go to cacheFirstArt');
  assert.equal((/const V = '([\w-]+)'/.exec(sw) || [])[1], VJS, 'sw.js V is js/version.js V'); assert.equal((/const ART = '([\w-]+)'/.exec(sw) || [])[1], 'art-ct-4');
  const html = read('index.html');
  assert.ok(html.includes(`<link rel="modulepreload" href="js/pics.js?v=${VJS}">`) && html.includes('<link rel="stylesheet" href="css/pics.css">'));
});

test('the styles: frames and borders are tokens; the switch hides the coach; the mascot keeps its colours', () => {
  const css = read('css/pics.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i, 'no colour literal in css/pics.css');
  assert.match(css, /body\[data-coach=off\] \.coachfig\{display:none\}/);
  assert.match(css, /\.coachfig\{[^}]*background:var\(--tonal\)[^}]*border:var\(--line-w,1px\) solid var\(--line\)/);
  assert.doesNotMatch(css, /\.(coachfig|pic|crest|rstk)[^{]*\{[^}]*filter:(?!drop-shadow)/, 'no filter recolours a picture (only a drop shadow)');
  for (const sel of ['.rstk', '.oprow .crest', '.opnrep .crest', 'h2 .crest', '.coachfig']) assert.ok(css.includes(sel + '{') || css.includes(sel + ','), `css/pics.css styles ${sel}`);
});

test('confetti: a rank-up once per rank; a lesson on its first finish or a repeat at 100%, never on every repeat', () => {
  const app = read('js/app.js');
  assert.match(app, /motion\.confetti\('rank:' \+ rk\.index\)/);
  assert.match(app, /if \(o\.cheer \?\? PICS\.cheers\(sc\)\) motion\.confetti\(\);/, 'o.cheer decides when given (false too)');
  assert.match(app, /first = !lessonItem\(L\)[\s\S]*?\{ cheer: first \|\| \(total > 0 && right === total\) \}/);
  assert.match(app, /const first = !egItem\(L\)[\s\S]*?\{ cheer: first \|\| ok \}/);
  assert.doesNotMatch(app, /cheer: true/);
});

test('"Show the coach": on by default, kept in the prefs, a switch in Settings with its Hebrew', () => {
  assert.equal(PREF_DEF.coach, true); assert.equal(migratePrefs({}).coach, true); assert.equal(migratePrefs({ coach: false }).coach, false);
  const app = read('js/app.js');
  assert.match(read('js/settingsui.js'), /sw\('coach', 'Show the coach', "The knight beside the coach's words and on end screens"\)/);
  assert.match(app, /b\.dataset\.coach = PREF\.coach === false \? 'off' : 'on'/);
  const he = read('js/i18n-he-looks.js');
  // (keyed as js/i18n.js looks it up: a piece name is masked, "knight" is ⟦0⟧; the literal key never matched, e2e/cards found English left in Settings)
  assert.match(he, /"Show the coach": "[֐-׿ ]+"/); assert.match(he, /"The ⟦0⟧ beside the coach's words and on end screens": "ה⟦0⟧ [֐-׿ ]+"/);
});

test('the effects (js/motion.js): each one is off without motion, keyed once, short, and drawn by CSS from its age', async () => {
  const M = await import('../js/motion.js');
  for (const f of ['sparkle', 'crack', 'confetti', 'flame', 'slap', 'badge', 'fxReset']) assert.equal(typeof M[f], 'function', f);
  // in node (no window) every effect is a no-op
  assert.doesNotThrow(() => { M.sparkle(null, 'a'); M.crack(null, 'b'); M.confetti('c'); M.flame(null, 'd'); M.slap(null); M.badge(null, 'brilliant', 'e'); });
  const js = read('js/motion.js'), fx = js.slice(js.indexOf("/* ---- the art's effects"), js.indexOf('/* ---- haptic tick'));
  for (const f of ['sparkle', 'crack', 'confetti', 'flame', 'slap']) assert.match(fx, new RegExp(`export function ${f}\\([^)]*\\) \\{\\n  if \\(!win\\(\\)[^\\n]*!on\\(\\)`), `${f} returns at once when motion is off`);
  assert.doesNotMatch(fx, /requestAnimationFrame|setInterval|<canvas/, 'no work per frame in JS: CSS animations only');
  const css = read('css/motion.css'), block = css.slice(css.indexOf('@media (prefers-reduced-motion: no-preference)'), css.indexOf('\n}\n'));
  for (const k of ['m-slap', 'm-ring', 'm-twinkle', 'm-crack', 'm-draw', 'm-fall', 'm-ignite', 'm-flicker']) assert.ok(block.includes(`@keyframes ${k} `), `${k} is inside the reduced-motion guard`);
  assert.match(block, /\.rvbadge\[data-mcrack\] \{ animation: m-crack (\d+)ms/); assert.ok(+/m-crack (\d+)ms/.exec(block)[1] <= 300 && +/m-draw (\d+)ms/.exec(block)[1] <= 300, 'the crack lasts 300 ms at most');
  assert.doesNotMatch(block, /infinite[^;]*m-(flicker|ignite)|m-(flicker|ignite)[^;]*infinite/, 'the flame does not burn forever in motion');
  assert.match(block, /m-flicker 760ms ease-in-out 460ms 3/, 'it flickers three times, then rests');
});
