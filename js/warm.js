// Offline after the first visit: what the core pages (Today, Openings, Games, Learn, the board, puzzles) need and the service worker's
// install does not precache: the pieces and board on screen, the pictures, the sounds, the puzzles, the lesson data, the small engine and the
// sign-in code. Fetched by the page once the service worker controls it and it is idle, one file at a time, so neither the first load nor the
// worker's install waits for any of it; the worker keeps each one where it serves it from. A file already in a cache is not asked for again.
// Left out, cached when first used as before: the other sets' pieces and boards, the fonts, the explorer's shards, the Human opponent's nets and
// the full engine. No DOM at import: tests/warm.test.mjs.
import { pieceFile } from './looks.js';
import { FACES, STICKERS, CRESTS, src as picSrc } from './pics.js';
import { CUES, cueFile } from './sounds.js';
import { idleWait } from './idle.js';

// the modules js/fb.js imports (tests/warm.test.mjs checks they are the same files)
const FIREBASE = ['app', 'auth', 'firestore'].map(n => `https://www.gstatic.com/firebasejs/10.12.2/firebase-${n}.js`);
const DATA = ['puzzles', 'lesson-pz', 'lessons2', 'opening-lines', 'positional', 'trades', 'models', 'rookend'].map(n => `data/${n}.json`);
const engine = n => [`engine/${n}.js`, `engine/${n}.wasm`];

// set: the set on screen (an id or 'classic'), board: it has a board image, pack: the sound pack, rating and lo: the player's higher and lower
// puzzle rating (0: not known yet), threads: the threaded engine can run here once the worker isolates the page, seed: the profile's games file
export function coreFiles({ set = 'classic', board = false, pack = 'classic', rating = 0, lo = 0, threads = true, seed = null } = {}) {
  return [
    'lib/cm-assets/pieces/standard.svg',
    ...(set === 'classic' ? [] : [`lib/cm-assets/${pieceFile(set, 'classic')}`, `lib/cm-assets/${pieceFile(set, 'studio')}`]),
    ...(board ? [`img/boards/${set}.webp`] : []),
    ...[['sticker', STICKERS], ['crest', CRESTS], ['mascot', FACES]].flatMap(([kind, ids]) => ids.map(id => picSrc(kind, id))),
    ...(pack === 'classic' ? [] : CUES.map(c => cueFile(pack, c))),
    ...FIREBASE,
    ...DATA,
    // the games that ship for this profile (js/legacy.js seedUrl): the first visit asked for them before the worker was there, and a new version drops its cache
    ...(seed ? [seed] : []),
    // the harder and easier puzzle sets only for who gets them (js/app.js ensurePuzzles: from 2050, up to 1150), with 100 points to spare
    ...(rating >= 1950 ? ['data/puzzles-high.json'] : []),
    ...(lo && lo <= 1250 ? ['data/puzzles-low.json'] : []),
    ...(threads ? engine('sf19-lite-mt') : []),
    ...engine('stockfish-19-lite-single'), // the quick engine, and the board's engine where threads cannot run
  ];
}

// -> the files fetched now. pause: awaited before each download; a failed one (offline, a blocked host) is tried again at the next start
export async function warm(files, { has = u => caches.match(u, { ignoreSearch: true }), get = u => fetch(u, { priority: 'low' }), pause = () => idleWait(2000) } = {}) {
  const got = [];
  for (const u of files) {
    try {
      if (await has(u)) continue;
      await pause();
      const r = await get(u);
      if (!r.ok) continue;
      await r.arrayBuffer(); // read to the end, so the worker's copy is complete
      got.push(u);
    } catch (e) { /* next file */ }
  }
  return got;
}

// files(): read when the fetching starts. Runs when a worker already controls the page and again when a new one takes over (its activate
// dropped the old version's cache). Never with the browser's data saver on.
export function warmSoon(files, { nav = navigator, delay = 6000, run = warm } = {}) {
  const sw = nav.serviceWorker;
  if (!sw || (nav.connection && nav.connection.saveData)) return;
  let chain = Promise.resolve();
  const go = () => setTimeout(() => { chain = chain.then(() => idleWait(5000)).then(() => run(files())).catch(() => {}); }, delay);
  sw.addEventListener('controllerchange', go);
  if (sw.controller) go();
}
