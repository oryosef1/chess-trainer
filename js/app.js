import { Chess } from '../lib/chess.js';
import { Board, restyleBoards, setsReady, setList, flipHook, inlinePieces, piecesReady, piecesInlined } from './board.js';
import * as store from './store.js';
import * as engine from './engine.js';
import * as TB from './tb.js';
import { labelCounts, labelGame, labelMove, accuracy, keyMovesFound, quickPlies, s2Of, QUICK_DEPTH, makeBook, LABV, OWN_BAD, TABLE, LABEL_SYM, LABEL_COLOR, keyMoments, reviewState, graphPoints, evShow, priceOfD5, openingName, LABELS, keyOrder, fixMoments, lostMiss, mistakePlies } from './review.js';
import { monthUrls, olderUrls, splitPgn, pickNew, pickFresh, keyIndex, addKey, findSame, seedFresh, analyseQuick, due as syncDue, EVERY as SYNC_EVERY, RETRY_AT, RECENT_GAME, BACK as SYNC_BACK, SITE_NAME, checkedText, failInfo, failText, relabelInChunks, splitSaved, playable, exportable, seedQueued, queuedOwn, savePendingGame, deepAuto, newestFirst, etaMs, etaText } from './sync.js';
import * as LI from './sites.js'; // games from Lichess (docs/specs/2026-12-19-new-users.md D2)
import { T as RT, LABEL_EN } from './reviewtext.js';
import { tone as VT, opener as VO, signoff as VS, VOICES, NAME as VNAME, BLURB as VBLURB, PREVIEW as VPREV } from './voice.js'; // the coach's voice (docs/specs/2026-12-19-coach-voices.md)
import { hasClocks, clockAt, spentAt, timeStats, clockText, spentText, spentTone, TROUBLE } from './rvtime.js'; // the review's clocks (js/rvtime.js)
import { weekOf, weekAt, argOfKey, keyOfArg, weekGames, roastWeek, labelsOf, labelsOfAsync, labelsReady, compactLabels, primeLabels, MIN_GAMES, MOTIF, pickMotif } from './roast.js';
import { stat as RSTAT } from './roasttext.js';
import { classifyGame, classifyGameAsync, setFensFrom, recheckPlies, fensOf, goodMoves, uciToSan, pvToSan, winFor, resultScore, KINDS, nullMoveFen, PIECE_NAME, pvLoss, evalText, attacksFrom, CLSV, wantGame, threefold, captureNet, takenOf, RECHECK_RULE, creditOf, spotKey, replayLine } from './core.js';
import { keyReview } from './keyrevui.js'; // the game review's start, key moments and end (js/keyrevui.js)
import { bsHtml, bsSet, btns, showLine, menuHtml, installMenu, barFit, barPlace, moveSay, solveSay, oneSentence, concrete, menuAdd, moreBox, wireMore, onMore, oneLine, words, puzzleWhy, barGuard, hintNext } from './bscreen.js';
import { dropLine, dangerOf, winningWords, refuteOk, quizPly, otherLineWith } from './truth.js';
import { ANAV, repairGame } from './pv.js';
import { narrate, explain, explainBetter, lessBest, whyNotText, evalWords, moveWhy, wrongWhy } from './explain.js';
import { PIECES } from './caro.js';
import { WPIECES, WORDER } from './white.js';
import { DPIECES, DORDER } from './dtree.js';
import { DRPIECES, DRORDER } from './dragon.js';
import { GPIECES, GORDER } from './grunfeld.js';
import { NPIECES, NORDER } from './najdorf.js';
import * as SC from './scout.js';
import * as PR from './prep.js';
import { T as PT } from './preptext.js';
import * as RC from './repcat.js';
import * as SR from './starter.js'; // the starter repertoire: the trees of a profile with none of its own, and the switch (Openings)
import * as LEG from './legacy.js';
import * as PF from './profile.js';
import { nameOf, repAt, leftAt, seenIn, warmSeen } from './opening.js';
import * as PZ from './puzzles.js';
import * as BL from './blind.js';
import { T as BT } from './blindtext.js';
import { makeSeeUI } from './blindui.js';
import { ENDGAMES } from './endgames.js';
import { makeRookCUI } from './rookcui.js'; // the rook-endgame course (Endgames > Rook endgames)
import * as RK from './rookc.js';
import { LESSONS as RK_LESSONS } from './rookcdata.js';
import { T as RKT } from './rookctext.js';
import { LESSONS } from './lessons.js';
import { COURSES } from './courses.js';
import * as CD from './cards.js';
import * as PL from './plan.js';
import * as SP from './spar.js';
import { makePersonUI, TABS as PERS_TABS } from './persbotui.js'; // Play a person: a bot built from one real player's games (js/persbot.js)
import { T as PBT } from './persbottext.js';
import * as HU from './human.js'; // the "Human" opponent: Maia-1 picks the move a player of that rating would make (docs/specs/2026-12-19-human-bot.md)
import { T as SPT } from './spartext.js';
const HUT = { loading: 'Loading the human opponent…', failed: "Couldn't load the human opponent: playing the 1500 engine for now", after: 'After the book he plays:', club: 'Like your opponents', human: 'Like a human' };
import { installKeys, mainButtons } from './keys.js';
import { gradeMove, retryPlies, nextPly, nearestPly, sameMove } from './retry.js';
import * as RVL from './rvlines.js';
import { T as LT } from './rvlinestext.js';
import * as PGN from './pgn.js'; // PGN export (a game or the analysis board as text)
import { openShare, closeShare } from './pgnshare.js';
import * as OR from './openreset.js'; // starting an opening over (Openings, More)
import { gameLink } from './gamelink.js'; // the Share sheet
import { T as SHT } from './pgntext.js';
import { idleWait, slicer } from './idle.js';
import { dcLoad, dcSave, movesSig } from './dcache.js';
import { anaArgs, lineShown, gameLineTo, prefixTo, START as ANA_START, posOf as anaPos } from './anahere.js';
import * as DK from './desk.js';
window.__appStarted = true;
// step-by-step lessons go right after the Fundamentals, so they come up early
{ const at = LESSONS.findIndex(L => L.track !== 'Fundamentals'); LESSONS.splice(at < 0 ? LESSONS.length : at, 0, ...COURSES.map(c => ({ ...c, kind: 'course', idea: [c.intro] })), { id: 'bcheck', track: T.lessonTrack, name: T.lesson, kind: 'course', idea: [T.lessonIdea], steps: [], practice: 'bcdrill', build: true }, { id: 'histhreats', track: TT.lessonTrack, name: TT.lesson, kind: 'course', idea: [TT.lessonIdea], steps: [], practice: 'thrdrill', build: true, calc: true }, { id: 'swap', track: ST.lessonTrack, name: ST.lesson, kind: 'course', idea: [ST.idea1a], steps: [], practice: 'swapdrill', build: true, calc: true }, { id: 'finish', track: CT.lessonTrack, name: CT.lesson, kind: 'course', idea: [CT.idea1a], steps: [], practice: 'pundrill', build: true, calc: true, concept: 'simplify' }); }
import { migratePrefs, needsPicker, LOOKS, LOOK_IDS, fontHref, bootBg, logLook, resolveSet, classicBoard, LOOK_SET, skinOf, skinFontHref, skinBg } from './looks.js';
import { initI18n, setLang, getLang, setNames, trNow, heHours, setName } from './i18n.js';
import { day as planDay, weekFocus, learnedFirst, gameStart, FIVE_ITEMS } from './day.js';
import { todayHtml, playHtml, doneHtml, profileButton, backButton } from './todayui.js';
import * as GU from './gamesui.js';
import * as LU from './learnui.js';
import * as PU from './profileui.js';
import * as SG from './settingsui.js';
import { chaptersOf, linesIn, pickNew as pickOpening, nextStep as openingStep, followUp, firstSentence } from './openpage.js';
import { openingsHtml, openingHtml, moreHtml, reviewLabel, nextReason, textReason, findHimHtml, savedHtml, opponentHtml, rememberText } from './openui.js';
import { weekSummary, offerWeek, keepWeek, goalFirst } from './weekly.js';
import { weeklyHtml, weekOffer, weekLink } from './weeklyui.js';
import * as motion from './motion.js';
import * as PICS from './pics.js';
import { rankOf, rankAt, nextRankLevel, RANK_IDS, rankImg } from './rank.js';
import { CUES, SOUND_CHOICES, packFor, cueFile } from './sounds.js';
// Hebrew reads right to left: the page direction follows the language (the rtl class in index.html styles the screens)
const applyDir = () => { document.documentElement.dir = getLang() === 'he' ? 'rtl' : 'ltr'; };
import { nextStep, fixStep, rightToday } from './srs.js';
import { forcingMoves, forcingPairs } from './forcing.js';
import { bcActive, bcToRetire, bcId, blunderItem, blunderPool, safeCandidates, safeItem, itemAt, bcFacts, itemRating, drillRate, bcConsequence, amountWords, temptStored, puzzleItem, pzAccepts, pzFacts, pzPick, unsafeSplit, pzRetires, isPzBc, replyRate, bcRows, bcShownLine } from './bc.js';
import { lineFen, canPick, tapMove, peekDelta, PEEK_MS } from './calcline.js';
import { T } from './bctext.js';
import { swapOf } from './see.js';
import { swapId, staticId, gameItem, staticItem, itemAt as swapItemAt, swapChips, swapRating, swapCandidates, pickItems, playoutNew, playoutMoves, playoutPlay, playoutStop, playoutRight, needsTakeKeep, takeKeepAnswer, swapFacts } from './swap.js';
import { T as ST, swapSteps, swapExplain } from './swaptext.js';
import { servedByDrill, convId, punishItem, punishPool, controlCandidates, controlItem, convItemAt, idGame, acceptedOf, judgeMove, recordOk, legalCount, convNumbers, convRating, pickConv, looseFree, looseOf, holdFloor, holdStep, HOLD_MOVES, capturesOfMoved } from './conv.js';
import { T as CT } from './convtext.js';
import { convLessonSteps } from './convlesson.js';
import { threatStands, punSay, extendLine } from './facts.js';
import { threatAt, thrItemAt, thrPool, thrPick, thrId, thrFacts, parryKind, ownerOf, thrQueue, refMoves, thrSearchGame, THR_V } from './threat.js';
import { T as TT } from './thrtext.js';
import { makeReplyUI } from './replyui.js';
import { makeSlowUI } from './slowpzui.js'; // Slow puzzles (#slow): 5 a day, no clock (docs/specs/2026-12-22-slow-puzzles.md)
import { slowStatus } from './slowpz.js';
import { T as RCT } from './replytext.js';
import { makeStructUI } from './structui.js';
import { judgeOwnMove } from './ownstruct.js';
import { makeResume, contentId } from './resume.js';
import * as SW from './struct.js';
import { T as SWT, PER as SWP } from './structtext.js';
import { structureIdOf } from './gamestruct.js';
import * as FP from './fairplay.js';
import * as RM from './remind.js'; // the daily reminder as a calendar file (no server)
import * as MG from './merge.js'; // merging what two devices saved (cards, deck items, settings): the start from this device's copy and the held writes
import * as SU from './skillui.js'; // the Skills page: a rating per skill, its trend and the moments behind it
import * as SX from './stats.js'; // one truth about him (docs/specs/2026-12-19-one-truth.md): every stat label, its window and the one name of each weak spot
import { memo } from './memo.js';
import { coreFiles, warmSoon } from './warm.js';
import { keepOff, BOARDS, CONTROLS, TITLES } from './keepoff.js';
import { K as KT, WORD as SKW, WINDOW as SKWIN, HOW as SKHOW, TRAINERS as SKTR, RATING_OF as SKRAT, THROWN_KIND, BOOK_NAMES, MEAN as SKMEAN, EV_TAG, insightText } from './skilltext.js'; // the skill card's words (docs/specs/2026-12-18-skills.md)

// Whose games these are: the Chess.com username, kept in the saved data (S.meta.ccUser).
let USER = '';
// The profile's config, in its saved data (S.meta; docs/specs/2026-12-19-new-users.md section 0):
//   rep     its opening trees, by catalogue id (js/repcat.js): none until he picks them
//   games   which games come in: 'rapid' (10 minutes and more, the default) or 'blitz' (rapid and blitz from 3 minutes; never bullet)
//   rules   the game rules (3 rated games a day, stop after 2 losses, an hour's break after a loss): off by default
//   seed    games analysed offline that ship with the app (js/legacy.js seedUrl): none by default
//   owner   the lessons' "mine" positions come from this profile's games (they ship without the opponents' names: his own games name them)
//   legacy  the texts of the claude.ai version (bringing over its backup, "Send Claude a screenshot", a repertoire built in a chat)
//   cfg     the config's version. Written once at a start (applyConfig, js/profile.js configure): Or's and Bini's profiles get theirs
//           (js/legacy.js), any other profile with a username or saved progress the defaults above. A fresh profile (no username, nothing
//           saved) has none: Today welcomes it (vWelcome) until the first run is built. This device keeps a copy (keepCfg) for a start whose
//           saved data does not load.
const configured = () => !!S.meta.cfg;
const seedUrl = () => LEG.seedUrl(S.meta.seed);
// localhost ?dev (memory mode, nothing saved) opens as the browser tests' player (js/legacy.js), ?dev&fresh as a stranger with no username
// (?dev&loadfail: the saved data "does not load", for the e2e of training without saving: e2e/deor.mjs)
const devUser = () => (/[?&](fresh|loadfail)\b/.test(location.search) ? '' : LEG.DEV_USER);
// The seed file of a profile, requested once and taken by loadSeed: the request starts as soon as the profile's saved settings are read
// (store.loadAll's onMeta, while its games, reviews and cards still load), so the download runs meanwhile. Never for a profile without one.
let seedReq = null;
function seedFetch(url) {
  if (seedReq && seedReq.url === url) return seedReq.p;
  const p = fetch(url).then(r => r.json());
  seedReq = { url, p }; p.catch(() => { if (seedReq && seedReq.p === p) seedReq = null; });
  return p;
}
// The seed request starts as soon as the account is known, before its saved data is read (as v44 did; the request waited for the saved
// settings in v45, so the 3.6 MB download began only when the games' own download did, on one slow link, and the load went past the "stuck"
// screen). The device's copy of the config (ctCfg:<uid>:<profile>, kept by keepCfg) names the seed; a device from v44 has only the Chess.com
// name (ccUser:<profile>), which js/legacy.js turns into the config. It is the copy of the account that is signing in, never of the last
// one this device saw: its uid is the one Firebase persisted (persistedUid, before the sign-in finishes), ?dev's own uid, or at the latest
// the signed-in one (load()). Nothing for another account's or a stranger's profile (no seed in it).
const devUid = () => { const m = /[?&]uid=([\w-]+)/.exec(location.search); return m ? m[1] : 'dev'; };
function earlySeed(uid) {
  try {
    if (!uid) return;
    const prof = store.currentProfile();
    let cfg = JSON.parse(localStorage.getItem(`ctCfg:${uid}:${prof}`) || 'null');
    if (!cfg || !cfg.seed) { const u = localStorage.getItem('ccUser:' + prof) || localStorage.getItem(`ccUser:${uid}:${prof}`); if (u) { cfg = { ccUser: u }; LEG.migrate(cfg, u); } }
    const url = cfg && LEG.seedUrl(cfg.seed);
    if (url) seedFetch(url).catch(() => {});
  } catch (e) { /* no storage: the request starts when the saved settings are read */ }
}
// the uid Firebase persisted for the account that signs in (its IndexedDB, or localStorage where it falls back to that): a read of a few ms
// that runs beside the Firebase modules loading. '' when there is none (a first sign-in) or it cannot be read.
function persistedUid() {
  return new Promise(res => {
    try {
      for (const k of Object.keys(localStorage)) if (/^firebase:authUser:/.test(k)) { const u = JSON.parse(localStorage.getItem(k) || 'null'); if (u && u.uid) return res(String(u.uid)); }
      const rq = indexedDB.open('firebaseLocalStorageDb');
      rq.onupgradeneeded = () => rq.transaction.abort(); // (a device that never signed in: nothing is created here)
      rq.onerror = () => res('');
      rq.onsuccess = () => {
        const db = rq.result, done = v => { try { db.close(); } catch (e) { /* closed */ } res(v); };
        try {
          if (!db.objectStoreNames.contains('firebaseLocalStorage')) return done('');
          const g = db.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAll();
          g.onsuccess = () => { const r = (g.result || []).find(x => /^firebase:authUser:/.test(x.fbase_key)); done((r && r.value && r.value.uid) || ''); };
          g.onerror = () => done('');
        } catch (e) { done(''); }
      };
    } catch (e) { res(''); }
  });
}
if (/[?&]dev\b/.test(location.search)) earlySeed(devUid()); else persistedUid().then(earlySeed);
// which games come in (S.meta.games). Import and the background sync both go through parsePgn.
const gamesMode = () => (S.meta && S.meta.games) || 'rapid';
const isBlitz = () => gamesMode() === 'blitz';   // a blitz profile brings in rapid and blitz games: its screens never say "rapid" alone
// Where a profile's games come from (Settings, kept in S.meta): S.meta.source 'chesscom' (the default), 'lichess' or 'both' (js/sites.js), the
// Chess.com username in S.meta.ccUser (USER) and the Lichess one in S.meta.liUser. Sync and Import ask the sites of the source.
const liUser = () => String((S.meta && S.meta.liUser) || '').toLowerCase();
// a new player who said he plays no games online (the welcome), and has given no name since: nothing asks him for games
const noOnline = () => !!S.meta.noSite && !USER && !liUser();
const fromSite = k => LI.sitesOf(S.meta).includes(k) && (k === 'lichess' ? !!liUser() : !!USER);
// The main site: whose rating series every rating number reads (js/stats.js). The profile's only site; for a player on both, the one he picked in
// Settings, by default the one with the most rated games in the last 90 days, worked out once and kept (one game never switches it).
function mainSite() {
  const src = LI.sourceOf(S.meta);
  if (src !== 'both') return src;
  if (S.meta.mainSite !== 'chesscom' && S.meta.mainSite !== 'lichess') { S.meta.mainSite = SX.mainSiteOf(S.games); if (!S.loadError) saveMeta(); }
  return S.meta.mainSite;
}
// his usernames as the screens show them ("Chess.com: name", "Lichess: name", or both); site and name are never translated
const acctHtml = (tag = 'b') => LI.sitesOf(S.meta).map(k => `<span data-notr>${k === 'lichess' ? 'Lichess' : 'Chess.com'}: </span><${tag} data-notr>${esc(k === 'lichess' ? liUser() : USER)}</${tag}>`).join('<span data-notr> · </span>');
const hasRep = () => RC.hasRep(S.meta && SR.effRep(S.meta));
const DAY = 86400000;
const $ = s => document.querySelector(s);
const view = $('#view');
// a paragraph of a helpbox; a list is one sentence a span, so each has its Hebrew
const sentences = l => `<p>${[].concat(l).map(x => `<span>${esc(x)}</span>`).join(' ')}</p>`;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// a player's name or username: never translated, and isolated so a Latin name cannot flip the Hebrew line around it
const nm = v => `<bdi data-notr>${esc(v)}</bdi>`;
const localDate = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const addDays = (dateStr, n) => { const [y, m, d] = dateStr.split('-').map(Number); return localDate(new Date(y, m - 1, d + n).getTime()); };
const blitzOf = g => { const b = parseInt(g.tc, 10); return b > 0 && b < 600; };
const fmtTc = tc => { const [b, i] = String(tc).split('+'); return +b ? `${Math.round(+b / 60)}+${i || 0}` : String(tc); };
// inside a sentence the date is written "Dec 15" in Hebrew mode too: i18n.js mask() turns it into one placeholder and writes it the Hebrew way; shortDateL is for a date that stands alone (data-notr)
const shortDate = t => new Date(t).toLocaleDateString(getLang() === 'he' ? 'en-US' : undefined, { day: 'numeric', month: 'short' });
// the W / L / D badge of a game (Hebrew: won, lost, drawn)
const wld = r => getLang() === 'he' ? (r === 'win' ? 'נ' : r === 'loss' ? 'ה' : 'ת') : (r === 'win' ? 'W' : r === 'loss' ? 'L' : 'D');
const shortDateL = t => new Date(t).toLocaleDateString(getLang() === 'he' ? 'he-IL' : undefined, { day: 'numeric', month: 'short' });
const mmss = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// the villains are the weak-spot kinds (js/stats.js KINDS, keyed by FIX_KEY), named by the glossary; 'trade' (a classifyGame kind) reads as miscount
export const VILLAINS = { ...Object.fromEntries(SX.KINDS.map(k => [k, { name: SX.NAMES[k].name, you: SX.NAMES[k].you }])), trade: { name: SX.NAMES.miscount.name, you: SX.NAMES.miscount.you } };


/* ---------------- icons ---------------- */
// line icons, one per kind of training; each group has its own colour
const ICONS = {
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  bolt: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/><path d="M12 7.5V12l3 2"/>',
  flag: '<path d="M5.5 21V3.5"/><path d="M5.5 4h11l-2.5 4 2.5 4h-11"/>',
  book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3"/><path d="M8 7.5h7"/>',
  board: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 12h17M12 3.5v17"/><path d="M3.5 7.75h8.5M12 16.25h8.5" opacity=".35"/>',
  tree: '<circle cx="6" cy="18" r="2.5"/><circle cx="6" cy="5.5" r="2.5"/><circle cx="18" cy="8" r="2.5"/><path d="M6 8v7.5"/><path d="M18 10.5c0 4-4 5-10.5 6"/>',
  puzzle: '<path d="M9.5 3.5h5v2.2a1.8 1.8 0 1 0 3.6 0V3.5h2.4v6h-2.2a1.8 1.8 0 1 0 0 3.6h2.2v7.4h-6v-2.2a1.8 1.8 0 1 0-3.6 0v2.2H3.5v-6h2.2a1.8 1.8 0 1 0 0-3.6H3.5v-7.4z"/>',
  repeat: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5"/><path d="M20 3.5v5h-5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5"/><path d="M4 20.5v-5h5"/>',
  crown: '<path d="M3.5 8l4 3.5L12 5l4.5 6.5 4-3.5-1.5 10h-14z"/><path d="M5 20.5h14"/>',
  reply: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6v1"/>',
  swords: '<path d="M14.5 17.5L3.5 6.5V3.5h3l11 11"/><path d="M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5l3-3h3v3l-3 3"/><path d="M5 14l4 4M7 17l-3 3"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5"/>',
  scale: '<path d="M12 3.5v17M7 20.5h10"/><path d="M5 7.5h14"/><path d="M5 7.5l-2.5 6a3 3 0 0 0 5 0z"/><path d="M19 7.5l-2.5 6a3 3 0 0 0 5 0z"/>',
  rook: '<path d="M6.5 20.5h11M7.5 17.5h9l-1-7h-7z"/><path d="M7 10.5V4.5h2.2v2h1.7v-2h2.2v2h1.7v-2H17v6"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  layers: '<path d="M12 3.5l8.5 4.5-8.5 4.5L3.5 8z"/><path d="M3.5 12.5l8.5 4.5 8.5-4.5"/>',
  fire: '<path d="M12 21c-4 0-6.5-2.7-6.5-6.2 0-4.3 4-6.3 4.5-10.3 3 1.5 4.5 4 4.5 6.5 1-.5 1.8-1.6 2-3 1.4 1.5 2 3.3 2 5 0 4.5-2.5 8-6.5 8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
};
// the area colours are tokens of the look (--a-<key>, --a-<key>-ink, --a-<key>-edge)
const GC = { ...Object.fromEntries(['tactics', 'calc', 'mine', 'endgames', 'lessons', 'play', 'openings'].map(k => [k, `var(--a-${k})`])), see: 'var(--a-calc)' }; // See it blind has the colour of Calculation
// a bare line icon in the text's own colour, for the review's pills and buttons (no tile behind it, whatever the look does to .ic)
const rvi = name => `<svg class="rvi" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
const ic = (name, color = 'var(--soft)', cls = '') => `<span class="ic ${cls}" style="--c:${color}" aria-hidden="true"><svg viewBox="0 0 24 24">${ICONS[name] || ''}</svg></span>`;

// a small "?" that opens a short explanation: the secondary text of a screen lives behind it, not in the way (css/buttons.css .qm)
const qm = html => `<details class="qm"><summary aria-label="What is this?">?</summary><div class="qmb">${html}</div></details>`;

/* ---------------- state ---------------- */
const S = { games: [], queue: [], byId: {}, byRid: {}, cls: {}, clsStale: new Set(), labels: {}, labm: {}, skf: {}, openings: null, reviews: {}, deck: {}, cards: {}, meta: {}, imported: new Set(), seedCount: 0,
  roast: { sync: false, popped: false }, // the weekly roast: has the first sync of this session finished, was the pop-up shown
  sync: { running: null, cur: null, pct: 0, line: null, err: null, errAt: 0, ready: null, fetching: false, fetchErr: null, chkMem: {}, skip: new Map() } };

/* ---------------- settings (per device) ---------------- */
const PREF = (() => {
  let raw = {}; try { raw = JSON.parse(localStorage.getItem('prefs1') || '{}') || {}; } catch (e) { raw = {}; }
  const p = migratePrefs(raw);
  if (!('look' in raw) || !('set' in raw) || 'pieces' in raw || !raw.modeMig) try { localStorage.setItem('prefs1', JSON.stringify(p)); } catch (e) { /* no storage */ } // the migrations run once
  return p;
})();
// the mode on screen: Settings -> Colours, for every look and every set skin (a skin has both variants; its own mode is only the one it was drawn in)
const modeNow = () => PREF.mode;
const darkNow = () => modeNow() === 'dark' || (modeNow() === 'auto' && !!window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
// the look's font link (one per look, only the current look's fonts load); `previews` adds the others' for the look previews
function lookFont(id, extra = false) {
  const href = fontHref(id); let l = document.querySelector(extra ? `link[data-lookfont="${id}"]` : '#lookfont');
  if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.crossOrigin = 'anonymous'; if (extra) l.dataset.lookfont = id; else l.id = 'lookfont'; document.head.appendChild(l); }
  if (l.getAttribute('href') !== href) l.href = href;
}
// the skin's display font (one link, only the current skin's; none without a skin)
function skinFont(sk) {
  let l = document.getElementById('skinfont');
  if (!sk) { if (l) l.remove(); return; }
  if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.crossOrigin = 'anonymous'; l.id = 'skinfont'; document.head.appendChild(l); }
  const href = skinFontHref(sk); if (l.getAttribute('href') !== href) l.href = href;
}
function applyPrefs() {
  const b = document.body, h = document.documentElement;
  for (const c of [...b.classList]) if (/^(bt|tx)-/.test(c)) b.classList.remove(c);
  b.classList.add('bt-' + classicBoard(PREF.board), 'tx-' + PREF.text); // bt-*: the Classic set's board colours
  b.dataset.set = PREF.set; b.dataset.shape = PREF.shape || 'classic'; b.dataset.coords = PREF.coords ? 'on' : 'off'; b.dataset.coach = PREF.coach === false ? 'off' : 'on'; // Settings -> Show the coach (css/pics.css)
  const sk = skinOf(PREF), mode = modeNow(); // a set skin colours the whole app over the look; the mode (data-theme, or the system's while auto) picks its light or dark variant
  h.dataset.look = PREF.look; if (sk) h.dataset.skin = sk; else delete h.dataset.skin;
  if (mode === 'auto') delete h.dataset.theme; else h.dataset.theme = mode;
  restyleBoards(); // the boards on screen show the new set (or the new look's own) at once
  h.style.removeProperty('background'); // the head script's boot colour gives way to the look's --band
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = sk ? skinBg(sk, darkNow() ? 'dark' : 'light') : bootBg(PREF.look, darkNow() ? 'dark' : 'light');
  syncModeBtn();
  lookFont(PREF.look); skinFont(sk);
}
function setPref(k, v) { PREF[k] = v; try { localStorage.setItem('prefs1', JSON.stringify(PREF)); } catch (e) { /* no storage */ } applyPrefs(); }
// choose a look (Settings or the one-time picker): applies at once, remembers, logs the change in S.meta.lookLog
function setLook(id) {
  if (!LOOKS[id]) return;
  const from = PREF.look; PREF.lookAsked = true; setPref('look', id);
  if (from !== id) { logLook(S.meta, from, id); saveMeta(); }
}
applyPrefs();
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (modeNow() === 'auto') applyPrefs(); }); } catch (e) { /* old browser */ }
// the move-label colours are data (js/review.js): written to CSS variables once, the same in every look
for (const [k, v] of Object.entries(LABEL_COLOR)) document.documentElement.style.setProperty('--lb-' + k, v);
// <body data-screen="<route name>">: a hook for the looks
const setScreen = () => { const n = (location.hash.replace('#', '') || (S.meta.introDone ? 'today' : 'intro')).split('-')[0]; if (document.body.dataset.screen !== n) document.body.dataset.screen = n; };
setScreen(); addEventListener('hashchange', setScreen); new MutationObserver(setScreen).observe(document.getElementById('view'), { childList: true });
// the area a screen belongs to (its colour): the top bar of an area's screens carries data-area
const AREA_OF = { tr: '', tactics: 'tactics', slow: 'tactics', rush: 'tactics', vision: 'tactics', blind: 'tactics', see: 'calc', patterns: 'tactics', villains: 'tactics', calc: 'calc', swapdrill: 'calc', bcdrill: 'calc', thrdrill: 'calc', rcdrill: 'calc', bforce: 'calc', trades: 'calc', refute: 'calc', convert: 'calc', pundrill: 'mine', game: 'mine', deck: 'mine', boss: 'mine', warmup: 'mine', fix: 'mine', endgames: 'endgames', eg: 'endgames', rookend: 'endgames', lessons: 'lessons', lesson: 'lessons', play: 'play', analysis: 'play',
  caro: 'openings', white: 'openings', dtree: 'openings', dragon: 'openings', grtree: 'openings', spar: 'openings', surprise: 'openings', scout: 'openings', prep: 'openings', cards: 'openings', caroline: 'openings', whiteline: 'openings', dline: 'openings', dragonline: 'openings', grline: 'openings', najdorf: 'openings', najline: 'openings' };
const areaOfHash = () => { const n = (location.hash.replace('#', '') || 'today').split('-'); return n[0] === 'tr' ? (n[1] === 'see' ? 'calc' : n[1] || '') : AREA_OF[n[0]] || ''; };
const buzz = ms => { if (PREF.vibe) try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
// a primary button (not .alt, .ghost, a chip or a back arrow) gives an 8ms tick when the Vibration switch is on
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && !b.disabled && !b.matches('.alt, .ghost, .x, .tmb, .bsz, .chips button, [role=tab]')) motion.tick(!!PREF.vibe); }, true);
// A double tap presses one button, never the one that came up under the finger after the first tap (Next, then Hint there counted as a miss;
// the last Next, then Done there left the end screen unread). The same button drawn again (▶) still takes every tap.
{ let was = null, key = ''; document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (!b) return; const k = b.id || b.textContent; if (e.detail > 1 && was && b !== was && k !== key) { e.stopImmediatePropagation(); e.preventDefault(); return; } was = b; key = k; }, true); }
// a small chess piece as an icon (the Classic pieces: vector, they read at icon size on every look)
const pi = (id, cls = '') => `<span class="pi ${cls}" aria-hidden="true"><svg viewBox="0 0 40 40"><use href="lib/cm-assets/pieces/standard.svg#${id}"/></svg></span>`;

/* ---------------- sound ---------------- */
// Classic is today's synthesized tones; the club, arcade and study packs are sounds/<pack>/<cue>.wav played through Web Audio
// (decoded once, the buffer reused; a quick repeat restarts the cue and never more than two play at once).
let ac = null, forced = false;
const audioCtx = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; };
function tone(freq, dur = 0.07, type = 'triangle', vol = 0.22) {
  if (!PREF.sound && !forced) return;
  try {
    const c = audioCtx(), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur);
  } catch (e) { /* no sound */ }
}
const SYNTH = {
  move: () => tone(520), capture: () => tone(300, 0.09),
  check: () => { tone(700, 0.06); setTimeout(() => tone(520, 0.1), 70); },
  good: () => { tone(660, 0.09); setTimeout(() => tone(880, 0.12), 90); },
  bad: () => tone(180, 0.18, 'sawtooth', 0.12),
};
const bufs = new Map(), pend = new Map(), voices = [];
const soundPack = () => packFor(PREF.sounds, PREF.look);
function loadCue(pack, cue) {
  const k = pack + '/' + cue; if (bufs.has(k)) return Promise.resolve(bufs.get(k)); if (pend.has(k)) return pend.get(k);
  const p = fetch(cueFile(pack, cue)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error('no file'))).then(b => audioCtx().decodeAudioData(b))
    .then(buf => { bufs.set(k, buf); pend.delete(k); return buf; }).catch(() => { pend.delete(k); return null; });
  pend.set(k, p); return p;
}
const preloadPack = () => { const pk = soundPack(); if (pk !== 'classic' && PREF.sound) for (const c of CUES) loadCue(pk, c); };
function playBuf(buf, cue) {
  try {
    const c = audioCtx(), src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; g.gain.value = 0.9; src.connect(g); g.connect(c.destination);
    for (const v of voices.filter(v => v.cue === cue)) { v.dead = true; try { v.src.stop(); } catch (e) { /* ended */ } }
    while (voices.filter(v => !v.dead).length >= 2) { const v = voices.find(v => !v.dead); v.dead = true; try { v.src.stop(); } catch (e) { /* ended */ } }
    const v = { cue, src, dead: false }; voices.push(v); src.onended = () => { v.dead = true; const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); };
    src.start();
  } catch (e) { /* no sound */ }
}
function playCue(cue, pack = soundPack(), force = false) {
  if (!PREF.sound && !force) return;
  const syn = () => { forced = force; try { SYNTH[cue](); } finally { forced = false; } };
  if (pack === 'classic') return syn();
  const buf = bufs.get(pack + '/' + cue);
  if (buf) return playBuf(buf, cue);
  loadCue(pack, cue).then(b => b ? playBuf(b, cue) : syn());
}
const previewPack = pack => { playCue('good', pack, true); setTimeout(() => playCue('move', pack, true), 450); };
document.addEventListener('pointerdown', preloadPack, { once: true, capture: true });
const sfx = {
  move: () => playCue('move'), capture: () => playCue('capture'), check: () => playCue('check'),
  good: () => { playCue('good'); buzz(25); motion.good(); },
  bad: () => { playCue('bad'); buzz([60, 40, 60]); motion.bad(); },
};
const moveSound = mv => (mv && /[+#]/.test(mv.san || '') ? sfx.check : mv && mv.captured ? sfx.capture : sfx.move)();

/* ---------------- loading ---------------- */
// Bump when core.js classification changes, so stored results get recomputed.
async function load() {
  // the stored games and the saved progress load at the same time (and the list of profiles with them: the start waits for it after)
  const mode = await store.open(hintUid());
  earlySeed(uidNow()); // (before the next line forgets another account's copies: the signed-in account's own copy, if the persisted uid did not start the request already)
  forgetOtherAccount(); // (another account on this device: nothing of the last one's profiles is used)
  S.profilesP = store.loadProfiles();
  if (mode === 'db') await loadSaved();
  else if (/[?&]loadfail\b/.test(location.search)) S.loadError = 'unavailable (?dev&loadfail)';
  if (!S.loadError) await decideUser(true);
}
// The seed's games are part of the first screen when the seed is at hand; on a slow link the start does not wait for it: after bootLeft(2200) the first
// screen is drawn from what is in, the seed goes on loading and its games come in when it is read (a failed load is tried again, seedRetry).
// the start's waits on the network end at these moments (ms since the page began; at least BOOT_MIN from now): the first screen is up in about 3 s
const BOOT_MIN = 80, bootLeft = at => Math.max(BOOT_MIN, at - (typeof performance !== 'undefined' ? performance.now() : 0));
// "Open offline" on the stuck screen (index.html): the start stops waiting for the network and goes on with what this device has
let openOfflineGo = null;
const openOffline = new Promise(r => { openOfflineGo = r; });
window.__openOffline = () => { store.giveUp(); openOfflineGo(2); bootNote('Opening offline…'); };
function seedLate(w) {
  w.then(() => { S.games.sort((a, b) => b.end - a.end); routeIdle(); }, () => seedRetry(1));
}
function seedRetry(n) {
  if (S.seedCount || n > 8) return;
  setTimeout(() => { if (S.seedCount || !seedUrl()) return; loadSeed().then(() => { S.games.sort((a, b) => b.end - a.end); routeIdle(); }, () => seedRetry(n + 1)); }, Math.min(60000, 5000 * n));
}
async function decideUser(boot = false) {
  const m = S.meta || {}, mode = store.storageMode();
  // the username is in the saved data; a save from before usernames (an old backup) names it in its games (js/profile.js inferUser); a page
  // that can't save is ?dev. A fresh profile has none until the welcome asks it; a name its games give is asked once there (S.inferred).
  const inferred = m.ccUser || m.liUser ? '' : PF.inferUser(S.games); // (a profile with a Lichess name only: its games name his Lichess account)
  USER = (m.ccUser || (inferred || m.liUser || m.noSite ? '' : mode !== 'db' ? devUser() : '')).toLowerCase(); // (a profile with only a Lichess name is nobody's on Chess.com)
  S.inferred = USER ? '' : inferred;
  if (USER && uidNow()) try { localStorage.setItem(devKey('ccUser'), USER); } catch (e) { /* no storage */ }
  applyConfig();
  if (seedUrl() && !S.seedCount) seedFetch(seedUrl()).catch(() => {}); // downloads while the move cards are made
  ensureCards();
  if (seedUrl() && !S.seedCount) {
    const w = loadSeed();
    if (!boot) await w;
    else {
      if (!S.returning) bootNote('Loading your games…'); // (a first start has little to show without them: it waits longer, and the loading screen says so)
      const first = await Promise.race([w.then(() => 1, () => 0), new Promise(r => setTimeout(r, S.returning ? bootLeft(2200) : bootLeft(25000))), openOffline]);
      if (!first) seedLate(w);
    }
  }
  S.games.sort((a, b) => b.end - a.end);
}
const hasProgress = () => !!(S.games.length || S.imported.size || Object.keys(S.deck).length || (S.meta.xp || {}).total);
// The profile's config (see `configured`): written once (js/profile.js configure: a legacy profile's own, else the defaults once it has a
// username or saved progress) and saved; this device keeps a copy; the trees follow it.
function applyConfig() {
  const data = hasProgress();
  if (!S.inferred && PF.configure(S.meta, USER, { data }) && !S.loadError) saveMeta(); // (a name its games give waits for his yes)
  if (!S.loadError) keepCfg(S.meta, USER);
  applyRep();
}
// this device's copy of the profile's config and username (js/profile.js cfgCopy), kept each time its saved data loads
const keepCfg = (meta, user) => { if (uidNow()) try { localStorage.setItem(devKey('ctCfg'), JSON.stringify(PF.cfgCopy(meta, user))); } catch (e) { /* no storage */ } };
const cfgKept = () => { if (!uidNow()) return null; try { return JSON.parse(localStorage.getItem(devKey('ctCfg')) || 'null'); } catch (e) { return null; } };
// What this device keeps of a profile (its config copy, ctCfg; its username, ccUser) is keyed by the signed-in account (its Firebase uid;
// ?dev: 'dev', or ?dev&uid=<x> for the e2e) and the profile, and goes when he signs out or another account signs in on this device.
const uidNow = () => (store.user && store.user.uid) || (store.storageMode() === 'memory' ? devUid() : '');
const devKey = k => `${k}:${uidNow()}:${store.currentProfile()}`;
// where he is in a multi-step screen, kept on this device so a reload comes back to it (js/resume.js)
const AT = makeResume({ scope: () => `${uidNow()}:${store.currentProfile()}` });
window.addEventListener('hashchange', () => AT.away());
function forgetAccount() { try { for (const k of Object.keys(localStorage)) if (/^(ctCfg|ccUser|ctAt):/.test(k)) localStorage.removeItem(k); localStorage.removeItem('ctUid'); } catch (e) { /* no storage */ } }
function forgetOtherAccount() { const uid = uidNow(); let last = null; try { last = localStorage.getItem('ctUid'); } catch (e) { /* no storage */ } if (last === uid) return; forgetAccount(); try { localStorage.setItem('ctUid', uid); } catch (e) { /* no storage */ } }
// the texts of the claude.ai version: for a legacy profile (before its saved data is in: as this device last saw it)
const legacyNow = () => !!(S.meta.cfg ? S.meta.legacy : (cfgKept() || {}).legacy);
// The saved progress did not load and he trains without saving: as the profile this device last opened, with its config as this device
// kept it (its username alone on a device from before the copy), so his trees and seed are there. Nothing is saved meanwhile.
async function offlineProfile() {
  let c = cfgKept();
  if (!c && uidNow()) try { const u = localStorage.getItem(devKey('ccUser')); if (u) c = { ccUser: u }; } catch (e) { /* no storage */ }
  PF.cfgRestore(S.meta, c);
  USER = String(S.meta.ccUser || '').toLowerCase();
  applyConfig();
  if (seedUrl() && !S.seedCount) await loadSeed();
}
// The saved settings are in and the games still loading (store.loadAll): a profile whose config names a seed starts its download now, and
// the head start walks its trees (bootWarm). The config is read as applyConfig will make it (a legacy profile's first start too), on a copy.
function metaEarly(meta) {
  const m = JSON.parse(JSON.stringify(meta || {}));
  LEG.migrate(m, m.ccUser);
  if (m.ccUser || m.cfg) keepCfg(m); // (read before the games: kept even when they then fail to load)
  const url = LEG.seedUrl(m.seed);
  if (url && !S.seedCount) seedFetch(url).catch(() => {});
  bootWarm(SR.effRep(m), url);
}
// While the seed loads nothing is fetched or analysed: the games it covers may be in the saved queue, and a month's games would not know them yet
// (a sync started by the app coming back to the front in that time queued them again, and the phone analysed what the seed already had).
// It is always let go: when the load ends or throws, and after SEED_HOLD_MS at the latest (a seed request that hangs must not stop the games from
// arriving). fetchNew waits for it; it does not give up and wait for the next visit.
let seedHold = 0, seedWaiters = [];
const SEED_HOLD_MS = 45000;
async function holdSeed(work, ms = S.seedHoldMs || SEED_HOLD_MS) {
  seedHold++; let freed = false;
  const free = () => { if (freed) return; freed = true; seedHold--; if (!seedHold) for (const r of seedWaiters.splice(0)) r(); };
  const t = setTimeout(free, ms);
  try { return await work(); } finally { clearTimeout(t); free(); }
}
const seedIdle = () => (seedHold ? new Promise(r => seedWaiters.push(r)) : Promise.resolve());
const loadSeed = () => holdSeed(loadSeed2);
const seedCovers = g => !!(S.seedIds && (S.seedIds.has(g.id) || (g.san && findSame(S.seedKeys, g))));
async function loadSeed2() {
  const p = seedFetch(seedUrl()); seedReq = null; // taken: its games become the app's (a later load fetches afresh)
  try { (globalThis.__stage ||= []).push([Math.round(performance.now()), 'seed']); } catch (e) { /* none */ }
  const seed = await p;
  try { globalThis.__stage.push([Math.round(performance.now()), 'seed read']); } catch (e) { /* none */ }
  S.seedCount = seed.length;
  S.seedIds = new Set(seed.map(g => g.id)); S.seedKeys = keyIndex(seed); // (enqueue never queues a game the seed has)
  S.seedOpp = new Map(seed.map(g => [g.end, g.opp])); S.gamesV = (S.gamesV || 0) + 1; // (the lessons' own-game positions: oppOfEnd)
  const fresh = new Set(seedFresh(seed, S.games)); // the same game already stored under another id (a pasted one) is not added twice
  const idx = keyIndex(S.games), later = [];
  const queued = seedQueued(seed, S.queue); // seed game -> its copy waiting in the saved queue (queued by an older version, whose seed ended earlier)
  if (queued.size) { const gone = new Set(queued.values()); S.queue = S.queue.filter(x => !gone.has(x)); S.gamesV++; }
  for (const g of seed) {
    const have = S.byId[g.id] || (fresh.has(g) ? null : findSame(idx, g)); // by id, or the same game stored under another id
    const q = queued.get(g); // it leaves the queue, analysed: the seed's game takes its place, with what it had of its own
    if (q && S.sync.cur === q) S.sync.skip.set(q.id, g); // (being analysed now: the analysis stops, pumpQueue drops it)
    if (!have && !fresh.has(g)) continue;
    if (have) {
      if (q && q.id !== have.id) store.remove('games', q.id).catch(() => {});
      if (have.id === g.id) S.imported.delete(g.id);
      // a stored copy from before the deeper check takes the seed's deeper analysis; one without the seed's threat searches takes them (they depend
      // only on the positions, so a copy whose ev was replaced keeps them too)
      let took = false;
      if (g.thr && g.thr.p) { const P = (have.thr ||= { v: THR_V, p: {} }).p; for (const [k, v] of Object.entries(g.thr.p)) if (!P[k]) { P[k] = v; took = true; } }
      if (g.deep && !have.deep) { have.ev = g.ev; have.deep = g.deep; if (g.anav) have.anav = g.anav; S.cls[have.id] = classifyGame(have); setLabels(have); store.put('games', have.id, gameDoc(have)).catch(() => {}); }
      else if (took) later.push(have); // classified again (and stored) in idle slices after the first screen
      continue;
    }
    const own = q ? queuedOwn(q, g) : {}, mine = Object.keys(own).length > 0;
    const game = mine ? { ...own, ...g, id: q.id } : g;
    if (!mine) Object.defineProperty(game, 'seed', { value: true }); // from the seed file, never stored: its lines are repaired offline (tools/repair_pv.mjs), not by repairKick
    addGame(game, game.clsv === CLSV ? game.cls : undefined);
    if (q && mine) { S.imported.add(game.id); store.put('games', game.id, gameDoc(game)).catch(() => {}); } // (his own data on it is kept: the stored copy is the finished game)
    else if (q) store.remove('games', q.id).catch(() => {}); // the saved queue loses it: the next start does not queue it again
  }
  S.games.sort((a, b) => b.end - a.end);
  clsLater(later);
}
// ---- web version: Google sign-in ----
const fbUser = () => store.bootUser(hintUid());
function signInScreen(msg = '') {
  // Google's sign-in popup can't report back to an isolated page: sign in on the plain page (?signin)
  if (self.crossOriginIsolated && !/[?&]signin\b/.test(location.search)) { location.replace('./?signin' + (msg ? '&why=' + encodeURIComponent(msg) : '') + location.hash); return; }
  if (!msg) { const m = /[?&]why=([^&#]*)/.exec(location.search); if (m) msg = decodeURIComponent(m[1]); }
  document.body.classList.add('setup');
  view.innerHTML = `<section class="hero next" style="margin-top:40px"><div class="nx">${ic('board', 'var(--brand)', 'big')}<div><h2>Chess trainer</h2><p>Sign in with Google. Your progress is saved to your account, on your phone and your computer.</p></div></div>
    <button type="button" id="gsign">Sign in with Google</button><p class="msg bad" id="smsg">${esc(msg)}</p></section>`;
  $('#gsign').onclick = async () => {
    $('#gsign').disabled = true; $('#smsg').textContent = '';
    try { const u = await store.signIn(); if (u) location.replace('./' + location.hash); }
    catch (e) { $('#gsign').disabled = false; $('#smsg').replaceChildren('Sign-in failed.', ' ', asIs(e.code || e.message)); }
  };
}
// bring over the progress saved in the Claude version (Me, Save backup file there)
function backupPicker(el, after) {
  // (the browser's own "Choose File / No file chosen" is English whatever the app's language: a styled button and the chosen file's name instead)
  el.innerHTML = `<label class="btnlink" for="bkf"><span>Choose backup file</span></label><input type="file" id="bkf" accept=".json,application/json" style="position:absolute;width:1px;height:1px;opacity:0"><p class="soft" id="bkname" data-notr></p><p class="msg" id="bkm"></p>`;
  $('#bkf').onchange = async () => {
    const f = $('#bkf').files[0]; if (!f) return; $('#bkname').textContent = f.name;
    let data; try { data = JSON.parse(await f.text()); } catch (e) { $('#bkm').className = 'msg bad'; $('#bkm').textContent = "That file isn't a backup from Chess trainer."; return; }
    if (!data.meta) { $('#bkm').className = 'msg bad'; $('#bkm').textContent = "That file isn't a backup from Chess trainer."; return; }
    $('#bkf').disabled = true; $('#bkm').className = 'msg';
    if (store.storageMode() !== 'db') { // localhost ?dev: no database, so fill the memory and re-render (nothing is saved)
      try { await loadBackupMemory(data); $('#bkm').className = 'msg ok'; $('#bkm').textContent = 'Loaded into memory.'; if (after) after(); route(); }
      catch (e) { $('#bkf').disabled = false; $('#bkm').className = 'msg bad'; $('#bkm').innerHTML = `<span>It did not work:</span> <bdi data-notr>${esc(e.code || e.message)}</bdi>`; }
      return;
    }
    try {
      await store.importBackup(data, (k, n) => { $('#bkm').textContent = `Bringing over your progress: ${k} of ${n}…`; });
      $('#bkm').className = 'msg ok'; $('#bkm').textContent = 'Done. Opening your progress…';
      setTimeout(() => { if (after) after(); location.reload(); }, 900);
    } catch (e) { $('#bkf').disabled = false; $('#bkm').className = 'msg bad'; $('#bkm').innerHTML = `<span>It did not work:</span> <bdi data-notr>${esc(e.code || e.message)}</bdi>`; }
  };
}
// Memory mode (localhost ?dev): load a backup into the store's memory and the app state S, as loadSaved + decideUser would after a real import.
async function loadBackupMemory(data) {
  const all = store.importBackupMemory(data);
  S.meta = all.meta;
  for (const g of S.games.filter(x => S.imported.has(x.id))) { delete S.byId[g.id]; delete S.byRid[g.rid]; delete S.cls[g.id]; delete S.labels[g.id]; }
  S.games = S.games.filter(x => !S.imported.has(x.id)); S.imported = new Set(); S.queue = []; S.gamesV = (S.gamesV || 0) + 1;
  const sp0 = splitSaved(all.games, { byId: S.byId }); S.queue = sp0.queue; // a game still being analysed waits in the queue, never in the games list
  const keys0 = keyIndex(S.games);
  for (const g of sp0.finished) {
    if (S.byId[g.id] || findSame(keys0, g)) continue; // the same game stored twice under two ids shows once
    addKey(keys0, g);
    addGame(g, g.clsv === CLSV ? g.cls : undefined); S.imported.add(g.id);
  }
  S.reviews = {}; for (const r of all.reviews) S.reviews[r.id] = r;
  { const sp = store.splitCards(all.deck); S.deck = {}; for (const d of sp.deck) S.deck[d.id] = d; S.cards = sp.cards; }
  const inferred = S.meta.ccUser || S.meta.liUser ? '' : PF.inferUser(all.games); // a backup from before usernames: its games name him, asked once on the welcome
  USER = (S.meta.ccUser || (inferred || S.meta.liUser || S.meta.noSite ? '' : devUser())).toLowerCase();
  S.inferred = USER ? '' : inferred;
  applyConfig(); ensureCards();
  if (seedUrl() && !S.seedCount) await loadSeed();
  S.games.sort((a, b) => b.end - a.end);
  if (!seedUrl()) S.seedCount = 0;
  pruneDeck(); await ensureConvOk(); refMig(); // (the owner rule needs drill D's file)
  syncKick(); // (only with ?sync)
  repairKick(); quickKick(); // (only with ?repair; ?quick)
  window.__backupLoaded = { games: all.games.length, deck: all.deck.length, reviews: all.reviews.length, at: Date.now() }; // for the e2e tests
}
// Today for a fresh profile (no username, nothing saved): the first run (docs/specs/2026-12-19-new-users.md D1-D5) is not built yet, so a
// welcome card with the username form, which imports need to pick his side of each game, and the backup file of an earlier save. The
// first-run lane replaces it. Once the name is saved the profile has its config (the defaults) and Today is its plan.
function vWelcome() {
  const ask = S.inferred, fresh = !hasProgress(); // (the day's length is asked of a new profile only: one with progress keeps its own)
  view.innerHTML = `${pageHead('Today', profileButton(trNow('Profile')))}<section class="card" id="welcome"><h2>Welcome to Chess trainer</h2>
      <p>It trains you on your own games.</p>
      ${ask ? `<div class="helpbox" id="whoask"><p><b>Is this your Chess.com username?</b></p><p class="big" data-notr>${esc(ask)}</p>
        <div class="row"><button type="button" id="whoyes">Yes</button><button type="button" class="alt" id="whochange">Change</button></div></div>` : ''}
      <div id="whoform" ${ask ? 'hidden' : ''}>
      <div class="chips" id="wsite" role="group" aria-label="Where do you play?"><button type="button" data-site="chesscom" class="on" aria-pressed="true" data-notr>Chess.com</button><button type="button" data-site="lichess" aria-pressed="false" data-notr>Lichess</button></div>
      <label for="ccu"><b id="ccul">Your Chess.com username</b></label>
      <input id="ccu" class="field" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(USER || ask || '')}">
      <p class="soft">Your rapid games come in by themselves.</p>
      <label for="ccr"><b>Your rapid rating, roughly</b></label>
      <input id="ccr" inputmode="numeric" placeholder="${esc(trNow('for example 1200'))}" autocomplete="off" class="field" value="${S.meta.selfRating || ''}">
      <p class="soft">Puzzles and the engine start at your level. If you don't know, leave it empty.</p>
      ${fresh ? `<p><b>How long do you want to train a day?</b></p>
      <div class="chips" id="whours" role="group" aria-label="How long do you want to train a day?">${[[0.5, '30 min'], [1, '1 hour'], [2, '2 hours or more']].map(([h, t]) => `<button type="button" data-h="${h}" class="${h === 1 ? 'on' : ''}" aria-pressed="${h === 1}">${t}</button>`).join('')}</div>` : ''}
      <div class="row"><button type="button" id="ccgo">Start</button><button type="button" class="ghost" id="ccno">I don't play online</button></div><p class="msg" id="ccmsg" role="status"></p>
      <details class="helpbox" style="margin-top:12px"><summary><b>Bring over progress from a backup file</b></summary><p>Replaces this profile's progress with the backup's.</p><div id="bkin"></div></details></div></section>`;
  const done = () => { const h = S.games.length && !S.meta.introDone ? '#intro-1' : '#today'; if (location.hash === h) route(); else location.hash = h; };
  let hours = 1;
  for (const b of view.querySelectorAll('#whours button')) b.onclick = () => {
    hours = Number(b.dataset.h);
    for (const o of view.querySelectorAll('#whours button')) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); }
  };
  let site = 'chesscom';
  const say = (t, bad = true) => { const m = $('#ccmsg'); if (m) { m.className = bad ? 'msg bad' : 'msg'; m.textContent = t ? trNow(t) : ''; } };
  for (const b of view.querySelectorAll('#wsite button')) b.onclick = () => {
    site = b.dataset.site; say('');
    for (const o of view.querySelectorAll('#wsite button')) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); }
    $('#ccul').textContent = trNow(site === 'lichess' ? 'Your Lichess username' : 'Your Chess.com username');
  };
  // what both ways in keep: the rating he typed, and the length of his day
  const keep = () => {
    const rr = +($('#ccr').value || '').replace(/\D/g, ''); if (rr >= 300 && rr <= 3200) S.meta.selfRating = rr;
    if (fresh) S.meta.dayHours ??= hours;
  };
  const go1 = async () => {
    const u = $('#ccu').value.trim().toLowerCase(), li = site === 'lichess';
    if (!(li ? LI.LI_NAME : /^[a-z0-9_-]{3,25}$/).test(u)) return say(li ? 'Type your username as it shows on Lichess.' : 'Type your username as it shows on Chess.com.');
    $('#ccgo').disabled = true; say(li ? 'Checking Lichess…' : 'Checking Chess.com…', false);
    const no = li ? syncOn() && await noLiPlayer(u) : await noCcPlayer(u) && 'missing'; // (a test run in memory asks nothing outside: noCcPlayer)
    if (!$('#ccgo')) return; // he left the page meanwhile
    if (no) {
      $('#ccgo').disabled = false;
      if (no === 'closed') return say('That Lichess account is closed.');
      const m = $('#ccmsg'); m.className = 'msg bad'; m.innerHTML = li ? noLiHtml(u) : noCcHtml(u); return;
    }
    keep(); await (li ? setLiName(u) : setUsername(u)); done();
  };
  // no name at all: the profile is made from his rating (1000 when he gives none), and nothing asks him for games (noOnline)
  $('#ccno').onclick = () => {
    keep(); S.meta.selfRating ||= 1000; S.meta.noSite = true;
    if (!S.loadError) saveMeta();
    applyConfig(); ensureCards(); done();
  };
  $('#ccgo').onclick = go1; $('#ccu').onkeydown = e => { if (e.key === 'Enter') go1(); };
  if (ask) { $('#whoyes').onclick = async () => { $('#whoyes').disabled = true; await setUsername(ask); done(); }; $('#whochange').onclick = () => { $('#whoask').hidden = true; $('#whoform').hidden = false; $('#ccu').focus(); }; }
  backupPicker($('#bkin'));
}
// A mistyped Chess.com name brings no games and nothing ever says why, so it is asked before it is kept. true only when Chess.com answers
// that there is no such player: offline, slow or busy, the name is kept. (The app itself only: a test run in memory asks nothing outside.)
async function noCcPlayer(u) {
  if (!syncOn()) return false;
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 6000);
  try { return (await fetch(FP.playerUrl(u), { signal: ac.signal })).status === 404; }
  catch (e) { return false; }
  finally { clearTimeout(t); }
}
const noCcHtml = u => `<span>No Chess.com player called</span> <b data-notr>${esc(u)}</b>.`;
// the same for Lichess (the welcome, Settings) -> 'missing' | 'closed' | null (there, or it cannot be told)
async function noLiPlayer(li) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 6000);
  let u = null;
  try { u = await LI.LIQ.run(LI.userUrl(li), { headers: { Accept: 'application/json' }, signal: ac.signal }, async r => (r.status === 404 ? { missing: true } : r.ok ? r.json() : null)); } catch (e) { u = null; }
  finally { clearTimeout(t); }
  return u && u.missing ? 'missing' : u && (u.disabled || u.closed) ? 'closed' : null;
}
const noLiHtml = li => `<span>No Lichess player called</span> <b data-notr>${esc(li)}</b>.`;
// A Lichess name given at the welcome: that site is where his games come from (Settings has both)
async function setLiName(li) {
  S.meta.source = 'lichess'; S.meta.liUser = li; S.meta.liCur = { u: li, t: null }; S.inferred = '';
  chkSet({ tried: 0 }); if (!S.loadError) saveMeta(); applyConfig(); ensureCards();
  if (syncOn()) fetchNew({ force: true }).then(() => pumpQueue()).catch(() => {});
}
// A username saved (the welcome, its yes, Settings). A profile without a config gets one (a legacy name its own, any other the defaults);
// one that has a config keeps it, unless the new name is a legacy one and the profile has no trees or seed of its own yet: then it takes that
// legacy config (a typo of a legacy name fixed in Settings; js/legacy.js adopt).
async function setUsername(u) {
  USER = u; S.meta.ccUser = u; S.inferred = '';
  if (uidNow()) try { localStorage.setItem(devKey('ccUser'), u); } catch (e) { /* no storage */ }
  if (S.meta.cfg && !RC.hasRep(S.meta.rep) && !S.meta.seed) LEG.adopt(S.meta, u);
  if (!S.loadError) saveMeta();
  applyConfig(); ensureCards(); // (a stranger's name gives the defaults, a legacy one its own config)
  if (seedUrl() && !S.seedCount) await loadSeed();
  chkSet({ tried: 0 }); if (syncOn()) fetchNew({ force: true }).then(() => pumpQueue()).catch(() => {}); // his games are asked for at once, not at the next tick
}
// The uid this device last signed in with (ctUid): the start goes on with it when Firebase's own sign-in check is slow (store.bootUser)
function hintUid() { try { return localStorage.getItem('ctUid') || ''; } catch (e) { return ''; } }
// the games of a stored list into the app's state; -> { relabel, reclass } (stored before the labels / an older classification: they are redone after the first screen)
function ingestGames(finished) {
  const relabel = [], reclass = [];
  const keys0 = keyIndex(S.games);
  for (const g of finished) {
    if (S.byId[g.id] || findSame(keys0, g)) continue; // the same game stored twice under two ids shows once
    addKey(keys0, g);
    const fresh = g.clsv === CLSV ? g.cls : null, needLab = g.labv !== LABV, stale = !fresh && g.cls && Array.isArray(g.cls.events) ? g.cls : null;
    addGame(g, fresh || stale || undefined, { lazy: needLab }); S.imported.add(g.id);
    if (stale) reclass.push(g); // an older classification: shown until it is classified again, after the first screen (clsLater)
    if (needLab) relabel.push(g); else if (!fresh && !stale) store.put('games', g.id, gameDoc(g)).catch(() => {}); // keep the result for next time
  }
  relabelLater(relabel); clsLater(reclass);
  return { relabel, reclass };
}
// progress of the saved data's download, shown under the loading skeleton (and on the stuck screen)
const bootNote = t => { try { const el = document.getElementById('bootnote'); if (el) el.textContent = t; } catch (e) { /* no page */ } };
const bootCount = { games: 0, reviews: 0, deck: 0 };
function bootProgress(name, n) { bootCount[name] = n; const t = ['games', 'reviews', 'deck'].map(k => `${bootCount[k]} ${k}`).join(', '); bootNote(`Loading your progress: ${t}…`); }
// in place, so what the screens and a drill in progress hold stays the live object
function replaceInPlace(target, src) { for (const k of Object.keys(target)) if (!(k in src)) delete target[k]; Object.assign(target, JSON.parse(JSON.stringify(src))); return target; }
const jcopy = x => JSON.parse(JSON.stringify(x));
// What this device wrote and the server has not acknowledged (store.journalLoad: the app was closed offline, or while the start was still holding its
// writes) merges into what was just loaded, the way the start's own merge does (js/merge.js); `all` is changed in place. -> the keys to write again
// (those where the merge differs from the server's copy); the others are dropped from the journal.
function applyJournal(all, prior) {
  const rewrite = [], deck = new Map(all.deck.map(d => [d.id, d]));
  for (const j of prior.docs) {
    if (j.key === 'meta') {
      if (j.body && j.body.__delete) { store.journalDrop(j.key); continue; }
      const merged = MG.mergeMeta(prior.base, store.unpackDoc(j.body), all.meta || {});
      if (MG.same(merged, all.meta || {})) store.journalDrop(j.key); else { all.meta = merged; rewrite.push(j); }
    } else if (j.coll === 'deck') {
      const theirs = deck.get(j.id);
      if (j.body && j.body.__delete) { all.deck = all.deck.filter(d => d.id !== j.id); deck.delete(j.id); if (theirs) rewrite.push(j); else store.journalDrop(j.key); continue; }
      if (/^cards-/.test(j.id)) {
        const ours = store.unpackCards(j.body), th = theirs ? store.unpackCards(theirs) : null;
        const map = MG.mergeCards(ours.cards || {}, th ? th.cards : {}), doc = store.unpackDoc({ ...store.packCards(ours.tree || j.id.slice(6), map), v: store.SCHEMA });
        all.deck = all.deck.filter(d => d.id !== j.id); all.deck.push(doc); deck.set(j.id, doc);
        if (th && MG.same(map, th.cards)) store.journalDrop(j.key); else rewrite.push(j);
      } else {
        const ours = store.unpackDoc(j.body), w = theirs ? MG.mergeItem(ours, store.unpackDoc(theirs)) : ours;
        if (theirs && w !== ours) { store.journalDrop(j.key); continue; } // (the server's is the later one: nothing of ours to write)
        all.deck = all.deck.filter(d => d.id !== j.id); all.deck.push(ours); deck.set(j.id, ours); rewrite.push(j);
      }
    }
  }
  return rewrite;
}
// the merged documents go to the store again (held while the start still syncs), replacing the journal's older copies
function rewriteJournal(rewrite) {
  if (rewrite.some(j => j.coll === 'deck')) stampDeck();
  for (const j of rewrite) {
    if (j.key === 'meta') saveMeta();
    else if (j.body && j.body.__delete) store.remove(j.coll, j.id).catch(() => {});
    else if (/^cards-/.test(j.id)) { const k = j.id.slice(6); if (S.cards[k]) store.putCards(k, S.cards[k]).catch(() => {}); }
    else if (S.deck[j.id]) store.put('deck', j.id, S.deck[j.id]).catch(() => {});
  }
}
async function loadSaved() {
  try {
    S.returning = store.returning(); // (this device read the whole profile before: its start does not wait on the network for the seed)
    const all = await store.loadAll(metaEarly, bootProgress);
    S.loadError = null;
    const prior = await store.journalLoad(); // (writes this device made and the server never acknowledged)
    const baseMeta = jcopy(all.meta || {}); // (what the server or this device's copy had: the settings' changes since are measured against it)
    store.setBase(baseMeta);
    const rewrite = prior ? applyJournal(all, prior) : [];
    S.meta = all.meta || {};
    const sp0 = splitSaved(all.games, { queue: S.queue, cur: S.sync.cur, byId: S.byId }); // a game still being analysed waits in the queue, never in the games list
    S.queue = sp0.queue;
    ingestGames(sp0.finished);
    for (const r of all.reviews) S.reviews[r.id] = r;
    { const sp = store.splitCards(all.deck); S.deck = {}; for (const d of sp.deck) S.deck[d.id] = d; S.cards = sp.cards; } // the card documents are kept out of the deck
    S.games.sort((a, b) => b.end - a.end);
    pruneDeck();
    if (all.fromCache) startRefresh(all, baseMeta);
    rewriteJournal(rewrite);
  } catch (e) { S.loadError = e.code || e.message || 'unknown'; }
}
// ---- the start from this device's copy (store.loadAll's fromCache): the server's copy is read in the background and merged ----
// Nothing is replaced wholesale (js/merge.js): the settings merge three ways against the copy the start began from, cards and deck items go one by
// one to the later review, a game, review or card document the device lacks is added, a document this device deleted since the start stays deleted.
// Until the merge is done the settings and the deck documents are not written (store.holdWrites), and the device keeps them (the journal).
let refreshing = false, refreshTries = 0, syncNote = null;
function syncShow(t) {
  if (!syncNote) { syncNote = document.createElement('p'); syncNote.id = 'syncstate'; syncNote.className = 'savestate'; syncNote.setAttribute('role', 'status'); syncNote.style.left = 'auto'; syncNote.style.right = '10px'; document.body.appendChild(syncNote); keepOff(syncNote, BOARDS, CONTROLS); }
  syncNote.textContent = t;
}
// The settings and deck writes are held until `first`, then `read` every few seconds, answers: with the server's copy, which is merged in, or with null
// (nothing was saved elsewhere: the held writes go out as they are and the screen is left alone)
function holdAndSync(baseMeta, first, read) {
  S.metaBase = baseMeta; S.syncing = true;
  store.holdWrites(S.metaBase); // (the documents a stale copy could overwrite are written once the server's are merged in)
  const done = srv => {
    try { if (srv) mergeServer(srv); else store.releaseWrites((coll, id, body) => body); } catch (e) { console.error('merge', e); return again({ code: 'merge', message: String(e && e.message) }); } // (the writes stay held, and on the device)
    S.syncing = false; refreshTries = 0; refreshing = false; if (syncNote) syncShow(''); if (srv) routeIdle();
  };
  const again = e => {
    refreshing = false; refreshTries++;
    if (e && (e.code === 'permission-denied' || e.code === 'unauthenticated')) { syncShow(''); return; }
    syncShow('Not synced yet: using the copy on this device');
    setTimeout(() => retryRefresh(), Math.min(30000, 3000 * 2 ** Math.min(refreshTries, 4)));
  };
  refreshing = true;
  first().then(done, again);
  S.refreshNow = () => { if (S.syncing && !refreshing) retryRefresh(); };
  function retryRefresh() { if (!S.syncing || refreshing) return; refreshing = true; read().then(done, again); }
}
// the start from this device's copy: the server's is already on its way
function startRefresh(all, baseMeta) {
  syncShow('Syncing…');
  holdAndSync(baseMeta, () => all.refresh, () => { syncShow('Syncing…'); return store.reload(null); });
}
// An open app does not see what another device saved meanwhile, and its next write of the settings or of a deck document would replace it. So after
// being offline, or untouched for a while, those writes are held and what the server has is looked at first
const AWAY_MS = 10 * 60 * 1000;
let usedAt = Date.now();
// One try. The saves already on their way are waited for: the server's copy holds them, so what it is measured against must too (store.serverBase
// moves when one is acknowledged). Then the settings alone are read: as this device knows them, nothing was saved elsewhere that a held write could
// replace (a deck write stamps them, stampDeck). Otherwise the whole copy is read, to be merged.
async function readSince() {
  await store.writesSettled();
  S.metaBase = store.serverBase();
  if (MG.equalDoc((await store.readMeta()) || {}, S.metaBase || {})) return null;
  syncShow('Syncing…');
  return store.reload(null);
}
function catchUp(offline = false) {
  if (S.syncing || !routed || S.loadError || store.storageMode() !== 'db') return;
  holdAndSync(store.serverBase(), offline ? () => Promise.reject({ code: 'offline' }) : readSince, readSince);
}
function stampDeck() { S.meta.deckAt = Date.now(); saveMeta(); }
store.onDeckSave(() => { if (routed && !S.loadError) stampDeck(); }); // (before the first screen only the start's own upkeep writes, over a copy not yet held)
function backAfterAway() { const away = Date.now() - usedAt > (S.awayMs || AWAY_MS); usedAt = Date.now(); if (away) catchUp(); }
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, backAfterAway, true); // (capture: before the tap's own handler writes)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') backAfterAway(); });
window.addEventListener('offline', () => catchUp(true));
window.addEventListener('online', () => { if (S.refreshNow) S.refreshNow(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.refreshNow) S.refreshNow(); });
function mergeServer(srv) {
  const theirsMeta = srv.meta || {}, spack = body => store.pack(jcopy({ ...body, v: store.SCHEMA }));
  // settings: three ways (the copy the start began from, ours, the server's)
  const mergedMeta = MG.mergeMeta(S.metaBase, S.meta, theirsMeta), metaChanged = !MG.same(mergedMeta, S.meta);
  if (metaChanged) replaceInPlace(S.meta, mergedMeta);
  // games: the ones this device lacks (and a game still being analysed that is not in our queue)
  const gone = d => store.wasRemoved('games', d.id);
  const sp = splitSaved(srv.games.filter(g => !gone(g)), { queue: S.queue, cur: S.sync.cur, byId: S.byId });
  S.queue = sp.queue;
  const n0 = S.games.length;
  ingestGames(sp.finished);
  if (S.games.length !== n0) { S.games.sort((a, b) => b.end - a.end); S.gamesV = (S.gamesV || 0) + 1; }
  for (const r of srv.reviews) if (!S.reviews[r.id] && !store.wasRemoved('reviews', r.id)) S.reviews[r.id] = r;
  // deck items: the later graded of the two (in place: a drill that holds an item keeps the live one); cards: card by card
  applyResets(); // an opening started over on the other device: its old progress goes first, here and in the server's copy, so it wins over nothing
  const spl = pruneResets(store.splitCards(srv.deck.filter(d => !store.wasRemoved('deck', d.id) || relearned(d)))), srvDeck = new Map(spl.deck.map(d => [d.id, d]));
  for (const d of spl.deck) { const mine = S.deck[d.id]; if (!mine) S.deck[d.id] = d; else if (MG.mergeItem(mine, d) === d && !MG.same(mine, d)) replaceInPlace(mine, d); }
  for (const [k, theirs] of Object.entries(spl.cards)) { const mine = (S.cards[k] ||= {}); replaceInPlace(mine, MG.mergeCards(mine, theirs)); }
  S.metaBase = jcopy(theirsMeta);
  store.setBase(theirsMeta);
  // the writes that were held go out now, as the merge left them; one the server already has is dropped
  if (store.heldDeck()) stampDeck(); // (the merge may have left the other device's later stamp: it must see ours change)
  store.releaseWrites((coll, id, body) => {
    if (coll === null) return MG.same(S.meta, theirsMeta) ? null : spack(S.meta);
    if (body && body.__delete && !(coll === 'deck' && S.deck[id])) return body; // (a line dropped here with a reset and learned again on the other device is back in S.deck: it stays)
    if (/^cards-/.test(id)) { const k = id.slice(6), map = S.cards[k], th = spl.cards[k]; if (!map) return null; return th && MG.same(map, th) ? null : spack(store.packCards(k, map)); }
    const it = S.deck[id], th = srvDeck.get(id); if (!it) return null;
    return th && MG.same(it, th) ? null : spack(it);
  });
  if (metaChanged) { try { applyConfig(); } catch (e) { /* the screens read S.meta as it is */ } }
}
// The database holds at most 25,000 documents. Missed puzzles pile up, so once the deck is big,
// drop the ones you have solved several times in a row and not seen for a month (up to 400 a visit).
function pruneDeck() {
  swapMig();
  const items = Object.values(S.deck);
  for (const x of items) if (OR.expired(x, Date.now())) { delete S.deck[x.id]; store.remove('deck', x.id).catch(() => {}); } // (what an opening started over had, kept 90 days)
  if (items.length < 12000) return;
  const old = Date.now() - 30 * DAY;
  const drop = items.filter(x => ((x.kind === 'puz' || x.kind === 'calc' || x.kind === 'bc' || x.kind === 'swap' || x.kind === 'pun' || x.kind === 'thr') && x.step >= 2 && (x.last || 0) < old) || ((x.kind === 'ref' || x.kind === 'trd') && x.step >= 4 && (x.last || 0) < old)).slice(0, 150);
  for (const x of drop) { delete S.deck[x.id]; store.remove('deck', x.id).catch(() => {}); }
}
// Re-check a game's key moments with a deep search (see recheckPlies in core.js), round after round,
// because a deeper eval can reveal a new key moment. Marks checked positions with d:1. Returns how many changed.
// Its searches are background ones (the engine serves screens first). `save(g)` keeps a game being analysed in the background (a pending game).
// resume: its searches go on after a stop instead of starting over (the review's check, which a Retry's search stops; js/engine.js requeue)
async function deepCheck(g, onStep = null, sid = null, { save = null, stale = null, resume = false } = {}) {
  if (onStep) onStep(0, 0);
  const fens = fensOf(g); let k = 0, total = 0;
  // endgames with 7 pieces or fewer: the tablebase's exact result replaces the engine's guess
  for (let i = 0; i < g.ev.length; i++) {
    if (!g.ev[i] || g.ev[i].tb || TB.pieces(fens[i]) > 7) continue;
    if (sid != null && sid !== SID) return -1;
    const res = await TB.probe(fens[i]); if (!res) continue;
    const stm = fens[i].split(' ')[1] === 'w' ? 1 : -1, val = c => (c === 'win' ? 1500 : c === 'loss' ? -1500 : 0) * stm;
    const mine = fens[i].split(' ')[1] === g.color;
    const seen = new Set(), lines = [];
    for (const m of res.moves) { if (seen.has(m.cat) && lines.length >= 1 && !mine) break; lines.push({ t: 'c', v: val(m.cat), pv: [m.uci], tb: 1 }); seen.add(m.cat); if (lines.length >= (mine ? 3 : 1)) break; }
    if (!lines.length) lines.push({ t: 'c', v: val(res.cat), pv: [], tb: 1 });
    g.ev[i] = { b: res.best ? res.best.uci : null, l: lines, d: 1, tb: 1 };
  }
  for (let round = 0; round < 3; round++) {
    const plies = recheckPlies(g);
    if (!round && g.lev) { for (const i of LI.levPlies(g)) if (!plies.includes(i)) plies.push(i); plies.sort((x, y) => x - y); } // where Lichess's deeper look flags a move the quick pass did not (js/sites.js)
    if (!plies.length) break;
    total += plies.length;
    for (const i of plies) {
      if (sid != null && sid !== SID) return -1;
      if (stale && stale()) return -1;
      if (onStep) onStep(++k, total);
      const mine = fens[i].split(' ')[1] === g.color;
      const r = await engine.search(fens[i], { nodes: engine.budget('deep'), multipv: mine ? 3 : 1, bg: true, full: true, resume }); // the same budget for both sides; lines of 6+ plies (js/pv.js)
      if (!r.l.length) return -1; // cancelled
      g.ev[i] = { ...r, d: 1 };
      if (save && k % 3 === 0) save(g);
    }
  }
  const rule = !g.deep ? RECHECK_RULE : g.deep.r >= 2 ? g.deep.r : null; // a game first checked with an older rule stays on it (recheckPlies), so opening it never starts a new round of deep work
  g.deep = { engine: engine.kind(), at: Date.now(), ...(rule ? { r: rule } : {}) }; // r: 2 = checked with the rule that also looks at his losing moves of 10; 3 = his moves by the same rule as yours
  const dv = S.meta.devices && S.meta.devices[engine.isPhone() ? 'phone' : 'pc'];
  if (!dv || dv.kind !== engine.kind() || Date.now() - dv.at > 7 * DAY) noteDevice();
  return k;
}
// The quick search of the labels (js/review.js QUICK_DEPTH; js/engine.js quickMove, an engine of its own: the main engine's hash is never
// touched): every move whose Brilliant or Great waits on it gets ev.q, the move the quick search chooses there. A position whose search fails
// is skipped for this session (QK.bad, logged) and the rest go on. -> { k: positions searched, failed }, or null when stopped (`stale`).
// A Brilliant whose stored second line is in the gray zone first gets ev.s2, the position searched deeply with its top 2 lines (js/review.js S2_LO:
// a shallow second line decided Game B's 39...Bxc4!! was no find); a background search through the engine queue, the budget of the deep check.
// Then labelled again: the move may now need the quick search (round 2).
const quickKey = (g, e) => g.id + ':' + e.ply + (e.quick === 's2' ? ':s2' : '');
const quickLeft = (g, labels) => labels.some(e => e.quick && !QK.bad.has(quickKey(g, e)));
const secondLine = async fen => s2Of(await engine.search(fen, { nodes: engine.budget('deep'), multipv: 2, bg: true, full: true }));
async function quickCheck(g, { stale = null } = {}) {
  const fens = fensOf(g); let k = 0, failed = 0;
  for (let round = 0; round < 2; round++) {
    const ls = labelGame(g).filter(e => e.quick); let did = 0;
    for (const e of ls) {
      if (stale && stale()) return null;
      const i = e.ply, key = quickKey(g, e); if (QK.bad.has(key) || !g.ev[i]) continue;
      try {
        if (e.quick === 's2') { const x = await secondLine(fens[i]); if (!x) continue; g.ev[i].s2 = x; }
        else g.ev[i].q = await engine.quickMove(fens[i], QUICK_DEPTH);
        k++; did++;
      } catch (err) { QK.bad.add(key); failed++; console.warn('quick search failed', key, err && err.message); }
    }
    if (!did) break;
  }
  return { k, failed };
}
// The games whose labels wait on the quick search (QK.todo, ids; g.qp is stored with a game while any of its moves waits): one game at a time
// in the background, after a game being analysed and the repair; each game is saved with its labels as soon as it has a new result, so the
// lists' counts change only then. A failed position is skipped; after 5 games in a row with nothing but failures the job stops until the next
// start (the quick engine does not work here). Started at load, when the app comes back and after the one-time relabelling.
const QK = { todo: new Set(), running: null, bad: new Set() };
const quickOn = () => store.storageMode() === 'db' || /[?&]quick\b/.test(location.search);
function quickKick() {
  if (!quickOn() || QK.running || S.loadError || !QK.todo.size) return QK.running;
  return QK.running = (async () => {
    let changed = 0, dead = 0;
    try {
      await engine.backgroundReady(); // the quick engine is downloaded only once background work may start (js/engine.js)
      for (const id of [...QK.todo]) {
        while (S.sync.running || RP.running) await (S.sync.running || RP.running); // a game being analysed and the repair go first
        await idleTick();
        const g = S.byId[id]; if (!g) { QK.todo.delete(id); continue; }
        const r = await quickCheck(g, { stale: () => S.byId[id] !== g });
        if (!r) continue;
        if (r.k) { await bgDo(g, { lab: true }); setLabels(g); store.put('games', g.id, gameDoc(g)).catch(() => {}); changed++; dead = 0; } // (labelled again in slices)
        else if (r.failed) { if (++dead >= 5) break; }
        if (!quickLeft(g, labelsOf(g))) QK.todo.delete(id); // what is left failed: tried again at the next start
      }
    } finally {
      QK.running = null;
      if (changed && listPage(['today', 'games', 'me', 'progress', 'dayplay'])) routeIdle();
    }
  })();
}
// Labels (js/review.js): the counts per label, cached in S.labels[id] and stored with the game (lab, labv) so a start does not label every game again.
// The cached counts are made without the book (the book only splits Best from Book); the review makes the full labels itself.
// `lazy`: the label counts are not made now but later (relabelLater); until then they are all zero.
// The labels of a game made once: the counts (S.labels) and the per-move codes (S.labm, kept with the game for the weekly roast). labm is only valid
// while it belongs to the counts it was made with (a game labelled again elsewhere drops it from the stored document).
function setLabels(g) {
  const L = labelsOf(g); S.labels[g.id] = labelCounts(g, { labels: L }); S.labm[g.id] = { c: compactLabels(L), counts: S.labels[g.id] };
  if (quickPlies(L).length) { g.qp = 1; QK.todo.add(g.id); } else { delete g.qp; QK.todo.delete(g.id); } // labels that wait on the quick search
  setSkill(g); // its skill facts are made again (a module worker): every path that makes labels comes here
}
const labmOk = g => { const m = S.labm[g.id], l = S.labels[g.id]; return !!m && m.counts === l && !(l && l.lazy); };
function addGame(g, cls, { lazy = false } = {}) {
  const rid = g.id.replace(/[^A-Za-z0-9]/g, '');
  Object.defineProperty(g, 'rid', { value: rid, enumerable: false, configurable: true });
  if (cls && g.cls) delete g.cls;
  S.games.push(g); S.gamesV = (S.gamesV || 0) + 1; S.byId[g.id] = g; S.byRid[rid] = g; S.cls[g.id] = cls || classifyGame(g);
  if (SX.SK.factsFresh(g.skf, g.skfv, g)) S.skf[g.id] = g.skf; delete g.skf; delete g.skfv; // the skill facts kept with the game (made again when its rules or labels changed)
  if (g.lab && g.labv === LABV) { S.labels[g.id] = g.lab; if (typeof g.labm === 'string') S.labm[g.id] = { c: g.labm, counts: g.lab }; if (g.qp) QK.todo.add(g.id); }
  else if (lazy) { S.labels[g.id] = { ...Object.fromEntries([...LABELS, 'blunders'].map(k => [k, 0])), opp: Object.fromEntries([...LABELS, 'blunders'].map(k => [k, 0])) }; Object.defineProperty(S.labels[g.id], 'lazy', { value: true }); }
  else setLabels(g);
  delete g.lab; delete g.labv; delete g.labm;
  if (!S.skf[g.id]) setSkill(g);
}
// The one-time labelling of games stored before js/review.js (about 15-50 ms each): in idle slices after the first screen, each saved with its
// labels; then the lists on screen are drawn again with the real counts. A game labelled meanwhile (opened, deepened) is left alone.
function relabelLater(list) {
  bgAll(list, g => { const l = S.labels[g.id]; return S.byId[g.id] === g && !!l && l.lazy ? { lab: true } : null; }, g => {
    const l = S.labels[g.id]; if (S.byId[g.id] !== g || !l || !l.lazy) return;
    setLabels(g); store.put('games', g.id, gameDoc(g)).catch(() => {});
  }, () => { if (list.length && listPage(['today', 'games', 'me', 'progress'])) routeIdle(); quickKick(); });
}
// ---- the background classifications and labels, in slices (docs/notes/2026-12-18-perf.md) ----
// One queue, one game at a time, after the page is idle: the game is copied (its moves, lines and threat searches as they are now), classified
// and/or labelled a move at a time (classifyGameAsync / labelsOfAsync with js/idle.js slicer: no task over about BG_MS ms), and the answer is
// taken only when nobody classified the game meanwhile (a screen does it at once, from newer data: that answer stands). The same answers as
// classifyGame / labelsOf at the moment of the copy. bgDo(g, { cls, lab }) -> a promise of { cls } (cls: the new classification, or null).
const BG_MS = 25, BGQ = { q: [], running: null };
function gameCopy(g) {
  const c = { ...g, ...structuredClone({ ev: g.ev, thr: g.thr }) };
  Object.defineProperty(c, '_fens', { value: fensOf(g), enumerable: false });
  return c;
}
function bgDo(g, want) {
  let job = BGQ.q.find(j => j.g === g);
  if (job) { job.cls ||= !!want.cls; job.lab ||= !!want.lab; } else BGQ.q.push(job = { g, cls: !!want.cls, lab: !!want.lab, done: [] });
  const p = new Promise(r => job.done.push(r));
  if (!BGQ.running) BGQ.running = (async () => {
    try {
      while (BGQ.q.length) {
        const j = BGQ.q.shift(); let out = { cls: null, ok: false };
        try {
          await idleWait();
          const was = S.cls[j.g.id], copy = gameCopy(j.g), pause = slicer(BG_MS);
          if (j.cls) { const c = await classifyGameAsync(copy, pause); if (S.byId[j.g.id] === j.g && S.cls[j.g.id] === was) { S.cls[j.g.id] = c; out.cls = c; } }
          if (j.lab) await labelsOfAsync(j.g, null, pause, copy);
          out.ok = true;
        } catch (e) { /* one bad game must not stop the rest */ }
        for (const r of j.done) r(out);
      }
    } finally { BGQ.running = null; }
  })();
  return p;
}
// each game of `list` that still needs it (want(g) -> { cls, lab } or null) through the queue, then each(g) once its turn is done; then onDone
function bgAll(list, want, each, onDone) {
  if (!list.length) { if (onDone) idleWait().then(onDone); return; }
  let left = list.length;
  for (const g of list) {
    const w = want(g);
    (w ? bgDo(g, w) : Promise.resolve({ cls: null, ok: true })).then(r => { try { each(g, r); } catch (e) { /* one bad game must not stop the rest */ } if (--left === 0 && onDone) onDone(); });
  }
}
// The one-time repair of the games analysed before lines of 6+ plies (js/pv.js, ANAV 1): in a stored game, a first line that the search
// cut short (a bound line, 1-2 plies) is extended from where it ends; its moves and evaluation stay, so only what reads the line changes
// (the kinds of the key moments, the coach's words). Background searches (screens are served first, a hold keeps them out), one game at a
// time, after any game being analysed, with the classification in an idle slice; each game is saved, with anav once no short line is left
// (or after 3 starts' tries, g.anavTry). Seed games are
// repaired in the seed file. (Memory mode, localhost ?dev: only with ?repair.)
const repairOn = () => store.storageMode() === 'db' || /[?&]repair\b/.test(location.search);
const RP = { running: null, games: 0, plies: 0, left: 0, err: null, tried: new Set() }; // tried: once a start (a game left short is tried again at a later one, js/pv.js REPAIR_TRIES)
const idleTick = () => new Promise(r => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => r(), { timeout: 1000 }) : setTimeout(r, 25)));
function repairKick() {
  if (!repairOn() || RP.running || S.loadError) return RP.running;
  const list = S.games.filter(g => !g.seed && g.anav !== ANAV && !RP.tried.has(g.id) && g.ev && g.ev.length);
  if (!list.length) return null;
  RP.left = list.length; RP.err = null;
  const more = f => engine.search(f, { nodes: engine.budget('quick'), multipv: 1, bg: true }).then(r => r.l[0] || null); // the same budget for both sides
  return RP.running = (async () => {
    let changed = 0;
    try {
      for (const g of list) {
        while (S.sync.running) await S.sync.running; // a game being analysed goes first
        await idleTick();
        if (S.byId[g.id] !== g || g.anav === ANAV) { RP.left--; continue; }
        const n = await repairGame(g, { more, stale: () => S.byId[g.id] !== g });
        if (n < 0) { RP.left--; continue; }
        RP.tried.add(g.id);
        if (n) { const r = await bgDo(g, { cls: true, lab: true }); if (r.ok) S.clsStale.delete(g.id); setLabels(g); changed++; }
        store.put('games', g.id, gameDoc(g)).catch(() => {});
        RP.games++; RP.plies += Math.max(0, n); RP.left--;
      }
    } catch (e) { RP.err = e.message || String(e); } // the engine failed: the games left keep no anav and are tried at the next start
    finally {
      RP.running = null;
      if (changed && listPage(['today', 'games', 'me', 'progress', 'dayplay'])) routeIdle();
    }
  })();
}
// The stored document of a game: the game, its classification and its label counts.
// Counts not made yet (lazy) are stored without the version, so they are made at the next start (and g.qp with them).
const gameDoc = g => ({ ...g, cls: S.cls[g.id], clsv: S.clsStale.has(g.id) ? 0 : CLSV, lab: S.labels[g.id], labv: S.labels[g.id] && !S.labels[g.id].lazy ? LABV : 0, ...(labmOk(g) ? { labm: S.labm[g.id].c } : {}), ...(S.skf[g.id] ? { skf: S.skf[g.id], skfv: SX.SK.SKFV } : {}) }); // (a classification waiting for clsLater is stored as stale; the skill facts with their rules' version)
// Games whose classification is older than CLSV, or that just took the seed's threat searches: classified again one game per idle slice after the
// first screen (about 17 ms a game on a computer, 70 ms at a quarter of the speed), and stored. Until then they show what they had. Then the pools
// (S.thrVer) and the list screens are drawn again.
function clsLater(list) {
  if (!list.length) return;
  for (const g of list) S.clsStale.add(g.id);
  bgAll(list, g => (S.byId[g.id] === g ? { cls: true } : null), (g, r) => { if (S.byId[g.id] !== g) { S.clsStale.delete(g.id); return; } if (r.ok) S.clsStale.delete(g.id); store.put('games', g.id, gameDoc(g)).catch(() => {}); },
    () => { S.thrVer = (S.thrVer || 0) + 1; if (listPage(['today', 'games', 'me', 'progress'])) routeIdle(); });
}
// The one blunder number (Blunder plus Miss with a loss of 20 or more) for the games list, the week, the streak, the XP and the import message.
const nBl = g => SX.blundersOf(g, S.labels);
// The book (his active trees and data/openings.json), for the labels in the review.
async function loadOpenings() { if (!S.openings) try { S.openings = await (await fetch('./data/openings.json')).json(); } catch (e) { S.openings = { h: '', n: {} }; } return S.openings; }
const bookNow = () => makeBook({ openings: S.openings, regs: hasRep() ? allTrees().map(regOf) : [] });
// The pill on Today and Games (lane S): "Analysing your game vs X · 40%", then "Your game vs X is ready". Its slot is always there (empty when
// there is nothing to say), so a game that starts or ends while the page is open fills it without drawing the page again.
// Lichess's 429 pause (js/sites.js LIQ.onWait): the pill on Today and Games, and a line on the Import screen, while it lasts
const LI_WAIT_TEXT = 'Lichess asked us to slow down; continuing in 1 minute';
function liWaitShow(ms) {
  S.sync.liWait = ms ? Date.now() + ms : 0; pillKey = null; refreshPill();
  const pr = document.getElementById('prog'), old = document.getElementById('liwaitp');
  if (old) old.remove();
  if (ms && pr && document.getElementById('fetchcc')) pr.insertAdjacentHTML('afterbegin', `<p class="msg warn" id="liwaitp" role="status">${LI_WAIT_TEXT}</p>`);
}
const syncPill = () => `<div id="syncslot" class="syncslot">${pillInner().html}</div>`;
// the time left (js/sync.js etaText), once a game has been timed on this device; '' before
const etaHtml = cls => { const t = etaText(anaEta()); return t ? `<span class="${cls}">${t}</span>` : ''; };
function pillInner() {
  const Y = S.sync;
  if (Y.cur) return { key: 'busy' + Y.cur.id, html: `<div class="syncpill busy" role="status"><span class="dot" aria-hidden="true"></span><span class="pt"><span>Analysing your game vs</span> <b data-notr>${nm(Y.cur.opp)}</b>${etaHtml('eta')}</span><span class="pct" data-notr>${Y.pct}%</span></div>` };
  if (Y.liWait) return { key: 'liwait', html: `<div class="syncpill busy" role="status" id="liwait"><span class="dot" aria-hidden="true"></span><span class="pt">${LI_WAIT_TEXT}</span></div>` };
  if (Y.ready && !S.games.some(g => g.rid === Y.ready.rid && S.reviews[g.id]?.done)) return { key: 'ready' + Y.ready.rid, html: `<a class="syncpill ready" href="#game-${esc(Y.ready.rid)}" id="syncready" role="status"><span class="dot" aria-hidden="true"></span><span class="pt"><span>Your game vs</span> <b data-notr>${nm(Y.ready.opp)}</b> <span>is ready</span></span></a>` };
  return { key: '', html: '' };
}
let pillKey = null;
function refreshPill() {
  const el = document.getElementById('syncslot'), Y = S.sync;
  if (el) {
    const n = pillInner();
    if (n.key && n.key === pillKey && Y.cur) {
      const pc = el.querySelector('.pct'); if (pc) pc.textContent = Y.pct + '%';
      const t = etaText(anaEta()), ee = el.querySelector('.eta'); if (ee && t && ee.dataset.t !== t) { ee.dataset.t = t; ee.textContent = t; } else if (!ee && t) el.querySelector('.pt').insertAdjacentHTML('beforeend', etaHtml('eta'));
    }
    else { el.innerHTML = n.html; pillKey = n.key; }
  } else pillKey = null;
  tickImport();
}
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('#syncready'); if (a) { S.sync.ready = null; pillKey = null; } });
function saveMeta() { return store.saveMeta(S.meta).catch(() => {}); }
// XP: rewards real learning (first-try solves, clean reviews, blunder-free games), not clicking.
const xpLevel = t => Math.floor(Math.sqrt(t / 60)) + 1;
const xpFor = lv => 60 * (lv - 1) ** 2;
function xp() {
  if (!S.meta.xp) {
    // first time: credit what was already done before XP existed
    const P = S.meta.puz || {}, C = S.meta.calc || {}, d = Object.values(S.deck);
    const start = S.meta.madeAt ? 0 : (P.solved || 0) * 5 + (C.solved || 0) * 12 + d.filter(x => x.kind === 'caro2').length * 25 + d.filter(x => x.kind === 'lesson').length * 20
      + d.filter(x => x.kind === 'eg').length * 30 + d.filter(x => x.kind === 'pos' && x.reps > 0).length * 10 + (S.meta.bossBeaten || []).length * 40 + S.imported.size * 10
      + Object.values(S.reviews).filter(r => r.done).length * 15;
    S.meta.xp = { total: start, day: localDate(), today: 0 };
  }
  const X = S.meta.xp; if (X.day !== localDate()) { X.day = localDate(); X.today = 0; } return X; }
// The toasts (XP, board size) stand just under the top bar of a session, over the board's top edge, never on the screen's title; on a page
// without a top bar, under its heading while that is on screen (else at the top).
function toastAt(t) {
  const bar = document.querySelector('.topbar'), head = !bar && document.querySelector('.pagehead'), r = (bar || head) && (bar || head).getBoundingClientRect();
  t.style.top = Math.round(r && r.bottom > 0 ? r.bottom + 6 : 12) + 'px';
}
// the day a new profile was made: no XP toast and no rank card over what he is doing (the rank shows once a step of the day ends)
const firstDay = () => !!S.meta.madeAt && localDate(S.meta.madeAt) === localDate();
function addXP(n, why = '') {
  if (!n) return;
  const X = xp(), before = xpLevel(X.total);
  X.total += n; X.today += n; saveMeta();
  if (firstDay()) return;
  const up = xpLevel(X.total) > before; // a new rank shows its card on Today or Me (rankCheck), not in the middle of a drill
  const t = document.createElement('div'); t.className = 'xptoast' + (up ? ' up' : '');
  t.textContent = up ? `Level ${xpLevel(X.total)}! +${n} XP` : `+${n} XP${why ? ' · ' + why : ''}`;
  if (!up) t.dataset.count = ''; // the +N counts up (js/motion.js)
  toastAt(t); document.body.appendChild(t); keepOff(t, TITLES); setTimeout(() => t.remove(), up ? 2600 : 1500);
  if (up) sfx.good();
}
// Me: the Rank card (emblem, name, XP to the next rank, the ladder of all 19: earned in colour, the next outlined, the rest dimmed)
function rankCard() {
  const X = xp(), lv = xpLevel(X.total), rk = rankOf(lv), nl = nextRankLevel(lv), nx = nl ? rankOf(nl) : null;
  const lad = RANK_IDS.map((id, i) => { const r = rankAt(i), st = i <= rk.index ? 'earned' : nx && i === nx.index ? 'next' : 'locked'; return `<li class="rk ${st}${i === rk.index ? ' cur' : ''}" data-rank="${id}" data-state="${st}"><img src="${rankImg(id)}" alt="" width="40" height="40" loading="lazy"><small>${r.name}</small></li>`; }).join('');
  return `<section class="card rankcard" id="rankcard"><div class="rkhead"><img class="rkbig" src="${rankImg(rk.id)}" alt="" width="72" height="72"><div><h2>Rank</h2><b class="rkname">${rk.name}</b><br><small class="soft">${nx ? `<span>${xpFor(nl) - X.total} XP to</span> <b>${nx.name}</b>` : 'Top rank'}</small></div></div>
    <ul class="rkladder" id="rkladder" aria-label="Rank ladder">${lad}</ul></section>`;
}
function ladderToCurrent() {
  const l = $('#rkladder'), c = l && l.querySelector('.cur'); if (!c) return;
  const a = l.getBoundingClientRect(), b = c.getBoundingClientRect(); l.scrollLeft += (b.left + b.width / 2) - (a.left + a.width / 2);
}
// a new rank (not just a new level) shows a card once, kept in S.meta.rankSeen; the first look only records the rank
function rankCheck(stepEnded = false) {
  if (firstDay() && !stepEnded) return;
  if (S.meta.rankSeen === undefined && !S.meta.madeAt) { S.meta.rankSeen = rankOf(xpLevel(xp().total)).index; saveMeta(); return; }
  const rk = rankOf(xpLevel(xp().total));
  if (rk.index > (S.meta.rankSeen ?? 0)) { S.meta.rankSeen = rk.index; saveMeta(); showRankUp(rk); }
}
function showRankUp(rk) {
  if (document.getElementById('rankup')) return;
  const nl = nextRankLevel(rk.index + 1), nx = nl ? rankOf(nl) : null;
  const el = document.createElement('div'); el.id = 'rankup'; el.className = 'looksheet';
  el.innerHTML = `<div class="sheet rankup" role="dialog" aria-modal="true" aria-labelledby="ru-t"><img class="rkbig ${motion.on() ? 'rkpop' : ''}" src="${rankImg(rk.id)}" alt="" width="144" height="144"><h2 id="ru-t"><span>You reached</span> <b>${rk.name}</b></h2>${nx ? `<p class="note"><span>Next rank</span>: <b>${nx.name}</b></p>` : ''}<button type="button" class="ghost" id="ru-x">Continue</button></div>`;
  document.body.appendChild(el);
  const onKey = e => { if (e.key === 'Escape') close(); };
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey); };
  document.addEventListener('keydown', onKey); el.addEventListener('click', close);
  sfx.good(); $('#ru-x').focus(); motion.confetti('rank:' + rk.index); // once per rank: a reopen or a redraw does not throw it again
}
function xpCard() {
  const X = xp(), lv = xpLevel(X.total), a = xpFor(lv), b = xpFor(lv + 1);
  return `<div class="xpbar"><div class="row" style="justify-content:space-between"><b>${esc(SX.lvText(lv))}</b><small class="soft">${X.today} XP today · ${b - X.total} to level ${lv + 1}</small></div><div class="progress"><i style="width:${Math.round((X.total - a) / (b - a) * 100)}%"></i></div></div>`;
}
function toast(t) { const p = document.createElement('p'); p.className = 'banner stop'; p.textContent = t; view.prepend(p); }

/* ---------------- stats ---------------- */
const counted = SX.counted; // a costly move: 15% or more, not 'deep' (js/stats.js)
// the count of a game's key-moment blunders on the game screen (classifyGame); the games list and every total use nBl (labelCounts) instead
const blunderCount = c => c.events.filter(counted).length;
// each weak-spot kind this week against usually (js/stats.js villains)
const villainStats = () => SX.villains(saveOf());
function streak() { let n = 0; for (const g of S.games) { if (nBl(g)) break; n++; } return n; }
// A game that ended before a new profile was made is history: it shows in Games and counts for his level, but not for the day's
// plan (games played, the review before the next game, XP).
const beforeProfile = g => !!S.meta.madeAt && g.end * 1000 < S.meta.madeAt;
function todayGames() { const d = localDate(); return S.games.filter(g => localDate(g.end * 1000) === d && !beforeProfile(g)); }
function newSinceStart() { const t = S.meta.startedAt || Infinity; return S.games.filter(g => g.end * 1000 > t && !beforeProfile(g)); }
function lossRunToday() { let n = 0; for (const g of todayGames()) { if (S.cls[g.id].score === 0) n++; else break; } return n; }
/* ---------------- fair play (js/fairplay.js) ---------------- */
// A game against an account Chess.com closed for fair-play violations keeps his mistakes (weak spots, drills, His threats, the review, the
// villains, the roast's move cards) but not its result: the win/draw/loss counts, the rating and score trends, the roast's results lines and the
// expected-score numbers read resGames(). The statuses are asked in the background after the sync (fpKick), cached in S.meta.fp per profile.
const fpOn = () => store.storageMode() === 'db' || /[?&]fp\b/.test(location.search); // (memory mode, localhost ?dev: only with ?fp, so tests never reach Chess.com by accident)
const fpCountThem = () => !!S.meta.fpCount;                     // Settings: "Count games against closed cheaters" (per profile, off by default)
const voidRes = g => FP.voided(g, S.meta.fp, fpCountThem());   // its result is left out
const resGames = gs => gs.filter(g => !voidRes(g));
const voidIds = () => new Set(S.games.filter(voidRes).map(g => g.id));
// the save js/stats.js reads (D1): every number about him on every screen comes from SX.snapshot(saveOf()) or the module's functions on it
const saveOf = () => ({ games: S.games, cls: S.cls, labels: S.labels, voided: voidIds(), reviews: S.reviews, imported: S.imported, skf: S.skf, site: mainSite(), now: Date.now() });
const fpKind = g => FP.statusOf(S.meta.fp, g.opp);             // 'cheat' | 'closed' | 'open' | null (not asked yet)
// the badge, on a game wherever it is listed and in the review (shown whether or not those games are counted)
const fpBadge = g => (fpKind(g) === 'cheat' ? `<span class="fpbadge">${esc(FP.T.badge)}</span>` : '');
const resCls = (g, r) => `res ${r}${voidRes(g) ? ' void' : ''}`;
const scoreG = g => S.cls[g.id].score;
const FPS = { running: null, again: false, state: { last: 0 }, asked: 0, stopped: null, fails: 0, timer: null };
const devMs = (k, dflt) => { const m = store.storageMode() !== 'db' && new RegExp(`[?&]${k}=(\\d+)`).exec(location.search); return m ? +m[1] : dflt; };
const fpGap = () => devMs('fpgap', FP.GAP_MS);              // (?fpgap, ?fpbackoff: the e2e's shorter waits, memory mode only)
// the never-asked accounts asked today (FP.FIRST_CAP a day), kept with the cache
const fpDay = () => { const d = localDate(), x = S.meta.fpDay; return x && x.d === d ? x : (S.meta.fpDay = { d, n: 0 }); };
// One pass over the accounts due (FP.toCheck), one request at a time; again when asked while running (a new game, a loaded backup). Offline: silent.
function fpKick() {
  if (!fpOn() || !USER || S.loadError || !store.canSave()) return;
  if (FPS.running) { FPS.again = true; return; }
  FPS.running = (async () => {
    try {
      do {
        FPS.again = false;
        const cache = (S.meta.fp ||= {}), names = FP.capFirst(FP.toCheck(S.games, cache), cache, FP.FIRST_CAP - fpDay().n);
        if (!names.length) break;
        let n = 0;
        const r = await FP.runPass(names, { cache, headers: FP.headersFor(), gap: fpGap(), state: FPS.state, stop: () => S.meta.fp !== cache || !fpOn(),
          onAsk: (k, first) => { if (first) fpDay().n++; },
          onResult: (k, e, prev) => {
            n++; FPS.asked++; FPS.fails = 0;
            const found = FP.kindOf(e.s) === 'cheat' && FP.kindOf(prev && prev.s) !== 'cheat';
            if (found || n % 10 === 0) saveMeta();
            if (found) fpFound();
          } });
        FPS.stopped = r.stopped;
        saveMeta();
        if (r.stopped === 'offline') break;
        // a 429 or a server error: wait (1, 2, 4, 8, then 10 minutes) and go on in this session
        if (r.stopped === 'busy') { FPS.fails++; clearTimeout(FPS.timer); FPS.timer = setTimeout(() => { FPS.timer = null; fpKick(); }, FP.backoffMs(FPS.fails, devMs('fpbackoff', FP.BACKOFF_MS))); break; }
      } while (FPS.again);
    } catch (e) { /* a status check never bothers him */ }
    finally { FPS.running = null; }
  })();
}
// a game newly left out: the list screens show it at once, and the notice is given once
function fpFound() {
  if (listPage(['today', 'games', 'dayplay'])) routeIdle();
  fpNotice();
}
// The one-time notice: a toast on a main page (never in a drill), once per game (S.meta.fpSeen: game id -> when he was told). No sound.
function fpNotice() {
  if (!S.meta.fp || fpCountThem() || inSession || S.loadError || view.querySelector('.topbar')) return;
  if (!MAIN_PAGES.includes(location.hash.replace('#', '') || 'today')) return;
  const list = FP.untold(S.games, S.meta.fp, S.meta.fpSeen || {});
  if (!list.length) return;
  const seen = (S.meta.fpSeen ||= {}), now = Date.now();
  for (const x of list) for (const g of x.games) seen[g.id] = now;
  saveMeta();
  fpToast(list.map(x => FP.T.told(x.games.length, shortDate(x.games[0].end * 1000))));
}
function fpToast(lines) {
  let t = document.getElementById('fptoast');
  if (!t) {
    t = document.createElement('div'); t.id = 'fptoast'; t.className = 'fptoast'; t.setAttribute('role', 'status');
    t.innerHTML = `<div class="fpl"></div><button type="button" class="fpx" aria-label="${esc(trNow(FP.T.close))}">✕</button>`;
    t.querySelector('.fpx').onclick = () => { clearTimeout(t._tm); t.remove(); };
    document.body.appendChild(t);
  }
  const box = t.querySelector('.fpl');
  for (const s of lines) { const p = document.createElement('p'); p.textContent = s; box.appendChild(p); }
  while (box.children.length > 3) box.firstElementChild.remove();
  if (window.__ct) window.__ct.fpToasts = (window.__ct.fpToasts || 0) + 1; // dev only: the e2e counts them
  clearTimeout(t._tm); t._tm = setTimeout(() => t.remove(), 12000);
}
// Games: ONE compact row for the opponents found in the last 7 days (and not told yet): "2 opponents were closed for cheating ›", the date with one.
// A tap opens the games (each opens its review); × dismisses it for good; it also goes after two days of showing (S.meta.fpRow, per profile).
let fpRowList = [], fpRowOpen = false;
function fpTodayHtml() {
  fpRowList = [];
  if (!S.meta.fp || fpCountThem()) return '';
  const row = (S.meta.fpRow ||= {}), today = localDate();
  const list = FP.rowList(S.games, S.meta.fp, S.meta.fpSeen || {}, row, today);
  if (!list.length) return '';
  fpRowList = list;
  if (FP.rowShown(row, list, today)) saveMeta();
  const txt = list.length === 1 ? FP.T.rowOne(shortDate(list[0].games[0].end * 1000)) : FP.T.rowMany(list.length);
  const games = list.flatMap(x => x.games).sort((x, y) => y.end - x.end);
  const det = `<div class="fpdet list" id="fpdet"${fpRowOpen ? '' : ' hidden'}><p class="note">${esc(FP.T.rowNote)}</p>${games.map(g => { const r = scoreG(g) === 1 ? 'win' : scoreG(g) === 0 ? 'loss' : 'draw';
    return `<a class="item" href="#game-${g.rid}"><span class="res ${r} void">${wld(r)}</span><span><b>${nm(g.opp)}</b> <small data-notr>${esc(shortDateL(g.end * 1000))}</small></span></a>`; }).join('')}</div>`;
  return `<div class="fprow" id="fprow"><button type="button" class="fpopen" id="fpopen" aria-expanded="${fpRowOpen}" aria-controls="fpdet"><span class="fpflag" aria-hidden="true">⚑</span><span class="fptxt">${esc(txt)}</span><span class="fpchev" aria-hidden="true"></span></button><button type="button" class="fpdis" id="fpdis" aria-label="${esc(trNow(FP.T.rowDismiss))}">×</button></div>${det}`;
}
function fpTodayWire() {
  const o = $('#fpopen'); if (!o) return;
  o.onclick = () => { fpRowOpen = !fpRowOpen; o.setAttribute('aria-expanded', String(fpRowOpen)); $('#fpdet').hidden = !fpRowOpen; };
  $('#fpdis').onclick = () => { FP.rowDismiss(S.meta.fpRow, fpRowList); fpRowOpen = false; saveMeta(); route(); };
}

/* ---------------- deck (spaced repetition) ---------------- */
function dueItems(kind) {
  const d = localDate();
  return Object.values(S.deck).filter(x => x.kind === kind && x.due <= d).sort((a, b) => a.due.localeCompare(b.due));
}
// does drill D serve this event? (a punish item the file kept, or one of a game the file has not seen and that did not fail its live checks)
function punServes(g, e) {
  if (!e.oppJustBlundered || !(e.ply > 0)) return false;
  const it = punishItem(g, e); return !!it && servedByDrill(it, { file: CONV_OK, bad: convBad(), hasRec: !!convRecSync(it) });
}
// One owner for every moment (js/threat.js ownerOf, docs/specs/2026-12-18-his-threats.md): a moment in a deck stays there; else drill D, His threats
// (a missed threat), drill A, Missed positions, His threats. Drill A's pool, the missed positions, drill D's pool and His threats all ask it.
const deckHas = id => !!S.deck[id];
const ownerNow = (g, e) => ownerOf(g, e, deckHas, { punServes });
function positionCandidates({ any = false } = {}) {
  const out = [];
  for (const g of S.games) for (const e of S.cls[g.id].events) {
    if (!counted(e) || !e.visible) continue;
    const id = `p-${g.id}-${e.ply}`;
    if (!S.deck[id] && ownerNow(g, e) === 'pos') { out.push({ id, g, e }); if (any) return out; } // one owner (existing p- items keep their schedule)
  }
  return out;
}
// is there any? (Today and Train ask only that: the scan stops at the first)
const hasPositionCandidate = () => positionCandidates({ any: true }).length > 0;
function daily() {
  const d = localDate();
  if (!S.meta.daily || S.meta.daily.date !== d) {
    const old = S.meta.daily;
    if (old && old.date) { const { boss, bossDone, newMoves, ...keep } = old; S.meta.hist = { ...(S.meta.hist || {}), [old.date]: keep }; const ks = Object.keys(S.meta.hist).sort(); while (ks.length > 60) delete S.meta.hist[ks.shift()]; }
    S.meta.daily = { date: d, newPos: 0, newMoves: 0, boss: null, bossDone: false, rt: drillRatings() }; // rt: the drill ratings at the start of the day (a skill's detail shows their change)
  }
  return S.meta.daily;
}
/* ---- pace: seconds per item for each kind of work, and the time done in each block today (docs/specs/2026-12-16-day-plan.md) ---- */
let PACE = null; // the running session: { t: timer from plan.js, n: items it will have }
// skill: the skill it trains when its kind trains several (js/skills.js KIND_SKILL otherwise); a session started from the skill-of-the-week entry
// (S.skillRun, within a minute) carries it, so its end marks the entry done
const paceStart = (kind, n = 0, skill = null) => { paceStop(0); const run = S.skillRun && Date.now() - S.skillRun.at < 60000 ? S.skillRun.id : null; S.skillRun = null; PACE = { t: PL.makeTimer(kind, Date.now()), n, skill, run }; };
// a session that counts its items for the skill entry only (Puzzle Rush: no pace sample)
const skillItems = f => { if (PACE) PACE.skItems = f; };
// a session says how many items it has answered so far: leaving it early (route) counts them, not 0
const paceCount = f => { if (PACE) PACE.count = f; };
function paceStop(items) {
  if (!PACE) return;
  const { t, n, skill, run, skItems } = PACE; PACE = null;
  const secs = t.secs(Date.now()); if (secs < 1) return;
  const it = items === undefined ? n : items, dl = daily(), b = PL.KIND_BLOCK[t.kind];
  (dl.blockSecs ||= {})[b] = (dl.blockSecs[b] || 0) + Math.round(secs);
  if (t.kind === 'review') dl.reviewSecs = (dl.reviewSecs || 0) + Math.round(secs); else dl.lastAt = Date.now();   // a review is not learning time
  const sk = skill || SX.SK.KIND_SKILL[t.kind]; if (sk) (dl.ss ||= {})[sk] = (dl.ss[sk] || 0) + Math.round(secs); // the minutes each skill trained (its detail)
  if (run && (it > 0 || (skItems && skItems() > 0))) { dl.skillDone = run; skillLog(e => { e.entryDone = true; }); } // the skill of the week's session, with an answer
  if (it > 0) (dl.blockItems ||= {})[b] = (dl.blockItems[b] || 0) + it;
  if (PL.sampleOk(t.kind, secs, it)) { const pc = (S.meta.pace ||= {}); pc[t.kind] = PL.ewma(PL.paceOf(pc, t.kind), secs / it); }
  saveMeta();
  if (t.kind !== 'review' && !(S.meta.learnDays || {})[localDate()]) setTimeout(() => { if (configured()) dayState(); }, 0);   // (Learn 1 done: the day is noted)
}
const dayHours = () => (PL.HOURS.includes(S.meta.dayHours) ? S.meta.dayHours : 5);
async function ensureNewPositions() {
  const dl = daily();
  const want = 5 - dl.newPos; if (want <= 0) return;
  const cands = positionCandidates().slice(0, want);
  for (const c of cands) {
    const item = { id: c.id, kind: 'pos', gameId: c.g.id, ply: c.e.ply, due: dl.date, step: -1, reps: 0, lapses: 0 };
    S.deck[c.id] = item; store.put('deck', c.id, item).catch(() => {});
  }
  dl.newPos += cands.length; saveMeta();
}
async function grade(item, ok) {
  const d = localDate();
  const n = nextStep(item, ok);
  item.step = n.step; item.reps = n.reps; item.lapses = n.lapses; item.due = addDays(d, n.days);
  item.last = Date.now();
  store.put('deck', item.id, item).catch(() => {});
}

/* ---------------- boss ---------------- */
const BOSS_WB_MAX = 88;   // +6 is about 90% winning chances: a position above this is already won
function bossCandidates() {
  const out = [];
  for (const g of S.games) {
    const c = S.cls[g.id];
    if (c.score === 1 || c.peak < 85) continue;
    const e = c.events.filter(x => x.wb >= 75 && x.wb < BOSS_WB_MAX).sort((a, b) => b.wb - a.wb)[0];   // a boss starts short of the +6 that beats it
    if (e) out.push({ id: `${g.id}-${e.ply}`, g, e });
  }
  return out;
}
function todaysBoss() {
  const dl = daily(), beaten = S.meta.bossBeaten || [];
  const c = bossCandidates().filter(x => !beaten.includes(x.id));
  if (!c.length) return null;
  if (!dl.boss || !c.find(x => x.id === dl.boss)) dl.boss = c[0].id;
  return c.find(x => x.id === dl.boss);
}

/* ---------------- router ---------------- */
let board = null;
// SID changes whenever a screen is torn down; async work started on an old screen checks it and stops.
let SID = 0;
// the engine's background work (games being analysed) waits while a coach game or a timed drill is on screen
const HOLD_ROUTES = ['rush', 'vision', 'blind', 'see', 'calc', 'bcdrill', 'rcdrill', 'swapdrill', 'pundrill', 'boss'];
let holding = false;
function holdEngine() { if (!holding) { holding = true; engine.hold(); } }
function releaseEngine() { if (holding) { holding = false; engine.release(); } }
const LEAVERS = new Set(); // things a screen undoes when it is left (a key listener)
function cleanup() { ANAFN = null; DEMO = null; NAVP = null; ONFLIP.clear(); if (rvKeyH) { document.removeEventListener('keydown', rvKeyH); rvKeyH = null; } SID++; for (const f of LEAVERS) f(); LEAVERS.clear(); S.guard = null; releaseEngine(); HU.humanRelease(); const lb = document.getElementById('leavebar'); if (lb) lb.remove(); engine.cancelAll(); if (board) { board.destroy(); board = null; } }
const NEW_FEATURES = ['surprise', 'refute', 'convert', 'rush', 'vision', 'blind', 'see', 'spar', 'models', 'dtree', 'trades', 'rookend', 'dragon', 'grtree'];
// nav: a real navigation (a hashchange, go(), leaving a session) animates; 1 = deeper, -1 = shallower. A redraw (routeIdle, a language change) passes nothing.
let lastDepth = 0, routed = false;
const TABPAGES = ['today', 'openings', 'games', 'train']; // the four tabs: a switch between them is instant, only going deeper or back slides
// Where each page was scrolled (docs/specs/2026-12-19-navigation.md). The browser's own restoring raced route()'s jump to the top: Back to a
// long list landed now on his row, now on the top. The app keeps the place per history entry (its depth and address) and puts it back itself.
try { history.scrollRestoration = 'manual'; } catch (e) { /* an old browser */ }
const PLACE = new Map();
let placeKey = null, placeWait = 0, popped = false; // popped: this navigation goes to an entry that existed (Back, Forward)
const placeOf = () => `${S.navDepth || 0}|${curHash()}|${(history.state && history.state.s) || ''}`;
addEventListener('scroll', () => { if (placeKey !== null && !ANA && !placeWait) PLACE.set(placeKey, window.scrollY); }, { passive: true });
for (const t of ['pointerdown', 'wheel', 'keydown']) addEventListener(t, () => { cancelAnimationFrame(placeWait); placeWait = 0; }, { passive: true, capture: true });
// the page is drawn: at its top when it is new, where he left it on a Back or a Forward (nav -1: a session just left). A page that fills in
// late gets up to 40 frames to grow tall enough; his own touch ends the wait.
function placeEnter(nav) {
  cancelAnimationFrame(placeWait); placeWait = 0;
  placeKey = placeOf();
  const y = nav === -1 || (nav && popped) ? PLACE.get(placeKey) || 0 : 0;
  popped = false;
  PLACE.set(placeKey, y); window.scrollTo(0, y);
  let n = 40;
  const again = () => { placeWait = 0; if (!y || Math.abs(window.scrollY - y) < 2 || !n--) return; window.scrollTo(0, y); placeWait = requestAnimationFrame(again); };
  again();
}
// the address before this one, noted in each Settings page's history entry: its Back goes the way he came (wireUp)
let HERE = '', FROM = '';
function route(nav) {
  routed = true; LIVE_SESS = null; // (a session's history entry belongs to the session that pushed it: see pushSess)
  closeShare(); // (a Share sheet opened from the Games list: Back or another page takes it away with the page)
  anaShut(); // leaving for another page from the analysis board: the screen under it goes too (its pace counted up to when it was left)
  FLIPPED = false; // a new page: its boards in their own orientation
  inSession = null; paceStop(PACE && PACE.count ? PACE.count() : 0); CAPNOTE = null;
  setNames(S.games.map(g => g.opp));
  cleanup();
  const h = location.hash.replace('#', '') || (S.meta.introDone || !configured() || !S.games.length ? 'today' : 'intro-1');
  const TAB = { analysis: 'train', bcdrill: 'train', thrdrill: 'train', rcdrill: 'train', swapdrill: 'train', pundrill: 'train', bforce: 'train', lessons: 'train', lesson: 'train', caroline: 'openings', spar: 'openings', tr: 'train', vision: 'train', blind: 'train', see: 'train', week: 'me', weekly: 'today', rush: 'train', roast: 'me', rookend: 'train', rookc: 'train', models: 'train', model: 'train', dtree: 'openings', dline: 'openings', dragon: 'openings', dragonline: 'openings', grtree: 'openings', grline: 'openings', najdorf: 'openings', najline: 'openings', trades: 'train', refute: 'train', convert: 'train', whiteline: 'openings', white: 'openings', play: 'train', endgames: 'train', eg: 'train', deck: 'train', boss: 'train', caro: 'openings', tactics: 'train', patterns: 'train', calc: 'train', trophies: 'me', fix: 'games', game: 'games', import: 'games', villains: 'me', progress: 'me', skill: 'me', settings: 'me', surprise: 'openings', scout: 'openings', prep: 'openings', warmup: 'today', intro: 'today', dayplay: 'today', daydone: 'today', extras: 'me', puzzles: 'train', learn: 'train', structure: 'train', slow: 'train' };
  Object.assign(TAB, PERS_TABS);
  const tab = TAB[h.split('-')[0]] || h.split('-')[0];
  if (['today', 'train', 'openings', 'games', 'me', 'daydone', 'extras', 'puzzles'].includes(h)) { S.lastPage = h; S.fromPlan = false; S.planCap = null; }
  if (!/^(game-|surprise$)/.test(h)) S.surRun = null; // (the surprises left for anywhere but their game: the next visit is a new session)
  document.body.classList.toggle('norep', !hasRep());
  for (const a of document.querySelectorAll('.tabs a')) a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + tab);
  for (const a of document.querySelectorAll('.tabs a')) if (a.hasAttribute('aria-current')) a.setAttribute('aria-current', 'page');
  const [name, ...args] = h.split('-');
  if (h !== HERE) { FROM = HERE; HERE = h; }
  if (name === 'settings' && history.state && history.state.from === undefined) try { history.replaceState({ ...history.state, from: FROM }, '', location.href); } catch (e) { /* not allowed here */ }
  if (name !== 'fix' && name !== 'intro') S.introNext = null;   // the intro's "find better" detour ends when the intro or the fix screen is left
  if (HOLD_ROUTES.includes(name)) holdEngine();
  if (NEW_FEATURES.includes(name) && !(S.meta.seenFeat || []).includes(name)) { S.meta.seenFeat = [...(S.meta.seenFeat || []), name]; saveMeta(); }
  const views = { roast: vRoast, analysis: vAnalysis, lessons: vLessons, lesson: vLesson, caroline: vCaroLine, spar: vSpar, vision: vVision, blind: vBlind, see: a => SEE.run(a || ''), week: vWeek, weekly: vWeekly, bcdrill: vBcDrill, thrdrill: vThrDrill, rcdrill: a => RCD.run(a || ''), swapdrill: vSwapDrill, pundrill: vPunDrill, bforce: vBForce, rush: vRush, rookend: vRookEnd, rookc: (a, b) => ROOKC.run(a, b), models: vModels, model: vModel, dtree: vDTree, dline: vWhiteLine, dragon: () => vTree(TREES.dragon), dragonline: vWhiteLine, grtree: () => vTree(TREES.gr), grline: vWhiteLine, najdorf: vNajdorf, najline: vWhiteLine, trades: vTrades, refute: vRefute, convert: vConvert, whiteline: vWhiteLine, white: vWhite, play: vPlay, endgames: vEndgames, eg: vEg, calc: (id) => calcSession(5, id || null), me: vProgress, settings: vSettings, surprise: vSurprise, scout: vScout, prep: vPrep, warmup: vWarmup, tactics: () => vPuzzles('tactics'), tr: vGroup, openings: vOpenings, patterns: vPatterns, today: vToday, intro: vIntro, games: vGames, game: vGame, fix: vFix, train: vTrain, deck: vDeck, boss: vBoss, caro: vCaro, villains: vSpots, trophies: vTrophies, progress: vProgress, skill: vSkill, import: vImport, dayplay: vDayPlay, daydone: vDayDone, extras: vExtras, puzzles: vPuzzles, learn: () => location.replace('#train'), structure: (a, b) => structUI().route(startsStruct(a, b), b), slow: () => SLOW.run() };
  Object.assign(views, PERSON.views);
  if (!hasRep() && ['caro', 'white', 'dtree', 'caroline', 'whiteline', 'dline', 'dragon', 'dragonline', 'grtree', 'grline', 'najdorf', 'najline', 'spar', 'surprise', 'prep'].includes(name)) vNoRep();
  else if (['caro', 'caroline', 'dragon', 'dragonline', 'grtree', 'grline', 'dtree', 'dline', 'najdorf', 'najline'].includes(name) && TREES[name.startsWith('dragon') ? 'dragon' : name.startsWith('gr') ? 'gr' : name.startsWith('caro') ? 'caro' : name.startsWith('naj') ? 'najdorf' : 'd'].off) location.replace('#openings'); // (replace: Back must not land on the address that sends him on again)
  else if (h === 'me-data') (FROM === 'settings-data' ? history.back() : location.replace('#settings-data')); // (Your data lives in Settings since step 6; from that very page: no second copy of it in the history)
  else if (!deskSplit(h, views)) (views[name] || vToday)(...args);
  placeEnter(nav);
  roastCheck(); fpNotice();
  const depth = S.navDepth || 0, dir = nav === -1 || (nav && depth < lastDepth) ? -1 : 1; lastDepth = depth;
  if (nav) motion.enter(view, TABPAGES.includes(h) && dir > 0 ? 0 : dir);
}
// Background work (the analysis of a new game, the relabelling) draws the list screens again: never while a drill or a game is open on the
// same address (a drill started from Today keeps #today), as route() would wipe it
function routeIdle() {
  if (!routed || inSession || S.guard) return; // (not before the start draws the first screen: it has the data then)
  if (SPLIT && SPLIT.hash === curHash()) return deskRefreshSoon(); // a computer's list beside its detail: the list alone, in place
  if (view.querySelector('.topbar, .t2[data-page="opening"], .t2[data-page^="settings"], .t2[data-page="import"]')) return; // (nor a page he types in, or an opening's: a redraw would lose his place)
  const y = window.scrollY; route(); window.scrollTo(0, y); // (he may be reading down the list: the same place, not the top)
}

/* ---- desktop mode (docs/specs/2026-12-19-desktop.md): Games and Me as a list with a detail pane beside it ---- */
const DESKQ = window.matchMedia ? matchMedia(DK.DESK_QUERY) : { matches: false };
// SPLIT: the list page (vGames, vProgress) drawn as it is and kept in an <aside class="dsk-list">, while the detail route draws into the page
// beside it as on its own page. A detail that draws itself again (the review's summary after its step-through, Settings) gets the aside back
// (deskAttach, from the page's observer); a board screen, a drill or another address leaves it out.
let SPLIT = null;
const curHash = () => location.hash.replace('#', '') || 'today';
// background work redraws these pages (routeIdle): the page on screen, or (a computer) the list beside a detail (#game-…, #week, #me-…)
const listPage = pages => pages.includes(curHash()) || (!!SPLIT && SPLIT.hash === curHash() && pages.includes(SPLIT.list));
// the focus goes somewhere outside the list: nothing of the list to give it back to
document.addEventListener('focusin', e => { if (SPLIT && !SPLIT.aside.contains(e.target)) SPLIT.fk = null; });
function deskSplit(h, views) {
  const sp = DESKQ.matches ? DK.splitOf(h) : null, was = SPLIT;
  SPLIT = null;
  if (!sp) { deskAttach(); return false; }
  const rid = sp.list === 'games' && !sp.detail ? deskPick() : null;
  const det = sp.detail || DK.defaultDetail(sp.list, rid);
  if (!det || !views[det[0]]) { deskAttach(); return false; } // Games with no game yet: the list alone
  const lr = DK.LISTS[sp.list], render = () => views[lr[0]](...lr.slice(1));
  render();
  const aside = document.createElement('aside');
  aside.className = 'dsk-list'; aside.dataset.list = sp.list; aside.setAttribute('aria-label', sp.list === 'games' ? 'Games' : sp.list === 'skills' ? 'Skills' : 'Me');
  aside.append(...view.childNodes);
  const href = '#' + (det[0] === 'game' ? det.slice(0, 2) : det[0] === 'settings' ? ['settings'] : det).join('-'); // (the whole game is still that game's row, a page of Settings the Settings row)
  for (const a of aside.querySelectorAll('a[href]')) if (a.getAttribute('href') === href) { a.setAttribute('aria-current', 'true'); a.classList.add('dsk-cur'); }
  // st: where the list is scrolled (an element taken off the page and put back starts at its top: the detail draws itself again)
  // auto: the game Games picked by itself, picked again once if the games were still being classified (S.clsStale) at the first paint
  const S0 = SPLIT = { list: sp.list, hash: h, top: !sp.detail, aside, st: 0, render, stale: false, picked: false,
    auto: rid ? { rid, provisional: S.clsStale.size > 0 } : null };
  aside.addEventListener('scroll', () => { if (aside.isConnected) S0.st = aside.scrollTop; }, { passive: true });
  // fk: what has the focus in the list (a row, a chip), to give it back when the detail draws itself again and takes the aside off the page
  aside.addEventListener('focusin', () => { S0.fk = focusKey(aside); });
  // the game Games opens by itself is a preview (no review starts); a game he picked is his review, as on a phone
  views[det[0]](...det.slice(1), ...(det[0] === 'game' && !sp.detail ? [undefined, { preview: true }] : []));
  deskAttach();
  // the list keeps its place when a row of it opens the next detail; the game Games opens with brings its row into view (Me starts at its top)
  if (was && was.list === sp.list) aside.scrollTop = S0.st = was.st;
  else if (sp.list === 'games') { const c = aside.querySelector('.dsk-cur'); if (c && c.offsetTop + c.offsetHeight > aside.clientHeight) aside.scrollTop = S0.st = c.offsetTop - aside.clientHeight / 3; }
  return true;
}
// the game Games opens by itself: the newest loss not reviewed yet, else the newest game (js/desk.js pickGame)
const deskPick = () => DK.pickGame(S.games, { lost: g => S.cls[g.id] && S.cls[g.id].score === 0, reviewed: g => !S.imported.has(g.id) || !!(S.reviews[g.id] && S.reviews[g.id].done) });
// one main button a screen: while the detail has its own, the list's ("Review your last game") is drawn as a secondary one
function deskOneMain() {
  const b = SPLIT && SPLIT.aside.querySelector('.t2main'); if (!b) return;
  b.classList.toggle('alt', SPLIT.aside.isConnected && mainButtons(view).some(x => !SPLIT.aside.contains(x)));
}
// the aside in the page while its split is the screen; the body's classes: session (a training screen: no tabs, the bottom bar), dsk-split, dsk-top
function deskAttach() {
  const on = !!SPLIT && SPLIT.hash === curHash() && !inSession && !view.querySelector(':scope > .boardwrap');
  document.body.classList.toggle('dsk-split', on);
  document.body.classList.toggle('dsk-top', on && SPLIT.top);
  // (the Skills page is a wide page of its own on a computer: the sidebar stays, no list beside it)
  document.body.classList.toggle('session', !on && !(DESKQ.matches && view.querySelector(':scope > .skgrid')) && !!view.querySelector('.topbar'));
  if (on && SPLIT.aside.parentNode !== view) {
    view.prepend(SPLIT.aside); SPLIT.aside.scrollTop = SPLIT.st; // (after the classes: it scrolls only in the split's layout)
    const ae = document.activeElement, fe = SPLIT.fk && (!ae || ae === document.body) && SPLIT.aside.querySelector(SPLIT.fk);
    if (fe) fe.focus({ preventScroll: true }); // the focus it had (taken off the page with it): Enter stays the row's or the chip's
    if (SPLIT.stale) { SPLIT.stale = false; deskRefreshSoon(); } // background work finished while a board screen had the page
  }
  if (!on && SPLIT && SPLIT.aside.parentNode === view) SPLIT.aside.remove();
}
// Background work (a game analysed, the labels redone) draws the list again beside the detail, which stays as it is (its nodes, its state):
// the list page is drawn into the page for a moment and moved into the same aside, its scroll and its marked row kept.
// Many games finish one after another while the analysis runs: one redraw for all that finish within about 400 ms (and in an animation frame).
let DRL = 0;
function deskRefreshSoon() { if (!DRL) DRL = setTimeout(() => requestAnimationFrame(() => { DRL = 0; deskRefreshList(); }), 400); }
// what has the focus in the list, as a selector that finds it again after the redraw (a row by its link, a chip by its filter, else its id)
function focusKey(root) {
  const f = document.activeElement; if (!f || f === document.body || !root.contains(f)) return null;
  const h = f.getAttribute('href'), d = f.dataset || {};
  return h ? `[href="${CSS.escape(h)}"]` : d.f ? `[data-f="${CSS.escape(d.f)}"]` : f.id ? '#' + CSS.escape(f.id) : null;
}
function deskRefreshList() {
  const sp = SPLIT; if (!sp || sp !== SPLIT) return;
  if (sp.aside.parentNode !== view) { sp.stale = true; return; } // a board screen has the page: when the list comes back
  // the game Games picked by itself before the games were classified: picked again, once, unless he has opened or started one himself
  if (sp.top && sp.auto && sp.auto.provisional && !S.clsStale.size) {
    sp.auto.provisional = false;
    if (!sp.picked && deskPick() !== sp.auto.rid) { route(); return; }
  }
  const st = sp.aside.scrollTop, y = window.scrollY, cur = sp.aside.querySelector('.dsk-cur'), fk = focusKey(sp.aside);
  const href = cur && cur.getAttribute('href'), keep = [...view.childNodes].filter(n => n !== sp.aside);
  sp.render();
  sp.aside.replaceChildren(...view.childNodes);
  view.replaceChildren(sp.aside, ...keep);
  if (href) for (const a of sp.aside.querySelectorAll('a[href]')) if (a.getAttribute('href') === href) { a.setAttribute('aria-current', 'true'); a.classList.add('dsk-cur'); }
  sp.aside.scrollTop = sp.st = st; if (window.scrollY !== y) window.scrollTo(0, y);
  const fe = fk && sp.aside.querySelector(fk); if (fe) fe.focus({ preventScroll: true }); // (the focus where it was: Enter stays the row's or the chip's)
}
// the window crosses 1600 px (or the height 760): a list page draws again in its own layout
if (DESKQ.addEventListener) DESKQ.addEventListener('change', () => { if (routed && !inSession && !ANA && DK.splitOf(curHash()) && !view.querySelector(':scope > .boardwrap')) route(); });
let skipPop = false;
// drills that own their address (no session entry of their own): leaving one by a button replaces it, so Back never lands in it again (D1)
const OWNED = ['bcdrill', 'thrdrill', 'rcdrill', 'bforce', 'swapdrill', 'pundrill', 'calc'];
const go = h => {
  const sess = inSession && inSession === location.hash, owned = OWNED.includes(location.hash.slice(1).split('-')[0]);
  if (location.hash === '#' + h) { if (sess) { inSession = null; skipPop = true; try { history.back(); } catch (e) { skipPop = false; } } route(sess ? -1 : undefined); }
  else if (sess || owned) { inSession = null; location.replace('#' + h); }
  else location.hash = h;
};

// Training screens share one layout: a top bar (leave, title, count, one menu, progress), the board,
// a panel under it, and a fixed bar of actions at the bottom. The tabs are hidden meanwhile. The menu: js/bscreen.js.
// "Capablanca vs Marshall, 1914": the names stay as written, "vs" is a word of its own so Hebrew can say it
const vsHtml = title => String(title).split(' vs ').map(x => `<bdi data-notr>${esc(x)}</bdi>`).join(' <span>vs</span> ');
function topbar(title, { sub = '', subName = '', subHtml = '', cnt = '', pct = null, close = 'today', share = false } = {}) {
  return `<header class="topbar"${areaOfHash() ? ` data-area="${areaOfHash()}"` : ''}><button type="button" class="x" data-close="${esc(close)}" aria-label="Back"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
    <div class="tt"><b>${esc(title)}</b>${subHtml ? `<small>${subHtml}</small>` : sub ? `<small>${esc(sub)}${subName ? ` <span data-notr>${esc(subName)}</span>` : ''}</small>` : ''}${CAPNOTE ? `<small class="plancap">${esc(capNote(CAPNOTE))}</small>` : ''}</div>${cnt ? `<span class="cnt">${esc(cnt)}</span>` : ''}${menuHtml(`${homeBtn()}${flipBtn()}${anaBtn()}${share ? shareBtn() : ''}<button type="button" class="bsz"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/></svg><em class="lbl">Board size</em><span></span></button>`)}
    ${pct != null ? `<div class="progress"><i style="width:${Math.round(pct)}%"></i></div>` : ''}</header>`;
}
// Share (PGN export, Or 2026-12-21): a share icon in the top bar of the game review and the analysis board, a ⋯ on each game of the Games list. They open the
// Share sheet (js/pgnshare.js) with the PGN of the game or board on screen (js/pgn.js). SHARE is the screen's way to build it, set while the screen is open.
let SHARE = null;
const shareLabel = () => (getLang() === 'he' ? 'שתף' : 'Share');
const shareBtn = () => `<button type="button" class="shr" aria-haspopup="dialog" aria-label="${shareLabel()}" title="${shareLabel()}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5.5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M8.3 10.8l7.4-4.1M8.3 13.2l7.4 4.1"/></svg><em class="lbl">${shareLabel()}</em></button>`;
const sharePref = { get: k => PREF[k], set: (k, v) => { PREF[k] = v; try { localStorage.setItem('prefs1', JSON.stringify(PREF)); } catch (e) { /* no storage */ } } };
const shareNow = () => { if (SHARE) openShare({ tr: trNow, pref: sharePref }, SHARE); };
const myName = g => String((LI.isLi(g) ? S.meta.liUser : USER) || '');
const firstLine = e => (e && e.l && e.l.length ? e.l[0] : null);
// the share context of one of his games. LB(): its labels (the review's own, else made from the stored analysis), lines(): the side lines of this session
// ({ at, moves }), evOf(fen): the engine's first line of a position a side line reached, fen(): the position on screen or null
function gameShare(g, { LB = null, lines = () => [], evOf = () => null, fen = () => null } = {}) {
  const me = myName(g), c = S.cls[g.id], headers = PGN.gameHeaders(g, { me, score: c ? c.score : null, opening: openingName(g, S.openings), eco: PGN.ecoCode(g, S.openings) });
  const usable = () => lines().filter(v => v.moves.length && v.at < g.san.length);
  return { kind: 'game', who: `${me || '?'} vs ${g.opp}`, file: PGN.fileName(g, me), fen, counts: () => ({ vars: usable().length }),
    link: ({ labels }) => gameLink({ headers, startFen: g.startFen, san: g.san, flip: g.color === 'b', labels: labels ? (LB ? LB() : labelGame(g, { book: bookNow() })).map(x => x && x.label) : null }, location.href),
    build: ({ vars, labels }) => {
      const o = { headers, startFen: g.startFen || PGN.START_FEN, moves: PGN.gameMoves(g, { LB: labels ? (LB ? LB() : labelGame(g, { book: bookNow() })) : null, vars: vars ? usable() : [], evOf }) };
      return { pgn: PGN.buildPgn(o, { vars, labels }), url: PGN.lichessUrl({ ...o, fen: fen() }, { vars }) };
    } };
}
// Home: in every top bar's menu (and on the roast), to Today. A session saves as it goes, so it leaves without asking; a coach game with moves asks first.
const homeLabel = () => (getLang() === 'he' ? 'בית' : 'Home');
const HOME_SVG = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/></svg>';
const homeBtn = () => `<button type="button" class="home" aria-label="${homeLabel()}" title="${homeLabel()}">${HOME_SVG}<em class="lbl">${homeLabel()}</em></button>`;
function goHome() {
  if (S.guard && !(S.guard.idle && S.guard.idle())) return askLeave(() => { S.guard = null; go('today'); });
  S.guard = null; go('today');
}
// "Analyze from here": a magnifier over a line of play; shown only while the screen gives a position (anaHere). A computer shows its key.
const anaLabel = () => (getLang() === 'he' ? 'נתח מכאן' : 'Analyze from here');
const anaBtn = () => `<button type="button" class="ana" hidden aria-label="${anaLabel()}" title="${anaLabel()}"${window.matchMedia && matchMedia('(pointer: fine)').matches ? ' aria-keyshortcuts="A"' : ''}><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/><path d="M7 12l2-2.5 2 1.5 2.5-3"/></svg><em class="lbl">${anaLabel()}</em></button>`;
// Flip: two arrows turning; shown while the screen has a board on it (barPaint). A computer shows its key, F.
const flipLabel = () => (getLang() === 'he' ? 'הפוך לוח' : 'Flip board');
const flipBtn = () => `<button type="button" class="flip" hidden aria-label="${flipLabel()}" title="${flipLabel()}"${window.matchMedia && matchMedia('(pointer: fine)').matches ? ' aria-keyshortcuts="F"' : ''}><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v13"/><path d="M4 14l3 3 3-3"/><path d="M17 20V7"/><path d="M14 10l3-3 3 3"/></svg><em class="lbl">${flipLabel()}</em></button>`;
// end of a session: what happened, then the next actions in the bottom bar. The coach's face follows the score in the headline (js/pics.js);
// confetti for a drill session with 80% or more right; o.cheer (true or false) decides instead (a lesson: its first finish, or a repeat at 100%).
// o.face: a face of its own.
// A session started from Today's plan ends on "Next in plan", its primary button; the session's own buttons step back to secondary.
const resultScreen = (title, close, headline, body, actions, o = {}) => {
  paceStop();
  const sc = PICS.scoreOf(headline), face = o.face || PICS.endFace(sc, headline);
  view.innerHTML = `${topbar(title, { close })}<section class="hero" style="margin-top:12px">${PICS.img('mascot', face, { size: 84, lang: getLang(), cls: 'coachfig endfig' })}<h2>${headline}</h2>${body}</section><div class="actions">${actions}${S.fromPlan ? '<button type="button" id="plannext">Next in plan</button>' : ''}</div>`;
  if ($('#plannext')) { for (const b of view.querySelectorAll('.actions button:not(#plannext)')) b.classList.add('alt'); $('#plannext').onclick = () => { S.autoNext = true; go('today'); }; }
  if (o.cheer ?? PICS.cheers(sc)) motion.confetti();
};
// an empty state's coach (a hero with nothing to do yet)
const emptyFig = () => PICS.img('mascot', 'neutral', { size: 84, lang: getLang(), cls: 'coachfig endfig' });
/* ---- sessions sized to the plan (docs/specs/2026-12-19-today-plan.md D2) ---- */
// Today sets S.planCap = { id, n, waiting } (js/plan.js planCap: the count its row shows) when it starts an entry. The session of that entry
// takes it once (planTake) and stops at n; its top bar says "3 for today (20 waiting)" until it is left (CAPNOTE, cleared by route).
let CAPNOTE = null;
function planTake(...ids) {
  const c = S.planCap;
  if (!c || !ids.includes(c.id)) { CAPNOTE = null; return null; }
  S.planCap = null; CAPNOTE = c; return c;
}
const planCut = (list, ...ids) => PL.capList(list, planTake(...ids));
const capNote = c => (c.waiting ? `${c.n} for today (${c.waiting} waiting)` : `${c.n} for today`);
// the page a drill was started from (drills don't change the address)
const here = () => location.hash.slice(1) || 'today';
const pageHead = (title, right = '') => `<div class="pagehead"><h1>${esc(title)}</h1>${right}</div>`;

/* ---- Analyze from here: the analysis board over the screen he learns on, and Back to the same move (README "Analyze from here") ---- */
// A screen that shows a position registers it: anaHere(fn), fn() -> { start, moves, color } (the moves as UCI from the start position, or from a
// set-up one) or null while a question is open (the analysis would give the answer away). cleanup() drops it, so each screen registers its own.
// Opening it keeps the screen as it is: its DOM is hidden, not torn down, with its board, closures, counters and slips; its flow waits (anaIdle),
// its pace timer is paused, and the analysis board is drawn in a second <main> after it (anaBoard, with its own board). Back (the phone's, the
// top bar's, Esc) pops the history entry the analysis board pushed and shows the screen again exactly where it was. Nothing is graded meanwhile.
let ANAFN = null, ANA = null, anaSeq = 0, DEMO = null; // DEMO: the step-through (boardDemo) last drawn on the screen's board
const anaHere = fn => { ANAFN = fn; barPaint(); };
// a screen's flow (his opponent's next move, the line's auto-play) waits here while the analysis board is open
const anaIdle = async () => { while (ANA) await new Promise(r => setTimeout(r, 80)); };
// The position as shown: the screen's own line, or the step-through he is stepping on the same board (a solution, a trap, a refutation):
// then the screen's line up to where the demo starts (or the demo's own `from`) and the demo's moves up to its step.
function anaNow() {
  if (!ANAFN) return null; let a = null; try { a = ANAFN(); } catch (e) { a = null; } if (!a) return null;
  const x = anaArgs(a), d = DEMO, now = board && board.fen && board.fen();
  if (d && d.el.isConnected && now && anaPos(now) !== anaPos(x.end) && anaPos(now) === anaPos(d.steps[d.k])) {
    const tail = d.played.slice(0, d.k);
    if (d.from) return anaArgs({ start: d.from.start, moves: [...d.from.moves, ...tail], color: x.color });
    const n = prefixTo(x.fen, x.moves, d.start);
    return n >= 0 ? anaArgs({ start: x.fen, moves: [...x.moves.slice(0, n), ...tail], color: x.color }) : anaArgs({ start: d.start, moves: tail, color: x.color });
  }
  return x;
}
function anaPaint() { const b = view.querySelector('.topbar .ana'); if (b) { const off = !anaNow(); if (b.hidden !== off) b.hidden = off; } }
function anaOpen() {
  if (ANA || view.hidden) return; const a = anaNow(); if (!a) return;
  const id = ++anaSeq, ov = document.createElement('main');
  ov.id = 'anaview';
  ANA = { id, ov, fn: ANAFN, y: window.scrollY, pace: PACE, tb: window.__tb, done: null };
  if (PACE) PACE.t.touch(Date.now()); PACE = null; // the time away is not the session's: paused
  view.hidden = true; view.after(ov);
  try { history.pushState({ ana: id, d: (S.navDepth || 0) + 1 }, '', location.href); } catch (e) { /* not allowed here */ }
  navSync();
  window.scrollTo(0, 0);
  ANA.done = anaBoard(ov, { start: a.fen, color: FLIPPED ? (a.color === 'w' ? 'b' : 'w') : a.color, moves: a.moves, ply: a.ply, back: here(), alive: () => !!ANA && ANA.id === id, own: true });
  { const z = view.querySelector('.bsz span'), oz = ov.querySelector('.bsz span'); if (z && oz) oz.textContent = z.textContent; }
  barPaint();
  if (window.__ct) window.__ct.anaOpenAt = Date.now();
}
// the analysis board gone, the screen back (its pace timer goes on from now); -> the suspended state, or null
function anaShut() {
  const A = ANA; if (!A) return null; ANA = null;
  try { if (A.done) A.done(); } catch (e) { /* already gone */ }
  A.ov.remove(); view.hidden = false;
  if (A.pace) { A.pace.t.last = Date.now(); PACE = A.pace; }
  if (A.tb) window.__tb = A.tb;
  return A;
}
function anaClose() { const A = anaShut(); if (!A) return; barPaint(); window.scrollTo(0, A.y); }

/* ---- Flip the board (the top bar's, F), on every screen with a board ---- */
// FLIPPED: the boards are turned from their screen's own orientation. It lasts while the screen is open: the next board of the same drill
// session comes turned too (board.js flipHook); a new page (route) turns them back. The analysis board turns itself (#aflip, its own
// orientation; a set-up position turns it back). ONFLIP: what a screen paints over its board by square (the review's badges), painted again.
let FLIPPED = false;
const ONFLIP = new Set();
flipHook(() => FLIPPED);
async function flipNow() {
  const root = ANA ? ANA.ov : view, af = root.querySelector('#aflip');
  if (af) { af.click(); return; }
  if (!board || !board.el || !board.el.isConnected) return;
  if (await board.flip()) { FLIPPED = !FLIPPED; for (const f of ONFLIP) { try { f(); } catch (e) { /* its screen is gone */ } } }
}
// the top bar's buttons: Analyze while the screen gives a position, Flip while a board is on screen
function barPaint() {
  anaPaint(); if (NAVP) NAVP();
  for (const root of [view, ANA && ANA.ov].filter(Boolean)) {
    const b = root.querySelector('.topbar .flip'); if (!b) continue;
    const off = !(root.querySelector('#aflip') || (root === view && board && board.el && board.el.isConnected && board.el.getClientRects().length));
    if (b.hidden !== off) b.hidden = off;
  }
  for (const root of [view, ANA && ANA.ov].filter(Boolean)) barFit(root);
}


/* ---------------- views ---------------- */
// where a weekly weak spot belongs: [block, kind of work, items per unit of its target]
const MUST_AT = { miscount: ['calc', 'swap', 1], punish: ['games', 'pun', 1], missed: ['games', 'position', 1], hung: ['games', 'position', 1], ignored: ['calc', 'thr', 1], tactic: ['tactics', 'puzzle', 1], endgame: ['endgames', 'endgame', 1], slip: ['games', 'position', 3], fast: ['calc', 'calc', 1], clock: ['tactics', 'puzzle', 3], op: ['openings', 'card', 8], opspar: ['openings', 'spar', 3] };
// Calculation drill A ("bc"): its due items are counted here, in the Calculation block (cheap: no position is rebuilt; a puzzle item counts by its id)
const bcDueCount = () => dueItems('bc').filter(d => bcActive(d) && (isPzBc(d) || S.byId[d.gameId])).length;
// one new drill A session a day (10 items: half safe ones from his games, half unsafe ones, mostly from Lichess puzzles, which never run out)
function bcNewCount() {
  if (!S.games.length || daily().bcNew) return 0;
  return 10;
}
// drill B "Forcing moves first": 5 puzzles a day in the Calculation block (it had no count and paced as a Tactics puzzle, so the plan never gave it)
const BFORCE_DAY = 5;
const bforceLeft = () => Math.max(0, BFORCE_DAY - (daily().bforce || 0));
const bcLessonOpen = () => !!S.games.length && !S.deck['l-bcheck'];
// The newest imported game since he started (or today's), whatever its result, when it is not reviewed yet: the next rated game waits
// for its review (learning review 2026-12-17, finding 10). Only an imported game can be marked reviewed, and only once it is analysed,
// so the gate is always one he can clear. A game under 10 moves, or one abandoned or aborted, counts as reviewed by itself.
function lastGameUnreviewed() {
  const g = (S.meta.startedAt ? newSinceStart() : todayGames()).find(x => S.imported.has(x.id) && !x.pending && S.cls[x.id]);
  return g && !PL.reviewsItself(g) && !(S.reviews[g.id] && S.reviews[g.id].done) ? g : null;
}
// Games only: a new account's newest game, when it ended before the profile was made. The day does not ask for it (beforeProfile), but it is
// his first review, so the page offers it.
function oldGameToReview() {
  const g = S.games[0];
  return g && beforeProfile(g) && S.imported.has(g.id) && !g.pending && S.cls[g.id] && !PL.reviewsItself(g) && !(S.reviews[g.id] && S.reviews[g.id].done) ? g : null;
}
// one real rook ending a day in the Endgames block (learning review, finding 11): while one is left that he has not passed
const rookToday = () => (daily().rookend || daily().rookSkip || (ROOKEND && ROOKEND.every((_, i) => (S.meta.rookDone || []).includes(i))) ? 0 : 1);
// the placement test (docs/specs/2026-12-19-today-plan.md D3 (8)): once, while 5 or more lessons of puzzles are untouched
const placeNow = () => (S.meta.placeDone || !S.games.length ? [] : PL.placeLessons(LESSONS, lessonItem));
const newLessonsN = () => LESSONS.filter(L => !lessonItem(L) && !L.calc).length;
const prepLine = (n, d) => (d == null ? `Prep: ${n} new today` : `Prep: ${n} new today (game in ${d} days)`);
/* ---- Today (docs/specs/2026-12-22-ui-plan.md): the app's state handed to js/day.js, and the pages of js/todayui.js ---- */
// his rated games: of his time controls (bullet, and blitz on a rapid profile, never count), not cut short or abandoned
const ratedGames = () => [...S.games.filter(g => S.imported.has(g.id)), ...S.queue.filter(g => !S.byId[g.id])]
  .filter(g => g.end && !beforeProfile(g) && !PL.reviewsItself(g) && (!g.tc || wantGame(g.tc, gamesMode())));
const dayGame = g => ({ id: g.id, rid: g.rid, start: gameStart(g), end: g.end * 1000, pending: !!g.pending, reviewed: !g.pending && !!(S.reviews[g.id] && S.reviews[g.id].done) });
const itemsToday = dl => Object.values(dl.blockItems || {}).reduce((a, n) => a + n, 0);
function dayState() {
  const dl = daily(), v = topVillain();
  puzState();
  const dueP = dueItems('pos').length + (hasPositionCandidate() ? Math.max(0, 5 - dl.newPos) : 0);
  const pz = dl.puzzles || 0;
  const must = focusSpots();
  const hours = dayHours(), pace = S.meta.pace || {};
  // ---- the queues: what is waiting, block by block
  const TS = planTrees(), dues = TS.map(T => treeDue(T).length), oD = dues.reduce((a, d) => a + d, 0);
  // the prep tree first (D4): while it has a line to learn its new moves open Openings, ahead of the due cards, and the other trees' new
  // moves wait. A dated prep paces them to the game; the day before the game (and the day) is for its due cards and one spar.
  // Only a dated prep with its game still ahead holds the other trees' new moves back; an undated one (or one whose game is past) takes its
  // 10 first and the other trees share the rest of the day's limit (treeBudget).
  const prepT = TS.find(T => T.prep && treeNext(T)) || null, prepB = prepT ? treeBudget(prepT) : null;
  const prepRec = TS.filter(T => T.prep).map(prepFor).find(Boolean) || null, prepDays = prepRec ? prepDaysLeft(prepRec) : null;
  const prepReview = !!prepRec && prepDays <= 1;
  // then the trees with a line his games asked for
  const learnable = learnableTrees(TS);
  const newC = dl.newMoves || 0;
  // while the Alapin is parked the Open Sicilian is his only answer to 1...c5: its moves of the day come first, the other trees share the rest
  const newT = prepRec ? null : pickOpening(learnable, { parked: !!TREES.white.parked, newMoves: newC, left: T => treeBudget(T).left });
  // opening sparring (docs/specs/2026-12-18-sparring.md D9): a session of 3 lines when no sparring must-do is open
  const sparSc = must.some(x => x.task.spar && focusDone(x) < x.task.target) ? null : sparPlanScope();
  const pd = dueItems('puz').length, punD = punDueCount(), punN = punNewCount(), thrQ = thrDay(), rcQ = RCD.day(); RCD.warm(() => { if (curHash() === 'today') routeIdle(); });
  // lessons: the placement test, the due ones, then at most 2 new ones a day
  const place = placeNow(), lsD = lessonDue(), lsNewN = Math.min(PL.newLessonsLeft(dl.lessonNew), newLessonsN()), lsNext = lsNewN ? lessonNext() : null;
  const egD = egDue(), egPick = egD[0] || egNext(), trdD = dueItems('trd').length;
  const slowNow = slowStatus(S.meta, localDate());   // the 5 slow puzzles of the day: the first thing of the warm-up (js/slowpz.js)
  const queues = {
    // drill A comes first in the block every day (its due items, its lesson once, its 10 new items), then drill B, then the due calculation puzzles
    calc: [{ id: 'bc', kind: 'bc', n: bcDueCount(), act: 'bc' }, { id: 'bclesson', kind: 'calc', n: bcLessonOpen() ? 1 : 0, href: '#lesson-bcheck' }, { id: 'bcnew', kind: 'bc', n: bcNewCount(), act: 'bcnew' }, { id: 'thrlesson', kind: 'calc', n: thrLessonOpen() ? 1 : 0, href: '#lesson-histhreats' }, ...(BL.seeState(S.meta).plan ? [{ id: 'see', kind: 'see', n: BL.seeState(S.meta).days.last !== localDate() ? 1 : 0, act: 'see' }] : []), { id: 'thr', kind: 'thr', n: thrQ.due, act: 'thr' }, { id: 'thrnew', kind: 'thr', n: thrQ.new, act: 'thrnew' }, { id: 'rc', kind: 'rc', n: rcQ.due, act: 'rc' }, { id: 'rcnew', kind: 'rc', n: rcQ.new, act: 'rcnew' }, { id: 'bforce', kind: 'bforce', n: bforceLeft(), act: 'bforce' }, { id: 'calc', kind: 'calc', n: dueItems('calc').length, act: 'calc' }, { id: 'swaplesson', kind: 'calc', n: swapLessonOpen() ? 1 : 0, href: '#lesson-swap' }, { id: 'swap', kind: 'swap', n: swapDueCount(), act: 'swap' }, { id: 'swapnew', kind: 'swap', n: swapNewCount(), act: 'swapnew' }, { id: 'calcnew', kind: 'calc', open: true, act: 'calc' }],
    tactics: [{ id: 'missed', kind: 'missed', n: pd, act: 'rev' }, { id: 'weak', kind: 'puzzle', n: v && !must.some(m => m.key === v.k) ? Math.max(0, 20 - pz) : 0, act: 'vil' }, { id: 'rating', kind: 'puzzle', open: true, act: 'puz' }],
    // the warm-up: his own games' positions (reviews are the games steps' work, js/day.js)
    games: [...(slowNow.waiting ? [{ id: 'slow', kind: 'slow', n: slowNow.left, href: slowNow.href }] : []), { id: 'convlesson', kind: 'convlesson', n: convLessonOpen() && !dl.convDone ? 1 : 0, href: '#lesson-finish-day' }, { id: 'pun', kind: 'pun', n: punD, act: 'pun' }, { id: 'punnew', kind: 'pun', n: punN, act: 'punnew' },
      { id: 'pos', kind: 'position', n: S.games.length ? dueP : 0, href: '#deck' }],
    // the due "Trade or keep?" questions, one real rook ending, then the due endgames or the next one (learning review, finding 11: the
    // quick practice first, so a day with two endgame lessons due still plays them)
    endgames: [{ id: 'rookc', kind: 'rookc', n: rookcToday(), href: rookcNext() ? `#rookc-${rookcNext().id}` : '#rookc' }, { id: 'trd', kind: 'trd', n: trdD, href: '#trades' }, { id: 'rookend', kind: 'rookend', n: rookToday(), act: 'rookend' }, ...(egPick ? [{ id: 'eg', kind: 'endgame', n: egD.length || 1, href: `#eg-${egPick.id}` }] : [])],
    lesson: [...(place.length >= PL.PLACE_N ? [{ id: 'place', kind: 'place', n: place.length * PL.PLACE_PER, act: 'place' }] : []),
      ...(lsD.length ? [{ id: 'lesson', kind: PL.lessonKind(lsD[0]), n: lsD.length, href: `#lesson-${lsD[0].id}` }] : []),
      ...(lsNext ? [{ id: 'lessonnew', kind: PL.lessonKind(lsNext), n: lsNewN, href: `#lesson-${lsNext.id}` }] : [])],
    openings: [...(prepT && !prepReview ? [{ id: 'prepnew', kind: 'newmove', n: prepB.left, act: 'learn', tree: prepT.key }] : []),
      ...(prepReview && !dl.prepSpar ? [{ id: 'prepspar', kind: 'prepspar', n: 1, act: 'pspar' }] : []),
      ...(hasRep() ? [{ id: 'cards', kind: 'card', n: oD, act: 'cards' }] : []), ...(sparSc ? [{ id: 'spar', kind: 'spar', n: 3, act: 'spar' }] : []),
      ...(hasRep() ? [{ id: 'new', kind: 'newmove', n: newT ? treeBudget(newT).left : 0, act: 'learn', tree: newT ? newT.key : '' }] : [])],
  };
  const wk = weekNow(); if (wk && wk.entry) queues.lesson.unshift(wk.entry);
  goalFirst(queues, S.meta.weekGoal, weekKey()); // Your week's focus (js/weekly.js)
  const mustAll = must.map(x => { const [block, kind, mult] = MUST_AT[x.task.spar ? 'opspar' : x.key.startsWith('op:') ? 'op' : x.key] || ['tactics', 'puzzle', 1], todo = Math.max(0, x.task.target - focusDone(x)); return { x, id: 'must:' + x.key, block, kind, mult, n: todo * mult, todo, act: 'fz:' + x.key, label: x.task.label }; });
  const mustOpen = mustAll.filter(m => m.todo > 0);
  // a dated prep may need more than Openings' share: the step grows to its new moves plus 10 minutes for the due cards (within Learn 1)
  const prepNeed = prepT && prepB.prep && !prepReview ? prepB.left * PL.paceOf(pace, 'newmove') / 60 : 0;
  // the day's rated games, the one to review, and the game rules (stop after 2 losses, a break after a loss): a choice per profile
  const today = localDate(), games = ratedGames().filter(g => localDate(g.end * 1000) === today).sort((a, b) => a.end - b.end).map(dayGame);
  const unrev = lastGameUnreviewed(), RULES = gameRules();
  const lg = S.games.find(g => !beforeProfile(g)), breakUntil = RULES && lg && S.cls[lg.id] && S.cls[lg.id].score === 0 && Date.now() - lg.end * 1000 < 3600e3 ? lg.end * 1000 + 3600e3 : 0;
  const gate = PL.ratedGate({ rules: RULES, lossRun: lossRunToday(), breakUntil, mustLeft: 0, lastUnreviewed: !!unrev });
  const skill = skillPlanEntry(must);
  const input = () => ({ hours, queues, pace, mustDos: mustOpen, done: dl.blockSecs || {}, reviewSecs: dl.reviewSecs || 0, prepNeed, skill,
    games, last: unrev ? dayGame(unrev) : null, gate, breakUntil, learnedAt: (S.meta.learnDays || {})[today] || null,
    five: { on: (dl.five || 0) > (dl.full || 0), from: dl.fiveFrom || 0, items: itemsToday(dl) },
    waitFrom: (dl.waitFrom || 0) > (dl.waitStop || 0) && !games.some(g => g.end >= dl.waitFrom) ? dl.waitFrom : 0,   // (two stamps: daily counters merge by max)
    week: weekReview(), noGames: noOnline(), now: Date.now() });
  let D = planDay(input());
  // the day's learning, once done, is kept (the streak, and "learn before you play"), whatever is played after
  if ((D.learn1Done || D.five.done) && dl.lastAt && !(S.meta.learnDays || {})[today]) { (S.meta.learnDays ||= {})[today] = dl.lastAt; saveMeta(); D = planDay(input()); }
  const PLAN = { blocks: Object.values(D.parts).filter(Boolean).flatMap(p => p.plan) };
  skillTodayNote(PLAN);
  const entryOf = id => { for (const b of PLAN.blocks) { const e = b.entries.find(x => x.id === id); if (e) return e; } return null; };
  // the prep's new moves that do not fit in the day (D4): one line
  const prepE = entryOf('prepnew'), prepFull = prepE && prepE.n > prepE.planned ? `Prep needs ~${PL.roundMin(prepE.n * PL.paceOf(pace, 'newmove') / 60)} min; your day is full` : '';
  // what the prep's line says (on Openings): today's count; the moves that will not fit before the game (learn the main lines first: its
  // lines come in the tree's own order, main lines first); a count above his usual daily limit, said so
  const prepNote = prepReview ? (prepDays === 0 ? 'Prep: review day (game today)' : 'Prep: review day (game tomorrow)')
    : !prepT || !prepE || !prepE.planned ? ''
    : prepB.prep && prepB.wontFit > 0 ? `Prep: ${prepE.planned} new today; ${prepB.wontFit} won't fit before the game. Learn the main lines first.`
    : prepB.prep && prepE.planned > prepB.usual ? `Prep: ${prepE.planned} new today (game in ${prepDays} days, above your usual ${prepB.usual})`
    : prepLine(prepE.planned, prepRec ? prepDays : null);
  const X = { must, v, pz, sparSc, prepRec, prepNote, prepFull, PLAN, gate, breakUntil, games, input };
  if (window.__ct) Object.assign(window.__ct, { lastPlan: PLAN, lastDay: D, startBlock: id => startBlock(id, X) });   // dev only: the e2e reads it
  return { D, X };
}
// start one planner entry: its page, or its session at the count the plan holds for it
function startEntry(e, X) {
  const dl = daily();
  S.fromPlan = true;
  S.planCap = PL.planCap(e);
  if (e.href) return go(e.href.slice(1));
  const a = e.act;
  if (a.startsWith('fz:')) { const x = X.must.find(m => 'fz:' + m.key === a); if (x) x.task.start(); return; }
  if (a === 'skill') return skillStart(e.skill, true);
  if (a === 'cards') return reviewMoves();
  if (a === 'learn') { const Tr = TREES[e.tree]; if (!Tr) return; if (treeDue(Tr).length) return reviewMoves({ treeKeys: [Tr.key] }); const P0 = treeNext(Tr); return P0 ? startLearn(P0) : go(Tr.route); }   // its due moves first, then its next line
  if (a === 'pspar') { if (X.prepRec) { dl.prepSpar = true; saveMeta(); prepSparStart(X.prepRec); } return; }
  if (a === 'spar') return sparStart(sparScope(X.sparSc.id) || X.sparSc, 'spar', { remember: false });
  if (a === 'vil') { const c = planTake('weak'); return drill({ title: X.v.name, themes: PZ.VILLAIN_THEMES[X.v.k], n: c ? c.n : X.pz < 20 ? 20 - X.pz : 20, showTheme: false }); }
  if (a === 'rev') return drill({ title: 'Puzzles you missed', review: true, showTheme: false });
  if (a === 'puz') return drill({ title: 'Mixed puzzles', themes: null, n: 10, showTheme: false });
  if (a === 'calc') {   // due calc items first (only those, when drill A comes after them)
    const bc = X.PLAN.blocks.some(b => b.id === 'calc' && b.entries.some(x => ['bc', 'bclesson', 'bcnew', 'thrlesson', 'thr', 'thrnew', 'rc', 'rcnew', 'bforce', 'swaplesson', 'swap', 'swapnew'].includes(x.id) && x.planned > 0));
    return calcSession(5, null, e.id === 'calc' && bc);
  }
  if (a === 'bc') return go('bcdrill-due');
  if (a === 'bcnew') return go('bcdrill-new');
  if (a === 'see') return go('see-' + BL.planDrill(S.meta.see, localDate()));
  if (a === 'thr') return go('thrdrill-due');
  if (a === 'thrnew') return go('thrdrill-new');
  if (a === 'rc') return go('rcdrill-due');
  if (a === 'rcnew') return go('rcdrill-new');
  if (a === 'bforce') return go('bforce-' + Math.max(1, Math.min(BFORCE_DAY, e.planned || e.n || 1)));
  if (a === 'swap') return go('swapdrill-due');
  if (a === 'swapnew') return go('swapdrill-new');
  if (a === 'pun') return go('pundrill-due');
  if (a === 'punnew') return go('pundrill-new');
  if (a === 'place') return placeTest();
  if (a === 'rookend') return loadRookEnd().then(all => { const done = new Set(S.meta.rookDone || []), i = all.findIndex((_, j) => !done.has(j)); go(i >= 0 ? 'rookend-' + i : 'rookend'); });
}
// one block of today's plan: its first entry with planned work, then its open-ended one
function startBlock(id, X) {
  const b = X.PLAN.blocks.find(x => x.id === id); if (!b) return;
  const e = b.entries.find(x => !x.open && x.planned > 0 && (x.href || x.act)) || b.entries.find(x => x.open && x.act);
  if (e) startEntry(e, X);
}
// the main button's action (D.next of js/day.js)
function dayAct(n, X) {
  S.fromPlan = true;
  if (n.kind === 'review') return go('game-' + n.game.rid);
  if (n.kind === 'waiting' || n.kind === 'play') return go('dayplay');
  if (n.kind === 'five') return startFive();
  if (n.kind === 'full') { daily().full = Date.now(); saveMeta(); return vToday(); }
  if (n.kind === 'done') return go('daydone');
  if (n.kind === 'break') return drill({ title: 'Mixed puzzles', themes: null, n: 10, showTheme: false });
  return startEntry(n.entry, X);
}
// the 5-minute day: two slow positions, from his missed positions, else two long calculation puzzles
function startFive() {
  const dl = daily(), need = Math.max(1, FIVE_ITEMS - (itemsToday(dl) - (dl.fiveFrom || 0)));
  const pos = dueItems('pos').length + (hasPositionCandidate() ? Math.max(0, 5 - dl.newPos) : 0);
  if (pos) { S.planCap = { id: 'pos', n: Math.min(need, pos), waiting: 0 }; return go('deck'); }
  S.planCap = null; return calcSession(need);
}
// days in a row on which he learned before the first rated game (counted from S.meta.learnDays, never made up)
function learnedDays() {
  const ld = S.meta.learnDays || {}, today = localDate(), first = {};
  for (const g of ratedGames()) { const d = localDate(g.end * 1000); if (d !== today && !ld[d]) continue; const s = gameStart(g); if (!(first[d] < s)) first[d] = s; }
  return learnedFirst(today, ld, first);
}
const wireBack = () => { const b = view.querySelector('.t2back'); if (b) b.onclick = () => (S.navDepth > 0 ? history.back() : go('today')); };
function vToday() {
  if (!configured()) return vWelcome(); // a stranger, until the first run is built
  if (needsPicker(PREF)) showLookPicker(); else rankCheck();
  skillWeekCheck();
  caroCheckGames(); surScanOnce(); if (!ROOKEND) loadRookEnd().catch(() => {});
  const { D, X } = dayState();
  if (!needsPicker(PREF) && firstDay() && (D.five.done || D.steps.some(s => s.done))) rankCheck(true);
  const legacy = S.meta.legacy && !S.meta.movedIn && !S.meta.noMove && !((S.meta.xp || {}).total) && !S.imported.size;
  const notices = `${syncPill()}${chkLine()}${legacy ? `<section class="hero" style="--c:var(--acc)"><h2>Bring over your progress</h2><p>From the Claude version: there, go to Me and tap Save backup file. Then choose that file here.</p><div id="bkin3"></div><button type="button" class="ghost" id="nomove" style="margin-top:4px">I'm new: start fresh</button></section>` : ''}
    ${!S.meta.introDone && S.games.length ? `<a class="banner intro" href="#intro-1">${ic('spark', 'var(--acc)')}<span>See what your games say · 2 min</span></a>` : ''}
    ${offerWeek({ games: weekPool(), seen: S.meta.weekSeen, now: Date.now() }) ? weekOffer() : ''}`;
  const wk = weekNow();
  view.innerHTML = todayHtml(D, { notices, alone: noOnline(), learned: learnedDays(), week: wk, focus: wk ? wk.title : X.must[0] ? X.must[0].title : '', stopped: X.gate.why === 'stop', until: X.gate.why === 'break' ? new Date(X.breakUntil).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false }) : '', tc: fmtTc(myTc()), profileLabel: trNow('Profile') });
  if ($('#bkin3')) { backupPicker($('#bkin3')); $('#nomove').onclick = () => { S.meta.noMove = true; saveMeta(); vToday(); }; }
  $('#daygo').onclick = () => dayAct(D.next, X);
  if ($('#dayfive')) $('#dayfive').onclick = () => { const dl = daily(); dl.five = Date.now(); dl.fiveFrom = itemsToday(dl); saveMeta(); vToday(); };
  if ($('#dayfull')) $('#dayfull').onclick = () => { daily().full = Date.now(); saveMeta(); vToday(); };
  if ($('#daysee')) $('#daysee').onclick = () => go('daydone');
  // a session started from here ended on "Next in plan": the next thing starts
  if (S.autoNext) { S.autoNext = false; if (['learn', 'review', 'play', 'break', 'done', 'five'].includes(D.next.kind)) dayAct(D.next, X); }
}
// all his games of the main time controls, the shipped ones too (ratedGames is only the imported ones: enough for today, not for past weeks)
function weekPool() {
  return [...S.games, ...S.queue.filter(g => !S.byId[g.id])].filter(g => g.end && !PL.reviewsItself(g) && (!g.tc || wantGame(g.tc, gamesMode())));
}
// the time control he really plays most, as "seconds+increment" (js/stats.js mainTc): of the main time controls, else of any; 15+10 with no games
function myTc() { const pool = weekPool(); return SX.mainTc(pool) || SX.mainTc(pool, false) || SX.mainTc(S.games, false) || (S.meta.madeAt && dayHours() <= 1 ? '600+0' : '900+10'); } // (a new profile's short day: a game that fits it)
// a bot game's clock chips: his time control first, then 10+5 and 10+0 (and the one he chose before, so it stays marked)
function clockChoices(chosen) {
  const key = tc => { const [b, i] = String(tc).split('+'); return `${+b}+${+i || 0}`; };
  return [...new Set([myTc(), '600+5', '600+0', ...(chosen && chosen !== 'off' ? [chosen] : [])].map(key))].map(k => [k, fmtTc(k)]);
}
// Your week (js/weekly.js decides, js/weeklyui.js shows): its button opens the drill of the week's mistake, when it has something to practise
function weekDrill(kind) {
  const has = (list, run) => (list.length ? run : null);
  if (kind === 'hung' || kind === 'missed') return has(focusList(kind), () => focusMoments(kind));
  if (kind === 'ignored') return has(thrMissedOpen(), () => go('thrdrill-fz'));
  if (kind === 'miscount') return has(swapPoolNow().trouble, () => go('swapdrill-fz'));
  if (kind === 'punish') return has(convPoolNow().punish, () => go('pundrill-fz'));
  if (kind === 'slip') return has(convertCandidates().filter(x => !(S.meta.converted || []).includes(x.id)), () => go('convert'));
  if (kind === 'endgame') { const open = egMoments().filter(x => !x.done); return has(open, () => { S.fzEg = true; egMine(open.slice(0, 2), 0, 0); }); }
  const spot = weakSpots().find(x => x.key === 'tactic'); return spot ? spot.task.start : () => tacticMust(null);
}
function vWeekly() {
  if (!configured()) return vWelcome();
  const s = weekSummary({ games: weekPool(), cls: S.cls, learnDays: S.meta.learnDays || {}, now: Date.now(), canDrill: k => !!weekDrill(k) });
  if (!s) return location.replace('#today');
  if (keepWeek(S.meta, s, weekKey())) saveMeta();
  view.innerHTML = weeklyHtml(s, { lang: getLang(), backLabel: trNow('Back') });
  $('#wkgo').onclick = () => { const run = s.focus && weekDrill(s.focus); if (run) run(); else go('today'); };
  $('#wkall').onclick = () => go('week');
}
// the game's page: play one, wait for it, then its review
function vDayPlay(msg = '') {
  if (!configured()) return vWelcome();
  const { D, X } = dayState(), n = D.next;
  if (!['play', 'waiting', 'review'].includes(n.kind)) return location.replace('#today');
  const auto = syncOn() && (fromSite('chesscom') || fromSite('lichess')), li = fromSite('lichess') && !fromSite('chesscom');
  const state = n.kind === 'review' ? 'review' : n.kind === 'play' ? 'ready' : X.games.some(g => g.pending) ? 'checking' : 'waiting';
  const at = n.kind === 'review' ? X.games.findIndex(g => g.id === n.game.id) + 1 : n.n || X.games.length;
  view.innerHTML = playHtml({ n: at, total: at ? D.shape.games1 + D.shape.games2 : 0, state, tc: fmtTc(myTc()), auto, msg, backLabel: trNow('Back'), pill: syncPill(),
    site: li ? 'Lichess' : 'Chess.com', url: li ? 'https://lichess.org/' : 'https://www.chess.com/play/online' });
  const on = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; };
  on('dpreview', () => { S.fromPlan = true; go('game-' + n.game.rid); });
  on('dpimport', () => go('import'));
  on('dpback', () => go('today'));
  if (state === 'checking') { pumpQueue(); refreshPill(); }
  on('dpgo', () => { daily().waitFrom = Date.now(); saveMeta(); vDayPlay(); });
  on('dpstop', () => { daily().waitStop = Date.now(); saveMeta(); go('today'); });
  on('dpcheck', async () => {
    const b = $('#dpcheck'); b.disabled = true; $('#dpmsg').textContent = `Checking ${SITE_NAME[chkSite()]}…`;
    let found = 0, err = '';
    try { found = await fetchNew({ force: true }); pumpQueue(); if (!found) retryArm('now'); } catch (e) { err = e.message; }
    if (curHash() === 'dayplay') vDayPlay(found ? '' : err || 'Not there yet. It can take a few minutes.');
  });
}
// "Day done": the streak, what was done, the reminder
function vDayDone() {
  if (!configured()) return vWelcome();
  const { D, X } = dayState();
  if (!D.done && D.next.kind !== 'done') return location.replace('#today');
  const n = X.games.length, r = X.games.filter(g => g.reviewed).length, five = D.five.done;
  const items = five ? ['Two slow positions.'] : [!D.early && !noOnline() && 'You learned first', D.steps.some(x => x.id === 'learn2') ? 'Learn 1 and Learn 2' : 'Learn 1',
    n && (n === 1 ? '1 game' : `${n} games`), r && (r === 1 ? '1 review' : `${r} reviews`)].filter(Boolean);
  view.innerHTML = doneHtml({ alone: noOnline(), learned: learnedDays(), early: D.early, five, items, extra: remindHtml('remind-t'), backLabel: trNow('Back') });
  $('#ddclose').onclick = () => go('today');
  remindWire($('#remind-t'));
  motion.flame($('#plandone'), 'flame:' + localDate());   // lit once a day; steady on a redraw
}
// how you score in games that end within 90 minutes of a loss (so started soon after it)
function afterLossRate() {
  const gs = resGames(S.games).sort((a, b) => a.end - b.end); let n = 0, p = 0;
  for (let i = 1; i < gs.length; i++) { const a = gs[i - 1], b = gs[i]; if (S.cls[a.id] && S.cls[a.id].score === 0 && b.end - a.end < 5400 && S.cls[b.id]) { n++; p += S.cls[b.id].score; } }
  return n >= 10 ? ` Your games started right after a loss score ${Math.round(p / n * 100)}%.` : '';
}
function villainRow(x) {
  const pct = x.base ? Math.min(100, Math.round(x.rate / (x.base * 2) * 100)) : 0;
  const better = x.trend !== 'worse';
  return `<div class="vrow" role="button" tabindex="0" data-vk="${x.k}" style="cursor:pointer"><div class="row" style="justify-content:space-between"><b>${esc(x.name)}</b>${x.few ? '' : `<span class="tag ${x.trend === 'better' ? 'win' : x.trend === 'worse' ? 'loss' : ''}">${x.retired ? 'Retired' : x.trend === 'better' ? 'Better this week' : x.trend === 'worse' ? 'Worse this week' : 'Steady'}</span>`}</div>
    <div class="meter" role="img" aria-label="${esc(x.name)} level"><i class="${better ? 'good' : ''}" style="width:${pct}%"></i></div>
    <small class="soft">${esc(x.you)}. ${x.rec} this week: ${x.rate.toFixed(2)} a game, usually ${x.base.toFixed(2)}. <b>Tap to drill it.</b></small></div>`;
}

/* ---- first run ---- */
function introStats() {
  const gs = [...S.games].sort((a, b) => a.end - b.end);
  const days = new Set(gs.map(g => localDate(g.end * 1000))).size;
  let afterLoss = 0, afterLossExp = 0, afterLossN = 0;
  const rg = resGames(gs); // the results (and the score expected by rating) only from games whose result counts
  for (let i = 1; i < rg.length; i++) {
    const p = rg[i - 1], c = rg[i];
    if (S.cls[p.id].score === 0 && c.end - p.end <= 3000) {
      afterLossN++; afterLoss += S.cls[c.id].score; afterLossExp += 1 / (1 + 10 ** ((c.oppElo - c.myElo) / 400));
    }
  }
  const scand = rg.filter(g => g.color === 'b' && g.san.slice(0, 4).join(' ') === 'e4 d5 exd5 Nf6');
  return { n: gs.length, days, perGame: SX.statsOf(saveOf(), gs).perGame, afterLoss, afterLossExp, afterLossN, scandN: scand.length, scandPts: scand.reduce((s, g) => s + S.cls[g.id].score, 0) };
}
function vIntro(step = '1') {
  if (!S.games.length) return go('today'); // (nothing to tell yet: a new account, or an old address)
  const st = introStats();
  const next = n => `<div class="row" style="margin-top:14px"><button type="button" id="next">${n}</button></div>`;
  if (step === '1') {
    view.innerHTML = `<section class="card"><p class="soft">Your games, analyzed move by move</p>
      <p class="big">${st.n} games in ${st.days} days</p>
      <div class="stat"><div><b class="num">${st.perGame.toFixed(1)}</b>clear blunders a game</div>
      ${st.afterLossN ? `<div><b>${st.afterLoss} of ${st.afterLossN}</b>points in games started right after a loss (by rating you should have scored about ${Math.round(st.afterLossExp)})</div>` : ''}
      ${S.meta.owner ? `<div><b>${st.scandPts} of ${st.scandN}</b>points with the old 2...Nf6 Scandinavian</div>` : ''}</div>
      <p>This app trains exactly these things, using your own games.</p>${next('Meet your villains')}</section>`;
    $('#next').onclick = () => go('intro-2');
  } else if (step === '2') {
    const v = villainStats().filter(x => x.total);
    if (!v.length) return vIntro('3');
    view.innerHTML = `<section class="card"><h2>Your villains</h2><p class="soft">Each is a mistake you keep making. Their meters move every time new games come in, and a villain retires after a week without showing up in your games.</p>
      ${v.map(x => `<div class="item" style="margin:8px 0"><span><b>${esc(x.name)}</b><br><small>${esc(x.you)}</small></span><span class="tag loss">${x.total} ${x.total === 1 ? 'time' : 'times'}</span></div>`).join('')}
      ${next('Fix your most painful one')}</section>`;
    $('#next').onclick = () => go('intro-3');
  } else if (step === '3') {
    const lost = S.games.filter(g => S.cls[g.id].score < 1).sort((a, b) => S.cls[b.id].peak - S.cls[a.id].peak)[0];
    const e = lost && S.cls[lost.id].events.slice().sort((a, b) => b.drop - a.drop)[0];
    if (!e) return vIntro('4'); // (every game won, or no moment to show)
    view.innerHTML = `<section class="card"><h2>Your most painful game</h2>
      <p>Against ${esc(lost.opp)} on ${shortDate(lost.end * 1000)} you reached ${S.cls[lost.id].peak}% winning chances, and didn't win. Here's the moment it turned.</p>
      <div class="row"><button type="button" id="fixit">Try to fix it</button><button type="button" class="alt" id="skip">Skip</button></div></section>`;
    $('#fixit').onclick = () => { S.introNext = 'intro-4'; go(`fix-${lost.rid}-${e.ply}`); };
    $('#skip').onclick = () => go('intro-4');
  } else {
    const t = bestTrophies(1)[0];
    view.innerHTML = `<section class="card"><h2>Your first trophy</h2>
      ${t ? `<p>Your best find so far: <b>${esc(t.san)}</b> against ${esc(t.g.opp)}. It was the only good move, ${t.gap} points of winning chances better than anything else.</p><div class="board" id="tboard" style="max-width:320px"></div>` : ''}
      <p>From now on: play your games, and review each one before the next.</p>
      <div class="row"><button type="button" id="done">Start training</button></div></section>`;
    if (t) { board = new Board($('#tboard'), { fen: t.fen, orientation: t.g.color }); board.arrow(t.g.uci[t.ply]); }
    $('#done').onclick = () => { S.meta.introDone = true; S.meta.startedAt = Date.now(); saveMeta(); go('today'); };
  }
}

/* ---- games list & game ---- */
// how a game ended, in a few words
function endWord(g, score) {
  const t = (g.term || '').toLowerCase(), r = (g.result || '').toLowerCase();
  if (/checkmate/.test(t) || r === 'checkmated') return 'checkmate';
  if (/resign/.test(t) || r === 'resigned') return score === 1 ? 'he resigned' : 'you resigned';
  if (/time/.test(t) || r === 'timeout') return 'on time';
  if (/abandon/.test(t) || r === 'abandoned') return 'abandoned';
  if (/stalemate/.test(t) || r === 'stalemate') return 'stalemate';
  if (/repetition/.test(t) || r === 'repetition') return 'repetition';
  if (/agreement/.test(t) || r === 'agreed') return 'agreed';
  if (/insufficient/.test(t) || r === 'insufficient') return 'not enough material';
  return '';
}
// Games: the newest first, by day, GU.PAGE at a time; one main button only when a game waits for review (js/gamesui.js)
// said where a new account finds nothing: a blitz player's games do not come in unless he asks for them
const rapidOnlyHtml = () => '<p class="note" id="rapidonly"><span>Only games of 10 minutes or more come in.</span> <a href="#settings-games">Bring in blitz too</a></p>';
function vGames() {
  const F = S.gameFilter || 'all', q = S.gameQ || '', panel = !!S.gamePanel || F !== 'all' || !!q;
  const wait = lastGameUnreviewed() || oldGameToReview();
  const reviewed = g => !!(S.reviews[g.id] && S.reviews[g.id].done);
  const keep = g => { const f = S.gameFilter || 'all', score = S.cls[g.id].score; return f === 'all' || (f === 'loss' && score === 0) || (f === 'unrev' && score === 0 && S.imported.has(g.id) && !reviewed(g)) || (f === 'bl' && nBl(g) > 0); };
  const opening = g => openingName(g, S.openings);
  const list = () => gameList(GU.searchGames(S.games.filter(keep), S.gameQ, opening), S.gameShown || GU.PAGE, wait);
  view.innerHTML = GU.gamesHtml({ notices: `${syncPill()}${chkLine()}${fpTodayHtml()}`, review: wait && { rid: wait.rid, opp: wait.opp }, f: F, q, qLabel: trNow('Opponent or opening'), panel, list: list(), empty: !S.games.length, alone: noOnline(), analysing: !!S.queue.length && !S.sync.err,
    hint: !isBlitz() && LI.sitesOf(S.meta).some(k => (k === 'lichess' ? liUser() : USER)) ? rapidOnlyHtml() : '', profileLabel: trNow('Profile') });
  // (the handlers hold the page's own element: on a computer the list is moved beside a game)
  const root = view.querySelector('[data-page="games"]'), $r = sel => root.querySelector(sel);
  const redraw = () => { $r('#glist').innerHTML = list(); wireMore(); };
  const wireMore = () => { const m = $r('#gmore'); if (m) m.onclick = () => { S.gameShown = (S.gameShown || GU.PAGE) + GU.PAGE; redraw(); }; };
  wireMore();
  // (on a computer the list sits beside a game: both again, the focus back on the chip so Enter stays the chip's, never the summary's primary)
  fpTodayWire();
  { const b = $r('#greview'); if (b) b.onclick = () => go('game-' + b.dataset.rid); }
  { const b = $r('#gimport'); if (b) b.onclick = () => go('import'); }
  { const b = $r('#gfind'); if (b) b.onclick = () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    S.gamePanel = open; b.setAttribute('aria-expanded', String(open)); $r('#gpanel').hidden = !open;
    if (!open) { S.gameFilter = 'all'; S.gameQ = ''; $r('#gq').value = ''; for (const c of root.querySelectorAll('#gf [data-f]')) c.classList.toggle('on', c.dataset.f === 'all'); redraw(); }
  }; }
  { const i = $r('#gq'); if (i) i.oninput = () => { S.gameQ = i.value; S.gameShown = 0; redraw(); }; }
  for (const b of root.querySelectorAll('#gf [data-f]')) b.onclick = () => { S.gameFilter = b.dataset.f; S.gameShown = 0; if (!SPLIT) return vGames(); route(); const c = document.querySelector(`.dsk-list #gf [data-f="${CSS.escape(b.dataset.f)}"]`); if (c) c.focus({ preventScroll: true }); };
}

// A list of games by day, `shown` of them (Games; a structure's "Your games with it"). `wait`: the game that waits for review.
function gameList(games, shown, wait = lastGameUnreviewed()) {
  const today = localDate(), yest = addDays(today, -1);
  const dayName = d => d === today ? '<span>Today</span>' : d === yest ? '<span>Yesterday</span>' : `<span data-notr>${shortDateL(new Date(d + 'T12:00').getTime())}</span>`; // the date stays as the phone writes it
  const row = g => {
    const score = S.cls[g.id].score, r = score === 1 ? 'win' : score === 0 ? 'loss' : 'draw';
    const status = S.reviews[g.id] && S.reviews[g.id].done ? 'reviewed' : S.imported.has(g.id) && (score === 0 || (wait && g.id === wait.id)) ? 'review' : '';
    return GU.gameRow({ rid: g.rid, res: r + (voidRes(g) ? ' void' : ''), letter: wld(r), opp: g.opp, elo: g.oppElo, color: g.color, tc: blitzOf(g) ? fmtTc(g.tc) : '', opening: GU.shortOpening(openingName(g, S.openings)), status, badge: fpBadge(g) });
  };
  const { groups, more } = GU.byDay(games, shown, g => localDate(g.end * 1000));
  return GU.daysHtml({ empty: !S.games.length, more, days: groups.map(G => { const t = FP.tally(G.all, scoreG, voidRes); return { name: dayName(G.d), n: t.n, pts: t.pts, rows: G.gs.map(row) }; }) });
}

/* ---- the review (docs/specs/2026-12-16-game-review.md, lane R): the summary of a game, then the game move by move ---- */
let rvRO = null; // watches the board, so the badge follows its size
let rvKeep = []; // the review's blocks that never get shorter (keepTall)
// The phone's portrait layout (the same query as css/review.css). A block whose height differs from one position to the next (the coach, the opening panel, the explorer: up to
// 600 px) never gets shorter while its screen is open: a page scrolled to its end is not pulled up, and what he reads is not moved, when a step has less to show.
const PHONEQ = window.matchMedia ? matchMedia('(max-width:759px) and (orientation:portrait), (max-width:559px)') : { matches: false };
function keepTall(el) {
  if (!el || typeof ResizeObserver === 'undefined') return null;
  let max = 0;
  const ro = new ResizeObserver(() => { if (!el.isConnected || !PHONEQ.matches) return; const h = Math.ceil(el.getBoundingClientRect().height); if (h > max) { max = h; requestAnimationFrame(() => { el.style.minHeight = h + 'px'; }); } }); // (a frame later: a size change inside the observer's own callback is the "loop completed with undelivered notifications" error)
  ro.observe(el); return ro;
}
let rvKeyH = null; // the Home/End listener of the open review (one at a time)
let RETRY_KEY = null; // the review's N (Next mistake) listener while it is open
const RV_RETRY = ['inaccuracy', 'mistake', 'miss', 'blunder'], RV_ARROW = ['good', 'inaccuracy', 'mistake', 'miss', 'blunder'];
/* ---- the eval graph of the game review, shared with the analysis board: White's winning chances at positions 0..N ---- */
// dots: [{ pos, label }] put on the graph (a position index and its label colour)
// The coach (js/pics.js) beside the words of a coach box: one <img> per box holder, kept across the box's redraws with only its picture swapped,
// so a step never blinks. holder: the box (.rvcoach) or the element the box is drawn into. face: PICS.FACES.
function coachFig(holder, face) {
  const box = holder && (holder.matches('.rvcoach') ? holder : holder.querySelector('.rvcoach')); if (!box) return;
  PICS.preloadReviewArt();
  let f = holder._fig;
  if (!f || f.dataset.lang !== getLang()) { const t = document.createElement('template'); t.innerHTML = PICS.img('mascot', face, { size: 52, lang: getLang(), cls: 'coachfig', eager: true }); f = holder._fig = t.content.firstElementChild; f.dataset.lang = getLang(); }
  else if (f.dataset.pic !== 'mascot:' + face) { f.src = PICS.src('mascot', face); f.alt = PICS.altOf('mascot', face, getLang()); f.dataset.pic = 'mascot:' + face; }
  if (box.firstChild !== f) box.prepend(f);
}
// The coach's voice (js/voice.js, Settings -> Coach): a tone line under a move's heading and a sign-off after the explanation of his own mistake, and single
// tone lines (the summary, the roast). Classic is no tone layer: the strings are '' and the screens are as they were. The facts are never touched.
const voiceP = (t, cls = '') => t ? `<p class="${cls.includes('rline') ? '' : 'rvvoice '}${cls}" data-voice="${PREF.voice}">${esc(t)}</p>` : ''; // (on the roast's cards it takes the card's own line style)
const voiceLine = (slot, o, cls = '') => voiceP(VT(PREF.voice, getLang(), slot, o), cls);
function voiceBits(label, mine, san, seed) {
  if (!label || !PREF.voice || PREF.voice === 'classic') return { open: '', sign: '' };
  const lang = getLang();
  return { open: voiceP(VO(PREF.voice, lang, label, { mine, san, seed })), sign: mine ? voiceP(VS(PREF.voice, lang, label, seed), 'rvsign') : '' };
}
// a drill's verdict words in the voice (Classic and a voice without the slot: the fallback, the app's own words)
const vsay = (slot, fallback, seed = '') => VT(PREF.voice, getLang(), slot, { seed: `${slot}:${seed}:${Date.now() >> 14}` }) || fallback;
const lbIconH = (l, cls = '', ply = '-') => `<i class="lb ${cls}" data-k="${ply}:${l}" data-label="${l}" style="--c:var(--lb-${l})" aria-hidden="true">${LABEL_SYM[l]}</i>`;
function rvGraphHtml(WP, N, cur, dots = []) {
  const W = 400, H = 90, pts = WP.map((w, i) => `${(i / Math.max(1, N) * W).toFixed(1)},${(H * (1 - w / 100)).toFixed(1)}`);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><rect class="gbg" width="${W}" height="${H}"/><polygon class="garea" points="0,${H} ${pts.join(' ')} ${W},${H}"/><line class="gmid" x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}"/><polyline class="gline" points="${pts.join(' ')}"/></svg>`
    + dots.map(d => `<i class="gdot" style="left:${(d.pos / Math.max(1, N) * 100).toFixed(2)}%;top:${(100 - WP[d.pos]).toFixed(1)}%;--c:var(--lb-${d.label})"></i>`).join('')
    + `<i class="gcur" id="rv-gcur" style="left:${(cur / Math.max(1, N) * 100).toFixed(2)}%"></i>`;
}
const rvGraphCursor = (i, N) => { const k = $('#rv-gcur'); if (k) k.style.left = (i / Math.max(1, N) * 100).toFixed(2) + '%'; };
// tap or drag on the graph: down(i) and move(i) while the finger is down, up(i) at the end (the position index 0..N)
function rvGraphHook(el, N, { down: onDown, move: onMove, up: onUp, cancel: onCancel }) {
  if (!el) return;
  const at = e => { const r = el.getBoundingClientRect(), n = typeof N === 'function' ? N() : N; return Math.max(0, Math.min(n, Math.round((e.clientX - r.left) / Math.max(1, r.width) * n))); };
  let isDown = false, last = -1;
  el.addEventListener('pointerdown', e => { isDown = true; try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } last = at(e); onDown(last); });
  el.addEventListener('pointermove', e => { if (!isDown) return; const i = at(e); if (i === last) return; last = i; onMove(i); });
  el.addEventListener('pointerup', e => { if (!isDown) return; isDown = false; onUp(at(e)); });
  el.addEventListener('pointercancel', () => { isDown = false; onCancel(); });
}
// preview: the summary the Games page opens by itself beside its list on a computer (desktop mode): no review timer, nothing seen or reviewed,
// until he starts the step-through (Start review, Fix my mistakes, a key moment, the graph: renderStep)
function vGame(rid, plyArg, { preview = false } = {}) {
  const g = S.byRid[rid]; if (!g) return go('games');
  const id = g.id; S.lastGame = rid;
  const sid = SID, fens = fensOf(g), N = g.san.length, me = g.color;
  let c = S.cls[id];
  const rev = S.reviews[id] || { id, flags: {}, done: false };
  let track = S.imported.has(id) && !preview; // only the games he imported count as reviewed (and give XP)
  const engage = () => { if (!preview) return; preview = false; track = S.imported.has(id); if (track && !rev.done) paceStart('review', 1); if (SPLIT && SPLIT.top) SPLIT.picked = true; };
  if (track && !rev.done) paceStart('review', 1);
  if (rvRO) { rvRO.disconnect(); rvRO = null; }
  for (const o of rvKeep) o.disconnect(); rvKeep = [];
  let seenT = null, dragging = false;
  let LB = [], WP = [], cur = 0, mode = 'load', tok = 0, retry = null, lineOn = false, lineDraw = null, filt = null, deepMsg = '';
  // his mistakes whose best move may be drawn: Retry is offered there, so the green arrow waits for a try that failed (or was right), Show me,
  // or his stepping on past the move (UX review finding 7: the arrow gave the answer the coach's hint kept back)
  const revealed = new Set();
  let lateDeep = false; // a deep result came while a Retry was open (taken when it ends)
  let fix = null; // Fix my mistakes (a lost game): { list: the plies retried first, k: the one on the board }
  // plies the deeper check has still to look at (content review S5): their quick evals can be wrong, so the coach says nothing about them until it is done
  let deepPend = null;
  // #game-<id> opens the start of the review (js/keyrevui.js); #game-<id>-full the whole game (the summary, then move by move); a ply its move
  const fullGame = String(plyArg ?? '') === 'full';
  const deep = /^\d+$/.test(String(plyArg ?? '')) && +plyArg >= 0 && +plyArg <= N ? +plyArg : null; // a deep link out of range opens the start
  const resume = S.gamePly && S.gamePly.rid === rid ? S.gamePly.ply : deep; S.gamePly = null;
  const clampI = i => Math.max(0, Math.min(N, i));
  const lbIcon = (l, cls = '', ply = '-') => `<i class="lb ${cls}" data-k="${ply}:${l}" data-label="${l}" style="--c:var(--lb-${l})" aria-hidden="true">${LABEL_SYM[l]}</i>`;
  const moveLabel = p => `${Math.floor(p / 2) + 1}${p % 2 ? '...' : '.'} ${g.san[p]}`;
  // the clocks and times of the review: names, ratings and numbers are isolates that no translation touches (data-notr, bdi)
  const clocks = hasClocks(g), tm = txt => `<bdi data-notr>${esc(txt)}</bdi>`, spentS = s => spentText(s, getLang() === 'he');
  const whoIs = col => col === me ? { name: USER, elo: g.myElo, you: true } : { name: g.opp, elo: g.oppElo, you: false };
  const discH = col => `<i class="rvdisc ${col}" aria-hidden="true"></i>`;
  // the date is a node of its own ("Dec 15"): the dictionary writes it the Hebrew way; the time control stays as it is
  const head = () => topbar(`vs ${g.opp} (${g.oppElo})`, { subHtml: `<span>${c.score === 1 ? 'Won' : c.score === 0 ? 'Lost' : 'Draw'} with ${g.color === 'w' ? 'White' : 'Black'}${endWord(g, c.score) ? ` (${endWord(g, c.score)})` : ''}</span> · <span class="rvdate">${esc(shortDate(g.end * 1000))}</span> · <span data-notr>${esc(fmtTc(g.tc))}</span>`, close: 'games', share: true });
  const relabel = () => { LB = labelGame(g, { book: bookNow() }); WP = graphPoints(g); };
  // fair play: the badge under the header (an account closed for cheating), or a neutral note for any other closure; nothing while unknown or open
  const fpHead = (full = true) => { const k = fpKind(g); return k === 'cheat' ? `<p class="fphead" id="rv-fp">${fpBadge(g)}${full && voidRes(g) ? ` <small>${esc(FP.T.notCounted)}</small>` : ''}</p>` : k === 'closed' && full ? `<p class="note fphead" id="rv-fp">${esc(FP.T.closed)}</p>` : ''; };
  // reviewed (R3): every own Mistake, Miss and Blunder shown, or the summary opened when there is none
  function checkDone(save = false) {
    if (!track) return;
    if (!rev.done && reviewState(g, LB, rev).done) { rev.done = true; rev.at = Date.now(); paceStop(1); addXP(15, 'review'); save = true; }
    if (save) { S.reviews[id] = rev; store.put('reviews', id, rev).catch(() => {}); }
  }
  const setDeep = t => { deepMsg = t; const n = $('#deepnote'); if (n) { n.hidden = !t; n.textContent = t; } };
  // side lines he plays on this board (js/rvlines.js): kept for the session; the engine's searches are this screen's own (rvOwner), taken down when it closes
  const quickMem = {};
  let swipeH = null; // the window's pointerup that reads a swipe on the board (renderStep)
  const rv = RVL.make({ id, g, fens, LB: () => LB, alive: () => sid === SID, change: () => vRefresh(), icon: (l, key) => lbIcon(l, 'sm', key), book: bookNow,
    search: (fen, owner, front) => engine.search(fen, { nodes: Math.max(120000, engine.budget('quick')), multipv: 3, owner, front }), cancel: owner => engine.cancelOwner(owner),
    quick: fen => quickMem[fen] || (quickMem[fen] = engine.quickMove(fen, QUICK_DEPTH)), del: () => trNow(LT.del), group: () => trNow(LT.group) });
  SHARE = gameShare(g, { LB: () => LB, lines: () => rv.rec.vars, evOf: fen => firstLine(rv.done.get(fen)), fen: () => (mode !== 'step' && mode !== 'play' ? null : rv.inLine() ? rv.fen() : fens[cur]) });
  LEAVERS.add(() => { SHARE = null; rv.dispose(); if (swipeH) window.removeEventListener('pointerup', swipeH, true); });

  /* ----- the graph: White's winning chances, move by move ----- */
  function paintGraph() {
    const el = $('#rv-graph'); if (!el) return;
    el.innerHTML = rvGraphHtml(WP, N, cur, LB.filter(e => e.label && OWN_BAD.includes(e.label)).map(e => ({ pos: e.ply + 1, label: e.label })));
  }
  const gcursor = i => rvGraphCursor(i, N);
  function hookGraph() {
    rvGraphHook($('#rv-graph'), N, { down: i => { dragging = true; gcursor(i); if (mode === 'step') showPos(i, false); }, move: i => { gcursor(i); if (mode === 'step') showPos(i, false); },
      up: i => { dragging = false; if (mode === 'sum') renderStep(i); else if (mode === 'step') showPos(i, false); }, cancel: () => { dragging = false; } });
  }

  /* ----- the summary ----- */
  function priceHtml() {
    if (!hasRep() || me !== 'b' || g.san[0] !== 'e4' || g.san[1] !== 'd5') return '';
    const cc = new Chess(); cc.move('e4'); cc.move('d5');
    const e4 = activeTrees().filter(x => x.slot === 'e4');
    if (!e4.length || e4.some(x => treeIndex(x).has(posKey(cc)))) return ''; // his answer to 1.e4 already covers 1...d5
    const pr = priceOfD5(resGames(S.games), x => S.cls[x.id].score);
    return pr ? `<p class="rvprice" id="rv-price"><span>${esc(RT.price(pr.p, pr.n, pr.p2))}</span> <span>${esc(RT.priceAns)}</span> ${e4.map(x => `<b>${esc(x.name)}</b>`).join(' · ')}</p>` : '';
  }
  // a deep result that came while a Retry was open: its labels now (the screen is drawn right after)
  function flushLate() { if (!lateDeep) return; lateDeep = false; relabel(); checkDone(); quickNow(); }
  function renderSummary() {
    flushLate();
    mode = 'sum'; lineOn = false; retry = null; fix = null; rv.leave();
    if (rvRO) { rvRO.disconnect(); rvRO = null; }
    for (const o of rvKeep) o.disconnect(); rvKeep = [];
    if (board) { board.destroy(); board = null; }
    const ct = labelCounts(g, { labels: LB }), ac = accuracy(g, { labels: LB }), open = openingName(g, S.openings), om = keyMovesFound(g, LB);
    const accN = x => x == null ? '–' : x.toFixed(1);
    const blLine = c0 => { const n = nBl(g), b = c0.blunder, m = LB.filter(e => e.color === me && e.label === 'miss' && e.loss >= 20).length; return !n ? 'No blunders.' : n === b ? `Blunders: ${n}.` : RT.blSplit(n, b, m); };
    // key moments: the 3 biggest drops first, then the rest in move order; a Miss in a game already lost is left out (and counted in a note)
    const ko = keyOrder(g, LB), km = keyMoments(g, LB), ev = c.events.slice().sort((a, b) => a.ply - b.ply);
    const nLost = LB.filter(e => e.color === me && lostMiss(e, LB)).length;
    // a lost game: Fix my mistakes (the mistakes that matter) is the primary button
    const nFix = mistakePlies(g, LB).length, fixOn = c.score === 0 && fixMoments(g, LB).length > 0;
    const kmRow = e => `<button type="button" class="item" data-p="${e.ply}"><span>${lbIcon(e.label, '', e.ply)} <b>${esc(moveLabel(e.ply))}</b> <small>${esc(LABEL_EN[e.label])}</small><br><small>${Math.round(e.wb)}% → ${Math.round(e.wa)}%</small></span></button>`;
    const kmHtml = !km.length ? '<p id="rv-key">No mistakes worth flagging in this game.</p>'
      : `<div id="rv-key"><div class="list">${(ko.top.length ? ko.top : ko.rest).map(kmRow).join('')}</div>${ko.top.length && ko.rest.length ? `<p class="note rvkrest">${esc(RT.kmRest)}</p><div class="list">${ko.rest.map(kmRow).join('')}</div>` : ''}</div>`;
    const cr = caroMatch(g);
    const op = cr ? `<div class="helpbox ${cr.who === 'me' ? 'warn' : ''}"><p><b><span>${esc(cr.T.name)}</span>: <span>${esc(cr.who === 'end' ? cr.P.name : (cr.P.group || cr.P.name).replace('The start, and the', 'the'))}</span></b></p><p>${cr.who === 'end' ? (cr.short ? 'The game ended while you were still inside your line.' : 'You followed your line to its end.') : cr.who === 'me' ? `You left your line here: ${esc(plyLabel(cr.L, cr.played))} (your line: ${esc(plyLabel(cr.L, cr.book))}).${pieceItem(cr.P) ? " That move is back in your reviews today." : ''}` : `He left your line with ${esc(plyLabel(cr.L, cr.played))}: a move your tree doesn't cover yet.`}</p><p><a href="#${cr.T.line}-${cr.P.id}">Open the line</a></p></div>` : '';
    const turn = c.score < 1 && ev.length ? ev.slice().sort((a, b) => b.drop - a.drop)[0] : null;
    const first = km.find(e => OWN_BAD.includes(e.label)) || km[0];
    const cell = (l, side) => { const n = side === 'me' ? ct[l] : ct.opp[l]; return l === 'great' && side === 'opp' ? '<span class="zero">–</span>' : n ? `<button type="button" class="cnt" data-lb="${l}" data-side="${side}">${n}</button>` : '<span class="zero">0</span>'; };
    // the accuracies are one small line: you, then him (their ratings stand over the table of both players, in its fold)
    const accOf = (x, p, key) => `<span class="rvap"><span class="rvpn">${p.you || !p.name ? `<span>${esc(RT.you)}</span>` : tm(p.name)}</span> <b data-count="${key}">${accN(x)}</b></span>`;
    const eloOf = p => p.elo ? ` <small>${tm(String(p.elo))}</small>` : '';
    // everything else is folded (the app's fold, js/learnui.js): the folds he opened stay open for the session, a redraw included
    const F = S.folds || {}, fold = (k, title, body) => LU.foldHtml({ k, title, open: !!F[k], body }).replace('<details ', `<details id="${k}" `);
    // time (games with clocks): the average move, the longest think (it opens that move) and the clock at the end, for both sides
    const timeCard = () => {
      if (!clocks) return '';
      const ts = { me: timeStats(g, me), opp: timeStats(g, me === 'w' ? 'b' : 'w') }; if (!ts.me.n && !ts.opp.n) return '';
      const nm = p => p.name ? tm(p.name) : `<span>${esc(RT.you)}</span>`, long = t => t.longest ? `<button type="button" class="rvjump" data-p="${t.longest.ply}">${tm(spentText(t.longest.s, getLang() === 'he'))}<small>${tm(moveLabel(t.longest.ply))}</small></button>` : '–';
      const row = (k, f) => `<div class="rvtr"><span class="rvtk">${esc(RT[k])}</span><span class="rvtv">${f(ts.me)}</span><span class="rvtv">${f(ts.opp)}</span></div>`;
      return `<section id="rv-time"><div class="rvtt"><div class="rvtr rvth"><span></span><span class="rvtv rvpn">${nm(whoIs(me))}</span><span class="rvtv rvpn">${nm(whoIs(me === 'w' ? 'b' : 'w'))}</span></div>
        ${row('avgMove', t => tm(t.avg == null ? '–' : spentText(t.avg, getLang() === 'he')))}${row('longest', long)}${row('leftEnd', t => tm(t.left == null ? '–' : clockText(t.left)))}</div></section>`;
    };
    const time = timeCard(), about = `<p class="rvopen">${open ? `<span data-notr>${esc(open)}</span>` : ''}${g.url ? ` <a href="${esc(g.url)}" target="_blank" rel="noopener">${esc(LI.isLi(g) ? RT.lichess : RT.chesscom)}</a>` : ''}</p>${priceHtml()}${op}`;
    view.innerHTML = `${head()}
      <section id="rv-summary" class="rvsum">${fpHead()}
        <div class="rvres" id="rv-result" data-r="${c.score === 1 ? 'win' : c.score === 0 ? 'loss' : 'draw'}"><div class="rvr1"><b class="rvrp">${esc(c.score === 1 ? 'Won' : c.score === 0 ? 'Lost' : 'Drew')}</b>${endWord(g, c.score) ? `<span class="rvre">${esc(endWord(g, c.score))}</span>` : ''}</div>
          ${voiceLine(c.score === 1 ? 'won' : c.score === 0 ? 'lost' : 'drew', { seed: g.id })}</div>
        <p class="rvacc" id="rv-acc"><span class="rvak">${esc(RT.accuracy)}</span> ${accOf(ac.me, whoIs(me), `acc-me-${g.id}`)} <span aria-hidden="true">·</span> ${accOf(ac.opp, whoIs(me === 'w' ? 'b' : 'w'), `acc-opp-${g.id}`)}</p>
        <div id="rv-graph" class="rvgraph" role="img" aria-label="White's winning chances"></div>
        <p class="note deepnote" id="deepnote" hidden></p>
        <div class="rvfolds">
          ${fold('rv-yours', RT.yourMovesH, `<div id="rv-chips" class="rvchips">${TABLE.filter(l => ct[l]).map(l => `<button type="button" class="rvchip" data-lb="${l}" data-side="me" style="--c:var(--lb-${l})">${lbIcon(l)}<span>${esc(LABEL_EN[l])}</span><b>${ct[l]}</b></button>`).join('') || `<span class="note">${esc(RT.noLabels)}</span>`}</div>
            <p class="soft rvbl" id="rv-bl">${blLine(ct)}</p>${om.of ? `<p class="soft"><span id="rv-onlyf">${esc(RT.onlyMoves(om.found, om.of))}</span></p>` : ''}`)}
          ${fold('rv-both', RT.bothSides, `<table id="rv-table" class="rvtab"><thead><tr><th></th><th><span>${esc(RT.you)}</span>${eloOf(whoIs(me))}</th><th><span>${esc(RT.him)}</span>${eloOf(whoIs(me === 'w' ? 'b' : 'w'))}</th></tr></thead><tbody>${TABLE.map(l => `<tr><td><span class="rvl">${lbIcon(l)} <span>${esc(LABEL_EN[l])}</span></span></td><td>${cell(l, 'me')}</td><td>${cell(l, 'opp')}</td></tr>`).join('')}</tbody></table>
            <p class="note rvaccn" id="rv-qn"><span>${esc(RT.accuracyHelp)}</span></p>`)}
          ${fold('rv-kms', 'Key moments', `${voiceLine('key', { seed: g.id })}
            ${kmHtml}${nLost ? `<p class="note" id="rv-klost">${esc(RT.kmLost(nLost))}</p>` : ''}
            ${turn ? `<button type="button" class="item" id="turnpt">${ic('crown', 'var(--acc)')}<span><b>Replay the turning point</b><br><small>Move ${turn.moveNo}: you were ${standWord(turn.wb)}. Play it again against the engine.</small></span></button>` : ''}
            <p class="note">${esc(RT.graphHint)}</p>`)}
          ${time ? fold('rv-time-f', RT.timeH, time) : ''}
          ${fold('rv-about', RT.aboutGame, about)}
        </div>
      </section>
      <div class="actions">${fixOn ? `<button type="button" class="alt" id="rv-start">${esc(RT.startReview)}</button><button type="button" id="rv-fix">${esc(RT.fixMine(nFix))}</button>`
        : `${first ? `<button type="button" class="alt" id="rv-mine">${esc(RT.yourMistakes)}</button>` : ''}<button type="button" id="rv-start">${esc(RT.startReview)}</button>`}</div>`;
    menuAdd(view, [['playhere', 'Play on'], ['analyze', 'Analyze here']]);
    wireFolds();
    setDeep(deepMsg); paintGraph(); hookGraph();
    $('#rv-start').onclick = () => renderStep(1);
    if ($('#rv-fix')) $('#rv-fix').onclick = startFix;
    if ($('#rv-mine')) $('#rv-mine').onclick = () => renderStep(first.ply + 1);
    for (const b of view.querySelectorAll('#rv-key [data-p]')) b.onclick = () => renderStep(+b.dataset.p + 1);
    for (const b of view.querySelectorAll('.rvjump')) b.onclick = () => renderStep(+b.dataset.p + 1);
    for (const b of view.querySelectorAll('#rv-chips .rvchip, #rv-table .cnt')) b.onclick = () => { const l = b.dataset.lb, mine = b.dataset.side === 'me'; filt = { label: l, plies: LB.filter(e => e.label === l && (e.color === me) === mine).map(e => e.ply) }; filt.at = 0; renderStep(filt.plies[0] + 1); };
    if ($('#turnpt')) $('#turnpt').onclick = () => renderStep(turn.ply).then(playOn);
    $('#playhere').onclick = () => renderStep(N).then(playOn);
    $('#analyze').onclick = () => { openAnalysis(g.startFen || ANA_START, me, `game-${rid}-full`, { moves: g.uci, ply: N, src: rid }); }; // (the whole game is the analysis board's main line)
    if (track && !rev.sum && !g.pending && LB.some(e => e.color === me && e.label)) { rev.sum = true; checkDone(true); } else checkDone(); // a game with no analysed move of his is not reviewed by opening it
    window.scrollTo(0, 0);
  }

  /* ----- the step-through ----- */
  const demoFen = () => (lineOn && lineDraw && DEMO ? DEMO.steps[DEMO.k] : null); // the shown best line's position
  const evOf = () => (rv.inLine() ? rv.evShown() : lineOn && lineDraw ? evShow(g, cur - 1) : evShow(g, retry ? retry.p : cur)); // (the shown best line: the value of best play from the position before his move) // a retry shows the position before his move, and its eval; a line his own position's
  function setEval() {
    const e = evOf(), w = e ? e.w : 50, wrap = $('.rvwrap'); if (!wrap) return;
    wrap.style.setProperty('--w', w.toFixed(1) + '%'); wrap.dataset.evfen = rv.inLine() ? rv.fen() : demoFen() || fens[retry ? retry.p : cur] || ''; // (the position the bar and the pill are of: the tests read it)
    // the number is a pill at the move: its colour is the side that stands better (the eval bar's own light and dark), mate as M3
    for (const n of view.querySelectorAll('.evn')) {
      n.textContent = e ? e.text : ''; n.hidden = !e;
      n.dataset.adv = !e || e.pending ? '' : /^(-|0-1)/.test(e.text) ? 'b' : /^\+?0\.0$/.test(e.text) ? 'eq' : 'w'; n.dataset.mate = e && /M\d/.test(e.text) ? '1' : '';
    }
  }
  // the two clock chips by the board: the player at the bottom is the one the board is turned to; the side to move is lit, a clock under a minute is red
  function paintClocks() {
    const slots = [...view.querySelectorAll('.rvclk[data-slot]')]; if (!slots.length) return;
    const orient = board ? board.orient : me, shown = retry ? retry.p : cur, mover = rv.inLine() ? rv.fen().split(' ')[1] : demoFen() ? demoFen().split(' ')[1] : shown < N ? (shown % 2 === 0 ? 'w' : 'b') : null; // (in a line he tried: the clocks stay as at the branch point, the side to move is the line's)
    const fill = (el, col) => {
      const pl = whoIs(col), t = clocks ? clockAt(g, col, shown) : null, low = t != null && t < TROUBLE;
      el.className = `rvclk${col === mover ? ' on' : ''}${low ? ' low' : ''}${pl.you ? ' me' : ''}${t == null ? ' noclk' : ''}`; el.dataset.c = col;
      el.innerHTML = `${discH(col)}<span class="rvnm">${pl.name ? tm(pl.name) : `<span>${esc(RT.you)}</span>`}</span>${pl.elo ? `<span class="rvelo">${tm(String(pl.elo))}</span>` : ''}${t != null ? `<span class="rvtm" title="${esc(trNow(RT.tipLeft))}">${tm(clockText(t))}</span>` : ''}`;
    };
    for (const el of slots) fill(el, (el.dataset.slot === 'top') === (orient === 'w') ? 'b' : 'w');
  }
  function paintLayer() {
    const layer = $('#b .rvlayer'); if (!layer) return;
    layer.innerHTML = '';
    const vm = rv.move();
    if (mode !== 'step' || (cur < 1 && !vm) || lineOn || retry) return;
    const L = vm ? vm.lab : LB[cur - 1]; if (!L || !L.label) return;
    const bde = $('#b'), br = bde.getBoundingClientRect(), k = bde.offsetWidth ? br.width / bde.offsetWidth : 1, u = vm ? vm.uci : g.uci[cur - 1], col = `var(--lb-${L.label})`; // (k: the pinned board shrinks by a transform on a phone; the layer sits inside it)
    const box = sq => { const r = $(`#b rect[data-square="${sq}"]`); if (!r) return null; const q = r.getBoundingClientRect(); return { x: (q.left - br.left) / k, y: (q.top - br.top) / k, s: q.width / k }; };
    const a = box(u.slice(0, 2)), b = box(u.slice(2, 4)); if (!a || !b) return;
    const w = Math.max(14, b.s * 0.42);
    layer.innerHTML = [a, b].map(q => `<i class="rvhl" style="left:${q.x}px;top:${q.y}px;width:${q.s}px;height:${q.s}px;--c:${col}"></i>`).join('')
      + `<i class="rvbadge" data-label="${L.label}" style="left:${b.x + b.s - w - 1}px;top:${b.y + 1}px;width:${w}px;height:${w}px;font-size:${Math.round(w * 0.48)}px;--c:${col}">${LABEL_SYM[L.label]}</i>`;
    motion.badge(layer.querySelector('.rvbadge'), L.label, vm ? `rv:${id}:v${rv.v().id}.${rv.k()}` : `rv:${id}:${cur - 1}`);
  }
  // what the coach says about the move at ply p, with a small note while a deeper search re-checks that moment (the text is shown at
  // once, from the quick search, and redrawn if the deeper search changes it): never an empty coach box that waits
  function coachData(p) {
    const d = coachData0(p);
    if (deepPend && (deepPend.has(p) || deepPend.has(p + 1)) && d.lines.length) d.lines = [RT.deepNote, ...d.lines];
    return d;
  }
  // { head, lines, more, warn, swap, pun, bc }
  function coachData0(p) {
    const L = LB[p], san = g.san[p], mine = L.color === me, label = L.label, d = { head: san, lines: [], more: [], warn: false, swap: false, pun: false, bc: '' };
    if (!label) return d;
    d.head = RT.head(label, san);
    const b4 = g.ev[p] && g.ev[p].l[0] ? g.ev[p].l[0].pv[0] : null, bestSan = b4 ? uciToSan(fens[p], b4) : null, differs = b4 && b4.slice(0, 4) !== g.uci[p].slice(0, 4);
    d.bw = bestSan ? RT.bestWas(bestSan) : '';
    if (label === 'brilliant') d.lines = [RT.brilliantLine];
    else if (label === 'great') d.lines = [RT.greatLine];
    else if (label === 'book') { d.lines = [RT.bookLine]; }
    else if (label === 'forced') d.lines = [RT.forcedLine];
    else if (['best', 'excellent', 'good'].includes(label)) { if (bestSan) d.lines = [differs ? RT.altLine(label, bestSan) : RT.topLine]; }
    else if (mine) { // his own move below Good: the drills' explanation of this moment
      d.warn = label !== 'inaccuracy';
      let e = c.events.find(x => x.ply === p), x = null, g2 = g;
      if (e) x = explain(g, e);
      else if (g.ev[p] && g.ev[p].l.length && g.ev[p + 1] && g.ev[p + 1].l.length) { // no event: build one as the old review did
        const mini = { startFen: fens[p], color: me, san: [san], uci: [g.uci[p]], clk: [], tc: '0', ev: [g.ev[p], { b: g.ev[p + 1].l[0].pv[0], l: [g.ev[p + 1].l[0]] }] };
        const e0 = classifyGame(mini).events[0]; if (e0) { x = explain(mini, e0); e = e0; g2 = mini; }
      }
      if (x) {
        // the story of a refutation ("Here is what happens: ...") is one line of the coach: a paragraph of short sentences
        const ls = []; x.lines.forEach((l, i) => { if (/not counted against you/.test(l)) return; if (x.storyAt != null && i >= x.storyAt && i < x.storyAt + x.storyLen) { if (i === x.storyAt) ls.push(x.lines.slice(i, i + x.storyLen)); } else ls.push(l); });
        const named = ls.slice(0, 2).some(l => bestSan && [].concat(l).some(t => t.includes(bestSan)));
        let all = x.swap ? [x.headline, ...ls] : bestSan && differs && !named ? [RT.bestWas(bestSan), ...ls] : ls;
        // His threats: a threat was on the board and his move lost to it (it opens the coach); or his last move set the refutation up
        const was = g2 === g && e.thr === 'missed' ? threatAt(g, e.ply) : null, next = g.ev[p + 1] && g.ev[p + 1].l && g.ev[p + 1].l[0];
        const thr0 = was && threatStands(fens[p + 1], next && next.pv, was.move, uciToSan(was.nm, was.move).endsWith('#')) ? was : null; // (only a threat his move really lost to)
        if (thr0) all = [TT.revMissed(uciToSan(thr0.nm, thr0.move)), ...all];
        d.thr = !!thr0;
        d.prep = g2 === g && e.prep && !thr0 && p > 0 && g.ev[p + 1] && g.ev[p + 1].l.length && g.ev[p + 1].l[0].pv[0] ? TT.revPrep(g.san[p - 1], uciToSan(fens[p + 1], g.ev[p + 1].l[0].pv[0])) : null;
        d.lines = all.slice(0, 3); d.more = all.slice(3); d.swap = !!x.swap; d.pun = !!x.punD;
        const bcIt = g2 === g ? blunderItem(g, e) : null;
        // G11: the explanation above already tells what he wins (from its own line): the blunder check adds only how it finds the reply, never a second amount
        const told = all.some(l => [].concat(l).some(t => /^In the end (he wins|you get only)|checkmate\.$|^The line .* wins |, and the line .* wins him /.test(t)));
        if (bcIt) d.bc = [T.finds(uciToSan(fens[e.ply + 1], bcIt.answer), bcIt.label), ...(told ? [] : bcCons(g, bcIt))];
      } else if (bestSan && differs) d.lines = [RT.bestWas(bestSan)];
    } else { // his move: what it allows, and whether he took it
      d.warn = false;
      const nx = LB[p + 1], ans = g.ev[p + 1] && g.ev[p + 1].l.length ? g.ev[p + 1].l[0].pv[0] : null;
      if (label !== 'inaccuracy') {
        const lo = ans ? looseOf(fens[p + 1], g.uci[p], ans) : null;
        if (lo) d.lines.push((looseFree(lo) ? CT.looseLine : CT.looseLineHalf)(lo.piece, lo.square, lo.san, lo.net));
        else if (ans) d.lines.push(RT.yourBest(uciToSan(fens[p + 1], ans)));
      } else if (bestSan && differs) d.lines.push(RT.bestWas(bestSan));
      if (L.wb != null && L.wa != null) d.lines.push(RT.hisFall(Math.round(L.wb), Math.round(L.wa)));
      if (label !== 'inaccuracy' && nx && nx.label && ans) d.lines.push(g.uci[p + 1].slice(0, 4) === ans.slice(0, 4) || ['best', 'brilliant', 'great', 'excellent'].includes(nx.label) ? RT.found : RT.instead(g.san[p + 1]));
      d.lines = d.lines.slice(0, 3);
    }
    return d;
  }
  const rvLine = l => Array.isArray(l) ? `<p>${l.map(t => `<span>${esc(t)}</span>`).join(' ')}</p>` : `<p>${esc(l)}</p>`;
  // on the screen: the move's one sentence. The rest of what the coach has to say (the heading, its other lines, the practice buttons), and on a
  // phone the graph, the move list, the clocks and the opening panel, are folded under "More" (css/review.css); the fold stays as he left it.
  // the one sentence: the first that is short enough and says more than "Best was …" (that one is the arrow on the board), else the first short one
  const oneOf = (lines, bw = '') => { const t = lines.filter(l => typeof l === 'string' && l !== RT.deepNote); return t.find(l => l !== bw && words(l) <= 22) || t.find(l => words(l) <= 22) || t[0] || lines.find(Array.isArray) || ''; };
  const oneP = l => (l ? rvLine(l).replace('<p>', '<p class="rvone">') : '');
  const moreFold = body => LU.foldHtml({ k: 'rv-more', title: RT.more, open: !!(S.folds || {})['rv-more'], body: `<div class="rvrest">${body}</div>` })
    .replace('class="p5fold"', 'class="p5fold rvmorefold"').replace('<summary>', '<summary id="rv-more">');
  function wireMoreFold(el) {
    const d = el.querySelector('.rvmorefold'); if (!d) return;
    d.querySelector(':scope > summary').addEventListener('click', () => {
      (S.folds ||= {})['rv-more'] = !d.open;
      setTimeout(() => { if (!d.isConnected) return; keepRv(); renderMoves(); paintGraph(); }); // (what was folded has a size now: the list is scrolled to its move)
    });
  }
  // what changes height from step to step (the coach; the opening panel and the explorer, below the list on a phone) only grows
  function keepRv() {
    for (const o of rvKeep) o.disconnect();
    for (const el of [$('#rv-coach'), $('#rv-lower')]) if (el) el.style.minHeight = '';
    rvKeep = [keepTall($('#rv-coach')), keepTall($('#rv-lower'))].filter(Boolean);
  }
  function renderCoach() {
    const el = $('#rv-coach'); if (!el) return;
    if (retry) return renderRetry(el);
    if (rv.inLine()) return renderLineCoach(el);
    if (cur === 0) { el.className = 'helpbox rvcoach'; el.innerHTML = `<p class="rvone">${esc(RT.stepIntro)}</p>${moreFold('')}`; wireMoreFold(el); coachFig(el, 'neutral'); return; }
    const p = cur - 1, L = LB[p], d = coachData(p);
    el.className = `helpbox rvcoach ${d.warn ? 'warn' : ''}`;
    const vb = voiceBits(L.label, L.color === me, g.san[p], `${g.id}:${p}`), one = oneOf(d.lines, d.bw), rest = [...d.lines.filter(l => l !== one && l !== RT.deepNote), ...d.more];
    el.innerHTML = oneP(one) + (d.lines.includes(RT.deepNote) ? `<p class="note rvdeep">${esc(RT.deepNote)}</p>` : '')
      + moreFold(`<div class="rvhead">${L.label ? lbIcon(L.label, '', p) : ''}<b>${esc(d.head)}</b></div>${vb.open}${rest.map(rvLine).join('')}${vb.sign}${d.swap ? `<p><button type="button" class="alt" id="swapprac">${esc(ST.practise)}</button></p>` : ''}${d.pun ? `<p><button type="button" class="alt" id="punprac">${esc(CT.practise)}</button></p>` : ''}${d.bc && d.bc.length ? `<p class="bcfinds">${d.bc.map(t => `<span>${esc(t)}</span>`).join(' ')}</p>` : ''}${d.prep ? `<p class="thrprep">${esc(d.prep)}</p>` : ''}${d.thr ? `<p class="thrfinds">${esc(TT.revFinds)}</p><p><button type="button" class="alt" id="thrprac">${esc(TT.practise)}</button></p>` : ''}`);
    wireMoreFold(el);
    coachFig(el, PICS.faceOf(L.label, L.color === me)); // the face follows the moment, from his side (his opponent's blunder is his chance)
    if ($('#thrprac')) $('#thrprac').onclick = () => go('thrdrill-fz');
    if ($('#swapprac')) $('#swapprac').onclick = () => { S.gamePly = { rid, ply: cur }; go('swapdrill'); };
    if ($('#punprac')) $('#punprac').onclick = () => { S.gamePly = { rid, ply: cur }; go('pundrill'); };
  }
  function renderMoves() {
    const mv = $('#mv'); if (!mv) return;
    if (!mv.querySelector('button[data-i]')) mv.innerHTML = g.san.map((s, i) => { const l = LB[i] && LB[i].label; return `<button type="button" data-i="${i + 1}" class="${l ? 'l-' + l : ''}">${i % 2 === 0 ? (i / 2 + 1) + '. ' : ''}${esc(s)}${l ? lbIcon(l, 'sm', i) : ''}</button>`; }).join('');
    for (const b of mv.querySelectorAll('button[data-i]')) b.classList.toggle('cur', !rv.inLine() && +b.dataset.i === cur);
    paintVars();
    const cb = mv.querySelector('.cur');
    if (cb) mv.scrollTo({ left: cb.offsetLeft - mv.clientWidth / 2 + cb.offsetWidth / 2, top: cb.offsetTop - mv.clientHeight / 2 + cb.offsetHeight / 2, behavior: 'smooth' }); else mv.scrollTo({ left: 0, top: 0 });
  }
  const keyPlies = () => filt ? filt.plies : keyMoments(g, LB).map(e => e.ply);
  // the next key moment after this move; past the last one, the first of his mistakes not seen yet (a review started in the middle, from
  // the key moments list, can always be finished with Next: the Today plan's rated games wait for it, docs/specs/2026-12-19-today-plan.md)
  const nextKey = () => { const k = keyPlies().find(p => p + 1 > cur); if (k != null) return k; const seen = new Set(rev.seen || []); return track && !rev.done ? mistakePlies(g, LB).find(p => !seen.has(p) && p + 1 !== cur) : undefined; };
  // One main button and at most one quiet one (docs/specs/2026-12-22-ui-plan.md); what the bar does not hold is a row of the top bar's menu.
  // Retry and Show line are the same buttons in either place: the quiet one stands in the bar, the other in the menu
  const barRow = (b, inBar) => {
    const sheet = view.querySelector('.topbar .tsheet'), bar = $('#gameact'); if (!b || !bar) return;
    if (inBar) { if (b.parentNode !== bar) bar.appendChild(b); b.classList.add('alt'); }
    else if (sheet) { if (b.parentNode !== sheet) sheet.insertBefore(b, sheet.querySelector('.bsz')); b.classList.remove('alt'); }
  };
  // a button that is there only while its state is (Try again, Show me, Next mistake, Back to the game of a Retry)
  function stateBtn(id, on, label, onclick, { main = false, inBar = true, key = false } = {}) {
    let b = $('#' + id);
    if (!on) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = id; b.innerHTML = '<i class="ico"></i><em class="lbl"></em>'; if (id === 'rv-again') b.dataset.key = 'enter'; if (key) { b.title = 'N'; b.setAttribute('aria-keyshortcuts', 'N'); } $('#gameact').appendChild(b); }
    b.querySelector('.lbl').textContent = label; b.onclick = onclick;
    if (main) { if (b.parentNode !== $('#gameact')) $('#gameact').appendChild(b); b.classList.remove('alt'); } else barRow(b, inBar);
  }
  function renderBar() {
    if (!$('#gameact')) return;
    // a shown line (finding 14 of the UX review): the ◀ ▶ under the board step through it, and the bar holds only "Back to the game"
    const L = cur > 0 ? LB[cur - 1] : null, fx = !!(retry && retry.fix), s = retry ? retry.state : null, tried = fx && (s === 'right' || s === 'wrong');
    const nx = nextKey(), inV = rv.inLine(), off = lineOn || inV, normal = !retry && !off;
    const bn = $('#rv-next'); bn.hidden = !normal || nx == null; bn.textContent = RT.nextKey;
    const dn = $('#rv-done'); dn.hidden = !normal || nx != null; // the last key moment is behind him: the main button leads back
    $('#rv-skip').hidden = !fx || tried;
    const fn = $('#rv-fnext'); fn.hidden = !tried; fn.textContent = fix && fix.k + 1 < fix.list.length ? RT.nextMistake : RT.fixGo;
    const here = !!(L && L.color === me && RV_RETRY.includes(L.label)), canRetry = normal && (here || retryPlies(LB, me).length > 0); // never a dead button
    const canLine = normal && cur > 0 && !!(g.ev[cur - 1] && g.ev[cur - 1].l.length);
    const quiet = canRetry && here ? 'rv-retry' : canLine ? 'rv-line' : canRetry ? 'rv-retry' : null;
    const rb = $('#rv-retry'), lb = $('#rv-line');
    rb.hidden = !canRetry; rb.querySelector('.lbl').textContent = here ? RT.retry : RT.retryAny;
    lb.hidden = !canLine;
    barRow(rb, rb.hidden || quiet === 'rv-retry'); barRow(lb, lb.hidden || quiet === 'rv-line');
    $('#rv-lback').hidden = !off;
    const plain = !!retry && !fx, done = s === 'right' || s === 'shown', after = plain && done && nextPly(retryPlies(LB, me), retry.p) != null;
    stateBtn('rv-again', s === 'wrong' && !fx || s === 'unknown', 'Try again', retryAgain, { main: true });
    stateBtn('rv-showme', plain && s === 'wrong', 'Show me', retryShowMe);
    stateBtn('rv-rnext', after, RT.nextMistake, nextRetry, { main: true, key: !!(window.matchMedia && matchMedia('(pointer: fine)').matches) });
    stateBtn('rv-rback', plain, 'Back to the game', () => showPos(cur), { main: done && !after, inBar: s !== 'wrong' });
    for (const [id, show] of [['rv-sum', !off && dn.hidden], ['playhere', !off], ['analyze', !off]]) { const b = $('#' + id); if (b) b.hidden = !show; }
    for (const k of ['first', 'prev', 'nextm', 'last']) { const b = $('#' + k); if (b) b.disabled = !!retry; }
    const fc = $('#rv-filter'); if (fc) { fc.hidden = !filt || off; if (filt) { const k = filt.plies.indexOf(cur - 1); fc.innerHTML = `${getLang() === 'he' ? '<span>מסנן:</span> ' : ''}<span>${esc(LABEL_EN[filt.label])}</span> <span>${k >= 0 ? esc(RT.of(k + 1, filt.plies.length)) : ''}</span> <span aria-hidden="true">×</span>`; } }
    barFit(view);
  }
  // a key-moment ply counts as read only when its coach has stayed on a settled position for 1.5 s: no drag, no quick taps or held keys
  function markSeen() {
    clearTimeout(seenT); seenT = null;
    if (!track || cur < 1 || rv.inLine()) return;
    const L = LB[cur - 1]; if (!L || !L.label || L.color !== me || !OWN_BAD.includes(L.label)) return;
    const at = cur, t0 = tok;
    seenT = setTimeout(() => {
      if (sid !== SID || mode !== 'step' || cur !== at || tok !== t0 || dragging || retry || lineOn || rv.inLine()) return;
      const seen = rev.seen || (rev.seen = []);
      if (!seen.includes(at - 1)) { seen.push(at - 1); checkDone(true); }
    }, 1500);
  }
  const renderOpen = () => openingPanel($('#rv-open'), { moves: rv.inLine() ? rv.sans() : g.san.slice(0, cur), startFen: g.startFen, color: me, leftColor: me, exclude: g.id, fen: rv.inLine() ? rv.fen() : fens[cur] });
  // what people play here (not while a Retry or Fix asks for his move: the popular move would be a hint); a tap on a move plays it as a line on the board
  const renderExp = () => { if (retry) { const e = $('#rv-exp'); if (e) { e.innerHTML = ''; if (e._exp) { e._exp.token++; if (e._exp.io) e._exp.io.disconnect(); e._exp.io = null; e._exp.seen = false; } } return; } explorerAt($('#rv-exp'), { fen: rv.inLine() ? rv.fen() : fens[cur], onPlay: san => { const u = sanToUci(rv.inLine() ? rv.fen() : fens[cur], san); if (u) lineMove(u); } }); };
  function decorate() {
    setEval(); updateInfo(); paintClocks(); renderMoves(); renderOpen(); renderExp(); renderCoach(); renderBar(); paintLayer(); paintGraph(); markSeen();
    if (board && rv.inLine() && !lineOn && !retry) vArrow();
    else if (board && cur > 0 && !lineOn && !retry) {
      const L = LB[cur - 1], p = cur - 1;
      if (!L || !L.label) board.lastMove(g.uci[p]);
      else if (RV_ARROW.includes(L.label) && g.ev[p] && g.ev[p].l.length && g.ev[p].l[0].pv[0].slice(0, 4) !== g.uci[p].slice(0, 4)) {
        const asked = L.color === me && RV_RETRY.includes(L.label) && !revealed.has(p); // a retry moment: the answer stays hidden
        if (!asked) board.arrow(g.ev[p].l[0].pv[0], 'good'); else board.lastMove(g.uci[p]);
      }
    }
    // the board takes a move for either side at any ply: one that is not the game's opens a line (lineMove); not while a Retry or a shown line has the board
    if (board && mode === 'step' && !retry && !lineOn && !(board.free && board.inputOn)) { board.free = true; board.enable(null); }
  }
  async function showPos(i, anim = true) {
    if (cur > 0 && clampI(i) > cur) revealed.add(cur - 1); // stepping on past a move: its best move may be drawn when he comes back
    const my = ++tok; cur = clampI(i); lineOn = false; retry = null; fix = null; rv.leave(); // moving through the game ends Fix my mistakes (and a line he tried)
    flushLate();
    if (!board) return;
    if (board.inputOn) board.disable();
    updateInfo(); // the pill and the bar are of this position now, not after the board has turned (never the last position's number beside the new board)
    await board.set(fens[cur], anim);
    if (my !== tok || sid !== SID) return;
    decorate();
  }
  async function renderStep(at) {
    flushLate();
    engage(); // (a preview becomes his review here)
    if (mode === 'sum') enterSession(); // entered with a tap from the summary: Back is the summary again
    mode = 'step'; lineOn = false; retry = null; cur = clampI(at); rv.leave();
    if (rvRO) { rvRO.disconnect(); rvRO = null; }
    for (const o of rvKeep) o.disconnect(); rvKeep = [];
    if (board) { board.destroy(); board = null; }
    view.innerHTML = `${head()}
      <div class="boardwrap rvwrap ${me === 'b' ? 'rvflip' : ''}">
        <div class="rvbd"><div class="evv evbar" role="img" aria-label="White's winning chances"></div><div class="board" id="b"></div></div>
        <div class="evh" aria-hidden="true"><div class="evbar"></div></div>
        <div class="nav"><button type="button" id="first" aria-label="Start">|◀</button><button type="button" id="prev" aria-label="Back">◀</button><button type="button" id="nextm" aria-label="Forward">▶</button><button type="button" id="last" aria-label="End">▶|</button></div></div>
      <section class="panel bs rvbs" id="rv-panel">${fpHead(false)}<div id="moveinfo" class="rvmv"></div>
        <div class="row rvmore rvfilt"><button type="button" class="chip" id="rv-filter" hidden></button></div>
        <div id="rv-coach" class="helpbox rvcoach"></div>
        <div class="rvclkrow"><div class="rvclk" data-slot="top"></div><div class="rvclk" data-slot="bot"></div></div>
        <div id="rv-graph" class="rvgraph small" role="img" aria-label="White's winning chances"></div>
        <div class="moves" id="mv"></div>
        <div id="rv-lower"><div id="rv-open"></div>
        <div id="rv-exp" class="explwrap"></div></div>
        <p class="note deepnote" id="deepnote" hidden></p>
        <div class="actions row" id="gameact"><button type="button" class="alt" id="rv-retry"><i class="ico"></i><em class="lbl">${esc(RT.retry)}</em></button><button type="button" class="alt" id="rv-line"><i class="ico"></i><em class="lbl">${esc(RT.showLine)}</em></button><button type="button" id="rv-next">${esc(RT.nextKey)}</button><button type="button" id="rv-done" hidden>${esc(RT.backSummary)}</button><button type="button" class="alt" id="rv-skip" hidden>${esc(RT.skip)}</button><button type="button" id="rv-fnext" hidden>${esc(RT.nextMistake)}</button><button type="button" id="rv-lback" data-key="enter" data-esc hidden>Back to the game</button></div></section>`;
    menuAdd(view, [['rv-sum', esc(RT.backSummary)], ['playhere', 'Play on'], ['analyze', 'Analyze here']]);
    const at0 = fix ? fix.list[fix.k] : cur; // Fix my mistakes opens on the position before his move
    board = new Board($('#b'), { fen: fens[at0], orientation: me, onMove: uci => (retry ? retryMove(uci) : lineMove(uci)) });
    if (window.__ct) window.__ct.review = { g, fens, me, LB, labels: () => LB, lateDeep: () => lateDeep, cur: () => cur, retry: () => retry, plies: () => retryPlies(LB, me), rv }; // dev only: for the e2e
    const bd = $('#b'), layer = document.createElement('div'); layer.className = 'rvlayer'; bd.appendChild(layer);
    // the board redraws its squares a moment after a resize (cm-chessboard defers it with setTimeout): the labels follow after it, not before
    rvRO = new ResizeObserver(() => setTimeout(paintLayer, 0)); rvRO.observe(bd); ONFLIP.add(paintLayer);
    // the eval bars turn with the board: White's part at White's side (rvflip: Black at the bottom), as on chess.com
    const evSide = () => { const w = $('.rvwrap'); if (w && board) w.classList.toggle('rvflip', board.orient === 'b'); };
    evSide(); ONFLIP.add(evSide); ONFLIP.add(paintClocks);
    setDeep(deepMsg); paintGraph(); hookGraph();
    // while a line shows they step through the line (lineDraw: its boardDemo), else through the game
    // (in a line he tried: ◀ ▶ step through it, from its first move back to the game's move it left)
    $('#first').onclick = () => lineOn && lineDraw ? lineDraw(0) : rv.inLine() ? vGo(0) : showPos(0); $('#prev').onclick = () => lineOn && lineDraw ? lineDraw(lineDraw.at() - 1) : rv.inLine() ? vGo(rv.k() - 1) : showPos(cur - 1);
    $('#nextm').onclick = () => lineOn && lineDraw ? lineDraw(lineDraw.at() + 1) : rv.inLine() ? vGo(rv.k() + 1) : showPos(cur + 1); $('#last').onclick = () => lineOn && lineDraw ? lineDraw(lineDraw.n()) : rv.inLine() ? vGo(rv.v().moves.length) : showPos(N);
    // a tapped move keeps its place on the screen: the coach and the opening panel above the list change height with each move, so the
    // page is scrolled by as much (Or 2026-12-18: the list jumped under his finger, up to 200 px)
    $('#mv').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.vx) return vDelete(+b.dataset.vx);
      if (b.dataset.v) return vJump(...b.dataset.v.split(':').map(Number));
      const mv = $('#mv'), y0 = mv.getBoundingClientRect().top;
      showPos(+b.dataset.i).then(() => { if (!mv.isConnected) return; const dy = mv.getBoundingClientRect().top - y0; if (Math.abs(dy) > 1) window.scrollBy(0, dy); });
    };
    $('#rv-next').onclick = () => { const nx = nextKey(); if (nx != null) showPos(nx + 1); };
    $('#rv-filter').onclick = () => { filt = null; renderBar(); };
    // back to the summary he came from: the step's own history entry goes with it
    const toSummary = () => {
      if (inSession === location.hash) { inSession = null; skipPop = true; try { history.back(); } catch (e) { skipPop = false; } }
      renderSummary();
    };
    $('#rv-sum').onclick = toSummary; $('#rv-done').onclick = toSummary;
    $('#rv-retry').onclick = retryHere; $('#rv-line').onclick = showLine; $('#rv-lback').onclick = () => showPos(cur);
    $('#rv-skip').onclick = fixNext; $('#rv-fnext').onclick = fixNext;
    $('#playhere').onclick = playOn; $('#analyze').onclick = () => { S.gamePly = { rid, ply: cur }; openAnalysis(g.startFen || ANA_START, me, 'game-' + rid, { moves: g.uci, ply: cur, src: rid }); }; // the whole game is the main line, the board opens at this ply
    // a swipe on the board steps through the game (never while the board waits for a Retry move). It starts on an empty square, or outside the board's
    // squares: as it always did (45 px across, little up or down). On a piece he can move it is a drag of that piece, except a quick flick of a finger
    // (let go within 250 ms, more than 1.5 squares across, mostly sideways): that steps, and the piece is not dropped (board.noDrop). A mouse drag is a drag.
    let sw = null;
    // the pinned board (phone): 60% high while he reads down the panel, full size again when he scrolls back up or taps it. A tap that
    // begins or ends a move (a piece of the side to move, then its square) is a move, not a tap on the board: it never resizes it.
    const wrap = $('.rvwrap'), PHONE = matchMedia('(max-width:759px) and (orientation:portrait), (max-width:559px)');
    let small = false, y0 = scrollY, upBy = 0, picked = false, gesture = false, down = null;
    const setSmall = v => { if (v === small) return; small = v; wrap.classList.toggle('rvsmall', v); y0 = scrollY; upBy = 0; };
    const onScroll = () => {
      if (!wrap.isConnected) { window.removeEventListener('scroll', onScroll); return; }
      const y = scrollY, dy = y - y0; y0 = y;
      if (!PHONE.matches) return setSmall(false);
      if (!small) { if (y > 48 && dy > 0) setSmall(true); return; }
      if (y <= 8) return setSmall(false);
      upBy = dy < 0 ? upBy - dy : 0; if (upBy >= 64) setSmall(false);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    keepRv();
    bd.addEventListener('click', e => { if (small && !gesture && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) setSmall(false); });
    bd.addEventListener('pointerdown', e => {
      const q = e.target.closest && e.target.closest('[data-square]'), pc = q && board && board.inputOn ? board.chess.get(q.getAttribute('data-square')) : null;
      sw = { x: e.clientX, y: e.clientY, t: e.timeStamp, touch: e.pointerType !== 'mouse', piece: !!(pc && pc.color === board.chess.turn()) };
      gesture = sw.piece || picked; picked = sw.piece; down = { x: e.clientX, y: e.clientY };
      if (board) board.noDrop = false;
    });
    if (swipeH) window.removeEventListener('pointerup', swipeH, true);
    swipeH = e => {
      const s0 = sw; sw = null; if (!s0 || mode !== 'step' || retry) return;
      const dx = e.clientX - s0.x, dy = e.clientY - s0.y; let on = false;
      if (!s0.piece) on = !(board && board.inputOn && !board.free) && Math.abs(dx) >= 45 && Math.abs(dy) <= 35;
      else if (s0.touch && e.timeStamp - s0.t <= 250 && Math.abs(dx) > 1.5 * (bd.getBoundingClientRect().width / 8) && Math.abs(dy) <= Math.abs(dx) / 2) { on = true; if (board) board.noDrop = true; }
      if (!on) return;
      // (after the board has seen this release: it must not be taken down under its own touchend)
      setTimeout(() => {
        if (mode !== 'step' || retry) return;
        if (lineOn) { const b = $(dx < 0 ? '.demo .dn' : '.demo .dp'); if (b) b.click(); } else if (rv.inLine()) vGo(rv.k() + (dx < 0 ? 1 : -1)); else showPos(cur + (dx < 0 ? 1 : -1));
      }, 0);
    };
    window.addEventListener('pointerup', swipeH, true);
    const my = ++tok; await board.set(fens[at0], false);
    if (my !== tok || sid !== SID) return;
    if (fix) fixAsk(); else decorate();
    window.scrollTo(0, 0);
  }
  /* ----- lines he tries on the board (js/rvlines.js): a move that is not the game's opens a line under its ply in the move list ----- */
  function lineMove(uci) {
    if (mode !== 'step' || retry || lineOn || fix) return;
    const r = rv.play(cur, uci);
    if (!r) { if (board) board.set(rv.inLine() ? rv.fen() : fens[cur], false); return; } // (not a legal move here: the board goes back)
    sfx.move();
    if (r.kind === 'game') return showPos(cur + 1); // the game's own move: just on
    vShow(true);
  }
  // the board at the line's move: the branch point stays the game's position (cur), "Back to the game" returns to it
  async function vShow(fromBoard) {
    const my = ++tok; lineOn = false; retry = null; fix = null; clearTimeout(seenT); seenT = null; cur = rv.at();
    if (board.inputOn) board.disable();
    updateInfo(); // (the line's position's pill and bar at once: "…" until its search is in)
    await board.set(rv.fen(), !fromBoard);
    if (my !== tok || sid !== SID || !rv.inLine()) return;
    decorate(); rv.judge();
  }
  function vGo(k) { const v = rv.v(); if (!v || k > v.moves.length) return; if (k < 1) return showPos(v.at); rv.setK(k); return vShow(false); }
  function vJump(vid, k) { if (mode === 'step' && rv.jump(vid, k)) return vShow(false); }
  function vDelete(vid) { const at = rv.inLine() && rv.v().id === vid ? rv.at() : null; rv.remove(vid); if (at != null) return showPos(at); paintVars(); renderBar(); }
  // a label or an evaluation came for a line: the list, the bar, the coach and the marks follow (never while a Retry or a shown line has the screen)
  function vRefresh() {
    if (sid !== SID || mode !== 'step') return;
    paintVars();
    if (!rv.inLine() || retry || lineOn) return;
    updateInfo(); renderCoach(); paintLayer(); vArrow(); // (the header has the label and the eval pill)
  }
  // the best move as an arrow on a line's move that is not good, as on the game's own (the badge and the highlight are paintLayer's)
  function vArrow() {
    const m = rv.move(); if (!m || !board) return;
    board.clearArrows(); board.lastMove(m.lab ? null : m.uci);
    if (m.lab && RV_ARROW.includes(m.lab.label) && m.lab.best.slice(0, 4) !== m.uci.slice(0, 4)) board.arrow(m.lab.best, 'good');
  }
  function renderLineCoach(el) {
    const d = rv.coach(); if (!d) return;
    el.className = `helpbox rvcoach ${d.warn ? 'warn' : ''}`;
    const one = oneOf(d.lines);
    el.innerHTML = `<p class="rvone"><span class="rvlt">${esc(LT.inLine)}</span>${one ? ` <span>${esc([].concat(one).join(' '))}</span>` : ''}${d.pending ? ' <span class="soft">…</span>' : ''}</p>`
      + moreFold(`<div class="rvhead">${d.label ? lbIcon(d.label, '', 'line') : ''}<b>${esc(d.head)}</b></div>${d.label ? voiceBits(d.label, !!d.mine, '', `line:${d.head}`).open : ''}${d.lines.filter(l => l !== one).map(rvLine).join('')}`);
    wireMoreFold(el);
    coachFig(el, d.label ? PICS.faceOf(d.label, d.mine) : 'thinking');
  }
  // the lines in the move list, each under the game move it replaces (the last move for a line at the game's end), and the hint while there is none
  function paintVars() {
    const mv = $('#mv'); if (!mv || !mv.querySelector('button[data-i]')) return;
    for (const x of mv.querySelectorAll('.rvvar')) x.remove();
    mv.classList.toggle('rvhas', rv.count() > 0);
    for (const at of rv.plies()) { const a = mv.querySelector(`button[data-i="${Math.min(at + 1, N)}"]`); if (a) a.insertAdjacentHTML('afterend', rv.html(at)); }
    let h = $('#rv-lhint'); if (!h) { h = document.createElement('p'); h.id = 'rv-lhint'; h.className = 'note rvhint'; h.textContent = LT.hint; mv.insertAdjacentElement('afterend', h); }
    h.hidden = rv.count() > 0 || !!retry;
  }
  // the heading of the move: its number and san in a chip (the colour of the side that played it), its label, the eval pill and the time it took
  function updateInfo() {
    const info = $('#moveinfo'); if (!info) return;
    if (rv.inLine()) { // a line he tried: the number and san of its move in a chip (the colour of the side that played it), its label from the engine, the eval pill; no clock (a line has none)
      const v = rv.v(), i = rv.k() - 1, mv = v.moves[i], n = RVL.numbers(fens[v.at], v.moves.length)[i], mover = n.white ? 'w' : 'b', L = mv.lab, pl = whoIs(mover);
      info.innerHTML = `<span class="mvno inline${pl.you ? ' me' : ''}">${discH(mover)}${tm(`${n.num}${n.white ? '.' : '...'} ${mv.san}`)}</span>`
        + (L && L.label ? `<span class="mvlab" data-label="${L.label}" style="--c:var(--lb-${L.label})">${esc(LABEL_EN[L.label])}</span>` : `<span class="mvlab" data-pend="1" style="--c:var(--soft)">…</span>`) + `<span class="evn rvevn" data-notr></span>`; // ("…" while its engine check runs)
      setEval(); return;
    }
    if (lineOn && lineDraw && cur > 0) { // the best line shown: the move of the line the board is at (its number and san, no label, no clock), never the game's move
      const k = lineDraw.at(), p = cur - 1;
      if (k > 0) {
        const pv = g.ev[p].l[0].pv.slice(0, 8), n = RVL.numbers(fens[p], k)[k - 1], mover = n.white ? 'w' : 'b', pl = whoIs(mover);
        info.innerHTML = `<span class="mvno inline${pl.you ? ' me' : ''}">${discH(mover)}${tm(`${n.num}${n.white ? '.' : '...'} ${pvToSan(fens[p], pv, k)[k - 1]}`)}</span><span class="evn rvevn" data-notr></span>`;
        setEval(); return;
      }
    }
    const ply = lineOn && lineDraw && cur > 0 ? cur - 1 : cur; // (the start of a shown line: the move before it)
    if (ply === 0) { info.innerHTML = `<span class="mvno"><span>Start position</span></span><span class="evn rvevn" data-notr></span>`; setEval(); return; }
    const p = ply - 1, mover = p % 2 === 0 ? 'w' : 'b', L = LB[p], pl = whoIs(mover);
    const spent = clocks && !lineOn ? spentAt(g, p) : null, left = clocks && typeof g.clk[p] === 'number' ? g.clk[p] : null, tone = spent == null ? '' : spentTone(spent, left);
    const tip = tone === 'trouble' ? RT.tipTrouble : tone === 'long' ? RT.tipLong : RT.tipSpent;
    info.innerHTML = `<span class="mvno${pl.you ? ' me' : ''}">${discH(mover)}${tm(moveLabel(p))}</span>`
      + (L && L.label ? `<span class="mvlab" data-label="${L.label}" style="--c:var(--lb-${L.label})">${esc(LABEL_EN[L.label])}</span>` : '')
      + `<span class="evn rvevn" data-notr></span>`
      + (spent != null ? `<span class="rvspent" data-tone="${tone}" title="${esc(trNow(tip))}">${rvi('clock')}${tm(spentS(spent))}</span>` : '');
    setEval();
  }

  /* ----- show the line ----- */
  function showLine() {
    if (cur < 1 || !g.ev[cur - 1] || !g.ev[cur - 1].l.length) return;
    const p = cur - 1, pv = g.ev[p].l[0].pv.slice(0, 8);
    lineOn = true; retry = null; ++tok;
    if (board && board.inputOn) board.disable(); // (the shown line is not his to move)
    paintLayer(); renderBar();
    $('#rv-coach').className = 'helpbox rvcoach';
    $('#rv-coach').innerHTML = '<div id="rv-linebox"></div>';
    lineDraw = boardDemo($('#rv-linebox'), { start: fens[p], moves: pv, me, firstLast: p > 0 ? g.uci[p - 1] : null, onStep: () => { if (lineOn) { updateInfo(); paintClocks(); } } });
    $('#rv-linebox .demo').classList.add('rvline'); // its own ◀ ▶ go: the ones under the board step the line
    lineDraw(0);
  }

  /* ----- retry: find a better move than the one you played ----- */
  // (Or 2026-12-18, "Retry last move doesn't work well"): the button always does something; his tried move is graded by its own value
  // (the stored lines, his game move's line, else one short search of that move alone), right within 5 % of the best (js/retry.js);
  // wrong: his move on the board, his opponent's best reply as an arrow and one sentence why; right: "Also good" and Next mistake.
  function retryHere() {
    const L = cur > 0 ? LB[cur - 1] : null;
    if (L && L.color === me && RV_RETRY.includes(L.label)) return startRetry();
    const p = nearestPly(retryPlies(LB, me), cur); if (p == null) return;
    showPos(p + 1).then(() => { if (cur === p + 1) startRetry(); });
  }
  function startRetry() {
    const p = cur - 1, L = LB[p]; if (!L || L.color !== me || !RV_RETRY.includes(L.label)) return;
    retry = { p, state: 'ask' }; lineOn = false; ++tok; rv.leave();
    if (board.inputOn) board.disable(); board.free = false;
    paintLayer(); retryKeys();
    board.set(fens[p], false).then(() => { if (retry && retry.p === p && sid === SID) { if (p > 0) board.lastMove(g.uci[p - 1]); board.enable(me); } });
    renderCoach(); renderBar();
  }
  // N: Next mistake (the computer); Enter is Try again (data-key)
  function retryKeys() {
    if (RETRY_KEY) return;
    RETRY_KEY = e => {
      // the same guards as js/keys.js: a key already handled, a modifier or a held key, typing in a field, an open dialog
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
      if ([...document.querySelectorAll('[role="dialog"]')].some(d => (d instanceof SVGElement ? d.childElementCount > 0 : d.getClientRects().length > 0))) return;
      if (!(e.key === 'n' || e.key === 'N' || e.code === 'KeyN')) return;
      const b = [...document.querySelectorAll('#rv-rnext, #rv-fnext')].find(x => !x.hidden && x.offsetParent); if (b) { e.preventDefault(); b.click(); }
    };
    document.addEventListener('keydown', RETRY_KEY); LEAVERS.add(() => { document.removeEventListener('keydown', RETRY_KEY); RETRY_KEY = null; });
  }
  function nextRetry() {
    const n = nextPly(retryPlies(LB, me), retry ? retry.p : cur - 1); if (n == null) return;
    showPos(n + 1).then(() => { if (cur === n + 1) startRetry(); });
  }
  // Try again (after a wrong try, or a check the engine could not make): the position again, his to move
  function retryAgain() {
    const p = retry.p; retry.state = 'ask'; retry.why = '';
    board.set(fens[p], false).then(() => { if (retry && retry.p === p) { if (p > 0) board.lastMove(g.uci[p - 1]); board.enable(me); } });
    renderCoach(); renderBar();
  }
  function retryShowMe() {
    if (!retry || !retry.best) return;
    const p = retry.p; retry.state = 'shown'; revealed.add(p);
    board.set(fens[p], false).then(() => { if (p > 0) board.lastMove(g.uci[p - 1]); board.arrow(retry.best, 'good'); });
    renderCoach(); renderBar();
  }
  function renderRetry(el) {
    el.className = 'helpbox rvcoach';
    const p = retry.p, san = g.san[p], s = retry.state, bestSan = retry.best ? uciToSan(fens[p], retry.best) : null;
    const differs = !!(retry.best && retry.tried && !sameMove(retry.best, retry.tried));
    const say = (slot, fb) => VT(PREF.voice, getLang(), slot, { seed: `${g.id}:${p}:${retry.n || 0}` }) || fb; // the voice's verdict words (Classic: the app's own)
    const vRight = say('retry.right', RT.retryRight), vNot = say('retry.wrong', RT.retryNot), vUnknown = say('retry.unknown', RT.retryUnknown);
    const checking = `<p class="note rvcheck"><span>${esc(RT.checkingMove)}</span> <span class="rvprog" aria-hidden="true"><i></i></span></p>`;
    if (retry.fix) {
      const L = LB[p];
      el.innerHTML = `<p class="rvfixk"><b>${esc(RT.fixOf(fix.k + 1, fix.list.length))}</b></p>` + (s === 'ask' ? `<p>${esc(RT.retryPrompt(san))}</p><p class="note">${esc(RT.fixOnce)}</p>` : s === 'check' ? checking
        : s === 'unknown' ? `<p class="msg warn" id="rv-unknown">${esc(vUnknown)}</p>`
        : `<p class="msg ${s === 'right' ? 'ok' : 'bad'}">${esc(s === 'right' ? vRight : vNot)}</p>${bestSan && differs ? `<p>${esc(s === 'right' ? RT.alsoGood(bestSan) : RT.bestWas(bestSan))}</p>` : ''}${s === 'wrong' && retry.why ? `<p>${esc(retry.why)}</p>` : ''}<p><span>${esc(RT.head(L.label, san))}</span> <span data-notr>${Math.round(L.wb)}% → ${Math.round(L.wa)}%</span></p>`);
      return;
    }
    el.innerHTML = s === 'ask' ? `<p>${esc(RT.retryPrompt(san))}</p>` : s === 'check' ? checking
      : s === 'right' ? `<p class="msg ok">${esc(vRight)}</p>${differs && bestSan ? `<p>${esc(RT.alsoGood(bestSan))}</p>` : ''}`
      : s === 'shown' ? `<p>${esc(RT.bestWas(bestSan))}</p>`
      : s === 'unknown' ? `<p class="msg warn" id="rv-unknown">${esc(vUnknown)}</p>`
      : `<p class="msg bad">${esc(vNot)}</p>${retry.why ? `<p class="rvwhy">${esc(retry.why)}</p>` : ''}`;
  }
  async function retryMove(uci) {
    if (!retry || retry.state !== 'ask') return;
    const p = retry.p, t0 = Date.now(); retry.n = (retry.n || 0) + 1; board.disable(); retry.state = 'check'; renderCoach(); renderBar();
    let end = null; { const c = new Chess(fens[p]); try { c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); end = c.isCheckmate() ? 'mate' : c.isDraw() ? 'draw' : null; } catch (e) { /* not a move */ } }
    const ev = g.ev[p];
    // his move and the best one, from one search at one depth (js/retry.js gradeMove, js/engine.js retryDepth); a failed search: "couldn't check"
    // (?dev: window.__ct.retrySearch stands in for the engine, so the e2e can make a search fail)
    const search = (window.__ct && window.__ct.retrySearch) || ((f, o) => engine.search(f, o));
    const gr = await gradeMove({ fen: fens[p], uci, me, lines: ev && ev.l ? ev.l : [], end, search, ...engine.retryDepth(), start: t0 });
    if (sid !== SID) return;
    if (!retry || retry.p !== p) return;
    if (gr.right == null) { retry.state = 'unknown'; retry.tried = uci; if (window.__ct) window.__ct.retry = { right: null, ms: Date.now() - t0, uci, error: gr.error || 'no lines' }; renderCoach(); renderBar(); return; }
    const right = gr.right === true;
    retry.state = right ? 'right' : 'wrong'; retry.tried = uci; retry.best = ev && ev.l.length ? ev.l[0].pv[0] : null; revealed.add(p);
    retry.why = !right && gr.after && gr.after.pv && gr.after.pv.length ? whyNotText({ fen: fens[p], uci, me, line: gr.after, bestW: gr.best, best: ev && ev.l ? ev.l[0] : null, force: true }) : '';
    if (window.__ct) window.__ct.retry = { right, tried: gr.tried, best: gr.best, from: gr.from, depth: gr.depth, ms: Date.now() - t0, uci, reply: gr.after && gr.after.pv ? gr.after.pv[0] : null };
    if (right) sfx.good(); else sfx.bad();
    if (retry.fix) return fixShow(uci);
    renderCoach(); renderBar();
    // the board keeps his move; a wrong one gets his opponent's best reply as an arrow
    const reply = !right && gr.after && gr.after.pv ? gr.after.pv[0] : null, my = tok;
    await board.busy; if (my !== tok || sid !== SID || !retry || retry.p !== p || retry.state !== 'wrong') return;
    board.lastMove(uci); if (reply) board.arrow(reply, 'bad');
  }

  /* ----- Fix my mistakes (a lost game; UX and learning reviews 2026-12-17): his 1 or 2 biggest moments as a retry first, one try each
     (or Skip); the engine's move and its arrow only after his try. Then the step-through from his first mistake. ----- */
  function startFix() {
    const list = fixMoments(g, LB).map(e => e.ply);
    if (!list.length) return renderStep((mistakePlies(g, LB)[0] ?? 0) + 1);
    fix = { list, k: 0 };
    return renderStep(list[0] + 1);
  }
  function fixAsk() {
    const p = fix.list[fix.k], my = ++tok; cur = p + 1; lineOn = false; retry = { p, state: 'ask', fix: true }; rv.leave();
    if (board.inputOn) board.disable(); board.free = false;
    clearTimeout(seenT); seenT = null;
    setEval(); updateInfo(); paintClocks(); renderMoves(); renderOpen(); renderExp(); renderCoach(); renderBar(); paintLayer(); paintGraph();
    board.set(fens[p], false).then(() => { if (my !== tok || sid !== SID || !retry || retry.p !== p) return; if (p > 0) board.lastMove(g.uci[p - 1]); board.enable(me); });
  }
  // his try is checked: the engine's move as an arrow (his wrong try in red), and the moment counts as seen
  function fixShow(uci) {
    const p = retry.p, e = g.ev[p], my = ++tok; retry.best = e && e.l.length ? e.l[0].pv[0] : null; retry.tried = uci;
    if (track) { const seen = rev.seen || (rev.seen = []); if (!seen.includes(p)) { seen.push(p); checkDone(true); } }
    board.set(fens[p], false).then(() => {
      if (my !== tok || sid !== SID || !retry || retry.p !== p) return;
      if (p > 0) board.lastMove(g.uci[p - 1]);
      if (retry.state === 'wrong' && uci) board.arrow(uci, 'bad');
      if (retry.best) board.arrow(retry.best, 'good');
    });
    renderCoach(); renderBar();
  }
  // Skip, or Next after a try: the next moment, then the step-through from his first mistake in move order
  function fixNext() {
    if (!fix) return;
    if (++fix.k < fix.list.length) return fixAsk();
    const first = mistakePlies(g, LB)[0];
    fix = null; showPos(first != null ? first + 1 : 1);
  }

  /* ----- play on from here ----- */
  function playOn() {
    const at = cur; mode = 'play'; board.free = false; // not 'step': the keys, the swipe and the graph must leave the played-on game alone
    for (const b of view.querySelectorAll('.topbar .tsheet > :is(#rv-sum, #playhere, #analyze, #rv-retry, #rv-line, #rv-rback)')) b.remove();
    $('#rv-panel').classList.remove('bs', 'rvbs');
    $('#rv-panel').innerHTML = '<p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"></div><div class="row" id="actions"></div>';
    for (const k of ['first', 'prev', 'nextm', 'last']) { const b = $('#' + k); if (b) b.disabled = true; }
    const layer = $('#b .rvlayer'); if (layer) layer.innerHTML = '';
    if (board.inputOn) board.disable();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    playOut({ startFen: fens[at], color: me, lastUci: at > 0 ? g.uci[at - 1] : null, from: { start: g.startFen || ANA_START, moves: g.uci.slice(0, at) }, title: 'Your game, played on from here', onExit: () => { if (sid === SID) renderStep(at); } });
  }

  // Home and End (the arrow keys are the app's: they press the buttons under the board)
  const onKey = e => {
    if (sid !== SID) { document.removeEventListener('keydown', onKey); return; }
    if (mode !== 'step' || retry || /input|textarea/i.test((e.target && e.target.tagName) || '')) return;
    if (e.key === 'Home') { e.preventDefault(); $('#first').click(); } else if (e.key === 'End') { e.preventDefault(); $('#last').click(); } // (a shown line: its start and end)
  };
  if (rvKeyH) document.removeEventListener('keydown', rvKeyH);
  rvKeyH = onKey; document.addEventListener('keydown', onKey);

  // the start, the key moments and the end. A game with no analysed move of his has no start: its summary says where the analysis stands.
  const kr = keyReview({ view, g, rev, sfx, esc, resultKind: c.score === 1 ? 'win' : c.score === 0 ? 'loss' : 'draw', startFen: g.startFen || ANA_START,
    labels: () => LB, alive: () => sid === SID, tracked: () => track, busy: () => !!deepPend, engage, save: () => checkDone(true),
    header: head, badge: () => fpHead(), bar: topbar, newBoard: (el, o) => { if (board) board.destroy(); board = new Board(el, o); return board; },
    dropBoard: () => { if (board) { board.destroy(); board = null; } }, board: () => board, demo: boardDemo, anaHere,
    full: () => go(`game-${rid}-full`), mode: m => { mode = m; }, whyWrong, soon,
    // the key moments are a session on the start's own address: Back from one is the start (or Games, where its preview stands beside the list)
    enter: enterSession, sicilian: hasSicilian, go,
    leave: () => {
      const sess = inSession === location.hash, on = location.hash.startsWith('#game-');
      if (sess && on && S.navDepth > 1) { inSession = null; return history.go(-2); } // (the session and the start under it)
      if (sess || !(S.navDepth > 0)) return go('games');
      history.back();
    } });
  view.innerHTML = `${head()}${motion.skeleton('review')}`;
  loadOpenings().then(() => {
    if (sid !== SID) return;
    relabel();
    if (resume != null) renderStep(resume); else if (fullGame || g.pending || !LB.some(e => e.color === me && e.label)) renderSummary(); else kr.start();
  });
  // a Brilliant or Great that waits on the quick search (js/review.js QUICK_DEPTH): searched now, after the deeper check (it may change the
  // lines). Until it answers the move shows as Best; when a label changes, the screen is drawn again in place (the fold, the note and the
  // scroll kept), and the game is saved with its new counts at the same moment.
  const quickNeeded = () => quickPlies(labelGame(g)).length > 0;
  const quickNow = () => {
    if (!quickNeeded()) return;
    const before = compactLabels(LB);
    quickCheck(g, { stale: () => sid !== SID }).then(r => {
      if (!r || !r.k) return;
      setLabels(g); store.put('games', id, gameDoc(g)).catch(() => {});
      if (sid !== SID || mode === 'load') return;
      relabel(); if (compactLabels(LB) === before) return;
      if (mode === 'sum') summaryInPlace(); else if (mode === 'step' && !retry && !lineOn) decorate();
    });
  };
  function summaryInPlace() {
    const y = window.scrollY; renderSummary(); window.scrollTo(0, y); // (the folds he opened are in S.folds)
  }
  // games analyzed before the deeper check: check their key moments now, while you look
  if (!(recheckPlies(g).length || fens.some((f, i) => g.ev[i] && !g.ev[i].tb && TB.pieces(f) <= 7))) quickNow();
  else {
    deepPend = new Set(recheckPlies(g));
    const unhold = () => { if (!deepPend) return; deepPend = null; if (sid !== SID) return; if (mode === 'start') kr.start(); else if (mode === 'step' && !retry && !lineOn) renderCoach(); }; // the check stopped: say what the quick evals say
    engine.start().then(() => deepCheck(g, (k, n) => setDeep(n ? `Double-checking the key moments deeper (${k} of ${n})…` : 'Checking the endgame with the tablebase…'), sid, { resume: true })).then(n => {
      if (n < 0 || sid !== SID) return unhold();
      deepPend = null;
      const before = c.events.map(e => e.ply + e.sev).join();
      c = S.cls[id] = classifyGame(g);
      setLabels(g); store.put('games', id, gameDoc(g)).catch(() => {}); // (setLabels: a move that now waits on the quick search marks the game, g.qp)
      if (g.thr && before !== c.events.map(e => e.ply + e.sev).join()) { delete g.thr.k; delete g.thr.done; if (thrAuto()) thrCatchUp(); } // new key moments: their threats are searched too
      setDeep(before === c.events.map(e => e.ply + e.sev).join() ? 'Double-checked deeper: the key moments hold.' : 'Double-checked deeper: the key moments were corrected.');
      if (mode === 'load') return;
      // the labels may have changed: reviewed is checked against the new ones. While a Retry is open the screen keeps its labels and its
      // panel (a late deep result never redraws it); they are taken when the Retry ends (flushLate: showPos, renderStep, renderSummary)
      if (retry) { lateDeep = true; return; }
      relabel(); checkDone();
      if (mode === 'sum') renderSummary(); else if (mode === 'start') kr.start(); else if (mode === 'step' && !lineOn) decorate();
      quickNow();
    }).catch(() => { setDeep(''); unhold(); });
  }
}

/* ---- find better ---- */
function vFix(rid, plyStr, mode = 'review') {
  const g = S.byRid[rid]; if (!g) return go('games');
  const id = g.id;
  const ply = +plyStr, fens = fensOf(g);
  const e = S.cls[id].events.find(x => x.ply === ply);
  if (!e) return go('game-' + rid);
  fixScreen(g, e, fens, { mode, head: topbar(`Move ${e.moveNo}: find better`, { sub: `Against ${g.opp}`, close: S.introNext ? 'intro-4' : 'game-' + rid }),
    onDone: () => { if (S.introNext) { S.introNext = null; return go('intro-4'); } if (S.lastGame === rid) history.back(); else location.replace('#game-' + rid); } });
}
function fixScreen(g, e, fens, { mode, onDone, onGraded, head = '' }) {
  const accepted = goodMoves(g.ev[e.ply], g.color), before = fens[e.ply];
  if (window.__ct) window.__ct.fixNow = { accepted, best: e.best }; // (for the e2e: the moves this screen accepts)
  let tries = 0, finished = false, hinted = false;
  const thing = e.kind === 'missed' ? 'missed a win' : e.kind === 'slip' ? 'let a win slip' : e.sev === 'blunder' ? 'blundered' : 'made a mistake';
  const side = g.color === 'w' ? 'White' : 'Black';
  const task = mode === 'deck' ? `As ${side} you ${thing} here: find the best move.` : `As ${side} you played ${moveLabel(e.ply, e.san)}: find something better.`;
  const small = `Move ${e.moveNo}`;
  const mount = () => {
    view.innerHTML = bsHtml(head);
    board = new Board($('#b'), { fen: before, orientation: g.color, onMove: uci => attempt(uci) });
    if (e.ply > 0) board.lastMove(g.uci[e.ply - 1]);
  };
  const ask = () => {
    bsSet(view, 'ask', { prompt: task, msg: '', say: '', small, act: btns(['hint', hinted ? 'Show move' : 'Hint', 'alt']) });
    $('#hint').onclick = () => {
      if (finished) return;
      if (hinted) return giveUp(); // the second tap shows the answer
      hinted = true; board.mark(e.best.slice(0, 2), 'hint'); hintNext();
      bsSet(view, 'ask', { prompt: '', msg: 'The marked piece moves. It counts as a miss.' });
    };
  };
  const giveUp = () => {
    if (finished) return;
    finished = true; board.disable(); board.clearMarks(); tries = 2;
    answer(false, null);
    if (onGraded) onGraded(false);
  };
  mount(); board.enable(g.color); ask();
  async function attempt(uci) {
    if (finished) return;
    if ($('#retry')) ask();
    tries++;
    if (accepted.includes(uci)) {
      sfx.good(); finished = true; board.disable(); board.clearMarks();
      answer(true, uci);
      if (onGraded) onGraded(tries === 1 && !hinted);
      return;
    }
    sfx.bad();
    if (tries > 1) { finished = true; board.disable(); board.clearMarks(); answer(false, uci); if (onGraded) onGraded(false); return; }
    bsSet(view, 'wrong', { say: uci === g.uci[e.ply] ? 'That is what you played in the game.' : 'There is a better move.', small, act: btns(['show', 'Show me', 'alt'], ['retry', 'Try again']) });
    $('#retry').onclick = ask;
    $('#show').onclick = () => { giveUp(); if ($('#show')) $('#show').click(); };
    // why that move is wrong takes over as soon as the engine has his reply (the screen may have moved on by then)
    const sidF = SID, mark = $('#retry');
    whyWrong(before, uci, g.color, g.ev[e.ply]).then(why => { if (why && sidF === SID && mark.isConnected) $('#say').textContent = why; });
    setTimeout(async () => { if (sidF !== SID || finished) return; await board.set(before, false); if (sidF !== SID || finished) return; if (e.ply > 0) board.lastMove(g.uci[e.ply - 1]); if (hinted) board.mark(e.best.slice(0, 2), 'hint'); board.enable(g.color); }, 500);
  }
  // the answer: one word, one sentence, Next. "Show me" plays the better line; what happened in the game and the drills are in the menu
  function answer(solved, uci) {
    const x = explain(g, e), bef = g.ev[e.ply], after = g.ev[e.ply + 1];
    const line = (first, pv) => {
      const c = new Chess(before), moves = [];
      for (const u of [first, ...pv]) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); moves.push(u); } catch (err) { break; } }
      return moves;
    };
    const lines = { what: line(g.uci[e.ply], (after && after.l[0] ? after.l[0].pv : []).slice(0, 4)), better: line(e.best, bef.l[0].pv.slice(1, 5)) };
    // after a wrong move the one sentence says why it is wrong (the better move is the green arrow, and "Show me" says what it does).
    // Asked before the deep recheck below: the engine takes one search at a time, and this one is waited for.
    const whyBad = !solved && uci ? soon(whyWrong(before, uci, g.color, bef)) : null;
    // The stored analysis is quick: right about the first move, sloppy further down.
    // Recheck both lines here with a deeper search before trusting the later moves.
    let checked = false;
    const refine = (async () => {
      const deep = async (fen, nodes = Math.min(engine.budget('deep'), 1500000)) => (await engine.search(fen, { nodes, multipv: 1 })).l[0] || null;
      const afterBest = new Chess(before); afterBest.move({ from: e.best.slice(0, 2), to: e.best.slice(2, 4), promotion: e.best[4] || 'q' });
      const ra = new Chess(fens[e.ply + 1]).isGameOver() ? null : await deep(fens[e.ply + 1]);
      const rb = afterBest.isGameOver() ? null : await deep(afterBest.fen());
      lines.what = line(g.uci[e.ply], ra ? ra.pv.slice(0, 5) : []);
      lines.better = line(e.best, rb ? rb.pv.slice(0, 5) : []);
    })().catch(() => {}).then(() => { checked = true; }); // the check failed: the line as it is
    const bw = explainBetter({ fenBefore: before, best: e.best, betterLine: bef.l[0].pv, betterEval: bef.l[0], me: g.color,
      afterBadLine: after && after.l[0], punishFirst: after && after.l[0] ? after.l[0].pv[0] : null, punishSan: x.punish[0], fenAfterBad: fens[e.ply + 1] });
    const shown = solved ? uci : e.best;
    const say = moveSay(before, shown, true, g.uci[e.ply]) || (shown === e.best && oneSentence(bw.filter(concrete), 14)) || (solved ? 'That was a good move.' : `The best move was ${uciToSan(before, e.best)}.`);
    const showMe = async which => {
      const sid = SID;
      board.disable();
      if (!checked) bsSet(view, 'checking', { msg: 'Checking the line…', prompt: '', say: '', act: '' });
      await refine;
      if (sid !== SID) return;
      board.clearArrows();
      showLine(view, { demo: boardDemo, start: before, moves: lines[which], me: g.color, done: ['cont', 'Next'], onDone, onBack: paint, first: which === 'better' ? say : '' });
    };
    const paint = async () => {
      const sid = SID;
      board.disable(); board.clearArrows(); board.clearMarks();
      const why = whyBad ? await whyBad : ''; // (no wait otherwise: the first try's "Show me" taps this screen's own button at once)
      if (sid !== SID) return;
      bsSet(view, solved ? 'right' : 'wrong', { msg: solved ? 'Right' : uci ? 'Not this' : 'Answer', say: why || say, why: '', small: `In the game: ${esc(e.san)}`, act: btns(['show', 'Show me', 'alt'], ['cont', 'Next']) });
      $('#cont').onclick = onDone;
      $('#show').onclick = () => showMe('better');
      menuAdd(view, [['whatline', `What happened after ${e.san}`], ['play', `Play on from ${uciToSan(before, shown)}`], x.swap && ['swapprac', ST.practise], x.punD && ['punprac', CT.practise]]);
      $('#whatline').onclick = () => showMe('what');
      $('#play').onclick = () => {
        const c = new Chess(before); c.move({ from: shown.slice(0, 2), to: shown.slice(2, 4), promotion: shown[4] || 'q' });
        playView(head); board = new Board($('#b'), { fen: c.fen(), orientation: g.color });
        playOut({ startFen: c.fen(), color: g.color, lastUci: shown, title: `Playing on after ${uciToSan(before, shown)}`, onExit: () => { mount(); paint(); } });
      };
      if ($('#swapprac')) $('#swapprac').onclick = () => go('swapdrill');
      if ($('#punprac')) $('#punprac').onclick = () => go('pundrill');
      if (solved) return;
      await board.set(before, false);
      if (sid !== SID || !$('#cont') || $('.bs').dataset.bs !== 'wrong') return;
      if (e.ply > 0) board.lastMove(g.uci[e.ply - 1]);
      board.arrow(e.best, 'good'); if (uci) board.arrow(uci, 'bad');
    };
    paint();
  }
}


/* ---- step through a line on the board: green arrows for your moves, red for his ---- */
// from: { start, moves } leading to start (the line from move 1, for "Analyze from here"), when the screen's own line does not
function boardDemo(el, { start, moves, me, firstLast = null, notes = null, marks = null, from = null, onStep = null, quiet = false }) { // quiet: no arrows ("Show me")
  const steps = [start], played = [];
  const c = new Chess(start);
  for (const u of moves) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); steps.push(c.fen()); played.push(u); } catch (err) { break; } }
  const sans = pvToSan(start, played, played.length);
  el.innerHTML = `<div class="demo"><button type="button" class="dp" aria-label="Back">◀</button><span class="di">0 of ${played.length}</span><button type="button" class="dn" aria-label="Forward">▶</button></div><p class="soft dt"></p>`;
  el.querySelector('.dp').disabled = true; el.querySelector('.dn').disabled = !played.length; // (before its first draw)
  let k = 0;
  const d = { el, start, steps, played, k: 0, from };
  const draw = async n => {
    k = Math.max(0, Math.min(steps.length - 1, n)); d.k = k; DEMO = d; // the last demo stepped is what the board shows (Analyze from here)
    if (onStep) onStep(k); // (a screen's heading and bar follow at once, before the board turns)
    await board.set(steps[k], true);
    board.lastMove(k === 0 ? firstLast : played[k - 1]);
    for (const sq of marks || []) board.mark(sq, 'zone');
    const note = k > 0 && notes && notes[k - 1] ? `<b>${esc(notes[k - 1])}</b><br>` : '';
    if (k < played.length) {
      const mine = steps[k].split(' ')[1] === me;
      if (!quiet) board.arrow(played[k], mine ? 'good' : 'bad');
      el.querySelector('.dt').innerHTML = `${note}${mine ? 'Your next move' : 'His next move'}: ${esc(sans[k])}`;
    } else el.querySelector('.dt').innerHTML = `${note}${notes ? '' : `End of the line: ${esc(sans.join(' '))}.`}`;
    el.querySelector('.di').textContent = `${k} of ${played.length}`;
    el.querySelector('.dp').disabled = k <= 0; el.querySelector('.dn').disabled = k >= steps.length - 1; // (at an end a step does nothing: it says so)
  };
  draw.at = () => k; draw.n = () => steps.length - 1; // (the ◀ ▶ under the board drive the same steps)
  el.querySelector('.dp').onclick = () => draw(k - 1);
  el.querySelector('.dn').onclick = () => draw(k + 1);
  return draw;
}

/* ---- play it out: free play against the engine from any position ---- */
// the screen playOut fills (free play has its own strength, eval and Undo: not a board screen)
function playView(head) {
  view.innerHTML = `${head}<div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"></div><div class="row" id="actions"></div></section>`;
}
// Opponent levels: the engine's top moves, and how far below the best (centipawns) a reply may be.
// club: "Like your opponents", the sparring play-out's opponent (js/spar.js clubProbs, calibrated on his real opponents); not a chip
const LEVELS = { 1500: { label: '1500', window: 120 }, 1800: { label: '1800', window: 60 }, 2100: { label: '2100', window: 25 }, full: { label: 'Full', window: 0 }, club: { label: 'Like your opponents', window: 1, multipv: SP.MULTIPV } };
for (const l of HU.HUMAN_LEVELS) LEVELS[HU.humanKey(l)] = { label: 'Human ' + l, window: 0, multipv: 5, human: l }; // h1100 .. h1900: Maia's move, the engine only judges (js/human.js)
const levelMpv = k => LEVELS[k].multipv || (LEVELS[k].window ? 5 : 1);
const level = () => LEVELS[S.meta.oppLevel] ? S.meta.oppLevel : '1800';
function pickReply(res, fen, lvKey = level()) {
  if (lvKey === 'club') return SP.clubPick(res.l, fen.split(' ')[1]) || res.l[0].pv[0];
  const lv = LEVELS[lvKey];
  const side = fen.split(' ')[1];
  const val = l => l.t === 'm' ? (((l.v > 0) === (side === 'w')) ? 100000 - Math.abs(l.v) : -100000 + Math.abs(l.v)) : (side === 'w' ? l.v : -l.v);
  const best = val(res.l[0]);
  const ok = res.l.filter(l => best - val(l) <= lv.window && !(best > 50000 && val(l) < 50000));
  const weights = ok.map((_, k) => 1 / (k + 1));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let k = 0; k < ok.length; k++) { r -= weights[k]; if (r <= 0) return ok[k].pv[0]; }
  return res.l[0].pv[0];
}
// Each of the viewer's moves is checked. First clear mistake in a position: told the cost, move taken back.
// Second one in the same position: the engine shows the best move and explains why the move fails.
// `goal` (optional) turns it into a challenge: won at +6 or mate, lost below 60% or after 40 moves.
// exam (opening sparring, docs/specs/2026-12-18-sparring.md D6): as in a real game. No check of his moves, no takeback, no eval bar, no
// strength chips, no Undo or Restart; the only button is exitLabel ("Stop here", on his turn). It ends after maxMoves of his moves, at the end
// of the game, or when he stops: onDone(record, why, more) with why 'max' | 'stop' | 'over' | 'decided'; more() (after 'max' or 'stop') plays
// on to the end of the game: mate, a draw, or 3 searches in a row at 97% or more or at 3% or less. The record holds every ply:
// { color, startPly, plies: [{ fen, fenAfter, uci, san, ev, evNext }] } (ev: the search before the move, evNext after it, null = game over).
// countText(k, max) fills the move counter (k = the move he is about to play).
// from: { start, moves } leading to startFen (the game from move 1, for "Analyze from here"; else the analysis starts at startFen)
// reply(fen, res) -> uci | null: the opponent's move from elsewhere first (a prep's spar: his own moves), else the level's. limit(rec) -> the
// exam's end as a count of his moves, asked after each of them (a prep's spar: 8 after the game leaves the prep's lines); maxMoves still caps it.
function playOut({ startFen, color, lastUci = null, title = 'Play it out', onExit, goal = null, strength = null, exitLabel = 'Done', skipLabel = null, exam = false, maxMoves = Infinity, onDone = null, countText = null, from = null, reply: replyFn = null, limit = null, saved = [], onMoves = null }) {
  const lvk = () => strength || level();
  const maxNow = () => (limit && maxMoves !== Infinity ? Math.min(maxMoves, limit(rec)) : maxMoves);
  const f0 = startFen.split(' '), rec = { color, startPly: (Math.max(1, parseInt(f0[5], 10) || 1) - 1) * 2 + (f0[1] === 'b' ? 1 : 0), plies: [] };
  let examDone = false, streak = 0, unlimited = false, judged = false; // judged: there was a result, so leaving is no longer a skip (skipLabel)
  // exam: the end, and the way on
  const examEnd = why => {
    if (examDone) return; examDone = true; ended = true; busy = false; board.disable(); delete document.body.dataset.poReady;
    const more = why === 'max' || why === 'stop' ? () => { if (!examDone) return; /* once per verdict: a second call would start a second reply */ examDone = false; ended = false; unlimited = true; maxMoves = Infinity; streak = 0; resume(); } : null;
    if (window.__ct && window.__ct.badRecord && rec.plies.length > 1) rec.plies[rec.plies.length - 1].uci = 'a1a1'; // dev only: a record that does not replay (e2e/nav-flows.mjs)
    if (onDone) onDone(rec, why, more);
  };
  // exam: a search seen from his side; after Keep playing, 3 in a row at 97% or more (or 3% or less) decide the game
  const noteSearch = line => { if (!exam || !line) return false; const w = winFor(line, color); streak = w >= 97 || w <= 3 ? streak + 1 : 0; if (unlimited && streak >= 3) { examEnd('decided'); return true; } return false; };
  let exited = false;
  const sid = SID, myBoard = board, gone = () => exited || sid !== SID || board !== myBoard || !$('#prompt');
  const sc = $('#scrub'); if (sc) sc.hidden = true;
  const hist = [{ fen: startFen, uci: lastUci }];
  // the moves played before a reload (js/resume.js), as far as they are legal here
  for (const u of saved) { const c = new Chess(hist[hist.length - 1].fen); try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { break; } hist.push({ fen: c.fen(), uci: u }); }
  let busy = false, mine = null, tries = 0, helped = false, ended = false, lastPair = null, explainOnReturn = null, hold = null, holdLog = []; // holdLog: his moves in the hold goal, with the engine's lines before and after each
  let humanDown = false; // the last Human reply could not be had: the screen says so instead of "plays like a human"
  const goal0 = goal;
  // Analyze from here: the moves so far, and his move while it is on the board but not played yet (checked, or explained after a mistake)
  let shownTry = null;
  const anaReg = () => anaHere(() => {
    const ms = hist.slice(1).map(h => h.uci), top = hist[hist.length - 1].fen, t = shownTry ? anaArgs({ start: top, moves: [shownTry] }) : null;
    if (t && t.ply && myBoard && anaPos(t.end) === anaPos(myBoard.fen())) ms.push(shownTry);
    return { start: from ? from.start : startFen, moves: [...(from ? from.moves : []), ...ms], color };
  });
  anaReg();
  $('#prompt').textContent = title;
  if (exam) $('#exp').innerHTML = '<div id="help"></div><p class="soft" id="pocount"></p><p class="soft" id="pmoves"></p>';
  else $('#exp').innerHTML = `<div id="help"></div>
    <div class="evalrow"><div class="evalbar" role="img" aria-label="Winning chances"><i id="evw"></i></div><b id="evt">…</b></div>
    <p class="msg warn" id="fifty" hidden></p>
    ${goal && goal.type === 'hold' ? '<p class="note" id="holdinfo"></p>' : ''}<p class="soft" id="pmoves"></p>
    <details class="rvfold oppfold" ${strength ? 'hidden' : ''}><summary><span>Opponent:</span> <b id="oppnow">${LEVELS[level()].label}</b> <span class="rvfa" aria-hidden="true">▾</span></summary>
    <div class="chips" role="group" aria-label="Opponent strength">${Object.entries(LEVELS).filter(([k]) => k !== 'coach' && k !== 'club' && !HU.isHuman(k)).map(([k, v]) => `<button type="button" data-lv="${k}" class="${k === level() ? 'on' : ''}">${v.label}</button>`).join('')}</div>
    <div class="chips" role="group" aria-label="Plays like a human"><small class="soft" style="align-self:center">Plays like a human:</small>${HU.HUMAN_CHIPS.map(l => `<button type="button" data-lv="${HU.humanKey(l)}" class="${HU.humanKey(l) === level() ? 'on' : ''}">${l}</button>`).join('')}</div></details>`;
  $('#actions').innerHTML = exam ? `<button type="button" id="exit">${esc(exitLabel)}</button>` : `${goal && goal.type === 'hold' ? '' : '<button type="button" class="alt" id="undo">Undo</button>'}<button type="button" class="alt" id="restart">Restart</button><button type="button" ${skipLabel ? 'class="alt" ' : ''}id="exit">${esc(skipLabel || exitLabel)}</button>`;
  for (const b of $('#exp').querySelectorAll('[data-lv]')) b.onclick = () => {
    S.meta.oppLevel = b.dataset.lv; saveMeta();
    if (HU.isHuman(b.dataset.lv)) HU.humanPreload(HU.humanLevel(b.dataset.lv)); // the 1.3 MB net starts downloading now
    for (const x of $('#exp').querySelectorAll('[data-lv]')) x.classList.toggle('on', x === b);
    $('#oppnow').textContent = LEVELS[b.dataset.lv].label; $('#exp .oppfold').open = false;
    movesText(); // (the line before the first move names the strength)
  };
  const say = (t, cls = '') => { const m = $('#msg'); if (!m) return; m.className = 'msg ' + cls; m.textContent = t; };
  say('');
  const myMoves = () => hist.slice(1).filter((_, k) => new Chess(hist[k].fen).turn() === color).length;
  const movesText = () => {
    for (const id of ['#undo', '#restart']) { const b = $(id); if (b) b.disabled = hist.length < 2; } // nothing played: nothing to undo or restart
    if (onMoves) onMoves(hist.slice(1).map(h => h.uci));
    const c = new Chess(startFen); const out = [];
    for (const h of hist.slice(1)) { try { const w = c.turn() === 'w', n = c.moveNumber(), m = c.move({ from: h.uci.slice(0, 2), to: h.uci.slice(2, 4), promotion: h.uci[4] || 'q' }); out.push((w ? `${n}.` : out.length ? '' : `${n}...`) + m.san); } catch (err) { break; } }
    $('#pmoves').toggleAttribute('data-notr', !!out.length); // moves stay as they are; the line before the first move is a sentence
    $('#pmoves').textContent = out.length ? out.join(' ') : exam ? '' : LEVELS[lvk()].human ? (humanDown ? HUT.failed : `Your move. It plays like a human rated about ${LEVELS[lvk()].human}.`) : `Your move. The engine plays at ${LEVELS[lvk()].label === 'Full' ? 'full strength' : 'about ' + LEVELS[lvk()].label}.`;
    if (exam && countText && $('#pocount')) $('#pocount').textContent = countText(Math.min(myMoves() + 1, maxNow()), maxNow());
  };
  const setBar = line => { const w = winFor(line, color); if (!$('#evw')) return w; $('#evw').style.width = Math.round(w) + '%'; $('#evt').textContent = `${Math.round(w)}% for you`; return w; };
  const finish = (won, text) => {
    ended = true; board.disable();
    if (skipLabel && !judged) { judged = true; const b = $('#exit'); b.textContent = exitLabel; b.classList.remove('alt'); }
    if (won) sfx.good(); else sfx.bad();
    say(text, won ? 'ok' : 'bad');
    if (!won && lastPair && $('#undo')) {
      $("#undo").textContent = `Undo ${lastPair.san}`; $('#undo').classList.remove('alt');
      explainOnReturn = lastPair;
    }
    if (goal) { if (goal.type === 'hold' && !goal.stage2) goal.onHold(won); else goal.onEnd(won); }
    if (!won && goal && goal.type === 'hold') holdWhy();
  };
  // The hold goal is lost: why the move was bad, his line on the board, what was better, and the position before it to try again:
  // the last move, or an earlier one that cost clearly more. A new try from there is practice: it
  // does not count (Restart plays it for real).
  function holdWhy() {
    const last = holdLog[holdLog.length - 1]; if (!last || !last.reply.l.length || !last.mine.l.length) return;
    const top = holdLog.reduce((a, b) => (b.w0 - b.w1 > a.w0 - a.w1 ? b : a), last), x = top.w0 - top.w1 >= last.w0 - last.w1 + 8 ? top : last;
    const { why, pv, better, bestSan } = moveWhy({ before: x.before, after: x.after, uci: x.uci, san: x.san, mine: x.mine, reply: x.reply.l[0], me: color });
    $('#help').innerHTML = `<div class="helpbox warn">${x === last ? '' : `<p>${esc(CT.holdCost(x.san, Math.round(x.w0), Math.round(x.w1)))}</p>`}<p><b>Why ${esc(x.san)} doesn't work</b></p>${why.map(sentences).join('')}${pv.length ? '<div id="demoBad"></div>' : ''}</div>
      ${better.length ? `<div class="helpbox"><p><b>Why ${esc(bestSan)} was better</b></p>${better.map(l => `<p>${esc(l)}</p>`).join('')}<div id="demoGood"></div></div>` : ''}
      <div class="row"><button type="button" class="alt" id="holdretry">${esc(CT.holdRetry(x.san))}</button></div>`;
    if (pv.length) boardDemo($('#demoBad'), { start: x.after, moves: pv, me: color, firstLast: x.uci })(0);
    if (better.length) boardDemo($('#demoGood'), { start: x.before, moves: x.mine.l[0].pv.slice(0, 4), me: color, firstLast: hist[x.at - 1].uci });
    $('#holdretry').onclick = async () => {
      if (busy) return;
      goal = { ...goal, practice: true, onHold: () => {}, onEnd: () => {} }; hist.length = x.at; holdLog = holdLog.slice(0, holdLog.indexOf(x)); lastPair = null; shownTry = null;
      const h = $('#holdinfo'); if (h) h.textContent = CT.holdPractice;
      await resume(); if (!gone() && $('#b')) $('#b').scrollIntoView({ block: 'nearest' });
    };
  }
  const over = fen => {
    const c = new Chess(fen);
    if (!c.isGameOver()) return false;
    const iWon = c.isCheckmate() && c.turn() !== color;
    if ($('#evt')) $('#evt').textContent = c.isCheckmate() ? (iWon ? 'Checkmate!' : 'You are mated') : 'Draw';
    const gt = goal ? goal.type || 'convert' : null;
    if (goal) {
      if (iWon) finish(true, goal.boss ? 'Checkmate. Boss beaten!' : 'Checkmate!');
      else if (c.isCheckmate()) finish(false, 'He checkmated you.');
      else if (gt === 'draw') finish(true, 'Draw! You held it.');
      else if (gt === 'judge') finish(false, goal.drawText);
      else finish(false, c.isStalemate() ? 'Stalemate: a draw, and the win is gone. Before every move, check that his king still has a legal move.' : 'The game ended in a draw. The win is gone.');
    }
    else if (iWon) sfx.good();
    return true;
  };
  const checkGoal = line => {
    if (!goal || ended) return false;
    const w = winFor(line, color);
    const gt = goal.type || 'convert', max = goal.max || 40;
    if (gt === 'hold') { // the first stage is judged after each of his moves (onMove); the optional second stage: +6 or mate within 40 moves, above the same floor
      if (!goal.stage2) return false;
      const cp2 = line.t === 'm' ? (w > 50 ? 9999 : -9999) : (color === 'w' ? line.v : -line.v);
      if (cp2 >= 600) { finish(true, CT.holdEndWin); return true; }
      if (hold && Math.round(w) < hold.floor) { finish(false, CT.holdEndLost(hold.floor)); return true; }
      if (myMoves() >= 40) { finish(false, CT.holdLimit); return true; }
      return false;
    }
    if (gt === 'judge') { // the caller reads the game so far (every position, his turn last) and says when the goal is reached or gone
      const r = goal.judge({ fens: hist.map(h => h.fen), win: w, moves: myMoves() });
      if (r) { finish(r.won, r.text); return true; }
      return false;
    }
    if (gt === 'take') {
      const left = new Chess(hist[hist.length - 1].fen).board().flat().filter(p => p && p.color !== color && p.type !== 'k').length;
      if (!left && w >= 85) { finish(true, 'His pawn is gone and the win is safe. Well played!'); return true; }
      if (w < 60) { finish(false, `The win is gone (${Math.round(w)}% winning chances). Undo and try again.`); return true; }
      if (myMoves() >= max) { finish(false, `${max} moves and his pawn is still there. Restart and look for a faster way.`); return true; }
      return false;
    }
    if (gt === 'promote') {
      // he gave up everything (usually his rook for your pawn): king and rook or queen against a bare king is a win
      const bd = new Chess(hist[hist.length - 1].fen).board().flat().filter(Boolean);
      const hisLeft = bd.filter(p => p.color !== color && p.type !== 'k').length, heavy = bd.find(p => p.color === color && (p.type === 'r' || p.type === 'q'));
      if (!hisLeft && heavy && w >= 90) {
        finish(true, `He gave up his ${heavy.type === 'q' ? 'pieces' : 'rook'} for your pawn. ${heavy.type === 'q' ? 'King and queen' : 'King and rook'} against a bare king is a win, so this counts as solved.`);
        const id = heavy.type === 'q' ? 'qmate' : 'rmate';
        $('#help').innerHTML = `<div class="helpbox"><p><b>Now the mate</b></p><p>In a game you would still have to mate him. Practise it here, or learn the method first.</p><div class="row"><button type="button" id="mateHere">Mate him here</button><button type="button" class="alt" id="mateLearn">Learn the ${heavy.type === 'q' ? 'queen' : 'rook'} mate</button></div></div>`;
        $('#mateLearn').onclick = () => go('eg-' + id);
        $('#mateHere').onclick = () => { goal = { ...goal, type: 'mate', max: myMoves() + 30, base: myMoves(), onEnd: () => {} }; ended = false; $('#help').innerHTML = ''; say('Mate him within 30 moves. Wall with the rook, bring your king, check when the kings face each other.', ''); board.enable(color); };
        return true;
      }
    }
    if (gt === 'mate' || gt === 'promote') {
      if (w < 60) { finish(false, `The win is gone (${Math.round(w)}% winning chances). Undo and find a better plan.`); return true; }
      if (myMoves() >= max) { finish(false, `${max - (goal.base || 0)} moves and no ${gt === 'mate' ? 'mate' : 'queen'} yet. Restart and look for a faster plan.`); return true; }
      return false;
    }
    if (gt === 'draw') {
      if (w < 25) { finish(false, `This is now lost (${Math.round(w)}% for you). Undo and try again.`); return true; }
      if (myMoves() >= max) { finish(true, `You held it for ${max} moves. Draw!`); return true; }
      return false;
    }
    const cp = line.t === 'm' ? (w > 50 ? 9999 : -9999) : (color === 'w' ? line.v : -line.v);
    if (cp >= 600 && !(goal.boss && myMoves() === 0)) { finish(true, `You reached a clearly won position (${cp > 9000 ? 'forced mate' : '+' + (cp / 100).toFixed(1)}).${goal.boss ? ' Boss beaten!' : ' Well played!'}`); return true; }
    if (w < 60) { finish(false, `The advantage is gone (${Math.round(w)}% winning chances).`); return true; }
    if (myMoves() >= 40) { finish(false, '40 moves and still not won. Retry, or start over.'); return true; }
    return false;
  };
  const yourTurn = async () => {
    if (examDone) return; // the exam ended (Stop, the last move) while his reply was on its way: the verdict has the board
    const top = hist[hist.length - 1];
    await board.set(top.fen, true); board.lastMove(top.uci); movesText();
    if (over(top.fen)) { board.disable(); if (exam) { const lp = rec.plies[rec.plies.length - 1]; if (lp && lp.evNext === undefined) lp.evNext = null; examEnd('over'); } return; }
    busy = true;
    try { mine = await engine.search(top.fen, { nodes: 120000, multipv: 3 }); } catch (e) { mine = { l: [] }; }
    if (gone()) return;
    if (exam && mine.l.length) { const lp = rec.plies[rec.plies.length - 1]; if (lp && lp.evNext === undefined) lp.evNext = mine; if (noteSearch(mine.l[0])) return; }
    if (!mine.l.length) { busy = false; say(exam ? 'The engine did not answer.' : 'The engine did not answer. Tap Restart, or Undo.', 'bad'); return; }
    setBar(mine.l[0]); tries = 0; helped = false; busy = false;
    if (goal && goal.type === 'hold' && !hold) { const w0 = winFor(mine.l[0], color); hold = { startWin: w0, floor: Math.round(holdFloor(w0)) }; const h = $('#holdinfo'); if (h) h.textContent = CT.holdNote(Math.round(w0), hold.floor); }
    // the 50-move rule: no capture and no pawn move for 50 moves each is a draw
    { const hm = +(top.fen.split(' ')[4] || 0), f = $('#fifty');
      if (f) { f.hidden = hm < 60; f.textContent = hm >= 60 ? `50-move rule: ${Math.ceil((100 - hm) / 2)} moves left to make a capture or a pawn move, or the game is a draw.` : ''; } }
    if (checkGoal(mine.l[0])) return;
    board.enable(color); document.body.dataset.poReady = '1'; // dev: the e2e waits for it before its next move
  };
  // the Human levels: the game's positions (from the first move when `from` leads here) go to Maia, which says what a player of that rating plays
  const humanFens = fen => {
    let pre = []; try { if (from) { const c = new Chess(from.start); pre = [c.fen()]; for (const u of from.moves) { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); pre.push(c.fen()); } pre.pop(); } } catch (e) { pre = []; }
    const fs = [...pre, ...hist.map(h => h.fen)]; if (fs[fs.length - 1] !== fen) fs.push(fen); return fs;
  };
  const humanReply = async fen => {
    const wait = setTimeout(() => say(HUT.loading), 500);
    try { const u = await HU.humanMove({ fens: humanFens(fen), level: HU.humanLevel(lvk()) }); humanDown = false; return u; }
    catch (e) { if (gone()) return null; console.warn('human: ' + e.message); humanDown = true; clearTimeout(wait); say(HUT.failed, 'bad'); movesText(); return null; } // this move: the 1500 engine; the next move asks Maia again
    finally { clearTimeout(wait); if (!gone() && $('#msg') && $('#msg').textContent === HUT.loading) say(''); }
  };
  const engineMove = async (res, fen) => {
    if (gone() || !res.l.length) return;
    await anaIdle(); if (gone() || examDone || ended) return; // his reply waits while the analysis board is open
    let u = (replyFn && replyFn(fen, res)) || (HU.isHuman(lvk()) ? await humanReply(fen) : null) || (lvk() === 'club' ? sparReply(fen, res) : pickReply(res, fen, HU.isHuman(lvk()) ? '1500' : lvk()));
    if (gone() || examDone || ended) return;
    { const fx = window.__ct && window.__ct.fixedReply; if (Array.isArray(fx) && fx.length) { const c = fx.shift(); if (new Chess(fen).moves({ verbose: true }).some(m => m.from + m.to + (m.promotion || '') === c)) u = c; } } // dev only: a seeded reply for the e2e
    const mv = await board.play(u); moveSound(mv);
    if (gone() || examDone) return;
    hist.push({ fen: board.fen(), uci: u });
    if (exam) rec.plies.push({ fen, fenAfter: board.fen(), uci: u, san: mv ? mv.san : uciToSan(fen, u), ev: res, evNext: undefined });
    await yourTurn();
  };
  board.onMove = async (uci, san, mv) => {
    if (busy || !mine || ended) return;
    shownTry = uci;
    busy = true; board.disable(); moveSound(mv); delete document.body.dataset.poReady;
    const before = hist[hist.length - 1].fen, after = board.fen();
    if (new Chess(after).isGameOver()) holdLog = []; // (his own last move ended it: the result says why)
    if (over(after)) { hist.push({ fen: after, uci }); movesText(); busy = false; if (exam) { rec.plies.push({ fen: before, fenAfter: after, uci, san, ev: mine, evNext: null }); examEnd('over'); } return; }
    let reply; try { reply = await engine.search(after, { nodes: 120000, multipv: levelMpv(lvk()) }); } catch (e) { reply = { l: [] }; }
    if (gone()) return;
    if (!reply.l.length) { await board.set(before, false); busy = false; board.enable(color); say('The engine did not answer. Try your move again.', 'bad'); return; }
    if (exam) { // as in a real game: the move stands, nothing is checked or said
      rec.plies.push({ fen: before, fenAfter: after, uci, san, ev: mine, evNext: reply });
      hist.push({ fen: after, uci }); movesText(); // (busy stays on through his reply: Stop is refused meanwhile, or it would end the exam with a reply still to be played)
      if (noteSearch(reply.l[0])) return;
      if (myMoves() >= maxNow()) return examEnd('max');
      return engineMove(reply, after);
    }
    if (goal && goal.type === 'hold') { // no takeback: the floor decides, after each of his moves
      const w1h = Math.round(winFor(reply.l[0], color));
      holdLog.push({ before, after, uci, san, mine, reply, at: hist.length, w0: winFor(mine.l[0], color), w1: winFor(reply.l[0], color) });
      hist.push({ fen: after, uci }); movesText(); setBar(reply.l[0]);
      const done = myMoves();
      const st = goal.stage2 ? (w1h < hold.floor ? 'fail' : 'continue') : holdStep({ startWin: hold.startWin, floor: hold.floor, movesDone: done, w: w1h });
      if (window.__ct) window.__ct.lastHold = { start: hold.startWin, floor: hold.floor, w: w1h, moves: done, st };   // dev only: the e2e checks the decision against these numbers
      if (st === 'fail') { busy = false; finish(false, CT.holdFail(w1h, hold.floor, san)); return; }
      if (st === 'pass') {
        { const h = $('#holdinfo'); if (h) h.textContent = goal.practice ? CT.holdPractice : CT.holdMove(done, hold.floor); }   // "Move 10 of 10", not the stale "Move 9 of 10" under the pass message
        busy = false; finish(true, CT.holdPass);
        $('#help').innerHTML = `<div class="helpbox"><p>${esc(CT.holdMoreNote)}</p><div class="row"><button type="button" id="holdmore">${esc(CT.holdMore)}</button></div></div>`;
        $('#holdmore').onclick = () => { goal = { ...goal, stage2: true }; ended = false; $('#help').innerHTML = ''; say(''); const h = $('#holdinfo'); if (h) h.textContent = CT.holdMoreNote; engineMove(reply, after); };
        return;
      }
      if (!goal.stage2) { const h = $('#holdinfo'); if (h) h.textContent = CT.holdMove(done, hold.floor); }
      busy = false; return engineMove(reply, after);
    }
    let w0 = winFor(mine.l[0], color), w1 = winFor(reply.l[0], color), drop = w0 - w1;
    let mistake = drop >= 8 && !(w0 > 97 && w1 > 90) && w0 >= 5 && !helped && uci !== mine.l[0].pv[0], tbNote = '', tbDone = false;
    // 7 pieces or fewer: the tablebase knows the exact result (perfect play), so it decides
    if (TB.pieces(before) <= 7 && !helped) {
      const [tb0, tb1] = await Promise.all([TB.probe(before), TB.probe(after)]);
      if (gone()) return;
      if (tb0 && tb1) {
        const rank = { loss: 0, draw: 1, win: 2 }, mine1 = ({ win: 'loss', loss: 'win', draw: 'draw' })[tb1.cat];
        mistake = rank[mine1] < rank[tb0.cat]; tbDone = true;
        if (mistake) { const W = { win: 100, draw: 50, loss: 0 }; w0 = W[tb0.cat]; w1 = W[mine1]; drop = w0 - w1; }
        tbNote = mistake ? `Endgame tablebase (perfect play): before your move this was ${TB.word(tb0.cat)}. After ${san} it is ${TB.word(mine1)}.` : '';
      }
    }
    // a quick search can be wrong when the verdict is close: look again, deeper, before calling it a mistake.
    // A clear blunder (a big drop to a bad position) needs no second look.
    if (mistake && !tbDone && !(drop >= 30 && w1 <= 50)) {
      say('Checking your move…', '');
      try {
        const [m2, r2] = await Promise.all([engine.search(before, { nodes: engine.budget('recheck'), multipv: 2 }), engine.search(after, { nodes: engine.budget('recheck'), multipv: 1 })]);
        if (gone()) return;
        if (m2.l.length && r2.l.length) {
          mine = m2; reply = { ...reply, l: [r2.l[0], ...reply.l.slice(1)] };
          w0 = winFor(mine.l[0], color); w1 = winFor(r2.l[0], color); drop = w0 - w1;
          mistake = drop >= 8 && !(w0 > 97 && w1 > 90) && w0 >= 5 && !helped && uci !== mine.l[0].pv[0];
          setBar(mine.l[0]);
        }
      } catch (e) { /* keep the quick verdict */ }
      if (gone()) return;
      if (!mistake) say('', '');
    }
    if (!mistake && goal && goal.type === 'promote' && uci.length === 5 && w1 >= 85) {
      hist.push({ fen: after, uci }); movesText(); setBar(reply.l[0]); busy = false;
      finish(true, 'A new queen, and the win is safe. Well played!'); return;
    }
    if (!mistake) {
      lastPair = { before, uci, san, mine, reply };
      $('#help').innerHTML = '';
      say(uci === mine.l[0].pv[0] && mine.l.length > 1 && w0 - winFor(mine.l[1], color) >= 15 ? 'Only move, well found.' : '', 'ok');
      hist.push({ fen: after, uci });
      setBar(reply.l[0]);
      busy = false;
      return engineMove(reply, after);
    }
    tries++; sfx.bad();
    // the bar shows where your move leaves you, so it matches the message
    $('#evw').style.width = Math.round(w1) + '%'; $('#evt').textContent = `${Math.round(w1)}% after ${san}`;
    const mini = { startFen: before, color, san: [san], uci: [uci], clk: [], tc: '0', ev: [mine, { b: reply.l[0].pv[0], l: [reply.l[0]] }] };
    const ev = classifyGame(mini).events[0];
    const x = ev ? explain(mini, ev) : null;
    const bestSan = uciToSan(before, mine.l[0].pv[0]);
    let why;
    if (tries === 1) {
      // explain why it fails, without giving away the better move
      why = x ? lessBest(x, bestSan) : [];
      if (!why.length || (ev && ev.kind === 'missed')) why = ['There is something much stronger here.', 'Before moving, list every check, capture and threat, for you and for him.'];
      say(`${dropLine(san, w0, w1)} Watch why on the board.`, 'bad');
    } else {
      helped = true;
      why = x ? x.lines : [];
      say(`Engine help: the best move is ${bestSan}. First, watch why ${san} fails.`, 'ok');
    }
    const showPunish = !(tries === 1 && ev && ev.kind === 'missed');
    // show his line up to the point where the material is really lost (it can be 6 or 8 moves deep), not just 4 moves
    const fullPv = reply.l[0].pv || [], nx = narrate(after, fullPv, color, 16, takenOf(before, uci));
    const pv = fullPv.slice(0, nx.loss >= 1 && nx.end >= 0 ? Math.min(12, Math.max(4, nx.end + 2)) : 4);
    let betterWhy = [];
    if (tries >= 2) betterWhy = explainBetter({ fenBefore: before, best: mine.l[0].pv[0], betterLine: mine.l[0].pv, betterEval: mine.l[0], me: color, afterBadLine: reply.l[0], punishFirst: pv[0], punishSan: pv[0] ? uciToSan(after, pv[0]) : '', fenAfterBad: after });
    if (goal && goal.hint && tries === 1) why = [...why.filter(l => !/much stronger|list every check/.test(l)), ['Remember:', goal.hint]];
    if (tbNote) why = [tbNote, ...why];
    { const hm = +(after.split(' ')[4] || 0);
      if (hm >= 60 && w0 >= 90 && w1 > 30 && w1 < 70) why = [`This is the 50-move rule. There has been no capture and no pawn move for ${Math.floor(hm / 2)} moves, so after ${Math.ceil((100 - hm) / 2)} more the game is a draw. ${san} doesn't win anything in time.`, 'With few moves left, look for the fastest way to win material: checks that end in a capture, like a skewer or a fork.']; }
    $('#help').innerHTML = `<div class="helpbox ${tries === 1 ? 'warn' : ''}"><p><b>Why ${esc(san)} doesn't work</b></p>${why.map(sentences).join('')}
      ${showPunish ? '<div id="demoBad"></div>' : ''}</div>
      ${tries >= 2 ? `<div class="helpbox"><p><b>Why ${esc(bestSan)} works</b></p>${betterWhy.map(l => `<p>${esc(l)}</p>`).join('')}<div id="demoGood"></div></div>` : ''}
      <div class="row"><button type="button" id="tryagain">${tries >= 2 ? 'Back to the position' : 'Try another move'}</button></div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    board.disable();
    const drawBad = showPunish ? boardDemo($('#demoBad'), { start: after, moves: pv, me: color, firstLast: uci }) : null;
    if (tries >= 2) boardDemo($('#demoGood'), { start: before, moves: mine.l[0].pv.slice(0, 4), me: color, firstLast: hist[hist.length - 1].uci });
    if (drawBad) await drawBad(0);
    $('#tryagain').onclick = async () => {
      for (const d of $('#help').querySelectorAll('#demoBad,#demoGood')) d.remove();
      $('#tryagain').closest('.row').remove();
      await board.set(before, false); board.lastMove(hist[hist.length - 1].uci); setBar(mine.l[0]);
      if (tries >= 2) board.arrow(mine.l[0].pv[0], 'good');
      say(tries >= 2 ? `Play ${bestSan}, or any move you like.` : 'Your move.', tries >= 2 ? 'ok' : '');
      board.enable(color);
    };
    busy = false;
  };
  const resume = async () => {
    $('#help').innerHTML = ''; say(''); ended = false; anaReg(); // (after Keep playing too: the verdict had its own)
    const top = hist[hist.length - 1];
    if (new Chess(top.fen).isGameOver()) { await board.set(top.fen, false); board.lastMove(top.uci); movesText(); over(top.fen); board.disable(); return; }
    if (new Chess(top.fen).turn() !== color) {
      busy = true; await board.set(top.fen, false); board.lastMove(top.uci);
      const r = await engine.search(top.fen, { nodes: 120000, multipv: levelMpv(lvk()) });
      if (gone()) return;
      busy = false; return engineMove(r, top.fen);
    }
    await yourTurn();
  };
  if ($('#undo')) $('#undo').onclick = async () => {
    if (busy || hist.length < 2) return;
    const lost = explainOnReturn; explainOnReturn = null;
    $('#undo').textContent = 'Retry last move'; $('#undo').classList.add('alt');
    hist.pop();
    while (hist.length > 1 && new Chess(hist[hist.length - 1].fen).turn() !== color) hist.pop();
    await resume();
    if (lost && hist[hist.length - 1].fen === lost.before) {
      const mini = { startFen: lost.before, color, san: [lost.san], uci: [lost.uci], clk: [], tc: '0', ev: [lost.mine, { b: lost.reply.l[0].pv[0], l: [lost.reply.l[0]] }] };
      const ev = classifyGame(mini).events[0];
      const x = ev ? explain(mini, ev) : null;
      const bestSan = uciToSan(lost.before, lost.mine.l[0].pv[0]);
      let why = x ? lessBest(x, bestSan) : [];
      if (!why.length) why = ['From here the advantage drained away move by move. Look for the most forcing, active plan.'];
      $('#help').innerHTML = `<div class="helpbox warn"><p><b>Back before ${esc(lost.san)}</b></p>${why.map(l => `<p>${esc(l)}</p>`).join('')}<p><b>Find a better move.</b> Miss again and the engine shows you the best one.</p></div>`;
      tries = 1;
    }
  };
  if ($('#restart')) $('#restart').onclick = async () => { if (busy) return; goal = goal0; hold = null; holdLog = []; hist.length = 1; await resume(); };
  $('#exit').onclick = () => { if (exam) { if (busy || examDone || !mine) return; return examEnd('stop'); } exited = true; board.onMove = null; board.disable(); onExit(judged); };
  // (the sentence apart from the browser's error, so the sentence has its Hebrew and the error stays as it came)
  engine.start().then(() => { if (!exited && $('#msg')) return resume(); }).catch(err => { const m = $('#msg'); if (!m) return; m.className = 'msg bad'; m.innerHTML = `<span>The engine could not start:</span> <span data-notr>${esc(err.message)}</span>`; });
}

/* ---- train hub ---- */
// Train: six groups; each opens a short list. Rows that have nothing in them are hidden.
function trainGroups() {
  const dl = daily(), P = puzState(), C = S.meta.calc, bcDueN = bcDueCount();
  const v = topVillain(), dueZ = dueItems('puz').length;
  const dueP = dueItems('pos').length + (hasPositionCandidate() ? Math.max(0, 5 - dl.newPos) : 0);
  const rq = refuteQueue(10).length, rDue = dueItems('ref').length;
  const conv = convertCandidates().length, boss = todaysBoss();
  const rushBest = S.meta.rush ? Math.max(S.meta.rush.r3 || 0, S.meta.rush.r5 || 0, S.meta.rush.surv || 0) : 0;
  return [
    { k: 'tactics', name: 'Tactics', icon: 'target', status: `Puzzle rating ${P.rating}`, rows: [
      { act: 'mix', icon: 'puzzle', t: 'Puzzles', sub: 'Any pattern, like a real game', right: `${P.rating}` },
      { href: '#slow', icon: 'eye', t: '5 slow puzzles', sub: 'No clock, no rush', right: slowStatus(S.meta, localDate()).waiting ? '' : 'Done' },
      v && { act: 'vil', icon: 'fire', t: 'Weak-spot puzzles', sub: v.name, right: '20' },
      { href: '#patterns', icon: 'layers', t: 'One pattern', sub: 'Forks, pins, mates…' },
      { href: '#rush', icon: 'bolt', t: 'Puzzle Rush', sub: '3 min, 5 min or Survival', right: rushBest ? `Best ${rushBest}` : '' },
      dueZ && { act: 'rev', icon: 'repeat', t: 'Puzzles you missed', sub: 'Back on schedule', right: `${dueZ} due` },
    ] },
    { k: 'calc', name: 'Calculation', icon: 'eye', status: `Rating ${C.rating}`, rows: [
      { act: 'calc', icon: 'eye', t: 'Long lines', sub: 'Enter the whole line, then check', right: `${C.rating}` },
      // a lesson row says it is the lesson: "Count the swap" is also the name of its drill (UX review 2026-12-17)
      { href: '#lesson-bcheck', icon: 'book', t: T.lessonRow, sub: T.lessonSub, right: lessonItem(LESSONS.find(L => L.id === 'bcheck') || {}) ? '' : 'New' },
      S.games.length && { href: '#rcdrill', icon: 'shield', t: RCT.drill, sub: RCT.rowSub, right: RCD.dueCount() ? `${RCD.dueCount()} due` : '' },
      S.games.length && { href: '#bcdrill', icon: 'shield', t: T.drillA, sub: T.drillAsub, right: bcDueN ? `${bcDueN} due` : `${drillState().rating}` },
      { href: '#lesson-histhreats', icon: 'book', t: TT.lessonRow, sub: TT.lessonIdea, right: lessonItem(LESSONS.find(L => L.id === 'histhreats') || {}) ? '' : 'New' },
      S.games.length && { href: '#thrdrill', icon: 'eye', t: TT.drill, sub: TT.sub, right: thrDueCount() ? `${thrDueCount()} due` : `${thrState().rating}` },
      { href: '#lesson-swap', icon: 'book', t: ST.lessonRow, sub: ST.lessonSub, right: lessonItem(LESSONS.find(L => L.id === 'swap') || {}) ? '' : 'New' },
      S.games.length && { href: '#swapdrill', icon: 'layers', t: ST.drillC, sub: ST.drillCsub, right: swapDueCount() ? `${swapDueCount()} due` : `${swapState().rating}` },
      { href: '#bforce', icon: 'search', t: T.drillB, sub: T.drillBsub },
      { href: '#blind', icon: 'spark', t: 'Blindfold', sub: `Moves in your head · level ${S.meta.blindLevel || 1}` },
      { href: '#vision', icon: 'search', t: 'Board vision', sub: 'One-minute drills' },
    ] },
    { k: 'see', name: BT.group, icon: 'spark', status: BT.levels(BL.DRILLS.map(k => BL.seeState(S.meta).d[k].lvl)), rows: [
      ...BL.DRILLS.concat('gm').map(k => ({ href: `#see-${k}`, icon: k === 'gm' ? 'board' : 'eye', t: BT.names[k], sub: BT.subs[k], right: k === 'gm' ? (BL.seeState(S.meta).game.played ? BT.best(BL.seeState(S.meta).game.best) : '') : BT.level(BL.seeState(S.meta).d[k].lvl) })),
      { act: 'seeplan', icon: 'sun', t: BT.planRow, sub: BL.seeState(S.meta).plan ? BT.planOn : BT.planOff, right: BL.seeState(S.meta).plan ? 'On' : 'Off' },
    ] },
    { k: 'mine', name: 'My games', icon: 'history', status: dueP ? `${dueP} positions due` : S.games.length ? `${S.games.length} games` : noOnline() ? 'No games yet' : 'Import games first', rows: [
      S.games.length && { href: '#deck', icon: 'repeat', t: 'Missed positions', sub: 'Find the better move', right: dueP ? `${dueP} due` : '' },
      rq && { href: '#refute', icon: 'reply', t: 'Find his reply', sub: 'Your blunders, from his side', right: rDue ? `${rDue} due` : '' },
      S.games.length && { href: '#pundrill', icon: 'target', t: CT.drillD, sub: CT.drillDsub, right: punDueCount() ? `${punDueCount()} due` : `${punState().rating}` },
      conv && { href: '#convert', icon: 'crown', t: CT.holdTile, sub: CT.convertSub, right: `${(S.meta.converted || []).length}/${conv}` },
      boss && { href: '#boss', icon: 'fire', t: 'Boss of the day', sub: `vs ${boss.g.opp}`, right: dl.bossDone ? 'Done' : '' },
      S.games.length && { href: '#warmup', icon: 'sun', t: 'Warm-up', sub: 'Before a rated game · 3 min' },
      !S.games.length && { href: '#import', icon: 'history', t: 'Import your games', sub: noOnline() ? 'Only if you play online' : 'Everything here starts from them' },
    ] },
    { k: 'play', name: 'Play', icon: 'board', status: `Coach ${coachStrength()}`, rows: [
      { href: '#play', icon: 'swords', t: 'Play the coach', sub: `Engine ${coachStrength()}` },
      { href: '#person', icon: 'swords', t: PBT.title, sub: PBT.rowSub },
      { href: '#analysis', icon: 'search', t: 'Analysis board', sub: 'Move freely, the coach explains' },
    ] },
  ].map(g => ({ ...g, rows: g.rows.filter(Boolean) }));
}
const trRow = (x, color) => {
  const inner = `${ic(x.icon, color)}<span><b>${esc(x.t)}</b><br><small>${esc(x.sub)}</small></span>${x.right ? `<span class="tag">${esc(x.right)}</span>` : ''}`;
  return x.href ? `<a class="item" href="${x.href}">${inner}</a>` : `<button type="button" class="item" data-act="${x.act}">${inner}</button>`;
};
function trainAct(act) {
  const v = topVillain();
  if (act === 'mix') drill({ title: 'Puzzles', themes: null, n: 20, showTheme: false });
  if (act === 'vil' && v) drill({ title: v.name, themes: PZ.VILLAIN_THEMES[v.k], n: 20, showTheme: false });
  if (act === 'rev') drill({ title: 'Puzzles you missed', review: true, showTheme: false });
  if (act === 'calc') calcSession(5);
  if (act === 'seeplan') { const st = BL.seeState(S.meta); S.meta.see = { ...st, plan: !st.plan }; saveMeta(); vGroup('see'); }
}
// Learn (the tab; its address stays #train) and its pages (docs/specs/2026-12-22-ui-plan.md, step 5; js/learnui.js)
const PUZZLE_GROUPS = ['tactics', 'calc', 'see', 'mine'];
const subHead = (href, label, title, area, icon = '', status = '') => `<div class="pagehead sub" data-area="${area}"><a class="back" href="${href}" aria-label="${label}"><svg class="ico" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></a>${icon}<div><h1>${esc(title)}</h1>${status ? `<small class="soft">${esc(status)}</small>` : ''}</div></div>`;
// a folded group stays as he left it while the app is open
const foldOpen = (k, d) => (S.folds && k in S.folds ? S.folds[k] : !!d);
const wireFolds = () => { for (const d of view.querySelectorAll('details.p5fold')) d.querySelector(':scope > summary').addEventListener('click', () => { (S.folds ||= {})[d.dataset.k] = !d.open; }); };
const wireBackTo = home => { const b = view.querySelector('.t2back'); if (b) b.onclick = () => (S.navDepth > 0 ? history.back() : go(home)); };
const wireMain = fn => { const b = view.querySelector('#p5go'); if (b && fn) b.onclick = fn; };
const underLearn = o => { view.innerHTML = LU.subHtml({ backLabel: trNow('Back to Learn'), ...o }); wireBackTo('train'); wireFolds(); };
function vTrain() {
  const { X } = dayState(), n = LU.nextLearn(X.input());
  view.innerHTML = LU.learnHtml({ next: n && { label: n.label, why: n.why }, profileLabel: trNow('Profile'), rows: [
    { href: '#puzzles', t: 'Puzzles', sub: `Puzzle rating ${puzState().rating}` },
    { href: '#structure', t: 'Structures', sub: `${structNow().done} of ${SW.DAYS} done` },
    { href: '#endgames', t: 'Endgames', sub: `${ENDGAMES.filter(egItem).length} of ${ENDGAMES.length} lessons` },
    { href: '#lessons', t: 'Lessons', sub: `${LESSONS.filter(lessonItem).length} of ${LESSONS.length} done` },
  ] });
  wireMain(n && (() => dayAct(n, X)));
}
// Puzzles: the day's puzzle item when it is next, else puzzles; the drills in four folded groups (open: the one an old #tr- address asks for)
function vPuzzles(open = '') {
  const G = trainGroups(), { X } = dayState(), n = LU.nextLearn(X.input()), mine = n && (n.part === 'warm' || n.part === 'tactics') ? n : null;
  const folds = PUZZLE_GROUPS.map(k => G.find(g => g.k === k)).map(g => LU.foldHtml({ k: g.k, title: g.name, side: g.status, open: g.k === open || foldOpen(g.k, !open && g.k === 'tactics'), body: GU.listHtml(g.rows.map(LU.plainRow)) })).join('');
  underLearn({ page: 'puzzles', title: 'Puzzles', main: mine ? { label: mine.label, why: LU.reason(mine.why) } : { label: 'Start puzzles' }, body: folds });
  wireMain(mine ? () => dayAct(mine, X) : () => trainAct('mix'));
  for (const b of view.querySelectorAll('[data-act]')) b.onclick = () => trainAct(b.dataset.act);
}
// Profile > Extras: playing for practice, the boss, and the rest that was on Today or Train
function vExtras() {
  const boss = todaysBoss(), rows = [
    ...trainGroups().find(g => g.k === 'play').rows,
    boss && { href: '#boss', icon: 'fire', t: 'Boss of the day', sub: 'A game you had won. Win it now.', right: daily().bossDone ? 'Done' : '' },
    { href: '#rush', icon: 'bolt', t: 'Puzzle Rush', sub: '3 min, 5 min or Survival' },
    { href: '#vision', icon: 'search', t: 'Board vision', sub: 'One-minute drills' },
    { href: '#blind', icon: 'spark', t: 'Blindfold', sub: `Moves in your head · level ${S.meta.blindLevel || 1}` },
    S.games.length && { href: '#roast', icon: 'history', t: 'Weekly roast', sub: 'Your week, move by move' },
    { href: '#trophies', icon: 'crown', t: 'Trophy wall', sub: 'Only-moves you found in real games', right: `${bestTrophies(999).length}` },
    S.games.length && { href: '#warmup', icon: 'sun', t: 'Warm-up', sub: 'Before a rated game · 3 min' },
    { href: '#import', icon: 'history', t: 'Import games', sub: noOnline() ? 'Only if you play online' : 'Play on Chess.com, then import them here.' },
  ].filter(Boolean);
  view.innerHTML = `${subHead('#me', 'Back to Profile', 'Extras', 'play')}
  <div class="list">${rows.map(x => trRow(x, GC.play)).join('')}</div>`;
}
// the addresses of the groups Train had: each lands on the page that holds its rows
function vGroup(k) {
  if (PUZZLE_GROUPS.includes(k)) return vPuzzles(k);
  if (k === 'play') return vExtras();
  if (k === 'endgames') return vEndgames();
  if (k === 'lessons') return vLessons();
  go('train');
}
// Openings (docs/specs/2026-12-22-ui-plan.md, step 4): one row per opening, one button for the next thing to do; the pages: js/openui.js
// what switching a tree costs (learning review 2026-12-17, finding 3): when it started, its moves known, and the days its new moves take
// at the daily limit (10 a day for a tree under 30 days old)
function treeCost(T) {
  const reg = regOf(T), m = cardsOf(T), total = reg.cards.size; let known = 0; for (const id of reg.cards.keys()) if (m[id]) known++;
  const st = treeStart(T), cap = PL.treeNewCap({ limit: dayLimit(), ageDays: treeAge(T) }), days = cap > 0 ? Math.ceil((total - known) / cap) : 0;
  return [!st ? `${total} moves` : `${known} of ${total} moves`, days ? (!st ? `about ${days} days to learn` : `about ${days} days left`) : ''].filter(Boolean);
}
const sumOf = (list, f) => list.reduce((a, x) => a + f(x), 0);
// the trees one page shows together: the Open Sicilian is a chapter of White (its key, routes and card ids are unchanged)
const joinedTrees = T => (T === TREES.white && !TREES.najdorf.off ? [T, TREES.najdorf] : [T]);
// the trees with a line to learn, those with a line his games asked for first (Today's plan and the Openings pages)
const learnableTrees = TS => {
  const flagged = new Set(S.meta.learnFirst || []), asked = t => (t.P.some(P => flagged.has(P.id) && !pieceItem(P)) ? 1 : 0);
  return TS.filter(t => !t.prep && treeNext(t)).sort((a, b) => asked(b) - asked(a));
};
const openStep = (TS, due, parked) => openingStep({ due, learnable: learnableTrees(TS), block: learnBlock, parked, newMoves: daily().newMoves || 0, left: t => treeBudget(t).left });
const treeCrest = T => { const id = PICS.crestOf(T); return id ? PICS.img('crest', id, { size: 44, lang: getLang(), cls: 'crest' }) : ''; };
// which "More" rows and chapters are open, so a page drawn again (background work, a switch) keeps them
const opOpen = () => (S.opOpen ||= new Set());
function keepOpen(key) {
  for (const d of view.querySelectorAll('.t2.op details[data-ch], .t2.op details#opmore, .t2.op details#opaway')) d.addEventListener('toggle', () => { const k = `${key}:${d.dataset.ch || (d.id === 'opaway' ? 'away' : 'more')}`; if (d.open) opOpen().add(k); else opOpen().delete(k); });
}
const repSwitchHtml = () => {
  const rm = SR.useStarter(S.meta), own = SR.hasOwn(S.meta);
  return `<section id="repmode"><h3>Your repertoire</h3><div class="opts two">${[['starter', 'Starter', 'Simple, solid lines for 800 to 1400'], ['own', 'My own', own ? 'The trees made for you' : 'None yet']].map(([k, t, sub]) => `<button type="button" class="opt ${(k === 'starter') === rm ? 'on' : ''}" data-rm="${k}" aria-pressed="${(k === 'starter') === rm}" ${k === 'own' && !own ? 'disabled' : ''}><b>${t}</b><span>${sub}</span></button>`).join('')}</div>
    <p class="note" style="margin-top:8px">${rm ? 'The starter repertoire: a few simple openings, every move checked by the engine. Your own trees and their progress are kept when you switch.' : 'Your own trees. Switch to the starter repertoire any time: your progress stays.'}</p></section>`;
};
const planSwitch = (on, attr) => `<button type="button" class="item nochev sw" ${attr} role="switch" aria-checked="${on}"><span class="optext"><b>In your daily plan</b><small>${on ? 'Its moves are in Today\'s plan.' : 'Off: not in Today\'s plan.'}</small></span><span class="switch"><i></i></span></button>`;
// the Alapin, switched off or back on (applyRep): his progress in it, the switch, and its lines
const alapinHtml = () => {
  const al = TREES.white.alapin; if (!al || TREES.white.off) return '';
  const on = !!S.meta.alapinOn, r = rememberedIn([TREES.white], al);
  return `<section id="alapin"><div class="list"><a class="item" href="#white"><span class="optext"><b>The Alapin (2.c3)</b><small><span>${rememberText(r.n, r.total, r.more)}</span></small></span><span class="tag">${on ? 'On' : 'Off'}</span></a>
    ${planSwitch(on, 'id="alapinsw"')}</div><p class="note">${on ? 'Its lines are with your White lines again.' : 'The Open Sicilian takes its place. Its lines and your progress are saved.'}</p></section>`;
};
function vOpenings() {
  if (!hasRep()) return vNoRep();
  const white = !TREES.white.off, preps = prepTrees(); // (a prep tree: one game, one opponent; none today)
  const rows = allTrees().filter(T => !(white && T === TREES.najdorf)).map(T => {
    const js = joinedTrees(T), r = rememberedIn(js);
    return { route: T.route, key: T.key, crest: treeCrest(T), name: T.name, role: /^Your answer to /.test(T.sub) ? T.sub : '', due: sumOf(js, t => treeDue(t).length), learned: r.n, more: r.more, total: r.total };
  });
  const coming = prepsToday().map(p => { const R = prepReady(p), d = prepDaysLeft(p); return { id: p.id, name: p.name, head: PT.head(R.n, R.all.pct), when: d === 0 ? PT.gameToday : d === 1 ? PT.gameTomorrow : PT.daysLeft(d) }; });
  const asked = PR.askable(prepsAll(), localDate())[0];   // one question at a time
  const ask = asked ? { id: asked.id, name: asked.name, date: shortDateL(new Date(asked.date + 'T12:00').getTime()) } : null;
  const away = prepsAll().filter(PR.isAway).map(p => ({ id: p.id, name: p.name }));
  const step = openStep(planTrees(), allDueN(), !!TREES.white.parked), next = step.kind === 'learn' ? treeNext(step.tree) : null;
  const main = step.kind === 'review' ? { id: 'opgo', label: reviewLabel(step.n) } : next ? { id: 'opgo', label: 'Learn the next line' } : null;
  const reason = step.kind === 'review' ? textReason('Each one comes as a position on the board. Play your move from memory.') : next ? nextReason(next.name, step.tree.name) : textReason(step.kind === 'blocked' ? step.why : 'Nothing to review today.');
  const X = preps.length ? dayState().X : null, plines = X ? [X.prepNote, X.prepFull].filter(Boolean) : [];
  const more = `${repSwitchHtml()}${alapinHtml()}
    ${resetRow(allTrees())}
    ${preps.length ? `<div class="list" id="prepcards">${preps.map(T => `<div data-prep="${T.key}"><a class="item" href="#${T.route}"><span class="optext"><b>${esc(T.name)}</b></span></a>${planSwitch(prepOn(T), `data-prep="${T.key}"`)}</div>`).join('')}</div>` : ''}
    <div class="list">${trRow({ href: '#spar', icon: 'swords', t: SPT.title, sub: SPT.entrySub }, GC.openings)}${trRow({ href: '#surprise', icon: 'spark', t: 'Opening surprises', sub: 'Moves outside your lines' }, GC.openings)}</div>`;
  view.innerHTML = openingsHtml({ profileLabel: trNow('Profile'), notices: resetNotice(allTrees()) + plines.map(t => `<p class="note pnote">${esc(t)}</p>`).join(''), ask, away, awayOpen: opOpen().has('tab:away'), rows, preps: coming, main, reason, more, moreOpen: opOpen().has('tab:more') });
  keepOpen('tab');
  if ($('#opreset')) $('#opreset').onclick = () => resetSheet(allTrees().map(T => T.key));
  if ($('#opundo')) $('#opundo').onclick = () => bringBack(S.opJust.keys);
  if ($('#opgo')) $('#opgo').onclick = () => (next ? startLearn(next) : reviewMoves());
  for (const b of view.querySelectorAll('[data-ans]')) b.onclick = () => { prepAnswer(asked.id, b.dataset.ans); vOpenings(); };
  for (const b of view.querySelectorAll('[data-back]')) b.onclick = () => { prepAnswer(b.dataset.back, 'keep'); vOpenings(); };
  const redraw = () => { saveMeta(); applyRep(); for (const x of Object.keys(reachCache)) delete reachCache[x]; ensureCards(); vOpenings(); };
  for (const b of view.querySelectorAll('[data-rm]')) b.onclick = () => {
    const k = b.dataset.rm; if (b.disabled || (k === 'starter') === SR.useStarter(S.meta)) return;
    S.meta.repMode = k; S.opOpen = new Set(['tab:more']); redraw(); // (the other repertoire's pages start with their chapters closed)
  };
  if ($('#alapinsw')) $('#alapinsw').onclick = () => { if (S.meta.alapinOn) delete S.meta.alapinOn; else S.meta.alapinOn = true; redraw(); };
  for (const b of view.querySelectorAll('button.sw[data-prep]')) b.onclick = () => {
    const off = (S.meta.prepOff ||= {}), k = b.dataset.prep;
    if (off[k]) delete off[k]; else off[k] = true;
    saveMeta(); vOpenings();
  };
}
/* ---- opponent scout: his online games against your trees ---- */
const scoutCache = new Map();
const lineText = (sans, from = 0) => sans.map((m, i) => { const p = from + i; return (p % 2 === 0 ? `${p / 2 + 1}.` : i === 0 ? `${(p - 1) / 2 + 1}...` : '') + m; }).join(' ');
// Follow the most likely game: your tree's move when it's your turn, his most played move when it's his.
function scoutWalk(A, T, first = []) {
  const idx = treeIndex(T), c = new Chess(), steps = [];
  for (const m of first) { const ch = SC.choices(A, c).find(x => x.san === m); steps.push({ san: m, me: false, n: ch ? ch.n : 0, tot: ch ? Math.round(ch.n / ch.share) : 0, alts: [] }); c.move(m); }
  let stop = { kind: 'nodata' }, lastP = null;
  for (let ply = first.length; ply < 40; ply++) {
    const e = idx.get(SC.posKey(c));
    if (c.turn() === T.side) {
      if (!e || !e.next.size) { stop = { kind: 'end', P: (e && e.ends[0]) || lastP }; break; }
      const m = [...e.next][0]; lastP = e.teach.find(p => p.moves.split(' ').includes(m)) || e.teach[0] || lastP;
      steps.push({ san: m, me: true, P: lastP }); c.move(m); continue;
    }
    const ch = SC.choices(A, c);
    if (!ch.length || ch[0].n < 2) { stop = { kind: 'nodata', P: lastP }; break; }
    const inTree = san => { const d = new Chess(c.fen()); d.move(san); return idx.has(SC.posKey(d)) && idx.get(SC.posKey(d)).next.size > 0; };
    const top = ch[0], tot = ch.reduce((s, x) => s + x.n, 0);
    const alts = ch.slice(1).filter(x => x.n >= 2 && x.share >= 0.15).slice(0, 2).map(x => ({ ...x, inTree: inTree(x.san) }));
    const fen = c.fen();
    steps.push({ san: top.san, me: false, n: top.n, tot, alts });
    c.move(top.san);
    if (!idx.has(SC.posKey(c))) { stop = { kind: 'leaves', fen: c.fen(), before: fen, san: top.san, n: top.n, tot, P: lastP }; break; }
  }
  return { steps, stop, fen: c.fen() };
}
function scoutBlock(A, T, title, first, site, user) {
  const W = scoutWalk(A, T, first);
  const chips = W.steps.map((s, i) => {
    const lbl = lineText([s.san], i);
    if (s.me) return `<span class="sc-m">${esc(lbl)}</span>`;
    const alt = s.alts.length ? `<small class="soft"> (also ${s.alts.map(a => `${esc(a.san)} ${Math.round(a.share * 100)}%${a.inTree ? '' : ' · new for you'}`).join(', ')})</small>` : '';
    return `<span class="sc-h"><b>${esc(lbl)}</b> <small>${s.n}/${s.tot}</small>${alt}</span>`;
  }).join(' ');
  const P = W.stop.P, learned = P && pieceItem(P);
  const L = W.steps.length;
  const verdict = W.stop.kind === 'leaves'
    ? `<p><span>At move ${Math.floor((L - 1) / 2) + 1} he plays</span> <b data-notr>${esc(W.stop.san)}</b> <span>(${W.stop.n} of ${W.stop.tot} games).</span> <b>That's not in your lines yet.</b></p><div class="row"><button type="button" class="alt" data-an="${esc(W.stop.fen)}" data-color="${T.side}">Find the best answer</button></div>`
    : W.stop.kind === 'end' ? `<p>He follows your lines to the end of your preparation. You know more here than he does.</p>`
    : `<p>After this he has played different moves every time, so you are on your own from here. Your lines cover this far.</p>`;
  return moreHtml(`<p class="sc-line">${chips || '<span class="soft">No games yet.</span>'}</p>${verdict}
    ${P ? `<div class="list"><a class="item" href="#${treeOf(P).line}-${P.id}"><span class="optext"><b>${esc(P.name)}</b><small>${learned ? 'Learned: practise it once more' : 'Your line here: learn it'}</small></span></a></div>` : ''}`, { id: '', cls: 'opmore opblock', summary: title });
}
// Next opponent (#scout, #prep): type his name or pick a saved one; #scout-<site>-<user>: what he plays, then "which colour" makes the prep,
// whose page (vPrep) has his likely lines and one button to practise them
function savedOpponents() {
  const preps = prepsAll().map(p => {
    const R = prepReady(p), d = prepDaysLeft(p);
    return { href: 'prep-' + p.id, name: p.name, facts: [PT.head(R.n, R.all.pct), PR.isAway(p) ? PT.awayFact : p.date ? (d === 0 ? PT.gameToday : d === 1 ? PT.gameTomorrow : d > 1 ? PT.daysLeft(d) : PT.gamePast) : ''], away: PR.isAway(p) };
  }).sort((a, b) => a.away - b.away);
  const made = new Set(prepsAll().filter(p => p.user).map(p => scoutKey(p.site, p.user)));
  const seen = (S.meta.scouts || []).filter(x => !made.has(scoutKey(x.site, x.user))).slice(0, 8)
    .map(x => ({ href: `scout-${x.site}-${x.user}`, name: x.user, facts: ['Scouted before', x.site === 'lichess' ? 'Lichess' : 'Chess.com', x.note || ''] }));
  return [...preps, ...seen];
}
async function vScout(site, ...rest) {
  if (!hasRep()) return vNoRep();
  const user = rest.join('-');
  S.meta.scouts = S.meta.scouts || [];
  const form = findHimHtml({ site: site === 'lichess' ? 'lichess' : 'chesscom', user, userLabel: trNow('Username'), siteLabel: trNow('Site') });
  view.innerHTML = opponentHtml(`<div id="scform">${form}</div><div id="scout"></div>
    ${user ? '' : savedHtml(savedOpponents()) + prepByOpeningHtml()}<p class="note">Only use usernames people share with you or show on their own profile.</p>`, { title: 'Next opponent', backLabel: trNow('Back to Openings') });
  wireBackTo(user ? 'scout' : 'openings');
  if (!user) prepByOpeningWire();
  let pick = site === 'lichess' ? 'lichess' : 'chesscom';
  for (const b of view.querySelectorAll('[data-site]')) b.onclick = () => { pick = b.dataset.site; for (const o of view.querySelectorAll('[data-site]')) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); } };
  const goScout = () => { const u = $('#scu').value.trim().replace(/^@/, ''); if (!/^[A-Za-z0-9_-]{2,30}$/.test(u)) { $('#scmsg').className = 'msg bad'; $('#scmsg').textContent = 'Type a username: letters, numbers, - and _ only.'; return; } go(`scout-${pick}-${u}`); };
  $('#scgo').onclick = goScout; $('#scu').onkeydown = e => { if (e.key === 'Enter') goScout(); };
  if (!user) return;
  const out = $('#scout'), h0 = location.hash;
  out.innerHTML = `<p class="soft" id="scstep">Getting his games…</p>`;
  const key = pick + ':' + user.toLowerCase();
  let A = scoutCache.get(key);
  try {
    if (!A) {
      const games = await scoutGames(pick, user, t => { const el = $('#scstep'); if (el) el.textContent = t; });
      if (location.hash !== h0) return;
      if (!games.length) { out.innerHTML = `<p class="msg warn">No games found for ${esc(user)} (bullet and variants are left out).</p>`; return; }
      A = SC.analyze(games); scoutCache.set(key, A);
    }
  } catch (e) { if (location.hash === h0) out.innerHTML = `<p class="msg bad">${esc(e.message)}. Check the username and the site.</p>`; return; }
  if (location.hash !== h0) return;
  S.meta.scouts = [{ site: pick, user, at: Date.now() }, ...S.meta.scouts.filter(x => !(x.site === pick && x.user.toLowerCase() === user.toLowerCase()))].slice(0, 30); saveMeta();
  $('#scform').innerHTML = '';
  const start = new Chess(), firsts = SC.choices(A, start).filter(x => x.share >= 0.15).slice(0, 3);
  const sp = Object.entries(A.speeds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span>${v} ${esc(k)}</span>`).join('<i class="opdot" data-notr> · </i>');
  const mine = prepsAll().filter(p => p.user && scoutKey(p.site, p.user) === scoutKey(pick, user));
  const head = `<div class="opwho"><b>${nm(user)}</b><span class="tag">${pick === 'lichess' ? 'Lichess' : 'Chess.com'}${A.rating ? ' · ' + A.rating : ''}</span></div>
    <p class="soft"><span>${A.n} games</span><i class="opdot" data-notr> · </i>${sp}</p><p class="soft"><span>As White he scores ${A.scoreW ?? '–'}%, as Black ${A.scoreB ?? '–'}%.</span>${A.last ? ` <span>Last game</span> <bdi data-notr>${shortDateL(A.last * 1000)}</bdi>` : ''}</p>`;
  const kept = mine.length ? `<div class="list">${mine.slice(0, 1).map(p => `<a class="item oprow" id="opkept" href="#prep-${p.id}"><span class="optext"><b>Your saved lines for him</b><small>${esc(PT.head(prepReady(p).n, prepReady(p).all.pct))}</small></span></a>`).join('')}</div>` : '';
  const blocks = [];
  blocks.push(scoutBlock(A, slotBook('w'), 'When you have White', [], pick, user));
  for (const f of firsts) {
    const ts = activeTrees().filter(T => T.slot === (f.san === 'e4' ? 'e4' : 'd'));
    for (const T of ts) blocks.push(scoutBlock(A, T, `When you have Black: he plays 1.${f.san} (${Math.round(f.share * 100)}%)${ts.length > 1 ? ' · ' + T.name : ''}`, [f.san], pick, user));
  }
  if (!firsts.length) blocks.push(`<p class="soft">Not enough games with White to see a pattern.</p>`);
  const weak = A.weak.length ? moreHtml(`<p class="soft">Lines he played at least 3 times and scored 40% or less. Steer the game there if you can.</p><div class="list">${A.weak.map(w => `<div class="item nochev"><span><b>${esc(lineText(w.san))}</b><br><small>He was ${w.color === 'w' ? 'White' : 'Black'} · ${Math.round(w.pts / w.n * 100)}% in ${w.n} games</small></span></div>`).join('')}</div>`, { id: '', cls: 'opmore opblock', summary: 'Where he scores badly' }) : '';
  out.innerHTML = head + kept + prepForHtml() + `<div class="opblocks">${blocks.join('')}${weak}</div><a class="opelse" href="#scout">Scout someone else</a>`;
  prepForWire(pick, user);
  for (const b of out.querySelectorAll('[data-an]')) b.onclick = () => { S.analysisFen = b.dataset.an; S.analysisColor = b.dataset.color; S.analysisBack = location.hash.slice(1); go('analysis'); };
}

/* ---- prep for an opponent (docs/specs/2026-12-18-prep.md): his likely lines against your trees, your readiness, a drill, spars against his moves ---- */
// His games are kept per user for 24 h (no request meanwhile); offline the kept games are used however old. Only scout's own fetch, no new endpoint.
// They live in the store's device cache (IndexedDB, per profile) as one record { order, users }: the last 4 users, most recent first. Its order
// and its users are written together, so they always agree, and a failed write leaves the old record as it was.
const SCOUT_TTL = 864e5, SCOUT_KEEP = 4, SCOUT_C = 'scout1';
const scoutKey = (site, user) => `${site}:${user.toLowerCase()}`;
async function scoutKept(site, user) { const c = await store.cacheGet(SCOUT_C), x = c && c.users && c.users[scoutKey(site, user)]; return x && Array.isArray(x.games) ? x : null; }
// put (or, with games null, move to the front) one user's games; the oldest beyond 4 go
let scoutChain = Promise.resolve();
const scoutKeep = (site, user, games = null) => (scoutChain = scoutChain.then(async () => {
  const k = scoutKey(site, user), c = (await store.cacheGet(SCOUT_C)) || { order: [], users: {} };
  if (!games && !c.users[k]) return false;
  const order = [k, ...c.order.filter(x => x !== k && c.users[x])].slice(0, SCOUT_KEEP), users = {};
  for (const x of order) users[x] = x !== k ? c.users[x] : games ? { at: Date.now(), games: games.map(g => ({ color: g.color, score: g.score, san: g.san, speed: g.speed, end: g.end, hisElo: g.hisElo, oppElo: g.oppElo })) } : c.users[k];
  return store.cachePut(SCOUT_C, { order, users });
}).catch(() => false));
async function scoutGames(site, user, onStep) {
  const kept = await scoutKept(site, user);
  if (kept && Date.now() - kept.at < SCOUT_TTL) { scoutKeep(site, user); return kept.games; }
  try { const games = await SC.fetchGames(site, user, onStep); if (games.length) await scoutKeep(site, user, games); return games; }
  catch (e) { if (kept) { scoutKeep(site, user); return kept.games; } throw e; }
}
let OPLINES = null; // data/opening-lines.json, loaded when first needed
async function loadOpeningLines() { if (!OPLINES) OPLINES = (await (await fetch('./data/opening-lines.json')).json()).l; return OPLINES; }

// S.meta.preps: [{ id, mode: 'games' | 'opening', name, site, user, color, date, openings, at, dismissed, parts: [{ side, lines, gaps, book, style, habit, prepTree, n, slow, all, why }], wrong }]
const prepsAll = () => (S.meta.preps ||= []);
const prepById = id => prepsAll().find(p => p.id === id);
const prepsOpen = () => prepsAll().filter(p => !p.date || p.date >= localDate());
const prepsToday = () => PR.upcoming(prepsAll(), localDate());
// after the game day: the answer on Openings (or "Bring back"); 'away' hides the prep's surprises and deletes nothing
function prepAnswer(id, v) { const p = prepById(id); if (!p) return; PR.setAnswer(p, v, Date.now()); saveMeta(); }
const prepHides = x => !!x.off || !!(x.prep && PR.isAway(prepById(x.prep)));
// a put-away prep that leaves the list (deleted, or the oldest beyond 12) keeps its surprises put away
const prepGone = p => { if (PR.isAway(p)) for (const x of Object.values(S.deck)) if (x.prep === p.id && !x.off) { x.off = true; store.put('deck', x.id, x).catch(() => {}); } };
// the trees a prep walks: the repertoire and the prep trees that are switched on (planTrees: prepTrees() and prepOn, whatever their keys)
const oppTrees = () => planTrees();
const sideTrees = side => oppTrees().filter(T => T.side === side);
const treeByKey = k => oppTrees().find(T => T.key === k) || TREES[k];
const sanUcis = sans => { const c = new Chess(), out = []; for (const m of sans) { const mv = c.move(m); out.push(mv.from + mv.to + (mv.promotion || '')); } return out; };
const prepDaysLeft = p => (p.date ? CD.daysBetween(localDate(), p.date) : null);
const pct0 = (a, b) => (b ? Math.round(a / b * 100) : 0);
// his openings' lines and book (mode 'opening')
const prepOpenBook = (rows, prep, his) => { const ol = PR.openLinesFor(rows, prep.openings); return { ol, book: PR.linesBook(ol, his), style: PR.styleOf(ol, his) }; };

// Build a prep. games: his games (mode 'games'); rows: data/opening-lines.json's lines (mode 'opening').
function prepMake({ mode, name, site = null, user = null, color, date = null, openings = [], games = [], rows = null }) {
  const sides = color === 'both' ? ['w', 'b'] : [color];
  const parts = sides.map(side => {
    const his = side === 'w' ? 'b' : 'w', trees = sideTrees(side);
    let pick = null, book, style, ol = null;
    if (mode === 'games') { pick = PR.pickGames(games, his); book = PR.hisBook(pick.games); style = PR.styleFromGames(pick.games, his); }
    else ({ ol, book, style } = prepOpenBook(rows, { openings }, his));
    const r = PR.predict({ trees, side, book, style, games: mode === 'games', ...(mode === 'opening' ? { minN: 1, gapN: 1, blend: 0.3 } : {}), maxLines: color === 'both' ? 3 : PR.MAX_LINES });
    const usedPrep = trees.find(T => T.slot === 'prep' && r.lines.some(L => L.prepKeys.includes(T.key)));
    const mine = S.games.filter(g => g.color === side && g.san && g.san.length).slice(0, 200).map(g => ({ san: g.san, score: S.cls[g.id] ? S.cls[g.id].score : 0 }));
    const habit = usedPrep ? null : PR.habit({ games: mine, lines: r.lines, side, his: book });
    // his book at the positions the walk weighed (and his first answers to Or's habit), so Spar and the page work without his games
    const keep = {};
    const put = k => { const e = book.get(k); if (e && Object.keys(e.moves).length) keep[k] = { n: e.n, moves: Object.fromEntries(Object.entries(e.moves).map(([m, x]) => [m, x.n])) }; };
    for (const k of r.visited) put(k);
    if (habit) { const c = new Chess(); for (const m of habit.path) c.move(m); c.move(habit.usual); put(CD.posKey(c)); }
    // the reason in one line (mode 'opening'): the tree's first replies that are his opening's own moves
    let why = [];
    if (mode === 'opening') {
      const idx = PR.unionIndex(trees), firstHis = r.lines.length ? (() => { const c = new Chess(); for (const m of r.lines[0].san) { if (c.turn() === his && idx.get(CD.posKey(c)) && !book.get(CD.posKey(c))) return CD.posKey(c); c.move(m); } return null; })() : null;
      const e = firstHis && idx.get(firstHis);
      if (e) why = e.his.filter(m => (style.get(m) || 0) >= 1).sort((a, b) => style.get(b) - style.get(a)).slice(0, 2);
    }
    return {
      side, lines: r.lines.map(L => ({ san: L.san, p: L.p, end: L.end, trees: L.trees, prepKeys: L.prepKeys, prep: L.prep, reach: L.reach })),
      gaps: r.gaps.slice(0, 5).map(g => ({ path: g.path, san: g.san, share: g.share, n: g.n, pts: g.pts, fen: g.fen, replies: g.replies })),
      book: keep, style: mode === 'opening' ? Object.fromEntries([...style].filter(([, v]) => v >= 0.05)) : null,
      habit, prepTree: usedPrep ? usedPrep.name : null, n: pick ? pick.games.length : 0, slow: pick ? pick.slow : false, all: pick ? pick.all : 0, why,
    };
  });
  return { id: 'p' + Date.now().toString(36), mode, name, site, user, color, date: date || null, openings, at: Date.now(), dismissed: false, parts, wrong: {} };
}
function prepSave(prep) { const L = prepsAll(); const i = L.findIndex(p => p.id === prep.id); if (i >= 0) L[i] = prep; else L.unshift(prep); if (L.length > 12) L.splice(12).forEach(prepGone); saveMeta(); }

// readiness: per line, and over the whole prep (each move once)
function prepReady(prep) {
  const ctx = nowCtx(), all = [], allCards = Object.fromEntries(oppTrees().map(T => [T.key, cardsOf(T)]));
  const per = prep.parts.map(pt => {
    const regs = Object.fromEntries(sideTrees(pt.side).map(T => [T.key, regOf(T)]));
    return pt.lines.map(L => { const mv = PR.lineCards(regs, L.san, pt.side); all.push(...mv); return { moves: mv, r: PR.readiness(mv, allCards, ctx.today, ctx.now) }; });
  });
  return { per, all: PR.readiness(all, allCards, ctx.today, ctx.now), moves: all, n: prep.parts.reduce((a, pt) => a + pt.lines.length, 0) };
}

/* -- the entries -- */
// on a scout's result: the colour you play makes the prep from his games
const prepForHtml = () => `<section class="opfor" id="prepfor"><label class="soft" for="pdate">${esc(PT.dateLabel)}</label><input type="date" id="pdate" class="field" min="${localDate()}">
  <h2>Which colour do you play?</h2><div class="chips" role="group">${[['w', PT.imWhite], ['b', PT.imBlack], ['both', PT.both]].map(([c, label]) => `<button type="button" data-pc="${c}">${esc(label)}</button>`).join('')}</div>
  <p class="soft">${esc(PT.prepForSub)}</p><p class="msg" id="pmsg"></p></section>`;
function prepForWire(site, user) {
  for (const b of view.querySelectorAll('[data-pc]')) b.onclick = async () => {
    $('#pmsg').className = 'msg'; $('#pmsg').textContent = PT.making;
    let games; try { games = await scoutGames(site, user); } catch (e) { $('#pmsg').className = 'msg bad'; $('#pmsg').textContent = e.message; return; }
    await new Promise(r => setTimeout(r, 30));
    const prep = prepMake({ mode: 'games', name: user, site, user, color: b.dataset.pc, date: $('#pdate').value || null, games });
    prepSave(prep); go('prep-' + prep.id);
  };
}
// "No username? Tell me what he plays": his name, your colour, a date, his openings by name
const prepByOpeningHtml = () => moreHtml(`<input id="bname" class="field" autocomplete="off" maxlength="40" placeholder="${esc(trNow(PT.byName))}" aria-label="${esc(trNow(PT.byName))}">
  <div class="chips" role="group" id="bcol"><button type="button" class="on" data-c="w">${esc(PT.imWhite)}</button><button type="button" data-c="b">${esc(PT.imBlack)}</button></div>
  <label class="soft" for="bdate">${esc(PT.dateLabel)}</label><input type="date" id="bdate" class="field" min="${localDate()}">
  <input id="bq" class="field" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(trNow(PT.byOpening))}" aria-label="${esc(trNow(PT.byOpening))}">
  <div class="list psug" id="bsug"></div><div id="bchips"></div>
  <button type="button" class="alt" id="bgo">${esc(PT.byGo)}</button><p class="msg" id="bmsg"></p>`, { id: 'byop', summary: PT.byHead });
function prepByOpeningWire() {
  let color = 'w'; const picked = [];
  for (const b of view.querySelectorAll('#bcol [data-c]')) b.onclick = () => { color = b.dataset.c; for (const o of view.querySelectorAll('#bcol [data-c]')) o.classList.toggle('on', o === b); };
  const chips = () => { $('#bchips').innerHTML = picked.length ? `<p class="soft" style="margin:6px 0 0">${esc(PT.byPicked)}</p><div class="list">${picked.map((n, i) => `<div class="item nochev"><span><b data-notr>${esc(n)}</b></span><button type="button" class="ghost" data-rm="${i}" aria-label="${esc(trNow(PT.remove))}">×</button></div>`).join('')}</div>` : '';
    for (const x of view.querySelectorAll('[data-rm]')) x.onclick = () => { picked.splice(+x.dataset.rm, 1); chips(); }; };
  const suggest = async () => {
    const q = $('#bq').value.trim(), el = $('#bsug'); if (!el) return;
    if (q.length < 2) { el.innerHTML = ''; return; }
    if (!OPLINES) { el.innerHTML = `<p class="soft">${esc(PT.byLoading)}</p>`; try { await loadOpeningLines(); } catch (e) { el.innerHTML = `<p class="msg bad">${esc(PT.byLoadFail)}</p>`; return; } }
    if (!$('#bq') || $('#bq').value.trim() !== q) return;
    const hits = PR.searchOpenings(OPLINES, q, 8).filter(h => !picked.includes(h.name));
    el.innerHTML = hits.length ? hits.map(h => `<button type="button" class="item" data-on="${esc(h.name)}"><span><b data-notr>${esc(h.name)}</b><br><small data-notr>${esc(h.eco)}</small></span></button>`).join('') : `<p class="soft">${esc(PT.byNone)}</p>`;
    for (const b of el.querySelectorAll('[data-on]')) b.onclick = () => { picked.push(b.dataset.on); $('#bq').value = ''; el.innerHTML = ''; chips(); };
  };
  $('#bq').oninput = suggest; $('#bq').onfocus = () => { loadOpeningLines().catch(() => {}); };
  $('#bgo').onclick = async () => {
    const name = $('#bname').value.trim().replace(/\s+/g, ' ');
    if (!name || !picked.length) { $('#bmsg').className = 'msg bad'; $('#bmsg').textContent = PT.byNeed; return; }
    $('#bmsg').className = 'msg'; $('#bmsg').textContent = PT.making;
    let rows; try { rows = await loadOpeningLines(); } catch (e) { $('#bmsg').className = 'msg bad'; $('#bmsg').textContent = PT.byLoadFail; return; }
    await new Promise(r => setTimeout(r, 30));
    const prep = prepMake({ mode: 'opening', name, color, date: $('#bdate').value || null, openings: picked.slice(), rows });
    prepSave(prep); go('prep-' + prep.id);
  };
}

/* -- the page -- */
const PREP_SHOWN = 3;
function vPrep(id) {
  if (!id) return vScout();
  const prep = prepById(id); if (!prep) return go('prep');
  const sid = SID, back = 'prep-' + prep.id, R = prepReady(prep), dl = prepDaysLeft(prep);
  const when = PR.isAway(prep) ? PT.awayFact : prep.date ? (dl === 0 ? PT.gameToday : dl === 1 ? PT.gameTomorrow : dl > 1 ? PT.daysLeft(dl) : PT.gamePast) : '';
  const src = prep.mode === 'games'
    ? `<span class="tag" data-notr>${prep.site === 'lichess' ? 'Lichess' : 'Chess.com'}</span>`
    : '';
  const srcLine = prep.mode === 'games' ? `<span>${esc(PT.fromGames(prep.parts[0].n, prep.parts[0].slow))}</span>`
    : `<span><span>${esc(PT.fromOpenings)}</span> <span data-notr>${esc(prep.openings.join(' · '))}</span></span>`;
  const reason = prep.mode === 'opening' ? prep.parts.filter(pt => pt.why && pt.why.length).map(pt => `<p class="soft prepwhy"><b><bdi data-notr>${esc(PR.shortName(prep.openings[0]))}</bdi></b><span>:</span> <span>${esc(PT.why(pt.why.map(m => '...' + m)))}</span></p>`).join('') : '';
  // (his name is in the top bar, so the head is one row of facts, the readiness and its bar)
  const head = `<section class="prephead"><div class="opfacts">${src}${srcLine}${when ? `<span id="pwhen">${esc(when)}</span>` : ''}</div>${reason}
    <p><b>${esc(PT.head(R.n, R.all.pct))}</b></p><div class="meter"><i class="good" style="width:${R.all.pct}%"></i></div></section>`;
  const parts = prep.parts.map((pt, pi) => {
    const t = prep.parts.length > 1 ? (pt.side === 'w' ? PT.whenWhite : PT.whenBlack) : PT.linesHead;
    const rows = pt.lines.map((L, k) => {
      const r = R.per[pi][k].r, re = L.reach;
      const reach = re ? (re.n ? PT.reached(re.n, pct0(re.pts, re.n)) : re.last && re.last.ply > 0 ? PT.stopsAt(SP.plyText(re.last.ply - 1, L.san[re.last.ply - 1]), re.last.n, pct0(re.last.pts, re.last.n)) : PT.noneReached) : '';
      const shown = L.san.length > 16 ? lineText(L.san.slice(0, 16)) + ' …' : lineText(L.san);
      return `<button type="button" class="item prepline" data-line="${pi}:${k}"><span><span class="pl-moves" data-notr>${esc(shown)}</span>${reach ? `<small>${esc(reach)}</small>` : ''}<small>${esc(PT.readyRow(r.pct, r.known, r.total, r.due))}</small><span class="meter"><i class="good" style="width:${r.pct}%"></i></span></span><span class="tag">${Math.max(1, Math.round(L.p * 100))}%</span></button>`;
    });
    const habit = pt.prepTree ? `<div class="helpbox" id="preptree"><p><span>${esc(PT.prepTree)}</span> <b data-notr>${esc(pt.prepTree)}</b></p></div>`
      : pt.habit ? (() => {
        const h = pt.habit, out = [`<p><b>${esc(PT.habitWarn(SP.plyText(h.ply, h.prep), SP.plyText(h.ply, h.usual), h.n, h.total))}</b></p>`];
        if (h.reply && prep.mode === 'opening') out.push(`<p><span>${esc(PT.habitIntoOpening)}</span> <b data-notr>${esc(PR.shortName(prep.openings[0]))}</b></p>`);
        else if (h.reply) out.push(`<p>${esc(PT.habitInto(SP.plyText(h.ply + 1, h.reply.san), Math.round(h.reply.share * 100)))}</p>`);
        if (h.reply && h.score && h.score.n >= 3) out.push(`<p>${esc(PT.habitScore(lineText([h.usual, h.reply.san], h.ply), pct0(h.score.pts, h.score.n), h.score.n))}</p>`);
        return `<div class="helpbox warn" id="habit">${out.join('')}</div>`;
      })() : '';
    const gaps = pt.gaps.length ? moreHtml(`<p class="note">${esc(PT.surNote)}</p><div class="list prepgaps">${pt.gaps.map((g, k) => {
      const mv = SP.plyText(g.path.length, g.san), have = !!S.deck[prepSurId(g)] && !prepHides(S.deck[prepSurId(g)]);
      return `<div class="item nochev prepgap" data-gap="${pi}:${k}"><span><small data-notr>${esc(lineText(g.path))}</small><br><b>${esc(prep.mode === 'games' ? PT.gapGames(mv, Math.round(g.share * 100)) : PT.gapOpening(mv))}</b><br><small class="gbest">${esc(PT.finding)}</small></span></div>
        <div class="row"><button type="button" class="ghost" data-gsur="${pi}:${k}"${have ? ' disabled' : ''}>${esc(have ? PT.inSur : PT.addSur)}</button><button type="button" class="ghost" data-gan="${pi}:${k}">${esc(PT.openBoard)}</button></div>`;
    }).join('')}</div>`, { id: '', cls: 'opmore opblock pgaps', summary: PT.gapsHead }) : '';
    const wrong = prep.mode === 'games' ? moreHtml(`<div class="list pwrong"><p class="soft">${esc(PT.wrongWait)}</p></div>`, { id: `pwrong-${pi}`, cls: 'opmore opblock pwrongbox', summary: PT.wrongHead }) : '';
    // the crests of the trees its lines go through (else of his trees of that colour), beside the part's title
    const tk = [...new Set(pt.lines.flatMap(L => L.trees || []))], crs = PICS.crestsOf(tk.length ? tk.map(k => TREES[k]) : sideTrees(pt.side)).slice(0, 2);
    // the likeliest lines are on the page, the others behind one row (the page is about one phone screen; a warning takes a line's room)
    const shown = habit ? PREP_SHOWN - 1 : PREP_SHOWN, top = rows.slice(0, shown).join(''), more = rows.length > shown
      ? moreHtml(`<div class="list">${rows.slice(shown).join('')}</div>`, { id: '', cls: 'opmore opblock plines', summary: PT.moreLines(rows.length - shown) }) : '';
    const crests = crs.map(id => PICS.img('crest', id, { size: 30, lang: getLang(), cls: 'crest' })).join('');
    const body = `${habit}${pt.lines.length ? `<div class="list">${top}</div>${more}` : `<p class="soft">${esc(PT.noLines)}</p>`}`;
    // a prep for both colours: the first colour is on the page, the other one behind a row with its name
    return pi ? moreHtml(`<section class="prepart">${body}</section>${gaps}${wrong}`, { id: '', cls: 'opmore opblock pside', summary: t })
      : `<section class="prepart"><h2>${crests}${esc(t)}</h2>${body}</section>${gaps}${wrong}`;
  }).join('');
  const notLearned = R.all.total - R.all.known;
  const rest = `<p class="note">${esc(PT.linesNote)}</p>${notLearned ? `<p class="note" id="pnotl">${esc(PT.notLearned(notLearned))}</p>` : ''}${sparOppRow()}<p class="note">${esc(PT.drillSub)}</p><p class="note">${esc(PT.sparSub)}</p>
    <label class="soft" for="pdate2">${esc(PT.dateLabel)}</label><input type="date" id="pdate2" class="field" value="${esc(prep.date || '')}">
    ${prep.mode === 'games' && prep.user ? `<a class="opelse" id="prescout" href="#scout-${prep.site}-${esc(prep.user)}">Scout him again</a>` : ''}
    <div class="row">${prep.date && !prep.dismissed && dl >= 0 ? `<button type="button" class="ghost" id="phide">${esc(PT.dismiss)}</button>` : ''}<button type="button" class="ghost" id="pdel">${esc(PT.del)}</button></div>`;
  view.innerHTML = topbar('Next opponent', { sub: PT.against, subName: prep.name, close: 'prep' })
    + opponentHtml(`${head}${parts}${moreHtml(rest)}`,
      { page: 'prep', main: { id: 'pdrill', label: 'Practise his lines' }, quiet: { id: 'pspar', label: PT.spar } });
  if (window.__ct) window.__ct.prep = { id: prep.id, prep, ready: R };
  $('#pdrill').onclick = () => prepDrill(prep);
  wireSparOpp(view); $('#pspar').onclick = () => prepSparStart(prep);
  for (const b of view.querySelectorAll('[data-line]')) b.onclick = () => { const [pi, k] = b.dataset.line.split(':').map(Number), pt = prep.parts[pi], L = pt.lines[k]; openAnalysis(new Chess().fen(), pt.side, back, { moves: sanUcis(L.san), ply: L.san.length }); };
  for (const b of view.querySelectorAll('[data-gan]')) b.onclick = () => { const [pi, k] = b.dataset.gan.split(':').map(Number), pt = prep.parts[pi], g = pt.gaps[k]; openAnalysis(new Chess().fen(), pt.side, back, { moves: sanUcis([...g.path, g.san]), ply: g.path.length + 1 }); };
  for (const b of view.querySelectorAll('[data-gsur]')) b.onclick = () => { const [pi, k] = b.dataset.gsur.split(':').map(Number); prepAddSurprise(prep, prep.parts[pi], prep.parts[pi].gaps[k]); b.disabled = true; b.textContent = PT.inSur; };
  $('#pdate2').onchange = () => { PR.setDate(prep, $('#pdate2').value, Date.now()); prepSave(prep); vPrep(prep.id); };
  if ($('#phide')) $('#phide').onclick = () => { prep.dismissed = true; prepSave(prep); vPrep(prep.id); };
  $('#pdel').onclick = () => { const b = $('#pdel'); if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = PT.delSure; return; } prepGone(prep); S.meta.preps = prepsAll().filter(p => p.id !== prep.id); saveMeta(); go('prep'); };
  prepBackground(prep, sid);
}
// the engine's answers, in the background (the engine queue's background priority, cached on this device): the gaps' best answers, then
// where he goes wrong
// in the store's device cache (per profile) as one record { key: check }, the most recently used last, at most 400 (a new or used check moves to
// the end, the first ones go)
const PREP_EV = 'prepEv1', PREP_EV_MAX = 400;
let evChain = Promise.resolve();
const prepEvPut = (k, x) => (evChain = evChain.then(async () => {
  const m = { ...((await store.cacheGet(PREP_EV)) || {}) }; delete m[k]; m[k] = x;
  const ks = Object.keys(m); for (const o of ks.slice(0, Math.max(0, ks.length - PREP_EV_MAX))) delete m[o];
  return store.cachePut(PREP_EV, m);
}).catch(() => false));
// his move san at fen: { loss (win% he gives away), bestUci, bestSan (Or's best answer) }, or null
async function prepEval(fen, san) {
  const key = CD.posKey(fen) + ' ' + san, hit = ((await store.cacheGet(PREP_EV)) || {})[key]; if (hit) { prepEvPut(key, hit); return hit; }
  const c = new Chess(fen), his = c.turn(); try { c.move(san); } catch (e) { return null; }
  if (c.isGameOver()) return null;
  const nodes = engine.budget('quick');
  const b = await engine.search(fen, { nodes, multipv: 1, bg: true }), a = await engine.search(c.fen(), { nodes, multipv: 1, bg: true });
  if (!b.l.length || !a.l.length || !a.l[0].pv || !a.l[0].pv[0]) return null;
  const x = { loss: Math.max(0, Math.round(winFor(b.l[0], his) - winFor(a.l[0], his))), bestUci: a.l[0].pv[0], bestSan: uciToSan(c.fen(), a.l[0].pv[0]) };
  prepEvPut(key, x); return x;
}
async function prepBackground(prep, sid) {
  const alive = () => sid === SID && location.hash === '#prep-' + prep.id;
  await new Promise(r => setTimeout(r, 600)); if (!alive()) return;
  // the gaps
  for (const [pi, pt] of prep.parts.entries()) for (const [k, g] of pt.gaps.entries()) {
    let x = null; try { x = await prepEval(g.fen, g.san); } catch (e) { x = null; } if (!alive()) return;
    const el = view.querySelector(`[data-gap="${pi}:${k}"] .gbest`);
    if (el) el.textContent = x ? PT.best(SP.plyText(g.path.length + 1, x.bestSan)) : PT.noBest;
  }
  // where he goes wrong (mode 'games'): his games, if this device keeps them; else what an earlier check kept in the prep
  if (prep.mode !== 'games') return;
  const kept = await scoutKept(prep.site, prep.user); if (!alive()) return;
  for (const [pi, pt] of prep.parts.entries()) {
    const box = view.querySelector(`#pwrong-${pi} .pwrong`); if (!box) continue;
    const show = list => {
      box.innerHTML = list.length ? list.map((x, k) => `<button type="button" class="item" data-wr="${pi}:${k}"><span><small data-notr>${esc(lineText(x.path))}</small><br><b>${esc(PT.wrongRow(SP.plyText(x.ply, x.san), x.n, pct0(x.pts, x.n)))}</b><br><small>${esc(PT.best(SP.plyText(x.ply + 1, x.bestSan)))}</small></span></button>`).join('') : `<p class="soft">${esc(PT.wrongNone)}</p>`;
      for (const b of box.querySelectorAll('[data-wr]')) b.onclick = () => { const x = list[+b.dataset.wr.split(':')[1]]; openAnalysis(new Chess().fen(), pt.side, 'prep-' + prep.id, { moves: sanUcis([...x.path, x.san]), ply: x.path.length + 1 }); };
    };
    if (!kept) { if (prep.wrong && prep.wrong[pt.side]) show(prep.wrong[pt.side]); else box.innerHTML = `<p class="soft">${esc(PT.wrongOffline)}</p>`; continue; }
    const his = pt.side === 'w' ? 'b' : 'w', games = PR.pickGames(kept.games, his).games;
    const cands = PR.wrongCands({ games, lines: pt.lines, side: pt.side }).slice(0, 12), evals = new Map();
    for (const [i, x] of cands.entries()) {
      const p = box.querySelector('p.soft'); if (p) p.textContent = PT.wrongChecking(i + 1, cands.length);
      let ev = null; try { ev = await prepEval(x.fen, x.san); } catch (e) { ev = null; } if (!alive()) return;
      if (ev) evals.set(x.key, ev);
    }
    const list = PR.wrongRank(cands, evals).map(x => ({ path: x.path, san: x.san, n: x.n, pts: x.pts, ply: x.ply, bestSan: x.ev.bestSan, loss: x.ev.loss }));
    prep.wrong = { ...(prep.wrong || {}), [pt.side]: list }; prepSave(prep);
    show(list);
  }
}
// a gap, as an Opening surprises item: his move, your tree's moves there, the best answer learned once and back on its schedule
const prepSurId = g => { const c = new Chess(g.fen); c.move(g.san); return 'sur-' + strHash(posKey(c)); };
function prepAddSurprise(prep, pt, g) {
  const id = prepSurId(g), had = S.deck[id], owner = PR.isAway(prep) ? null : prep.id;   // (added from a prep already put away: he asked for it, so it is his own)
  if (had) { if (prepHides(had)) { had.prep = owner; delete had.off; store.put('deck', id, had).catch(() => {}); } return; }   // (stored, but put away: asked again)
  const c = new Chess(g.fen), mv = c.move(g.san), L = g.path.length;
  const T = sideTrees(pt.side).find(t => treeIndex(t).has(CD.posKey(g.fen))) || sideTrees(pt.side)[0];
  const item = { id, kind: 'sur', fen: c.fen(), his: plyLabel(L, g.san), book: g.replies.map(m => plyLabel(L, m)).join(' or '), tree: treeKey(T) || T.key, gameId: null, opp: prep.name, lastUci: mv.from + mv.to + (mv.promotion || ''), mine: null, due: localDate(), step: -1, reps: 0, lapses: 0, prep: owner };
  S.deck[id] = item; store.put('deck', id, item).catch(() => {});
}
/* -- Drill: exactly these lines' cards, due or not, until each is right once; a card is graded at most once a day (a normal review) -- */
function prepDrill(prep) {
  const R = prepReady(prep), cards = Object.fromEntries(oppTrees().map(T => [T.key, cardsOf(T)]));
  const picks = PR.drillCards(R.moves, cards);
  if (!picks.length) return sparBanner(PT.drillNone);
  const byTree = new Map(); for (const x of picks) (byTree.get(x.key) || byTree.set(x.key, []).get(x.key)).push(x.id);
  const regs = [...byTree.keys()].map(k => regOf(treeByKey(k))), only = new Set();
  for (const reg of regs) for (const id of byTree.get(reg.key)) for (const p of reg.cards.get(id).pieces) only.add(p.P.id);
  const fake = Object.fromEntries([...byTree].map(([k, ids]) => [k, Object.fromEntries(ids.map(id => [id, { due: '0000-01-01' }]))]));
  const learned = new Set(oppTrees().flatMap(T => treeLearned(T).map(P => P.id)));
  const out = CD.buildRuns({ regs, cards: fake, learned, ...nowCtx(), max: 1000, only });
  if (window.__ct) window.__ct.prepDrill = { ids: picks.map(x => x.id), asked: [] };
  prepDrillRun(prep, out);
}
function prepDrillRun(prep, { runs, total }) {
  enterSession(); paceStart('card', total);
  const today = localDate(), graded = new Set();
  // a normal review: right first time G 3, a slip G 1, due or not (so a slip lapses a card that was not due: that is what a review does);
  // a card already reviewed today (by a card session, or an earlier drill) is still asked but not graded again, and says so
  const before = new Set();
  for (const run of runs) { const T = TREES[run.tree]; for (const a of run.asks) { const c = cardsOf(T)[a.id]; if (c && c.last && CD.localDate(c.last) === today) before.add(a.id); } }
  const grade = (T, id, G) => { if (graded.has(id)) return; graded.add(id); const c = cardsOf(T)[id]; if (c && c.last && CD.localDate(c.last) === today) return; gradeCard(T, id, G); };
  const sess = { total, answered: 0, right: 0, slips: [], redo: false, redoTotal: 0, redoDone: 0, close: 'prep-' + prep.id, grade,
    askNote: id => (before.has(id) ? PT.reviewedToday : ''), onAsk: id => { if (window.__ct && window.__ct.prepDrill) window.__ct.prepDrill.asked.push(id); } };
  paceCount(() => sess.answered + sess.redoDone);
  let queue = runs.slice(), passes = 0;
  const regroup = list => { const by = new Map(); for (const x of list) { const key = x.T.key + ':' + x.P.id; (by.get(key) || by.set(key, { tree: x.T.key, P: x.P, asks: [] }).get(key)).asks.push({ id: x.id, ply: x.ply }); } return [...by.values()].map(r => { r.asks.sort((p, q) => p.ply - q.ply); r.start = Math.max(0, r.asks[0].ply - 4); return r; }); };
  const end = () => {
    cleanup(); for (const t of document.querySelectorAll('.xptoast')) t.remove();
    prep.drilled = today; prepSave(prep);
    resultScreen(PT.drillTitle, 'prep-' + prep.id, esc(PT.drillHead(sess.right, sess.total)), `<p>${esc(PT.drillAll)}</p>`,
      `<button type="button" class="alt" id="hub">${esc(PT.backPrep)}</button><button type="button" id="pspar2">${esc(PT.spar)}</button>`);
    $('#hub').onclick = () => go('prep-' + prep.id);
    $('#pspar2').onclick = () => prepSparStart(prep);
  };
  const next = () => {
    cleanup();
    if (!queue.length) {
      // the ones missed in this pass once more, until a pass has none (each card answered right once)
      const miss = sess.redo ? (sess.redoSlips || []) : sess.slips;
      if (miss.length && passes < 8) { passes++; sess.redo = true; sess.redoTotal = miss.length; sess.redoDone = 0; queue = regroup(miss); sess.redoSlips = []; }
    }
    if (!queue.length) return end();
    pieceRun(queue.shift(), sess, next);
  };
  next();
}

/* -- Spar against him: from move 1, his moves from his games (or his openings) while he has them, then "Like your opponents"; three games -- */
// -> fen -> [{ san, p }] | null: his weights at his turn
async function prepHisMoves(prep, side) {
  const his = side === 'w' ? 'b' : 'w', pt = prep.parts.find(p => p.side === side), small = pt.book || {};
  if (prep.mode === 'games') {
    const kept = await scoutKept(prep.site, prep.user), full = kept ? PR.hisBook(PR.pickGames(kept.games, his).games) : null;
    return fen => { const k = CD.posKey(fen), e = (full && full.get(k)) || small[k]; return e && e.moves && Object.keys(e.moves).length ? Object.entries(e.moves).map(([san, x]) => ({ san, p: typeof x === 'number' ? x : x.n })) : null; };
  }
  let lb = null; try { lb = prepOpenBook(await loadOpeningLines(), prep, his).book; } catch (e) { lb = null; }
  const idx = PR.unionIndex(sideTrees(side)), style = new Map(Object.entries(pt.style || {}));
  return fen => {
    const k = CD.posKey(fen), e = idx.get(k), at = (lb && lb.get(k)) || (small[k] ? { n: small[k].n, moves: Object.fromEntries(Object.entries(small[k].moves).map(([m, n]) => [m, { n }])) } : null);
    const W = PR.replyWeights({ replies: e ? e.his : [], at, style, minN: 1, blend: 0.3 });
    return W.how === 'none' ? null : W.w.filter(x => x.p > 0);
  };
}
function prepSparStart(prep) {
  const lines = prep.parts.flatMap(pt => pt.lines.map(L => ({ ...L, side: pt.side }))).sort((a, b) => b.p - a.p);
  if (!lines.length) return sparBanner(PT.noLines);
  const queue = [0, 1, 2].map(k => lines[k % lines.length]);
  const sess = S.sparSess = { kind: 'prep', prep, scope: { id: 'prep-' + prep.id, name: prep.name }, fmt: 'spar', queue, i: 0, rounds: [], graded: new Set(), done: false,
    title: PT.sparTitle, sub: PT.against, subName: prep.name, close: 'prep-' + prep.id, next: prepSparNext, summary: prepSparSummary };
  prepSparRound(sess);
}
const prepSparNext = sess => { sess.i++; if (sess.i >= sess.queue.length) return prepSparSummary(sess); prepSparRound(sess); };
async function prepSparRound(sess) {
  enterSession(); cleanup();
  const sid = SID, i = sess.i, L = sess.queue[i], side = L.side, prep = sess.prep;
  const T = sideTrees(side).find(t => L.trees.includes(t.key)) || sideTrees(side)[0];
  const round = sess.rounds[i] = { T, P: { id: 'prep-line', name: lineText(L.san.slice(0, 8)), moves: L.san.join(' ') }, start: 0, slips: [], ended: true, verdict: null, record: null, ucis: [], fen: new Chess().fen() };
  sparLayout(topbar(PT.sparTitle, { sub: PT.against, subName: prep.name, cnt: `${i + 1} / ${sess.queue.length}`, pct: i / sess.queue.length * 100, close: 'prep-' + prep.id }));
  board = new Board($('#b'), { fen: new Chess().fen(), orientation: side });
  sparHook(sess, round);
  const his = await prepHisMoves(prep, side); if (sid !== SID) return;
  const lines = prep.parts.find(p => p.side === side).lines;
  const dev = window.__ct && Number.isFinite(window.__ct.prepSeed) ? window.__ct.prepSeed : null, rng = dev != null ? PR.rngOf(dev + i) : Math.random;
  const log = []; if (window.__ct) window.__ct.prepSpar = { round: i, side, log };
  playOut({ startFen: new Chess().fen(), color: side, title: prep.mode === 'games' ? PT.sparPromptGames : PT.sparPromptOpening, strength: sparOpp(), exam: true, maxMoves: 99, exitLabel: SPT.stop,
    limit: rec => PR.prepLimit(lines, rec.plies.map(x => x.san), side),
    reply: fen => { const ws = his(fen), san = ws ? PR.sampleMove(ws, rng) : null; let u = null; if (san) { try { const m = new Chess(fen).move(san); u = m.from + m.to + (m.promotion || ''); } catch (e) { u = null; } } log.push({ fen, san: u ? san : null, his: !!u }); return u; },
    countText: (k, max) => PT.sparMove(k, max),
    onDone: (rec, why, more) => { if (sid === SID) sparVerdict(sess, round, rec, why, more); } });
}
function prepSparSummary(sess) {
  enterSession(); cleanup();
  const prep = sess.prep, rs = sess.rounds, played = rs.filter(r => r.verdict), good = played.filter(r => !r.verdict.mistakes.length).length;
  if (!sess.done) {
    sess.done = true; addXP(good * 5, PT.xpWhy);
    prep.spars = [...(prep.spars || []), { at: Date.now(), games: rs.length, mistakes: played.map(r => r.verdict.mistakes.length) }].slice(-20); prepSave(prep);
  }
  const rows = rs.map((r, k) => `<button type="button" class="item" data-r="${k}" style="width:100%;min-width:0;margin-top:0"><span><b>${esc(PT.sparRow(k + 1))}</b><br><small data-notr>${esc(r.record ? lineText(r.record.plies.slice(0, 8).map(x => x.san)) : '')}</small><br><small>${esc(r.verdict ? r.verdict.sentence : PT.sparStopped)}</small></span></button>`).join('');
  resultScreen(PT.sparTitle, 'prep-' + prep.id, esc(PT.sparHead(good, rs.length)), `<p class="note">${esc(PT.sparTap)}</p><div class="list">${rows}</div>`,
    `<button type="button" class="alt" id="spagain">${esc(PT.sparAgain)}</button><button type="button" id="hub">${esc(PT.backPrep)}</button>`);
  if (window.__ct) window.__ct.spar = { ...(window.__ct.spar || {}), done: true, sess };
  $('#hub').onclick = () => go('prep-' + prep.id);
  $('#spagain').onclick = () => prepSparStart(prep);
  for (const b of view.querySelectorAll('[data-r]')) b.onclick = () => { const r = rs[+b.dataset.r]; if (r.record) { sess.i = +b.dataset.r; sparAnalyse(sess, r); } };
}

function vPatterns() {
  view.innerHTML = `${topbar('One pattern', { sub: '10 puzzles, pattern named', close: 'tr-tactics' })}
    <div class="list" style="margin-top:8px">${PZ.DRILL_THEMES.map(t => `<button type="button" class="item" data-t="${t}" style="min-height:54px"><span><b>${esc(PZ.THEME_NAMES[t])}</b></span></button>`).join('')}</div>`;
  for (const b of view.querySelectorAll('[data-t]')) b.onclick = () => drill({ title: PZ.THEME_NAMES[b.dataset.t], themes: [b.dataset.t], n: 10, showTheme: true });
}

/* ---- deck session ---- */
async function vDeck() {
  view.innerHTML = `${topbar('Missed positions', { close: 'tr-mine' })}<p class="soft" style="margin-top:12px">Preparing your positions…</p>`;
  await ensureNewPositions();
  const queue = planCut(dueItems('pos'), 'pos'); if (queue.length) paceStart('position', queue.length);
  let i = 0, right = 0;
  paceCount(() => i);
  const kinds = {};
  const next = () => {
    cleanup();
    if (i >= queue.length) return closing();
    const item = queue[i], g = S.byId[item.gameId];
    const e = g && S.cls[g.id].events.find(x => x.ply === item.ply);
    if (!e) { item.due = addDays(localDate(), 3650); store.put('deck', item.id, item).catch(() => {}); i++; return next(); }
    kinds[e.kind] = (kinds[e.kind] || 0) + 1;
    fixScreen(g, e, fensOf(g), {
      mode: 'deck', head: topbar('Missed positions', { sub: `From your game against ${g.opp}`, cnt: `${i + 1} / ${queue.length}`, pct: i / queue.length * 100, close: S.lastPage || 'today' }),
      onGraded: ok => { if (ok) { right++; addXP(10); } grade(item, ok); },
      onDone: () => { i++; next(); },
    });
  };
  const closing = () => {
    const top = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0];
    const tomorrow = Object.values(S.deck).filter(x => x.kind === 'pos' && x.due === addDays(localDate(), 1)).length;
    resultScreen('Missed positions', S.lastPage || 'today', queue.length ? `${right} of ${queue.length} found first time` : 'Nothing due right now',
      `${top ? `<p><span>Most of these were:</span> <span>${esc(VILLAINS[top[0]] ? VILLAINS[top[0]].name : KINDS[top[0]])}</span>. <span>In your next game, at the end of each line, check his checks, captures and threats.</span></p>` : ''}
      <p>Tomorrow: ${tomorrow} position${tomorrow === 1 ? '' : 's'} come${tomorrow === 1 ? 's' : ''} back, plus up to 5 new ones from your games.</p>`,
      `<button type="button" id="backtoday">Done</button>`);
    $('#backtoday').onclick = () => go(S.lastPage || 'today');
  };
  next();
}

/* ---- boss ---- */
function vBoss() {
  const b = todaysBoss(), dl = daily();
  if (!b) { view.innerHTML = '<section class="card"><h2>No boss today</h2><p>You have converted every winning position from your games so far.</p></section>'; return; }
  const g = b.g, e = b.e, fens = fensOf(g);
  view.innerHTML = `${topbar('Boss of the day', { sub: `Against ${g.opp}, ${shortDate(g.end * 1000)}`, close: S.lastPage || 'today' })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"></div>
    <p class="note">You were here with ${e.wb}% winning chances and the game slipped away. Checkmate him or reach +6 to win. Below 60% the boss escapes.</p><div class="row" id="actions"></div></section>`;
  board = new Board($('#b'), { fen: fens[e.ply], orientation: g.color });
  playOut({
    startFen: fens[e.ply], color: g.color, lastUci: e.ply > 0 ? g.uci[e.ply - 1] : null, from: { start: g.startFen || ANA_START, moves: g.uci.slice(0, e.ply) }, title: 'Your move: convert it',
    onExit: () => go('today'),
    goal: { boss: true, onEnd: async won => {
      dl.bossDone = true;
      if (won) { S.meta.bossBeaten = [...new Set([...(S.meta.bossBeaten || []), b.id])].slice(-300); addXP(40, 'boss beaten'); }
      saveMeta();
    } },
  });
}

/* ---- opening trees: the Caro-Kann (Black) and 1.e4 (White) ---- */
const TREES = {
  // Which trees are this profile's, and whose lines they hold, comes from its config (S.meta.rep, js/repcat.js; applyRep): every tree is off
  // until then. A tree it kept but switched off (Or's Caro-Kann and Slav, Bini's Scandinavian) keeps its progress (k-* markers, its
  // move cards, game notes), so picking it again restores it.
  caro: { key: 'caro', name: 'Caro-Kann', sub: 'Your answer to 1.e4', P: PIECES, side: 'b', route: 'caro', line: 'caroline', you: 'Black', him: 'White', slot: 'e4', off: true },
  dragon: { key: 'dragon', name: 'Accelerated Dragon', sub: 'Your answer to 1.e4', P: DRPIECES, side: 'b', route: 'dragon', line: 'dragonline', you: 'Black', him: 'White', order: DRORDER, slot: 'e4', off: true },
  white: { key: 'white', name: 'White with 1.e4', sub: 'Max Lange, Alapin, Advance', P: WPIECES, side: 'w', route: 'white', line: 'whiteline', you: 'White', him: 'Black', order: WORDER, slot: 'w', off: true },
  d: { key: 'd', name: 'Black against 1.d4 and the rest', sub: 'Slav, London, 1.c4, 1.Nf3', P: DPIECES, side: 'b', route: 'dtree', line: 'dline', you: 'Black', him: 'White', order: DORDER, slot: 'd', off: true },
  // an answer to 1.d4 and the rest: Bini's engine-checked Grünfeld tree (js/grunfeld.js)
  gr: { key: 'gr', name: 'Grünfeld', sub: 'Your answer to 1.d4, 1.c4 and 1.Nf3', P: GPIECES, side: 'b', route: 'grtree', line: 'grline', you: 'Black', him: 'White', order: GORDER, slot: 'd', off: true },
  // Or's White against 1...c5 since 2026-12-22 (2.Nf3 and 3.d4, in place of the Alapin). The key, routes and piece ids are still `najdorf`/`nj-*`
  // from the one-game prep it started as (2026-12-18): a card's id holds the tree's key, so renaming any of them would lose his progress.
  najdorf: { key: 'najdorf', name: 'Open Sicilian', sub: 'Your answer to 1...c5', P: NPIECES, side: 'w', route: 'najdorf', line: 'najline', you: 'White', him: 'Black', order: NORDER, slot: 'w', off: true },
};
// the trees this profile has, in the order the Openings page shows them (a tree with .off is not this profile's)
const DEV_CARO = typeof location !== 'undefined' && location.hostname === 'localhost' && /[?&]dev\b/.test(location.search) && /[?&]caro\b/.test(location.search);
const REP_ORDER = ['white', 'najdorf', 'caro', 'dragon', 'd', 'gr'];
const activeTrees = () => REP_ORDER.map(k => TREES[k]).filter(T => !T.off);
// the prep trees this profile has (a tree for one game, next to the repertoire), and the switch that puts one in the daily plan. None today:
// the Najdorf prep became part of White (2026-12-22); a new one is a TREES entry with prep: true, slot: 'prep' and its key here
const PREP_KEYS = [];
const prepTrees = () => PREP_KEYS.map(k => TREES[k]).filter(T => !T.off);
const prepOn = T => !(S.meta.prepOff || {})[T.key];
// every tree of the profile (finding a piece, its cards, the book), and the trees of the daily plan (the repertoire and the preps that are on)
const allTrees = () => [...activeTrees(), ...prepTrees()];
const planTrees = () => [...activeTrees(), ...prepTrees().filter(prepOn)];
// (T.parked: lines switched off and kept, the Alapin: they can be opened and read, and nothing from them comes up)
const linesOf = T => (T.parked ? [...T.P, ...T.parked] : T.P);
const treeOf = P => allTrees().find(T => T.P.includes(P)) || allTrees().find(T => linesOf(T).some(x => x.id === P.id)) || activeTrees().find(T => T.side === 'b');
const pieceById = id => { for (const T of allTrees()) { const P = linesOf(T).find(x => x.id === id); if (P) return P; } return undefined; };
// which tree a game belongs to: by side and first move, then (when two trees answer the same move) by Black's reply
const slotOf = g => (g.color === 'w' ? (g.san[0] === 'e4' ? 'w' : null) : g.san[0] === 'e4' ? 'e4' : 'd');
// (kept per line of first moves: the weak spots ask for 80 games a tree, and replaying them each time was a long task on a phone)
const openingPos = memo(line => { const c = new Chess(); for (const m of line.split(' ')) c.move(m); return posKey(c); }, { max: 2000 });
function treeForGame(g) {
  if (!g.san || !g.san.length) return null;
  const pre = prepTrees().find(T => T.match && T.match(g)); // a prep claims the games it was made for (switched on or not)
  if (pre) return pre;
  const ts = activeTrees().filter(T => T.slot === slotOf(g));
  if (ts.length < 2) return ts[0] || null;
  // the tree that holds the position after my second move (2.Nf3 against ...c5 is the Open Sicilian), else after Black's first move
  for (const n of [3, 2]) {
    let k; try { k = openingPos(g.san.slice(0, n).join(' ')); } catch (e) { continue; }
    const T = ts.find(t => treeIndex(t).has(k));
    if (T) return T;
  }
  return ts[0];
}
// the book for a game in progress, before Black has answered: every tree of that slot together
const slotBooks = {};
function slotBook(slot) {
  const ts = activeTrees().filter(T => T.slot === slot);
  if (ts.length < 2) return ts[0] || null;
  const k = ts.map(T => T.key).join('+');
  return (slotBooks[k] ||= { key: k, name: ts.map(T => T.name).join(' / '), P: ts.flatMap(T => T.P), side: ts[0].side, slot });
}
// The trees of this profile's config (S.meta.rep, js/repcat.js): each tree it picked is switched on with its lines (Bini's own lines in the
// trees under Or's keys), a kept one stays off with its lines, and the rest are off with their own. Done again from the trees' first
// form each time (a backup of another profile loaded in ?dev), so nothing of the last profile stays.
// (constants: a tree's registry and spar scopes are cached by its list of lines)
const ALAPIN = WPIECES.filter(P => /^w-al-/.test(P.id)), NO_ALAPIN = WPIECES.filter(P => !ALAPIN.includes(P));
const NO_ALAPIN_ORDER = WORDER.filter(id => !/^w-al-/.test(id));
const TREE_BASE = Object.fromEntries(Object.entries(TREES).map(([k, T]) => [k, { ...T }]));
function applyRep() {
  const want = RC.repTrees(SR.effRep(S.meta));
  if (DEV_CARO && want.caro) want.caro.on = true; // e2e only: tests of the Caro content ask for it with ?dev&caro
  for (const [k, T] of Object.entries(TREES)) {
    const w = want[k];
    for (const f of Object.keys(T)) delete T[f]; // a swapped tree's own fields, and the index of its old lines (idx)
    Object.assign(T, TREE_BASE[k], (w && w.lines) || {}, { off: !(w && w.on) });
  }
  // Or's Alapin (his own White lines only) left the daily plan when the Open Sicilian took its place (2026-12-22): its lines and progress
  // stay, and the switch on the Openings page (S.meta.alapinOn) puts them back
  const W = TREES.white;
  if (W.P === WPIECES) {
    W.alapin = ALAPIN;
    if (!S.meta.alapinOn) Object.assign(W, { P: NO_ALAPIN, order: NO_ALAPIN_ORDER, parked: ALAPIN, sub: 'Max Lange, Advance' });
  }
  matchCache.clear(); for (const k of Object.keys(slotBooks)) delete slotBooks[k];
}
const pieceItem = P => S.deck['k-' + P.id]; // the marker that a piece is learned; the schedule lives in the move cards
const treeLearned = T => T.P.filter(P => pieceItem(P)); // taught: what is unlocked, due, sparred. What he is shown is rememberedIn
// What he remembers (docs/specs/2026-12-24-remembering-openings.md, change 4): of the taught lines of these trees, those whose every own move is
// held today. Worked out once per redraw. lines: other lines of the tree than T.P (the parked Alapin)
// -> { ids: the remembered lines, n, more: taught and not yet remembered, total }
function rememberedIn(trees, lines = null) {
  const today = nowCtx().today, ids = new Set(); let taught = 0, total = 0;
  for (const T of trees) {
    const P0 = lines || T.P, reg = lines ? CD.buildRegistry({ key: T.key, side: T.side, P: lines }) : regOf(T), m = cardsOf(T);
    total += P0.length;
    for (const P of P0) if (pieceItem(P)) { taught++; if (CD.lineHeld(m, CD.pieceCardIds(reg, P), today)) ids.add(P.id); }
  }
  return { ids, n: ids.size, more: taught - ids.size, total };
}
const treeUnlocked = (T, P) => P.requires.every(r => pieceItem({ id: r }));

// ---- move cards (js/cards.js, docs/specs/2026-12-16-move-cards.md): one card per move of yours in a position ----
const regCache = new WeakMap(); // by the tree's piece list, so Bini's swapped trees get their own registry
const regOf = T => { let r = regCache.get(T.P); if (!r || r.key !== T.key) regCache.set(T.P, r = CD.buildRegistry(T)); return r; };
const cardsOf = T => (S.cards[T.key] ||= {});
const saveCards = T => { store.putCards(T.key, cardsOf(T)).catch(() => {}); };
const nowCtx = () => ({ today: localDate(), now: Date.now() });
const treeDue = T => CD.dueIds(regOf(T), cardsOf(T), nowCtx());
const allDueN = () => planTrees().reduce((a, T) => a + treeDue(T).length, 0);
const newLimit = () => S.meta.newMoves || 25;
/* ---- an opening started over (js/openreset.js) ---- */
// the starter repertoire's trees use the same keys as his own, so a reset is kept per repertoire
const resetKey = T => T.key + (SR.useStarter(S.meta) ? '-s' : '');
const resetOf = T => { const r = (S.meta.opReset || {})[resetKey(T)]; return r && !r.undone ? r : null; };
// what the reset r takes of the tree (js/openreset.js takes): the lines and card ids, less those it spared
const cardIdsOf = (T, lines) => (lines.length ? [...CD.buildRegistry({ key: T.key, side: T.side, P: lines }).cards.keys()] : []);
const takenBy = (T, r) => OR.takes(linesOf(T), r, lines => cardIdsOf(T, lines));
// Old progress in an opening that was started over is dropped here and never deleted in the database: the server's copy may already hold the line
// learned again under the same id.
function applyResets() {
  if (!S.meta.opReset || !hasRep()) return;
  for (const T of allTrees()) {
    const r = resetOf(T); if (!r) continue;
    const { lines, ids } = takenBy(T, r);
    for (const P of lines) if (OR.isOld(pieceItem(P), r.at)) delete S.deck['k-' + P.id];
    const m = cardsOf(T); for (const id of Object.keys(OR.splitOld(m, ids, r.at).gone)) delete m[id];
  }
}
// the same for what the server sent ({ deck, cards }: js/store.js splitCards)
function pruneResets(spl) {
  if (!S.meta.opReset || !hasRep()) return spl;
  const drop = new Map();
  for (const T of allTrees()) { const r = resetOf(T); if (!r) continue; const { lines, ids } = takenBy(T, r); for (const P of lines) drop.set('k-' + P.id, r.at); if (spl.cards[T.key]) spl.cards[T.key] = OR.splitOld(spl.cards[T.key], ids, r.at).map; }
  return { deck: spl.deck.filter(d => !(drop.has(d.id) && OR.isOld(d, drop.get(d.id)))), cards: spl.cards };
}
// a line this device dropped with a reset and the other device has learned again since
const relearned = d => { if (d.kind !== 'caro2' || !hasRep()) return false; const P = pieceById(d.piece), r = P && resetOf(treeOf(P)); return !!r && !OR.isOld(d, r.at); };
// the lines he had learned before he started the opening over
const undoDoc = T => S.deck[OR.undoId(resetKey(T))];
const oldCache = new Map();
function oldLines(T) {
  const d = resetOf(T) && undoDoc(T); if (!d) return new Set();
  let c = oldCache.get(d.id); if (!c || c.json !== d.json) oldCache.set(d.id, c = { json: d.json, ids: new Set(OR.readDoc(d).items.map(x => x.piece)) });
  return c.ids;
}
const oldLeft = T => { const o = oldLines(T); return o.size ? T.P.filter(P => o.has(P.id) && !pieceItem(P)).length : 0; };
const dayLimit = () => newLimit(); // the setting; after starting over too (only the young-opening cap is off while old lines are left: treeAge)
function startOver(keys) {
  const at = Date.now();
  for (const T of allTrees().filter(t => keys.includes(t.key))) {
    const k = resetKey(T), start = treeStart(T), prev = resetOf(T), keep = OR.spare(T.parked, prev, pieceItem), r = { at, ...(start ? { start } : {}), ...(keep.length ? { keep } : {}) };
    const { lines, ids } = takenBy(T, r), { map, gone } = OR.splitOld(cardsOf(T), ids, at), items = lines.map(pieceItem).filter(Boolean);
    const doc = OR.keepDoc({ key: k, at, cards: gone, items, prev: prev ? undoDoc(T) : null });
    S.deck[doc.id] = doc; store.put('deck', doc.id, doc).catch(() => {});
    (S.meta.opReset ||= {})[k] = r;
    for (const it of items) { delete S.deck[it.id]; store.remove('deck', it.id).catch(() => {}); }
    replaceInPlace(cardsOf(T), map); saveCards(T);
  }
  S.opJust = { at, keys }; saveMeta(); resetRedraw();
}
function bringBack(keys) {
  for (const T of allTrees().filter(t => keys.includes(t.key))) {
    const d = undoDoc(T), r = resetOf(T); if (!d || !r) continue;
    const old = OR.readDoc(d);
    r.undone = true;
    for (const it of old.items) { S.deck[it.id] = it; store.put('deck', it.id, it).catch(() => {}); }
    replaceInPlace(cardsOf(T), MG.mergeCards(cardsOf(T), old.cards)); saveCards(T);
    delete S.deck[d.id]; store.remove('deck', d.id).catch(() => {});
  }
  S.opJust = null; saveMeta(); resetRedraw();
}
const resetRedraw = () => { ensureCards(); route(); };
// (lines switched off are not his to reset: nothing of theirs offers the opening)
const parkedCards = T => (T.parked ? regOf({ key: T.key, side: T.side, P: T.parked }).cards : new Map());
const canReset = T => !T.prep && (T.P.some(pieceItem) || (!resetOf(T) && [...regOf(T).cards.keys()].some(id => cardsOf(T)[id] && !parkedCards(T).has(id))));
const goneTrees = (trees = allTrees()) => trees.filter(T => resetOf(T) && undoDoc(T));
// on: the openings ticked when it opens
function resetSheet(on) {
  const today = localDate();
  OR.openResetSheet({ tr: trNow, start: startOver, back: k => bringBack([k]),
    rows: allTrees().filter(canReset).map(T => {
      const r = rememberedIn([T]), reg = regOf(T), m = cardsOf(T), L = treeLearned(T);
      const recall = L.length ? Math.round(sumOf(L, P => CD.lineRecall(m, CD.pieceCardIds(reg, P), today)) / L.length * 100) : 0; // the average of the taught lines' numbers
      return { key: T.key, name: T.name, lines: rememberText(r.n, r.total, r.more), recall, on: on.includes(T.key) };
    }),
    gone: goneTrees().map(T => ({ key: T.key, name: T.name, when: shortDateL(resetOf(T).at) })) });
}
const resetRow = trees => (trees.some(canReset) || goneTrees(trees).length ? `<div class="list"><button type="button" class="item" id="opreset"><span class="optext"><b>${OR.T.row}</b><small>${OR.T.rowSub}</small></span></button></div>` : '');
// right after: what was started over, and Undo (gone after ten minutes, or when the app is closed; the sheet keeps "Bring back")
const resetNotice = trees => { const j = S.opJust; if (!j || Date.now() - j.at > 6e5 || !trees.some(T => j.keys.includes(T.key))) return ''; const names = allTrees().filter(T => j.keys.includes(T.key)).map(T => `<span>${esc(T.name)}</span>`).join('<i data-notr>, </i>'); return `<div class="opask" id="opjust"><p><span>Started over:</span> ${names}</p><div class="row"><button type="button" class="alt" id="opundo">${OR.T.undo}</button></div></div>`; };
/* ---- the new moves each tree gives today (docs/specs/2026-12-19-today-plan.md D3 (3), D4) ---- */
// a tree's age counts from its first learned card (or the first learned line of the old progress); a tree never started is 0 days old
function treeStart(T) {
  let t = Infinity;
  for (const c of Object.values(cardsOf(T))) if (c && c.learnedAt && c.learnedAt < t) t = c.learnedAt;
  for (const P of T.P) { const it = pieceItem(P); if (it && it.learnedAt && it.learnedAt < t) t = it.learnedAt; }
  { const r = resetOf(T); if (r && r.start && r.start < t) t = r.start; } // (started over: he has known it since then)
  return t === Infinity ? null : t;
}
const treeAge = T => { if (oldLeft(T)) return PL.YOUNG_DAYS; const t = treeStart(T); return t ? Math.max(0, CD.daysBetween(localDate(t), localDate())) : 0; };
const treeMovesLeft = T => { const m = cardsOf(T); let n = 0; for (const id of regOf(T).cards.keys()) if (!m[id]) n++; return n; };
// the dated prep (S.meta.preps, not dismissed, its game today or later) whose lines go through this prep tree: the nearest game
const prepFor = T => (T && T.prep ? prepsToday().filter(p => (p.parts || []).some(pt => pt.prepTree === T.name)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0] || null : null);
// -> { cap, eff, left, daysLeft, prep, wontFit, usual }: cap = the most new moves this tree gives today, left = how many it can still give.
// eff, the day's limit: his setting, halved or 0 under a pile of due moves, judged by the fewer of the morning's and the current due moves:
// it may rise as he clears them during the day, never fall (UX review, finding 5; build review 2026-12-19).
// A dated prep (game still ahead): the moves it had left this morning over the days before the game, at most 40 a day, outside the limit.
// An undated prep tree (or one whose game is past): its 10 a day first, and the other trees share the rest of the day's limit.
const dayNewLimit = () => {
  const dl = daily(), now = allDueN();
  if (dl.dueAt0 == null) { dl.dueAt0 = now; saveMeta(); }
  return CD.budget({ limit: dayLimit(), dueNow: Math.min(dl.dueAt0, now) }).limit;
};
// an undated prep tree's moves still to come today (its 10 come first)
function prepPending(eff) {
  const dl = daily(), P = planTrees().find(t => t.prep && !prepFor(t) && treeNext(t)); if (!P) return 0;
  const by = (dl.newBy || {})[P.key] || 0;
  return Math.max(0, Math.min(PL.treeNewCap({ limit: eff, ageDays: 0 }) - by, eff - (dl.newMoves || 0)));
}
function treeBudget(T) {
  const dl = daily(), eff = dayNewLimit(), by = (dl.newBy || {})[T.key] || 0, p = prepFor(T), usual = PL.treeNewCap({ limit: eff, ageDays: T.prep ? 0 : treeAge(T) });
  if (p) { const daysLeft = prepDaysLeft(p), left0 = treeMovesLeft(T) + by, cap = PL.treeNewCap({ daysLeft, left: left0 }); return { cap, eff, usual, left: Math.max(0, cap - by), daysLeft, prep: p, wontFit: PL.prepWontFit({ daysLeft, left: left0 }) }; }
  const free = Math.max(0, eff - (dl.newMoves || 0) - (T.prep ? 0 : prepPending(eff)));
  return { cap: usual, eff, usual, left: Math.max(0, Math.min(usual - by, free)), daysLeft: null, prep: null, wontFit: 0 };
}
const gradeCard = (T, id, G, dueToday = false) => { const m = cardsOf(T); if (!m[id]) return; m[id] = CD.review(m[id], G, { ...nowCtx(), id, dueToday }); saveCards(T); };
// Cards for every learned piece of this profile's trees: moves old progress over once, then fills in cards for lines that grew.
function ensureCards() {
  if (!hasRep() || S.loadError) return;
  applyResets();
  const trees = allTrees().map(T => ({ key: T.key, P: T.P, side: T.side, reg: regOf(T) }));
  const r = CD.ensureCards({ trees, deck: S.deck, cards: S.cards, cardsV: S.meta.cardsV === 1 || Object.keys(S.cards).length ? 1 : undefined, ...nowCtx() });
  for (const k of r.changed) saveCards(TREES[k]);
  if (S.meta.cardsV !== 1) { S.meta.cardsV = 1; saveMeta(); }
}
// Why a new piece cannot be started in this tree now ('' when it can)
function learnBlock(T) {
  const dueT = treeDue(T).length;
  if (dueT) return `Review first: ${dueT} due in this opening.`;
  if (!planTrees().includes(T)) return ''; // a prep that is switched off is outside the daily budget
  const dueAll = allDueN(), b = treeBudget(T);
  if (b.left > 0) return '';
  const dl = daily(), by = (dl.newBy || {})[T.key] || 0;
  if (b.prep && b.daysLeft <= 1) return 'The day before your game is for review: no new moves.';
  if (!b.prep && by >= b.cap && b.cap < b.eff) return `A new opening: ${b.cap} new moves a day for its first 30 days. More tomorrow.`;
  if (!b.prep && !T.prep && (dl.newMoves || 0) < b.eff && prepPending(b.eff) > 0) return "Your prep's new moves come first today.";
  return dueAll >= 120 ? `Review first: ${dueAll} moves are due.` : `Daily limit reached: ${b.prep ? b.cap : b.eff} new moves today. More tomorrow.`;
}
// the new moves left today from the trees of the plan (each tree's own cap; the prep tree's first)
const newMovesLeft = () => { const T = planTrees().find(t => t.prep && treeNext(t)) || planTrees().find(t => treeNext(t)); return T ? treeBudget(T).left : 0; };
// per piece: its cards, how many are due, and how well you remember it (mean recall)
function pieceStats(T, P) {
  const reg = regOf(T), m = cardsOf(T), ctx = nowCtx(), ids = CD.pieceCardIds(reg, P).filter(id => m[id]);
  const due = ids.filter(id => CD.isDue(m[id], ctx.today, ctx.now)).length;
  const rec = CD.lineRecall(m, ids, ctx.today); // the whole line: the product of its moves
  const nextDue = ids.reduce((a, id) => (m[id].due < a ? m[id].due : a), '9999');
  return { n: ids.length, due, recall: Math.round(rec * 100), nextDue };
}
// how often your last 200 games (both colours) reached each position of a tree; computed once per load and kept
const reachCache = {};
function treeReach(T) {
  const k = T.key + ':' + S.games.length + ':' + T.P.length, hit = reachCache[T.key];
  if (hit && hit.k === k) return hit.m;
  const reg = regOf(T), m = new Map();
  for (const g of S.games.slice(0, 200)) {
    if (!g.san || treeForGame(g) !== T) continue;
    const c = new Chess();
    for (const mv of g.san) { const pos = CD.posKey(c); if (!reg.known.has(pos)) break; m.set(pos, (m.get(pos) || 0) + 1); try { c.move(mv); } catch (e) { break; } }
  }
  reachCache[T.key] = { k, m };
  return m;
}
// a prep tree learns the lines its opponent is most likely to play first (the prep's predicted lines, by probability): along each line,
// the line of the tree that brings its first move not learned yet (docs/specs/2026-12-19-today-plan.md D4: "learn the main lines first")
function prepMainNext(T) {
  const rec = prepFor(T) || prepsOpen().find(p => !p.dismissed && (p.parts || []).some(pt => pt.prepTree === T.name)); if (!rec) return null;
  const reg = regOf(T), lines = (rec.parts || []).filter(pt => pt.side === T.side).flatMap(pt => pt.lines || []).sort((a, b) => (b.p || 0) - (a.p || 0));
  for (const L of lines) for (const mv of PR.lineCards({ [T.key]: reg }, L.san || [], T.side)) for (const c of mv.cards) {
    const own = reg.cards.get(c.id).pieces.find(x => x.ply >= (x.P.from || 0)); if (!own || pieceItem(own.P)) continue;
    let P = own.P; for (let n = 0; P && !treeUnlocked(T, P) && n < 8; n++) P = T.P.find(x => x.id === P.requires.find(r => !pieceItem(T.P.find(y => y.id === r))));
    if (P && !pieceItem(P)) return P;
  }
  return null;
}
const treeNext = T => {
  for (const id of S.meta.learnFirst || []) {
    let P = T.P.find(x => x.id === id); if (!P || pieceItem(P)) continue;
    // walk back to the first piece on the way that you can learn now
    for (let n = 0; P && !treeUnlocked(T, P) && n < 8; n++) P = T.P.find(x => x.id === P.requires.find(r => !pieceItem(T.P.find(y => y.id === r))));
    if (P && !pieceItem(P)) return P;
  }
  if (T.prep) { const P = prepMainNext(T); if (P) return P; }
  // then the piece your games reach most often, then the tree's own order; a line starting past ply 20 waits until your games reach
  // the position it starts from (learning review 2026-12-17, finding 3; a prep tree is for one game and is learned whole)
  const reach = treeReach(T), reg = regOf(T);
  const base = [...new Set([...(T.order || []).map(id => T.P.find(x => x.id === id)).filter(Boolean), ...T.P])];
  return T.P.filter(P => !pieceItem(P) && treeUnlocked(T, P) && !PL.deepWaits({ from: P.from || 0, reached: reach.get(reg.startPos[P.id]) || 0, exempt: !!T.prep })).sort((a, b) => (reach.get(reg.startPos[b.id]) || 0) - (reach.get(reg.startPos[a.id]) || 0) || base.indexOf(a) - base.indexOf(b))[0];
};
const startLearn = P => {
  const T = treeOf(P), why = learnBlock(T);
  if (why) { for (const x of view.querySelectorAll('.lblock')) x.remove(); const p = document.createElement('p'); p.className = 'banner stop lblock'; p.textContent = why; view.prepend(p); window.scrollTo(0, 0); return; }
  runPieces([{ P, mode: 'learn' }]);
};
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
// how far down the tree a piece sits (for the indent)
const treeDepth = (T, P, n = 0) => (P.requires.length && n < 3 ? treeDepth(T, T.P.find(x => x.id === P.requires[0]), n + 1) : n);

const vCaro = () => vTree(TREES.caro);
const vWhite = () => vTree(TREES.white);
// the Open Sicilian's address opens White with its chapter open
const vNajdorf = () => (TREES.white.off ? vTree(TREES.najdorf) : vTree(TREES.white, { show: 'najdorf' }));
function vTree(T, { show = '' } = {}) {
  caroCheckGames();
  const trees = joinedTrees(T), ctx = nowCtx();
  const dueN = sumOf(trees, t => treeDue(t).length);
  const pend = trees.map(t => ({ t, ids: CD.pendingIds(regOf(t), cardsOf(t), ctx) })).filter(x => x.ids.length);
  const pendN = sumOf(pend, x => x.ids.length), pendAt = pendN ? Math.min(...pend.map(x => CD.pendingAt(regOf(x.t), cardsOf(x.t), ctx))) : 0;
  const hhmm = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const step = openStep(trees, 0, !!T.parked), next = step.kind === 'learn' ? treeNext(step.tree) : null;
  const waiting = learnableTrees(trees), marked = next || (waiting.length ? treeNext(waiting[0]) : null); // ("Next" on one line only)
  const rowOf = (t, P) => {
    // every line can be opened any time; one whose earlier part you haven't learned is taught from move 1
    const it = pieceItem(P), st = it ? pieceStats(t, P) : null;
    return { id: P.id, route: T.route, name: P.name, sub: it && st.n ? `<br><small>${st.due ? `${st.due} of ${st.n} moves due · ` : ''}recall ${st.recall}%</small>` : '',
      tag: it ? (st.due ? `${st.due} due` : `${st.recall}%`) : P === marked ? 'Next' : 'Learn', tone: it ? (st.due ? 'acc' : 'win') : '',
      depth: t.P.some(x => x.group) ? Math.max(0, treeDepth(t, P) - 1) : treeDepth(t, P) };
  };
  const parts = chaptersOf(trees.map(t => ({ key: t.key, name: t.name, P: t.P })));
  const kept = rememberedIn(trees);
  const chapters = parts.map(c => {
    const lines = linesIn(c), n = lines.filter(P => kept.ids.has(P.id)).length;
    return { id: c.id, title: c.title, n, total: lines.length, open: c.id === show || opOpen().has(`${T.key}:${c.id}`),
      subs: c.subs.map(s => ({ title: c.subs.length > 1 ? s.title : '', sid: s.sid, spar: s.lines[0].group && SP.endLines(s.lines, pieceItem).length >= 2 ? SPT.spar : '', rows: s.lines.map(P => rowOf(TREES[s.key], P)) })) };
  });
  const main = dueN ? { id: 'rev', label: reviewLabel(dueN) } : next ? { id: 'learn', label: 'Learn the next line' } : null;
  const quiet = dueN && next ? { id: 'learn', label: 'Learn the next line' } : null;
  const reason = dueN ? textReason('Each one comes as a position on the board. Play your move from memory.')
    : next ? nextReason(next.name) : textReason(step.kind === 'blocked' ? step.why : 'Moves come back on their own schedule: the better you know one, the later.');
  const pendHtml = pendN ? `<p class="oppend" id="pend">${pendN} new move${pendN > 1 ? 's come' : ' comes'} back at ${hhmm(pendAt)} · <a href="#${T.route}" id="chk"><b>Review now</b></a></p>` : '';
  // at most 12 actions before a chapter is opened: back, the chapters, More, the buttons, and Review now where it fits
  const pendInline = 2 + chapters.length + (main ? 1 : 0) + (quiet ? 1 : 0) + 1 <= 12;
  const parked = T.parked ? `<details class="tgroup" id="parked"><summary><b>The Alapin (2.c3)</b><span class="tag">Off</span></summary><p class="note" style="margin:8px 0">Nothing from these lines comes up. Your progress is saved. To switch them back on: <a href="#openings">Openings</a>.</p><div class="list">${T.parked.map(P => `<a class="item" href="#${T.line}-${P.id}"><span><b>${esc(P.name)}</b></span>${pieceItem(P) ? '<span class="tag win">Learned</span>' : ''}</a>`).join('')}</div></details>` : '';
  const facts = trees.map(t => `<p class="opfacts">${trees.length > 1 ? `<b>${esc(t.name)}</b>` : ''}<span>you play ${t.you}</span>${treeCost(t).map(x => `<span>${esc(x)}</span>`).join('')}</p>`).join('');
  view.innerHTML = openingHtml({ key: T.key, title: T.name, backLabel: trNow('Back'), done: kept.n, prove: kept.more, total: kept.total, due: dueN, pend: resetNotice(trees) + (pendInline ? pendHtml : ''), chapters, main, quiet, reason,
    more: `${pendInline ? '' : pendHtml}${facts}${parked}${resetRow(trees)}${trees.map(treeReport).join('')}`, moreOpen: opOpen().has(`${T.key}:more`) });
  keepOpen(T.key);
  // the chapter the address names, when it is far down the page (chapters above it left open): in view, after route()'s scroll to the top
  if (show) requestAnimationFrame(() => { const d = view.querySelector(`details[data-ch="${show}"]`); if (d && d.getBoundingClientRect().top > window.innerHeight / 2) d.scrollIntoView({ block: 'start' }); });
  view.querySelector('.t2back').onclick = () => (S.navDepth > 0 ? history.back() : go('openings'));
  const keys = trees.map(t => t.key);
  if ($('#opreset')) $('#opreset').onclick = () => resetSheet(keys);
  if ($('#opundo')) $('#opundo').onclick = () => bringBack(S.opJust.keys);
  if ($('#rev')) $('#rev').onclick = () => reviewMoves({ treeKeys: keys });
  if ($('#chk')) $('#chk').onclick = ev => { ev.preventDefault(); reviewMoves({ treeKeys: keys, pending: true }); };
  if ($('#learn')) $('#learn').onclick = () => startLearn(next);
  for (const b of view.querySelectorAll('[data-spar]')) b.onclick = () => go('spar-' + b.dataset.spar);
  for (const a of view.querySelectorAll('a[data-p]')) a.onclick = ev => {
    ev.preventDefault();
    const P = pieceById(a.dataset.p);
    if (pieceItem(P)) go(treeOf(P).line + '-' + P.id); else startLearn(P);
  };
}

// ---- where your real games leave a tree ----
// Matched by position, not by move order, so transpositions count (3...Bc5 4.O-O Nf6 5.d4 reaches the Max Lange).
const posKey = c => c.fen().split(' ').slice(0, 3).join(' ');
function treeIndex(T) { return SP.treeIndex(T); } // kept on T.idx (js/spar.js); applyRep drops it when a profile swaps a tree's lines
const matchCache = new Map();
function caroMatch(g) {
  if (!hasRep()) return null;
  if (!g.san) return null;
  if (matchCache.has(g.id)) return matchCache.get(g.id);
  const T = treeForGame(g);
  const w = T ? SP.bookWalk(T, g.san, g.startFen ? null : fensOf(g)) : null; // the walk lives in js/spar.js (the Measure and the unit tests use it in node); his positions are known
  const res = w ? { T, ...w } : null;
  matchCache.set(g.id, res);
  return res;
}
const plyLabel = (L, san) => `${Math.floor(L / 2) + 1}${L % 2 ? '...' : '.'}${san}`;

/* ---- the opening panel (docs/specs/2026-12-18-opening-panel.md): the name, your repertoire, where you left it, your games ---- */
// Fills `el` for the position after `moves` (SAN from the start, or from startFen). color = the side he looks from; exclude = a game id left out of "your games".
// In the opening it is a block (name, repertoire, out of book, games); after it only the name is left.
let seenWarm = { n: -1, run: false }, seenWaiter = null;
function openingPanel(el, { moves, startFen, color, exclude = null, fen, leftColor }) {
  if (!el) return;
  const cur = moves.length, O = S.openings, trees = hasRep() ? activeTrees() : [];
  // a prep tree (of the side he looks from) is asked apart: where it answers a position his repertoire answers too, both are shown, the prep one labelled
  const preps = hasRep() ? prepTrees().filter(T => !color || T.side === color) : [];
  const onm = nameOf(moves, O, startFen), rep = repAt(trees, moves, startFen, color), left = leftAt([...trees, ...preps], moves, leftColor, startFen);
  const prep0 = preps.length ? repAt(preps, moves, startFen, color) : null;
  const prepRep = prep0 && (!rep || rep.tree.side !== prep0.tree.side || (prep0.mine && prep0.ourMove !== rep.ourMove)) ? prep0 : null;
  const leftNow = left && cur - left.ply <= 2 ? left : null; // the move that leaves it, and the one after
  const full = cur > 0 && (cur <= onm.bookPly + 2 || rep || prepRep || leftNow);
  const name = onm.name ? `<p class="opnname"><b data-notr>${esc(onm.name)}</b>${onm.eco ? ` <small data-notr>${esc(onm.eco)}</small>` : ''}</p>` : '';
  if (!full) { el.innerHTML = name ? `<div class="opn opn1" id="opening-panel">${name}</div>` : ''; return; }
  const sans = l => l.map(x => `<bdi data-notr>${esc(x)}</bdi>`).join(', ');
  let h = `<small class="opnk">Opening</small>${name}`;
  const repHtml = (r, prep) => {
    const T = r.tree, P = r.piece;
    const cr = PICS.crestOf(T);
    let x = `<p class="opnrep${prep ? ' opnprep' : ''}">${prep ? '<span class="tag acc">Prep</span> ' : ''}<span>In your</span> ${cr ? PICS.img('crest', cr, { size: 26, lang: getLang(), cls: 'crest' }) : ''}<b>${esc(T.name)}</b> · <span>${esc(P.name)}</span></p>`;
    if (r.ourMove) x += `<p><span>Your move here:</span> ${sans([r.ourMove])}${r.why ? `<br><small class="soft">${esc(r.why)}</small>` : ''}</p>`;
    else if (r.replies.length) x += `<p><span>He usually plays</span> ${sans(r.replies)}</p>`;
    return x + `<p><a class="tag opngo${prep ? ' opnprepgo' : ''}" href="#${T.line}-${P.id}">Practise this line</a></p>`;
  };
  if (rep) h += repHtml(rep, false);
  if (prepRep) h += repHtml(prepRep, true);
  if (leftNow) {
    const T = leftNow.tree;
    h += leftNow.mine
      ? `<p class="opnleft"><b><span>You left your</span> <span>${esc(T.name)}</span> <span>here:</span></b> <span>your line plays</span> ${sans(leftNow.book.slice(0, 1))}</p>`
      : `<p class="opnleft"><b>${sans([leftNow.played])} <span>is not in your prep.</span></b> <span>Your prep expects</span> ${sans(leftNow.book)}</p>`;
  }
  // "your games": the games' positions are worked out in idle slices first, so the first paint is never held up; the block is repainted when they are ready
  if (seenWarm.n !== S.games.length) {
    seenWaiter = () => { if (el.isConnected) openingPanel(el, { moves, startFen, color, exclude, fen, leftColor }); };
    if (!seenWarm.run) { seenWarm.run = true; const n = S.games.length; warmSeen(S.games, () => { seenWarm = { n, run: false }; const w = seenWaiter; seenWaiter = null; if (w) w(); }); }
  }
  const gs = exclude ? S.games.filter(g => g.id !== exclude) : S.games;
  const sc = g => { const x = S.cls[g.id] && S.cls[g.id].score; return x === 1 ? 'win' : x === 0 ? 'loss' : 'draw'; };
  // the games that reached it are all listed (one against an account closed for cheating with its badge); the wins, draws and losses count the rest
  const seenAll = cur > 0 && seenWarm.n === S.games.length ? seenIn(gs, fen, sc) : null, seenR = seenAll ? seenIn(resGames(gs), fen, sc) : null;
  const seen = seenAll && { ...seenR, n: seenAll.n, ids: seenAll.ids };
  if (seen && seen.n >= 2) {
    const open = el._seen === fen;
    h += `<p><button type="button" class="opnseen" id="opn-seen" aria-expanded="${open}"><span>You reached this position in</span> <span>${seen.n}</span> <span>games:</span> <span>${seen.w}</span> <span>${seen.w === 1 ? 'win' : 'wins'}</span>, <span>${seen.d}</span> <span>${seen.d === 1 ? 'draw' : 'draws'}</span>, <span>${seen.l}</span> <span>${seen.l === 1 ? 'loss' : 'losses'}</span></button></p>`;
    if (open) h += `<div class="list opnlist">${seen.ids.slice(0, 20).map(id => { const g = S.byId[id]; return `<a class="item" href="#game-${g.rid}"><span class="${resCls(g, sc(g))}">${wld(sc(g))}</span><span><b data-notr>${nm(g.opp)}</b> <small data-notr>${esc(shortDateL(g.end * 1000))}</small>${fpBadge(g) ? `<br>${fpBadge(g)}` : ''}</span></a>`; }).join('')}</div>`;
  }
  el.innerHTML = `<div class="opn helpbox" id="opening-panel">${h}</div>`;
  const b = el.querySelector('#opn-seen'); if (b) b.onclick = () => { el._seen = el._seen === fen ? null : fen; openingPanel(el, { moves, startFen, color, exclude, fen, leftColor }); };
}
// A game walked through its tree: the moves of yours that were cards count as practice (a due card played right is Good;
// leaving a learned line makes that card due today). Cards made after the game was played are never touched.
// A game that left a learned line also leaves a note on that card (S.meta.devs, js/cards.js): the review says what he played and what it allowed.
function gradeGameCards(g, T, { note = true } = {}) {
  const r = CD.walkGame({ reg: regOf(T), cards: cardsOf(T), g, ...nowCtx(), devs: note ? (S.meta.devs ||= {}) : null });
  if (r.grades.length) saveCards(T);
  if (r.added) saveMeta();
  return r;
}
// your real games from the last 14 days count once each
function caroCheckGames() {
  if (!hasRep()) return;
  const flagged = new Set(S.meta.caroFlag || []); let changed = false;
  // once: notes for his games of the last 14 days that were already imported (nothing is graded again, the flag is ignored)
  let noted = new Set();
  if (S.meta.devsV !== 1 && S.games.length) {
    noted = CD.backfillNotes({ games: S.games, pick: g => { const T = treeForGame(g); return T ? { reg: regOf(T), cards: cardsOf(T) } : null; }, devs: (S.meta.devs ||= {}), ...nowCtx() });
    S.meta.devsV = 1; changed = true;
  }
  for (const g of S.games.slice(0, 60)) {
    if (flagged.has(g.id)) continue;
    const r = caroMatch(g), recent = Date.now() - g.end * 1000 < 14 * DAY;
    if (r && r.who === 'me' && !pieceItem(r.P) && recent) { S.meta.learnFirst = [...new Set([r.P.id, ...(S.meta.learnFirst || [])])].slice(0, 20); changed = true; }
    if (r && recent && g.san) { const T = treeForGame(g); if (T) gradeGameCards(g, T, { note: !noted.has(g.id) }); }
    flagged.add(g.id); changed = true;
  }
  if (changed) { S.meta.caroFlag = [...flagged].slice(-300); saveMeta(); }
}
function treeReport(T) {
  const rows = S.games.map(g => ({ g, r: caroMatch(g) })).filter(x => x.r && x.r.T === T && S.cls[x.g.id]);
  if (!rows.length) return `<section class="card"><h2>Your games</h2><p class="note">No games in this opening yet. After you import some, you'll see here where each game left your tree, and lines you forget come back for review.</p></section>`;
  const rrows = rows.filter(x => !voidRes(x.g)), pts = rrows.reduce((a, x) => a + S.cls[x.g.id].score, 0); // the points: only games whose result counts
  const newLines = {};
  for (const { r } of rows) if (r.who === 'him') { const k = plyLabel(r.L, r.played); newLines[k] = (newLines[k] || 0) + 1; }
  const nl = Object.entries(newLines).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const learnedOnly = rows.filter(x => x.r.who === 'me' && pieceItem(x.r.P));
  // White: how you score against each of Black's replies (games that got past Black's first move)
  let byGroup = '';
  if (T.side === 'w') {
    const G = {};
    for (const { g, r } of rrows) if (r.L >= 2 && r.P.group) { const x = (G[r.P.group] ||= { n: 0, p: 0 }); x.n++; x.p += S.cls[g.id].score; }
    byGroup = `<div class="list" style="margin-bottom:12px">${Object.entries(G).sort((a, b) => b[1].n - a[1].n).map(([k, x]) => {
      const pc = Math.round(x.p / x.n * 100);
      return `<div class="item"><span><b>${esc(k.replace(/^The start, and the Max Lange/, 'Two Knights and Max Lange'))}</b><br><small>${x.p} of ${x.n} points</small></span><span class="tag ${pc >= 55 ? 'win' : pc < 45 ? 'loss' : ''}">${pc}%</span></div>`;
    }).join('')}</div>
    <p class="note" style="margin:0 0 10px">${learnedOnly.length ? `${learnedOnly.length} game${learnedOnly.length > 1 ? 's' : ''} left a line you had already learned. Those lines are back in your reviews.` : 'Most of these games were played before you learned the lines. They show where your opponents really go.'} Your last games:</p>`;
  }
  return `<section class="card"><h2>Your games · ${pts} of ${rrows.length} points</h2>${byGroup}
    <div class="list">${rows.slice(0, T.side === 'w' ? 6 : 12).map(({ g, r }) => {
      const c = S.cls[g.id], res = c.score === 1 ? 'win' : c.score === 0 ? 'loss' : '';
      const what = r.who === 'end' ? (r.short ? `The game ended after ${plyLabel(r.L - 1, g.san[r.L - 1])}, still inside your lines` : ['Played your line to the end', r.P.name]) : r.who === 'me' ? `You played ${plyLabel(r.L, r.played)}. Your line: ${plyLabel(r.L, r.book)}` : `He played ${plyLabel(r.L, r.played)}, which your tree doesn't cover yet`;
      return `<div class="item nochev"><a href="#game-${g.rid}" style="display:flex;align-items:center;gap:12px;flex:1;min-width:0;color:inherit;text-decoration:none"><span class="${resCls(g, res)}">${wld(res)}</span><span><b>${nm(g.opp)}</b><br><small>${(Array.isArray(what) ? what : [what]).map(x => `<span>${esc(x)}</span>`).join(' · ')} · <span data-notr>${esc(shortDateL(g.end * 1000))}</span></small>${fpBadge(g) ? `<br>${fpBadge(g)}` : ''}</span></a><a class="tag" href="#${T.line}-${r.P.id}">Line</a></div>`;
    }).join('')}</div>
    ${nl.length ? `<p class="note" style="margin-top:10px">Lines your opponents play that aren't in your tree yet: ${nl.map(([k, n]) => `${esc(k)}${n > 1 ? `, ${n} games` : ''}`).join('; ')}.</p>` : ''}</section>`;
}

// A trap worth knowing, shown on the line pages where it can happen (checked: legal, ends in mate)
const SMOTHER = 'Nd6 is mate: your e7 pawn can\'t take the knight, because his queen on e2 pins it to your king. If you answer Nxe4 with ...Nd7 instead of ...Bf5, never follow with ...Ngf6 while his queen is on e2.';
const TRAPS = {
  main1: { start: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7', moves: 'Qe2 Ngf6 Nd6#', text: SMOTHER },
  'main-nd2': { start: 'e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nd7', moves: 'Qe2 Ngf6 Nd6#', text: SMOTHER },
  'two-knights': { start: 'e4 c6 Nc3 d5 Nf3 dxe4 Nxe4 Nd7', moves: 'Qe2 Ngf6 Nd6#', text: 'Against the Two Knights you pin with ...Bg4, but this trap waits if you ever take on e4 instead. ' + SMOTHER },
};
const sanLine = (sans, from = new Chess()) => { const c = from; const u = []; for (const m of sans.split(' ')) u.push(c.move(m).lan); return { fen: c.fen(), u }; };
const vWhiteLine = (...parts) => vCaroLine(...parts);
const vDTree = () => vTree(TREES.d);
function vCaroLine(...parts) {
  const P0 = pieceById(parts.join('-')); if (!P0) return go('openings');
  const T = treeOf(P0);
  // if the earlier part of this line isn't learned yet, teach every move from move 1 (the quiz stays where it was)
  const P = { ...P0, why: fullWhy(P0), qFrom: P0.from, from: treeUnlocked(T, P0) ? P0.from : 0 };
  const moves = P.moves.split(' ');
  const end = sanLine(P.moves);
  const label = n => `${n % 2 === 0 ? (n / 2 + 1) + '.' : (n - 1) / 2 + 1 + '...'}${moves[n]}`;
  const parked = !!T.parked && T.parked.includes(P0);
  const it = pieceItem(P0), st = it && !parked ? pieceStats(T, P0) : null;
  // the quiz comes before the first of my own moves with that name (the same move name can come earlier for the other side)
  const Q = P.quiz; let qk = quizPly(moves, P0.from, T.side === 'w' ? 0 : 1, Q); // the same rule as piece(): my own move, from the line's first new move on (OP-2)
  if (qk < 0) qk = Math.max(0, moves.indexOf(Q.before));
  const qfen = sanLine(moves.slice(0, qk).join(' ')).fen;
  const wrong = Q.options.filter((o, i) => i !== Q.answer && typeof o === 'object');
  const trap = TRAPS[P.id] || P0.trap;
  // the board screen (js/bscreen.js): the board, the moves, one sentence of the plan, one main button; the rest behind one closed "More"
  const due = st ? st.due : 0;
  view.innerHTML = bsHtml(topbar(P.name, { sub: parked ? 'Switched off' : it ? `Learned · ${!st.n ? 'no moves yet' : due ? `${due} of ${st.n} moves due` : `next move ${egDaysLike(st.nextDue)}`}` : 'Not learned yet', close: T.route }),
    { nav: navHtml(), extra: `<p class="linemoves">${moves.map((m, n) => `${n % 2 === 0 ? (n / 2 + 1) + '.' : ''}${m}`).join(' ')}</p>` });
  view.querySelector('.panel.bs').dataset.page = 'line';
  $('#prompt').innerHTML = `<span data-notr>${esc(firstSentence(trNow(P.plan.text)))}</span>`;
  $('#why').innerHTML = `${parked ? '<div class="helpbox warn" id="parkednote"><p>This line is switched off, so nothing from it comes up. Your progress is saved. To switch it back on: <a href="#openings">Openings</a>.</p></div>' : ''}
    ${moreHtml(`<div id="expl" class="explwrap"></div>
      <div class="helpbox"><p><b>The plan from here</b></p><p>${esc(P.plan.text)}</p></div>
      ${P0.from >= 2 ? leadRow() : ''}
      ${wrong.length ? `<h3>Natural moves that are wrong</h3><div class="list">${wrong.map((o, i) => `<button type="button" class="item" data-w="${i}"><span><b>${esc(o.t)}</b></span></button>`).join('')}</div><div id="wwhy"></div>` : ''}
      ${trap ? `<h3>A trap to know</h3><div class="helpbox warn"><p>${esc(trap.text)}</p><div id="trap"></div></div>` : ''}
      ${parked ? '' : '<button type="button" class="alt" id="play">Play on from here</button>'}`, { id: 'lmore', cls: 'lmore' })}`;
  $('#act').innerHTML = parked ? btns(['play', 'Play on from here'])
    : !it || due ? btns(['sparit', 'Play it out', 'alt'], ['rev', it ? 'Review it' : 'Learn it'])
    : btns(['sparit', 'Play it out']);
  board = new Board($('#b'), { fen: end.fen, orientation: T.side });
  board.lastMove(end.u[end.u.length - 1]);
  let shownU = end.u; // the moves from move 1 to the position on the board (the trap's steps: boardDemo's from)
  anaHere(() => ({ moves: shownU, color: T.side }));
  // ◀ ▶ under the board: the line's moves, from move 1 to its end
  const lfens = fensFrom(ANA_START, end.u); let lat = end.u.length;
  // what people play from the position on the board, with the line's own move marked and how popular it is (the line's end: no move to mark)
  const paintExpl = () => {
    const fen = lfens[lat], mine = lat < moves.length ? moves[lat] : null, yours = new Chess(fen).turn() === T.side;
    explorerAt($('#expl'), { fen, mark: mine ? { san: mine } : null, markLabel: yours ? 'Your move' : 'In your line', markSays: yours ? 'Your line plays' : 'Your line expects',
      onPlay: san => { const u = sanToUci(fen, san); if (u) openAnalysis(ANA_START, T.side, here(), { moves: [...shownU, u] }); } });
  };
  boardNav({ at: () => lat, n: () => end.u.length, noLive: true, go: async p => { lat = Math.max(0, Math.min(p, end.u.length)); shownU = end.u.slice(0, lat); await board.set(lfens[lat], true); board.lastMove(lat ? end.u[lat - 1] : null); paintExpl(); } });
  paintExpl();
  for (const b of view.querySelectorAll('[data-w]')) b.onclick = async () => {
    const o = wrong[+b.dataset.w]; shownU = end.u.slice(0, qk);
    await board.set(qfen, false); if (qk > 0) board.lastMove(sanLine(moves.slice(0, qk).join(' ')).u[qk - 1]);
    try { const m = new Chess(qfen).move(o.san); board.arrow(m.from + m.to, 'bad'); } catch (e) { /* not a move */ }
    $('#wwhy').innerHTML = `<div class="helpbox warn"><p><b>${qk > 0 ? `After ${esc(label(qk - 1))}: ` : ''}${esc(o.t)}?</b></p><p>${esc(o.why)}</p><p>The right move is ${esc(Q.before)}.</p></div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  if (trap) {
    const st = sanLine(trap.start), tm = sanLine(trap.moves, new Chess(st.fen));
    boardDemo($('#trap'), { start: st.fen, moves: tm.u, me: T.side, firstLast: st.u[st.u.length - 1], from: { start: ANA_START, moves: st.u } });
    // (◀ ▶ keep the page where it is: the board above is sticky, so it is in view; a jump to the top on each tap was Or's complaint, 2026-12-18)
  }
  wireLead();
  if ($('#rev')) $('#rev').onclick = () => (it ? reviewMoves({ only: new Set([P0.id]), nothing: 'Nothing from this line is due.' }) : startLearn(P0));
  if ($('#sparit')) $('#sparit').onclick = () => (it ? go(`spar-${T.key}-p-${P0.id}`) : learnThenSpar(T, P0));
  $('#play').onclick = () => {
    cleanup();
    view.innerHTML = `${topbar(P.name, { sub: `Play on · You are ${T.you}. The engine plays ${T.him}.`, close: T.line + '-' + P.id })}
      <div class="boardwrap"><div class="board" id="b"></div></div>
      <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"></div><p class="note"><b>The plan:</b> ${esc(P.plan.text)}</p><div class="row" id="actions"></div></section>`;
    board = new Board($('#b'), { fen: end.fen, orientation: T.side });
    playOut({ startFen: end.fen, color: T.side, lastUci: end.u[end.u.length - 1], from: { start: ANA_START, moves: end.u }, title: 'The line is over: now play the middlegame.', onExit: () => go(T.line + '-' + P.id) });
  };
}
const egDaysLike = due => { const days = CD.daysBetween(localDate(), due); return days <= 0 ? 'due now' : days === 1 ? 'tomorrow' : `in ${days} days`; };

// Learning a new piece (a queue of pieces): guided with reasons and the question, then from memory until clean, then the plan.
// Reviewing is by move, not by line: see reviewMoves.
// onDone (sparring's "Learn this line, then spar it"): called when the queue is learned, in place of the result screen
function runPieces(queue, { onDone = null } = {}) {
  if (!queue.length) return;
  enterSession();
  const T = treeOf(queue[0].P);
  let qi = 0;
  const nextPiece = () => {
    cleanup();
    if (qi >= queue.length && onDone) return onDone();
    if (qi >= queue.length) return surAfter(queue.map(q => ({ moves: q.P.moves, side: T.side })), () => {
      cleanup();
      const nx = treeNext(T), block = nx ? learnBlock(T) : '', more = !!nx && !block, last = queue[queue.length - 1].P;
      const r = rememberedIn([T]);
      resultScreen(T.name, T.route, 'Done',
        `<p>${rememberText(r.n, r.total, r.more)}${r.more ? '' : '.'}${nx ? ` <span>Next:</span> <span>${esc(nx.name)}</span>.` : ''}</p>${block ? `<p class="note">${esc(block)}</p>` : ''}`,
        more ? '<button type="button" class="alt" id="sparit">Play it out</button><button type="button" id="more">Learn the next one</button>'
          : '<button type="button" class="alt" id="totree">Back to the opening</button><button type="button" id="sparit">Play it out</button>');
      if (more) $('#more').onclick = () => startLearn(nx);
      else $('#totree').onclick = () => go(T.route);
      $('#sparit').onclick = () => go(`spar-${T.key}-p-${last.id}`);
    });
    const { P } = queue[qi];
    piece(P, 'learn', () => { qi++; nextPiece(); });
  };
  nextPiece();
}

// ---- reviewing by move: the cards that are due, in short runs along the lines they belong to ----
// opts: treeKeys (only these trees), only (a Set of piece ids), pending (also the new moves waiting for their second look), nothing (the message when nothing is due)
function reviewMoves({ only = null, treeKeys = null, pending = false, nothing = 'Nothing is due right now.' } = {}) {
  const TS = (treeKeys || only ? allTrees() : planTrees()).filter(T => !treeKeys || treeKeys.includes(T.key)); // one tree or one line: any tree; else the daily plan's
  const learned = new Set(Object.values(S.deck).filter(x => x.kind === 'caro2').map(x => x.piece));
  const cap = only || treeKeys ? null : planTake('cards'); // from Today's plan: the planned number of cards
  const out = CD.buildRuns({ regs: TS.map(regOf), cards: Object.fromEntries(TS.map(T => [T.key, cardsOf(T)])), learned, ...nowCtx(), pending, only, ...(cap ? { max: cap.n } : {}) });
  if (!out.runs.length) { for (const x of view.querySelectorAll('.lblock')) x.remove(); const p = document.createElement('p'); p.className = 'banner stop lblock'; p.textContent = nothing; view.prepend(p); return; }
  reviewSession(out);
}
function reviewSession({ runs, total }) {
  enterSession(); paceStart('card', total);
  const sess = { total, answered: 0, right: 0, slips: [], redo: false, redoTotal: 0, redoDone: 0, tally: true }; // tally: its runs go into the day's `runs` and `clean`
  paceCount(() => sess.answered);
  let queue = runs.slice();
  const done = runs.map(r => ({ moves: r.P.moves, side: allTrees().find(T => T.key === r.tree).side })); // the lines of this session
  const endScreen = () => {
    cleanup();
    for (const t of document.querySelectorAll('.xptoast')) t.remove();
    const groups = new Map();
    for (const x of sess.slips) { const g = groups.get(x.P.id) || groups.set(x.P.id, { P: x.P, labels: [] }).get(x.P.id); g.labels.push(plyLabel(x.ply, regOf(x.T).cards.get(x.id).san)); }
    const tomorrow = sess.slips.length;
    const left = allDueN();
    resultScreen('Opening moves', 'openings', `${sess.right} of ${sess.total} right first time`,
      `${sess.slips.length ? `<p>${sess.slips.length === 1 ? 'This one comes' : 'These come'} back tomorrow:</p>${[...groups.values()].map(g => `<p><b>${esc(g.P.name)}</b><br>${esc(g.labels.join(', '))}</p>`).join('')}` : '<p>Every move came to you first time.</p>'}
       ${tomorrow ? `<p>Tomorrow: ${tomorrow} move${tomorrow === 1 ? '' : 's'} come${tomorrow === 1 ? 's' : ''} back.</p>` : ''}`,
      `<button type="button" class="alt" id="hub">Done</button>${left ? `<button type="button" id="more">Review ${left} more</button>` : ''}`);
    $('#hub').onclick = () => go('openings');
    if ($('#more')) $('#more').onclick = () => reviewMoves();
  };
  const next = () => {
    cleanup();
    if (!queue.length && !sess.redo && sess.slips.length) {
      // the slipped cards once more at the end (not graded again)
      sess.redo = true; sess.redoTotal = sess.slips.length;
      const by = new Map();
      for (const x of sess.slips) { const key = x.T.key + ':' + x.P.id; (by.get(key) || by.set(key, { tree: x.T.key, P: x.P, asks: [] }).get(key)).asks.push({ id: x.id, ply: x.ply }); }
      queue = [...by.values()].map(r => { r.asks.sort((p, q) => p.ply - q.ply); r.start = Math.max(0, r.asks[0].ply - 4); return r; });
    }
    if (!queue.length) return surAfter(done, endScreen);
    pieceRun(queue.shift(), sess, next);
  };
  next();
}
// ---- the game note on a card (docs/specs/2026-12-16-your-book.md) ----
// The note of a card in this run, when it should still be shown (not shown twice in a session, never after two sessions).
const noteOf = (reg, id, sess) => { const n = (S.meta.devs || {})[id]; return n && reg.cards.has(id) && (n.shown || 0) < 2 && !(sess.noted && sess.noted.has(id)) ? n : null; };
const notePrompt = n => `<div class="helpbox note" id="note"><p>In your game against <span data-notr>${nm(n.opp)}</span> on <span data-notr>${esc(shortDateL(n.end * 1000))}</span> you played ${esc(n.played)} here${n.n > 1 ? `, in ${n.n} games` : ''}.</p></div>`;
// What the note says after the answer: the quiz reason, the cost, or "not your line", then maybe the look-alike line. -> { html, demo }
function noteBox(T, reg, id, n) {
  const b = CD.noteBranch({ reg, id, note: n, learned: P => !!pieceItem(P), whyOf: fullWhy });
  if (!b) return null;
  let h = '', demo = null;
  if (b.kind === 'quiz') h = `<p>${esc(b.why)}</p>`;
  else if (b.kind === 'cost') {
    h = `<p>${esc(n.played)} dropped your chances from ${n.wb}% to ${n.wa}%.${b.pvSan.length ? ` <span>His best answer: ${esc(b.pvSan.slice(0, 4).join(' '))}.</span>` : ''}</p>`;
    if (b.pvSan.length) { h += '<div id="ndemo"></div>'; demo = { start: b.after, moves: n.pv.slice(0, b.pvSan.length), me: T.side, firstLast: n.playedUci }; }
  } else h = b.bookWhy ? `<p>${esc(n.played)} is not your line here. Your line is ${esc(b.book)}:</p><p>${esc(b.bookWhy)}</p>` : `<p>${esc(n.played)} is not your line here. Your line is ${esc(b.book)}.</p>`;
  if (b.look) h += `<p>${esc(n.played)} is your move in <b>${esc(b.look.P.name)}</b>.</p><p>Here ${b.look.diffs.map(d => `<span>${esc(d)}</span>`).join('; ')}.</p>`;
  return { html: `<div class="helpbox note" id="notebox">${h}</div>`, demo };
}
// How long the board waits between moves it plays by itself (his moves, the replay): Fast 250 ms, Normal 700 ms, Slow 1200 ms. Set on the Me page.
const moveWait = () => CD.speedMs(PREF.speed);
// Lead-in moves (Or, 2026-12-21: "it's faster but much less memorising"): the moves before the part of a line being learned or reviewed.
// PREF.leadin 'me' (the default): he plays his own moves from move 1 and his replies play themselves, quickly; 'auto': the known start plays itself.
const leadMe = () => PREF.leadin !== 'auto';
const leadWait = () => Math.min(moveWait(), 250); // his reply inside the lead-in: a short animation, no pause
const leadLabel = () => (PREF.leadin === 'auto' ? 'Played for me' : 'I play them');
const leadRow = () => `<p class="leadrow"><span>Lead-in moves:</span> <button type="button" class="alt leadtog" id="leadtog" data-leadtog><span>${leadLabel()}</span></button></p>`;
// the small toggle on a line screen: flips the setting, says so, and tells the screen (onChange)
function wireLead(onChange = null) {
  const b = document.querySelector('[data-leadtog]'); if (!b) return;
  b.onclick = () => { setPref('leadin', PREF.leadin === 'auto' ? 'me' : 'auto'); b.querySelector('span').textContent = leadLabel(); if (onChange) onChange(); };
}
/* ---- ◀ ▶ under the board (Or 2026-12-18: "Learning an opening I need ◀ ▶ buttons"), as the review has them ---- */
// navHtml(): the row, inside .boardwrap under the board. boardNav(api): api = { at() (the step shown while he browses back, null = the live
// position), n() (the live step), go(p), live(), more() (▶ on the live position may show the next move: the learn step), show(),
// noLive (a step-through with no live position: ▶| is its end), yieldToDemo (← → are a step-through's on screen when there is one) }.
// ◀ ▶ |◀ ▶| and ← → Home End on a computer; "Back to the current move" while he browses. Browsing never changes the round, slips or grades.
let NAVP = null; // the shown row's paint (barPaint calls it after a change on screen)
const navHtml = (off = false) => `<div class="nav bnav" id="bnav"><button type="button" id="nfirst" aria-label="Start"${off ? ' disabled' : ''}>|◀</button><button type="button" id="nprev" aria-label="Back"${off ? ' disabled' : ''}>◀</button><button type="button" class="nnow" id="nnow" hidden>Back to the current move</button><button type="button" id="nnext" aria-label="Forward"${off ? ' disabled' : ''}>▶</button><button type="button" id="nlast" aria-label="End"${off ? ' disabled' : ''}>▶|</button></div>`;
function boardNav(api) {
  const el = $('#bnav'); if (!el) return null;
  const q = id => el.querySelector('#' + id), bF = q('nfirst'), bP = q('nprev'), bN = q('nnext'), bL = q('nlast'), bNow = q('nnow');
  const live = () => !api.noLive && api.at() == null;
  const cur = () => { const a = api.at(); return a == null ? api.n() : a; };
  const paint = () => {
    if (!el.isConnected) return;
    const c = cur(), n = api.n(), lv = live(), more = !!(lv && api.more && api.more()), off = !!(api.off && api.off());
    bF.disabled = bP.disabled = off || c <= 0;
    bN.disabled = off || (api.noLive ? c >= n : lv && !more); bL.disabled = off || (api.noLive ? c >= n : lv);
    bNow.hidden = off || api.noLive || lv;
  };
  const after = async f => { await f(); paint(); };
  bF.onclick = () => after(() => api.go(0));
  bP.onclick = () => after(() => api.go(cur() - 1));
  bN.onclick = () => after(async () => { if (!live()) return api.go(cur() + 1); if (api.more && api.more()) return api.show(); });
  bL.onclick = () => after(() => (api.noLive ? api.go(api.n()) : api.live()));
  bNow.onclick = () => after(() => api.live());
  const key = e => {
    if (!el.isConnected) { document.removeEventListener('keydown', key, true); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test((e.target && e.target.tagName) || '')) return;
    if (api.yieldToDemo && document.querySelector('#view .demo')) return; // (a step-through on screen keeps ← →)
    const b = { ArrowLeft: bP, ArrowRight: bN, Home: bF, End: bL }[e.key]; if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (!b.disabled) b.click();
  };
  document.addEventListener('keydown', key, true); LEAVERS.add(() => document.removeEventListener('keydown', key, true));
  NAVP = paint; paint();
  return paint;
}
// a read-only walk through positions (fens[0..n], n = the live one) with Board.view/unview: the surprise after its answer
function viewWalk(fens, ucis) {
  let at = null, token = 0;
  const api = {
    at: () => at, n: () => fens.length - 1,
    async go(p) { p = Math.max(0, Math.min(p, fens.length - 1)); if (p >= fens.length - 1) return api.live(); const t = ++token; await board.busy; if (t !== token) return; at = p; await board.view(fens[p], p ? ucis[p - 1] : null, true); },
    async live() { ++token; if (at == null) return; at = null; await board.unview(); },
  };
  return api;
}
const fensFrom = (start, ucis) => { const c = new Chess(start), out = [c.fen()]; for (const u of ucis) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { break; } out.push(c.fen()); } return out; };
// Browsing a line: its played moves are chips. A tap shows that position, read-only (input off); the live position, its marks and
// its input come back untouched (Board.view / unview). The line's own flow pauses meanwhile (`idle()`), so nothing is graded or skipped.
function lineBrowser({ board, fenAt, ucis, heLabel, getK, repaint }) {
  const lm = $('#lm'), msg = $('#msg'), panel = lm.closest('.panel'), sid = SID, alive = () => sid === SID && lm.isConnected;
  let at = null, saved = null, token = 0, pend = 0; // pend: a look is asked for and waits for a move to land; the line's flow waits for it too
  const hold = () => { if (!saved) saved = { cls: msg.className, html: msg.innerHTML }; };
  const say = t => { msg.className = 'msg'; msg.textContent = t; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // a look that landed after the live position was asked for again must not stay on the board
  const strayView = () => { if (at == null && alive() && board.viewing) board.unview(); };
  const api = {
    at: () => at,
    // the position after p moves (p = getK() is the live one)
    async go(p) {
      token++; const t = token; pend++;
      try { await board.busy; } finally { pend--; } // a move still sliding: look at it after it lands
      if (!alive() || t !== token) return;
      const k = getK();
      p = Math.max(0, Math.min(p, k));
      if (p >= k) return api.live();
      hold(); at = p; // (set in the same breath as the wait ends, so the line's flow does not slip past)
      say(p ? `Viewing ${heLabel(p - 1)}. Tap the last move or press → to go back.` : 'Viewing the start position. Tap the last move or press → to go back.');
      repaint(); if (NAVP) NAVP();
      await board.view(fenAt(p), p ? ucis[p - 1] : null, true);
      if (t !== token) strayView();
    },
    async live() {
      token++;
      if (!alive()) return;
      if (at == null && !board.viewing) return;
      at = null;
      if (saved) { msg.className = saved.cls; msg.innerHTML = saved.html; saved = null; }
      repaint(); if (NAVP) NAVP();
      await board.unview();
    },
    async replay() {
      const t = ++token; pend++;
      try { await board.busy; } finally { pend--; }
      if (!alive() || t !== token) return;
      const k = getK(); if (k < 1) return;
      hold(); at = 0; say('Replaying from move 1. Tap a move to stop.'); repaint();
      await board.view(fenAt(0), null, false); if (t !== token) return strayView();
      for (let p = 1; p <= k; p++) {
        await sleep(moveWait()); if (t !== token || !alive()) return;
        at = p; repaint(); await board.view(fenAt(p), ucis[p - 1], true); if (t !== token) return strayView(); if (!alive()) return;
      }
      await sleep(moveWait()); if (t !== token || !alive()) return;
      await api.live();
    },
    // the line's own flow waits here while a position is being viewed
    async idle() { while ((at != null || pend > 0 || ANA) && alive()) await sleep(80); }, // (and while the analysis board is open over it)
  };
  lm.addEventListener('click', e => { const sp = e.target.closest('span[data-n]'); if (sp && +sp.dataset.n < getK()) api.go(+sp.dataset.n + 1); });
  lm.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const sp = e.target.closest('span[data-n]'); if (sp && +sp.dataset.n < getK()) { e.preventDefault(); api.go(+sp.dataset.n + 1); } } });
  // while viewing, a tap anywhere else in the panel only brings the live position back
  panel.addEventListener('click', e => { if (at == null || e.target.closest('#lm, #rp')) return; e.stopPropagation(); e.preventDefault(); api.live(); }, true);
  const rp = $('#rp'); if (rp) rp.onclick = () => api.replay();
  const key = e => {
    if (!lm.isConnected) { document.removeEventListener('keydown', key); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test((e.target && e.target.tagName) || '') || document.querySelector('.demo')) return;
    const k = getK(), cur = at ?? k; let p;
    if (e.key === 'ArrowLeft') p = cur - 1; else if (e.key === 'ArrowRight') p = cur + 1; else if (e.key === 'Home') p = 0; else if (e.key === 'End') p = k; else return;
    if (at == null && p >= k) return;
    e.preventDefault(); api.go(p);
  };
  document.addEventListener('keydown', key);
  LEAVERS.add(() => document.removeEventListener('keydown', key));
  if (/[?&]dev\b/.test(location.search)) { api.dbg = () => ({ at, pend, token, saved: !!saved, viewing: board.viewing }); window.__br = api; } // dev only: for the e2e
  return api;
}
// One run along a line: it starts two of your moves before the first card to ask, plays his moves and your other moves itself,
// and stops at each card. A slip costs that card only: a hint, then the move and its reason.
function pieceRun(run, sess, done) {
  const T = TREES[run.tree], reg = regOf(T), mine = T.side === 'w' ? 0 : 1;
  const P = { ...run.P, why: fullWhy(run.P) };
  const sidP = SID, moves = P.moves.split(' ');
  const ucis = []; { const c = new Chess(); for (const m of moves) ucis.push(c.move(m).lan); }
  const fenAt = n => { const c = new Chess(); for (let j = 0; j < n; j++) c.move(moves[j]); return c.fen(); };
  const label = n => `${n % 2 === 0 ? (n / 2 + 1) + '.' : ''}${moves[n]}`;
  const heLabel = n => `${n % 2 === 0 ? (n / 2 + 1) + '.' : (n - 1) / 2 + 1 + '...'}${moves[n]}`;
  const asks = new Map(run.asks.map(a => [a.ply, a.id])), lastAsk = run.asks[run.asks.length - 1].ply;
  const firstAsk = run.asks[0].ply;
  let k = leadMe() ? 0 : run.start, tries = 0, slipped = false, wrong = [], curNote = null, leadNow = false, leadSlips = 0;
  // A review's first asks count in the day's record: `runs`, and `clean` for a run with no slip on any of his moves, lead-in included
  // (docs/specs/2026-12-24-remembering-openings.md). Only with "I play them" from start to end; no page shows the two numbers.
  let whole = leadMe(), dirty = false;
  const tally = () => { if (!sess.tally || sess.redo || !whole) return; const d = daily(); d.runs = (d.runs || 0) + 1; d.clean = (d.clean || 0) + (dirty ? 0 : 1); saveMeta(); };
  // one of his own moves before the last card that is not itself a card to ask (the lead-in): he plays it when PREF.leadin is 'me'; a slip there shows the move and counts for its card (leadSlip)
  const isLead = () => leadMe() && k < lastAsk && !asks.has(k) && CD.isMine(T.side, k);
  sess.noted ||= new Set();
  const total = sess.redo ? sess.redoTotal : sess.total, doneN = sess.redo ? sess.redoDone : sess.answered;
  view.innerHTML = bsHtml(topbar(T.name, { sub: sess.redo ? 'One more look at the ones you missed' : `You play ${T.you}`, cnt: `${Math.min(doneN + 1, total)} / ${total}`, pct: doneN / total * 100, close: sess.close || T.route }),
    { nav: navHtml(), extra: `<p class="linemoves br" id="lm">${moves.map((m, n) => `<span data-n="${n}"></span>`).join(' ')}</p>` });
  menuAdd(view, [k > 0 && ['rp', '▶ Replay from move 1'], firstAsk >= 2 && ['leadtog', `Lead-in moves: <span>${leadLabel()}</span>`, 'data-leadtog']]);
  board = new Board($('#b'), { fen: fenAt(k), orientation: T.side, onMove: (uci, san) => onMove(uci, san) });
  if (k > 0) board.lastMove(ucis[k - 1]);
  const br = lineBrowser({ board, fenAt, ucis, heLabel, getK: () => k, repaint: () => paint() });
  anaHere(() => ({ moves: lineShown({ ucis, k, at: br.at() }), color: T.side })); // the line from move 1 up to the card (or the browsed move)
  boardNav({ at: () => br.at(), n: () => k, go: p => br.go(p), live: () => br.live(), yieldToDemo: true }); // a card: ▶ stops at the move he is asked
  if (window.__ct) window.__ct.run = { k: () => k, tries: () => tries, slipped: () => slipped, sess, id: () => asks.get(k), tree: T.key, lead: () => leadNow, leadSlips: () => leadSlips, firstAsk, moves };
  view.querySelector('.topbar').classList.toggle('redo', sess.redo);
  const paint = () => {
    for (const sp of $('#lm').querySelectorAll('span')) {
      const n = +sp.dataset.n;
      sp.className = n < k ? 'done' : n === k ? 'now' : '';
      sp.textContent = n < k ? label(n) : n === k ? (n % 2 === 0 ? `${n / 2 + 1}.…` : '…') : '';
      if (n < k) { sp.setAttribute('role', 'button'); sp.tabIndex = 0; if (n === k - 1) sp.classList.add('last'); if (br.at() != null && n === br.at() - 1) sp.classList.add('view'); } else { sp.removeAttribute('role'); sp.removeAttribute('tabindex'); }
    }
    stripShow();
  };
  const say = (t, cls = '') => { $('#msg').className = 'msg ' + cls; $('#msg').textContent = t; };
  const stripShow = () => { const lm = $('#lm'), on = lm.querySelector('.now, .view') || lm.lastElementChild; lm.scrollLeft = Math.max(0, on.offsetLeft - lm.offsetLeft - lm.clientWidth / 2); };
  const played = () => (k > 0 ? `${T.him} played ${heLabel(k - 1)}. ` : '');
  let askNote = '';
  // the question: one sentence and a quiet Hint
  const askScreen = () => {
    bsSet(view, 'ask', { msg: curNote ? 'Your move.' : `${played()}Your move.`, say: '', why: curNote ? notePrompt(curNote) : '', small: askNote ? `<span id="asknote">${esc(askNote)}</span>` : '', act: btns(['hint', slipped ? 'Show move' : 'Hint', 'alt']) });
    $('#hint').onclick = hint;
  };
  // the first tap marks the piece (a miss, as a wrong move is), the second shows the move
  const hint = () => {
    if (slipped) return reveal('Answer');
    slip(); board.mark(ucis[k].slice(0, 2), 'hint'); hintNext(); say('The marked piece moves. It counts as a miss.');
  };
  const grade = sess.grade || gradeCard; // the prep's drill grades a card at most once a day (docs/specs/2026-12-18-prep.md D7)
  const slip = () => {
    if (slipped) return; slipped = true; dirty = true;
    if (!sess.redo) { if (!missed(asks.get(k))) { grade(T, asks.get(k), 1); sess.slips.push({ T, P: run.P, id: asks.get(k), ply: k }); } }
    else (sess.redoSlips ||= []).push({ T, P: run.P, id: asks.get(k), ply: k }); // (the prep's drill asks these again until they come right)
  };
  // A forgotten lead-in move (docs/specs/2026-12-24-remembering-openings.md): a slip of its card, once a day per move. It joins the session's
  // slips (asked again at the end, back tomorrow); if a later run of this session asks the card too, its answer there grades nothing.
  const missed = id => !!sess.missed && sess.missed.has(id);
  const leadSlip = () => {
    const id = CD.cardIdAt(reg, CD.posKey(fenAt(k)), moves[k]), c = id && cardsOf(T)[id];
    if (!c || (c.last && CD.localDate(c.last) === nowCtx().today)) return;
    (sess.missed ||= new Set()).add(id);
    grade(T, id, 1);
    const x = { T, P: run.P, id, ply: k };
    sess.slips.push(x); if (sess.redo) (sess.redoSlips ||= []).push(x);
  };
  async function step() {
    board.disable(); // no input while his moves and the known start play by themselves: a tap there is not a slip (enabled again below)
    leadNow = false;
    await br.idle(); if (sidP !== SID) return;
    while (k <= lastAsk && !asks.has(k) && !isLead()) {
      paint(); await new Promise(r => setTimeout(r, leadMe() && k < firstAsk ? leadWait() : moveWait())); if (sidP !== SID) return; await br.idle(); if (sidP !== SID) return;
      await board.play(ucis[k], true); sfx.move(); k++;
    }
    if (sidP !== SID) return;
    await br.idle(); if (sidP !== SID) return;
    paint();
    if (k > lastAsk) return done();
    board.clearArrows(); board.clearMarks('hint');
    if (isLead()) { // a lead-in move of his: he plays it from memory, lightly graded
      leadNow = true; tries = 0; slipped = false; wrong = [];
      bsSet(view, 'ask', { msg: `${played()}Your move: you know this part already.`, say: '', why: '', small: '', act: '' }); board.enable(T.side); return;
    }
    tries = 0; slipped = false; wrong = [];
    if (sess.onAsk) sess.onAsk(asks.get(k));
    curNote = noteOf(reg, asks.get(k), sess);
    if (curNote) { sess.noted.add(asks.get(k)); curNote.shown = (curNote.shown || 0) + 1; saveMeta(); }
    askNote = !curNote && sess.askNote ? sess.askNote(asks.get(k)) : ''; // (the prep's drill: "Already reviewed today")
    { const dn = sess.redo ? sess.redoDone : sess.answered, cn = view.querySelector('.topbar .cnt'); if (cn) cn.textContent = `${Math.min(dn + 1, total)} / ${total}`; } // the count moves on with the next card, not while this answer is up
    askScreen();
    board.enable(T.side);
  }
  // the move and its reason: one sentence here, the rest (your game's note, the other reason) under "Show me"
  function answerShown(word, why, bad, note = '', slipped2 = '') {
    const one = oneLine(trNow(bad ? bad.why : why || '')); // translated whole, then cut: the dictionary has no half entries
    const box = (text, label, cls = '') => (text ? `<div class="helpbox${cls}"><p><b>${label}</b></p><p>${esc(text)}</p></div>` : '');
    const cost = bad ? '' : slipped2; // what his second wrong move costs is then the one sentence; the right move's reason waits under "Show me"
    const rest = note + (why && (cost || trNow(why) !== one) ? box(why, `${esc(heLabel(k))} (your move)`) : '') + (bad ? box(bad.why, `${esc(wrong[wrong.length - 1])}?`, ' warn') : '');
    bsSet(view, 'wrong', { msg: word, say: cost ? '' : one || `The move is ${moves[k]}. Play it.`, why: (cost ? `<p class="lead">${esc(cost)}</p>` : '') + moreBox(rest), small: one || cost ? `Play ${moves[k]}.` : '', act: btns(rest && ['more', 'Show me', 'alt']) });
    wireMore(view);
  }
  async function reveal(word = 'Not this', cost = '') {
    slip(); tries = 2; board.disable();
    await board.set(fenAt(k), false); if (k > 0) board.lastMove(ucis[k - 1]); board.arrow(ucis[k], 'good');
    const why = P.why[moves[k]], bad = wrong.length && moves[k] === P.quiz.before ? (P.quiz.options || []).find(o => typeof o === 'object' && o.san === wrong[wrong.length - 1] && o.why) : null;
    answerShown(word, why, bad, curNote ? notePrompt(curNote) : '', cost);
    board.enable(T.side);
  }
  async function onMove(uci, san) {
    const id = asks.get(k);
    if (leadNow && uci === ucis[k]) { sfx.move(); board.disable(); bsSet(view, 'ask', { say: '', why: '', act: '' }); $('#msg').className = 'msg'; k++; paint(); board.clearArrows(); board.clearMarks('hint'); return step(); } // quick: no pause, no "Right."
    if (uci === ucis[k]) {
      sfx.move(); board.disable();
      if (!slipped && !sess.redo && !missed(id)) { grade(T, id, 3); sess.right++; addXP(3, 'opening moves'); }
      if (sess.redo) sess.redoDone++; else sess.answered++;
      { const dn = sess.redo ? sess.redoDone : sess.answered, pb = view.querySelector('.topbar .progress i'); if (pb) pb.style.width = Math.round(dn / total * 100) + '%'; }   // the counter and the bar move with each answer
      k++; paint(); board.clearArrows(); board.clearMarks('hint');
      if (k > lastAsk) { tally(); const tt = view.querySelector('.topbar .tt b'); if (tt) { tt.textContent = P.name; barFit(view); } } // the line's name only once its last move is answered
      // a card with a note does not move on by itself: one sentence on what his game allowed ("Show me": the rest), and Next goes on
      const next = () => { $('#nx').onclick = async () => { bsSet(view, 'ask', { msg: '', say: '', why: '', act: '' }); board.clearArrows(); board.clearMarks('zone'); await board.set(fenAt(k), false); if (k > 0) board.lastMove(ucis[k - 1]); step(); }; };
      if (curNote) {
        const nb = noteBox(T, reg, id, curNote); curNote = null;
        if (nb) {
          const rest = nb.demo || (nb.html.match(/<p>/g) || []).length > 1;
          bsSet(view, 'right', { say: slipped ? 'Remember it.' : '', why: nb.html, small: '', act: btns(rest && ['more', 'Show me', 'alt'], ['nx', 'Next']) });
          if (rest) $('#more').onclick = () => { $('#more').remove(); $('#notebox').classList.add('open'); $('#say').textContent = ''; if (nb.demo) boardDemo($('#ndemo'), nb.demo)(0); };
          next(); return;
        }
      }
      if (!slipped) { bsSet(view, 'right', { say: '', why: '', small: '', act: '' }); await new Promise(r => setTimeout(r, 350)); return step(); }
      bsSet(view, 'right', { say: 'Remember it.', why: '', small: '', act: btns(['nx', 'Next']) }); next();
      return;
    }
    sfx.bad(); board.disable();
    await board.set(fenAt(k), false); if (k > 0) board.lastMove(ucis[k - 1]);
    // another move of yours from this position, which belongs to a different line
    const other = (reg.byPos.get(CD.posKey(fenAt(k))) || []).find(x => x !== id && reg.cards.get(x).san === san);
    if (other) {
      const pc = reg.cards.get(other).pieces[0].P;
      bsSet(view, 'ask', { say: '', small: '' });
      $('#msg').className = 'msg warn'; $('#msg').innerHTML = `That is your move in <b>${esc(pc.name)}</b> too. This line goes on with ${esc(moves[k])}.`;
      board.enable(T.side); return;
    }
    if (leadNow) { // a lead-in slip: the right move and its reason, a slip of its card; he plays it to go on
      leadSlips++; sess.leadSlips = (sess.leadSlips || 0) + 1; dirty = true; leadSlip();
      board.arrow(ucis[k], 'good'); answerShown('Not this', P.why[moves[k]], null);
      board.enable(T.side); return;
    }
    wrong.push(san); tries++;
    // a move that costs something (it hangs a piece, it allows mate) is told why at once; a near miss gets no more words
    const at = k, reason = whyNotMove(fenAt(at), uci, fenAt(at).split(' ')[1]).catch(() => '');
    if (tries >= 2) { // the answer is shown once the engine has looked at this move too (never waited for long)
      const cost = await soon(reason);
      if (sidP === SID && k === at) await reveal('Not this', cost);
      return;
    }
    slip();
    bsSet(view, 'wrong', { say: 'The marked piece moves.', small: '', act: btns(['show', 'Show me', 'alt'], ['retry', 'Try again']) });
    $('#show').onclick = () => reveal();
    $('#retry').onclick = () => { askScreen(); };
    board.mark(ucis[k].slice(0, 2), 'hint'); board.enable(T.side);
    reason.then(t => { if (t && sidP === SID && k === at && tries === 1 && $('#retry')) $('#why').insertAdjacentHTML('afterbegin', `<p class="lead">${esc(t)}</p>`); });
  }
  wireLead(() => { whole &&= leadMe(); if (leadNow && !leadMe()) { board.disable(); board.clearArrows(); step(); } }); // switched to "Played for me" at a lead-in move: it plays itself
  paint(); step();
}

// reasons for every one of your moves in a line: its own, plus those of the pieces it builds on
function fullWhy(P, seen = new Set()) {
  if (seen.has(P.id)) return {};
  seen.add(P.id);
  const out = {};
  for (const r of P.requires || []) { const Q = pieceById(r); if (Q) Object.assign(out, fullWhy(Q, seen)); }
  return Object.assign(out, P.why);
}
function piece(P0, mode, done) {
  const T = treeOf(P0), mine = T.side === 'w' ? 0 : 1;
  // if the earlier part of this line isn't learned yet, teach every move from move 1 (the quiz stays where it was)
  const P = { ...P0, why: fullWhy(P0), qFrom: P0.from, from: treeUnlocked(T, P0) ? P0.from : 0 };
  const sidP = SID; if (mode === 'learn') paceStart('newmove', 1);
  const moves = P.moves.split(' ');
  const ucis = []; { const c = new Chess(); for (const m of moves) ucis.push(c.move(m).lan); }
  const fenAt = n => { const c = new Chess(); for (let j = 0; j < n; j++) c.move(moves[j]); return c.fen(); };
  const label = n => `${n % 2 === 0 ? (n / 2 + 1) + '.' : ''}${moves[n]}`;
  const heLabel = n => `${n % 2 === 0 ? (n / 2 + 1) + '.' : (n - 1) / 2 + 1 + '...'}${moves[n]}`;
  const played = () => (k > 0 ? `${T.him} played ${heLabel(k - 1)}. ` : '');
  // from memory, only the new moves are played by you: the known start plays itself, from two of your moves before the first new one
  let newFirst = P.from; while (newFirst < moves.length && newFirst % 2 !== mine) newFirst++;
  const memStart = () => (leadMe() ? 0 : Math.max(0, newFirst - 4)); // "I play them": the memory round starts at move 1 and he plays his lead-in moves too
  const isLead = () => round !== 'guided' && leadMe() && k < newFirst && k % 2 === mine; // one of his moves before the new part, in the memory round: lightly graded
  let round = 'guided', k = 0, errors = 0, quizDone = false, quizOn = false, asking = false; // asking: a question is open (no analysis meanwhile)
  // after any slip, the new moves have to be played clean twice in a row
  let slipped = false, streak = 0, leadSlips = 0;
  // a line he had learned before he started the opening over: from memory at once, and one clean run is enough; after a slip it is taught as a new one
  let knew = mode === 'learn' && oldLines(T).has(P0.id); if (knew) round = 'memory';
  const NEED = 2;
  view.innerHTML = bsHtml(topbar(P.name, { sub: `You play ${T.you}`, close: T.route }),
    { nav: navHtml(), extra: `<p class="linemoves br" id="lm">${moves.map((m, n) => `<span data-n="${n}"></span>`).join(' ')}</p>`, small: '<span id="phase"></span>' });
  menuAdd(view, [['rp', '▶ Replay from move 1'], newFirst >= 2 && ['leadtog', `Lead-in moves: <span>${leadLabel()}</span>`, 'data-leadtog']]);
  $('#rp').hidden = true;
  board = new Board($('#b'), { fen: fenAt(0), orientation: T.side, onMove: uci => onMove(uci) });
  const startAt = () => (round === 'guided' ? 0 : memStart());
  const br = lineBrowser({ board, fenAt, ucis, heLabel, getK: () => k, repaint: () => paint() });
  anaHere(() => (asking ? null : { moves: lineShown({ ucis, k, at: br.at() }), color: T.side }));
  // ◀ ▶: in the learn step ▶ on the move he is to play plays it for him (walk the whole line with ▶); from memory it stops there
  const showable = () => round === 'guided' && !asking && !quizOn && k < ucis.length && k % 2 === mine && board.inputOn && br.at() == null;
  boardNav({ at: () => br.at(), n: () => k, go: p => br.go(p), live: () => br.live(), yieldToDemo: true,
    more: showable, show: async () => { if (!showable()) return; const u = ucis[k]; board.disable(); await board.play(u, true); return onMove(u); } });
  if (window.__ct) window.__ct.line = { k: () => k, errors: () => errors, leadSlips: () => leadSlips, lead: () => isLead(), moves, newFirst, round: () => round, streak: () => streak, id: P0.id, tree: T.key };
  const toStart = async () => { k = round === 'guided' ? 0 : memStart(); await board.set(fenAt(k), false); if (k > 0) board.lastMove(ucis[k - 1]); };
  const phase = () => {
    if ($('#leadtog')) $('#leadtog').hidden = round === 'guided'; // the toggle matters from the memory round on
    $('#phase').textContent = knew ? 'You learned this line before: play it from memory.' : round === 'guided' ? 'Step 1 of 3: learn it.'
      : slipped || streak ? `From memory: ${streak} of ${NEED} clean in a row.` : 'Step 2 of 3: from memory.';
  };
  const paint = () => {
    $('#rp').hidden = !(startAt() > 0 && k > 0);
    for (const sp of $('#lm').querySelectorAll('span')) {
      const n = +sp.dataset.n;
      sp.className = n < k ? 'done' : n === k ? 'now' : '';
      if (n < k) { sp.setAttribute('role', 'button'); sp.tabIndex = 0; if (n === k - 1) sp.classList.add('last'); if (br.at() != null && n === br.at() - 1) sp.classList.add('view'); } else { sp.removeAttribute('role'); sp.removeAttribute('tabindex'); }
      const hidden = n >= k && (quizOn || round !== 'guided' || n < P.from);
      sp.textContent = hidden ? (n % 2 === 0 ? `${n / 2 + 1}.…` : '…') : label(n);
      sp.style.opacity = n < P.from && n >= k ? '.6' : '';
    }
    const lm = $('#lm'), on = lm.querySelector('.now, .view') || lm.lastElementChild; lm.scrollLeft = Math.max(0, on.offsetLeft - lm.offsetLeft - lm.clientWidth / 2);
  };
  const say = (t, cls = '') => { $('#msg').className = 'msg ' + cls; $('#msg').textContent = t; };
  let hinted = false;
  // from memory: the first tap marks the piece (a miss, as a wrong move is), the second shows the move
  const hint = () => {
    if (!hinted) { hinted = true; if (isLead()) leadSlips++; else errors++; board.mark(ucis[k].slice(0, 2), 'hint'); hintNext(); say('The marked piece moves. It counts as a miss.'); return; }
    board.clearMarks('hint'); board.arrow(ucis[k], 'good'); say(`The move is ${moves[k]}. Play it.`);
    $('#act').innerHTML = '';
  };
  const showWhy = (n, after = false) => {
    const r = P.why[moves[n]];
    $('#why').innerHTML = r ? `<div class="helpbox">${after ? `<p><b>${esc(heLabel(n))}</b></p>` : ''}<p>${esc(r)}</p></div>` : ''; // (before the move the line above already names it)
  };
  // a question or the plan needs the room: the move strip and the step buttons step aside (the board stays where it is)
  const bare = on => { for (const id of ['#bnav', '#lm', '#phase']) $(id).hidden = on; };
  async function step() {
    board.disable(); // no input while his moves and the known start play by themselves: a tap there is not a slip (enabled again below)
    // his moves play by themselves; you play your own moves (from memory: only the new ones)
    await br.idle(); if (sidP !== SID) return;
    while (k < ucis.length && (k % 2 !== mine || (round !== 'guided' && k < newFirst && !leadMe()))) {
      paint(); await new Promise(r => setTimeout(r, round !== 'guided' && k < newFirst ? leadWait() : moveWait())); if (sidP !== SID) return; await br.idle(); if (sidP !== SID) return; await board.play(ucis[k], true); sfx.move(); k++;
    }
    await br.idle(); if (sidP !== SID) return;
    paint();
    if (k >= ucis.length) return endRound();
    board.cb.removeArrows();
    // the question comes once, before its move
    if (!quizDone && k >= P.qFrom && moves[k] === P.quiz.before) return quiz(P.quiz, () => { quizDone = true; step(); }, true);
    hinted = false;
    if (round === 'guided' && k < P.from) say(`${played()}Your move: you know this part already.`);
    else if (round === 'guided') { board.arrow(ucis[k], 'good'); showWhy(k); say(`${played()}Play ${moves[k]} (green arrow).`); }
    else {
      say(`${played()}${isLead() ? 'Your move: you know this part already.' : 'Your move.'}`); $('#why').innerHTML = '';
      $('#act').innerHTML = btns(['hint', 'Hint', 'alt']); $('#hint').onclick = hint;
    }
    board.enable(T.side); if (NAVP) NAVP();
  }
  async function onMove(uci) {
    if (uci === ucis[k]) {
      sfx.move();
      // reasons only while learning the new moves; from memory it stays quiet unless you go wrong
      bsSet(view, 'ask', { say: '', act: '' }); board.clearMarks('hint'); phase();
      if (round === 'guided' && k < P.from && P.why[moves[k]]) showWhy(k, true);
      else $('#why').innerHTML = '';
      $('#msg').className = 'msg'; k++; await step();
    } else {
      // the move of another line of yours from this position (the same position by another move order): not a slip (OP-4)
      let san = null; try { san = new Chess(fenAt(k)).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }).san; } catch (e) { san = null; }
      const other = san && san !== moves[k] ? otherLineWith(T.P, P0, fenAt(k), san, mine) : null;
      if (other) {
        sfx.bad(); await board.set(fenAt(k), false); if (k > 0) board.lastMove(ucis[k - 1]);
        bsSet(view, 'ask', { say: '' });
        $('#msg').className = 'msg warn'; $('#msg').innerHTML = `That is your move in <b>${esc(other.name)}</b> too. This line goes on with ${esc(moves[k])}.`;
        board.enable(T.side); if (NAVP) NAVP(); return;
      }
      sfx.bad(); if (isLead()) leadSlips++; else errors++; // a lead-in slip shows the move and counts for nothing
      const why = P.why[moves[k]], one = oneLine(trNow(why || '')), rest = why && trNow(why) !== one ? `<div class="helpbox"><p>${esc(why)}</p></div>` : '';
      bsSet(view, 'wrong', { say: one || `The move is ${moves[k]}. Play it.`, why: moreBox(rest), act: btns(rest && ['more', 'Show me', 'alt']) });
      if (one) $('#phase').textContent = `Play ${moves[k]}.`; // the small line names the move when the sentence does not
      wireMore(view);
      await board.set(fenAt(k), false); if (k > 0) board.lastMove(ucis[k - 1]); board.arrow(ucis[k], 'good'); board.enable(T.side); if (NAVP) NAVP();
    }
  }
  // the question before a move; `hide`: the line's name and the next move stay hidden until it is answered
  function quiz(Q, then, hide = false) {
    board.disable(); asking = true; if (NAVP) NAVP();
    const title = view.querySelector('.topbar .tt b');
    if (hide) { quizOn = true; if (title) title.textContent = 'A new line'; paint(); }
    const fen = fenAt(k);
    const opts = shuffle(Q.options.map((o, i) => typeof o === 'string' ? { t: o, ok: i === Q.answer } : { ...o, ok: i === Q.answer }));
    const ucis = opts.map(o => { if (!o.san) return null; try { const m = new Chess(fen).move(o.san); return m.from + m.to; } catch (e) { return null; } });
    for (const sq of Q.mark || []) board.mark(sq, 'hint');
    bare(true);
    bsSet(view, 'ask', { msg: '', prompt: Q.q, say: '', act: '', why: `<div class="list" id="qopts">${opts.map((o, i) => `<button type="button" class="alt" data-i="${i}">${esc(o.t)}</button>`).join('')}</div>` });
    const show = i => { board.clearArrows && board.clearArrows(); if (ucis[i]) board.arrow(ucis[i], opts[i].ok ? 'good' : 'bad'); };
    for (const b of $('#qopts').querySelectorAll('button')) b.onclick = () => {
      const i = +b.dataset.i, o = opts[i];
      show(i);
      if (o.ok) {
        sfx.good(); asking = false;
        bsSet(view, 'right', { say: (o.why || '').replace(/^Right[.!]\s*/, ''), why: '', prompt: '', act: btns(['qnext', 'Next']) });
        $('#qnext').onclick = () => { board.clearArrows && board.clearArrows(); board.clearMarks && board.clearMarks('hint'); if (hide) { quizOn = false; if (title) { title.textContent = P.name; barFit(view); } paint(); } bare(false); bsSet(view, 'ask', { msg: '', say: '', act: '' }); then(); };
      } else {
        sfx.bad(); b.disabled = true; b.hidden = true; // its reason takes its place
        bsSet(view, 'wrong', { say: o.why || 'Try another answer.' });
      }
    };
  }
  async function endRound() {
    board.disable();
    if (round === 'guided') {
      round = 'memory'; errors = 0; phase();
      bsSet(view, 'ask', { say: '', why: '', act: btns(['go2', 'Start']) }); say('Now play it again, from memory.', 'ok');
      $('#go2').onclick = async () => { $('#act').innerHTML = ''; await toStart(); step(); };
      await toStart();
      return;
    }
    const again = async (text, cls) => {
      bsSet(view, 'ask', { say: '', act: btns(['go2', 'Again']) }); say(text, cls);
      errors = 0; phase(); $('#phase').textContent = ''; // the line above says the count
      $('#go2').onclick = async () => { $('#act').innerHTML = ''; $('#why').innerHTML = ''; await toStart(); step(); };
      await toStart();
    };
    if (knew && errors) { // not remembered: the usual three steps
      const n = errors; knew = false; round = 'guided'; errors = 0; leadSlips = 0; phase();
      bsSet(view, 'ask', { say: '', why: '', act: btns(['go2', 'Start']) }); say(`${n} slip${n > 1 ? 's' : ''}. Learn it again.`, 'bad');
      $('#go2').onclick = async () => { $('#act').innerHTML = ''; await toStart(); step(); };
      await toStart();
      return;
    }
    if (errors) { slipped = true; streak = 0; return again(`Once more: ${NEED} clean runs in a row.`, 'bad'); }
    streak++; sfx.good();
    if (!knew && streak < NEED) return again(`Clean! ${streak} of ${NEED} in a row.`, 'ok');
    planStep();
  }
  function planStep() {
    $('#phase').textContent = knew ? 'Last: the plan.' : 'Step 3 of 3: the plan.';
    bsSet(view, 'ask', { say: '', why: `<div class="helpbox"><p>${esc(P.plan.text)}</p></div>`, act: btns(['pq', 'Check the plan']) }); bare(true); say('Clean from memory!', 'ok');
    $('#pq').onclick = () => quiz({ q: P.plan.q, options: P.plan.options, answer: P.plan.answer }, () => {
      // the marker says the piece is learned; the moves of its whole line that are not cards yet become cards (a second look in 30 minutes)
      const ctx = nowCtx(), made = CD.learnPiece({ reg: regOf(T), cards: cardsOf(T), P: P0, ...ctx });
      if (made.length) saveCards(T);
      paceStop(made.length); const dl = daily(); if (planTrees().includes(T)) { dl.newMoves = (dl.newMoves || 0) + made.length; (dl.newBy ||= {})[T.key] = (dl.newBy[T.key] || 0) + made.length; } saveMeta(); // a prep that is off is outside the budget
      const item = { id: 'k-' + P.id, kind: 'caro2', piece: P.id, due: addDays(ctx.today, 1), step: -1, reps: 0, lapses: 0, learnedAt: ctx.now };
      addXP(2 * made.length, 'new moves');
      S.deck[item.id] = item; store.put('deck', item.id, item).catch(() => {});
      bsSet(view, 'ask', { say: '', why: '', prompt: '' }); $('#msg').className = 'msg ok'; $('#msg').textContent = made.length ? `${made.length} new move${made.length > 1 ? 's' : ''}. Play ${made.length > 1 ? 'them' : 'it'} right tomorrow and the line counts.` : 'Learned. Every move in it was already one of your cards.';
      $('#act').innerHTML = btns(['nx', 'Next']); $('#nx').onclick = done;
    });
  }
  phase();
  wireLead(() => { paint(); if (round !== 'guided' && !leadMe() && k < newFirst && k % 2 === mine && board.inputOn && !asking) { board.disable(); board.clearArrows(); step(); } }); // switched to "Played for me" at a lead-in move: it plays itself
  if (knew) toStart().then(() => { if (sidP === SID) step(); }); else step();
}

/* ---- find his reply: your own blunders, seen from his side ---- */
const oppOf = c => (c === 'w' ? 'b' : 'w');
const moveLabel = (ply, san) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}${san}`;
function refuteCandidates() {
  const out = [];
  for (const g of S.games) {
    const c = S.cls[g.id]; if (!c || !g.ev || !g.ev.length) continue;
    for (const e of c.events) {
      if (!refuteOk(e)) continue;
      const a = g.ev[e.ply + 1]; if (!a || !a.l || !a.l.length || !a.b) continue;
      out.push({ id: `r-${g.id}-${e.ply}`, g, e });
    }
  }
  return out;
}
function refuteQueue(n = 10) {
  const all = refuteCandidates(), byId = new Map(all.map(x => [x.id, x]));
  const due = dueItems('ref').map(it => byId.get(it.id)).filter(Boolean);
  const fresh = all.filter(x => !S.deck[x.id]);
  return [...due, ...fresh].slice(0, n);
}
function vRefute() {
  const list = refuteQueue(10);
  if (!list.length) { resultScreen('Find his reply', 'train', 'Nothing to do', '<p>No blunders from your games are waiting. Import more games, or come back when reviews are due.</p>', '<button type="button" id="hub">Back</button>'); $('#hub').onclick = () => go('train'); return; }
  paceStart('reply', list.length); refuteSession(list, 0, 0);
}
function refuteSession(list, i, right) {
  cleanup(); paceCount(() => i);
  const back = 'train';
  if (i >= list.length) {
    const left = refuteQueue(10).length;
    resultScreen('Find his reply', back, `${right} of ${list.length} found`,
      `<p>${right === list.length ? 'You saw every punishment.' : 'The ones you missed come back tomorrow.'} In your games, ask the same question before every move: <b>what are his checks, captures and threats after my move?</b></p>`,
      `<button type="button" class="alt" id="hub">Done</button>${left ? '<button type="button" id="again">10 more</button>' : ''}`);
    $('#hub').onclick = () => go(back); if ($('#again')) $('#again').onclick = () => vRefute();
    return;
  }
  const { g, e, id } = list[i];
  const fens = fensOf(g), fen = fens[e.ply + 1], me = g.color, him = oppOf(me);
  const sid = SID;
  puzzleLayout(topbar('Find his reply', { sub: `Your game against ${g.opp}, ${shortDate(g.end * 1000)}`, cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: back }),
    'You move his pieces.');
  board = new Board($('#b'), { fen, orientation: me, onMove: uci => answer(uci) });
  board.lastMove(e.uci);
  const task = `You played ${moveLabel(e.ply, e.san)}. Find ${him === 'w' ? 'White' : 'Black'}'s best reply.`;
  // a hint marks the piece to move, a second one shows the move; either way it is not counted as found
  let hints = 0;
  const ask = () => {
    bsSet(view, 'ask', { msg: '', prompt: task, say: '', small: 'You move his pieces.', act: btns(['hintb', 'Hint', 'alt']) });
    $('#hintb').onclick = async () => {
      if (done) return;
      const res = (await best) || stored; if (sid !== SID || done) return;
      const u = res.l[0].pv[0];
      if (++hints > 1) return finish(false, null);
      board.clearArrows(); board.mark(u.slice(0, 2)); hintNext(); $('#prompt').textContent = ''; $('#msg').textContent = 'The marked piece moves. It counts as a miss.';
    };
  };
  // the engine starts at once, so the answer is ready when he moves
  const stored = g.ev[e.ply + 1];
  const best = engine.search(fen, { nodes: 300000, multipv: 3 }).catch(() => stored);
  let done = false, tries = 0;
  ask();
  board.enable(him);
  let finished = false;
  const finish = async (ok, uci) => {
    if (finished) return; finished = true;
    done = true; board.disable(); board.clearMarks();
    ok = ok && !hints;
    let res = await best; if (sid !== SID) return;
    if (!res || !res.l || !res.l.length) res = stored;
    const line = res.l[0], pv = line.pv.slice(0, 5);
    void id; // free practice since His threats (docs/specs/2026-12-18-his-threats.md): no deck item, its moments belong to the other drills
    daily().ref = (daily().ref || 0) + 1; saveMeta();
    if (ok) { right++; sfx.good(); addXP(6, 'found his reply'); } else sfx.bad();
    const bestSan = uciToSan(fen, line.pv[0]), mine = ex => `In the game you needed ${ex.bestSan}, not ${e.san}.`;
    const say = ok && uci !== line.pv[0] ? `The engine's first choice is ${bestSan}.` : moveSay(fen, line.pv[0], false) || `His best reply is ${bestSan}.`;
    const small = esc(mine(explain(g, e)));
    const paint = async () => {
      bsSet(view, ok ? 'right' : 'wrong', { say, small, why: '', act: btns(['show', 'Show me', 'alt'], ['nx', 'Next']) });
      $('#nx').onclick = () => refuteSession(list, i + 1, right);
      $('#show').onclick = () => showLine(view, { demo: boardDemo, start: fen, moves: pv, me, onDone: () => refuteSession(list, i + 1, right), onBack: paint });
      await board.set(fen, false); board.lastMove(e.uci); board.arrow(line.pv[0].slice(0, 4), 'good');
    };
    await paint();
  };
  async function answer(uci) {
    if (done) return;
    board.disable(); board.clearMarks(); sfx.move();
    bsSet(view, 'checking', { msg: 'Checking…', prompt: '', act: '' });
    let res = await best; if (sid !== SID) return;
    if (!res || !res.l || !res.l.length) res = stored;
    const bestW = winFor(res.l[0], him);
    let w = null;
    const hit = res.l.find(l => l.pv[0] === uci);
    if (hit) w = winFor(hit, him);
    else {
      const c = new Chess(fen); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
      if (c.isCheckmate()) w = 100;
      else if (c.isGameOver()) w = 50;
      else { try { const r = await engine.search(c.fen(), { nodes: 150000, multipv: 1 }); w = r.l.length ? winFor(r.l[0], him) : 50; } catch (err) { w = 0; } }
      if (sid !== SID) return;
    }
    const ok = w >= bestW - 5 || (w >= 90 && bestW >= 90);
    if (!ok) {
      await board.set(fen, false); board.lastMove(e.uci);
      try { const m = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); board.arrow(m.from + m.to, 'bad'); } catch (err) { /* */ }
      if (++tries === 1) { // one sentence on why it fails, then "Try again" (or "Show me", which gives the answer)
        let why = '';
        try {
          const c2 = new Chess(fen), m2 = c2.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
          const r2 = c2.isGameOver() ? null : await engine.search(c2.fen(), { nodes: 150000, multipv: 1 });
          const rs = r2 && r2.l.length ? uciToSan(c2.fen(), r2.l[0].pv[0]) : null;
          why = rs ? `${m2.san} is not it: you answer ${rs}.` : `${m2.san} is not it: it gives up most of what he had.`;
        } catch (err) { why = ''; }
        if (sid !== SID || done) return;
        sfx.bad();
        bsSet(view, 'wrong', { say: why || 'That is not his best move.', small: '', act: btns(['show', 'Show me', 'alt'], ['retry', 'Try again']) });
        $('#retry').onclick = async () => { await board.set(fen, false); if (sid !== SID || done) return; board.lastMove(e.uci); ask(); board.enable(him); };
        $('#show').onclick = () => finish(false, null);
        return;
      }
    }
    finish(ok, uci);
  }
}

/* ---- win the won position: positions from your games where you were clearly better ---- */
function convertCandidates() {
  const out = [];
  for (const g of S.games) {
    const c = S.cls[g.id]; if (!c || !g.ev || !g.ev.length) continue;
    const mine = g.color === 'w' ? 0 : 1;
    const cpAt = i => { const l = g.ev[i] && g.ev[i].l && g.ev[i].l[0]; if (!l) return null; const v = l.t === 'm' ? (l.v > 0 ? 9999 : -9999) : l.v; return g.color === 'w' ? v : -v; };
    let start = null;
    for (let i = mine; i < g.san.length; i += 2) { const v = cpAt(i); if (v == null) continue; if (v >= 300 && v <= 550) { start = i; break; } if (v > 550) break; }
    if (start == null) continue;
    let low = false; for (let i = start; i < g.san.length; i++) { const v = cpAt(i); if (v != null && v < 100) { low = true; break; } }
    if (c.score === 1 && !low) continue;
    out.push({ id: `c-${g.id}-${start}`, g, ply: start, cp: cpAt(start), lost: c.score < 1 });
  }
  return out.sort((a, b) => (b.lost - a.lost) || b.g.end - a.g.end);
}
function vConvert() {
  paceStart('position', 0);
  const list = convertCandidates(), won = new Set(S.meta.converted || []);
  const n = list.filter(x => won.has(x.id)).length;
  view.innerHTML = `${topbar(CT.holdTitle, { sub: `${n} of ${list.length} won`, close: 'tr-mine' })}
    <section class="hero" style="margin-top:8px"><h2>${esc(CT.convertHero)}</h2><p>${esc(CT.convertText)}</p>
    ${list.find(x => !won.has(x.id)) ? '<button type="button" id="go">Play the next one</button>' : ''}</section>
    <section class="card"><h2>How to convert</h2><p class="note">Trade pieces, not pawns. Take away his counterplay before you grab more. Bring every piece in, then push. Before each move: what are his checks, captures and threats?</p></section>
    <section class="card"><h2>Your positions</h2><div class="list">${list.map((x, k) => `<button type="button" class="item" data-k="${k}"><span><b>${nm(x.g.opp)}</b>, ${shortDate(x.g.end * 1000)}<br><small>You were +${(x.cp / 100).toFixed(1)} on move ${Math.floor(x.ply / 2) + 1}. ${x.lost ? (S.cls[x.g.id].score === 0 ? 'You lost.' : 'It ended in a draw.') : 'You won, but it nearly slipped.'}</small>${fpBadge(x.g) ? `<br>${fpBadge(x.g)}` : ''}</span><span class="tag ${won.has(x.id) ? 'win' : ''}">${won.has(x.id) ? 'Won' : 'Play'}</span></button>`).join('')}</div></section>`;
  const play = x => convertPlay(x);
  if ($('#go')) $('#go').onclick = () => play(list.find(x => !won.has(x.id)));
  for (const b of view.querySelectorAll('[data-k]')) b.onclick = () => play(list[+b.dataset.k]);
}
function convertPlay(x) {
  enterSession(); cleanup();
  const g = x.g, fens = fensOf(g), fen = fens[x.ply];
  view.innerHTML = `${topbar(CT.holdTitle, { sub: `Against ${g.opp}, ${shortDate(g.end * 1000)}`, close: 'convert' })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"></div>
    <p class="note">${esc(CT.holdWas((x.cp / 100).toFixed(1)))}</p><div class="row" id="actions"></div></section>`;
  board = new Board($('#b'), { fen, orientation: g.color });
  playOut({
    startFen: fen, color: g.color, lastUci: x.ply > 0 ? g.uci[x.ply - 1] : null, title: CT.holdPrompt, exitLabel: 'Back',
    onExit: () => go('convert'),
    goal: { type: 'hold',
      onHold: pass => { // the position counts once he has kept the win for 10 moves; the daily count rises on a pass only
        if (pass) { if (!(S.meta.converted || []).includes(x.id)) { S.meta.converted = [...(S.meta.converted || []), x.id].slice(-300); addXP(30, 'won position converted'); } daily().convert = (daily().convert || 0) + 1; }
        saveMeta();
      },
      onEnd: won => { if (won) addXP(20, 'won position finished'); saveMeta(); } },
  });
}

/* ---- trade or keep? deciding whether to go into a pawn ending ---- */
let TRADES = null;
async function loadTrades() { if (!TRADES) TRADES = await (await fetch('data/trades.json')).json(); return TRADES; }
const cpWords = (cp) => cp >= 9000 ? 'a forced win' : cp >= 400 ? `winning (+${(cp / 100).toFixed(1)})` : cp >= 150 ? `better (+${(cp / 100).toFixed(1)})` : cp > -150 ? 'a draw' : `lost (${(cp / 100).toFixed(1)})`;
async function vTrades() {
  const h0 = location.hash; const all = await loadTrades(); if (location.hash !== h0) return;
  const due = dueItems('trd').map(it => all.find(x => 'd-' + x.id === it.id)).filter(Boolean);
  const fresh = shuffle(all.filter(x => !S.deck['d-' + x.id]));
  const cap = planTake('trd'), list = cap ? due.slice(0, cap.n) : [...due, ...fresh].slice(0, 10);   // from Today's plan: its due items
  if (list.length) paceStart('trd', list.length);
  if (!list.length) { resultScreen('Trade or keep?', 'endgames', 'All done', '<p>Every position is learned. Reviews come back on their own schedule.</p>', '<button type="button" id="hub">Back</button>'); $('#hub').onclick = () => go('endgames'); return; }
  tradeStep(list, 0, 0);
}
function tradeStep(list, i, right) {
  cleanup(); paceCount(() => i);
  if (i >= list.length) {
    resultScreen('Trade or keep?', 'endgames', `${right} of ${list.length} right`,
      '<p>The rule: before you trade the last pieces, look at the pawn ending. Count the pawns, find the passed pawns, and see whose king gets there first. If you can\'t see a win, keep the pieces.</p>',
      '<button type="button" class="alt" id="hub">Done</button><button type="button" id="again">10 more</button>');
    $('#hub').onclick = () => go('endgames'); $('#again').onclick = () => vTrades();
    return;
  }
  const x = list[i], me = x.fen.split(' ')[1], sid = SID;
  puzzleLayout(topbar('Trade or keep?', { sub: 'Into the pawn ending, or not?', cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: 'endgames' }));
  board = new Board($('#b'), { fen: x.fen, orientation: me });
  const tu = new Chess(x.fen).move(x.tradeSan); board.arrow(tu.from + tu.to, 'info');
  $('#prompt').textContent = `${me === 'w' ? 'White' : 'Black'} to move. ${x.tradeSan} trades off the last pieces. Is the pawn ending good for you?`;
  $('#act').innerHTML = btns(['no', 'No, keep them', 'alt'], ['yes', 'Yes, trade']);
  const answer = async said => {
    const ok = said === x.yes;
    const id = 'd-' + x.id, item = S.deck[id] || { id, kind: 'trd', due: localDate(), step: -1, reps: 0, lapses: 0 };
    S.deck[id] = item; grade(item, ok);
    if (ok) { right++; sfx.good(); addXP(6, 'endgame decision'); } else sfx.bad();
    const pawnsTxt = x.pawnDiff > 0 ? `you are ${x.pawnDiff === 1 ? 'a pawn' : x.pawnDiff + ' pawns'} up` : x.pawnDiff < 0 ? `you are ${-x.pawnDiff === 1 ? 'a pawn' : -x.pawnDiff + ' pawns'} down` : 'the pawns are equal';
    bsSet(view, ok ? 'right' : 'wrong', { say: x.yes ? `Trade: the pawn ending is ${cpWords(x.tradeEval)}.` : `Keep the pieces: the pawn ending is only ${cpWords(x.tradeEval)}.` });
    $('#why').innerHTML = moreBox(`<div class="helpbox ${ok ? '' : 'warn'}"><div id="sd"></div>
      <p><span>After the trade ${pawnsTxt}.</span> <span>${x.yes ? (x.pawnDiff > 0 ? 'With the pieces gone nothing can stop your extra pawn.' : 'Your king or your passed pawn decides the race.') : x.tradeEval < -150 ? 'The pawn ending is lost for you.' : `The pawn ending is only a draw${x.pawnDiff > 0 ? ', even a pawn up' : ''}.`}</span> <span>The line: ${esc(x.tradeLine.join(' '))}.</span></p>
      ${x.yes ? '' : `<p><b>Better: ${esc(x.altSan)}</b> <span>(<span>${cpWords(x.altEval)}</span>).</span> <span>Line: ${esc(x.altLine.join(' '))}.</span></p>`}</div>`);
    boardDemo($('#sd'), { start: x.fen, moves: x.yes ? x.tradePv : x.altPv, me })(0);
    $('#act').innerHTML = btns(['more', 'Show me', 'alt'], ['nx', 'Next']); wireMore(view, true);
    if (x.yes) menuAdd(view, [['po', 'Play the pawn ending']]);
    $('#nx').onclick = () => tradeStep(list, i + 1, right);
    if ($('#po')) $('#po').onclick = () => {
      cleanup();
      view.innerHTML = `${topbar('Win the pawn ending', { sub: 'Full-strength engine', close: 'endgames' })}
        <div class="boardwrap"><div class="board" id="b"></div></div>
        <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"></div><div class="row" id="actions"></div></section>`;
      board = new Board($('#b'), { fen: x.after, orientation: me });
      playOut({ startFen: x.after, color: me, lastUci: x.tradePv[1], title: 'The pieces are gone: win it', strength: 'full', exitLabel: 'Next position', onExit: () => tradeStep(list, i + 1, right),
        goal: { onEnd: won => { if (won) addXP(10, 'pawn ending won'); } } });
    };
    void sid; showBelowBoard($('#msg'));
  };
  $('#yes').onclick = () => answer(true);
  $('#no').onclick = () => answer(false);
}


/* ---- opening surprises: moves opponents played that your repertoire doesn't cover ---- */
const treeKey = T => Object.keys(TREES).find(k => TREES[k] === T);
const strHash = t => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h.toString(36); };
// Each game from the last 30 days where he left your tree adds one position to learn (once per position, at most 12 a scan).
// a move within this many winning-chance points of the best one passes
const SUR_MARGIN = 3;
function surpriseScan() {
  let added = 0;
  if (!hasRep()) return 0;
  for (const g of S.games.slice(0, 150)) {
    if (Date.now() - g.end * 1000 > 30 * DAY || added >= 12) break;
    const r = caroMatch(g); if (!r || r.who !== 'him') continue;
    const c = new Chess(); for (let i = 0; i <= r.L; i++) c.move(g.san[i]);
    const id = 'sur-' + strHash(posKey(c));
    if (S.deck[id]) continue;
    // only where the move he played there was clearly worse than the best (or the game ended): from the stored analysis of this game
    if (g.san[r.L + 1]) {
      const b = g.ev && g.ev[r.L + 1], a = g.ev && g.ev[r.L + 2];
      const hasA = a && a.l && a.l.length; // no analysis after his move: the game ended there, so the item is made
      if (hasA) {
        if (!b || !b.l || !b.l.length) continue; // no analysis to judge it by
        if (winFor(b.l[0], g.color) - winFor(a.l[0], g.color) <= SUR_MARGIN) continue;
      }
    }
    const item = { id, kind: 'sur', fen: c.fen(), his: plyLabel(r.L, r.played), book: r.book.split(' or ').map(m => plyLabel(r.L, m)).join(' or '), tree: treeKey(r.T), gameId: g.id, opp: g.opp, lastUci: g.uci[r.L], mine: g.san[r.L + 1] || null, due: localDate(), step: -1, reps: 0, lapses: 0 };
    S.deck[id] = item; store.put('deck', id, item).catch(() => {}); added++;
  }
  return added;
}
const surScanOnce = () => { if (!S.surScanned) { S.surScanned = true; surpriseScan(); } };
const surOn = x => !prepHides(x) && !(TREES[x.tree] && TREES[x.tree].off);   // a surprise of a tree that is switched off, or of a prep put away, is not asked or counted
const surDue = () => { surScanOnce(); return dueItems('sur').filter(surOn); };
async function surBest(item) {
  if (item.best && item.best.length) return item.best;
  const r = await ((window.__ct && window.__ct.surEngine) || engine.search)(item.fen, { nodes: 500000, multipv: 3 });
  if (!r.l.length) throw new Error('no engine lines');
  const me = item.fen.split(' ')[1];
  item.best = r.l.map(l => ({ uci: l.pv[0], w: Math.round(winFor(l, me)), pv: l.pv.slice(0, 10), ev: evalText(l, me) }));
  store.put('deck', item.id, item).catch(() => {});
  return item.best;
}
function vSurprise() {
  setTab('train'); /* its own page: no extra history entry */
  const run = S.surRun; S.surRun = null; // back from "Your game": the same session goes on, with the same count
  if (run) { run.list.from = run.i; paceStart('card', run.list.length - run.i); return surStep(run.list, run.i, run.right); }
  const all = Object.values(S.deck).filter(x => x.kind === 'sur' && !x.retired && surOn(x));
  const cap = planTake('sur'), list = surDue().slice(0, cap ? cap.n : 10);
  if (!list.length) {
    view.innerHTML = `${topbar('Opening surprises', { close: 'openings' })}<section class="hero" style="margin-top:12px">${emptyFig()}<h2>${all.length ? 'Nothing due right now' : 'No surprises yet'}</h2>
      <p>${all.length ? `You know the answers to all ${all.length}. They come back on a schedule.` : 'When an opponent plays a move your lines don\'t cover, it shows up here after you import the game: you learn the best answer once, and it comes back until you know it.'}</p></section>`;
    return;
  }
  paceStart('card', list.length); surStep(list, 0, 0);
}
// Surprises inside lines (step 4): after a line is learned or reviewed, at most one surprise that starts from it, as one more question,
// 3 a day at most; skipped or answered, then the end screen. Skipping changes nothing in its schedule.
function surAfter(lines, then) {
  const d = daily(), skip = (S.surSkip ||= new Set());
  const item = followUp({ lines, due: surDue(), asked: d.surFollow || 0, skip });
  if (!item) return then();
  d.surFollow = (d.surFollow || 0) + 1; saveMeta();
  surStep([item], 0, 0, then);
}
// after: the question follows a line (surAfter): it has Skip, and `after` comes next in place of the #surprise result screen
function surStep(list, i, right, after = null) {
  cleanup(); if (!after) paceCount(() => i - (list.from || 0));
  if (i >= list.length && after) return after();
  if (i >= list.length) {
    const asked = list.length - (list.fine || 0);
    resultScreen('Opening surprises', 'train', asked ? `${right} of ${asked} found first time` : 'Nothing to learn here', '<p>Each answer comes back on a schedule until you know it. New surprises are added when you import games.</p>', '<button type="button" id="hub">Done</button>');
    $('#hub').onclick = () => go(S.lastPage || 'train');
    return;
  }
  const item = list[i], me = item.fen.split(' ')[1], sid = SID, T = TREES[item.tree], next = () => surStep(list, i + 1, right, after);
  view.innerHTML = bsHtml(after ? topbar(me === 'w' ? 'Black plays something else' : 'White plays something else', { sub: T ? T.name : 'Your openings', close: T ? T.route : 'openings' })
    : topbar('Opening surprises', { sub: T ? T.name : 'Your openings', cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: S.lastPage || 'train' }), { nav: navHtml(true) });
  board = new Board($('#b'), { fen: item.fen, orientation: me, onMove: uci => onMove(uci) });
  board.lastMove(item.lastUci);
  let tries = 0, hinted = false, done = false, best = null, shownUci = null;
  const gline = () => gameLineTo(S.byId[item.gameId], item.fen);
  anaHere(() => (done ? { start: gline().start, moves: [...gline().moves, ...(shownUci ? [shownUci] : [])], color: me } : null)); // not while the question is open
  let walk = null; // ◀ ▶ after the answer: his game's moves up to the surprise (read-only)
  boardNav({ off: () => !walk, yieldToDemo: true, at: () => (walk ? walk.at() : null), n: () => (walk ? walk.n() : 0), go: p => walk && walk.go(p), live: () => walk && walk.live() });
  // the question, with the book's moves while they are few (else the whole sentence is a row of the "..." menu)
  const question = all => { $('#prompt').innerHTML = `<span data-notr>${nm(item.opp)}</span> played ${esc(item.his)}. ${all ? `Your lines expect ${esc(item.book)}. ` : ''}Find the best answer.`; }; // the name apart, so one Hebrew sentence fits every opponent
  const few = words(item.book) <= 3;
  const ask = () => {
    bsSet(view, 'ask', { msg: '', say: '', why: '', small: '', act: btns(['hintb', 'Hint', 'alt']) });
    question(few);
    menuAdd(view, [!few && ['bookm', 'What your lines expect'], !after && ['think', 'What to think about'], after && ['skip', 'Skip']]);
    if ($('#bookm')) $('#bookm').onclick = () => question(true);
    if ($('#think')) $('#think').onclick = () => bsSet(view, 'ask', { msg: 'Think about the center, development and his threats first.' });
    if ($('#skip')) $('#skip').onclick = () => { done = true; S.surSkip.add(item.id); next(); };
    $('#hintb').onclick = () => {
      if (!best || done) return;
      if (hinted) return finish(false, null); // the second tap shows the answer
      hinted = true; board.mark(best[0].uci.slice(0, 2), 'hint'); hintNext();
      bsSet(view, 'ask', { prompt: '', msg: 'The marked piece moves. It counts as a miss.' });
    };
  };
  ask();
  // a search that failed (the engine died or stopped answering) is tried once more by itself; after that he can try again or go on
  const load = () => surBest(item).catch(e => { if (sid !== SID) throw e; return surBest(item); }).then(b => {
    if (sid !== SID || done) return;
    // an old item whose move was in fact fine: done without asking. It keeps its place, so the count he saw at the start stays
    const m = item.mine && b.find(x => uciToSan(item.fen, x.uci) === item.mine);
    if (m && m.w >= b[0].w - SUR_MARGIN) {
      item.due = addDays(localDate(), 3650); item.retired = true; store.put('deck', item.id, item).catch(() => {});
      if (after) return next();
      list.fine = (list.fine || 0) + 1; done = true; board.arrow(m.uci, 'good'); menuAdd(view, []);
      bsSet(view, 'right', { prompt: '', msg: 'Nothing to learn here', say: `In your game you played ${item.mine}, which was good.`, act: btns(['nx', 'Next']) });
      $('#nx').onclick = next; return;
    }
    best = b; board.enable(me);
  }).catch(() => {
    if (sid !== SID || done) return;
    bsSet(view, 'ask', { msg: 'The engine could not start. Try again later.', act: btns(['reload', 'Try again', 'alt'], ['nx', 'Next']) });
    $('#reload').onclick = () => { ask(); load(); };
    $('#nx').onclick = () => { done = true; next(); };
  });
  load();
  const finish = (ok, uci, bad = '') => {
    done = true; shownUci = ok ? uci : null; board.disable();
    const clean = ok && tries === 0 && !hinted;
    grade(item, clean);
    if (clean) { right++; addXP(8, 'opening answer'); sfx.good(); }
    answer(ok, uci, bad);
  };
  // the answer: one word, one sentence, Next. "Show me" plays the line; the rest is in the menu
  function answer(ok, uci, bad = '') {
    const b0 = best[0], bestSan = uciToSan(item.fen, b0.uci), yours = ok ? uciToSan(item.fen, uci) : null, g = S.byId[item.gameId];
    const why = moveSay(item.fen, ok ? uci : b0.uci, true, ok ? null : uci);
    // bad: what is wrong with the move that used his last try; the best answer then goes on the small line
    const say = bad || (ok && yours !== bestSan ? `${yours} is good too; the engine's first choice is ${bestSan}.` : (words(why) <= 16 && why) || `The best answer is ${bestSan}.`);
    const about = () => {
      const others = best.slice(1).filter(x => x.w >= b0.w - 3).map(x => uciToSan(item.fen, x.uci));
      const m = item.mine && best.find(x => uciToSan(item.fen, x.uci) === item.mine);
      const inGame = item.mine ? `<p><span>In your game against</span> <span data-notr>${esc(item.opp)}</span> <span>you played ${esc(item.mine)}${m && m.w >= b0.w - 3 ? ', which was good.' : m ? ', which is playable but not the best.' : ', which the engine doesn\'t rank among the best moves.'}</span></p>` : '';
      bsSet(view, $('.bs').dataset.bs, { say: '', why: `<div class="helpbox"><p><b><span>The line:</span> <span data-notr dir="ltr">${esc(pvToSan(item.fen, b0.pv, 8).join(' '))}</span></b> <span data-notr dir="ltr">(${esc(b0.ev)})</span></p>${others.length ? `<p class="note">Also good: ${esc(others.join(', '))}.</p>` : ''}${inGame}</div>` });
      showBelowBoard($('#why'));
    };
    const showMe = () => {
      walk = null; if (NAVP) NAVP();
      board.disable(); board.clearArrows();
      showLine(view, { demo: boardDemo, start: item.fen, moves: b0.pv.slice(0, 8), me, done: ['nx', 'Next'], onDone: next, onBack: paint });
    };
    const paint = async () => {
      board.disable(); board.clearArrows(); board.clearMarks();
      bsSet(view, ok ? 'right' : 'wrong', { msg: ok ? 'Right' : uci ? 'Not this' : 'Answer', say, why: '', small: bad ? esc(`The best answer is ${bestSan}.`) : item.mine ? `In the game: ${esc(item.mine)}` : '', act: btns(['show', 'Show me', 'alt'], ['nx', 'Next']) });
      $('#show').onclick = showMe;
      $('#nx').onclick = next;
      menuAdd(view, [['po', 'Play it out'], g && ['yg', 'Your game'], ['about', 'About this answer']]);
      $('#about').onclick = about;
      if (g) $('#yg').onclick = () => { if (!after) S.surRun = { list, i: i + 1, right }; go('game-' + g.rid); };
      $('#po').onclick = () => {
        cleanup();
        playView(topbar('Play it out', { sub: 'From the surprise, against the engine', close: S.lastPage || 'train' }));
        board = new Board($('#b'), { fen: item.fen, orientation: me });
        playOut({ startFen: item.fen, color: me, lastUci: item.lastUci, from: gline(), title: 'Play the position', exitLabel: after ? 'Next' : 'Next surprise', onExit: next });
      };
      await board.set(item.fen, false);
      if (sid !== SID || !$('#nx') || $('.bs').dataset.bs === 'show') return;
      board.lastMove(item.lastUci);
      board.arrow(ok ? uci : b0.uci, 'good'); if (!ok && uci) board.arrow(uci, 'bad');
      { const gl = gline(); walk = viewWalk(fensFrom(gl.start, gl.moves), gl.moves); if (NAVP) NAVP(); }
    };
    paint();
  }
  async function onMove(uci) {
    if (done || !best) return;
    if ($('#retry')) ask();
    board.disable();
    const hit = best.find(x => x.uci === uci);
    let ok = !!hit && hit.w >= best[0].w - 3;
    if (!ok) bsSet(view, 'checking', { msg: 'Checking…', act: '' });
    if (!hit) {
      try { const c = new Chess(item.fen); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); const r = c.isGameOver() ? null : await engine.search(c.fen(), { nodes: 300000, multipv: 1 }); ok = !!(r && r.l.length && winFor(r.l[0], me) >= best[0].w - 2.5); } catch (e) { ok = false; }
      if (sid !== SID || done) return;
    }
    if (ok) return finish(true, uci);
    sfx.bad(); tries++;
    const why = await soon(whyWrong(item.fen, uci, me)).catch(() => '');
    if (sid !== SID || done) return;
    if (tries >= 2) return finish(false, uci, why);
    bsSet(view, 'wrong', { say: why || `${uciToSan(item.fen, uci)} is not the best here.`, act: btns(['show', 'Show me', 'alt'], ['retry', 'Try again']) });
    $('#retry').onclick = ask;
    $('#show').onclick = () => { finish(false, null); $('#show').click(); };
    await board.set(item.fen, false);
    if (sid !== SID || done || !$('#retry')) return;
    board.lastMove(item.lastUci); if (hinted) board.mark(best[0].uci.slice(0, 2), 'hint');
    board.enable(me);
  }
}


// how good a position is, in words (no numbers): from your winning chances
// same scale as the coach's words: +3 winning, +1.5 clearly better, +0.5 a bit better
const standWord = w => w >= 75 ? 'winning' : w >= 63 ? 'clearly better' : w >= 54.6 ? 'a bit better' : w > 45.4 ? 'about equal' : w > 37 ? 'a bit worse' : w > 25 ? 'clearly worse' : 'losing';

/* ---- warm-up before a rated game: three of your own recent mistakes, then your checklist ---- */
function vWarmup() {
  setTab('today'); /* its own page */
  const seen = new Set(S.meta.wuSeen || []), out = [];
  for (const g of S.games.slice(0, 40)) for (const e of S.cls[g.id].events) {
    if (e.sev !== 'blunder' || e.kind === 'deep' || !e.visible) continue;
    const key = `${g.id}-${e.ply}`; if (!seen.has(key)) out.push({ g, e, key });
  }
  // with 10 or more blunder-check items in the deck, the warm-up asks 3 of those (due ones first) instead of 3 blunder positions
  if (Object.values(S.deck).filter(x => x.kind === 'bc' && bcActive(x)).length >= 10) {
    const items = bcPick(3);
    if (items.length) return bcRun({ list: items, title: 'Warm-up', close: 'today', onFinish: (right, n) => warmupChecklist(right, n) });
  }
  const list = out.slice(0, 3);
  if (!list.length) return warmupChecklist(0, 0);
  warmStep(list, 0, 0);
}
function warmStep(list, i, right) {
  cleanup();
  if (i >= list.length) return warmupChecklist(right, list.length);
  const { g, e, key } = list[i];
  fixScreen(g, e, fensOf(g), {
    mode: 'deck', head: topbar('Warm-up', { sub: `Your game against ${g.opp}, move ${e.moveNo}`, cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: 'today' }),
    onGraded: ok => { if (ok) right++; S.meta.wuSeen = [...(S.meta.wuSeen || []), key].slice(-90); saveMeta(); },
    onDone: () => warmStep(list, i + 1, right),
  });
}
function warmupChecklist(right, n) {
  cleanup();
  const spot = focusSpots()[0], lost = S.games[0] && S.cls[S.games[0].id] && S.cls[S.games[0].id].score === 0 && Date.now() - S.games[0].end * 1000 < 3 * 3600e3;
  const tip = spot ? ({ missed: 'Every move, look for your own checks, captures and threats first: the win may be there.', hung: 'Before you let go of a piece, ask: is it protected where it lands?', ignored: 'Every move, first ask: what is attacked right now?',
    tactic: 'Every move, ask: what does his last move want? Then look for his checks, captures and threats.', endgame: 'In the endgame, bring your king and count tempi before you trade.', slip: 'When you are winning, play safe moves: trade pieces and stop his counterplay first.',
    fast: 'When the position is sharp, slow down: see his best reply before you move.', clock: 'Keep time for later: play your known lines fast.', punish: 'When he makes a mistake, stop and look for the punishment: checks, captures, threats for you.', miscount: 'Before you take, count the swap to the end: who takes last, and what is left?' })[spot.key] || 'Play your known lines and look for his threats first.' : null;
  const rules = [
    'Play the opening you know quickly; think when you leave your lines.',
    'Every move: what does his last move want? His checks, captures and threats first, then yours.',
    'Before you let go of the piece, look once more at the end of your line.',
    'Low on time: simple, safe moves. No long thinks after move 30.',
  ];
  view.innerHTML = `${topbar('Warm-up', { sub: 'Your checklist for this game', close: 'today' })}
    <section class="hero" style="margin-top:8px"><div class="eyebrow">${n ? `${right} of ${n} found first time` : 'Ready'}</div><h2>Before you press Play</h2>
    ${lost ? '<p>Your last game was a loss. It is over. This is a new game: one move at a time.</p>' : ''}</section>
    <section class="card"><div class="list">${rules.map((r, i) => `<div class="item nochev"><span class="check" style="border-color:var(--brand)">${i + 1}</span><span>${esc(r)}</span></div>`).join('')}
    ${tip ? `<div class="item nochev"><span class="check" style="border-color:var(--acc)">!</span><span><b>${esc(spot.title)}:</b> ${esc(tip)}</span></div>` : ''}</div></section>
    <div class="actions"><button type="button" id="ready">I'm ready: go play</button></div>`;
  $('#ready').onclick = () => { const d = daily(); d.warm = (d.warm || 0) + 1; saveMeta(); addXP(5, 'warm-up'); go('today'); };
}

/* ---- weak spots: what your own last games say, turned into must-dos for today ---- */
const FOCUS_GAMES = 40;
const fz = () => { const d = daily(); d.fz ||= {}; return d.fz; };
const fzAdd = (key, n = 1) => { const f = fz(); f[key] = (f[key] || 0) + n; saveMeta(); };
const MOTIF_THEMES = { fork: ['fork'], discovered: ['discoveredAttack'], mate: ['backRankMate', 'mateIn2', 'kingsideAttack'] };
// the drill's name for a motif: "Mating attacks" for the mate drill (its first puzzle theme is only back-rank mates)
const motifName = m => (m === 'mate' ? 'Mating attacks' : PZ.THEME_NAMES[MOTIF_THEMES[m][0]]);
const MOTIF_WORDS = { fork: 'forks', discovered: 'discovered attacks', mate: 'mating attacks', other: 'tactics' };
// an opening weak spot: his results after the first two plies k of a tree. With 3 or more learned end lines after them it is a sparring
// task, done when a session of those lines is finished today (docs/specs/2026-12-18-sparring.md D9); else learn or review a line
function opSpot(T, k, n, sc) {
  const label = k.split(' ').map((m, i) => i % 2 ? m : `${i / 2 + 1}.${m}`).join(' ');
  const scope = SP.scopeOfStart(T, k.split(' ')), ids = new Set(scope.pieceIds), ends = SP.endLines(T.P.filter(P => ids.has(P.id)), pieceItem);
  const task = ends.length >= 3 ? { label: SPT.must(T.name, label), target: 1, unit: 'session', spar: true, scopeId: scope.id, start: () => sparStart(sparScope(scope.id), 'spar', { remember: false }) }
    : { label: `${T.name}: learn or review a line`, target: 1, unit: 'line', tree: T, start: () => go(T.route) };
  return { key: 'op:' + T.key + ':' + k, score: Math.round(n * (0.5 - sc) * 2.5), title: SX.opName(k), why: `You scored ${Math.round(sc * 100)}% in your last ${n} games after ${label}.`, task };
}
let FORCED_SPOTS = null; // dev only (window.__ct.forceSpots): weakSpots() returns these opening spots, [{ key: 'op:white:e4 c5', n, sc }] ([] = none; null = the real ones)
function weakSpots() {
  if (FORCED_SPOTS) return FORCED_SPOTS.map(f => { const [, tk, k] = f.key.split(':'), T = activeTrees().find(t => t.key === tk); return T ? opSpot(T, k, f.n || 12, f.sc ?? 0.42) : null; }).filter(Boolean);
  const gs = S.games.slice(0, FOCUS_GAMES); if (gs.length < 8) return [];
  const ev = []; for (const g of gs) for (const e of S.cls[g.id].events) if (counted(e)) ev.push({ g, e });
  // the times of each kind (js/stats.js kindCounts: costly moves by FIX_KEY, the rule the villains and the roast count by too)
  const n = gs.length, K = SX.kindCounts(gs, S.cls), cnt = k => K[k] || 0, name = SX.nameOf;
  const out = [];
  // a must-do needs material to train on: positions not fixed yet, endgames not won yet, won positions not converted yet
  const avail = { punish: Math.max(0, convPoolNow().punish.length - (fz().punish || 0)), miscount: Math.max(0, swapPoolNow().trouble.length - (fz().miscount || 0)), missed: focusList('missed').length, hung: focusList('hung').length, ignored: thrMissedOpen().length,
    endgame: egMoments().filter(x => !x.done).length, slip: convertCandidates().filter(x => !(S.meta.converted || []).includes(x.id)).length };
  // positions answered right today wait for another day (two-day rule): the spot stays while any is unfixed, today's target counts the rest
  const today = { missed: focusList('missed', { today: true }).length, hung: focusList('hung', { today: true }).length, ignored: focusList('ignored', { today: true }).length };
  // a kind's Must chip on Today is its one name and its target (js/stats.js mustLabel): "Unpunished mistakes: 5 positions"
  const add = (key, score, title, why, task) => {
    if (score < 3) return;
    if (key in avail) { if (!avail[key]) return; task = { ...task, target: Math.min(task.target, (key in today ? today[key] : avail[key]) + (fz()[key] || 0)) }; }
    if (SX.NAMES[key]) task = { ...task, label: SX.mustLabel(key, task.target) };
    out.push({ key, score, title, why, task });
  };
  add('missed', cnt('missed'), name('missed'), `${cnt('missed')} times in your last ${n} games you missed a win of material.`,
    { target: 5, unit: 'positions from your games', start: () => focusMoments('missed') });
  add('punish', cnt('punish'), name('punish'), CT.weakWhy(cnt('punish'), n), { target: 5, unit: CT.weakUnit, start: () => go('pundrill-fz') });
  add('miscount', cnt('miscount'), name('miscount'), ST.weakWhy(cnt('miscount'), n), { target: 5, unit: ST.weakUnit, start: () => go('swapdrill-fz') });
  add('hung', cnt('hung'), name('hung'), `${cnt('hung')} times in your last ${n} games you left a piece where it could be taken.`,
    { target: 5, unit: 'positions from your games', start: () => focusMoments('hung') });
  add('ignored', cnt('ignored'), name('ignored'), TT.weakWhy(cnt('ignored'), n), { target: 5, unit: TT.weakUnit, start: () => go('thrdrill-fz') });
  { const tac = ev.filter(x => SX.kindOf(x.e) === 'tactic'); const m = {}; for (const x of tac) { const k = MOTIF(x.e.tactic); m[k] = (m[k] || 0) + 1; }
    const top = pickMotif(m, tac.length); // strictly the most common motif, at least a third of them (not a tie, not 2 of 21)
    const motif = top ? top[0] : null;
    add('tactic', tac.length, name('tactic'), `${tac.length} times in your last ${n} games he had a tactic against you${motif ? `, ${top[1]} of them ${MOTIF_WORDS[motif]}` : ''}.`,
      { target: 10, unit: 'puzzles', start: () => tacticMust(motif) }); }   // drill A items with the motif, then mixed puzzles (docs/specs/2026-12-19-today-plan.md D3 (6))
  add('endgame', cnt('endgame'), name('endgame'), `${cnt('endgame')} of your mistakes in your last ${n} games came in the endgame.`,
    { target: 2, unit: 'endgames from your games', start: () => { S.fzEg = true; egMine(egMoments().slice(0, 2), 0, 0); } });
  add('slip', cnt('slip'), name('slip'), `${cnt('slip')} times in your last ${n} games a winning position slipped away.`,
    { target: 1, unit: CT.holdUnit, start: () => go('convert') });
  { const cs = clockStats();
    if (cs && cs.bl >= 6) {
      if (cs.blFast / cs.bl >= 0.4) add('fast', Math.round(cs.blFast * 0.7), name('fast'), `${cs.blFast} of your ${cs.bl} costly moves came after less than 10 seconds of thought.`,
        { target: 3, unit: 'long lines', start: () => calcSession(3) });
      if (cs.blLow / cs.bl >= 0.25) add('clock', Math.round(cs.blLow * 0.7), name('clock'), `${cs.blLow} of your ${cs.bl} costly moves came with under 2 minutes on your clock.`,
        { target: 1, unit: '3-minute run', start: () => go('rush') });
    } }
  if (hasRep()) for (const T of activeTrees()) {
    const games = resGames(S.games.slice(0, 80)).filter(g => treeForGame(g) === T); const by = {}; // a score: only games whose result counts
    for (const g of games) { const k = g.san.slice(0, 2).join(' '); (by[k] ||= []).push(g); }
    for (const [k, list] of Object.entries(by)) {
      if (list.length < 8) continue;
      const sc = list.reduce((a, g) => a + S.cls[g.id].score, 0) / list.length;
      if (sc > 0.42) continue;
      const o = opSpot(T, k, list.length, sc); add(o.key, o.score, o.title, o.why, o.task);
    }
  }
  return out.sort((a, b) => b.score - a.score);
}
// the one week of the app (Sunday to Saturday, local time: js/roast.js weekOf): the weekly focus, the weeks bars and the weekly roast
const weekKey = () => weekOf(Date.now()).key;
// this week's three weak spots: picked on Sunday (or first visit of the week) and kept all week
function focusSpots(all = weakSpots()) { // (a caller that has the weak spots already passes them: counting them twice is a long task)
  if (!all.length) return [];
  const f = SX.pickFocus(all, S.meta.focus, weekKey()); // the 3, at most one opening spot, kept all week (js/stats.js)
  if (f !== S.meta.focus) { S.meta.focus = f; saveMeta(); }
  return S.meta.focus.keys.map(k => all.find(x => x.key === k)).filter(Boolean);
}
const treeTouchedToday = T => Object.values(cardsOf(T)).filter(c => (c.last && localDate(c.last) === localDate()) || (c.learnedAt && localDate(c.learnedAt) === localDate())).length;
function focusDone(x) {
  const d = daily();
  if (x.task.spar) return (d.sparScopes || []).includes(x.task.scopeId) ? 1 : 0; // a finished session of those lines, not one card
  if (x.task.tree) return treeTouchedToday(x.task.tree);
  if (x.key === 'fast') return d.calc || 0;
  if (x.key === 'clock') return d.rush || 0;
  if (x.key === 'slip') return d.convert || 0;
  return fz()[x.key] || 0;
}
// positions from your own games with one kind of mistake: find the move you should have played.
// A position is fixed (S.meta.fzFixed) after right answers on two different days (S.meta.fzRight, fixStep in js/srs.js); `today`: leave
// out the ones answered right today (they wait for another day). The weak spot counts them all, so it stays while they wait.
function focusList(kind, { today = false } = {}) {
  const fixed = new Set(S.meta.fzFixed || []), R = S.meta.fzRight || {}, d = localDate(), out = [];
  for (const g of S.games.slice(0, 120)) for (const e of S.cls[g.id].events) {
    if (e.sev !== 'blunder' || spotKey(e) !== kind || !e.visible || (kind === 'missed' && e.oppJustBlundered)) continue;
    const key = `${g.id}-${e.ply}`; if (!fixed.has(key) && !(today && rightToday(R[key], d))) out.push({ g, e, key });
  }
  return out;
}
// one answer to a must-do position: the two-day rule, and the review ladder (a miss goes on the Missed positions ladder, so it comes back
// on schedule even after the weak spot leaves the week; a position another drill already holds stays with that drill)
function focusGraded(g, e, key, ok) {
  const R = S.meta.fzRight && typeof S.meta.fzRight === 'object' ? S.meta.fzRight : (S.meta.fzRight = {});
  const r = fixStep(R[key], ok, localDate());
  if (r.fixed) { delete R[key]; S.meta.fzFixed = [...new Set([...(S.meta.fzFixed || []), key])].slice(-600); }
  else R[key] = { days: r.days };
  { const ks = Object.keys(R); if (ks.length > 600) for (const k of ks.slice(0, ks.length - 600)) delete R[k]; }
  const pid = `p-${g.id}-${e.ply}`, held = S.deck[pid];
  if (held) grade(held, ok);
  else if (!ok && !S.deck[bcId(g.id, e.ply)] && !punServes(g, e)) { const it = { id: pid, kind: 'pos', gameId: g.id, ply: e.ply, due: localDate(), step: -1, reps: 0, lapses: 0 }; S.deck[pid] = it; grade(it, false); }
  saveMeta();
}
// The tactic must-do (learning review 2026-12-17, finding 6: his problem is defence, he walks into the fork): drill A items with the motif
// (2 unsafe ones from Lichess puzzles of its themes, 2 safe ones from his games), then 6 puzzles at his rating, 2 of the motif and 4 mixed,
// shuffled, the theme hidden. Every answer counts toward the must-do (10 in all).
async function tacticMust(motif) {
  const themes = motif ? MOTIF_THEMES[motif] : PZ.VILLAIN_THEMES.tactic, title = motif ? motifName(motif) : 'Tactics';
  setTab('today'); enterSession();
  const h0 = location.hash, sid0 = SID; await ensurePuzzles(); if (location.hash !== h0 || SID !== sid0) return;
  const done = focusDone({ key: 'tactic', task: {} }), want = Math.max(0, 10 - done);
  const seen = new Set(puzState().seen), has = new Set(themes);
  const unsafe = pzPick(PZ.allPuzzles().filter(p => p.themes.some(t => has.has(t))), 2, { target: drillState().rating, skip: id => seen.has(id) || !!S.deck['bc-pz-' + id] || !!S.deck['z-' + id] });
  const P = bcPoolNow(), safe = [];
  for (const c of shuffle(P.cands.filter(c => !S.deck[bcId(c.g.id, c.ply)] && !S.deck[thrId(c.g.id, c.ply)]))) { if (safe.length >= 2) break; const it = bcSafeAt(c); if (it) safe.push(it); }
  const bcList = shuffle([...unsafe, ...safe]).slice(0, Math.max(0, want - 6));
  const puzzles = () => { const R = puzState().rating - 50, skip = new Set([...puzState().seen, ...unsafe.map(x => x.pid)]); const m = PZ.pick({ themes, n: 2, target: R, seen: skip }); for (const p of m) skip.add(p.id); return shuffle([...m, ...PZ.pick({ themes: null, n: 4, target: R, seen: skip })]).slice(0, Math.min(6, want)); };
  const part2 = () => drill({ title, preset: puzzles, showTheme: false, focusKey: 'tactic' });
  if (!bcList.length) return part2();
  bcRun({ list: bcList, title, close: 'today', paceKind: 'bctac', focusKey: 'tactic', onFinish: () => part2() });
}
// The placement test (docs/specs/2026-12-19-today-plan.md D3 (8)): 2 puzzles at his puzzle rating for each of 5 untouched lessons of
// puzzles, shuffled, the theme hidden. A lesson is placed only after both of its puzzles are solved first time; it goes in at a low step,
// due in 3 days, so a lucky pass is checked soon. Taken once.
function placeTest() {
  const Ls = placeNow(); if (!Ls.length) return go('lessons');
  const byPz = new Map(), answers = [];
  drill({ title: 'Placement test', showTheme: false, paceKind: 'place',
    preset: () => { const P = puzState(), skip = new Set(P.seen); for (const L of Ls) for (const p of PZ.pick({ themes: [L.theme], n: PL.PLACE_PER, target: P.rating, seen: skip })) { if (!byPz.has(p.id)) { byPz.set(p.id, L); skip.add(p.id); } } return planCut(shuffle([...byPz.keys()].map(id => PZ.byId(id)).filter(Boolean)), 'place'); },
    onEach: (p, ok) => {
      const L = byPz.get(p.id); if (!L) return; answers.push({ lesson: L.id, ok });
      if (PL.placedLessons(answers).includes(L.id) && !lessonItem(L)) { const it = { id: 'l-' + L.id, kind: 'lesson', lesson: L.id, due: addDays(localDate(), 3), step: 0, reps: 1, lapses: 0, learnedAt: Date.now(), placed: true }; S.deck[it.id] = it; store.put('deck', it.id, it).catch(() => {}); }
    },
    onFinish: (right, total) => {
      S.meta.placeDone = localDate(); saveMeta();
      const known = Ls.filter(L => lessonItem(L) && lessonItem(L).placed).map(L => L.name);
      resultScreen('Placement test', 'lessons', `${right} of ${total} solved`, known.length ? `<p>You know these already: they come back as a review in 3 days.</p>${known.map(n => `<p><b>${esc(n)}</b></p>`).join('')}` : '<p>These lessons stay new: they come one or two a day.</p>', '<button type="button" id="hub">All lessons</button>');
      $('#hub').onclick = () => go('lessons');
    } });
}
function focusMoments(kind) {
  const spot = weakSpots().find(x => x.key === kind);
  const list = focusList(kind, { today: true }).slice(0, 5); if (list.length) paceStart('position', list.length, SX.SK.focusSkill(kind));
  focusStep(list, 0, 0, spot ? spot.title : 'Your weak spot', kind);
}
function focusStep(list, i, right, title, kind) {
  cleanup(); setTab('today'); enterSession();
  if (!list.length) { const waiting = focusList(kind).length; resultScreen(title, 'today', 'Nothing left here', waiting ? `<p>${esc(T.fzWait)}</p>` : '<p>You have fixed every position of this kind from your games. New ones come with your next imports.</p>', '<button type="button" id="hub">Done</button>'); $('#hub').onclick = () => go('today'); return; }
  if (i >= list.length) {
    resultScreen(title, 'today', `${right} of ${list.length} found first time`, '<p>These were your own mistakes. Seeing them again is how they stop happening in your games.</p>', '<button type="button" id="hub">Done</button>');
    $('#hub').onclick = () => go('today'); return;
  }
  const { g, e, key } = list[i];
  fixScreen(g, e, fensOf(g), {
    mode: 'deck', head: topbar(title, { sub: `Your game against ${g.opp}, move ${e.moveNo}`, cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: 'today' }),
    onGraded: ok => { fzAdd(kind); if (ok) { right++; addXP(10); } focusGraded(g, e, key, ok); },
    onDone: () => focusStep(list, i + 1, right, title, kind),
  });
}

/* ---- master model games: replay a game and guess the winner's move at the key moments ---- */
let MODELS = null;
async function loadModels() { if (!MODELS) MODELS = await (await fetch('data/models.json')).json(); return MODELS; }
const MODEL_KINDS = {
  'iqp-with': { name: 'Playing with the isolated d-pawn', idea: 'Your isolated d-pawn gives your pieces open files and the squares e5 and c5. Keep pieces on, attack the king, and push d4-d5 when it opens lines. Every trade helps him.' },
  'iqp-against': { name: 'Playing against the isolated d-pawn', idea: 'Block the square in front of the pawn with a knight, trade pieces (minor pieces first), then win the pawn in the endgame. The fewer pieces, the weaker the pawn.' },
  carlsbad: { name: 'The minority attack', idea: 'White pushes his two queenside pawns (b4-b5) against Black\'s three to leave Black with a weak pawn on c6 or a backward pawn. Then rooks and knights attack it.' },
  'chain-black': { name: 'Attacking the pawn chain (as Black)', idea: 'Against White\'s d4-e5 chain, strike at the base: ...c5, then ...Nc6, ...Qb6 and ...Nf5 or ...Ne7-f5 on d4. Later ...f6 hits the head. This is your Caro-Kann and French structure.' },
  'chain-white': { name: 'The pawn chain (as White)', idea: 'With the chain on d4 and e5, White has space on the kingside. Keep d4 safe, then attack with f4-f5 or pieces against Black\'s king.' },
  oppcastle: { name: 'Opposite-side castling', idea: 'Kings on opposite sides: a race. Throw your pawns at his king to open files, and bring rooks and queen to them. Speed matters more than a pawn.' },
};
// Master games, a row of the Structures page (#structure, js/structui.js): the next one, then all of them by pawn structure
async function vModels() {
  const all = await loadModels(); if (location.hash !== '#models') return;
  const done = S.meta.models || {}, next = all.findIndex((m, i) => done[i] == null);
  const kinds = [...new Set(all.map(m => m.kind))];
  // the players' names stay as they are in Hebrew
  const vs = m => `<bdi data-notr>${esc(m.w)}</bdi> <span>vs</span> <bdi data-notr>${esc(m.b)}</bdi>`;
  const row = ([m, i]) => GU.rowHtml({ href: `#model-${i}`, title: vs(m), sub: `${m.year && m.year !== '????' ? esc(m.year) + ' · ' : ''}${m.result} · ${m.moments.length} key moments`, side: done[i] != null ? `${done[i]}/${m.moments.length}` : '' });
  const folds = kinds.map(k => { const of = all.map((m, i) => [m, i]).filter(([m]) => m.kind === k);
    return LU.foldHtml({ k: 'md-' + k, title: MODEL_KINDS[k].name, side: `${of.filter(([, i]) => done[i] != null).length}/${of.length}`, open: foldOpen('md-' + k), body: `<p class="note">${esc(MODEL_KINDS[k].idea)}</p>${GU.listHtml(of.map(row))}` }); }).join('');
  const m = all[next];
  underLearn({ page: 'mastergames', title: 'Master games', backLabel: trNow('Back'),
    main: m ? { label: 'Play the next master game', why: vs(m) } : null,
    body: `<p class="note">Each game shows one structure. Play through it and guess the winner's move at the key moments.</p><p class="note">${Object.keys(done).length} of ${all.length} played</p>${folds}` });
  wireBackTo('structure');
  wireMain(m && (() => go('model-' + next)));
}
async function vModel(idx) {
  const all = await loadModels(); const m = all[+idx]; if (!m) return go('models');
  if (location.hash !== '#model-' + idx) return;
  const flow = 'model:' + idx, cid = contentId(m.san);
  modelScreen(m, MODEL_KINDS[m.kind], {
    close: 'models', kept: AT.load(flow, cid), onState: state => AT.save(flow, cid, state.k, state),
    onFinish: found => {
      AT.clear(flow);
      S.meta.models = { ...(S.meta.models || {}), [idx]: Math.max(found, (S.meta.models || {})[idx] || 0) }; saveMeta();
      return { label: 'All master games', go: () => go('models') };
    },
  });
}
// guess the winner's moves at a game's key moments: m = { w, b, result, winner, san[], moments[] }, K = { name, idea } (the plan in words);
// onFinish(found, asked) -> { label, go } : the button at the end (called once). onState(state) as the screen changes, until the end; kept: that state
// after a reload (the move on the board, what was asked and found, the question being answered)
function modelScreen(m, K, { close, onFinish, extra = '', bar = `${m.w} vs ${m.b}`, sub = K.name, kept = null, onState = null }) {
  const sid = SID;
  const fens = [new Chess().fen()], ucis = [];
  { const c = new Chess(); for (const s of m.san) { const mv = c.move(s); ucis.push(mv.lan); fens.push(c.fen()); } }
  const winName = m.winner === 'w' ? m.w : m.b;
  let k = 0, asking = null, found = 0, asked = 0, tries = 0;
  const answered = new Set(kept ? kept.answered : []);   // plies already asked: stepping back never asks (or counts) a moment twice
  if (kept) { found = kept.found; asked = kept.asked; }
  let after = null;
  const keep = () => { if (onState && !after) onState({ k, found, asked, tries, asking: !!asking, answered: [...answered] }); };
  const qs = new Map(m.moments.map(x => [x.ply, x]));
  view.innerHTML = `${topbar(bar, { sub, close })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="why" class="explain"></div>
    <p class="linemoves" id="lm" style="max-height:72px;overflow:auto"></p>
    <details class="tgroup"><summary><b>The plan in this structure</b></summary><p class="note">${esc(K.idea)}</p>${extra}</details></section>
    <div class="actions"><button type="button" class="alt" id="back">◀</button><button type="button" class="alt" id="fwd">▶</button><button type="button" id="nextq">Next question</button></div>`;
  board = new Board($('#b'), { fen: fens[0], orientation: m.winner, onMove: uci => guess(uci) });
  const label = n => `${n % 2 === 0 ? (n / 2 + 1) + '.' : ''}${m.san[n]}`;
  const paint = () => {
    $('#lm').innerHTML = m.san.slice(0, k).map((s, n) => `<span class="${qs.has(n) ? 'now' : ''}">${esc(label(n))}</span>`).join(' ');
    $('#lm').scrollTop = 1e6;
    $('#back').disabled = k <= 0 || !!asking; $('#fwd').disabled = !!asking; // (while a move is asked, the steps do nothing)
    const left = m.moments.filter(x => x.ply >= k && !answered.has(x.ply)).length;
    $('#prompt').textContent = asking ? `Move ${Math.floor(k / 2) + 1}: what did ${winName} play?` : k >= m.san.length ? `Game over: ${m.result}.` : `${left} key moment${left === 1 ? '' : 's'} left. Step through, or jump to the next question.`;
    keep();
  };
  const show = async (n, animate = false) => {
    if (animate && n === k + 1) { await board.play(ucis[k], true); sfx.move(); } else { await board.set(fens[n], false); }
    if (sid !== SID) return; // left while the board was drawing: nothing here to paint or keep
    k = n; if (k > 0) board.lastMove(ucis[k - 1]); paint();
  };
  const ask = (again = false) => {
    asking = qs.get(k); if (!again) { tries = 0; asked++; answered.add(k); }
    $('#msg').className = 'msg'; $('#msg').textContent = 'Find the move. Think about the plan of this structure.';
    $('#why').innerHTML = ''; paint(); board.enable(m.winner);
  };
  const reveal = (ok, why = '') => {
    const x = asking; asking = null; board.disable();
    if (ok) { found++; addXP(6); sfx.good(); } else sfx.bad();
    keep();
    $('#msg').className = 'msg ' + (ok ? 'ok' : 'bad');
    $('#msg').textContent = ok ? (x.accept[0] === x.uci || ok === 'exact' ? `Yes: ${x.san}.` : `Good, that works too. ${winName} played ${x.san}.`) : `${winName} played ${x.san}.`;
    $('#why').innerHTML = `<div class="helpbox">${why ? `<p>${esc(why)}</p>` : ''}<p>${esc(x.note)}</p></div>`;
    (async () => { if (ok === true) await board.set(fens[k], false); await show(k + 1, true); })();   // an accepted move other than the master's is on the board: show the game's own move
    showBelowBoard($('#msg'));
  };
  async function guess(uci) {
    if (!asking) return;
    const x = asking;
    if (uci === x.uci) return reveal('exact');
    if (x.accept.includes(uci)) return reveal(true);
    tries++; board.disable(); keep();
    $('#msg').className = 'msg'; $('#msg').textContent = 'Checking…';
    const why = await whyNotMove(fens[k], uci, m.winner);
    if (sid !== SID || asking !== x) return;
    if (tries >= 2) { await board.set(fens[k], false); return reveal(false, why); }
    await board.set(fens[k], false); if (k > 0) board.lastMove(ucis[k - 1]);
    $('#msg').className = 'msg bad'; $('#msg').textContent = why ? `${why} One more try.` : 'Not what the master played, and not as strong. One more try.';
    board.enable(m.winner);
  }
  const finish = () => {
    after = after || onFinish(found, asked);
    $('#msg').className = 'msg ok'; $('#msg').textContent = `Game over (${m.result}). You found ${found} of ${asked} key moves.`;
    $('#why').innerHTML = `<div class="helpbox"><p><b>The plan to remember</b></p><p>${esc(K.idea)}</p></div>`;
    $('#nextq').textContent = after.label; $('#nextq').onclick = after.go;
  };
  $('#back').onclick = () => { if (asking || k === 0) return; show(k - 1); };
  $('#fwd').onclick = async () => { if (asking) return; if (k >= m.san.length) return finish(); await show(k + 1, true); if (qs.has(k) && !answered.has(k)) ask(); else if (k >= m.san.length) finish(); };
  $('#nextq').onclick = async () => {
    if (asking) return;
    const nx = m.moments.find(x => x.ply >= k && !answered.has(x.ply));
    if (!nx) { await show(m.san.length); return finish(); }
    await show(nx.ply); ask();
  };
  if (!kept) return paint();
  tries = kept.tries; if (kept.asking) asking = qs.get(kept.k) || null;   // the question he was answering, with the tries it had
  show(kept.k).then(() => { if (sid === SID && asking) ask(true); }, () => { /* left while the board was drawing */ });
}

/* ---- structure of the week (docs/specs/2026-12-22-structures.md): the screens are js/structui.js, on the course, master game and play screens ---- */
let STRUCT_UI = null;
function structPlay({ title, bar, sub, close, fen, me, note: [text, src], goalText, goal, onExit, saved, onMoves }) {
  view.innerHTML = `${topbar(bar, { sub, close })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt" id="prompt"></p><p><b>${esc(SWT.goalPrefix)}</b> <span>${esc(goalText)}</span></p><p class="note" id="stnote">${esc(text)}</p><p class="msg" id="msg"></p><div id="exp" class="explain"></div>
    <p class="note">${esc(src)}</p><div class="row" id="actions"></div></section>`;
  board = new Board($('#b'), { fen, orientation: me });
  playOut({ startFen: fen, color: me, title, goal, exitLabel: 'Done', onExit, saved, onMoves });
}
// the structure of the week. The Open Sicilian only for someone whose openings lead to it (a Sicilian as White or Black);
// the others for everyone. `structNow`: the current one (the last one when all are finished), for Today and the Learn pages.
const hasSicilian = () => hasRep() && ['najdorf', 'dragon'].some(k => TREES[k] && !TREES[k].off);
const structNow = () => { const ids = SW.idsFor(hasSicilian()), now = SW.currentId(S.meta, ids), id = now || ids[ids.length - 1]; return { ids, id, left: !!now, done: SW.doneCount(S.meta, id), ...SWP[id] }; };
// Today's focus: the current structure; on the day one was finished, still that one (the next starts tomorrow)
const weekStruct = () => {
  const s = structNow(), today = localDate(), task = SW.structTask(S.meta, S.deck, today, s.ids);
  return { s, task, id: !task && !s.done ? s.ids.find(x => SW.stateOf(S.meta, x).last === today) || s.id : s.id };
};
// A new profile under 1200 gets no structure in its day until he starts a day of one himself (it stays open under Learn).
const structQuiet = () => !!S.meta.madeAt && !S.meta.structOn && !Object.keys(S.meta.struct || {}).length && (myLevel() ?? 1000) < 1200;
const weekNow = () => { if (structQuiet()) return null; const { s, task, id } = weekStruct(); return weekFocus({ on: true, title: SWP[id].name, task, left: s.left }); };
// for the order of the reviews (js/day.js reviewPick): which waiting game had this week's structure. Asked only when several wait.
const weekReview = () => {
  if (structQuiet()) return null;
  const { s, id } = weekStruct();
  return s.left ? { name: SWP[id].name, has: gid => { const g = S.games.find(x => x.id === gid); return !!g && structureIdOf(g, hasSicilian()) === id; } } : null;
};
// a new player who starts a day of the week himself has it in Today from then on (day.js, structOn). Hands the route's first part back.
function startsStruct(a, b) {
  if (S.meta.madeAt && !S.meta.structOn && /^d[1-7]$/.test(b || a || '')) { S.meta.structOn = true; saveMeta(); }
  return a || '';
}
const structUI = () => STRUCT_UI || (STRUCT_UI = makeStructUI({
  S, view, $, esc, topbar, go, resultScreen, addXP, saveMeta, localDate, grade, modelScreen, at: AT, course: vCourse, playScreen: structPlay, srcLine: srcLine2, ready: seedOppReady, paceStart, paceCount, sicilian: hasSicilian, games: () => S.games, gameList: (games, shown) => gameList(games, shown),
  page: (o, home) => { view.innerHTML = LU.subHtml(o); wireBackTo(home); }, backLabel: () => trNow('Back to Learn'), backToWeek: () => trNow('Back'),
  fromPlan: () => S.fromPlan, nextInPlan: () => { S.autoNext = true; go('today'); },
}));

/* ---- practical rook endings from real games: win them or hold them ---- */
let ROOKEND = null;
async function loadRookEnd() { if (!ROOKEND) ROOKEND = await (await fetch('data/rookend.json')).json(); await seedOppReady(); return ROOKEND; }
const ROOK_RULES = 'Rook behind passed pawns, yours and his. An active rook is worth a pawn. Cut his king off along a file or rank. Bring your king up. When defending, keep checking from far away.';
async function vRookEnd(idArg) {
  const all = await loadRookEnd(); if (!location.hash.startsWith('#rookend')) return;
  const done = new Set(S.meta.rookDone || []);
  if (idArg != null && all[+idArg]) return rookPlay(all, +idArg);
  const n = all.filter((_, i) => done.has(i)).length;
  view.innerHTML = `${topbar('Real rook endings', { sub: `${n} of ${all.length} done`, close: 'endgames' })}
    <section class="hero" style="margin-top:8px"><h2>Rook endings from real games</h2><p>${esc(CT.rookHero)}</p>
    <button type="button" id="go">Play the next one</button></section>
    <section class="card"><h2>The rules</h2><p class="note">${esc(ROOK_RULES)}</p></section>
    <section class="card"><h2>Positions</h2><div class="list">${all.map((x, i) => `<a class="item" href="#rookend-${i}"><span><b>${x.goal === 'convert' ? CT.rookConvert : 'Hold the draw'}</b><br><small>${x.src === 'master' ? vsHtml(x.title) : esc(ownGames() && mineOpp(x) ? 'Your game against ' + mineOpp(x) : 'A real game')}</small></span><span class="tag ${done.has(i) ? 'win' : ''}">${done.has(i) ? 'Done' : x.me === 'w' ? 'White' : 'Black'}</span></a>`).join('')}</div></section>`;
  $('#go').onclick = () => { const i = all.findIndex((_, j) => !done.has(j)); go('rookend-' + (i < 0 ? 0 : i)); };
}
function rookPlay(all, i) {
  const x = all[i], fromPlan = S.fromPlan, played = () => { const d = daily(); d.rookend = (d.rookend || 0) + 1; saveMeta(); };   // one a day in Today's Endgames block
  paceStart('rookend', 1);
  view.innerHTML = `${topbar(x.goal === 'convert' ? CT.rookConvert : CT.rookHold, { sub: ownGames() && mineOpp(x) ? 'Your game against ' + mineOpp(x) : 'A real game', subHtml: x.src === 'master' ? vsHtml(x.title) : '', close: 'rookend' })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"></div>
    <p class="note"><span>${x.goal === 'convert' ? CT.rookNote : 'You are worse. Hold for 30 moves without dropping below 25%.'}</span> <span>${esc(ROOK_RULES)}</span></p><div class="row" id="actions"></div></section>`;
  board = new Board($('#b'), { fen: x.fen, orientation: x.me });
  playOut({ startFen: x.fen, color: x.me, title: x.goal === 'convert' ? CT.holdPrompt : 'Your move: hold it', strength: x.goal === 'convert' ? null : 'full', exitLabel: fromPlan ? 'Next in plan' : 'Next', skipLabel: 'Skip',
    // Skip (no result yet) counts nothing; inside the plan the step is dropped for today, or "next" would open the same position again
    onExit: judged => { if (fromPlan) { if (!judged) { daily().rookSkip = 1; saveMeta(); } S.autoNext = true; return go('today'); } const all2 = all, done = new Set(S.meta.rookDone || []); const nx = all2.findIndex((_, j) => j > i && !done.has(j)); go(nx >= 0 ? 'rookend-' + nx : 'rookend'); },
    // a convert position is played as the hold goal (data/rookend.json is unchanged): the position counts once he has kept the win for 10 moves
    goal: { type: x.goal === 'convert' ? 'hold' : x.goal, max: x.goal === 'draw' ? 30 : 40,
      onHold: pass => { played(); if (pass) { S.meta.rookDone = [...new Set([...(S.meta.rookDone || []), i])]; addXP(20, 'rook ending'); saveMeta(); } },
      onEnd: won => { played(); if (won) { S.meta.rookDone = [...new Set([...(S.meta.rookDone || []), i])]; addXP(20, 'rook ending'); saveMeta(); } } } });
}

/* ---- Puzzle Rush: 3 minutes, 5 minutes, or Survival (three mistakes and you're out) ---- */
const RUSH_MODES = { r3: { name: '3 minutes', secs: 180 }, r5: { name: '5 minutes', secs: 300 }, surv: { name: 'Survival', secs: 0 } };
function vRush() {
  paceStart('puzzle', 0, 'time');   // a run counts as time in Tactics (no pace sample), and trains Time use
  const R = S.meta.rush || {};
  view.innerHTML = `${topbar('Puzzle Rush', { sub: 'Solve as many as you can', close: 'tr-tactics' })}
    <section class="hero" style="margin-top:8px"><h2>Puzzle Rush</h2><p>Puzzles start easy and get harder with every one you solve. Three mistakes and the run is over. Your misses come back later as reviews.</p></section>
    <div class="list">${Object.entries(RUSH_MODES).map(([k, m]) => `<button type="button" class="item" data-m="${k}"><span><b>${m.name}</b><br><small>${m.secs ? 'Against the clock, three mistakes allowed' : 'No clock: as far as you can go with three mistakes'}</small></span><span class="tag ${R[k] ? 'win' : ''}">${R[k] ? 'Best ' + R[k] : 'Play'}</span></button>`).join('')}</div>
    <p class="note" style="margin-top:14px">Rush trains fast pattern spotting. In your real games, keep the slow habit: check his replies before every move.</p>`;
  for (const b of view.querySelectorAll('[data-m]')) b.onclick = () => rushRun(b.dataset.m);
}
async function rushRun(mode) {
  setTab('train'); enterSession();
  const h0 = location.hash, sid0 = SID;
  await ensurePuzzles();
  if (location.hash !== h0 || SID !== sid0) return;
  cleanup();
  const M = RUSH_MODES[mode], sid = SID;
  const seen = new Set(puzState().seen), seen0 = new Set(seen); const missed = [];
  let score = 0, strikes = 0, over = false, timer = null;
  skillItems(() => score + strikes);
  const end = M.secs ? Date.now() + M.secs * 1000 : 0;
  puzzleLayout(topbar('Puzzle Rush', { sub: M.name, cnt: '…', close: 'rush' }));
  $('#act').innerHTML = '<button type="button" class="alt" id="quit">End run</button>';
  const head = () => {
    if (sid !== SID) { clearInterval(timer); if (!over) saveRun(); return; }
    const left = M.secs ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : null;
    const cnt = $('.topbar .cnt'); if (cnt) cnt.textContent = `${left != null ? mmss(left) + ' · ' : ''}${'✕'.repeat(strikes)}${'○'.repeat(3 - strikes)}`;
    $('#prompt').textContent = `Score ${score}`;
    if (left === 0 && !over) finish('Time is up.');
  };
  timer = setInterval(head, 250);
  let best = 0, newBest = false;
  // saves the run: at the end, or when you leave the screen in the middle of it
  const saveRun = () => {
    over = true; clearInterval(timer);
    const R = S.meta.rush || {}; best = R[mode] || 0; newBest = score > best;
    const played = score + strikes > 0;   // a run left at once, before one puzzle, is not a run
    S.meta.rush = { ...R, [mode]: Math.max(best, score), runs: (R.runs || 0) + (played ? 1 : 0) };
    if (played && mode === 'r3') daily().rush = (daily().rush || 0) + 1;   // the weekly task asks for a three-minute run
    for (const p of missed) { const id = 'z-' + p.id; if (!S.deck[id]) { const it = { id, kind: 'puz', pid: p.id, due: addDays(localDate(), 1), step: -1, reps: 0, lapses: 1 }; S.deck[id] = it; store.put('deck', id, it).catch(() => {}); } }
    for (const id of seen) if (!seen0.has(id)) markSeen(id);
    if (score) addXP(Math.min(60, score * 2), 'puzzle rush');
    saveMeta();
  };
  const finish = why => {
    if (over) return; if (board) board.disable();
    saveRun();
    cleanup();
    resultScreen('Puzzle Rush', 'rush', `${score} solved`, `<p><span>${esc(why)}</span> ${newBest ? '<b>New best!</b>' : best ? `<span>Your best: ${best}.</span>` : ''}</p>${missed.length ? `<p>${missed.length} miss${missed.length > 1 ? 'es' : ''}: ${missed.length > 1 ? 'they come' : 'it comes'} back tomorrow in "Puzzles you missed".</p>` : ''}`,
      `${missed.length ? '<button type="button" class="alt" id="rv">Review misses now</button>' : '<button type="button" class="alt" id="hub">Done</button>'}<button type="button" id="again">Again</button>`);
    if ($('#hub')) $('#hub').onclick = () => go('rush');
    if ($('#rv')) $('#rv').onclick = () => drill({ title: 'Rush misses', preset: () => missed.slice(), showTheme: false, review: true });
    $('#again').onclick = () => rushRun(mode);
  };
  $('#quit').onclick = () => finish('You ended the run.');
  const next = async () => {
    if (over || sid !== SID) return;
    const p = PZ.pick({ n: 1, target: Math.min(2700, 650 + score * 45), spread: 50, seen })[0];
    if (!p) return finish('No more puzzles at this level.');
    seen.add(p.id);
    const setup = p.moves[0], sol = p.moves.slice(1);
    const c0 = new Chess(p.fen); c0.move({ from: setup.slice(0, 2), to: setup.slice(2, 4), promotion: setup[4] || 'q' });
    const me = c0.turn(); let k = 0, busy = true;
    if (board) board.destroy();
    board = new Board($('#b'), { fen: p.fen, orientation: me, onMove: uci => move(uci) });
    $('#msg').className = 'msg'; $('#msg').textContent = `${me === 'w' ? 'White' : 'Black'} to move`;
    head();
    setTimeout(async () => { if (sid !== SID || over) return; const mv = await board.play(setup); moveSound(mv); busy = false; board.enable(me); }, 300);
    async function move(uci) {
      if (busy || over) return;
      const mate = new Chess(board.fen()).isCheckmate();
      if (uci === sol[k] || (mate && k === sol.length - 1)) {
        k++;
        if (k >= sol.length || mate) { score++; sfx.good(); $('#msg').className = 'msg ok'; $('#msg').textContent = '✓'; busy = true; head(); setTimeout(next, 350); return; }
        busy = true; board.disable();
        await new Promise(r => setTimeout(r, 250)); if (sid !== SID || over) return;
        const mv = await board.play(sol[k]); moveSound(mv); k++; busy = false; board.enable(me);
        return;
      }
      // another move that wins just as well counts (as in normal puzzles)
      busy = true; board.disable();
      try {
        const b0 = new Chess(p.fen); b0.move({ from: setup.slice(0, 2), to: setup.slice(2, 4), promotion: setup[4] || 'q' }); for (let j = 0; j < k; j++) b0.move({ from: sol[j].slice(0, 2), to: sol[j].slice(2, 4), promotion: sol[j][4] || 'q' });
        const after = board.fen();
        if (!new Chess(after).isGameOver()) {
          const [r0, r1] = await Promise.all([engine.search(b0.fen(), { nodes: 80000, multipv: 1 }), engine.search(after, { nodes: 80000, multipv: 1 })]);
          if (sid !== SID || over) return;
          if (r0.l.length && r1.l.length) { const w0 = winFor(r0.l[0], me), w1 = winFor(r1.l[0], me); if (w1 >= 85 && w0 - w1 < 5) { score++; sfx.good(); $('#msg').className = 'msg ok'; $('#msg').textContent = '✓ Another winning move'; head(); setTimeout(next, 600); return; } }
        }
      } catch (e) { /* treat it as wrong */ }
      if (sid !== SID || over) return;
      // a wrong move: a strike, show the answer for a moment, then the next puzzle
      strikes++; missed.push(p); sfx.bad(); head();
      $('#msg').className = 'msg bad'; $('#msg').textContent = '✕';
      try { const before = new Chess(p.fen); before.move({ from: setup.slice(0, 2), to: setup.slice(2, 4), promotion: setup[4] || 'q' }); for (let j = 0; j < k; j++) before.move({ from: sol[j].slice(0, 2), to: sol[j].slice(2, 4), promotion: sol[j][4] || 'q' }); await board.set(before.fen(), false); board.arrow(sol[k], 'good'); $('#msg').textContent = `✕ The move was ${uciToSan(before.fen(), sol[k])}`; } catch (e) { /* keep going */ }
      if (strikes >= 3) { setTimeout(() => finish('Three mistakes.'), 1300); return; }
      setTimeout(next, 1300);
    }
  };
  head(); next();
}

/* ---- board vision: short timed drills that train seeing the whole board ---- */
const VISION = {
  sq: { name: 'Find the square', what: 'A square is named: tap it. No coordinates, and the board flips.', secs: 30 },
  col: { name: 'Light or dark?', what: 'Say the colour of a square without looking.', secs: 30 },
  kn: { name: 'Knight routes', what: 'How many moves does the knight need to reach the marked square?', secs: 60 },
  att: { name: 'Count the attackers', what: 'How many pieces of one side attack the marked piece?', secs: 60 },
  loose: { name: 'Loose pieces', what: 'Tap every piece that nothing defends. Loose pieces drop off.', secs: 0 },
};
const SQS = [...'abcdefgh'].flatMap(f => [1, 2, 3, 4, 5, 6, 7, 8].map(r => f + r));
const rndOf = a => a[Math.floor(Math.random() * a.length)];
function knightDist(a, b) {
  const p = s => [s.charCodeAt(0) - 97, +s[1] - 1]; const [ax, ay] = p(a), [bx, by] = p(b);
  const seen = new Map([[ax * 8 + ay, 0]]), q = [[ax, ay]];
  while (q.length) { const [x, y] = q.shift(), d = seen.get(x * 8 + y); if (x === bx && y === by) return d;
    for (const [dx, dy] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 7 || ny > 7 || seen.has(nx * 8 + ny)) continue; seen.set(nx * 8 + ny, d + 1); q.push([nx, ny]); } }
  return 0;
}
function vVision() {
  const V = S.meta.vision || {};
  view.innerHTML = `${topbar('Board vision', { sub: 'Short drills, a minute or less', close: 'tr-calc' })}
    <section class="hero" style="margin-top:8px"><h2>See the whole board</h2><p>Most blunders come from not seeing a piece. These quick drills train your eyes. Do two or three a day, on the phone too.</p></section>
    <div class="list">${Object.entries(VISION).map(([k, d]) => `<button type="button" class="item" data-v="${k}"><span><b>${d.name}</b><br><small>${d.what}</small></span><span class="tag ${V[k] ? 'win' : ''}">${V[k] ? 'Best ' + V[k] : d.secs ? d.secs + ' s' : '5'}</span></button>`).join('')}</div>`;
  for (const b of view.querySelectorAll('[data-v]')) b.onclick = () => visionRun(b.dataset.v);
}
async function visionRun(kind) {
  const D = VISION[kind]; enterSession();
  if (kind === 'att' || kind === 'loose') { setTab('train'); const h0 = location.hash, s0 = SID; await ensurePuzzles(); if (location.hash !== h0 || SID !== s0) return; }
  cleanup();
  const sid = SID; let score = 0, wrong = 0, over = false, timer = null, round = 0;
  const end = D.secs ? Date.now() + D.secs * 1000 : 0;
  puzzleLayout(topbar(D.name, { sub: 'Board vision', cnt: '…', close: 'vision' }));
  const head = () => {
    if (sid !== SID) { clearInterval(timer); return; }
    const left = D.secs ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : null;
    const c = $('.topbar .cnt'); if (c) c.textContent = left != null ? `${left} s · ${score}` : `${round} / 5 · ${score}`;
    if (left === 0 && !over) finish();
  };
  if (D.secs) timer = setInterval(head, 250);
  const finish = () => {
    if (over) return; over = true; clearInterval(timer);
    const V = S.meta.vision || {}; const best = V[kind] || 0;
    S.meta.vision = { ...V, [kind]: Math.max(best, score) };
    if (score) addXP(Math.min(30, score), 'board vision'); saveMeta();
    cleanup();
    resultScreen(D.name, 'vision', `${score} right${wrong ? `, ${wrong} wrong` : ''}`, `<p>${score > best ? '<b>New best!</b>' : best ? `Your best: ${best}.` : ''}</p>`,
      '<button type="button" class="alt" id="hub">Other drills</button><button type="button" id="again">Again</button>');
    $('#hub').onclick = () => go('vision'); $('#again').onclick = () => visionRun(kind);
  };
  const flash = (ok, text) => { if (ok) { score++; sfx.good(); } else { wrong++; sfx.bad(); } $('#msg').className = 'msg ' + (ok ? 'ok' : 'bad'); $('#msg').textContent = text; head(); };
  const buttons = (opts, cb) => { $('#act').innerHTML = opts.map((o, i) => `<button type="button" class="alt" data-o="${i}">${esc(String(o))}</button>`).join(''); for (const b of $('#act').querySelectorAll('[data-o]')) b.onclick = () => cb(opts[+b.dataset.o]); };
  const newBoard = (fen, orient, coords = true) => { if (board) board.destroy(); board = new Board($('#b'), { fen, orientation: orient, coords }); return board; };
  let off = null;
  const next = () => {
    if (over || sid !== SID) return; round++; head();
    if (off) { off(); off = null; }
    if (kind === 'sq') {
      const target = rndOf(SQS), orient = Math.random() < 0.5 ? 'w' : 'b';
      newBoard(new Chess().fen(), orient, false);
      $('#prompt').textContent = `Tap ${target} (you are ${orient === 'w' ? 'White' : 'Black'})`;
      off = board.onTap(sq => { off(); off = null; board.mark(target, 'hint'); flash(sq === target, sq === target ? '✓' : `✕ That was ${sq}`); setTimeout(next, sq === target ? 250 : 900); });
    } else if (kind === 'col') {
      if (round === 1) { $('.boardwrap').hidden = true; }
      const target = rndOf(SQS), dark = (target.charCodeAt(0) - 97 + +target[1]) % 2 === 1;
      $('#prompt').textContent = `${target}: light or dark?`; $('#prompt').style.fontSize = 'calc(28px*var(--desk-scale,1))';
      buttons(['Light', 'Dark'], a => { const ok = (a === 'Dark') === dark; flash(ok, ok ? '✓' : `✕ ${target} is ${dark ? 'dark' : 'light'}`); next(); });
    } else if (kind === 'kn') {
      let a, b, d; do { a = rndOf(SQS); b = rndOf(SQS); d = knightDist(a, b); } while (d < 1 || d > 5);
      const corners = ['h1', 'a8', 'a1', 'h8'].filter(x => x !== a && x !== b);
      const pos = new Chess(); pos.clear(); pos.put({ type: 'k', color: 'w' }, corners[0]); pos.put({ type: 'k', color: 'b' }, corners[1]);
      try { pos.put({ type: 'n', color: 'w' }, a); } catch (e) { /* square taken */ }
      newBoard(pos.fen(), 'w'); board.mark(b, 'hint');
      $('#prompt').textContent = `Knight from ${a} to ${b}: how many moves?`;
      buttons([1, 2, 3, 4, 5], n => { const ok = n === d; flash(ok, ok ? '✓' : `✕ It takes ${d}`); next(); });
    } else if (kind === 'att') {
      const p = rndOf(PZ.pick({ n: 20, target: 1400, spread: 400 }));
      const c = new Chess(p.fen); c.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] || 'q' });
      const pieces = c.board().flat().filter(x => x && x.type !== 'k'); const t = rndOf(pieces);
      const side = Math.random() < 0.5 ? 'w' : 'b', n = c.attackers(t.square, side).length;
      newBoard(c.fen(), c.turn()); board.mark(t.square, 'hint');
      $('#prompt').textContent = `How many ${side === 'w' ? 'white' : 'black'} pieces ${t.color === side ? 'defend' : 'attack'} the ${PIECE_NAME[t.type] || 'piece'} on ${t.square}?`;
      buttons([0, 1, 2, 3, '4+'], a => { const v = a === '4+' ? 4 : a; const ok = v === Math.min(4, n); flash(ok, ok ? '✓' : `✕ ${n}`); if (!ok) for (const s of c.attackers(t.square, side)) board.mark(s, 'zone'); setTimeout(next, ok ? 200 : 2200); });
    } else if (kind === 'loose') {
      if (round > 5) return finish();
      const p = rndOf(PZ.pick({ n: 20, target: 1500, spread: 400 }));
      const c = new Chess(p.fen); c.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] || 'q' });
      const loose = new Set(c.board().flat().filter(x => x && x.type !== 'k' && x.type !== 'p' && c.attackers(x.square, x.color).length === 0).map(x => x.square));
      newBoard(c.fen(), c.turn());
      const picked = new Set();
      $('#prompt').textContent = 'Tap every knight, bishop, rook or queen (both colours) that nothing defends. Then Check.';
      $('#msg').className = 'msg'; $('#msg').textContent = '';
      off = board.onTap(sq => { const pc = c.get(sq); if (!pc || pc.type === 'k' || pc.type === 'p') return; if (picked.has(sq)) picked.delete(sq); else picked.add(sq); board.clearMarks('hint'); for (const s of picked) board.mark(s, 'hint'); });
      $('#act').innerHTML = '<button type="button" id="chk">Check</button>';
      $('#chk').onclick = () => {
        if (off) { off(); off = null; }
        const ok = loose.size === picked.size && [...loose].every(s => picked.has(s));
        board.clearMarks('hint'); for (const s of loose) board.mark(s, 'zone');
        flash(ok, ok ? `✓ ${loose.size ? [...loose].join(' ') : 'none: everything is defended'}` : `✕ Loose: ${loose.size ? [...loose].join(' ') : 'none'}`);
        $('#act').innerHTML = '<button type="button" id="nx">Next</button>'; $('#nx').onclick = next;
      };
    }
  };
  next();
}

/* ---- See it blind (docs/specs/2026-12-19-visualise.md): js/blind.js (questions, levels), js/blindui.js (the screens) ---- */
// the lines he can recite: every line of the trees in his plan (learned ones only when `learned`), as { tree, side, id, name, moves, T, P }
const seeLines = learned => planTrees().flatMap(T => (learned ? treeLearned(T) : T.P).filter(P => P.moves.split(' ').length >= 6).map(P => ({ tree: T.key, side: T.side, id: P.id, name: P.name, moves: P.moves, T, P })));
// his moves in a position that any line of the tree plays there (a transposing line may differ from the one asked)
const seeAccept = (l, fen) => { const reg = regOf(l.T), ids = reg.byPos.get(CD.posKey(fen)) || []; return ids.map(id => reg.cards.get(id).san); };
// a line said with no board and no slip counts as a review of the cards of the moves he said: Good, once a day per card (as sparring grades)
function seeGrade(l, nMine) {
  const reg = regOf(l.T), w = CD.walkPiece(l.P), m = l.moves.split(' '), today = localDate(); let k = 0;
  for (let i = 0; i < m.length && k < nMine; i++) {
    if (!CD.isMine(l.T.side, i)) continue; k++;
    const id = CD.cardIdAt(reg, w.pos[i], m[i]), c = id && cardsOf(l.T)[id];
    if (c && !(c.last && localDate(c.last) === today)) gradeCard(l.T, id, 3);
  }
}
// the computer's move for the blind game: the same opponents as the play-out (LEVELS, pickReply); dev only: window.__ct.fixedReply seeds it
async function seeReply(fen, key) {
  const fx = window.__ct && window.__ct.fixedReply;
  if (Array.isArray(fx) && fx.length) { const c = fx.shift(); if (new Chess(fen).moves({ verbose: true }).some(m => m.from + m.to + (m.promotion || '') === c)) return c; }
  await engine.start();
  const res = await engine.search(fen, { nodes: 120000, multipv: levelMpv(key) });
  if (!res.l.length) return null;
  return key === 'club' ? sparReply(fen, res) : pickReply(res, fen, key);
}
const SEE = makeSeeUI({ S, view, $, esc, topbar, go, enterSession, cleanup, sfx, saveMeta, addXP, resultScreen, Board, motion, pi, localDate, paceStart, sid: () => SID,
  makeBoard: (el, o) => (board = new Board(el, o)), lines: seeLines, accept: seeAccept, gradeLine: seeGrade, reply: seeReply, openAnalysis: (...a) => openAnalysis(...a),
  puzzles: async () => { await ensurePuzzles(); return PZ.allPuzzles(); } });

/* ---- Check his reply (docs/specs/2026-12-21-check-his-reply.md): js/reply.js (items, motifs), js/replyui.js (the screens), js/replytext.js (the words) ---- */
const RCD = makeReplyUI({ S, view, $, esc, topbar, go, enterSession, cleanup, sfx, saveMeta, addXP, resultScreen, Board, puzzleLayout, boardDemo, showBelowBoard, paceStart, paceStop, paceCount, planTake, daily, grade, dueItems, localDate, setTab,
  engine, anaHere, anaStart: ANA_START, sid: () => SID, skeleton: () => motion.skeleton('lesson'), makeBoard: (el, o) => (board = new Board(el, o)) });

/* ---- blindfold calculation: picture moves without seeing them, then find the next move ---- */
async function vBlind(levelArg) {
  const level = Math.min(3, Math.max(1, +levelArg || (S.meta.blindLevel || 1)));
  setTab('train'); const h0 = location.hash, s0 = SID; await ensurePuzzles(); if (location.hash !== h0 || SID !== s0) return;
  const need = 2 * level + 1, P = puzState();
  const pool = PZ.pick({ n: 60, target: Math.max(900, P.rating - 150 * level), spread: 150, long: level > 1 }).filter(p => p.moves.length - 1 >= need);
  const list = pool.slice(0, 8);
  if (list.length < 3) { resultScreen('Blindfold', 'train', 'Not enough puzzles', '<p>Try a lower level.</p>', '<button type="button" id="hub">Back</button>'); $('#hub').onclick = () => go('train'); return; }
  blindStep(level, list, 0, 0);
}
function blindStep(level, list, i, right) {
  cleanup();
  if (i >= list.length) {
    const ok = right >= Math.ceil(list.length * 0.75);
    if (ok && level < 3) S.meta.blindLevel = level + 1; else if (right < list.length / 2 && level > 1) S.meta.blindLevel = level - 1;
    addXP(right * 4, 'blindfold'); saveMeta();
    resultScreen('Blindfold', 'train', `${right} of ${list.length}`, `<p>Level ${level} (${level * 2} moves in your head). ${ok && level < 3 ? `Next time: level ${level + 1}.` : ''}</p>`,
      `<button type="button" class="alt" id="hub">Done</button><button type="button" id="again">Again</button>`);
    $('#hub').onclick = () => go('train'); $('#again').onclick = () => vBlind(S.meta.blindLevel);
    return;
  }
  const p = list[i], sid = SID;
  const c = new Chess(p.fen); const setup = p.moves[0]; c.move({ from: setup.slice(0, 2), to: setup.slice(2, 4), promotion: setup[4] || 'q' });
  const startFen = c.fen(), me = c.turn(), sol = p.moves.slice(1), hidden = sol.slice(0, 2 * level);
  const words = pvToSan(startFen, hidden, hidden.length);
  const endPos = new Chess(startFen); for (const u of hidden) endPos.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
  const answerU = sol[2 * level];
  puzzleLayout(topbar('Blindfold', { sub: `Level ${level}: ${level * 2} moves in your head`, cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: 'train' }));
  board = new Board($('#b'), { fen: startFen, orientation: me }); board.lastMove(setup);
  const n0 = c.moveNumber();
  const lineTxt = words.map((s, j) => { const ply = (me === 'w' ? 0 : 1) + j; return `${ply % 2 === 0 ? `${n0 + Math.floor(ply / 2)}.` : j === 0 ? `${n0}...` : ''}${s}`; }).join(' ');
  $('#prompt').textContent = `Don't move the pieces. Picture these moves: ${lineTxt}`;
  $('#msg').className = 'msg'; $('#msg').textContent = `Then find ${me === 'w' ? 'White' : 'Black'}'s next move: tap the piece, then its target.`;
  let from = null;
  const off = board.onTap(async sq => {
    if (!from) { from = sq; board.mark(sq, 'hint'); if ($('#clr')) $('#clr').disabled = false; return; }
    off(); board.clearMarks('hint');
    let uci = from + sq; const pc = endPos.get(from); if (pc && pc.type === 'p' && (sq[1] === '8' || sq[1] === '1')) uci += 'q';
    let ok = uci === answerU;
    if (!ok) { try { const t = new Chess(endPos.fen()); t.move({ from, to: sq, promotion: 'q' }); ok = t.isCheckmate(); } catch (e) { ok = false; } }
    if (ok) { right++; sfx.good(); } else sfx.bad();
    await board.set(endPos.fen(), false); if (sid !== SID) return;
    board.arrow(answerU, 'good');
    const ans = uciToSan(endPos.fen(), answerU);
    $('#msg').className = 'msg ' + (ok ? 'ok' : 'bad');
    $('#msg').textContent = ok ? `Yes: ${ans}. You saw it.` : `You tapped ${from}→${sq}. The move is ${ans}. Here is the position after those moves.`;
    $('#why').innerHTML = '<div class="helpbox"><p><b>The rest of the line</b></p><div id="sd"></div></div>';
    boardDemo($('#sd'), { start: endPos.fen(), moves: sol.slice(2 * level), me })(0);
    $('#act').innerHTML = '<button type="button" id="nx">Next</button>'; $('#nx').onclick = () => blindStep(level, list, i + 1, right);
    showBelowBoard($('#msg'));
  });
  $('#act').innerHTML = '<button type="button" class="alt" id="clr" disabled>Clear tap</button>'; // (nothing tapped yet: nothing to clear)
  $('#clr').onclick = () => { from = null; board.clearMarks('hint'); $('#clr').disabled = true; };
}

/* ---- weekly report: This week and Last week (js/stats.js snapshot, the numbers of Me's This week card), the rating line, the villains, your focus ---- */
function vWeek() {
  const sn = snap(), a = sn.week, b = sn.prev, R = sn.recent, r = a.rating, f = SX.perGameText;
  const spark = R.elo.length > 1 ? `${ratingLine(R, 70)}<p class="note" style="margin:0" data-st="recent-line">Last ${R.n} games: ${R.lo} to ${R.hi}, now ${R.now}</p>` : '';
  const vs = sn.villains.filter(v => v.total && !v.few);
  const better = vs.filter(v => v.rate < v.base).sort((x, y) => (x.rate - x.base) - (y.rate - y.base))[0];
  const worse = vs.filter(v => v.rate > v.base).sort((x, y) => (y.rate - y.base) - (x.rate - x.base))[0];
  // training: the days of this week's window (today's numbers are still in daily(), not yet in the history)
  const H = S.meta.hist || {}, inWk = d => { const t = new Date(d + 'T12:00').getTime(); return t >= a.from && t < a.to && d !== localDate(); };
  const days = Object.entries(H).filter(([d]) => inWk(d));
  const sum = k => days.reduce((x, [, y]) => x + (y[k] || 0), 0) + (daily()[k] || 0);
  const learned = Object.values(S.deck).filter(x => x.learnedAt && x.learnedAt >= a.from && x.learnedAt < a.to).length;
  const trainedToday = Object.entries(daily()).some(([k2, v]) => k2 !== 'date' && typeof v === 'number' && v > 0) ? 1 : 0;
  const m = focusSpots();
  view.innerHTML = `${topbar('Weekly report', { subHtml: `<span>This week</span> · ${rangeHtml(a.from, a.last)}`, close: 'me' })}${weekSummary({ games: weekPool(), cls: S.cls, now: Date.now() }) ? weekLink() : ''}
    <section class="hero" id="wk-hero" style="margin-top:8px"><h2 data-st="week-n" data-v="${a.n}">${a.n} ${gamesWord(a.n)}${a.pct != null ? `, ${a.pct}% score` : ''}</h2><p data-st="week-rating" data-v="${r.from != null ? `${r.from}>${r.to}` : ''}">${r.from != null ? `Rating ${r.from} → ${r.to} (${sign(r.diff)}).` : 'No games this week yet.'} Last week: ${b.n} games${b.pct != null ? `, ${b.pct}%` : ''}.</p></section>
    ${spark ? `<section class="card" id="wk-rating"><h2>Your rating</h2>${spark}</section>` : ''}
    <section class="card" id="wk-blunders"><h2>Blunders</h2><div class="stat"><div><b class="num" data-st="week-bpg">${f(a.perGame)}</b>a game this week</div><div><b class="num" data-st="prev-bpg">${f(b.perGame)}</b>a game last week</div></div>
      <p class="note wkfacts"><span>losses reviewed</span> <b data-st="week-reviewed">${a.losses ? `${a.reviewed}/${a.losses}` : '–'}</b> · <span>blunder-free games</span> <b data-st="week-clean">${a.clean}</b></p>
      ${better ? `<p class="note vsrow up">Better: <b>${esc(better.name)}</b> (${better.rate.toFixed(2)} a game, usually ${better.base.toFixed(2)}).</p>` : ''}${worse ? `<p class="note vsrow down">Worse: <b>${esc(worse.name)}</b> (${worse.rate.toFixed(2)} a game, usually ${worse.base.toFixed(2)}).</p>` : ''}</section>
    <section class="card" id="wk-training"><h2>Training this week</h2><div class="stat"><div><b class="num">${days.filter(([, x]) => Object.entries(x).some(([k2, v]) => k2 !== 'date' && typeof v === 'number' && v > 0)).length + trainedToday}</b>days trained</div><div><b class="num">${sum('puzzles')}</b>puzzles</div></div><div class="stat"><div><b class="num">${learned}</b>new lines and lessons</div><div><b class="num">${sum('lesson')}</b>lessons played</div></div></section>
    ${m.length ? focusCard(m, 'wk-focus') : `<section class="card" id="wk-focus"><h2>${esc(SX.FOCUS_TITLE)}</h2><p>Keep the routine: Today's plan every day, and review every loss before the next game.</p></section>`}`;
  wireFocus(m);
}

/* ---- how often each opponent move is played: your own games first, then club-level popularity ---- */
const POP_SRC = [
  ['e4', { e5: 35, c5: 25, e6: 10, c6: 8, d5: 7, d6: 4, g6: 3, Nf6: 3, Nc6: 2, b6: 1 }],
  ['e4 e5 Nf3', { Nc6: 70, d6: 15, Nf6: 10, Qf6: 2 }],
  ['e4 e5 Nf3 Nc6 Bc4', { Nf6: 45, Bc5: 45, d6: 5, Nd4: 3 }],
  ['e4 c5', { Nc6: 25, d6: 25, e6: 20, d5: 10, Nf6: 10 }],
  ['e4 c6', { d4: 60, Nc3: 12, Nf3: 8, c4: 6, d3: 6, Bc4: 2 }],
  ['e4 c6 d4 d5', { e5: 48, exd5: 28, Nc3: 12, Nd2: 6, f3: 4 }],
  ['e4 c6 d4 d5 e5 Bf5', { Nf3: 30, c3: 20, Nc3: 14, h4: 10, Be3: 8, Bd3: 8 }],
  ['e4 c6 d4 d5 exd5 cxd5', { Bd3: 40, c4: 25, Nf3: 20 }],
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', { Ng3: 75, Nc5: 10 }],
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6', { h4: 40, Nf3: 35, N1e2: 8, Bc4: 8, Nh3: 6 }],
  ['d4 d5', { c4: 40, Bf4: 22, Nf3: 20, e3: 8, Nc3: 6, e4: 3 }],
  ['d4 d5 c4 c6', { Nf3: 45, Nc3: 25, cxd5: 15 }],
  ['d4 d5 c4 c6 Nf3 Nf6', { Nc3: 50, e3: 30, Qc2: 8, g3: 8 }],
  ['d4 d5 Bf4 Nf6 e3 c5', { c3: 50, Nf3: 30, Nc3: 15 }],
  // lines of the second repertoire (Scandinavian 2...Nf6, Grunfeld, 2.Nf3 Sicilian)
  ['e4 d5', { exd5: 80, e5: 8, Nc3: 8, Nf3: 4 }],
  ['e4 d5 exd5 Nf6', { d4: 35, Nc3: 18, c4: 17, Nf3: 17, 'Bb5+': 10, Bc4: 3 }],
  ['e4 d5 exd5 Nf6 d4 Bg4', { Be2: 35, f3: 30, Nf3: 20, 'Bb5+': 10 }],
  ['d4 Nf6', { c4: 50, Nf3: 25, Bf4: 12, Nc3: 8, Bg5: 3, e3: 2 }],
  ['d4 Nf6 c4 g6', { Nc3: 60, Nf3: 25, g3: 8, f3: 5 }],
  ['d4 Nf6 c4 g6 Nc3 d5', { cxd5: 45, Nf3: 25, Bf4: 15, Bg5: 10 }],
  ['e4 c5 Nf3', { d6: 40, Nc6: 30, e6: 20, g6: 6, Nf6: 4 }],
];
let POP = null, GAMEPOP = null;
function popTables() {
  if (!POP) { POP = new Map(); for (const [line, w] of POP_SRC) { const c = new Chess(); try { for (const m of line.split(' ')) c.move(m); } catch (e) { continue; } POP.set(posKey(c), w); } }
  if (!GAMEPOP) { GAMEPOP = new Map(); for (const g of S.games) { const c = new Chess(); for (let i = 0; i < Math.min(24, g.san.length); i++) { const k = posKey(c); const m = GAMEPOP.get(k) || {}; m[g.san[i]] = (m[g.san[i]] || 0) + 1; GAMEPOP.set(k, m); try { c.move(g.san[i]); } catch (e) { break; } } } }
}
// pick his move among the moves your tree has here, weighted by how often people play them
function oppPick(fen, moves) {
  popTables();
  const k = posKey(new Chess(fen)), p = POP.get(k) || {}, gp = GAMEPOP.get(k) || {};
  const list = [...moves], w = SP.oppWeights(list, p, gp);
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}

/* ---- opening sparring (docs/specs/2026-12-18-sparring.md): pick a tree, a group or a line; play it from memory; in Spar, play on ---- */
// S.meta.spar: { last: { scope, fmt }, lines: { [pieceId]: { n, clean, at, slips } }, log: [the last 100 sessions] }
const sparMeta = () => { const m = (S.meta.spar ||= {}); m.lines ||= {}; m.log ||= []; return m; };
const sparFmt = () => (sparMeta().last && sparMeta().last.fmt === 'recall' ? 'recall' : 'spar');
// the slot for a later human-like model (Maia): the play-out opponent's reply to a position, from the search playOut already made
function sparReply(fen, res) { return pickReply(res, fen, 'club'); }
// who plays after the book in a sparring play-out (spar picker and prep page): "Like your opponents" (the calibrated engine lines) or "Like a human" (Maia 1500)
const sparOpp = () => (S.meta.sparOpp === 'human' ? HU.humanKey(1500) : 'club');
const sparOppRow = () => `<div class="chips sparopp" role="group" aria-label="${esc(HUT.after)}" style="margin:8px 0"><small class="soft" style="align-self:center">${esc(HUT.after)}</small><button type="button" data-opp="club" class="${S.meta.sparOpp === 'human' ? '' : 'on'}">${esc(HUT.club)}</button><button type="button" data-opp="human" class="${S.meta.sparOpp === 'human' ? 'on' : ''}">${esc(HUT.human)}</button></div>`;
const wireSparOpp = root => { for (const b of root.querySelectorAll('[data-opp]')) b.onclick = () => { S.meta.sparOpp = b.dataset.opp; saveMeta(); if (b.dataset.opp === 'human') HU.humanPreload(1500); for (const x of root.querySelectorAll('[data-opp]')) x.classList.toggle('on', x === b); }; };
const scopeCache = new WeakMap();
const treeScopes = T => { let x = scopeCache.get(T.P); if (!x || x.key !== T.key) scopeCache.set(T.P, x = { key: T.key, list: SP.scopesOf(T) }); return x.list; };
// An app scope: { id, kind: 'all' | 'weak' | 'tree' | 'group' | 'line' | 'start', name, T?, parts: [{ T, pieceIds, startSet }] }
function sparScope(id) {
  const trees = allTrees();
  if (id === 'all' || id === 'weak') return { id, kind: id, name: id === 'all' ? SPT.everything : SPT.weakest, parts: planTrees().map(T => ({ T, pieceIds: T.P.map(P => P.id), startSet: treeScopes(T)[0].startSet })) };
  const T = trees.find(t => id === t.key || id.startsWith(t.key + '-'));
  if (!T) return null;
  let s = treeScopes(T).find(x => x.id === id);
  if (!s && id.startsWith(T.key + '-s-')) s = SP.scopeOfStart(T, id.slice(T.key.length + 3).split('.'));
  return s ? { id: s.id, kind: s.kind, name: s.name, T, parts: [{ T, pieceIds: s.pieceIds, startSet: s.startSet }] } : null;
}
// the scope's targets: its learned end lines, each with its start ply and its draw weight (D4); Everything draws a tree by its end lines
function sparTargets(scope) {
  popTables();
  const parts = scope.parts.map(({ T, pieceIds, startSet }) => {
    const ids = new Set(pieceIds), ends = SP.endLines(T.P.filter(P => ids.has(P.id)), pieceItem);
    const starts = new Map(ends.map(P => [P.id, SP.startPly(P, startSet)]));
    const w = SP.targetWeights(ends, SP.branchShares(T, pieceIds, GAMEPOP), starts);
    return { T, ends, starts, w, sum: [...w.values()].reduce((a, b) => a + b, 0) || 1 };
  });
  const total = parts.reduce((a, p) => a + p.ends.length, 0);
  return parts.flatMap(p => p.ends.map(P => ({ id: p.T.key + ':' + P.id, T: p.T, P, startPly: p.starts.get(P.id), w: p.w.get(P.id) / p.sum * p.ends.length / total, cands: p.ends })));
}
const learnedEnds = T => SP.endLines(T.P, pieceItem);
// the lines to learn before P (its unlearned required lines, the way treeNext walks back), root first, then P
function learnChain(T, P) {
  const out = [], seen = new Set();
  const visit = Q => { if (!Q || seen.has(Q.id) || pieceItem(Q)) return; seen.add(Q.id); for (const r of Q.requires) visit(T.P.find(x => x.id === r)); out.push(Q); };
  visit(P); return out;
}
// how many new move cards learning that chain makes
function chainNewMoves(T, chain) {
  const reg = regOf(T), m = cardsOf(T), ids = new Set();
  for (const Q of chain) for (const id of CD.pieceCardIds(reg, Q)) if (!m[id]) ids.add(id);
  return ids.size;
}
// D2: "Learn this line, then spar it": the chain is learned, then 2 Spar rounds of the line. When learning is blocked, the fix instead.
function learnThenSpar(T, P) {
  const why = learnBlock(T);
  if (why) { if (/^Review first/.test(why)) reviewMoves({ treeKeys: treeDue(T).length ? [T.key] : null }); return; }
  const chain = learnChain(T, P), go2 = () => sparStart(sparScope(`${T.key}-p-${P.id}`), 'spar', { remember: false });
  if (!chain.length) return go2();
  runPieces(chain.map(Q => ({ P: Q, mode: 'learn' })), { onDone: go2 });
}
const sparBanner = t => { for (const x of view.querySelectorAll('.lblock')) x.remove(); const p = document.createElement('p'); p.className = 'banner stop lblock'; p.textContent = t; view.prepend(p); window.scrollTo(0, 0); };

// The setup screen (#spar), a deep link (#spar-<tree>, #spar-<tree>-g<n>, #spar-<tree>-p-<piece>) or the screen to come back to (#spar-back)
function vSpar(...args) {
  if (args[0] === 'back') return sparBack();
  if (args.length) {
    const id = args[1] === 'p' ? `${args[0]}-p-${args.slice(2).join('-')}` : args.join('-'), sc = sparScope(id);
    if (sc) { try { history.replaceState(history.state, '', '#spar'); } catch (e) { /* not allowed here */ } return sparStart(sc, sparFmt()); }
  }
  const M = sparMeta(), fmt = sparFmt(), trees = allTrees();
  const nLearned = trees.reduce((a, T) => a + treeLearned(T).length, 0), nEnds = trees.reduce((a, T) => a + learnedEnds(T).length, 0);
  const lastSc = M.last && M.last.scope ? sparScope(M.last.scope) : null;
  const row = (sc, t, sub = '', tag = '', pad = 0) => `<button type="button" class="item" data-sc="${esc(sc)}"${pad ? ` style="padding-inline-start:${14 + pad * 18}px"` : ''}><span><b>${esc(t)}</b>${sub ? `<br><small>${sub}</small>` : ''}</span>${tag ? `<span class="tag">${esc(tag)}</span>` : ''}</button>`;
  const treeHtml = T => {
    const learned = treeLearned(T), block = learnBlock(T);
    const groups = SP.groupsOf(T);
    const inner = groups.map((g, gi) => {
      const ps = T.P.filter(P => (P.group || '') === g), L = ps.filter(pieceItem), un = ps.filter(P => !pieceItem(P));
      const lines = L.map(P => {
        const k = L.filter(Q => SP.continues(Q, P)).length, depth = Math.max(0, treeDepth(T, P) - 1);
        return row(`${T.key}-p-${P.id}`, P.name, '', k ? `+${k}` : '', 1 + Math.min(depth, 2));
      }).join('');
      const toLearn = un.length ? `<details class="tgroup splearn"><summary><b>${esc(SPT.toLearn(un.length))}</b></summary><div class="list">${un.map(P => {
        // the button offers the fix when learning is blocked (learnBlock): the due moves first, or the daily limit (disabled)
        const chain = learnChain(T, P), nNew = chainNewMoves(T, chain), off = block && !/^Review first/.test(block);
        return `<div class="item nochev" data-un="${esc(P.id)}"><span><b>${esc(P.name)}</b><br><small>${esc(nNew ? SPT.newMoves(nNew) : SPT.noNew)}</small></span></div><div class="row" style="margin:0 0 10px"><button type="button" class="alt" data-learn="${esc(P.id)}" data-tree="${T.key}"${off ? ' disabled' : ''}>${esc(block || SPT.learnSpar)}</button></div>`;
      }).join('')}</div></details>` : '';
      const body = `${L.length ? row(`${T.key}-g${gi}`, SPT.wholeGroup) : ''}${lines}${toLearn}`;
      if (!g) return `<div class="list">${body}</div>`;
      return `<details class="tgroup" data-g="${T.key}-g${gi}"><summary><b>${esc(g)}</b><span class="tag ${L.length === ps.length ? 'win' : ''}">${esc(SPT.learnedOf(L.length, ps.length))}</span></summary><div class="list">${body}</div></details>`;
    }).join('');
    return `<details class="tgroup sptree" data-t="${T.key}"><summary><b>${esc(T.name)}</b><span class="tag">${esc(SPT.learnedOf(learned.length, T.P.length))}</span></summary>
      <div class="list">${learned.length ? row(T.key, SPT.wholeTree) : `<p class="note" style="margin:6px 0">${esc(SPT.nothingYet)}</p>`}</div>${inner}</details>`;
  };
  // the Measure: how far his games stay in book, the last 20 against the 20 before
  const measure = trees.map(T => {
    const first = T.side === 'w' ? 0 : 1, gs = S.games.filter(g => { if (!g.san || treeForGame(g) !== T) return false; const r = caroMatch(g); return !!r && !(r.who === 'me' && r.L === first); }); // games that played the tree's opening
    const a = SP.bookStay(T, gs.slice(0, 20)), b = SP.bookStay(T, gs.slice(20, 40));
    const cmp = a && b ? (a.median > b.median ? SPT.bookUp(b.median) : a.median < b.median ? SPT.bookDown(b.median) : SPT.bookSame) : '';
    return `<div class="item nochev"><span><b>${esc(T.name)}</b>${cmp ? `<br><small class="soft">${a.median > b.median ? '↑ ' : a.median < b.median ? '↓ ' : ''}<span>${esc(cmp)}</span></small>` : ''}</span><span class="tag">${esc(a ? SPT.bookStay(a.median) : SPT.bookNone)}</span></div>`;
  }).join('');
  view.innerHTML = `${topbar(SPT.title, { sub: SPT.pickSub, close: 'openings' })}
    <div class="chips spfmt" role="group" style="margin:12px 0 4px"><button type="button" data-fmt="spar" class="${fmt === 'spar' ? 'on' : ''}"><b>${esc(SPT.fmtSpar)}</b> <small>${esc(SPT.fmtSparSub)}</small></button><button type="button" data-fmt="recall" class="${fmt === 'recall' ? 'on' : ''}"><b>${esc(SPT.fmtRecall)}</b> <small>${esc(SPT.fmtRecallSub)}</small></button></div>
    ${sparOppRow()}
    <div class="list" style="margin-top:12px">
      ${lastSc ? `<button type="button" class="item" data-sc="${esc(lastSc.id)}" id="spagain"><span><b>${esc(SPT.again)}</b> <span>${esc(lastSc.name)}</span></span></button>` : ''}
      ${nEnds >= 4 ? row('weak', SPT.weakest, esc(SPT.weakestSub(nEnds))) : ''}
      ${nLearned ? row('all', SPT.everything, esc(SPT.everythingSub(nLearned))) : ''}
    </div>
    <section class="card"><div class="sptrees">${trees.map(treeHtml).join('')}</div></section>
    <section class="card"><h2>${esc(SPT.measure)}</h2><div class="list">${measure}</div></section>`;
  wireSparOpp(view);
  for (const b of view.querySelectorAll('[data-fmt]')) b.onclick = () => { M.last = { ...(M.last || {}), fmt: b.dataset.fmt }; saveMeta(); for (const x of view.querySelectorAll('[data-fmt]')) x.classList.toggle('on', x === b); };
  for (const b of view.querySelectorAll('[data-sc]')) b.onclick = () => { const sc = sparScope(b.dataset.sc); if (sc) sparStart(sc, sparFmt()); };
  for (const b of view.querySelectorAll('[data-learn]')) b.onclick = () => { const T = TREES[b.dataset.tree], P = T.P.find(x => x.id === b.dataset.learn); if (P) learnThenSpar(T, P); };
}

// A session: the targets drawn up front (D4), then one round per target. remember: the picker's own starts set "Again: {scope}" and the
// format; the plan, the must-do, "Learn this line, then spar it" and "Again: the slipped lines" leave them as they are
function sparStart(scope, fmt, { only = null, remember = !only } = {}) {
  if (!scope) return;
  const all = sparTargets(scope), targets = only ? all.filter(t => only.includes(t.id)) : all;
  if (!targets.length) return sparBanner(SPT.noTargets);
  const M = sparMeta(), ctx = nowCtx(), n = only ? targets.length : SP.sessionSize(fmt, targets.length);
  const statsOf = t => ({ last: M.lines[t.P.id] || null, ...SP.lineStats(regOf(t.T), cardsOf(t.T), t.P, ctx.today) });
  const queue = SP.drawLines({ targets, n, mode: scope.kind === 'weak' && !only ? 'weakest' : 'mixed', weightOf: t => t.w, statsOf, now: ctx.now });
  if (remember) { M.last = { scope: scope.id, fmt }; saveMeta(); }
  const sess = S.sparSess = { scope, fmt, queue, i: 0, rounds: [], graded: new Set(), done: false };
  paceStart('spar', queue.length); paceCount(() => sess.rounds.filter(r => r.ended).length);
  sparRound({ T: queue[0].T, scope, target: queue[0], fmt, sess });
}
const sparLayout = header => {
  view.innerHTML = `${header}<div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="why" class="explain"></div><div id="exp" class="explain"></div><div class="row" id="act"></div><div class="row" id="actions"></div></section>`;
};
const sparHook = (sess, round) => { if (window.__ct) window.__ct.spar = { scope: sess.scope.id, fmt: sess.fmt, round: sess.i, total: sess.queue.length, target: { id: round.P.id, tree: round.T.key, moves: round.P.moves, startPly: round.start }, sess }; };
// One round: the target line from its start ply (the moves before are set at once), his moves from memory, then the line's end
function sparRound({ T, scope, target, fmt, sess }) {
  enterSession(); cleanup();
  const me = T.side, sid = SID, i = sess.i, total = sess.queue.length, ctx = nowCtx();
  let P = target.P, ply = target.startPly;
  const round = sess.rounds[i] = { T, P, start: ply, slips: [], ended: false, verdict: null, record: null, ucis: [] };
  const c = new Chess(), setupSans = P.moves.split(' ').slice(0, ply);
  for (const m of setupSans) round.ucis.push(c.move(m).lan);
  sparHook(sess, round);
  sparLayout(topbar(SPT.title, { sub: scope.name, cnt: `${i + 1} / ${total}`, pct: i / total * 100, close: 'spar' }));
  board = new Board($('#b'), { fen: c.fen(), orientation: me, onMove: uci => mine(uci) });
  if (round.ucis.length) board.lastMove(round.ucis[round.ucis.length - 1]);
  anaHere(() => ({ moves: round.ucis.slice(), color: me })); // the round's game from move 1
  $('#prompt').textContent = ply ? SPT.after(lineText(setupSans)) : SPT.youAre(me);
  const moves = () => P.moves.split(' ');
  const step = async () => {
    if (sid !== SID) return;
    if (ply >= moves().length) return lineEnd();
    if (!CD.isMine(me, ply)) {
      await new Promise(res => setTimeout(res, moveWait())); if (sid !== SID) return;
      await anaIdle(); if (sid !== SID) return; // his move waits while the analysis board is open
      const mv = c.move(moves()[ply]); ply++; round.ucis.push(mv.lan); await board.play(mv.lan, true); moveSound(mv);
      return step();
    }
    board.enable(me);
  };
  async function mine(uci) {
    if (sid !== SID || ply >= moves().length || !CD.isMine(me, ply)) return;
    let mv; try { mv = new Chess(c.fen()).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (er) { return; }
    const r = SP.judge({ reg: regOf(T), cards: cardsOf(T), target: P, ply, san: mv.san, learnedAlt: SP.altsAt(target.cands || [], P, ply), today: ctx.today, now: Date.now(), graded: sess.graded });
    if (r.grade) { sess.graded.add(r.grade.id); gradeCard(T, r.grade.id, r.grade.G); }
    if (r.ok) {
      if (r.switchTo) { P = r.switchTo.P; ply = r.switchTo.ply; round.P = P; sparHook(sess, round); }
      const m2 = c.move(mv.san); ply++; round.ucis.push(m2.lan); sfx.move(); $('#msg').className = 'msg'; $('#msg').textContent = ''; $('#why').innerHTML = '';
      board.disable(); return step();
    }
    // a slip: his move is undone, the right one shows, with its reason and the line's name
    round.slips.push({ ply, right: r.right, played: mv.san, fen: c.fen(), uci, rightUci: null }); sfx.bad(); board.disable();
    await board.set(c.fen(), false);
    const rm = new Chess(c.fen()).move(r.right); round.slips[round.slips.length - 1].rightUci = rm.from + rm.to + (rm.promotion || ''); board.arrow(rm.from + rm.to, 'good');
    const why = fullWhy(P)[r.right] || '';
    $('#msg').className = 'msg bad'; $('#msg').textContent = SPT.notMove(mv.san, r.right);
    $('#why').innerHTML = `<div class="helpbox">${why ? `<p><b>${esc(r.right)}</b>: ${esc(why)}</p>` : ''}<p class="note"><span>${esc(SPT.fromLine)}</span> <b>${esc(P.name)}</b></p></div>`;
    $('#act').innerHTML = `<button type="button" id="cont">${esc(SPT.playGo)}</button>`;
    $('#cont').onclick = async () => { $('#act').innerHTML = ''; const m2 = c.move(r.right); ply++; round.ucis.push(m2.lan); await board.play(m2.lan, true); moveSound(m2); board.clearArrows(); step(); };
    showBelowBoard($('#msg'));
  }
  const lineEnd = () => {
    board.disable(); round.ended = true; round.fen = c.fen();
    sparLineDone(sess, round);
    $('#prompt').textContent = '';
    $('#msg').className = 'msg ' + (round.slips.length ? 'bad' : 'ok');
    $('#msg').innerHTML = `<b>${esc(round.slips.length ? SPT.slips(round.slips.length) : SPT.clean)}</b> · <span>${esc(P.name)}</span>`;
    let h = P.plan && P.plan.text ? `<div class="helpbox"><p><b>${esc(SPT.planHead)}</b></p><p>${esc(P.plan.text)}</p></div>` : '';
    // D3: where the tree goes on, as information; "Learn it, then spar it" only where his games got to twice or more
    const more = T.P.filter(Q => !pieceItem(Q) && SP.continues(Q, P));
    let learnQ = null;
    if (more.length) {
      const reach = treeReach(T), reg = regOf(T), endKey = CD.walkPiece(P).pos[P.moves.split(' ').length];
      if ((reach.get(endKey) || 0) >= 2) learnQ = more.slice().sort((a, b) => (reach.get(reg.startPos[b.id]) || 0) - (reach.get(reg.startPos[a.id]) || 0) || T.P.indexOf(a) - T.P.indexOf(b))[0];
      h += `<p class="note" id="goeson">${esc(SPT.goesOn(more.length))}</p>${learnQ ? `<div class="row"><button type="button" class="alt" id="learnq">${esc(SPT.learnThen)}</button></div>` : ''}`;
    }
    $('#why').innerHTML = h;
    if (learnQ) $('#learnq').onclick = () => learnThenSpar(T, learnQ);
    const last = i + 1 >= total;
    $('#act').innerHTML = fmt === 'spar' ? `<button type="button" id="playon">${esc(SPT.playOn)}</button>` : `<button type="button" id="nx">${esc(last ? SPT.results : SPT.nextLine)}</button>`;
    if ($('#playon')) $('#playon').onclick = () => sparPlayOut(sess, round, c.fen());
    if ($('#nx')) $('#nx').onclick = () => sparNext(sess);
    showBelowBoard($('#msg'));
  };
  step();
}
// a line's result: the move cards are already graded; the line's own record (D8)
function sparLineDone(sess, round) {
  const M = sparMeta(), x = M.lines[round.P.id] || { n: 0, clean: 0 };
  M.lines[round.P.id] = { n: x.n + 1, clean: x.clean + (round.slips.length ? 0 : 1), at: Date.now(), slips: round.slips.length };
  saveMeta();
}
const sparNext = sess => { if (sess.next) return sess.next(sess); sess.i++; if (sess.i >= sess.queue.length) return sparSummary(sess); const t = sess.queue[sess.i]; sparRound({ T: t.T, scope: sess.scope, target: t, fmt: sess.fmt, sess }); };
// The play-out (D6): 10 of his moves against "Like your opponents", exam rules
function sparPlayOut(sess, round, fen) {
  const sid = SID;
  $('#act').innerHTML = ''; $('#why').innerHTML = ''; $('#msg').className = 'msg'; $('#msg').textContent = '';
  playOut({ startFen: fen, color: round.T.side, lastUci: round.ucis[round.ucis.length - 1] || null, from: { start: ANA_START, moves: round.ucis.slice() }, title: SPT.poPrompt, strength: sparOpp(), exam: true, maxMoves: 10, exitLabel: SPT.stop,
    countText: (k, max) => (max === Infinity ? SPT.poMoveFree(k) : SPT.poMove(k, max)),
    onDone: (rec, why, more) => { if (sid === SID) sparVerdict(sess, round, rec, why, more); } });
}
// the verdict of a play-out: his worst move searched again deeper first (at most 2 rechecks), then the panel
// how many plies of a play-out record replay: each move legal in its position, each position the one the move before it made
function sparGoodPlies(rec) {
  const key = f => f.split(' ').slice(0, 4).join(' ');
  for (let k = 0; k < rec.plies.length; k++) {
    const x = rec.plies[k];
    try { const c = new Chess(x.fen); if (!c.playUci(x.uci) || key(c.fen()) !== key(x.fenAfter)) return k; } catch (e) { return k; }
    if (k + 1 < rec.plies.length && key(rec.plies[k + 1].fen) !== key(x.fenAfter)) return k + 1;
  }
  return rec.plies.length;
}
function sparNoReview(sess, round) {
  const rec = round.record, color = round.T.side;
  $('#msg').className = 'msg bad'; $('#msg').textContent = SPT.noReview; $('#prompt').textContent = '';
  $('#exp').innerHTML = `<div class="helpbox"><p>${esc(SPT.noReviewSub)}</p></div>`;
  anaHere(() => ({ moves: [...round.ucis, ...rec.plies.map(x => x.uci)], color }));
  $('#act').innerHTML = `<button type="button" class="alt" id="spana">${esc(SPT.analyse)}</button><button type="button" id="nx">${esc(sess.i + 1 >= sess.queue.length ? SPT.results : SPT.nextLine)}</button>`;
  $('#actions').style.display = 'none';
  $('#spana').onclick = () => sparAnalyse(sess, round); $('#nx').onclick = () => sparNext(sess);
}
async function sparVerdict(sess, round, rec, why, more) {
  const sid = SID, color = round.T.side;
  round.record = rec; round.why = why;
  $('#actions').style.display = 'none';
  { const good = sparGoodPlies(rec);
    if (good < rec.plies.length) { // a record that does not replay: nothing is judged from it (no chips, no counts); the way on stays
      console.warn('spar: the play-out record does not replay after ply ' + good);
      rec.plies.length = good; round.verdict = null; round.bad = true; round.endText = SPT.noReview;
      return sparNoReview(sess, round);
    } }
  if (!rec.plies.some(x => x.fen.split(' ')[1] === color)) { // stopped before any move of his: nothing to judge
    round.record = null; round.verdict = null; round.endText = SPT.stopped;
    $('#msg').className = 'msg'; $('#msg').textContent = SPT.stopped; $('#prompt').textContent = '';
    $('#act').innerHTML = `<button type="button" id="nx">${esc(sess.i + 1 >= sess.queue.length ? SPT.results : SPT.nextLine)}</button>`; $('#nx').onclick = () => sparNext(sess);
    return;
  } $('#prompt').textContent = ''; $('#msg').className = 'msg'; $('#msg').textContent = SPT.checking;
  let v = SP.verdict(rec, bookNow());
  // a Brilliant or Great of his waits on the quick search (js/review.js QUICK_DEPTH): a few short searches, then the verdict again
  for (let rd = 0; rd < 2; rd++) { // (round 2: a deep second line can make a move need the quick search)
    const qs = v.labels.filter(e => e.quick && e.color === color); if (!qs.length) break;
    for (const e of qs) { const x = rec.plies[e.i]; try { x.ev = e.quick === 's2' ? { ...x.ev, ...(await secondLine(x.fen).then(s2 => s2 ? { s2 } : {})) } : { ...x.ev, q: await engine.quickMove(x.fen, QUICK_DEPTH) }; } catch (err) { /* this one stays Best */ } }
    if (sid !== SID) return;
    v = SP.verdict(rec, bookNow());
  }
  const checked = new Set();
  for (let k = 0; k < 2; k++) {
    const cand = v.mistakes.filter(e => !checked.has(e.i)).sort((a, b) => b.loss - a.loss)[0]; if (!cand) break;
    checked.add(cand.i);
    const x = rec.plies[cand.i], nodes = engine.budget('recheck');
    let b = null, a = null;
    try { [b, a] = await Promise.all([engine.search(x.fen, { nodes, multipv: 2 }), x.evNext === null ? Promise.resolve(null) : engine.search(x.fenAfter, { nodes, multipv: 1 })]); } catch (e) { break; }
    if (sid !== SID) return;
    if (b && b.l.length) { x.ev = b; if (rec.plies[cand.i - 1]) rec.plies[cand.i - 1].evNext = b; }
    if (a && a.l.length) { x.evNext = a; if (rec.plies[cand.i + 1]) rec.plies[cand.i + 1].ev = a; }
    v = SP.verdict(rec, bookNow());
    if (v.mistakes.some(e => e.i === cand.i)) break; // still a mistake after the closer look: this is the one shown
  }
  round.verdict = v; round.endText = sparEndText(rec, why, color);
  sparShowVerdict(sess, round, { more });
}
const sparEndText = (rec, why, color) => {
  if (why === 'stop') return SPT.stopped;
  const last = rec.plies[rec.plies.length - 1];
  if (why === 'over' && last) { const c = new Chess(last.fenAfter); return c.isCheckmate() ? (c.turn() === color ? SPT.lostMate : SPT.wonMate) : SPT.drawn; }
  if (why === 'decided' && last && last.evNext && last.evNext.l.length) return winFor(last.evNext.l[0], color) >= 50 ? SPT.decidedWin : SPT.decidedLoss;
  return '';
};
// the worst move, if it is a Mistake or worse: its position, the arrows and the explanation (as at the end of a coach game)
function sparWorst(round) {
  // a play-out record that does not replay (seen once in a long e2e run: a ply whose position and move disagree) must not leave the verdict
  // screen without its buttons: the panel is drawn without the worst-move block, and Next line, Analyse stay
  try { return sparWorstOf(round); } catch (e) { console.warn('sparWorst: the record did not replay: ' + e.message); return null; }
}
function sparWorstOf(round) {
  const v = round.verdict, rec = round.record; if (!v || !v.mistakes.length) return null;
  const w = v.mistakes.slice().sort((a, b) => b.loss - a.loss)[0], x = rec.plies[w.i];
  if (!x.ev || !x.ev.l.length || !x.evNext || !x.evNext.l.length) return { w, x, best: null, lines: [], practice: null };
  const best = x.ev.l[0].pv[0], bestSan = uciToSan(x.fen, best);
  const mini = { startFen: x.fen, color: v.color, san: [x.san], uci: [x.uci], clk: [], tc: '0', ev: [x.ev, { b: x.evNext.l[0].pv[0], l: [x.evNext.l[0]] }] };
  const ev = classifyGame(mini).events[0], ex = ev ? explain(mini, ev) : null;
  let lines = ex ? ex.lines.filter(l => typeof l === 'string') : [];
  if (!lines.length && ex) lines = lessBest(ex, bestSan);
  return { w, x, best, bestSan, lines, practice: ev && PZ.VILLAIN_THEMES[ev.kind] ? ev.kind : null };
}
// the tree's own moves the opponent played in the play-out from lines not learned yet (D3: information only)
function sparTreeMoves(round) {
  const T = round.T, idx = treeIndex(T), out = [];
  for (const [k, x] of (round.record ? round.record.plies : []).entries()) {
    if (x.fen.split(' ')[1] === T.side) continue;
    const e = idx.get(CD.posKey(x.fen)); if (!e || !e.next.has(x.san)) continue;
    const Q = T.P.find(P => !pieceItem(P) && CD.walkPiece(P).pos.includes(CD.posKey(x.fen)) && P.moves.split(' ')[CD.walkPiece(P).pos.indexOf(CD.posKey(x.fen))] === x.san);
    if (Q) { out.push({ text: SP.plyText(round.record.startPly + k, x.san), P: Q }); break; }
  }
  return out;
}
function sparShowVerdict(sess, round, { more = null, restored = false } = {}) {
  const v = round.verdict, rec = round.record, color = round.T.side, last = sess.i + 1 >= sess.queue.length;
  const N = rec.plies.length, pos = k => (k < N ? rec.plies[k].ev : rec.plies[N - 1].evNext);
  let lastW = 50; const WP = Array.from({ length: N + 1 }, (_, k) => { const e = pos(k); return lastW = e && e.l && e.l.length ? winFor(e.l[0], color) : lastW; });
  const chips = LABELS.filter(l => v.mine[l]).map(l => `<span class="tag spl">${lbIconH(l, 'sm')} <span>${esc(LABEL_EN[l])}</span> <b>${v.mine[l]}</b></span>`).join(' ');
  const wst = sparWorst(round), tm = sparTreeMoves(round);
  $('#prompt').textContent = round.endText || '';
  if (!restored && (round.endText === SPT.wonMate || round.endText === SPT.decidedWin)) motion.confetti();
  $('#msg').className = 'msg ' + (v.mistakes.length ? 'bad' : 'ok'); $('#msg').textContent = v.sentence;
  $('#exp').innerHTML = `<div class="helpbox spv" id="spverdict"><p>${esc(v.oppSentence)}</p><p class="spchips" style="display:flex;flex-wrap:wrap;gap:6px">${chips}</p>
      ${v.startW != null && v.endW != null ? `<p class="soft">${esc(SPT.winFact(Math.round(v.startW), Math.round(v.endW)))}</p><div class="rvgraph small" role="img">${rvGraphHtml(WP, N, N, v.labels.filter(e => e.color === color && OWN_BAD.includes(e.label)).map(e => ({ pos: e.i + 1, label: e.label })))}</div>` : ''}
      ${tm.length ? `<p class="note"><span>${esc(SPT.treeMove(tm[0].text))}</span> <b>${esc(tm[0].P.name)}</b></p>` : ''}</div>
    ${wst && wst.best ? `<div class="helpbox" id="spworst"><p><b>${esc(SPT.worstHead)}</b></p><p><b>${esc(SPT.worstArrows(wst.w.text, wst.bestSan))}</b></p>${wst.lines.map(l => `<p>${esc(l)}</p>`).join('')}${wst.practice ? `<div class="row"><button type="button" class="alt" id="spprac">${esc(SPT.practise)}</button></div>` : ''}</div>` : ''}`;
  anaHere(() => ({ moves: [...round.ucis, ...rec.plies.slice(0, wst && wst.best ? wst.w.i : N).map(x => x.uci)], color }));
  if (wst && wst.best && board) { board.disable(); board.set(wst.x.fen, false).then(() => { const prev = rec.plies[wst.w.i - 1]; board.lastMove(prev ? prev.uci : round.ucis[round.ucis.length - 1]); board.arrow(wst.x.uci, 'bad'); board.arrow(wst.best, 'good'); }); }
  $('#act').innerHTML = `${more && !restored ? `<button type="button" class="alt" id="spkeep">${esc(SPT.keep)}</button>` : ''}<button type="button" class="alt" id="spana">${esc(SPT.analyse)}</button><button type="button" id="nx">${esc(last ? SPT.results : SPT.nextLine)}</button>`;
  $('#actions').style.display = 'none'; // playOut's Stop here waits there for Keep playing
  if ($('#spkeep')) $('#spkeep').onclick = () => { $('#act').innerHTML = ''; $('#exp').innerHTML = '<div id="help"></div><p class="soft" id="pocount"></p><p class="soft" id="pmoves"></p>'; $('#msg').textContent = ''; $('#prompt').textContent = SPT.poPrompt; $('#actions').style.display = ''; board.set(rec.plies[N - 1].fenAfter, false).then(() => more()); };
  $('#spana').onclick = () => sparAnalyse(sess, round);
  if ($('#spprac')) $('#spprac').onclick = () => drill({ title: `Practice: ${VILLAINS[wst.practice].name}`, themes: PZ.VILLAIN_THEMES[wst.practice], n: 10, showTheme: true });
  $('#nx').onclick = () => sparNext(sess);
  showBelowBoard($('#msg'));
}
// Analyse: the analysis board with the whole game from move 1, at his worst move; its Back returns here (#spar-back)
function sparAnalyse(sess, round) {
  const ucis = [...round.ucis, ...(round.record ? round.record.plies.map(x => x.uci) : [])];
  const wst = round.verdict && round.verdict.worst, ply = round.record && wst && round.verdict.mistakes.length ? round.record.startPly + wst.i + 1 : ucis.length;
  sess.hash0 = location.hash === '#spar-back' ? (sess.hash0 || '#spar') : location.hash; // the session's own address, put back by sparBack
  inSession = null; if (history.state && history.state.s) RESUME_SESS.add(history.state.s);
  try { history.replaceState(history.state, '', '#spar-back'); } catch (e) { /* not allowed here */ }
  openAnalysis(new Chess().fen(), round.T.side, 'spar-back', { moves: ucis, ply });
}
// #spar-back: the screen he left for the analysis board: the current line's end (without Keep playing), or the summary
function sparBack() {
  const sess = S.sparSess;
  // the entry he returned to was the session's own: it gets its address back (not a second entry, not "#spar-back" for the rest of the session,
  // which made Back land on a stale address and the top bar's arrow loop)
  const home = (sess && sess.hash0) || '#spar';
  { const t = history.state && history.state.s; if (t) { RESUME_SESS.delete(t); LIVE_SESS = t; } }
  try { history.replaceState(history.state, '', home); } catch (e) { /* not allowed here */ }
  if (!sess) return vSpar();
  inSession = home;
  if (sess.done) return (sess.summary || sparSummary)(sess, { again: true });
  const round = sess.rounds[sess.i]; if (!round || !round.ended) return vSpar();
  cleanup();
  // (a prep's spar, docs/specs/2026-12-18-prep.md D8, brings its own title, sub and way back)
  sparLayout(topbar(sess.title || SPT.title, { sub: sess.sub || sess.scope.name, subName: sess.subName || '', cnt: `${sess.i + 1} / ${sess.queue.length}`, pct: (sess.i + 1) / sess.queue.length * 100, close: sess.close || 'spar' }));
  const fen = round.record ? round.record.plies[round.record.plies.length - 1].fenAfter : round.fen;
  board = new Board($('#b'), { fen, orientation: round.T.side });
  sparHook(sess, round);
  if (round.bad) return sparNoReview(sess, round);
  if (round.verdict) return sparShowVerdict(sess, round, { restored: true });
  anaHere(() => ({ moves: round.ucis.slice(), color: round.T.side }));
  $('#msg').className = 'msg ' + (round.slips.length ? 'bad' : 'ok');
  $('#msg').innerHTML = `<b>${esc(round.slips.length ? SPT.slips(round.slips.length) : SPT.clean)}</b> · <span>${esc(round.P.name)}</span>`;
  $('#act').innerHTML = `<button type="button" id="nx">${esc(sess.i + 1 >= sess.queue.length ? SPT.results : SPT.nextLine)}</button>`;
  $('#nx').onclick = () => sparNext(sess);
}
// The session summary (D8): the rows, XP, the log, today's count
function sparSummary(sess, { again = false } = {}) {
  enterSession(); cleanup();
  const rs = sess.rounds, n = rs.length, clean = rs.filter(r => !r.slips.length).length, played = rs.filter(r => r.verdict), good = played.filter(r => !r.verdict.mistakes.length).length;
  if (!sess.done) {
    sess.done = true;
    addXP(clean * 3 + good * 5, SPT.xpWhy);
    const M = sparMeta();
    M.log.push({ at: Date.now(), scope: sess.scope.id, fmt: sess.fmt, lines: n, clean, slips: rs.reduce((a, r) => a + r.slips.length, 0), mistakes: played.map(r => r.verdict.mistakes.length) });
    if (M.log.length > 100) M.log.splice(0, M.log.length - 100);
    const dl = daily(); dl.spar = (dl.spar || 0) + 1; dl.sparLines = (dl.sparLines || 0) + n; if (n >= sess.queue.length) dl.sparScopes = [...new Set([...(dl.sparScopes || []), sess.scope.id])]; // a must-do counts only a session played to its end (every line of its queue), not one line
    saveMeta();
  }
  const slipped = rs.filter(r => r.slips.length);
  const rows = rs.map((r, k) => {
    const s0 = r.slips[0], mist = r.verdict ? SPT.rowMistakes(r.verdict.mistakes.length) : sess.fmt === 'spar' ? SPT.rowStopped : '';
    return `<button type="button" class="item" data-r="${k}" style="width:100%;min-width:0;margin-top:0"><span><b>${esc(r.P.name)}</b><br><small class="${s0 ? 'lb2' : ''}">${esc(s0 ? SPT.rowSlip(SP.plyText(s0.ply, s0.right), SP.plyText(s0.ply, s0.played)) : SPT.clean)}</small>${mist ? `<br><small>${esc(mist)}</small>` : ''}</span><span class="tag ${s0 ? 'loss' : 'win'}">${esc(s0 ? SPT.slips(r.slips.length) : SPT.clean)}</span></button>`;
  }).join('');
  const head = `<span>${esc(SPT.headClean(clean, n))}</span>${sess.fmt === 'spar' && played.length ? ` · <span>${esc(SPT.headPlay(good))}</span>` : ''}`;
  resultScreen(SPT.title, 'spar', head,
    `<p>${esc(slipped.length ? SPT.slipsBack : SPT.allClean)}</p><p class="note">${esc(SPT.tapRow)}</p><div class="list" id="sprows">${rows}</div>
     <div id="spshow" hidden><div class="boardwrap" style="max-width:340px;margin:12px auto 0"><div class="board" id="b"></div></div><p class="note" id="spshowt" style="text-align:center"></p></div>`,
    `${slipped.length ? `<button type="button" class="alt" id="spslip">${esc(SPT.againSlipped)}</button>` : ''}<button type="button" class="alt" id="spnew">${esc(SPT.newLines)}</button><button type="button" id="hub">Done</button>`);
  void again;
  if (window.__ct) window.__ct.spar = { ...(window.__ct.spar || {}), done: true, sess };
  $('#hub').onclick = () => go('spar');
  $('#spnew').onclick = () => sparStart(sparScope(sess.scope.id) || sess.scope, sess.fmt);
  if ($('#spslip')) $('#spslip').onclick = () => sparStart(sess.scope, 'recall', { only: [...new Set(slipped.map(r => r.T.key + ':' + r.P.id))] });
  for (const b of view.querySelectorAll('[data-r]')) b.onclick = async () => {
    const r = rs[+b.dataset.r], s0 = r.slips[0], wst = !s0 ? sparWorst(r) : null;
    if (!s0 && !(wst && wst.best)) return;
    $('#spshow').hidden = false;
    const fen = s0 ? s0.fen : wst.x.fen;
    if (!board) board = new Board($('#b'), { fen, orientation: r.T.side }); else await board.set(fen, false);
    board.disable(); board.clearArrows();
    if (s0) { board.arrow(s0.uci, 'bad'); board.arrow(s0.rightUci, 'good'); $('#spshowt').textContent = SPT.rowSlip(SP.plyText(s0.ply, s0.right), SP.plyText(s0.ply, s0.played)); }
    else { board.arrow(wst.x.uci, 'bad'); board.arrow(wst.best, 'good'); $('#spshowt').textContent = SPT.worstArrows(wst.w.text, wst.bestSan); }
    $('#spshow').scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
}
// D9: the plan's sparring entry: some tree has 5 or more learned end lines and no session is done today.
// Scope: the group with the highest mean card D among groups with 3 or more learned lines, else the tree with the most learned lines.
function sparPlanScope() {
  if (!hasRep() || (daily().spar || 0) > 0) return null;
  const trees = planTrees();
  if (!trees.some(T => learnedEnds(T).length >= 5)) return null;
  let best = null;
  for (const T of trees) {
    const reg = regOf(T), m = cardsOf(T);
    SP.groupsOf(T).forEach((g, gi) => {
      if (!g) return;
      const L = T.P.filter(P => (P.group || '') === g && pieceItem(P)); if (L.length < 3) return;
      const ids = [...new Set(L.flatMap(P => SP.ownCardIds(reg, P)))].filter(id => m[id]); if (!ids.length) return;
      const D = ids.reduce((a, id) => a + m[id].D, 0) / ids.length;
      if (!best || D > best.D) best = { D, id: `${T.key}-g${gi}` };
    });
  }
  const id = best ? best.id : trees.slice().sort((a, b) => treeLearned(b).length - treeLearned(a).length)[0].key;
  return sparScope(id);
}

/* ---- your clock ---- */
function clockStats() {
  const med = a => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const games = S.games.filter(g => g.clk && g.clk.length > 20 && /^\d+(\+\d+)?$/.test(g.tc || ''));
  const tcCount = {}; for (const g of games.slice(0, 60)) tcCount[g.tc] = (tcCount[g.tc] || 0) + 1;
  const tc = Object.entries(tcCount).sort((a, b) => b[1] - a[1])[0]; if (!tc) return null;
  const [base, inc] = tc[0].split('+').map(Number); const incr = inc || 0;
  const gs = games.filter(g => g.tc === tc[0]);
  const open = [], left = { 20: [], 30: [], 40: [] };
  let timeLoss = 0;
  for (const g of gs) {
    const mine = g.color === 'w' ? 0 : 1;
    const ply = n => 2 * (n - 1) + mine;
    if (g.clk.length > ply(10)) open.push(base - g.clk[ply(10)] + 10 * incr);
    for (const n of [20, 30, 40]) if (g.clk.length > ply(n)) left[n].push(g.clk[ply(n)]);
    if (/time/i.test(g.term || '') && S.cls[g.id].score === 0 && !voidRes(g)) timeLoss++;
  }
  // the limits for 'moved fast' and 'low clock' are those of a 10-minute game, shorter for blitz (3+0: 3 s and 36 s)
  const fastS = Math.min(10, base / 60), lowS = Math.min(120, base / 5);
  const bl = []; for (const g of gs) for (const e of S.cls[g.id].events) if (counted(e) && e.spent != null) bl.push(e); // costly moves (js/stats.js counted)
  return { tc: tc[0], base, inc: incr, n: gs.length, open: med(open), left20: med(left[20]), left30: med(left[30]), left40: med(left[40]),
    blFast: bl.filter(e => e.spent < fastS).length, blMid: bl.filter(e => e.spent >= fastS && e.spent < 3 * fastS).length, blSlow: bl.filter(e => e.spent >= 3 * fastS).length,
    blLow: bl.filter(e => e.clk < lowS).length, bl: bl.length, timeLoss };
}
function clockCard() {
  const s = clockStats(); if (!s || s.n < 5) return '';
  const name = `${s.base / 60}+${s.inc}`;
  const budOpen = s.base >= 900 ? 120 : 90, bud20 = s.base * 0.65, bud30 = s.base * 0.45;
  const cell = (v, goal, more = true) => v == null ? '–' : `<span class="${(more ? v >= goal : v <= goal) ? 'ok' : 'bad'}">${mmss(v)}</span>`;
  const slowShare = s.bl ? Math.round(s.blSlow / s.bl * 100) : 0;
  return `<section class="card"><h2>Your clock in ${name}</h2><p class="note" style="margin:0 0 10px">Medians from your last ${s.n} games at ${name}. Green: on target. Red: not yet.</p>
    <div class="list">
      <div class="item"><span><b>Time on moves 1–10</b><br><small>Openings you know should be quick (under ${mmss(budOpen)})</small></span><b>${cell(s.open, budOpen, false)}</b></div>
      <div class="item"><span><b>Clock left at move 20</b><br><small>Goal: ${mmss(bud20)} or more</small></span><b>${cell(s.left20, bud20)}</b></div>
      <div class="item"><span><b>Clock left at move 30</b><br><small>Goal: ${mmss(bud30)} or more</small></span><b>${cell(s.left30, bud30)}</b></div>
      <div class="item"><span><b>Clock left at move 40</b></span><b>${s.left40 == null ? '–' : mmss(s.left40)}</b></div>
    </div>
    ${s.bl ? `<p class="note" style="margin-top:10px"><b>Your ${s.bl} costly moves:</b> ${s.blFast} after less than 10 s, ${s.blMid} after 10–30 s, ${s.blSlow} after 30 s or more${s.blLow ? `; ${s.blLow} with under 2 minutes left` : ''}.${slowShare >= 40 ? ' Most came after long thinks: the problem is not speed. Use the time to check his replies, not to look deeper at your own idea.' : ' Many came fast: on any capture, check or threat, stop and spend 20 seconds on his replies.'}</p>` : ''}
    ${s.timeLoss ? `<p class="note">You lost ${s.timeLoss} game${s.timeLoss > 1 ? 's' : ''} on time.</p>` : ''}</section>`;
}

/* ---- tactics and calculation ---- */
function puzState() {
  // a new player starts near his game rating, not at 1600
  const start = () => { const m = myLevel(); return m ? Math.max(700, Math.min(2700, Math.round(m / 50) * 50)) : 1500; };
  S.meta.puz ||= { rating: start(), games: 0, solved: 0, seen: [] };
  S.meta.calc ||= { rating: start(), games: 0, solved: 0 };
  // a rating no answer has moved yet follows his games: the first visit may come before they are in, and it must not stay at 1500
  for (const r of [S.meta.puz, S.meta.calc]) if (!r.games && myLevel()) r.rating = start();
  return S.meta.puz;
}
function markSeen(id) { const P = puzState(); P.seen.push(id); if (P.seen.length > 3000) P.seen.splice(0, P.seen.length - 3000); }
// the puzzle file did not come (offline before it was ever kept): the page says it and offers a new try; the screen that asked does not go on
function noPuzzles() {
  view.innerHTML = `${topbar('Puzzles', { close: 'train' })}<p class="banner stop" id="pzfail">Could not load the puzzles. Check the connection and try again.</p><p class="row"><button type="button" id="pzretry">Try again</button></p>`;
  $('#pzretry').onclick = () => route();
  return new Promise(() => {});
}
async function ensurePuzzles() {
  if (S.puzLoaded) return;
  view.innerHTML = `${topbar('Puzzles', { close: 'train' })}${motion.skeleton('drill')}`;
  const at = location.hash, sid = SID;
  try { await PZ.load(n => { const el = $('#pl'); if (el) el.textContent = `${(n / 1e6).toFixed(1)} MB`; }); } catch (e) { return location.hash === at && SID === sid ? noPuzzles() : new Promise(() => {}); }
  // stronger and weaker players get the extra sets, so puzzles never run out at their level
  const r = Math.max(puzState().rating, (S.meta.calc && S.meta.calc.rating) || 0), lo = Math.min(puzState().rating, (S.meta.calc && S.meta.calc.rating) || 9999);
  try { if (r >= 2050) await PZ.loadExtra('high'); if (lo <= 1150) await PZ.loadExtra('low'); } catch (e) { /* the main set still works */ }
  S.puzLoaded = true;
}
const topVillain = () => villainStats().filter(v => v.total && !v.retired)[0];

function setTab(t) { for (const a of document.querySelectorAll('.tabs a')) a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + t); }
// onEach(p, ok): each answer (ok = solved first time); paceKind: the pace of a session that has its own end (onFinish), as the placement test
async function drill({ title, themes, n = 10, showTheme, review = false, preset = null, onFinish = null, focusKey = null, onEach = null, paceKind = null }) {
  setTab('train'); enterSession();
  const h0 = location.hash, sid0 = SID;
  await ensurePuzzles();
  if (location.hash !== h0 || SID !== sid0) return; // the user went elsewhere while puzzles loaded
  const P = puzState();
  let list;
  if (preset) list = preset();
  else if (review) { const due = dueItems('puz'); for (const it of due) if (!PZ.byId(it.pid)) { it.due = addDays(localDate(), 3650); store.put('deck', it.id, it).catch(() => {}); } list = due.map(it => PZ.byId(it.pid)).filter(Boolean); const cap = planTake('missed'); list = cap ? PL.capList(list, cap) : list.slice(0, 20); }
  else list = PZ.pick({ themes, n, target: P.rating - 50, seen: new Set(P.seen) });
  if (list.length && (!onFinish || paceKind)) paceStart(paceKind || (review ? 'missed' : 'puzzle'), list.length); // lessons keep their own timer
  if (!list.length) { view.innerHTML = `${topbar(title, { close: 'train' })}<section class="hero" style="margin-top:12px">${emptyFig()}<h2>Nothing left here right now</h2><p>${review ? 'No missed puzzles are due. They come back on their own schedule.' : 'You have seen every puzzle near your rating for this pattern.'}</p></section>`; return; }
  const start = P.rating; let right = 0, i = 0; const missed = {};
  if (!onFinish || paceKind) paceCount(() => i); // a lesson's puzzles are counted by the lesson's own timer, not as puzzles
  const next = () => {
    cleanup();
    if (i >= list.length) {
      const top = Object.entries(missed).sort((a, b) => b[1] - a[1])[0];
      if (onFinish) return onFinish(right, list.length, P.rating - start);
      resultScreen(title, here(), `${right} of ${list.length} solved`,
        `<p>Puzzle rating ${P.rating} (${P.rating >= start ? '+' : ''}${P.rating - start}).</p>${top ? `<p><span>Most missed:</span> <span>${esc(top[0])}</span>. <span>A drill on it would help next.</span></p>` : ''}${!review && !preset ? `<p class="note">These puzzles come from other players' games. Positions from your own games are in Missed positions.</p>` : ''}`,
        `<button type="button" class="alt" id="hub">Done</button><button type="button" id="again">${review || preset ? '10 mixed puzzles' : `Another ${list.length}`}</button>`);
      $('#again').onclick = () => (review || preset) ? drill({ title: 'Mixed puzzles', themes: null, n: 10, showTheme: false }) : drill({ title, themes, n, showTheme, review: false });
      $('#hub').onclick = () => go(here());
      return;
    }
    const p = list[i];
    solvePuzzle(p, {
      header: topbar(title, { sub: `Puzzle rating ${P.rating}`, cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: here() }),
      showTheme,
      onResult: ok => {
        if (ok) { right++; addXP(p.rating > P.rating ? 8 : 5); } else for (const w of PZ.themeWords(p).slice(0, 1)) missed[w] = (missed[w] || 0) + 1;
        const before = P.rating;
        const replay = P.seen.includes(p.id) || !!S.deck['z-' + p.id]; // read before markSeen: a puzzle seen before does not move the rating
        if (!replay) { P.rating = PZ.rate(P.rating, P.games, p.rating, ok); P.games++; }
        if (ok) P.solved++;
        { const sm = $('.topbar .tt small'); if (sm) sm.textContent = `Puzzle rating ${P.rating}`; }   // the header shows the new rating at once
        if (!review) daily().puzzles = (daily().puzzles || 0) + 1; else if (title === 'Puzzles you missed') daily().missedRev = (daily().missedRev || 0) + 1;
        if (focusKey) fzAdd(focusKey);
        if (onEach) onEach(p, ok);
        markSeen(p.id);
        const id = 'z-' + p.id, it = S.deck[id];
        if (it) grade(it, ok);
        else if (!ok) { const item = { id, kind: 'puz', pid: p.id, due: addDays(localDate(), 1), step: -1, reps: 0, lapses: 1 }; S.deck[id] = item; store.put('deck', id, item).catch(() => {}); }
        saveMeta();
        return P.rating - before;
      },
      onNext: () => { i++; next(); },
    });
  };
  next();
}

function puzzleLayout(header, note = '', { nav = false } = {}) {
  view.innerHTML = bsHtml(header, { nav: nav ? navHtml(true) : '', small: esc(note) });
}

// The options after onNext are for Slow puzzles (js/slowpzui.js): its own task sentence, no advance by itself, a call at the first miss,
// other first moves that count, and its own words and small line after the answer.
function solvePuzzle(p, { header, showTheme, onResult, onNext, task = '', auto = true, onFail = null, also = [], say: rightSay = null, small: smallOf = null }) {
  puzzleLayout(header);
  document.body.dataset.puzzle = p.id;
  const setup = p.moves[0], sol = p.moves.slice(1);
  const c0 = new Chess(p.fen); c0.move({ from: setup.slice(0, 2), to: setup.slice(2, 4), promotion: setup[4] || 'q' });
  const me = c0.turn(), startFen = c0.fen();
  let k = 0, failed = false, finished = false, posFen = startFen, lastUci = setup, showing = false;
  const played = [], wrong = { u: null }; // the moves on the board from the puzzle's position; his wrong move while it is shown
  board = new Board($('#b'), { fen: p.fen, orientation: me, onMove: uci => onMove(uci) });
  anaHere(() => (finished ? { start: p.fen, moves: [...played, ...(wrong.u ? [wrong.u] : [])], color: me } : null)); // only once it is solved or shown
  task ||= `${me === 'w' ? 'White' : 'Black'} to move${showTheme ? ': ' + PZ.themeWords(p).slice(0, 1).join('') : ''}. Find the best move.`;
  const fail = () => { if (failed) return; failed = true; if (onFail) onFail(posFen, sol[k]); };
  { const sid = SID; setTimeout(async () => { if (sid !== SID) return; played.push(setup); const mv = await board.play(setup); moveSound(mv); board.enable(me); }, 500); }
  // a hint marks the piece to move, a second one shows the move; it counts as a miss for the rating
  let hintAt = -1, replying = false, hinted = false, busy = false;
  const ask = (msg = '') => {
    bsSet(view, 'ask', { msg, prompt: msg ? '' : task, say: '', small: '', act: btns(['hintb', hintAt === k ? 'Show move' : 'Hint', 'alt']) });
    $('#hintb').onclick = () => {
      if (finished || busy || replying) return;
      fail(); hinted = true; board.clearMarks();
      $('#prompt').textContent = '';
      if (hintAt === k) { board.clearArrows(); board.arrow(sol[k], 'good'); $('#msg').textContent = 'Play the move on the arrow.'; $('#hintb').disabled = true; return; } // (there is nothing further to hint)
      hintAt = k; board.mark(sol[k].slice(0, 2)); hintNext();
      $('#msg').textContent = 'The marked piece moves. It counts as a miss.';
    };
  };
  ask();
  // "Show me": the solution on the same board, one move a tap
  const show = (from, moves, tail, back) => {
    showing = true; board.disable(); board.clearMarks();
    showLine(view, { demo: boardDemo, start: from, moves, me, tail, onDone: onNext, onBack: back });
  };
  const finish = (solved, say = '') => {
    finished = true; board.disable();
    const delta = onResult(solved && !failed), theme = PZ.themeWords(p)[0];
    const small = smallOf ? smallOf(delta) : `<span>Rating ${delta >= 0 ? '+' : ''}${delta}</span>${theme ? ` · <span>Pattern: ${esc(theme)}</span>` : ''}`;
    let gone = false; const nx = () => { if (gone) return; gone = true; onNext(); };
    const verdict = () => {
      showing = false;
      bsSet(view, 'right', { say: say || (rightSay ? rightSay() : solveSay(startFen, sol)), small, act: btns(['show', 'Show me', 'alt'], ['nx', 'Next']) });
      $('#nx').onclick = nx;
      $('#show').onclick = () => show(startFen, sol, '', verdict);
    };
    if (!failed) sfx.good();
    verdict();
    // optional: after a first-try solve, the next puzzle starts by itself
    // (while he analyses it the advance waits, and comes 1.3 s after he is back)
    if (auto && PREF.auto && !failed) { const sid = SID, tick = () => { if (sid !== SID || showing || !$('#nx')) return; if (ANA) return anaIdle().then(() => setTimeout(tick, 1300)); nx(); }; setTimeout(tick, 1300); }
  };
  // after a wrong move: one sentence, "Try again" and "Show me" (which ends this puzzle as a miss)
  const miss = (say, retry) => {
    bsSet(view, 'wrong', { say, small: '', act: btns(['show', 'Show me', 'alt'], ['retry', 'Try again']) });
    $('#retry').onclick = async () => { ask(); if (retry) await retry(); };
    $('#show').onclick = async () => {
      finished = true; wrong.u = null; board.clearArrows();
      const delta = onResult(false);
      await board.set(posFen, false); board.lastMove(lastUci);
      show(posFen, sol.slice(k), smallOf ? smallOf(delta) : `<span>Rating ${delta >= 0 ? '+' : ''}${delta}</span>`);
    };
  };
  async function onMove(uci) {
    if (finished || busy) return;
    if ($('#retry')) ask();
    const expected = sol[k];
    const mate = new Chess(board.fen()).isCheckmate();
    if (!k && uci !== expected && also.includes(uci)) { played.push(uci); board.clearMarks(); board.clearArrows(); return finish(true, 'That was a good move.'); }
    if (uci === expected || mate) {
      board.clearMarks(); board.clearArrows();
      moveSound(new Chess(posFen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }));
      played.push(uci); k++;
      if (mate || k >= sol.length) return finish(true);
      board.disable(); replying = true;
      await new Promise(r => setTimeout(r, 350));
      played.push(sol[k]); const mv = await board.play(sol[k]); moveSound(mv); lastUci = sol[k]; k++; replying = false;
      posFen = board.fen();
      if (k >= sol.length) return finish(true);
      ask('Good. Keep going.'); $('#msg').classList.add('ok');
      board.enable(me);
      return;
    }
    // Wrong move: ask the engine whether it is actually bad, or just not the winning one.
    board.disable(); busy = true; wrong.u = uci;
    const after = board.fen(), mv = new Chess(posFen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    moveSound(mv);
    bsSet(view, 'checking', { msg: 'Checking your move…', prompt: '', say: '', act: '' });
    let mine, reply;
    const sid = SID;
    try {
      mine = await engine.search(posFen, { nodes: 100000, multipv: 1 });
      reply = new Chess(after).isGameOver() ? null : await engine.search(after, { nodes: 100000, multipv: 1 });
    } catch (e) { mine = reply = null; }
    if (sid !== SID) return;
    if (mine && !mine.l.length) mine = null; if (reply && !reply.l.length) reply = null;
    busy = false;
    const w0 = mine ? winFor(mine.l[0], me) : 100;
    const w1 = reply ? winFor(reply.l[0], me) : new Chess(after).isCheckmate() ? 100 : 50;
    const mateWas = mine && mine.l[0] && mine.l[0].t === 'm' && w0 > 50;
    const stillMate = reply && reply.l[0] && reply.l[0].t === 'm' && w1 > 50 && Math.abs(reply.l[0].v) <= Math.abs(mine.l[0].v);
    if (mateWas ? (stillMate || new Chess(after).isCheckmate()) : (w1 >= 85 && w0 - w1 < 4)) {
      // a second winning move: count it
      played.push(uci); wrong.u = null;
      return finish(true, 'That wins too, by a different road than the puzzle.');
    }
    sfx.bad(); fail();
    const restore = async () => { wrong.u = null; board.clearArrows(); await board.set(posFen, false); board.lastMove(lastUci); board.enable(me); };
    const san = mv.san;
    if (w1 >= 40) {
      // not a bad move, just not the strongest: no explanation, so the puzzle isn't spoiled
      await restore();
      return miss(w0 - w1 >= 15 ? `${san} is not bad, but there is something much stronger.` : `${san} is not bad, but there is a stronger move.`);
    }
    // a bad move: one reason, without giving away the solution
    const bestSan = mine ? uciToSan(posFen, mine.l[0].pv[0]) : '';
    const solSan = uciToSan(posFen, sol[k]);
    const pv = reply ? reply.l[0].pv || [] : [];
    miss(puzzleWhy({ before: posFen, after, uci, san, me, mine, reply: reply && reply.l[0], hide: [bestSan, solSan], w0, w1 }), restore);
    if (pv.length) board.arrow(pv[0], 'bad');
  }
}

// Scroll so that `el` sits just under the sticky board, and is not hidden by the bottom tabs.
function showBelowBoard(el) {
  if (!el) return;
  const m = el.closest('main') || document, bw = m.querySelector('.boardwrap'), tb = m.querySelector('.topbar'); // its own page's (the analysis board over a screen has a second one)
  const beside = bw && bw.getBoundingClientRect().right <= el.getBoundingClientRect().left + 1; // wide screen: board in its own column
  const h = (bw && !beside ? bw.offsetHeight : 0) + (tb ? tb.offsetHeight : 0);
  // keep the question at the top of the panel in view too, when it fits together with the answer
  const panel = el.closest('section.panel'), head = panel && panel.querySelector('.prompt, #prompt, #phase');
  let target = el;
  if (head && head !== el && head.offsetParent) {
    const avail = window.innerHeight - h - 90, gap = el.getBoundingClientRect().top - head.getBoundingClientRect().top;
    if (gap > 0 && gap < avail * 0.6) target = head;
  }
  window.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - h - 12), behavior: 'smooth' });
}
onMore(view => showBelowBoard(view.querySelector('#msg'))); // "Show me" opens the rows: the answer is read from its first word, not cut under the board
// Drills that don't change the address get a history entry, so the phone's Back gesture returns to the page you came from
// How many app pages are behind this one: kept in history.state ({ d }), so a reload, a popstate or a replace cannot make it drift
// (counting events did: a Back made the top-bar ‹ call history.back() on the first entry and close the app)
let histLen = history.length;
function navSync() {
  const st = history.state; let d;
  if (st && typeof st.d === 'number') d = st.d;
  else { d = history.length > histLen ? (S.navDepth || 0) + 1 : (S.navDepth || 0); try { history.replaceState({ ...(st || {}), d }, '', location.href); } catch (e) { /* not allowed here */ } }
  S.navDepth = d; histLen = history.length;
}
navSync();
window.addEventListener('popstate', () => { popped = !!(history.state && typeof history.state.d === 'number'); }); // (before navSync gives a new entry its depth)
window.addEventListener('popstate', navSync); window.addEventListener('hashchange', navSync);
// A session entry carries a token of the session that pushed it (this page load's nonce + a counter). Forward into an entry whose session is gone
// (it was left, or the page was reloaded since) cannot show it: it goes back to the entry he was on.
const SESS_NONCE = Math.random().toString(36).slice(2) + Date.now().toString(36); let SESS_N = 0, LIVE_SESS = null; const RESUME_SESS = new Set(); // (RESUME_SESS: a session left for the analysis board, whose entry comes back to life at sparBack)
// A reload in a session leaves its entry on top of the screen it started from. The next session takes that entry over (a second one made Done
// land on the same address and do nothing), and a Back before that goes past its twin in one press
let leftEntry = !!(history.state && history.state.s);
window.addEventListener('hashchange', () => { leftEntry = false; });
function pushSess() {
  LIVE_SESS = SESS_NONCE + ':' + (++SESS_N);
  try {
    const st = history.state, left = !!(st && st.s && !st.s.startsWith(SESS_NONCE + ':'));
    history[left ? 'replaceState' : 'pushState']({ s: LIVE_SESS, d: left ? st.d : (S.navDepth || 0) + 1 }, '', location.href);
  } catch (e) { /* not allowed here */ }
  leftEntry = false; navSync(); placeKey = placeOf(); // (the page under the session keeps its place)
}
let inSession = null;
function enterSession() { if (inSession === location.hash) return; inSession = location.hash; pushSess(); }
window.addEventListener('popstate', () => {
  // Back from the analysis board opened over a screen ("Analyze from here"): the screen again, where it was
  if (ANA && !(history.state && history.state.ana === ANA.id)) return anaClose();
  // Forward into an analysis board already closed: nothing happens (back to the entry he was on, silently)
  if (!ANA && history.state && history.state.ana) { skipPop = true; try { history.back(); } catch (e) { skipPop = false; } return; }
  if (skipPop) { skipPop = false; return; }
  if (leftEntry) { leftEntry = false; if (!inSession && location.hash === '#' + HERE) return history.back(); }
  // Forward into a session's entry after he left it: the session is gone and the address is the screen he is on, so the entry cannot be shown
  // (it showed the page under it, with the session's history on top, and Back then landed on the wrong page): back to the entry he was on
  if (!inSession && history.state && history.state.s && history.state.s !== LIVE_SESS && !RESUME_SESS.has(history.state.s)) { skipPop = true; try { history.back(); } catch (e) { skipPop = false; } return; }
  if (inSession && location.hash === inSession) {
    // a game in progress asks first
    if (S.guard && !(S.guard.idle && S.guard.idle())) { pushSess(); return askLeave(); }
    inSession = null; route(-1);
  }
});
function askLeave(onLeave = null) {
  if (document.getElementById('leavebar')) return;
  const g = S.guard, el = document.createElement('div'); el.id = 'leavebar'; el.className = 'leavebar';
  el.innerHTML = `<p><b>${esc(g.msg)}</b></p><div class="row"><button type="button" class="alt" id="lstay">Stay</button><button type="button" id="lgo">Leave</button></div>`;
  document.body.appendChild(el);
  $('#lstay').onclick = () => el.remove();
  $('#lgo').onclick = () => { el.remove(); if (onLeave) return onLeave(); S.guard = null; inSession = null; skipPop = true; try { history.back(); } catch (e) { skipPop = false; } route(); };
}

async function calcSession(n, onlyId = null, dueOnly = false) {
  setTab('train'); if (!location.hash.startsWith('#calc')) enterSession();
  const h0 = location.hash, sid0 = SID;
  await ensurePuzzles();
  if (location.hash !== h0 || SID !== sid0) return;
  const C = S.meta.calc || puzState() && S.meta.calc;
  if (!onlyId) { const cap = planTake('calc'); if (cap) n = cap.n; } // from Today's plan: its planned due puzzles
  // missed calculation puzzles that are due come first, then new ones
  const dueCalc = onlyId ? [] : dueItems('calc').map(it => PZ.byId(it.pid)).filter(Boolean).slice(0, n);
  const list = onlyId ? [PZ.byId(onlyId)].filter(Boolean) : [...dueCalc, ...(!dueOnly && n - dueCalc.length > 0 ? PZ.pick({ n: n - dueCalc.length, target: C.rating, seen: new Set(puzState().seen), long: true }) : [])];
  let i = 0, right = 0; const start = C.rating;
  if (list.length) paceStart('calc', list.length);
  paceCount(() => i);
  const next = () => {
    cleanup();
    if (i >= list.length) {
      resultScreen('Calculation', here(), `${right} of ${list.length} lines right`, `<p>Calculation rating ${C.rating} (${C.rating >= start ? '+' : ''}${C.rating - start}).</p>`,
        `<button type="button" class="alt" id="hub">Done</button><button type="button" id="again">Another ${n}</button>`);
      $('#again').onclick = () => calcSession(n); $('#hub').onclick = () => go(here());
      return;
    }
    calcPuzzle(list[i], {
      header: topbar('Calculation', { sub: `Rating ${C.rating}`, cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: here() }),
      // a line solved after a peek gets half credit: half the rating gain and the XP, it does not count as solved, and it comes back tomorrow
      onResult: (ok, p, { peeked = false } = {}) => {
        if (ok) { right++; addXP(peeked ? 6 : 12); }
        daily().calc = (daily().calc || 0) + 1; const b = C.rating;
        const cid = 'c-' + p.id, cit = S.deck[cid];
        const replay = puzState().seen.includes(p.id) || !!cit || !!S.deck['z-' + p.id]; // read before markSeen: a replay does not move the rating
        if (!replay) { C.rating = b + peekDelta(PZ.rate(C.rating, C.games, p.rating, ok) - b, ok, peeked); C.games++; }
        if (ok && !peeked) C.solved = (C.solved || 0) + 1;
        if (ok && peeked) { const item = cit || { id: cid, kind: 'calc', pid: p.id, step: -1, reps: 0, lapses: 0 }; item.due = addDays(localDate(), 1); item.last = Date.now(); S.deck[cid] = item; store.put('deck', cid, item).catch(() => {}); }
        else if (cit) grade(cit, ok);
        else if (!ok) { const item = { id: cid, kind: 'calc', pid: p.id, due: addDays(localDate(), 1), step: -1, reps: 0, lapses: 1 }; S.deck[cid] = item; store.put('deck', cid, item).catch(() => {}); }
        markSeen(p.id); saveMeta(); return C.rating - b;
      },
      onNext: () => { i++; next(); },
    });
  };
  next();
}

// Enter the whole line (your moves and his replies) before anything is checked. The board stays still: the line is entered by tapping
// a piece where it stands in the line, then its square, and is listed as text (js/calcline.js). Peek shows the line's position for
// 3 seconds and halves the credit (learning review 2026-12-17: the pieces moved for him, so nothing was calculated in the head).
function calcPuzzle(p, { header, onResult, onNext }) {
  puzzleLayout(header);
  document.body.dataset.puzzle = p.id;
  const setup = p.moves[0], sol = p.moves.slice(1);
  const c0 = new Chess(p.fen); c0.move({ from: setup.slice(0, 2), to: setup.slice(2, 4), promotion: setup[4] || 'q' });
  const me = c0.turn(), startFen = c0.fen();
  const mineCount = Math.ceil(sol.length / 2);
  const entered = [], sid = SID;
  let from = null, accepting = false, peeked = false, peeking = false, hinted = false, done = false, checking = false, blunderCheck = false;
  board = new Board($('#b'), { fen: p.fen, orientation: me });
  if (window.__ct) window.__ct.calcLine = { entered, startFen, sol, peeked: () => peeked, ready: () => accepting && !peeking };   // dev only: the e2e reads the line
  anaHere(() => (done ? { start: p.fen, moves: [setup], color: me } : null));
  const task = `${me === 'w' ? 'White' : 'Black'}: ${mineCount > 1 ? `tap your line of ${mineCount} moves, with his replies.` : 'tap your move.'}`;
  $('#why').innerHTML = '<div id="calchelp"></div><p class="line" id="seq" data-notr dir="ltr"></p>';
  const chk = `<div class="helpbox"><p><b>${esc(T.before)}</b></p><ol class="checklist"><li>${esc(T.c1)}</li><li>${esc(T.c2)}</li><li>${esc(T.c3)}</li></ol></div>`;
  const help = (row, html) => { const el = $('#calchelp'), open = el.dataset.row !== row; el.dataset.row = open ? row : ''; el.innerHTML = open ? html : ''; }; // (a second tap on the same row folds it)
  const unpick = () => { from = null; board.clearMarks('sel'); };
  const say = (t, cls = 'msg warn') => { $('#msg').className = cls; $('#msg').textContent = t; };
  // the question: Hint until he enters a move, then Undo and Check; the rest is in the "..." menu. note: a short word in place of the task
  const ask = (note = null) => {
    $('#seq').textContent = entered.length ? pvToSan(startFen, entered, 40).join(' ') : '';
    bsSet(view, 'ask', { prompt: note === null ? task : '', msg: note ?? (entered.length ? '' : 'The pieces stay still.'), say: '', small: '', act: entered.length ? btns(['undo', 'Undo', 'alt'], ['check', 'Check']) : btns(['hintb', hinted ? 'Show move' : 'Hint', 'alt']) });
    menuAdd(view, [entered.length && ['mhint', hinted ? 'Show move' : 'Hint'], ['peek', esc(T.peek)], ['reset', 'Reset'], ['chk', esc(T.before)], ['how', 'How it works']]);
    if ($('#hintb')) $('#hintb').onclick = hint;
    if ($('#mhint')) $('#mhint').onclick = hint;
    if ($('#undo')) { $('#undo').onclick = () => { if (!accepting || peeking) return; entered.pop(); unpick(); ask(); }; $('#check').onclick = () => check(); }
    $('#reset').onclick = () => { if (!accepting || peeking) return; entered.length = 0; unpick(); ask(); };
    $('#peek').onclick = peek;
    $('#chk').onclick = () => help('chk', chk);
    $('#how').onclick = () => help('how', `<p class="soft" id="frozenhelp">${esc(T.frozen)}</p><p class="soft">${esc(T.peekHelp)}</p>`);
  };
  // a tap: the first picks a piece of the side to move in the line's position, the second is its square (another own piece re-picks)
  const offTap = board.onTap(sq => {
    if (!accepting || peeking || sid !== SID) return;
    if (!from) { if (canPick(startFen, entered, sq)) { from = sq; board.mark(sq, 'sel'); } else say(T.noPiece); return; }
    if (sq === from) { unpick(); return; }
    const r = tapMove(startFen, entered, from, sq, sol[entered.length] || null);
    if (r.error) { if (canPick(startFen, entered, sq)) { unpick(); from = sq; board.mark(sq, 'sel'); return; } unpick(); say(T.notLegal); return; }
    unpick(); entered.push(r.uci); sfx.move(); ask();
  });
  LEAVERS.add(offTap);
  ask();
  { setTimeout(async () => { if (sid !== SID) return; const mv = await board.play(setup); moveSound(mv); accepting = true; }, 500); }
  // the first tap marks the piece of the line's next move, the second shows the answer: both count as a miss
  function hint() {
    if (!accepting || peeking) return;
    if (hinted) return result(false, 'Answer', `The first move is ${pvToSan(startFen, sol, 1)[0]}.`, onResult(false, p, { peeked }));
    hinted = true; unpick(); hintNext();
    let k = 0; while (k < entered.length && k < sol.length - 1 && entered[k] === sol[k]) k++;
    board.mark(sol[k].slice(0, 2), 'hint');
    ask('The marked piece moves. It counts as a miss.');
  }
  async function peek() {
    if (peeking || !accepting) return;
    if (!entered.length) return say(T.enterFirst);
    peeked = true; peeking = true; unpick(); say(T.peekMsg, 'msg');
    await board.view(lineFen(startFen, entered), entered[entered.length - 1], false);
    setTimeout(async () => { if (sid !== SID) return; await board.unview(); peeking = false; if ($('#msg').textContent === T.peekMsg) $('#msg').textContent = ''; }, PEEK_MS);
  }
  // the end: one word, one sentence, the rating; "Show me" plays the whole line
  // right: the right move, named after the sentence when the board's arrow does not show it; wrong: his first move, drawn red
  function result(ok, msg, text, delta, note = '', { right = '', wrong = null } = {}) {
    done = true; accepting = false; unpick(); board.clearMarks();
    const rating = `Rating ${ok && delta > 0 ? '+' : ''}${delta}`;
    const paint = async () => {
      bsSet(view, ok ? 'right' : 'wrong', { msg, say: text, why: '', small: note ? `<span>${rating}</span> · <span>${note}</span>` : rating, act: btns(['show', 'Show me', 'alt'], ['nx', 'Next']) });
      if (right) $('#say').innerHTML = `<span>${esc(text)}</span> <span>The right move is ${esc(right)}.</span>`; // (two nodes: each is translated whole)
      $('#nx').onclick = onNext;
      $('#show').onclick = () => { board.clearArrows(); showLine(view, { demo: boardDemo, start: startFen, moves: sol, me, done: ['nx', 'Next'], onDone: onNext, onBack: paint }); };
      menuAdd(view, []);
      board.clearArrows();
      await board.set(startFen, false);
      if (sid !== SID || $('.bs').dataset.bs === 'show') return;
      board.lastMove(setup); board.arrow(sol[0], 'good'); if (wrong) board.arrow(wrong, 'bad');
    };
    paint();
  }
  const uMove = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
  // my winning chances in a position, from the engine (or the rules, when the game is over)
  const chances = async fen => {
    const c = new Chess(fen);
    if (c.isCheckmate()) return c.turn() === me ? 0 : 100;
    if (c.isGameOver()) return 50;
    const r = await engine.search(fen, { nodes: 120000, multipv: 1 });
    if (!r.l.length) return 50;
    return winFor(r.l[0], me);
  };
  // my chances if the side to move plays its best move
  const chancesAfterBest = async fen => {
    const c = new Chess(fen);
    if (c.isGameOver()) return chances(fen);
    const r = await engine.search(fen, { nodes: 120000, multipv: 1 });
    if (!r.l.length) return 50;
    return winFor(r.l[0], me);
  };
  async function check() {
    if (checking || peeking || !accepting || !entered.length) return;
    // once per puzzle: before the line is checked, look at the final position from his side (not needed after mate)
    const endsInMate = (() => { try { const c = new Chess(startFen); for (const u of entered) uMove(c, u); return c.isCheckmate(); } catch (e) { return false; } })();
    if (!blunderCheck && entered.length >= sol.length && !endsInMate) {
      blunderCheck = true; accepting = false; unpick();
      const last = $('#seq').textContent.split(' ').slice(-1)[0] || '';
      bsSet(view, 'checking', { prompt: '', msg: 'Blunder check first.', say: `After ${last}: any check, capture or threat for him?`, act: btns(['bcfix', 'Change', 'alt'], ['bcok', 'It holds']) });
      $('#bcfix').onclick = () => { accepting = true; ask('Change what you need, then tap Check.'); };
      $('#bcok').onclick = () => { accepting = true; ask(''); check(); };
      return;
    }
    const sid0 = SID;
    // Walk his line. While it follows the solution, nothing to ask. Once it leaves it,
    // the engine judges each move: his own must keep the win, and the replies he expects
    // from the opponent must be about as good as the opponent's best defence.
    let bad = -1, why = '', note = '', alt = '', diverged = false, pos = startFen, right = '', wrong = null;
    const need = sol.length;
    for (let j = 0; j < Math.min(entered.length, need); j++) {
      const u = entered[j], mine = j % 2 === 0;
      const c = new Chess(pos); uMove(c, u);
      if (!diverged && u === sol[j]) { pos = c.fen(); continue; }
      if (mine && c.isCheckmate()) { pos = c.fen(); continue; }
      if (!checking) { checking = true; accepting = false; unpick(); bsSet(view, 'checking', { msg: 'Checking your line…', say: '', act: '' }); }
      let bestW, w;
      try { bestW = await chancesAfterBest(pos); w = await chances(c.fen()); } catch (e) { bestW = null; }
      if (bestW == null) { bad = j; break; }
      if (mine) {
        // both clearly winning counts too: small engine differences in a won position don't matter
        if (!(w >= bestW - 4 || (w >= 95 && bestW >= 95) || (w >= 80 && bestW - w <= 10))) {
          bad = j;
          if (diverged) {
            // say why: his answer to your move, and the move that kept the win
            try {
              const [rb, ra] = await Promise.all([engine.search(pos, { nodes: 120000, multipv: 1 }), c.isGameOver() ? null : engine.search(c.fen(), { nodes: 120000, multipv: 1 })]);
              const reply = ra && ra.l[0] ? uciToSan(c.fen(), ra.l[0].pv[0]) : null, bestSan = rb.l[0] ? uciToSan(pos, rb.l[0].pv[0]) : null;
              if (reply && bestSan) why = `After ${uciToSan(pos, u)} he answers ${reply}; ${bestSan} keeps the win.`;
              note = w <= 60 && w >= 40 ? 'Only a draw.' : w < 40 ? 'You are worse.' : 'Your advantage is gone.';
            } catch (e) { /* the plain message is enough */ }
          } else {
            // his first own move that leaves the solution: what is wrong with it (the green arrow, or the second sentence, names the right one)
            try { why = await whyWrong(pos, u, me, await engine.search(pos, { nodes: 120000, multipv: 1 })); } catch (e) { /* the plain message is enough */ }
            if (why) { right = bad ? pvToSan(startFen, sol, bad + 1)[bad] : ''; wrong = bad ? null : u; }
          }
          break;
        }
      } else if (w > bestW + 6) {
        // He has a better defence. That only matters if your plan fails against it:
        // if your next move works just as well after his best reply, the line is fine.
        let r = { l: [] }; try { r = await engine.search(pos, { nodes: 120000, multipv: 1 }); } catch (e) { /* treated as not holding */ }
        const best = r.l[0] && r.l[0].pv[0];
        let holds = false;
        if (best && bestW >= 80) {
          const c2 = new Chess(pos); uMove(c2, best);
          const next = entered[j + 1];
          if (!next) holds = true;
          else {
            const c3 = new Chess(c2.fen()); let legal = true; try { uMove(c3, next); } catch (e) { legal = false; }
            if (legal) try { const b2 = await chancesAfterBest(c2.fen()), w2 = await chances(c3.fen()); holds = w2 >= b2 - 4 || (w2 >= 95 && b2 >= 95) || (w2 >= 80 && b2 - w2 <= 8); } catch (e) { holds = false; }
          }
        }
        if (!holds) {
          bad = j;
          if (best) why = `You expected ${uciToSan(pos, u)}, but ${uciToSan(pos, best)} is a better defence.`;
          break;
        }
        alt = uciToSan(pos, best);
      }
      diverged = diverged || u !== sol[j];
      pos = c.fen();
    }
    checking = false;
    if (sid0 !== SID) return;
    const finished = entered.length >= need || new Chess(pos).isCheckmate();
    if (bad < 0 && !finished) {
      accepting = true;
      ask(`Right so far. The line goes on: ${need - entered.length} more move${need - entered.length > 1 ? 's' : ''}.`); return;
    }
    const ok = bad < 0;
    const delta = onResult(ok && !hinted, p, { peeked });
    ok ? sfx.good() : sfx.bad();
    if (ok) return result(true, 'Right', peeked ? T.peekRight(delta) : hinted ? 'With a hint it counts as a miss.' : diverged ? 'Your line differs from the puzzle, and works too.'
      : alt ? `He could also play ${alt}, and your line still works.` : 'You saw the whole line!', delta);
    const mine = bad % 2 === 0, at = pvToSan(startFen, entered, bad + 1)[bad];
    result(false, 'Not this', why || (diverged ? `${at} does not keep the win.` : `${mine ? 'The right move is' : 'His reply is'} ${pvToSan(startFen, sol, bad + 1)[bad]}, not ${at}.`), delta, note, { right, wrong });
  }
}

/* ---- Part 3, module 1: calculation and blunder checks (docs/specs/2026-12-16-calculation.md) ---- */
// Drill A "Is it safe?" (deck kind bc), drill B "Forcing moves first", the lesson "The blunder check". Items come from js/bc.js, texts from js/bctext.js.
const drillState = () => {
  const D = S.meta.calcDrill && typeof S.meta.calcDrill === 'object' ? S.meta.calcDrill : (S.meta.calcDrill = {});
  if (!Number.isFinite(D.rating)) D.rating = 1400; if (!Number.isFinite(D.games)) D.games = 0; if (!Number.isFinite(D.right)) D.right = 0;
  return D;
};
let bcCache = null;
function bcPoolNow() {
  const key = S.games.length + ':' + (S.games[0] ? S.games[0].id : '') + ':' + S.games.reduce((a, g) => a + ((S.cls[g.id] || {}).events || []).length, 0) + ':' + (S.thrVer || 0);
  if (bcCache && bcCache.key === key) return bcCache;
  const eventsOf = g => (S.cls[g.id] || {}).events || [];
  const mine = g => eventsOf(g).filter(e => S.deck[bcId(g.id, e.ply)] || ownerNow(g, e) === 'bc'); // one owner: a missed threat is His threats', a punished blunder drill D's
  bcCache = { key, blunders: blunderPool(S.games, mine), cands: safeCandidates(S.games, eventsOf), safe: new Map() };
  const size = bcCache.blunders.length + bcCache.cands.length; if (S.meta.bcPoolN !== size) { S.meta.bcPoolN = size; saveMeta(); }
  return bcCache;
}
const bcSafeAt = c => { const P = bcPoolNow(), id = bcId(c.g.id, c.ply); if (Array.isArray(S.meta.bcNoTempt) && S.meta.bcNoTempt.includes(id)) return null; if (!P.safe.has(id)) P.safe.set(id, safeItem(c.g, c.ply)); return P.safe.get(id); };
// what the stored line says his best reply leads to, as sentences (nothing when the line shows neither mate nor material): the review's blunder check note
function bcCons(g, it) {
  const c = bcConsequence(g, it);
  return !c ? [] : c.mate ? [T.leadsMate] : [T.wins(c.words || amountWords(c.loss))];
}
// the due bc items that still qualify (a game or line that is gone is skipped). Puzzle items need the puzzles loaded (ensurePuzzles);
// `own`: only positions from his games (the warm-up). A puzzle that no longer gives an item is put far ahead, as the missed puzzles are.
function bcDue({ own = false } = {}) {
  const out = [];
  for (const d of dueItems('bc')) {
    if (!bcActive(d)) continue;
    if (isPzBc(d)) {
      if (own || !S.puzLoaded) continue;
      const p = PZ.byId(d.pid), it = p && puzzleItem(p);
      if (it) out.push(it); else { d.due = addDays(localDate(), 3650); store.put('deck', d.id, d).catch(() => {}); }
      continue;
    }
    const g = S.byId[d.gameId]; if (!g || !S.cls[g.id]) continue; const it = itemAt(g, S.cls[g.id].events, d.ply); if (it) out.push(it);
  }
  return out;
}
// for the day plan: how many bc items are due, and how big the drill A pool is (safe items are an upper bound until each one is tested)
function bcCounts() {
  const P = bcPoolNow(), due = bcDueCount();
  return { due, blunders: P.blunders.length, safeCandidates: P.cands.length, pool: P.blunders.length + P.cands.length };
}
// n items: the due ones first, then new ones, half safe (from his games) and half unsafe (what exists, no padding).
// The unsafe half: at most 2 of his own blunders, the rest from Lichess puzzles (learning review 2026-12-17: his games gave about
// a hundred unsafe items in all). `puzzles` false (the warm-up): his own positions only.
function bcPick(n, newOnly = false, { puzzles = false } = {}) {
  const P = bcPoolNow(), out = newOnly ? [] : bcDue({ own: !puzzles }).slice(0, n), taken = new Set(out.map(x => x.id)), need = n - out.length;
  if (need <= 0) return out;
  const bl = shuffle(P.blunders.filter(x => !S.deck[x.id] && !taken.has(x.id))), cs = shuffle(P.cands.filter(c => !S.deck[bcId(c.g.id, c.ply)] && !S.deck[thrId(c.g.id, c.ply)] && !taken.has(bcId(c.g.id, c.ply))));
  const half = Math.ceil(need / 2), s = [];
  for (const c of cs) { if (s.length >= need - half) break; const it = bcSafeAt(c); if (it) s.push(it); }
  const unsafe = need - s.length;   // safe items short: the unsafe ones fill the session
  const pz = puzzles && S.puzLoaded ? bcPuzzles(unsafe, taken) : [];
  const sp = unsafeSplit(unsafe, bl.length, pz.length);
  return [...out, ...shuffle([...bl.slice(0, sp.own), ...pz.slice(0, sp.pz), ...s])];
}
// new unsafe items from the puzzles: not seen as a puzzle before, not in the deck, near his drill rating
function bcPuzzles(n, taken = new Set()) {
  const seen = new Set(puzState().seen);
  return pzPick(PZ.allPuzzles(), n, { target: drillState().rating, skip: id => seen.has(id) || !!S.deck['bc-pz-' + id] || !!S.deck['z-' + id] || !!S.deck['c-' + id] || taken.has('bc-pz-' + id) });
}
// grade one answer: the deck item (ladder), the drill rating (only the first time an item is seen) and the day's count. -> rating change
function bcGrade(it, ok, saidSafeOnBlunder) {
  const D = drillState(), had = S.deck[it.id];
  const item = had || (isPzBc(it) ? { id: it.id, kind: 'bc', pid: it.pid, due: localDate(), step: -1, reps: 0, lapses: 0 } : { id: it.id, kind: 'bc', gameId: it.gameId, ply: it.ply, due: localDate(), step: -1, reps: 0, lapses: 0 });
  if (isPzBc(it)) { if (!had) markSeen(it.pid); if (pzRetires(it, ok)) item.retired = true; }   // a puzzle item is never served as a tactics puzzle; it leaves once he gets it right
  S.deck[it.id] = item; grade(item, ok);
  let delta = 0;
  if (!had) { const r0 = D.rating; D.rating = drillRate(D.rating, D.games, itemRating(it), ok, saidSafeOnBlunder ? 1.5 : 1); D.games++; if (ok) D.right++; delta = D.rating - r0; }
  if (ok) addXP(6, 'blunder check');
  const dl = daily(); dl.bc = (dl.bc || 0) + 1; saveMeta();
  return delta;
}
async function vBcDrill(mode) {
  setTab('train'); if (!location.hash.startsWith('#bcdrill')) enterSession();
  { const h0 = location.hash, sid0 = SID; if (S.games.length) await ensurePuzzles(); if (location.hash !== h0 || SID !== sid0) return; }   // the unsafe items come from the puzzles
  if (mode === 'new') { daily().bcNew = true; saveMeta(); }
  const cap = planTake(mode === 'new' ? 'bcnew' : 'bc'), n = cap ? cap.n : 10;
  const due = mode === 'due' ? bcDue().slice(0, n) : [], list = due.length ? due : bcPick(n, mode === 'new', { puzzles: true });
  if (!list.length) {
    view.innerHTML = `${topbar(T.drillA, { close: 'tr-calc' })}<section class="hero" style="margin-top:12px"><h2>${esc(S.games.length ? T.drillA : T.nothingYet)}</h2><p>${esc(S.games.length ? T.noneLeft : T.needGames)}</p></section>`;
    return;
  }
  bcRun({ list, title: T.drillA, close: 'tr-calc', again: () => vBcDrill(), rate: true });
}
// "Reply blunders per game" (his move allowed the opponent's winning reply): the line on drill A's end screen
function replyRateLine() {
  const r = replyRate(S.games, g => (S.cls[g.id] || {}).events || [], 20);
  if (!r || r.n < 5) return '';
  return r.prev == null ? T.replyRate(r.rate.toFixed(2), r.n) : T.replyRate2(r.rate.toFixed(2), r.n, r.prev.toFixed(2), r.prevN);
}
// one session of drill A: o.list of items; o.onFinish(right, n) replaces the end screen (the warm-up uses it)
function bcRun(o) {
  const D = drillState(), q = o.list.map(it => ({ it, replay: false })), start = D.rating, repeated = new Set(); let i = 0, right = 0, firsts = 0;
  paceStart(o.paceKind || 'bc', o.list.length); paceCount(() => firsts);
  const next = () => {
    cleanup();
    if (i >= q.length) {
      paceStop(firsts);
      if (o.onFinish) return o.onFinish(right, firsts);
      const rr = o.rate ? replyRateLine() : '';
      resultScreen(o.title, o.close, esc(T.rightOf(right, firsts)), `<p>${esc(T.ratingMove(D.rating, D.rating - start))}</p><p>${esc(T.askEvery)}</p>${rr ? `<p class="soft" id="replyrate">${esc(rr)}</p>` : ''}`,
        `<button type="button" class="alt" id="hub">${esc(T.done)}</button><button type="button" id="again">${esc(T.another(10))}</button>`);
      $('#hub').onclick = () => go(o.close); $('#again').onclick = o.again;
      return;
    }
    const { it, replay } = q[i], g = isPzBc(it) ? null : S.byId[it.gameId];
    bcAsk(it, g, {
      header: topbar(o.title, { sub: T.drillRating(D.rating), cnt: `${i + 1} / ${q.length}`, pct: i / q.length * 100, close: o.close }),
      replay,
      onGraded: (ok, saidSafe) => { if (replay) return 0; firsts++; if (ok) right++; if (o.focusKey) fzAdd(o.focusKey); const d = bcGrade(it, ok, saidSafe && it.kind === 'blunder'); if (!ok && !repeated.has(it.id)) { repeated.add(it.id); q.push({ it, replay: true }); } return d; },
      onNext: () => { i++; next(); },
    });
  };
  next();
}
// one question: the board shows the position after his move, with his move as an arrow
// (a puzzle item, it.src 'pz', has no game: its position and refutation come from the puzzle row, and it is always unsafe)
function bcAsk(it, g, { header, replay, onGraded, onNext }) {
  puzzleLayout(header);
  document.body.dataset.bc = it.id;
  const pz = isPzBc(it), fens = pz ? null : fensOf(g), me = pz ? it.color : g.color, him = me === 'w' ? 'b' : 'w', fenAfter = pz ? it.fenAfter : fens[it.ply + 1];
  const pv = pz ? it.line : g.ev[it.ply + 1].l[0].pv, accepted = pz ? null : goodMoves(g.ev[it.ply + 1], him).map(u => u.slice(0, 4));
  const right = uci => (pz ? pzAccepts(it, uci) : accepted.includes(uci.slice(0, 4)));
  if (window.__ct) window.__ct.bcAsking = { ...it, accepted: pz ? [it.answer] : accepted };   // dev only: the e2e reads the item it is asked
  const F = pz ? pzFacts(it) : bcFacts(g, it), sid = SID;
  board = new Board($('#b'), { fen: fenAfter, orientation: me, onMove: uci => answer(uci) });
  board.lastMove(it.mine); board.arrow(it.mine, 'warning');
  let done = false;
  anaHere(() => (!done ? null : pz ? { start: it.fen, moves: [it.mine], color: me } : { start: g.startFen || ANA_START, moves: g.uci.slice(0, it.ply + 1), color: me })); // only after the answer
  $('#prompt').textContent = pz ? T.askPz(it.san) : T.want(it.san);
  $('#msg').className = 'msg'; $('#msg').textContent = T.askFirst;
  if (pz) $('#why').innerHTML = `<p class="soft">${esc(T.pzSrc)}</p>`;
  $('#act').innerHTML = `<button type="button" class="alt" id="safe">${esc(T.safeBtn)}</button>`;
  board.enable(him);
  $('#safe').onclick = () => finish(it.kind === 'safe', true, null);
  const answer = uci => finish(it.kind === 'blunder' && right(uci), false, uci);
  async function finish(ok, saidSafe, uci) {
    if (done) return; done = true; board.disable();
    const delta = onGraded(ok, saidSafe); ok ? sfx.good() : sfx.bad();
    const best = F.replySan, rows = [], R = it.kind === 'blunder' ? bcRows(pz ? null : g, it) : null;
    let tv = null;
    if (it.kind === 'safe') { $('#msg').className = 'msg'; $('#msg').textContent = T.checking; }
    if (it.kind === 'blunder') {
      $('#msg').textContent = ok ? (uci && uci.slice(0, 4) !== it.answer.slice(0, 4) ? T.rightAlt(best) : T.rightBlunder(best)) : (saidSafe ? T.wrongSafe(best) : T.wrongTap(best));
      rows.push(...R.rows); // his reply, the story of the refutation, what it wins and the line (js/bc.js)
      const ev0 = !pz && g ? ((S.cls[g.id] || {}).events || []).find(x => x.ply === it.ply) : null;
      if (ev0 && ev0.prep && ev0.thr !== 'missed' && it.ply > 0) rows.push(TT.revPrep(g.san[it.ply - 1], best)); // his last move set it up (His threats)
    } else {
      tv = await bcTemptVerdict(g, it, fenAfter, me, sid); if (sid !== SID) return;
      $('#msg').textContent = ok ? T.safeRight : T.safeWrong;
      if (tv) rows.push(T.verdict(Math.round(winFor(g.ev[it.ply].l[0], me)), Math.round(winFor(g.ev[it.ply + 1].l[0], me))), T.temptStory(F.temptSan, F.temptLabel, uciToSan(tv.fenT, tv.answer), Math.round(tv.winAfter)));
      else rows.push(T.bestOnly(best), T.hisLine);
    }
    if (!ok && !replay) rows.push(T.comesBack);
    // a move that was not safe, missed: what his reply does is said at once (the story's first line that points at the board; the line
    // itself, the last row, is not one), the rest behind "Show me"
    const lead = !ok && R ? R.rows.slice(1, R.moves.length > 1 ? -1 : undefined).find(t => concrete(t) && words(t) <= 14) || '' : '';
    if (lead && rows[1] === lead) rows.splice(1, 1); // (a story told move by move keeps all its steps)
    bsSet(view, ok ? 'right' : 'wrong', { say: $('#msg').textContent, why: `${lead ? `<p class="lead">${esc(lead)}</p>` : ''}${moreBox(`<div class="helpbox ${ok ? '' : 'warn'}"><div id="sd"></div>${rows.map(t => `<p>${esc(t)}</p>`).join('')}</div>`)}` });
    await board.set(fenAfter, false); if (sid !== SID) return; board.lastMove(it.mine);
    boardDemo($('#sd'), { start: fenAfter, moves: bcShownLine(it, tv, pv, R), me, firstLast: it.mine })(0); // the moves the words tell
    void delta;
    $('#act').innerHTML = btns(['more', 'Show me', 'alt'], ['nx', esc(T.next)]); $('#nx').onclick = onNext; wireMore(view, true);
    showBelowBoard($('#msg'));
  }
}

// Does his tempting reply really fail? From a stored line, else from the engine (about 300k nodes). It must be 10 win-chance points
// worse for him than his best reply. -> { answer, winAfter, fenT } or null (then the item is remembered in S.meta.bcNoTempt).
async function bcTemptVerdict(g, it, fenAfter, me, sid) {
  if (Array.isArray(S.meta.bcNoTempt) && S.meta.bcNoTempt.includes(it.id)) return null;
  const c = new Chess(fenAfter), u = it.tempt;
  try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; }
  const fenT = c.fen(), best = winFor(g.ev[it.ply + 1].l[0], me);
  let r = temptStored(g, it), out = r ? { ...r, fenT } : null;
  if (!r && !c.isGameOver()) {
    let res = null; try { res = await engine.search(fenT, { nodes: 300000, multipv: 1 }); } catch (e) { res = null; }
    if (sid !== SID) return null;
    if (res && res.l && res.l.length && res.l[0].pv && res.l[0].pv.length) { const w = winFor(res.l[0], me); if (w - best >= 10) out = { answer: res.l[0].pv[0], winAfter: w, fenT }; }
  }
  if (!out) { const L = S.meta.bcNoTempt = Array.isArray(S.meta.bcNoTempt) ? S.meta.bcNoTempt : []; if (!L.includes(it.id)) { L.push(it.id); if (L.length > 600) L.shift(); saveMeta(); } }
  return out;
}
/* drill B: find every check and capture, then solve the puzzle. A session is n puzzles (#bforce-5 from the day plan; #bforce is one) */
async function vBForce(nArg) {
  setTab('train'); if (!location.hash.startsWith('#bforce')) enterSession();
  const h0 = location.hash, sid0 = SID;
  await ensurePuzzles();
  if (location.hash !== h0 || SID !== sid0) return;
  planTake('bforce'); // (its count comes in the address: the note in the top bar)
  const n = Math.max(1, Math.min(BFORCE_DAY, Math.round(+nArg) || 1)), list = bForcePick(n);
  if (!list.length) { view.innerHTML = `${topbar(T.drillB, { close: 'tr-calc' })}<section class="hero" style="margin-top:12px"><h2>${esc(T.drillB)}</h2><p>${esc(T.bNoPuzzle)}</p></section>`; return; }
  const run = { list, i: 0, found: 0, all: 0, solved: 0 };
  paceStart('bforce', list.length); paceCount(() => run.i);
  bForceStep1(run);
}
// n puzzles (1300-1800, near his calculation rating) with 2 to 8 checks and captures for the side to move. A new profile starts
// 100 under his level, down to whatever the loaded sets have (no 1300 floor).
function bForcePick(n) {
  const P = puzState(), C = S.meta.calc, floor = S.meta.madeAt ? 0 : 1300, target = Math.max(floor, Math.min(1800, C.rating - (S.meta.madeAt ? 100 : 0))), seen = new Set(P.seen), out = [];
  for (const spread of [150, 300, 500]) {
    const cands = PZ.pick({ n: 40, target, spread, seen }).filter(p => p.rating >= floor && p.rating <= 1800 && !out.includes(p));
    for (const p of cands) {
      if (out.length >= n) break;
      const c = new Chess(p.fen); try { c.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] || 'q' }); } catch (e) { continue; }
      const k = forcingPairs(c.fen()).length; if (k >= 2 && k <= 8) out.push(p);
    }
    if (out.length >= n) break;
  }
  return out;
}
const bfHead = run => { const P = puzState(), n = run.list.length; return topbar(T.drillB, { sub: `Rating ${P.rating}`, cnt: n > 1 ? `${run.i + 1} / ${n}` : '', pct: n > 1 ? run.i / n * 100 : null, close: 'tr-calc' }); };
function bForceStep1(run) {
  const p = run.list[run.i]; cleanup();
  puzzleLayout(bfHead(run));
  document.body.dataset.puzzle = p.id;
  const setup = p.moves[0], c0 = new Chess(p.fen); c0.move({ from: setup.slice(0, 2), to: setup.slice(2, 4), promotion: setup[4] || 'q' });
  const me = c0.turn(), fen = c0.fen(), all = forcingMoves(fen), pairs = forcingPairs(fen), found = new Set();
  const sanOf = pair => all.find(m => m.from + m.to === pair);
  board = new Board($('#b'), { fen, orientation: me, onMove: uci => tapped(uci) });
  board.lastMove(setup);
  let finished = false, hint = null; // hint: the pair whose piece was marked (it counts as a miss)
  const note = (msg, cls = '') => { $('#prompt').textContent = ''; $('#msg').className = 'msg ' + cls; $('#msg').textContent = msg; };
  bsSet(view, 'ask', { prompt: T.bPrompt(me), msg: '', act: btns(['hintb', 'Hint', 'alt'], ['bdone', esc(T.bDone)]) });
  menuAdd(view, [['howto', 'How it works']]);
  $('#howto').onclick = () => { $('#msg').className = 'msg'; $('#msg').textContent = T.bMsg; $('#prompt').textContent = ''; };
  board.enable(me);
  const mark = () => { if (hint && !found.has(hint)) board.mark(hint.slice(0, 2), 'hint'); };
  const redraw = async () => { await board.set(fen, false); board.lastMove(setup); for (const q of found) board.arrow(q, 'good'); if (!finished) { mark(); board.enable(me); } };
  async function tapped(uci) {
    if (finished) return;
    const pair = uci.slice(0, 4), san = new Chess(fen).move({ from: pair.slice(0, 2), to: pair.slice(2, 4), promotion: uci[4] || 'q' }).san;
    board.disable();
    if (found.has(pair)) { note(T.bAlready(san), 'warn'); sfx.bad(); }
    else if (pairs.includes(pair)) { found.add(pair); sfx.good(); note(T.bFound(found.size), 'ok'); }
    else { sfx.bad(); note(T.bNot(san), 'warn'); }
    await redraw();
  }
  const done = async () => {
    if (finished) return; finished = true; board.disable(); board.clearMarks();
    const missed = pairs.filter(q => !found.has(q)), got = found.size - (found.has(hint) ? 1 : 0), clean = got === pairs.length;
    daily().bforce = (daily().bforce || 0) + 1; saveMeta();
    const rows = [...missed.map(q => { const m = sanOf(q); return T.bMissed(m.san, m.check, m.capture); }), ...(found.size || missed.length ? [T.bColors] : [])];
    bsSet(view, clean ? 'right' : 'wrong', { msg: clean ? 'Right' : missed.length ? 'Missed' : 'Not this', say: clean ? T.bAll : T.bResult(got, pairs.length), why: rows.length ? moreBox(`<div class="helpbox">${rows.map(t => `<p>${esc(t)}</p>`).join('')}</div>`) : '',
      small: found.has(hint) ? 'With a hint it counts as a miss.' : '', act: btns(rows.length && ['more', 'Show me', 'alt'], ['bsolve', esc(T.bSolve)]) });
    wireMore(view, true); menuAdd(view, [['threats', 'About threats']]);
    $('#threats').onclick = () => { $('.bs .say').textContent = T.bThreat; };
    clean ? sfx.good() : sfx.bad();
    run.found += got; run.all += pairs.length;
    $('#bsolve').onclick = () => bForceStep2(run, got, pairs.length);
    await board.set(fen, false); board.lastMove(setup);
    for (const q of found) board.arrow(q, 'good'); for (const q of missed) board.arrow(q, 'warning');
  };
  $('#bdone').onclick = done;
  $('#hintb').onclick = () => {
    if (finished) return;
    const next = !hint && pairs.find(q => !found.has(q));
    if (!next) return done(); // the second tap shows the answer
    hint = next; mark(); hintNext('Show the answer'); note('The marked piece has one.');
  };
}
function bForceStep2(run, nFound, nAll) {
  const p = run.list[run.i];
  cleanup(); const P = puzState(); let ok2 = false;
  solvePuzzle(p, {
    header: bfHead(run),
    onResult: ok => {
      ok2 = ok; if (ok) { run.solved++; addXP(p.rating > P.rating ? 8 : 5); }
      const before = P.rating, replay = P.seen.includes(p.id) || !!S.deck['z-' + p.id];
      if (!replay) { P.rating = PZ.rate(P.rating, P.games, p.rating, ok); P.games++; }
      if (ok) P.solved++;
      markSeen(p.id);
      const id = 'z-' + p.id, it = S.deck[id];
      if (it) grade(it, ok); else if (!ok) { const item = { id, kind: 'puz', pid: p.id, due: addDays(localDate(), 1), step: -1, reps: 0, lapses: 1 }; S.deck[id] = item; store.put('deck', id, item).catch(() => {}); }
      saveMeta(); return P.rating - before;
    },
    onNext: () => {
      run.i++;
      if (run.i < run.list.length) return bForceStep1(run);
      const n = run.list.length;
      resultScreen(T.drillB, 'tr-calc', esc(n > 1 ? T.bSummary(run.found, run.all) : T.bSummary(nFound, nAll)), `<p>${esc(n > 1 ? T.bPuzzles(run.solved, n) : ok2 ? T.bPuzzleOk : T.bPuzzleNo)}</p><p>${esc(T.askEvery)}</p>`,
        `<button type="button" class="alt" id="hub">${esc(T.done)}</button><button type="button" id="again">${esc(T.another(n))}</button>`);
      $('#hub').onclick = () => go('tr-calc'); $('#again').onclick = () => vBForce(n);
    },
  });
}

/* the lesson "The blunder check": three of your own blunders with the largest swings */
function bcCourse(L) {
  const P = bcPoolNow(), seenG = new Set(), ex = [];
  for (const it of [...P.blunders].sort((a, b) => b.swing - a.swing)) { if (seenG.has(it.gameId)) continue; seenG.add(it.gameId); ex.push(it); if (ex.length === 3) break; }
  const steps = [{ t: 'show', title: T.ideaTitle, text: [T.idea1, T.idea2, T.idea3, ...(ex.length ? [T.idea4] : [])] }];
  ex.forEach((it, k) => {
    const g = S.byId[it.gameId], fens = fensOf(g), fenAfter = fens[it.ply + 1], me = g.color, him = me === 'w' ? 'b' : 'w', ev1 = g.ev[it.ply + 1];
    const good4 = goodMoves(ev1, him).map(u => u.slice(0, 4)), accept = new Chess(fenAfter).moves({ verbose: true }).filter(m => good4.includes(m.from + m.to)).map(m => m.san), R = bcRows(g, it);
    // the answer names what was taken, the trade and how the line ends, with the line as moves (Or, 2026-12-17); the next step plays it
    steps.push({ t: 'find', fen: fenAfter, me: him, flip: true, last: it.mine, arrows: [[it.mine, 'warning']], title: T.exTitle(k + 1, ex.length), text: [T.exText(Math.floor(it.ply / 2) + 1, it.san)],
      ask: T.exAsk, accept, why: R.rows, hint: T.exHint, hintSq: [it.answer.slice(0, 2)] });
    steps.push({ t: 'show', fen: fenAfter, me, title: T.exAfter, text: [T.hisLine], moves: R.moves, last: it.mine });
  });
  const q = (q, a, b, c, aw, bw, cw) => ({ t: 'pick', q, options: [{ t: a, ok: true, why: aw }, { t: b, ok: false, why: bw }, { t: c, ok: false, why: cw }] });
  steps.push(q(T.q1, T.q1a, T.q1b, T.q1c, T.q1a_why, T.q1b_why, T.q1c_why));
  steps.push(q(T.q2, T.q2a, T.q2b, T.q2c, T.q2a_why, T.q2b_why, T.q2c_why));
  steps.push({ t: 'sum', points: [T.sum1, T.sum2, T.sum3, T.sum4] });
  return { ...L, steps };
}

/* ---- Part 3, module 4: His threats (docs/specs/2026-12-18-his-threats.md) ---- */
// Drill T (deck kind thr): step 1 names his threat (the board holds the null-move position, he moves the opponent's pieces), step 2 deals with it
// on the real position, graded on a deep search. Items from js/threat.js, sentences from js/thrtext.js (Hebrew in js/i18n-he-thr.js).
const thrState = () => {
  const D = S.meta.thrDrill && typeof S.meta.thrDrill === 'object' ? S.meta.thrDrill : (S.meta.thrDrill = {});
  if (!Number.isFinite(D.rating)) D.rating = 1200; if (!Number.isFinite(D.games)) D.games = 0; if (!Number.isFinite(D.right)) D.right = 0;
  return D;
};
// the engine for the threat searches (the e2e tests stub it on ?dev with fixture lines)
const thrEngine = (fen, o) => (window.__ct && window.__ct.thrEngine ? Promise.resolve(window.__ct.thrEngine(fen, o)) : engine.search(fen, o));
let thrCache = null;
function thrPoolNow() {
  const key = S.games.length + ':' + (S.games[0] ? S.games[0].id : '') + ':' + S.games.reduce((a, g) => a + ((S.cls[g.id] || {}).events || []).length, 0) + ':' + (S.thrVer || 0);
  if (thrCache && thrCache.key === key) return thrCache;
  const P = thrPool(S.games, g => (S.cls[g.id] || {}).events || [], deckHas, { punServes });
  thrCache = { key, ...P };
  const size = P.threats.length + P.nones.length; if (S.meta.thrPoolN !== size) { S.meta.thrPoolN = size; saveMeta(); }
  return thrCache;
}
const thrActive = d => !(d && d.retired);
const thrDueCount = () => dueItems('thr').filter(d => thrActive(d) && S.byId[d.gameId]).length;
// new items not seen yet (from the cached pool size, as drill A: cheap)
function thrNewLeft() {
  if (!S.games.length) return 0;
  const c = S.meta.thrPoolN, seen = Object.values(S.deck).filter(x => x.kind === 'thr').length;
  return c == null ? 4 : Math.max(0, c - seen);
}
// today's two rows: at most 10 items a day, the due ones first, new ones only in the room left (at most 4)
const thrDay = () => { const dl = daily(); return thrQueue({ due: thrDueCount(), poolNew: thrNewLeft(), doneToday: dl.thr || 0, newToday: dl.thrNew || 0 }); };
const thrLessonOpen = () => !!S.games.length && !S.deck['l-histhreats'];
function thrDue() {
  const out = [];
  for (const d of dueItems('thr')) { if (!thrActive(d)) continue; const g = S.byId[d.gameId]; if (!g || !S.cls[g.id]) continue; const it = thrItemAt(g, S.cls[g.id].events, d.ply); if (it) out.push(it); }
  return out;
}
// his missed threats that His threats owns and he has not answered right yet (the weak spot's material; from the events, cheap)
function thrMissedOpen() {
  const out = [];
  for (const g of S.games) for (const e of (S.cls[g.id] || {}).events || []) {
    if (e.thr !== 'missed' || (S.deck[thrId(g.id, e.ply)] || {}).reps > 0 || ownerNow(g, e) !== 'thr') continue;
    const it = thrItemAt(g, S.cls[g.id].events, e.ply); if (it) out.push(it);
  }
  return out;
}
// n new items: 7 threats to 3 no-threat (what exists: one kind fills in for the other), near his drill rating
function thrPickNew(n, taken = new Set()) {
  if (n <= 0) return [];
  const P = thrPoolNow(), D = thrState(), fresh = x => !S.deck[x.id] && !taken.has(x.id) && !S.deck[bcId(x.gameId, x.ply)] && !S.deck[`p-${x.gameId}-${x.ply}`] && !S.deck[`pun-${x.gameId}-${x.ply}`];
  const th = P.threats.filter(fresh), no = P.nones.filter(fresh), nNo = Math.min(no.length, Math.round(n * 0.3)), nTh = Math.min(th.length, n - nNo);
  return shuffle([...thrPick(th, D.rating, nTh), ...thrPick(no, D.rating, Math.min(no.length, n - nTh))]);
}
async function vThrDrill(mode) {
  setTab('train'); if (!location.hash.startsWith('#thrdrill')) enterSession();
  const h0 = location.hash, close = mode === 'fz' ? 'today' : 'tr-calc';
  view.innerHTML = `${topbar(TT.drill, { close })}${motion.skeleton('lesson')}`;
  await new Promise(r => setTimeout(r, 30)); if (location.hash !== h0) return; // the pool is built once: the skeleton shows meanwhile
  let list;
  const cap = mode === 'due' || mode === 'new' ? planTake(mode === 'new' ? 'thrnew' : 'thr') : null;
  if (mode === 'due') list = thrDue().slice(0, cap ? cap.n : thrDay().due);
  else if (mode === 'new') list = thrPickNew(cap ? cap.n : thrDay().new);
  else if (mode === 'list' && S.thrList) { list = S.thrList; S.thrList = null; } // (the e2e tests: a chosen list)
  else if (mode === 'fz') { const m = thrMissedOpen().slice(0, 10); list = [...m, ...thrDue().filter(x => !m.some(y => y.id === x.id)).slice(0, 10 - m.length)]; list = [...list, ...thrPickNew(10 - list.length, new Set(list.map(x => x.id)))]; }
  else { const due = thrDue().slice(0, 10); list = [...due, ...thrPickNew(10 - due.length, new Set(due.map(x => x.id)))]; }
  if (!list.length) {
    const searched = S.games.some(g => g.thr && g.thr.p && Object.keys(g.thr.p).length);
    view.innerHTML = `${topbar(TT.drill, { close })}<section class="hero" style="margin-top:12px"><h2>${esc(S.games.length ? TT.drill : TT.nothingYet)}</h2><p>${esc(!S.games.length ? TT.needGames : searched ? TT.noneLeft : TT.stillChecking)}</p></section>`;
    return;
  }
  thrRun({ list, title: TT.drill, close, fz: mode === 'fz', again: () => vThrDrill() });
}
// one session: the items, and the wrong ones once more at the end (a replay: no rating, no XP)
function thrRun(o) {
  const D = thrState(), q = o.list.map(it => ({ it, replay: false })), start = D.rating, repeated = new Set(); let i = 0, right = 0, firsts = 0;
  paceStart('thr', o.list.length); paceCount(() => firsts);
  const next = () => {
    cleanup();
    if (i >= q.length) {
      paceStop(firsts);
      resultScreen(o.title, o.close, esc(TT.rightOf(right, firsts)), `<p>${esc(TT.ratingMove(D.rating, D.rating - start))}</p><p>${esc(TT.endLine)}</p>`,
        `<button type="button" class="alt" id="hub">${esc(TT.done)}</button><button type="button" id="again">${esc(TT.another(10))}</button>`);
      $('#hub').onclick = () => go(o.close); $('#again').onclick = o.again;
      return;
    }
    const { it, replay } = q[i], g = S.byId[it.gameId];
    thrAsk(it, g, {
      header: topbar(o.title, { sub: TT.drillRating(D.rating), cnt: `${i + 1} / ${q.length}`, pct: i / q.length * 100, close: o.close }),
      replay,
      onGraded: (ok, mult, log) => { if (replay) return; firsts++; if (ok) right++; thrGrade(it, ok, mult, log); if (o.fz) fzAdd('ignored'); if (!ok && !repeated.has(it.id)) { repeated.add(it.id); q.push({ it, replay: true }); } },
      onNext: () => { i++; next(); },
    });
  };
  next();
}
// the ladder, the drill rating (first sight only), the day's counts and the habit log (S.meta.thrLog, the Measure)
function thrGrade(it, ok, mult = 1, { s1 = false, s2 = false, secs = null } = {}) {
  const D = thrState(), had = S.deck[it.id];
  const item = had || { id: it.id, kind: 'thr', gameId: it.gameId, ply: it.ply, due: localDate(), step: -1, reps: 0, lapses: 0 };
  S.deck[it.id] = item; grade(item, ok);
  if ((it.src === 'seen' || it.kind === 'none') && item.step >= 3 && !item.retired) { item.retired = true; store.put('deck', item.id, item).catch(() => {}); } // three rights in a row: retired
  if (!had) { D.rating = drillRate(D.rating, D.games, it.rating, ok, mult); D.games++; if (ok) D.right++; }
  const dl = daily(); dl.thr = (dl.thr || 0) + 1; if (!had) dl.thrNew = (dl.thrNew || 0) + 1;
  const L = (S.meta.thrLog ||= {}), d = (L[dl.date] ||= { items: 0, step1First: 0, step2First: 0, medianSecs: null, secs: [] });
  d.items++; if (s1) d.step1First++; if (s2) d.step2First++;
  if (Number.isFinite(secs)) { d.secs.push(Math.round(secs)); if (d.secs.length > 60) d.secs.shift(); const a = [...d.secs].sort((x, y) => x - y); d.medianSecs = a[a.length >> 1]; }
  for (const k of Object.keys(L).sort().slice(0, -120)) delete L[k];
  saveMeta();
}
// the coach's sentences of the threat: what kind of threat, and what his last move did
function thrTypeRows(F) {
  const out = [];
  if (F.type === 'capture') out.push(TT.typeCapture(F.threatSan, F.piece, F.sq));
  else if (F.type === 'fork') out.push(TT.typeFork(F.threatSan, F.p1, F.s1, F.p2, F.s2));
  else if (F.type === 'check') out.push(TT.typeCheck(F.threatSan, F.amount));
  else if (F.type === 'mate') out.push(TT.typeMate(F.line.join(' ')));
  else if (F.type === 'quiet') out.push(TT.typeQuiet(F.threatSan, F.amount));
  const R = F.role;
  if (R && R.role === 'moved') out.push(TT.roleMoved(PIECE_NAME[R.piece], R.sq, PIECE_NAME[R.target], R.tsq));
  else if (R && R.role === 'line') out.push(TT.roleLine(PIECE_NAME[R.piece], R.sq));
  else if (R && R.role === 'guard') out.push(TT.roleGuard(PIECE_NAME[R.piece], R.sq));
  else if (R && R.role === 'old') out.push(TT.roleOld);
  return out;
}
const thrGameRow = (it, F) => (it.kind === 'none' ? TT.gamePlayed(F.mineSan) : it.src === 'missed' && F.replySan ? TT.gameMissed(F.mineSan, F.replySan) : it.src === 'seen' ? TT.gameSeen(F.mineSan) : TT.gamePlayed(F.mineSan));
// step 1: the position after his move with Or to move, held as the null-move position: Or plays the opponent's threat, or taps No threat
function thrAsk(it, g, { header, replay, onGraded, onNext }) {
  puzzleLayout(header);
  document.body.dataset.thr = it.id; if (window.__ct) window.__ct.asking = it;
  const fens = fensOf(g), me = g.color, him = me === 'w' ? 'b' : 'w', fen = fens[it.ply], last = g.uci[it.ply - 1];
  const T0 = threatAt(g, it.ply), F = thrFacts(g, it), sid = SID, t0 = Date.now();
  const wb = winFor(g.ev[it.ply].l[0], me), topW = winFor(g.thr.p[it.ply].nm[0], me);
  // step 2's deep search starts at once, so it is ready when he gets there
  const deep = it.kind === 'threat' && it.step2 ? thrEngine(fen, { nodes: engine.budget('deep'), multipv: 5 }).catch(() => null) : null;
  board = new Board($('#b'), { fen: T0.nm, orientation: me, onMove: uci => answer(uci) });
  board.lastMove(last);
  $('#prompt').textContent = TT.step1(F.lastSan);
  $('#msg').className = 'msg'; $('#msg').textContent = TT.youMove;
  $('#act').innerHTML = `<button type="button" class="alt" id="nothr">${esc(TT.noThreat)}</button>`;
  board.enable(him);
  let done = false;
  $('#nothr').onclick = () => finish(it.kind === 'none' ? 'right' : 'wrong', null, 1.5);
  async function answer(uci) {
    if (done) return; board.disable();
    if (it.kind === 'none') return finish('wrong', uci, 1);
    if (T0.accepted.includes(uci.slice(0, 4))) return finish('right', uci, 1);
    done = true; $('#msg').className = 'msg'; $('#msg').textContent = TT.checking; // another move: one search after it
    const c = new Chess(T0.nm); try { c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { done = false; board.enable(him); return; }
    let w = null;
    if (c.isCheckmate()) w = 0; else if (c.isGameOver()) w = 50;
    else { const r = await thrEngine(c.fen(), { nodes: engine.budget('deep'), multipv: 1 }).catch(() => null); if (sid !== SID) return; w = r && r.l && r.l.length ? winFor(r.l[0], me) : null; }
    done = false;
    if (w != null && w <= topW + 5) return finish('right', uci, 1);
    if (w != null && wb - w >= 10) return finish('half', uci, 0.5); // a smaller real threat: wrong for the ladder, half for the rating
    return finish('wrong', uci, 1);
  }
  async function finish(res, uci, mult) {
    if (done) return; done = true; board.disable();
    const ok1 = res === 'right', secs = (Date.now() - t0) / 1000, ts = F.threatSan;
    ok1 ? sfx.good() : sfx.bad();
    if (ok1 && !replay) addXP(6, TT.xp);
    const msg = it.kind === 'none' ? (ok1 ? TT.noneRight : TT.noneWrong) : uci == null ? TT.noneOnThreat(ts) : res === 'right' ? (uci.slice(0, 4) === T0.move.slice(0, 4) ? TT.right(ts) : TT.rightAlt(ts)) : res === 'half' ? TT.half(ts) : TT.wrong(ts);
    bsSet(view, ok1 ? 'right' : 'wrong', { say: msg });
    const rows = it.kind === 'none' ? [(F.net < 0 ? TT.temptLoses : TT.temptEven)(F.temptSan)] : [...thrTypeRows(F), ...narrate(T0.nm, T0.pv, me).lines];
    const two = it.kind === 'threat' && it.step2;
    if (!two) { rows.push(thrGameRow(it, F)); if (!ok1 && !replay) rows.push(TT.comesBack); onGraded(ok1, mult, { s1: ok1, s2: false, secs }); }
    const lead = ok1 ? '' : rows[0]; if (lead) rows.shift(); // a miss: what his threat does (or what the tempting move really gets him), at once
    $('#why').innerHTML = `${lead ? `<p class="lead">${esc(lead)}</p>` : ''}${moreBox(`<div class="helpbox ${ok1 ? '' : 'warn'}"><div id="sd"></div>${rows.map(t => `<p>${esc(t)}</p>`).join('')}</div>`)}`;
    await board.set(T0.nm, false); if (sid !== SID) return; board.lastMove(last);
    if (it.kind === 'threat') boardDemo($('#sd'), { start: T0.nm, moves: T0.pv.slice(0, 6), me, firstLast: last })(0);
    else if (it.tempt) board.arrow(it.tempt, 'warning');
    $('#act').innerHTML = btns(['more', 'Show me', 'alt'], two ? ['nx2', esc(TT.toStep2)] : ['nx', esc(TT.next)]); wireMore(view, true);
    if (two) $('#nx2').onclick = () => thrStop(it, g, { T0, F, deep, ok1, mult, secs, replay, onGraded, onNext });
    else $('#nx').onclick = onNext;
    showBelowBoard($('#msg'));
  }
}
// step 2: the real position, his threat as a red arrow; graded on the deep lines (the search started with step 1, and g.thr's 1M-node search)
function thrStop(it, g, { T0, F, deep, ok1, mult, secs, replay, onGraded, onNext }) {
  const fens = fensOf(g), me = g.color, fen = fens[it.ply], last = g.uci[it.ply - 1], sid = SID;
  delete document.body.dataset.thr; document.body.dataset.thr2 = it.id;
  bsSet(view, 'ask', { msg: TT.arrowIs, prompt: TT.step2, say: '', why: '', act: '' });
  let done = false;
  board.onMove = uci => answer(uci);
  board.set(fen, false).then(() => { if (sid !== SID) return; board.lastMove(last); board.arrow(T0.move, 'bad'); board.enable(me); });
  async function answer(uci) {
    if (done) return; done = true; board.disable();
    $('#msg').className = 'msg'; $('#msg').textContent = TT.checking;
    const r1 = deep ? await deep : null; if (sid !== SID) return;
    const R = (g.thr.p[it.ply] || {}).r, sets = [r1 && r1.l && r1.l.length ? r1.l : null, Array.isArray(R) && R.length ? R : null].filter(Boolean);
    let best = null, bestUci = null, top = null; for (const ls of sets) { const w = winFor(ls[0], me); if (best == null || w > best) { best = w; bestUci = ls[0].pv[0]; top = ls; } }
    const u4 = uci.slice(0, 4), c = new Chess(fen); let m = null; try { m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { m = null; }
    if (!m) { done = false; board.enable(me); return; }
    let w = null, line = null, reply = null; // reply: his best answer to the move, as a line of the position after it
    for (const ls of sets) { const hit = ls.find(l => l.pv[0].slice(0, 4) === u4); if (hit && (w == null || winFor(hit, me) > w)) { w = winFor(hit, me); line = hit.pv; reply = { ...hit, pv: hit.pv.slice(1) }; } }
    if (w == null) { // a move in neither: one search after it, at the same budget
      if (c.isCheckmate()) { w = 100; line = [uci]; } else if (c.isGameOver()) { w = 50; line = [uci]; }
      else { const r = await thrEngine(c.fen(), { nodes: engine.budget('deep'), multipv: 1 }).catch(() => null); if (sid !== SID) return; if (r && r.l && r.l.length) { w = winFor(r.l[0], me); line = [uci, ...r.l[0].pv]; reply = r.l[0]; } }
    }
    if (best == null) best = w;
    const rr = replayLine(c.fen(), T0.pv, me), dealt = !(rr.n >= 1 && (rr.loss >= 2 || rr.mate));
    const ok2 = w != null && w >= best - 5, san = m.san, ok = ok1 && ok2;
    ok2 ? sfx.good() : sfx.bad();
    if (ok2 && !replay) addXP(4, TT.xp);
    const rows = [];
    let said = '';
    if (ok2) {
      const k = parryKind(fen, T0, uci, line);
      if (k === 'hit') said = TT.rightHit(san);
      else if (!dealt) said = TT.rightOk(san);
      else {
        said = TT.rightStop(san);
        const tg = F.T && thrTarget(F);
        if (k === 'move' && tg) rows.push(TT.wayMove(san, PIECE_NAME[tg.piece]));
        else if (k === 'guard' && tg) rows.push(TT.wayGuard(san, PIECE_NAME[tg.piece], tg.sq));
        else if (k === 'block') rows.push(TT.wayBlock(san));
        else if (k === 'take') rows.push(TT.wayTake(san));
      }
    } else {
      const bestSan = bestUci ? uciToSan(fen, bestUci) : null;
      said = dealt && bestSan && w != null ? TT.half2(san, bestSan) : TT.notDealt(san, line && line[1] ? uciToSan(c.fen(), line[1]) : F.threatSan);
    }
    bsSet(view, ok2 ? 'right' : 'wrong', { say: said });
    // a worse move: why, at once (the first reason) and in full behind "Show me", each half with its line on the board
    const W = !ok2 && top && reply && reply.pv.length && !m.san.includes('#') ? moveWhy({ before: fen, after: c.fen(), uci, san, mine: { b: bestUci, l: top }, reply, me }) : null;
    const all = W ? W.why : [], at = all.length ? Math.max(0, all.findIndex(l => !W.later.has(l) && concrete([].concat(l).join(' ')))) : -1; // (a reason in two halves stays two text nodes: each has its Hebrew)
    const last2 = [...(!ok2 && w != null && bestUci ? [TT.odds(uciToSan(fen, bestUci), Math.round(best), Math.round(w))] : []), thrGameRow(it, F), ...(!ok && !replay ? [TT.comesBack] : [])];
    onGraded(ok, ok1 ? 1 : mult, { s1: ok1, s2: ok2, secs });
    rows.push(...(at === 0 ? all.slice(1) : all)); // (a line told move by move keeps all its steps)
    const good = W && W.better.length ? `<div class="helpbox"><p><b>Why ${esc(W.bestSan)} was better</b></p><div id="sd2"></div>${W.better.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : '';
    $('#why').innerHTML = `${at >= 0 ? sentences(all[at]).replace('<p>', '<p class="lead">') : ''}${moreBox(`<div class="helpbox ${ok2 ? '' : 'warn'}"><div id="sd"></div>${rows.map(sentences).join('')}</div>${good}<p class="bsmall">${last2.map(t => `<span>${esc(t)}</span>`).join(' ')}</p>`)}`;
    await board.set(fen, false); if (sid !== SID) return; board.lastMove(last);
    if (good) boardDemo($('#sd2'), { start: fen, moves: top[0].pv.slice(0, 6), me, firstLast: last });
    if (line && line.length > 1) boardDemo($('#sd'), { start: fen, moves: W ? [uci, ...W.pv] : line.slice(0, 6), me, firstLast: last });
    // the board after the answer: his move in red, the better one in green
    if (ok2) board.arrow(uci, 'good'); else { board.arrow(uci, 'bad'); if (bestUci) board.arrow(bestUci, 'good'); }
    $('#act').innerHTML = btns(['more', 'Show me', 'alt'], ['nx', esc(TT.next)]); $('#nx').onclick = onNext; wireMore(view, true);
    showBelowBoard($('#msg'));
  }
}
// the piece the threat wins (for "moves your X", "guards your X on sq")
function thrTarget(F) {
  const T0 = F.T, me = T0.nm.split(' ')[1] === 'w' ? 'b' : 'w', c = new Chess(T0.nm);
  for (let k = 0; k < Math.min(6, T0.pv.length); k++) { let m; try { m = c.move({ from: T0.pv[k].slice(0, 2), to: T0.pv[k].slice(2, 4), promotion: T0.pv[k][4] || 'q' }); } catch (e) { break; } if (k % 2 === 0 && m.captured && m.color !== me) return { sq: m.to, piece: m.captured }; }
  return null;
}
/* the lesson "His threats": three of his missed threats with the largest cost (one per game) */
function thrCourse(L) {
  const P = thrPoolNow(), seenG = new Set(), ex = [];
  for (const it of P.threats.filter(x => x.src === 'missed').sort((a, b) => b.cost - a.cost)) { if (seenG.has(it.gameId)) continue; seenG.add(it.gameId); ex.push(it); if (ex.length === 3) break; }
  const steps = [{ t: 'show', title: TT.ideaTitle, text: [TT.idea1, TT.idea2, TT.idea3, TT.idea4, ...(ex.length ? [TT.idea5] : [])] }];
  ex.forEach((it, k) => {
    const g = S.byId[it.gameId], T0 = threatAt(g, it.ply), F = thrFacts(g, it), me = g.color, him = me === 'w' ? 'b' : 'w', last = g.uci[it.ply - 1];
    const accept = new Chess(T0.nm).moves({ verbose: true }).filter(m => T0.accepted.includes(m.from + m.to)).map(m => m.san);
    steps.push({ t: 'find', fen: T0.nm, me: him, flip: true, last, title: TT.exTitle(k + 1, ex.length), text: [TT.exText(Math.floor((it.ply - 1) / 2) + 1, F.lastSan)],
      ask: TT.exAsk, accept, why: [TT.right(F.threatSan), ...thrTypeRows(F)], hint: TT.exHint, hintSq: [T0.move.slice(0, 2)] });
    steps.push({ t: 'show', fen: T0.nm, me, title: TT.exAfter, text: [TT.gameMissed(F.mineSan, F.replySan || F.threatSan), ...narrate(T0.nm, T0.pv, me).lines], moves: pvToSan(T0.nm, T0.pv, 6), last });
  });
  const q = (q, a, b, c, aw, bw, cw) => ({ t: 'pick', q, options: [{ t: a, ok: true, why: aw }, { t: b, ok: false, why: bw }, { t: c, ok: false, why: cw }] });
  steps.push(q(TT.q1, TT.q1a, TT.q1b, TT.q1c, TT.q1a_why, TT.q1b_why, TT.q1c_why));
  steps.push(q(TT.q2, TT.q2a, TT.q2b, TT.q2c, TT.q2a_why, TT.q2b_why, TT.q2c_why));
  steps.push({ t: 'sum', points: [TT.sum1, TT.sum2, TT.sum3, TT.sum4, TT.sum5] });
  return { ...L, steps };
}
/* the searches of g.thr for games that are not seed games (his new games, the backup-only ones): background searches, idle slices */
// one game (js/threat.js thrSearchGame): MultiPV 3 background searches, the null-move positions at the recheck budget, the real ones at the deep
// budget. Then it is classified again and stored (thr goes through gameDoc), and the pools and stats see it (S.thrVer). -> true when something was searched
async function thrSearch(g) {
  if (!g || !g.ev || g.pending || !S.cls[g.id]) return false;
  const r = await thrSearchGame(g, S.cls[g.id].events, (fen, o) => thrEngine(fen, { nodes: engine.budget(o.kind === 'r' ? 'deep' : 'recheck'), multipv: o.multipv, bg: true }), { pause: slicer(BG_MS) });
  if (r.changed || r.done) { const q = await bgDo(g, { cls: true }); if (q.ok) S.clsStale.delete(g.id); S.thrVer = (S.thrVer || 0) + 1; store.put('games', g.id, gameDoc(g)).catch(() => {}); } // classified again in slices
  return r.changed;
}
// the catch-up pass: the last 40 stored games whose searches are not complete, one game per idle slice (after the first screen)
let thrBusy = null;
// (on the database; in memory mode, localhost ?dev, only with ?thr or when an e2e test calls it: the other tests keep the engine to themselves)
const thrAuto = () => store.storageMode() === 'db' || /[?&]thr\b/.test(location.search);
const idleSlice = () => new Promise(r => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => r(), { timeout: 3000 }) : setTimeout(r, 60)));
function thrCatchUp() {
  if (thrBusy || S.loadError) return thrBusy || Promise.resolve();
  return thrBusy = (async () => {
    try { for (const g of S.games.slice(0, 40)) { if (!g.ev || g.pending || (g.thr && g.thr.done)) continue; await idleSlice(); await thrSearch(g); } }
    catch (e) { /* the engine stopped: the next start goes on */ }
    finally { thrBusy = null; }
  })();
}
// once: "Find his reply" leaves the plan; each of its deck items moves to the owner of its moment with its schedule (js/threat.js refMoves).
// Only once drill D's file is loaded (ensureConvOk): the owner rule asks what drill D serves, and without the file every punish moment looks served.
// What happened to each item is kept in S.meta.refMigLog (moved, kept, dropped).
function refMig() {
  if (S.loadError || S.meta.refMig || !CONV_OK) return;
  if (!S.meta.thrStart) S.meta.thrStart = localDate(); // the Measure's start (the merge)
  const log = { moved: [], kept: [], dropped: [] };
  for (const x of refMoves(Object.values(S.deck), id => S.byId[id], g => (S.cls[g.id] || {}).events || [], deckHas, { punServes })) {
    if (x.act === 'keep') { log.kept.push(x.from.id); continue; }
    delete S.deck[x.from.id]; store.remove('deck', x.from.id).catch(() => {});
    if (x.act === 'move') { S.deck[x.to.id] = x.to; store.put('deck', x.to.id, x.to).catch(() => {}); log.moved.push(`${x.from.id} -> ${x.to.id}`); }
    else log.dropped.push(x.from.id);
  }
  S.meta.refMig = localDate(); S.meta.refMigLog = log; saveMeta();
}

// once: the drill A items whose event is now a miscount or a trade are retired (drill C teaches them); no progress is copied
function swapMig() {
  if (S.meta.swapMig || !S.games.length) return;
  const bc = Object.values(S.deck).filter(x => x.kind === 'bc');
  const gone = bcToRetire(bc, id => S.cls[id]);
  for (const d of gone) { d.retired = true; store.put('deck', d.id, d).catch(() => {}); }
  if (bc.every(d => isPzBc(d) || S.byId[d.gameId])) { S.meta.swapMig = 1; saveMeta(); }   // puzzle items have no game
}
/* ---- Part 3, module 2: count the swap (docs/specs/2026-12-16-safe-captures.md) ---- */
// Drill C "Count the swap" (deck kind swap), the lesson, the weak spot. Items come from js/swap.js (the exchange is played by js/see.js), texts from js/swaptext.js.
const swapState = () => {
  const D = S.meta.swapDrill && typeof S.meta.swapDrill === 'object' ? S.meta.swapDrill : (S.meta.swapDrill = {});
  if (!Number.isFinite(D.rating)) D.rating = 1400; if (!Number.isFinite(D.games)) D.games = 0; if (!Number.isFinite(D.right)) D.right = 0;
  return D;
};
let SWAP_ROWS = null; // data/swaps.json: the static pool, loaded when a session or the lesson starts
async function ensureSwapStatic() {
  if (!SWAP_ROWS) { try { SWAP_ROWS = (await (await fetch('data/swaps.json')).json()).items || []; } catch (e) { SWAP_ROWS = []; } if (SWAP_ROWS.length && S.meta.swapStaticN !== SWAP_ROWS.length) { S.meta.swapStaticN = SWAP_ROWS.length; saveMeta(); } }
  return SWAP_ROWS;
}
let swapCache = null;
function swapPoolNow() {
  const key = S.games.length + ':' + (S.games[0] ? S.games[0].id : '') + ':' + S.games.reduce((a, g) => a + ((S.cls[g.id] || {}).events || []).length, 0);
  if (swapCache && swapCache.key === key) return swapCache;
  const C = swapCandidates(S.games, g => (S.cls[g.id] || {}).events || []);
  swapCache = { key, trouble: C.trouble, fine: C.fine, built: new Map() };
  const size = C.trouble.length + C.fine.length + (C.trouble.length < 20 || C.fine.length < 20 ? (S.meta.swapStaticN || 150) : 0);
  if (S.meta.swapPoolN !== size) { S.meta.swapPoolN = size; saveMeta(); }
  return swapCache;
}
// one candidate's item, built when it is first needed (the swap is played then) and kept
function swapBuilt(c, role) {
  const P = swapPoolNow(), id = swapId(c.g.id, c.ply);
  if (!P.built.has(id)) P.built.set(id, gameItem(c.g, c.ply, role, { kind: c.kind }).item || null);
  return P.built.get(id);
}
const swapDueCount = () => dueItems('swap').filter(d => d.st != null || S.byId[d.gameId]).length;
const swapLessonOpen = () => !!S.games.length && !S.deck['l-swap'];
// six new items a day, only after the lesson, while unseen items remain (the pool size is cached in S.meta.swapPoolN)
function swapNewCount() {
  if (!S.games.length || !S.deck['l-swap'] || daily().swapNew) return 0;
  const c = S.meta.swapPoolN, seen = Object.values(S.deck).filter(x => x.kind === 'swap').length;
  return c == null ? 6 : Math.max(0, Math.min(6, c - seen));
}
// the deck item -> the item again (null when its game or position has gone)
function swapItemOfDeck(d) {
  if (d.st != null) return SWAP_ROWS ? swapItemAt(staticId(d.st), { rows: SWAP_ROWS }) : null;
  const g = S.byId[d.gameId]; if (!g || !S.cls[g.id]) return null;
  return swapItemAt(d.id, { game: g, events: S.cls[g.id].events });
}
function swapDue() {
  const out = [];
  for (const d of dueItems('swap')) { const it = swapItemOfDeck(d); if (it) out.push(it); }
  return out;
}
// up to n items: the due ones first, then new ones, half trouble and half fine, free items at most a quarter; the static pool fills a kind that has fewer than 20
function swapPick(n, { newOnly = false, troubleOnly = false } = {}) {
  const due = newOnly || troubleOnly ? [] : swapDue().slice(0, n), taken = new Set(due.map(x => x.id)), need = n - due.length;
  if (need <= 0) return due;
  const P = swapPoolNow(), fresh = c => { const id = swapId(c.g.id, c.ply); return !S.deck[id] && !taken.has(id); };
  const pools = { trouble: [], fine: [] };
  for (const role of troubleOnly ? ['trouble'] : ['trouble', 'fine']) {
    const want = troubleOnly ? need : role === 'trouble' ? Math.ceil(need / 2) : Math.floor(need / 2);
    for (const c of shuffle(P[role].filter(fresh))) { if (pools[role].length >= want + 2) break; const it = swapBuilt(c, role); if (it) pools[role].push(it); }
    if (SWAP_ROWS && P[role].length < 20 && !(troubleOnly && role === 'fine')) {
      let k = 0;
      for (const row of shuffle(SWAP_ROWS)) {
        if (k >= want + 2) break; const id = staticId(row.n); if (S.deck[id] || taken.has(id)) continue;
        const it = staticItem(row); if (it && (it.kind === role)) { pools[role].push(it); k++; }
      }
    }
  }
  return [...due, ...pickItems(pools, need, { taken })];
}
// grade one answer: the deck item (ladder), the drill rating (only the first time an item is seen) and the day's count. -> rating change
function swapGrade(it, ok, saidWinOnLoss) {
  const D = swapState(), had = S.deck[it.id];
  const item = had || (it.src === 'static' ? { id: it.id, kind: 'swap', st: +it.id.slice(6), due: localDate(), step: -1, reps: 0, lapses: 0 } : { id: it.id, kind: 'swap', gameId: it.gameId, ply: it.ply, due: localDate(), step: -1, reps: 0, lapses: 0 });
  S.deck[it.id] = item; grade(item, ok);
  let delta = 0;
  if (!had) { const r0 = D.rating; D.rating = drillRate(D.rating, D.games, swapRating(it), ok, saidWinOnLoss ? 1.5 : 1); D.games++; if (ok) D.right++; delta = D.rating - r0; }
  if (ok) addXP(6, 'count the swap');
  const dl = daily(); dl.swap = (dl.swap || 0) + 1; saveMeta();
  return delta;
}
async function vSwapDrill(mode) {
  setTab('train'); if (!location.hash.startsWith('#swapdrill')) enterSession();
  const h0 = location.hash, sid0 = SID;
  await ensureSwapStatic(); if (location.hash !== h0 || SID !== sid0) return;
  if (mode === 'new') { daily().swapNew = true; saveMeta(); }
  const cap = mode === 'due' || mode === 'new' ? planTake(mode === 'new' ? 'swapnew' : 'swap') : null;
  const list = mode === 'fz' ? swapPick(5, { troubleOnly: true }) : mode === 'due' ? swapDue().slice(0, cap ? cap.n : 10) : swapPick(cap ? cap.n : mode === 'new' ? 6 : 10, { newOnly: mode === 'new' });
  const items = list.length || mode === 'due' ? list : [];
  if (!items.length) {
    view.innerHTML = `${topbar(ST.drillC, { close: 'tr-calc' })}<section class="hero" style="margin-top:12px"><h2>${esc(S.games.length ? ST.drillC : ST.nothingYet)}</h2><p>${esc(S.games.length ? ST.noneLeft : ST.needGames)}</p></section>`;
    return;
  }
  swapRun({ list: items, title: ST.drillC, close: mode === 'fz' ? 'today' : 'tr-calc', fz: mode === 'fz', again: () => vSwapDrill() });
}
// one session of drill C: the items, then each one he got wrong again, to play out
function swapRun(o) {
  const D = swapState(), q = o.list.map(it => ({ it, replay: false })), start = D.rating, repeated = new Set(); let i = 0, right = 0, firsts = 0;
  paceStart('swap', o.list.length); paceCount(() => firsts);
  const next = () => {
    cleanup();
    if (i >= q.length) {
      paceStop(firsts);
      resultScreen(o.title, o.close, esc(ST.rightOf(right, firsts)), `<p>${esc(ST.ratingMove(D.rating, D.rating - start))}</p><p>${esc(ST.askEvery)}</p>`,
        `<button type="button" class="alt" id="hub">${esc(ST.done)}</button><button type="button" id="again">${esc(ST.another(10))}</button>`);
      $('#hub').onclick = () => go(o.close); $('#again').onclick = o.again;
      return;
    }
    const { it, replay } = q[i];
    swapAsk(it, {
      header: topbar(o.title, { sub: ST.rating(D.rating), cnt: `${i + 1} / ${q.length}`, pct: i / q.length * 100, close: o.close }), replay,
      onGraded: (ok, said) => { if (replay) return 0; firsts++; if (ok) right++; if (o.fz) fzAdd('miscount'); const d = swapGrade(it, ok, said); if (!ok && !repeated.has(it.id)) { repeated.add(it.id); q.push({ it, replay: true }); } return d; },
      onNext: () => { i++; next(); },
    });
  };
  next();
}
const signed = n => (n > 0 ? '+' + n : String(n));
// the swap, stepped on the board with one sentence a step: draws into el (the board is the global one)
function swapDemo(el, it, F) {
  const steps = swapSteps(F, it.me);
  return boardDemo(el, { start: it.fen, moves: steps.map(s => s.uci), me: it.me, notes: steps.map(s => s.text) });
}
// where each side stops and why, the better start, one sentence per flag
const swapRows = (it, F) => swapExplain(F, it.me, { fen: it.fen });
// after the answer: one word, one sentence; "Show me" opens the rows and steps the swap on the board
function swapAnswer(it, F, { state, msg, say, rows, onNext }) {
  bsSet(view, state, { msg, say, why: moreBox(`<div class="helpbox"><div id="sd"></div>${rows.map(t => `<p>${esc(t)}</p>`).join('')}</div>`), small: '', act: btns(['more', 'Show me', 'alt'], ['nx', esc(ST.next)]) });
  menuAdd(view, []);
  $('#nx').onclick = onNext;
  const draw = swapDemo($('#sd'), it, F);
  wireMore(view, true);
  const open = $('#more').onclick;
  $('#more').onclick = () => { open(); board.clearArrows(); draw(0); };
}
function swapAsk(it, { header, replay, onGraded, onNext }) {
  view.innerHTML = bsHtml(header);
  document.body.dataset.swap = it.id; if (window.__ct) window.__ct.asking = it;
  const F = swapFacts(it), me = it.me, sq = it.uci.slice(2, 4), sid = SID;
  if (!F) { onNext(); return; }
  board = new Board($('#b'), { fen: it.fen, orientation: me });
  board.arrow(it.uci.slice(0, 4), 'warning');
  if (replay) return swapPlayout(it, F, { onNext });
  let done = false, hinted = false;
  const back = async () => { await board.set(it.fen, false); if (sid !== SID) return; board.clearMarks(); board.clearArrows(); board.arrow(it.uci.slice(0, 4), 'warning'); };
  bsSet(view, 'ask', { prompt: ST.want(it.san), msg: '', why: `<p class="line soft">${esc(ST.askShort)}</p><div class="chips swapc" dir="ltr">${swapChips(it).map(n => `<button type="button" class="alt" data-n="${n}">${signed(n)}</button>`).join('')}</div>`, act: btns(['hintb', 'Hint', 'alt']) });
  menuAdd(view, [['howto', 'How to count']]);
  $('#howto').onclick = () => { $('#say').textContent = $('#say').textContent ? '' : ST.ask; };
  for (const b of view.querySelectorAll('button[data-n]')) b.onclick = () => choose(+b.dataset.n);
  // the first tap marks the pieces that can join, the second shows the answer: both count as a miss
  $('#hintb').onclick = () => {
    if (done) return;
    if (hinted) return choose(null);
    hinted = true; hintNext('Show the answer');
    const from = [...new Set(F.seq.slice(1).map(s => s.from))];
    for (const f of from.length ? from : [sq]) board.mark(f, 'hint');
    $('.bs #why .line').hidden = true;
    bsSet(view, 'ask', { prompt: '', say: '', msg: from.length ? 'The marked pieces can join. It counts as a miss.' : 'Look what can take back there. It counts as a miss.' });
  };
  async function choose(n) { // n: his count; null: he asked for the answer
    if (done) return; done = true;
    const right = n === it.net, ok = right && !hinted, said = n !== null && n > 0 && it.net < 0, rows = swapRows(it, F);
    if (ok) sfx.good(); else sfx.bad();
    board.clearMarks();
    if (ok && needsTakeKeep(it)) return takeKeep(rows); // a second question: take it, or keep the pieces (the engine's answer)
    onGraded(ok, said);
    if (!ok && !replay) rows.push(ST.comesBack);
    if (hinted) rows.unshift('With a hint it counts as a miss.');
    swapAnswer(it, F, { state: right ? 'right' : 'wrong', msg: right ? 'Right' : n === null ? 'Answer' : 'Not this', say: ST.end(it.net), rows, onNext });
    await back();
  }
  function takeKeep(rows) {
    bsSet(view, 'ask', { prompt: ST.takeKeepQ, msg: 'Right', say: '', why: '', act: btns(['keep', esc(ST.keepBtn), 'alt'], ['take', esc(ST.takeBtn)]) });
    $('#msg').className = 'msg ok';
    menuAdd(view, [['count', 'The count']]);
    $('#count').onclick = () => { $('#say').textContent = $('#say').textContent ? '' : ST.end(it.net); };
    const second = said2 => {
      const ok2 = said2 === takeKeepAnswer(it), K = it.keep, ex = [];
      if (K) { const bestSan = uciToSan(it.fen, K.best); ex.push(it.net === 0 ? ST.keepEven(K.wb, K.wa) : ST.keepAhead(K.wb, K.wa), ST.engineKeeps(bestSan)); } else ex.push(ST.takeFine(it.wb, it.wa));
      ok2 ? sfx.good() : sfx.bad();
      onGraded(ok2, false);
      swapAnswer(it, F, { state: ok2 ? 'right' : 'wrong', say: ex[0], rows: [...ex.slice(1), ...(ok2 ? [] : [ST.comesBack]), ST.end(it.net), ...rows], onNext });
    };
    $('#take').onclick = () => second('take'); $('#keep').onclick = () => second('keep');
    back();
  }
}
// the play-out of an item he got wrong: the board before the capture, he plays any capture on the square, the app answers or stops
function swapPlayout(it, F, { onNext }) {
  const me = it.me, sq = it.uci.slice(2, 4), sid = SID, st = playoutNew(it.fen, sq, F.bestStart.net);
  board.destroy(); board = new Board($('#b'), { fen: it.fen, orientation: me, onMove: uci => hePlays(uci) });
  const note = (msg, cls = '') => { $('#msg').className = 'msg ' + cls; $('#msg').textContent = msg; };
  bsSet(view, 'ask', { prompt: `Play the swap on ${sq} yourself.`, msg: '', act: btns(['stop', esc(ST.stopBtn), 'alt']) });
  menuAdd(view, [['howto', 'How it works']]);
  $('#howto').onclick = () => note(ST.playIntro(sq));
  board.enable(me);
  let busy = false;
  const finish = (lines = []) => {
    board.disable(); const ok = playoutRight(st);
    ok ? sfx.good() : sfx.bad();
    bsSet(view, ok ? 'right' : 'wrong', { say: ok ? ST.end(st.total) : ST.best(st.best), why: moreBox([ok ? ST.best(st.best) : ST.end(st.total), ...lines].map(t => `<p>${esc(t)}</p>`).join('')), act: btns(['more', 'Show me', 'alt'], ['nx', esc(ST.next)]) });
    wireMore(view, true); menuAdd(view, []); $('#nx').onclick = onNext;
  };
  $('#stop').onclick = () => { if (busy || st.over) return; playoutStop(st); finish(); };
  async function hePlays(uci) {
    if (busy || st.over) return;
    if (!playoutMoves(st).some(m => m.from + m.to === uci.slice(0, 4))) { // not a capture on the square: put it back
      note(`Take on ${sq}, or tap Stop.`, 'warn');
      await board.set(st.c.fen(), false); if (sid !== SID) return; board.enable(me); return;
    }
    busy = true; board.disable();
    const r = playoutPlay(st, uci);
    if (r.reply) {
      await new Promise(res => setTimeout(res, 350)); if (sid !== SID) return;
      await board.play(r.reply.uci); if (sid !== SID) return;
      note(ST.hisTake(r.reply.san));
    }
    busy = false;
    if (r.over) return finish([r.stopped ? ST.hisStop : ST.noCapture]);
    board.enable(me);
  }
}

/* the lesson "Count the swap": one block per idea, a worked example from his games (else the static set), then a question on a second one */
function swapExamples(pred, n, { role = null, budget = 600, key = null } = {}) {
  const P = swapPoolNow(), out = [], t0 = performance.now();
  for (const r of role ? [role] : ['trouble', 'fine']) for (const c of P[r]) {
    if (out.length >= n || performance.now() - t0 > budget) break;
    const it = swapBuilt(c, r); if (it && pred(it)) out.push(it);
  }
  if (out.length < n) for (const row of SWAP_ROWS || []) {
    if (out.length >= n) break; const it = staticItem(row); if (it && pred(it) && !out.some(x => x.id === it.id)) out.push(it);
  }
  void key; return out;
}
function swapShowStep(it, title, text, extra = []) {
  const F = swapFacts(it), st = swapSteps(F, it.me);
  return { t: 'show', fen: it.fen, me: it.me, title, arrows: [[it.uci.slice(0, 4), 'warning']],
    text: [...text, it.src === 'game' ? ST.exFrom : ST.exFromSet, ...st.map(s => s.text), ...swapRows(it, F), ...extra], moves: F.seq.slice(0, F.stopAt).map(s => s.san), notes: st.map(s => s.text) };
}
function swapCountStep(it, k, n) {
  const F = swapFacts(it), rows = [ST.end(it.net), ...swapSteps(F, it.me).map(s => s.text), ...swapRows(it, F)];
  return { t: 'pick', chips: true, fen: it.fen, me: it.me, flip: false, arrows: [[it.uci.slice(0, 4), 'warning']], title: ST.exTitle(k, n), q: ST.exAsk(it.san),
    options: swapChips(it).map(c => ({ t: signed(c), ok: c === it.net, why: [c === it.net ? ST.rightCount : ST.wrongCount, ...rows] })) };
}
function swapFindStep(it, F, k, n) {
  const san = uciToSan(it.fen, F.bestStart.uci), Fb = swapOf(it.fen, F.bestStart.uci); // the story is the best start's own swap
  return { t: 'find', fen: it.fen, me: it.me, title: ST.exTitle(k, n), text: [], ask: ST.exFind(it.uci.slice(2, 4)), accept: [san],
    why: [ST.betterStart(san, F.bestStart.net), ...swapSteps(Fb, it.me).map(x => x.text), ...swapExplain(Fb, it.me, { fen: it.fen })], hint: ST.exHint, hintSq: [it.uci.slice(2, 4)] };
}
const firstVal = (fen, uci) => { try { return VAL_P[new Chess(fen).get(uci.slice(0, 2)).type]; } catch (e) { return 99; } };
const VAL_P = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
// a "removing the defender" example from a puzzle (rating 1000 to 1500): he takes the piece that guards the target, then takes the target
function swapDefenderExample(used) {
  for (const p of PZ.themeList('capturingDefender').filter(x => x.rating >= 1000 && x.rating <= 1500 && !used.has(x.id))) {
    try {
      const c = new Chess(p.fen), setup = p.moves[0]; c.move({ from: setup.slice(0, 2), to: setup.slice(2, 4), promotion: setup[4] || 'q' });
      const P0 = c.fen(), me = c.turn(), [m1, rep, m2] = p.moves.slice(1); if (!m1 || !rep || !m2) continue;
      const sq1 = m1.slice(2, 4), sq2 = m2.slice(2, 4), G = c.get(sq1), X = c.get(sq2);
      if (!G || G.color === me || !X || X.color === me || !attacksFrom(c, sq1).includes(sq2)) continue;
      const F = swapOf(P0, m1); if (!F || F.net < 0) continue;
      const san1 = uciToSan(P0, m1), d = new Chess(P0); d.move({ from: m1.slice(0, 2), to: m1.slice(2, 4), promotion: m1[4] || 'q' });
      const repSan = uciToSan(d.fen(), rep); d.move({ from: rep.slice(0, 2), to: rep.slice(2, 4), promotion: rep[4] || 'q' });
      const y = d.get(sq2); if (!y || y.type !== X.type || y.color !== X.color) continue;
      const mv2 = d.move({ from: m2.slice(0, 2), to: m2.slice(2, 4), promotion: m2[4] || 'q' }); if (!mv2.captured || mv2.to !== sq2) continue;
      return { id: p.id, fen: P0, me, m1, san1, repSan, san2: mv2.san, sq2, F, line: [san1, repSan, mv2.san] };
    } catch (e) { /* not this one */ }
  }
  return null;
}
function swapCourse(L) {
  const steps = [], P = swapPoolNow(), has = !!S.games.length; void P; void has;
  const ideaShow = (n, title, text) => ({ t: 'show', title, text });
  // idea 1: three examples (the longest miscounts), the last one a better start
  const base = swapExamples(it => it.net < 0 && it.seqLen >= 3, 6, { role: 'trouble', budget: 900 }).sort((a, b) => b.seqLen - a.seqLen);
  const ex1 = base.slice(0, 2), cheap = swapExamples(it => { const F = swapFacts(it); return F && F.bestStart.net > F.net && firstVal(it.fen, F.bestStart.uci) < firstVal(it.fen, it.uci) && !ex1.some(x => x.id === it.id); }, 1, { budget: 700 });
  const t1 = [ST.idea1a, ST.idea1b, ST.idea1c, ST.idea1d];
  if (ex1[0]) {
    const n1 = 1 + (ex1[1] ? 1 : 0) + (cheap[0] ? 1 : 0);
    steps.push({ ...swapShowStep(ex1[0], ST.ideaTitle1, t1), title: ST.ideaTitle1 });
    if (ex1[1]) steps.push(swapCountStep(ex1[1], 2, n1));
    if (cheap[0]) steps.push(swapFindStep(cheap[0], swapFacts(cheap[0]), n1, n1));
  } else steps.push(ideaShow(1, ST.ideaTitle1, t1.slice(0, 3)));
  // ideas 2 and 3: an x-ray and a pin
  for (const [title, text, pred] of [[ST.ideaTitle2, [ST.idea2a, ST.idea2b], it => it.flags.xray && !it.flags.pin], [ST.ideaTitle3, [ST.idea3a, ST.idea3b], it => it.flags.pin]]) {
    const ex = swapExamples(pred, 2, { budget: 700 });
    if (ex[0]) { steps.push(swapShowStep(ex[0], title, text)); if (ex[1]) steps.push(swapCountStep(ex[1], 2, 2)); } else steps.push(ideaShow(0, title, text));
  }
  // idea 4: removing the defender, from puzzles
  { const used = new Set(), a = swapDefenderExample(used); if (a) used.add(a.id);
    const b = a ? swapDefenderExample(used) : null;
    if (a) {
      steps.push({ t: 'show', fen: a.fen, me: a.me, title: ST.ideaTitle4, arrows: [[a.m1, 'warning']], text: [ST.idea4a, ST.exFromSet, ST.defGuard(a.san1, a.sq2), ...swapSteps(a.F, a.me).map(s => s.text), ST.defThen(a.san2)], moves: a.line });
      if (b) steps.push({ t: 'find', fen: b.fen, me: b.me, title: ST.exTitle(2, 2), ask: ST.exFind(b.m1.slice(2, 4)), accept: [b.san1], why: [ST.defGuard(b.san1, b.sq2), ...swapSteps(b.F, b.me).map(s => s.text), ST.defThen(b.san2)], hint: ST.exHint, hintSq: [b.m1.slice(2, 4)] });
    } else steps.push(ideaShow(4, ST.ideaTitle4, [ST.idea4a]));
  }
  // idea 5: an even trade that gave up his edge (from his games: the chances before and after)
  { const tr = swapExamples(it => it.ek === 'trade' && it.keep, 6, { role: 'trouble', budget: 700 }).sort((a, b) => (b.wb - b.wa) - (a.wb - a.wa)).slice(0, 2);
    if (tr[0]) {
      steps.push(swapShowStep(tr[0], ST.ideaTitle5, [ST.idea5a], [ST.exTradeWhy(tr[0].wb, tr[0].wa)]));
      if (tr[1]) steps.push({ t: 'pick', fen: tr[1].fen, me: tr[1].me, arrows: [[tr[1].uci.slice(0, 4), 'warning']], title: ST.exTitle(2, 2), q: ST.exTradeAsk,
        options: [{ t: ST.exTradeKeep, ok: true, why: [ST.exTradeWhy(tr[1].wb, tr[1].wa)] }, { t: ST.exTradeTake, ok: false, why: [ST.exTradeWhy(tr[1].wb, tr[1].wa)] }] });
    } else steps.push(ideaShow(5, ST.ideaTitle5, [ST.idea5a]));
  }
  const q = (qq, a, b, c, aw, bw, cw) => ({ t: 'pick', q: qq, options: [{ t: a, ok: true, why: aw }, { t: b, ok: false, why: bw }, { t: c, ok: false, why: cw }] });
  steps.push(q(ST.q1, ST.q1a, ST.q1b, ST.q1c, ST.q1a_why, ST.q1b_why, ST.q1c_why));
  steps.push(q(ST.q2, ST.q2a, ST.q2b, ST.q2c, ST.q2a_why, ST.q2b_why, ST.q2c_why));
  steps.push(q(ST.q3, ST.q3a, ST.q3b, ST.q3c, ST.q3a_why, ST.q3b_why, ST.q3c_why));
  steps.push({ t: 'sum', points: [ST.sum1, ST.sum2, ST.sum3, ST.sum4] });
  return { ...L, steps };
}

/* ---- Part 3, module 3: finishing a won game, Step A (docs/specs/2026-12-16-converting.md) ---- */
// Drill D "Punish his mistake" (deck kind pun), the lesson "Finishing a won game", the hold goal. Items come from js/conv.js, texts from js/convtext.js.
// Which answers count comes from one cached MultiPV of the position before his move: data/conv-ok.json (his seed games), else one live search (S.meta.convOk).
const punState = () => {
  const C = S.meta.convDrill && typeof S.meta.convDrill === 'object' ? S.meta.convDrill : (S.meta.convDrill = {});
  const D = C.pun && typeof C.pun === 'object' ? C.pun : (C.pun = {});
  if (!Number.isFinite(D.rating)) D.rating = 1400; if (!Number.isFinite(D.games)) D.games = 0; if (!Number.isFinite(D.right)) D.right = 0;
  return D;
};
let CONV_OK = null;   // data/conv-ok.json: { games, items: { id: { top, lines, t? } } }
let convOkP = null; // the one request for the file (the start asks for it early, then waits for it before the first screen)
async function ensureConvOk() {
  if (!CONV_OK) await (convOkP ||= (async () => { let j = null; try { j = await (await fetch('data/conv-ok.json')).json(); } catch (e) { j = null; } if (!CONV_OK) { CONV_OK = j && j.items ? j : { games: [], items: {} }; CONV_OK.cov = new Set(CONV_OK.games); } })());
  return CONV_OK;
}
const convBad = () => (Array.isArray(S.meta.convBad) ? S.meta.convBad : (S.meta.convBad = []));
// the cached record of an item: { top, lines: [{ uci, win, pv? }] } or null
function convRecSync(it) {
  const f = CONV_OK && CONV_OK.items[it.id]; if (f) return f;
  const m = S.meta.convOk && S.meta.convOk[it.id];
  return m ? { top: m[0], lines: m[1].map(([uci, win], i) => (i ? { uci, win } : { uci, win, pv: String(m[2] || uci).split(' ') })) } : null;
}
// an item of a game the file has seen but did not write was dropped by the verification; any other item is checked live, once
const convKnown = it => servedByDrill(it, { file: CONV_OK, bad: convBad(), hasRec: !!convRecSync(it) });
const convPending = new Map();
// one live MultiPV of the position before his move -> the record, or null when the item fails the rules (then it is remembered in S.meta.convBad)
async function convLive(it, g) {
  const fen = fensOf(g)[it.ply], me = g.color;
  const res = await (window.__ct && window.__ct.convSearchFn ? window.__ct.convSearchFn(fen) : engine.search(fen, { nodes: Math.max(700000, Math.min(engine.budget('deep'), Math.round((engine.speed() || 300000) * 4))), multipv: 6 })); // about 4 s at this device's measured speed (floor 700000 nodes): the limit below is 8 s
  if (!res || !res.l || !res.l.length || !res.l[0].pv || !res.l[0].pv.length) return null;
  const lines = res.l.map(l => ({ uci: l.pv[0], win: Math.round(winFor(l, me) * 10) / 10 }));
  lines[0].pv = res.l[0].pv.slice(0, 8);
  const rec = { top: lines[0].win, lines }, after = g.ev[it.ply + 1];
  const ok = recordOk(it, rec, { legalN: legalCount(fen), mineWin: after && after.l.length ? winFor(after.l[0], me) : null });
  if (!ok.ok) { // a ~4 s search can fail an item the depth-22 file would keep: only the second failed check blacklists it
    const F = S.meta.convFail || (S.meta.convFail = {}); F[it.id] = (F[it.id] || 0) + 1;
    if (F[it.id] >= 2) { const L = convBad(); if (!L.includes(it.id)) { L.push(it.id); if (L.length > 600) L.shift(); } delete F[it.id]; }
    saveMeta(); return null;
  }
  const M = S.meta.convOk || (S.meta.convOk = {});
  M[it.id] = [rec.top, lines.map(l => [l.uci, l.win]), lines[0].pv.join(' ')];
  const ks = Object.keys(M); if (ks.length > 400) for (const k of ks.slice(0, ks.length - 400)) delete M[k];
  saveMeta();
  return rec;
}
// the record with a time limit (8 s): null when it fails the rules, 'timeout' when the engine is too slow (the item is skipped now and not recorded)
function convRec(it, g) {
  const have = convRecSync(it); if (have) return Promise.resolve(have);
  if (convBad().includes(it.id)) return Promise.resolve(null);
  if (!convPending.has(it.id)) convPending.set(it.id, convLive(it, g).catch(() => 'error').finally(() => convPending.delete(it.id)));
  const p = convPending.get(it.id), lim = (window.__ct && window.__ct.convTimeout) || 8000;
  return Promise.race([p, new Promise(r => setTimeout(() => r('timeout'), lim))]).then(r => (r === 'error' ? 'timeout' : r));
}
// start the next item's search while the previous explanation is on screen
const convWarm = it => { if (it && !convRecSync(it) && !convBad().includes(it.id)) { const g = S.byId[it.gameId]; if (g) convRec(it, g); } };

let punCache = null;
function convPoolNow() {
  const key = S.games.length + ':' + (S.games[0] ? S.games[0].id : '') + ':' + S.games.reduce((a, g) => a + ((S.cls[g.id] || {}).events || []).length, 0) + ':' + (CONV_OK ? 1 : 0) + ':' + (S.thrVer || 0);
  if (punCache && punCache.key === key) return punCache;
  const eventsOf = g => (S.cls[g.id] || {}).events || [];
  const punish = punishPool(S.games, eventsOf).filter(convKnown).filter(it => { const g = S.byId[it.gameId], e = eventsOf(g).find(x => x.ply === it.ply); return S.deck[it.id] || !e || ownerNow(g, e) === 'pun'; });
  // controls: the written ones of the file (known by id), and the candidates of games the file has not seen (built one by one when needed)
  const byTempt = { t: [], p: [] }, open = [];
  let nFile = 0;
  if (CONV_OK) for (const [id, r] of Object.entries(CONV_OK.items)) {
    const g = S.byId[idGame(id)]; if (!g || !S.cls[g.id]) continue;
    const ply = +id.slice(id.lastIndexOf('-') + 1); if (S.cls[g.id].events.some(e => e.ply === ply)) continue;
    (r.t ? byTempt.t : byTempt.p).push({ id, g, ply }); nFile++;
  }
  for (const c of controlCandidates(S.games.filter(g => !(CONV_OK && CONV_OK.cov.has(g.id))), eventsOf)) open.push({ ...c, id: convId(c.g.id, c.ply) });
  punCache = { key, punish, byTempt, open, built: new Map() };
  const size = punish.length + nFile + open.length; if (S.meta.punPoolN !== size) { S.meta.punPoolN = size; saveMeta(); }
  return punCache;
}
// the control item of a candidate, built when first needed
const convCtl = c => { const P = convPoolNow(); if (!P.built.has(c.id)) P.built.set(c.id, controlItem(c.g, c.ply)); return P.built.get(c.id); };
const punDueCount = () => punDue().length;
const convLessonOpen = () => !!S.games.length && !S.deck['l-finish'];
// four new a day, only after the lesson, while unseen items remain
function punNewCount() {
  if (!S.games.length || !S.deck['l-finish'] || daily().punNew) return 0;
  const c = S.meta.punPoolN, seen = Object.values(S.deck).filter(x => x.kind === 'pun').length;
  return c == null ? 4 : Math.max(0, Math.min(4, c - seen));
}
function punDue() {
  const out = [];
  for (const d of dueItems('pun')) { const g = S.byId[d.gameId]; if (!g || !S.cls[g.id]) continue; const it = convItemAt(g, S.cls[g.id].events, d.ply); if (it && convKnown(it)) out.push(it); }
  return out;
}
// up to n items: the due ones first, then new ones, 2 punish : 1 control (what exists, no padding); onlyPunish for the weak-spot session
function punPick(n, { newOnly = false, onlyPunish = false } = {}) {
  const due = newOnly || onlyPunish ? [] : punDue().slice(0, n), taken = new Set(due.map(x => x.id)), need = n - due.length;
  if (need <= 0) return due;
  const P = convPoolNow(), fresh = id => !S.deck[id] && !taken.has(id) && !convBad().includes(id);
  const pools = { punish: shuffle(P.punish.filter(x => fresh(x.id))), controlT: [], controlP: [] };
  if (!onlyPunish) {
    const want = Math.ceil(need / 3) + 1;
    for (const kind of ['t', 'p']) { // the file's written controls first
      const out = pools[kind === 't' ? 'controlT' : 'controlP'];
      for (const c of shuffle(P.byTempt[kind].filter(x => fresh(x.id)))) { if (out.length >= want) break; const it = convCtl(c); if (it && !!it.tempt === (kind === 't')) out.push(it); }
    }
    let tries = 0; // then the candidates of games the file has not seen (built until there are enough of both kinds)
    for (const c of shuffle(P.open.filter(x => fresh(x.id)))) {
      if (tries++ > 60 || (pools.controlT.length >= want && pools.controlP.length >= want)) break;
      const it = convCtl(c); if (it) (it.tempt ? pools.controlT : pools.controlP).push(it);
    }
  }
  return [...due, ...pickConv(pools, need, { taken })];
}
// grade one answer: the deck item (ladder), the drill rating (the first time an item is seen) and the day's count. -> rating change
function punGrade(it, ok, saidNothingOnPunish) {
  const D = punState(), had = S.deck[it.id];
  const item = had || { id: it.id, kind: 'pun', gameId: it.gameId, ply: it.ply, due: localDate(), step: -1, reps: 0, lapses: 0 };
  S.deck[it.id] = item; grade(item, ok);
  let delta = 0;
  if (!had) { const r0 = D.rating; D.rating = drillRate(D.rating, D.games, convRating(it), ok, saidNothingOnPunish ? 1.5 : 1); D.games++; if (ok) D.right++; delta = D.rating - r0; }
  if (ok) addXP(6, 'punish his mistake');
  const dl = daily(); dl.pun = (dl.pun || 0) + 1; saveMeta();
  return delta;
}
const PUN_AT = 'pun2'; // what a kept session looks like: [the position, asked again?] each
async function vPunDrill(mode) {
  setTab('train'); if (!location.hash.startsWith('#pundrill')) enterSession();
  const h0 = location.hash, sid0 = SID;
  await ensureConvOk(); if (location.hash !== h0 || SID !== sid0) return;
  const cap = mode === 'due' || mode === 'new' ? planTake(mode === 'new' ? 'punnew' : 'pun') : null;
  // a kept session can point at a game that ships with the app: after a reload it may not be read yet, and starting over would lose the session
  if (AT.load('pun:' + location.hash, PUN_AT) && seedUrl() && !S.seedCount) { await loadSeed().catch(() => {}); if (location.hash !== h0 || SID !== sid0) return; }
  const at = punKept(), o = { title: CT.drillD, close: mode === 'fz' ? 'today' : 'tr-mine', fz: mode === 'fz', newMode: mode === 'new', again: () => vPunDrill() };
  if (at) return punRun({ ...o, list: at.q.map(x => x.it), at });
  const list = mode === 'due' ? punDue().slice(0, cap ? cap.n : 10) : mode === 'fz' ? punPick(5, { onlyPunish: true }) : punPick(cap ? cap.n : mode === 'new' ? 4 : 6, { newOnly: mode === 'new' });
  if (!list.length) {
    view.innerHTML = `${topbar(CT.drillD, { close: 'tr-mine' })}<section class="hero" style="margin-top:12px"><h2>${esc(S.games.length ? CT.drillD : CT.nothingYet)}</h2><p>${esc(S.games.length ? CT.noneLeft : CT.needGames)}</p></section>`;
    return;
  }
  punRun({ ...o, list });
}
// the session a reload cut (js/resume.js): the same positions in the same order. The positions themselves are kept, not found again: the games are
// classified again in the background after a start, and one position that no longer came out the same threw the whole session away. null when a
// game is not here
function punKept() {
  const at = AT.load('pun:' + location.hash, PUN_AT); if (!at) return null;
  const q = at.q.map(([it, replay]) => ({ it, replay }));
  return q.every(({ it }) => S.byId[it.gameId]) ? { ...at, q } : null;
}
// one session of drill D: the items, then each one he got wrong again (as an ordinary question, counted once for the rating)
function punRun(o) {
  const D = punState(), at = o.at, q = at ? at.q : o.list.map(it => ({ it, replay: false })), start = at ? at.start : D.rating, repeated = new Set(at ? at.repeated : []);
  let i = at ? at.step : 0, right = at ? at.right : 0, firsts = at ? at.firsts : 0;
  const flow = 'pun:' + location.hash, before = firsts, keep = step => AT.save(flow, PUN_AT, step, { q: q.map(x => [x.it, x.replay]), start, right, firsts, repeated: [...repeated] });
  paceStart('pun', o.list.length - before); paceCount(() => firsts - before);   // the pace sample is of what is asked now
  const next = async () => {
    cleanup();
    if (i >= q.length) {
      AT.clear(flow);
      if (!firsts && o.list.length) { // every live check timed out: nothing was asked, so no "0 of 0 right" and the waiting does not count as training time
        PACE = null;
        resultScreen(o.title, o.close, esc(CT.noCheckH), `<p>${esc(CT.noCheck)}</p>`, `<button type="button" class="alt" id="hub">${esc(CT.done)}</button><button type="button" id="again">${esc(CT.another(6))}</button>`);
        $('#hub').onclick = () => go(o.close); $('#again').onclick = o.again;
        return;
      }
      paceStop(firsts - before);
      // inside Today's plan the end has one button, Next in plan: Done and Another 6 wait in the menu
      resultScreen(o.title, o.close, esc(CT.rightOf(right, firsts)), `<p>${esc(CT.ratingMove(D.rating, D.rating - start))}</p><p>${esc(CT.askEvery)}</p>`,
        S.fromPlan ? '' : `<button type="button" class="alt" id="hub">${esc(CT.done)}</button><button type="button" id="again">${esc(CT.another(6))}</button>`);
      if (S.fromPlan) menuAdd(view, [['hub', esc(CT.done)], ['again', esc(CT.another(6))]]);
      $('#hub').onclick = () => go(o.close); $('#again').onclick = o.again;
      return;
    }
    const { it, replay } = q[i], g = S.byId[it.gameId], sid1 = SID;
    keep(i);
    const header = topbar(o.title, { sub: CT.rating(D.rating), cnt: `${i + 1} / ${q.length}`, pct: i / q.length * 100, close: o.close });
    let rec = convRecSync(it);
    if (!rec) { // a game the file has not seen: one live search, with a time limit
      puzzleLayout(header); document.body.dataset.pun = it.id;
      board = new Board($('#b'), { fen: fensOf(g)[it.ply], orientation: g.color }); board.lastMove(it.opp);
      $('#msg').className = 'msg'; $('#msg').textContent = CT.checking; $('#prompt').textContent = CT.checkingSub;
      rec = await convRec(it, g); if (sid1 !== SID) return;
      if (!rec || rec === 'timeout') { if (rec === 'timeout') { $('#msg').textContent = CT.skipped; await new Promise(r => setTimeout(r, 900)); if (sid1 !== SID) return; } q.splice(i, 1); return next(); }
    }
    punAsk(it, g, rec, {
      header, replay,
      // answered: a reload from here on opens the next one, so nothing is graded or counted twice
      onGraded: (ok, said) => { if (replay) { keep(i + 1); return 0; } if (o.newMode && !daily().punNew) { daily().punNew = true; saveMeta(); } firsts++; if (ok) right++; if (o.fz) fzAdd('punish'); const d = punGrade(it, ok, said && it.kind === 'punish'); if (!ok && !repeated.has(it.id)) { repeated.add(it.id); q.push({ it, replay: true }); } keep(i + 1); return d; },
      onShown: () => convWarm((q[i + 1] || {}).it),
      onNext: () => { i++; next(); },
    });
  };
  next();
}
// the fixed-set sentences about the best move (js/facts.js punSay): loose, capture or check, what it saves or attacks, what the line wins; `line` is
// the stored line, or that line searched further (punAsk), so its win is on the board
function punWhy(it, g, rec, line = null) {
  const fen = fensOf(g)[it.ply], best = rec.lines[0], pv = line || (best.pv && best.pv.length ? best.pv : [best.uci]), lo = it.loose;
  const W = punSay(CT, fen, it, pv, lo ? (looseFree(lo) ? CT.looseFree : CT.looseHalf)(lo.piece, lo.square, lo.san, lo.net) : null);
  const N = convNumbers(g, it, rec);
  if (N.after != null && N.before - N.after >= 8) W.rows.push(CT.yourMove(it.san, N.before, N.after));
  return W;
}
// one question: the board shows the position before his move, the opponent's last move as an arrow
function punAsk(it, g, rec, { header, replay, onGraded, onShown, onNext }) {
  puzzleLayout(header);
  document.body.dataset.pun = it.id; if (window.__ct) window.__ct.asking = it;
  const fens = fensOf(g), fen = fens[it.ply], me = g.color, sid = SID, lines = rec.lines;
  board = new Board($('#b'), { fen, orientation: me, onMove: uci => answer(uci) });
  board.lastMove(it.opp); board.arrow(it.opp, 'warning');
  $('#prompt').textContent = CT.want(it.oppSan);
  $('#msg').className = 'msg'; $('#msg').textContent = '';
  $('#act').innerHTML = `<button type="button" class="alt" id="nothing">${esc(CT.nothingBtn)}</button>`;
  board.enable(me);
  let done = false;
  // the stored line is searched on while he thinks, so the line shown can reach its win; a search that is late is not waited for
  const stored = lines[0].pv && lines[0].pv.length ? lines[0].pv : [lines[0].uci];
  const longer = extendLine(fen, stored, f => engine.search(f, { nodes: 200000 })).catch(() => stored);
  $('#nothing').onclick = () => finish(it.kind === 'control', true, null);
  const answer = uci => finish(it.kind === 'punish' ? judgeMove(lines, uci) : !(it.tempt && uci.slice(0, 4) === it.tempt.slice(0, 4)) && judgeMove(lines, uci), false, uci);
  async function finish(ok, saidNothing, uci) {
    if (done) return; done = true; board.disable();
    onGraded(ok, saidNothing); ok ? sfx.good() : sfx.bad();
    const mv = uci ? (() => { try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }).san; } catch (e) { return uci; } })() : null;
    const long = await Promise.race([longer, new Promise(r => setTimeout(() => r(stored), 1500))]); if (sid !== SID) return;
    const W = punWhy(it, g, rec, long), bestUci = lines[0].uci, bestSan = W.san, rows = [];
    let msg, demo = null;
    if (it.kind === 'punish') {
      const same4 = uci && uci.slice(0, 4) === bestUci.slice(0, 4);
      msg = ok ? (same4 ? CT.rightPunish(mv) : CT.rightOther(mv)) : W.lead; // after a miss: the most concrete line (what he left loose, what the move does, else the move)
      if (ok && !same4) rows.push(CT.bestWas(bestSan));
      rows.push(...W.rows.filter((r, k) => r !== msg && (k > 0 || !ok))); demo = { start: fen, moves: W.pv }; // ("The punishment: X." once, after a miss)
    } else {
      const N = convNumbers(g, it, rec), tempting = !!it.tempt, tSan = tempting ? uciToSan(fen, it.tempt) : null, tookTempt = tempting && uci && uci.slice(0, 4) === it.tempt.slice(0, 4);
      msg = ok ? (saidNothing ? CT.rightNothing : CT.rightSound(mv)) : (tookTempt ? CT.wrongTempt(mv) : CT.wrongWeak(mv));
      const pw = g.ev[it.ply - 1] && g.ev[it.ply - 1].l.length ? Math.round(winFor(g.ev[it.ply - 1].l[0], me)) : null;
      if (ok && saidNothing && pw != null) rows.push(CT.notMistake(pw, Math.round(rec.top)));
      if (tempting && (saidNothing || tookTempt)) {
        const S1 = swapOf(fen, it.tempt);
        rows.push(CT.temptHead(tSan));
        if (S1) { const st = swapSteps(S1, me); rows.push(...st.map(s => s.text)); demo = { start: fen, moves: st.map(s => s.uci), notes: st.map(s => s.text) }; }
        if (N.tempt) rows.push((N.tempt.exact ? CT.temptCost : CT.temptCostLow)(tSan, Math.round(N.top), N.tempt.win));
      } else if (!ok) { const m = lines.find(l => l.uci.slice(0, 4) === (uci || '').slice(0, 4)); if (m) rows.push(CT.yourMoveNow(mv, Math.round(N.top), Math.round(m.win))); }
      if (!ok) rows.push(CT.bestHere(bestSan));
      if (!demo && !ok) demo = { start: fen, moves: W.pv };
    }
    if (!ok && !replay) rows.push(CT.comesBack);
    bsSet(view, ok ? 'right' : 'wrong', { say: msg });
    const more = rows.length || demo;
    $('#why').innerHTML = more ? moreBox(`<div class="helpbox ${ok ? '' : 'warn'}">${demo ? '<div id="sd"></div>' : ''}${rows.map(t => `<p>${esc(t)}</p>`).join('')}</div>`) : '';
    await board.set(fen, false); if (sid !== SID) return; board.lastMove(it.opp);
    if (demo) boardDemo($('#sd'), { ...demo, me, firstLast: it.opp })(0);
    $('#act').innerHTML = btns(more && ['more', 'Show me', 'alt'], ['nx', esc(CT.next)]); $('#nx').onclick = onNext; wireMore(view, true);
    showBelowBoard($('#msg')); if (onShown) onShown();
    if (ok) return;
    // a miss: why, under the word, when the engine has looked. A punishment missed: what his move loses, else what the punishment does.
    // A quiet position got wrong: what is wrong with his move.
    const nx = $('#nx'), say = t => { if (t && sid === SID && nx.isConnected) $('#why').insertAdjacentHTML('afterbegin', `<p class="lead">${esc(t)}</p>`); };
    if (it.kind !== 'punish') { if (uci) whyWrong(fen, uci, me).then(say); return; }
    const does = it.loose || W.told ? '' : moveSay(fen, bestUci, true);
    if (uci) whyNotMove(fen, uci, me).catch(() => '').then(t => say(t || does)); else say(does);
  }
}
// the lesson "Finishing a won game": the steps come from data/conv-lesson.json (tools/make_conv_lesson.py)
async function finishCourse(L) {
  let data = { examples: [], simplify: [] }; try { data = await (await fetch('data/conv-lesson.json')).json(); } catch (e) { /* the lesson then has the ideas and questions only */ }
  return { ...L, steps: convLessonSteps(data, { simplifyHint: CONCEPT_HINT.simplify }) };
}

/* ---- the opening explorer panel (js/explorer.js): what people play from this position; loaded the first time a panel is on screen ---- */
// el: the container; o: { fen, onPlay(san), mark, markLabel, markSays }. The module and the shards are fetched only when a panel is drawn and visible.
function explorerAt(el, o) { if (el) import('./explorer.js').then(M => M.explorerPanel(el, { rating: myLevel(), tr: trNow, esc, lang: getLang(), ...o })).catch(() => {}); }
const sanToUci = (fen, san) => { try { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion || ''); } catch (e) { return null; } };

/* ---- analysis board with a coach ---- */
function vAnalysis() {
  const start = S.analysisFen || new Chess().fen(), startLast = S.analysisLast || null, color = S.analysisColor || 'w', back = S.analysisBack || 'train', moves = S.analysisMoves, ply = S.analysisPly, src = S.analysisSrc;
  S.analysisFen = null; S.analysisColor = null; S.analysisBack = null; S.analysisLast = null; S.analysisMoves = null; S.analysisPly = null; S.analysisSrc = null;
  const sid = SID;
  anaBoard(view, { start, startLast, color, back, moves, ply, src, alive: () => sid === SID });
}
// The analysis board in root: the #analysis page (root = #view, its board the app's `board`), or over a screen ("Analyze from here": root = #anaview,
// own: its own board and badge observer, so the screen's board stays as it is). alive(): it is still on screen. -> a function that takes it down (own).
function anaBoard(root, { start, startLast = null, color = 'w', back = 'train', moves: am = null, ply: ap = null, src = null, alive, own = false }) {
  const $ = q => root.querySelector(q);
  let bd = null, ro = null; const setBd = b => { bd = b; b.free = true; if (!own) board = b; }; // (free: the board takes a move any time, so Enter is Back to the game from a variation)
  // The moves are a tree (js/rvlines.js, as the review's lines): the main line (the game handed over, else the first line he plays) and the variations
  // under the main move they replace. Every move is one entry { fen, uci, san, over, prev, k } shared by all the paths through it, so its label and
  // coach are made once. `line` is the path shown (the root, the main line up to the branch point, the variation), `cur` the position on it, `sel` the variation.
  let R = { fen: start, uci: startLast, san: null, k: 0, prev: null }, main = [], rec = { vars: [], seq: 0 }, free = true, sel = null;
  let cur = 0, orient = color, token = 0;
  const pathOf = v => [R, ...main.slice(0, v ? v.at : main.length), ...(v ? v.moves : [])];
  const link = v => v.moves.forEach((m, i) => { m.prev = i ? v.moves[i - 1] : v.at ? main[v.at - 1] : R; m.k = v.at + i + 1; });
  const inVar = () => !!sel && cur > sel.at; // on the variation's own moves (at the branch point he is on the main line)
  let line = [R];
  { // a whole game handed over (openAnalysis ... { moves, ply }): its moves from the start are the main line, the board opens at that ply; its variations are kept for the session
    if (Array.isArray(am) && am.length) {
      const key = 'ana:' + start + ':' + am.join(','), kept = RVL.recOf(key);
      if (kept.main && kept.R) { rec = kept; R = kept.R; main = kept.main; }
      else {
        const c = new Chess(start); let prev = R;
        for (const u of am) { let mv; try { mv = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { break; } prev = { fen: c.fen(), uci: mv.lan, san: mv.san, over: c.isGameOver(), prev, k: prev.k + 1 }; main.push(prev); }
        if (main.length) { rec = kept; rec.R = R; rec.main = main; }
      }
      free = !main.length; line = pathOf(null);
      cur = Math.max(0, Math.min(line.length - 1, ap == null ? line.length - 1 : ap));
    }
  }
  let showAll = DESKQ.matches; // a computer shows the engine's three lines at once (the panel beside the board has the room)
  const cache = {}, done = {}, quickOf = {}; // the search of each position (a promise), its result, and the quick search's move there (labels)
  loadOpenings(); // the book for the Book label: loaded in a moment; a move labelled before that is not Book
  if (!own && rvRO) { rvRO.disconnect(); rvRO = null; }
  root.innerHTML = `${topbar('Analysis board', { sub: 'Move pieces for both sides', close: back })}
    <div class="boardwrap"><div class="board" id="b" style="position:relative"></div></div>
    <section class="panel">
      <div class="evalrow" id="evrow"><div class="evalbar" role="img" aria-label="White's winning chances"><i id="evw"></i></div><b id="evt" style="font-size:calc(14px*var(--desk-scale,1))">…</b></div>
      ${PHONEQ.matches ? '' : '<div id="opening"></div>'}<div id="coach"></div>
      <div id="rv-graph" class="rvgraph small" role="img" aria-label="White's winning chances" hidden></div>
      <div class="moves" id="mv" style="margin-top:10px"></div><p class="note" id="mvempty" style="margin-top:10px"></p><p class="note rvhint" id="vhint" hidden>${LT.tryVar}</p>
      ${PHONEQ.matches ? '' : '<div id="expl" class="explwrap"></div>'}
      <h3 id="lh" style="margin:12px 0 6px;font-size:calc(15px*var(--desk-scale,1));color:var(--soft)">Engine's best move <button type="button" class="ghost" id="morel" style="min-height:32px;padding:0 10px;font-size:calc(13px*var(--desk-scale,1))">${DESKQ.matches ? 'Show one line' : 'Show 3 lines'}</button></h3><div class="list" id="lines"></div>
      <div id="pos" style="margin-top:12px"></div>
      ${PHONEQ.matches ? '<div id="alower"><div id="opening"></div><div id="expl" class="explwrap"></div></div>' : ''}
    </section>
    <div class="actions" id="aact"><button type="button" class="alt" id="aprev" aria-label="Back">◀</button><button type="button" class="alt" id="anext" aria-label="Forward">▶</button><button type="button" id="aback" data-key="enter" data-esc hidden>Back to the game</button><button type="button" class="alt" id="aflip">Flip</button><button type="button" class="alt" id="apos">Set up position</button></div>`;
  setBd(new Board($('#b'), { fen: start, orientation: orient, onMove: uci => moved(uci), noFlip: true }));
  keepTall($('#coach')); keepTall($('#alower')); // (the coach and the opening panel with the explorer only grow while this board is open)
  // on a computer the ◀ ▶ Flip Position row sits right under the eval bar, above the boxes that change height with each move, so it never moves while he steps (Or, 2026-12-19)
  if (DESKQ.matches) { const act = $('#aact'), ev = $('#evrow'); if (act && ev) { act.classList.add('anatop'); ev.after(act); } }
  const evSide = () => { const e = $('.evalbar'); if (e) e.classList.toggle('bdown', orient === 'b'); }; evSide(); // White's part on White's side of the board
  bd.enable(null);
  // the badge layer of the game review, over the board
  const ensureLayer = () => { const el = $('#b'); if (el && !el.querySelector('.rvlayer')) { const l = document.createElement('div'); l.className = 'rvlayer'; el.appendChild(l); } };
  ensureLayer(); ro = new ResizeObserver(() => setTimeout(() => { if (alive()) paintMark(); }, 0)); ro.observe($('#b')); if (!own) rvRO = ro; // (after the board's own deferred redraw)
  // every position: the games' depth class (engine.budget('quick')), 3 lines, kept per position; never below the 120k this board always used
  const NODES = () => Math.max(120000, engine.budget('quick'));
  const owner = {}; // its searches are dropped when it closes (never the screen's own) and when the Engine switch goes off
  // the options (the ⚙ sheet): a pref each, all on unless he turned one off; the engine off means nothing is searched, so nothing that comes from a search shows
  const engOn = () => PREF.anaEngine !== false, evOn = () => engOn() && PREF.anaEval !== false, lnOn = () => engOn() && PREF.anaLines !== false, arOn = () => engOn() && PREF.anaArrow !== false, fbOn = () => engOn() && PREF.anaFeedback !== false;
  const search = (fen, front = false) => (!alive() || !engOn() ? Promise.resolve({ b: null, l: [] }) : cache[fen] || (cache[fen] = engine.search(fen, { nodes: NODES(), multipv: 3, owner, front }).then(r => { if (!r.l.length) delete cache[fen]; else done[fen] = r; return r; }, e => { delete cache[fen]; throw e; }))); // (gone: no more searches, its move labels stop)
  const paintMoves = () => {
    const f0 = R.fen.split(' '), st = f0[1], n0 = Math.max(1, parseInt(f0[5], 10) || 1), N = main.length; // the position's own move number
    const after = new Set(rec.vars.map(v => Math.min(v.at + 1, N))); // the main moves a variation follows: Black's move after it carries its number again
    $('#mv').innerHTML = main.map((h, i) => {
      const ply = st === 'w' ? i : i + 1, l = fbOn() && h.lab && h.lab.label, here = cur === i + 1 && !inVar();
      const vs = rec.vars.filter(v => Math.min(v.at + 1, N) === i + 1).map(v => RVL.blockHtml(v, { cur: sel === v && cur > v.at ? cur - v.at : 0, fen0: (v.at ? main[v.at - 1] : R).fen, icon: (lb, key) => lbIconH(lb, 'sm', key), del: trNow(LT.delVar), group: trNow(LT.variation), labels: fbOn() })).join('');
      return `<button type="button" data-i="${i + 1}" class="${here ? 'cur' : ''} ${l ? 'l-' + l : ''}">${ply % 2 === 0 ? `${n0 + Math.floor(ply / 2)}. ` : i === 0 || after.has(i) ? `${n0 + Math.floor(ply / 2)}... ` : ''}${esc(h.san)}${l ? lbIconH(l, 'sm', ply) : ''}</button>${vs}`;
    }).join('');
    $('#mv').classList.toggle('rvhas', rec.vars.length > 0); $('#mvempty').hidden = main.length > 0; // outside .moves: the move list is never translated, this sentence is
    $('#vhint').hidden = !main.length || rec.vars.length > 0;
    const bk = $('#aback'), on = inVar(); bk.hidden = !on; $('#aact').classList.toggle('invar', on); bk.textContent = free ? LT.backMain : 'Back to the game';
    const c = $('#mv .cur'); if (c) $('#mv').scrollTo({ left: c.offsetLeft - 80, top: c.offsetTop - 60 });
  };
  // the opening panel: the moves from the start (or from the position he set up) up to the one shown
  function paintOpening() {
    const el = $('#opening'); if (!el) return;
    const init = line[0].fen.startsWith(new Chess().fen().split(' ').slice(0, 3).join(' '));
    openingPanel(el, { moves: line.slice(1, cur + 1).map(x => x.san), startFen: init ? undefined : line[0].fen, color: orient, leftColor: orient, fen: line[cur].fen }); // out of book only for the side he looks from, and only where a tree of that side has the position
  }
  loadOpenings().then(() => { if (alive()) paintOpening(); });
  // what people play here: tapping a move plays it on this board
  const exOn = () => PREF.anaExplorer !== false; // the ⚙ option "Opening explorer": off hides the panel at once (and nothing is fetched)
  const paintExpl = () => { const el = $('#expl'); if (el) el.style.display = exOn() ? '' : 'none'; if (exOn()) explorerAt(el, { fen: line[cur].fen, onPlay: san => { const u = sanToUci(line[cur].fen, san); if (u) { play(u); expFromTop(el); } }  }); };
  // a move tapped far down the list: on a phone the new position's most played moves would be behind the board, so the panel is shown from its top
  const expFromTop = el => {
    const bw = root.querySelector('.boardwrap'); if (!bw) return;
    const r = el.getBoundingClientRect(), b = bw.getBoundingClientRect();
    if (r.left >= b.right - 1 || r.top >= b.bottom) return; // beside the board, or its top is in sight already
    el.style.scrollMarginTop = `${Math.round(b.bottom) + 8}px`; el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  // the eval bar and number of position h (keyed on its FEN, never on the one before): its search result when it is in, mate/draw at the end of a game, else "…" on an even bar
  function paintEv(h) {
    const w = $('#evw'), t = $('#evt'); if (!w || !t) return;
    const c = new Chess(h.fen), r = done[h.fen];
    let pct = 50, txt = '…', st = 'pending';
    if (c.isGameOver()) { pct = c.isCheckmate() ? (c.turn() === 'w' ? 0 : 100) : 50; txt = c.isCheckmate() ? 'Checkmate' : 'Draw'; st = 'over'; }
    else if (r && r.l.length) { pct = winFor(r.l[0], 'w'); txt = evalWords(r.l[0]); st = 'ready'; }
    w.style.width = Math.round(pct) + '%'; t.textContent = txt; $('#evrow').dataset.fen = h.fen; $('#evrow').dataset.ev = st;
  }
  async function show() {
    const my = ++token, h = line[cur];
    paintEv(h); // the bar and the number are this position's at once: its own value if known, else an even bar and "…" (never the last position's)
    await bd.set(h.fen, true); if (my !== token) return; bd.lastMove(h.uci); bd.enable(null); // (he moved on while the board turned: the newer show() paints)
    paintMoves(); paintMark(); paintAGraph(); paintOpening(); paintExpl();
    $('#aprev').disabled = cur <= 0; $('#anext').disabled = cur >= line.length - 1; // (a button at the end of the line does nothing: it says so)
    putCoach(h);
    if (cur > 0 && !h.coach && engOn() && (fbOn() || arOn())) coach(h);
    $('#lines').innerHTML = lnOn() ? '<p class="note" style="padding:12px 14px">Thinking…</p>' : '';
    const c = new Chess(h.fen);
    if (c.isGameOver()) { $('#lines').innerHTML = ''; return; } // (paintEv has said Checkmate or Draw)
    if (!evOn() && !lnOn()) return; // (nothing on screen comes from a search of this position)
    let res; try { res = await search(h.fen, true); } catch (e) { if (alive()) $('#lines').innerHTML = `<p class="msg bad">${esc(e.message)}</p>`; return; }
    if (!alive() || !res.l.length) return;
    if (my !== token) return;
    paintEv(h); paintAGraph();
    if (!lnOn()) return;
    $('#lines').innerHTML = res.l.slice(0, showAll ? 3 : 1).map((l, k) => `<button type="button" class="item" data-l="${k}"><span><b>${esc(pvToSan(h.fen, l.pv, 1)[0] || '')}</b> <small>${esc(pvToSan(h.fen, l.pv, 6).slice(1).join(' '))}</small></span><span class="tag">${esc(l.t === 'm' ? `M${Math.abs(l.v)}` : `${l.v > 0 ? '+' : ''}${(l.v / 100).toFixed(1)}`)}</span></button>`).join('');
    for (const b of $('#lines').querySelectorAll('[data-l]')) b.onclick = () => { const u = res.l[+b.dataset.l].pv[0]; play(u); };
  }
  // a move on the board (or an engine line's): the main line's next move steps on; at the end of a free main line it goes on; any other
  // move opens a variation (or steps into the one he has already, js/rvlines.js place) and never takes a main move away
  function play(u) {
    const h = line[cur], v = inVar() ? sel : null; let r;
    if (!legalOf(h.fen, u)) return;
    sfx.move();
    if (!v && free && cur === main.length) { // the first line he plays is the main line
      const x = RVL.legal(h.fen, u); main.push({ uci: x.uci, san: x.san, fen: x.fen, over: x.over, prev: h, k: h.k + 1 }); sel = null; line = pathOf(null); cur = main.length;
    } else {
      r = RVL.place(rec, { at: v ? v.at : cur, v, k: v ? cur - v.at : 0, fen: h.fen, gameUci: main.map(m => m.uci) }, u, m => m);
      if (!r) return;
      if (r.v) link(r.v);
      sel = r.v || null; line = pathOf(sel); cur = sel ? sel.at + r.k : r.at;
    }
    const nh = line[cur]; show(); coach(nh);
  }
  const legalOf = (fen, u) => !!RVL.legal(fen, u);
  function moved(uci) { play(uci); }

  /* ----- a label for every move he plays (the same rules as the game review: labelMove in js/review.js) ----- */
  // the loss of the move before h (the Miss rule): its label's when it has one (or is being made), else made quietly from its own two searches, one move deep
  // (not the labels of the whole game before it: a game handed over is never labelled as a whole, only the move he stands on and the lines he plays)
  async function lossOf(m) {
    if (!m.prev || !m.prev.prev) return null;
    if (m.labP) { const l = await m.labP; return l ? l.loss : null; }
    if (m.lab) return m.lab.loss;
    return (m.q || (m.q = (async () => {
      const b = await search(m.prev.fen), a = new Chess(m.fen).isGameOver() ? null : await search(m.fen);
      if (!alive() || !b.l.length || (a && !a.l.length)) return null;
      const r = labelMove({ fen: m.prev.fen, fenAfter: m.fen, uci: m.uci, ev: b, evNext: a, ply: m.k - 1, book: bookNow(), greatOK: true, prevLoss: null, prevCapTo: null, prevFens: [] });
      return r && r.loss != null ? r.loss : null;
    })().catch(() => null).then(x => { if (x == null) delete m.q; return x; })));
  }
  // the label of the move h (that led to its position), once the searches of the position before and after it are done (before the next move's label, for its Miss)
  function labelAt(h) {
    const prev = h.prev; if (!prev || !engOn()) return Promise.resolve(null);
    if (h.labP) return h.labP;
    return h.labP = (async () => {
      const pl = await lossOf(prev), p2 = prev.prev, p3 = p2 && p2.prev;
      const before = await search(prev.fen), over = new Chess(h.fen).isGameOver(), after = over ? null : await search(h.fen);
      if (!alive() || !before.l.length || (after && !after.l.length)) return null;
      const args = { fen: prev.fen, fenAfter: h.fen, uci: h.uci, ev: before, evNext: after, ply: h.k - 1, book: bookNow(), greatOK: true,
        prevLoss: pl, prevCapTo: prev.san && prev.san.includes('x') ? prev.uci.slice(2, 4) : null,
        prevFens: [p2 && p2.fen, p3 && p3.fen] };
      let r = labelMove(args);
      if (r && r.quick && r.quick !== 's2') { // (a Brilliant that waits on a deep second line stays Best here) a Brilliant or Great waits on the quick search (js/review.js QUICK_DEPTH): its move is kept beside the cached search
        try { if (!engOn()) return null; const q = quickOf[prev.fen] || (quickOf[prev.fen] = await engine.quickMove(prev.fen, QUICK_DEPTH)); r = labelMove({ ...args, ev: { ...before, q } }); } catch (e) { /* stays Best */ }
        if (!alive()) return null;
      }
      if (!r) return null;
      h.lab = { ...r, before, after, best: before.l[0].pv[0] };
      return h.lab;
    })().then(r => { if (!r) delete h.labP; return r; }, () => { delete h.labP; return null; });
  }
  // the badge, the highlight in the label's colour and the green arrow for the best move, on the board now
  function paintMark() {
    const layer = $('#b .rvlayer'); if (!layer) return; layer.innerHTML = '';
    const h = line[cur], L = h && h.lab; if (!L || cur < 1) return;
    const br = $('#b').getBoundingClientRect(), col = `var(--lb-${L.label})`, u = h.uci;
    const box = sq => { const r = $(`#b rect[data-square="${sq}"]`); if (!r) return null; const q = r.getBoundingClientRect(); return { x: q.left - br.left, y: q.top - br.top, s: q.width }; };
    const a = box(u.slice(0, 2)), b = box(u.slice(2, 4)); if (!a || !b) return;
    const w = Math.max(14, b.s * 0.42);
    if (fbOn()) { // the badge and the highlight are the move feedback; the arrow is its own switch (the board's plain last-move mark stays while the feedback is off)
      layer.innerHTML = [a, b].map(q => `<i class="rvhl" style="left:${q.x}px;top:${q.y}px;width:${q.s}px;height:${q.s}px;--c:${col}"></i>`).join('')
        + `<i class="rvbadge" data-label="${L.label}" style="left:${b.x + b.s - w - 1}px;top:${b.y + 1}px;width:${w}px;height:${w}px;font-size:${Math.round(w * 0.48)}px;--c:${col}">${LABEL_SYM[L.label]}</i>`;
      bd.lastMove(null);
    }
    bd.clearArrows();
    if (arOn() && RV_ARROW.includes(L.label) && L.best.slice(0, 4) !== u.slice(0, 4)) bd.arrow(L.best, 'good');
    if (fbOn()) motion.badge(layer.querySelector('.rvbadge'), L.label, `an:${h.fen}:${L.label}`);
  }
  // the coach box of position h, with the coach's face (thinking while its move is labelled)
  const putCoach = h => { const el = $('#coach'); if (!el) return; const t = fbOn() ? h.coach : ''; el.innerHTML = t || ''; if (t) coachFig(el, h.face || 'neutral'); };
  // the graph of the moves played here (White's winning chances), from the 4th move on; tap or drag jumps
  function paintAGraph() {
    const el = $('#rv-graph'); if (!el) return;
    const n = line.length - 1; el.hidden = n < 4 || !evOn(); if (el.hidden) return;
    let last = 50; const wp = line.map(h => { const r = done[h.fen]; const w = r ? winFor(r.l[0], 'w') : new Chess(h.fen).isGameOver() ? (new Chess(h.fen).isCheckmate() ? (h.fen.split(' ')[1] === 'w' ? 0 : 100) : 50) : last; return last = w; });
    el.innerHTML = rvGraphHtml(wp, n, cur, line.slice(1).map((h, i) => ({ pos: i + 1, label: fbOn() && h.lab && h.lab.label })).filter(d => d.label && OWN_BAD.includes(d.label)));
  }
  const jump = i => { if (i !== cur && i >= 0 && i < line.length) { cur = i; show(); } };
  rvGraphHook($('#rv-graph'), () => line.length - 1, { down: jump, move: jump, up: () => {}, cancel: () => {} });
  // the coach's words on the move that led to position k: the label's heading, the best move, and the explanation
  async function coach(h) {
    const prev = h.prev, k = h.k, mover = prev.fen.split(' ')[1], who = mover === 'w' ? 'White' : 'Black';
    h.coach = `<div class="helpbox rvcoach"><div class="rvhead"><b>${esc(h.san)}</b> <span class="soft">…</span></div></div>`; h.face = 'thinking';
    if (line[cur] === h) putCoach(h);
    const L = await labelAt(h);
    if (!alive() || !L) return;
    const { before, after, label } = L, bestSan = uciToSan(prev.fen, L.best), differs = L.best.slice(0, 4) !== h.uci.slice(0, 4);
    const rvl = l => Array.isArray(l) ? `<p>${l.map(t => `<span>${esc(t)}</span>`).join(' ')}</p>` : `<p>${esc(l)}</p>`;
    let lines = [], extra = '', warn = false, btn = false;
    if (label === 'brilliant') lines = [RT.brilliantLine];
    else if (label === 'great') lines = [RT.greatLine];
    else if (label === 'book') lines = [RT.bookLine];
    else if (label === 'forced') lines = [RT.forcedLine];
    else if (['best', 'excellent', 'good'].includes(label)) { if (differs) lines = [RT.altLine(label, bestSan)]; }
    else { // inaccuracy, mistake, miss, blunder
      warn = label !== 'inaccuracy'; btn = differs; if (differs) lines = [RT.bestWas(bestSan)];
      if (after && L.loss >= 8 && !(L.wb > 97 && L.wa > 90)) {
        const mini = { startFen: prev.fen, color: mover, san: [h.san], uci: [h.uci], clk: [], tc: '0', ev: [before, { b: after.l[0].pv[0], l: [after.l[0]] }] };
        const ev = classifyGame(mini).events[0], x = ev ? explain(mini, ev) : null;
        if (x) {
          const ls = []; x.lines.forEach((l, i) => { if (/not counted against you/.test(l)) return; if (x.storyAt != null && i >= x.storyAt && i < x.storyAt + x.storyLen) { if (i === x.storyAt) ls.push(x.lines.slice(i, i + x.storyLen)); } else ls.push(l); });
          const named = ls.slice(0, 2).some(l => [].concat(l).some(t => t.includes(bestSan)));
          lines = (named ? ls : [...lines, ...ls]).slice(0, 3);
        } else if (differs) {
          const bw = explainBetter({ fenBefore: prev.fen, best: L.best, betterLine: before.l[0].pv, betterEval: before.l[0], me: mover, afterBadLine: after.l[0], punishFirst: after.l[0].pv[0], punishSan: uciToSan(h.fen, after.l[0].pv[0]), fenAfterBad: h.fen });
          if (bw.length) lines.push(bw);
        }
      }
    }
    const over = new Chess(h.fen).isGameOver();
    if (over) lines.push(new Chess(h.fen).isCheckmate() ? RT.mateLine : RT.drawLine);
    const vb = voiceBits(label, true, h.san, `an:${h.fen}`);
    const build = note => `<div class="helpbox rvcoach ${warn ? 'warn' : ''}"><div class="rvhead">${lbIconH(label, '', k)}<b>${esc(RT.head(label, h.san))}</b></div>${vb.open}${lines.map(rvl).join('')}${vb.sign}${btn ? `<div class="row"><button type="button" class="alt" data-best="${L.best}" data-k="${k}">Show the better move</button></div>` : ''}${note}</div>`;
    h.coach = build(''); h.face = PICS.faceOf(label);
    if (line[cur] === h) { putCoach(h); paintMark(); }
    paintMoves(); paintAGraph();
    if (over || !after) return;
    // what does the side that just moved threaten now?
    const nf = nullMoveFen(h.fen);
    if (nf && alive() && engOn()) {
      try {
        const r = await engine.search(nf, { nodes: 60000, multipv: 1, owner });
        if (!r.l.length) throw 0;
        const t = r.l[0].pv[0], gain = winFor(r.l[0], mover) - winFor(after.l[0], mover);
        let tm = null; try { tm = new Chess(nf).move({ from: t.slice(0, 2), to: t.slice(2, 4), promotion: t[4] || 'q' }); } catch (e) { /* none */ }
        if (tm && gain >= 12 && alive()) {
          h.coach = build(`<p class="note">Threat: ${who + ' now threatens'} ${esc(tm.san)}${tm.captured ? winningWords(nf, t) : r.l[0].t === 'm' ? ', with mate coming' : ''}.</p>`);
          if (line[cur] === h) putCoach(h);
        }
      } catch (e) { /* skip */ }
    }
  }
  $('#coach').onclick = async e => {
    const b = e.target.closest('[data-best]'); if (!b) return;
    const k = +b.dataset.k, h = line[k]; if (!h) return; cur = k - 1; await show();
    if (line[k] !== h || cur !== k - 1) return; // he went elsewhere meanwhile
    // show() painted the badge, highlight and arrow of the move before this one: only the better move's arrow belongs here, and the coach keeps talking about his move
    const layer = $('#b .rvlayer'); if (layer) layer.innerHTML = ''; bd.clearArrows(); bd.lastMove(null);
    bd.arrow(b.dataset.best, 'good'); if (h.coach) putCoach(h); window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  // a move of the main line (the path is the main line unless he is at or before the branch point of the variation shown), a move of a variation, the × of one
  const toMain = i => { sel = null; line = pathOf(null); cur = i; show(); };
  const toVar = (vid, k) => { const v = rec.vars.find(x => x.id === vid); if (!v || k < 1 || k > v.moves.length) return; sel = v; line = pathOf(v); cur = v.at + k; show(); };
  const delVar = vid => {
    const v = rec.vars.find(x => x.id === vid); if (!v) return;
    RVL.removeVar(rec, vid);
    if (sel === v) { sel = null; line = pathOf(null); cur = Math.min(cur, v.at); } // (the branch point on the main line)
    show();
  };
  const backToGame = () => { if (!inVar()) return; const at = sel.at; sel = null; line = pathOf(null); cur = at; show(); };
  $('#mv').onclick = e => {
    const x = e.target.closest('[data-vx]'); if (x) return delVar(+x.dataset.vx);
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v) { const [vid, k] = b.dataset.v.split(':').map(Number); return toVar(vid, k); }
    if (b.dataset.i) toMain(+b.dataset.i);
  };
  $('#aback').onclick = backToGame;
  $('#aprev').onclick = () => { if (cur > 0) { cur--; show(); } };
  $('#morel').onclick = () => { showAll = !showAll; $('#morel').textContent = showAll ? 'Show one line' : 'Show 3 lines'; show(); };
  $('#anext').onclick = () => { if (cur < line.length - 1) { cur++; show(); } };
  const turnTo = o => { orient = o; evSide(); bd.destroy(); setBd(new Board($('#b'), { fen: line[cur].fen, orientation: orient, onMove: uci => moved(uci), noFlip: true })); ensureLayer(); bd.lastMove(line[cur].uci); bd.enable(null); paintMark(); };
  $('#aflip').onclick = () => turnTo(orient === 'w' ? 'b' : 'w');
  $('#apos').onclick = () => {
    const recent = S.games.slice(0, 8);
    $('#pos').innerHTML = `${recent.length ? `<div class="helpbox"><p><b>Review one of your games</b></p><div class="list">${recent.map(x => `<button type="button" class="item" data-rv="${x.rid}"><span><b>${nm(x.opp)}</b> <small>${shortDate(x.end * 1000)} · ${S.cls[x.id].score === 1 ? 'won' : S.cls[x.id].score === 0 ? 'lost' : 'draw'}</small>${fpBadge(x) ? `<br>${fpBadge(x)}` : ''}</span></button>`).join('')}</div></div>` : ''}<div class="helpbox"><p><b>Set up a position</b></p><div class="row"><button type="button" class="alt" id="pstart">Start position</button><button type="button" class="alt" id="pcopy">Copy position</button></div>
      <p class="note" style="margin-top:8px">Or paste a position (FEN) or a game (PGN):</p><textarea id="pfen" style="min-height:60px"></textarea><div class="row" style="margin-top:6px"><button type="button" id="pset">Use it</button></div><p class="msg" id="pmsg"></p></div>`;
    showBelowBoard($('#pos'));
    const reset = fen => { R = { fen, uci: null, san: null, k: 0, prev: null }; main = []; rec = { vars: [], seq: 0 }; free = true; sel = null; line = [R]; cur = 0; $('#pos').innerHTML = ''; if (orient !== color) turnTo(color); show(); }; // (a set-up position: its own orientation again)
    for (const b of $('#pos').querySelectorAll('[data-rv]')) b.onclick = () => openReview(b.dataset.rv);
    $('#pstart').onclick = () => reset(new Chess().fen());
    $('#pcopy').onclick = async () => { try { await navigator.clipboard.writeText(line[cur].fen); $('#pmsg').textContent = 'Copied.'; } catch (e) { $('#pmsg').textContent = line[cur].fen; } };
    $('#pset').onclick = () => {
      const f = $('#pfen').value.trim();
      try { new Chess(f); reset(f); return; } catch (e) { /* not a FEN: maybe a PGN */ }
      // a PGN (his game, a study, a Chess.com analysis with side lines): its main line opens here from its start (Or, 2026-12-19)
      try {
        const g = new Chess(); g.loadPgn(f);
        const h = g.history({ verbose: true }); if (!h.length) throw new Error('no moves');
        openAnalysis(h[0].before, color, back, { moves: h.map(m => m.from + m.to + (m.promotion || '')), ply: h.length });
      } catch (e) { $('#pmsg').className = 'msg bad'; $('#pmsg').textContent = 'That isn\'t a valid position or game.'; }
    };
  };
  /* ----- the options (the ⚙ in the top bar): what the board shows of the engine; each switch is a pref, applied at once ----- */
  $('.topbar .bsz').insertAdjacentHTML('beforebegin', `<button type="button" class="aopt" aria-haspopup="true" aria-label="${esc(trNow(LT.options))}" title="${esc(trNow(LT.options))}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg><em class="lbl">${esc(LT.options)}</em></button>`);
  const applyOpts = () => {
    $('#evrow').style.display = evOn() ? '' : 'none';
    paintExpl();
    $('#lh').style.display = $('#lines').style.display = lnOn() ? '' : 'none';
    if (!engOn()) engine.cancelOwner(owner); // (the running search stops, the queued ones answer with nothing)
  };
  const startEngine = () => engine.start().then(() => { if (alive()) return show(); }, e => { if (alive()) $('#lines').innerHTML = `<p class="msg bad">The engine could not start: ${esc(e.message)}</p>`; });
  const optRows = [['anaEngine', 'optEngine', 'optEngineSub'], ['anaArrow', 'optArrow', 'optArrowSub'], ['anaEval', 'optEval', 'optEvalSub'], ['anaLines', 'optLines', 'optLinesSub'], ['anaFeedback', 'optFeedback', 'optFeedbackSub'], ['anaExplorer', 'optExplorer', 'optExplorerSub']];
  const optHtml = () => `<div class="scrim" data-x="1"></div><div class="sheet" role="group" aria-label="${esc(trNow(LT.options))}"><div class="sh"><b>${esc(LT.options)}</b><button type="button" class="x" id="aoptx" data-esc aria-label="${esc(trNow(LT.optClose))}">×</button></div>
    <button type="button" class="alt" id="ashare"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5.5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M8.3 10.8l7.4-4.1M8.3 13.2l7.4 4.1"/></svg><span>${esc(SHT.titleAna)}</span></button>
    <button type="button" class="alt" id="ahide">${esc(engOn() ? LT.hideEngine : LT.showEngine)}</button>
    <div class="list">${optRows.map(([k, t, sub]) => `<button type="button" class="item nochev sw" data-ao="${k}" role="switch" aria-checked="${PREF[k] !== false}"${k !== 'anaEngine' && k !== 'anaExplorer' && !engOn() ? ' aria-disabled="true"' : ''}><span><b>${esc(LT[t])}</b><br><small>${esc(LT[sub])}</small></span><span class="switch"><i></i></span></button>`).join('')}</div></div>`;
  const closeOpts = () => { const o = $('#aopts'); if (o) { o.remove(); const b = $('.topbar .tmb'); if (b) b.focus(); } };
  const paintOpts = () => { const o = $('#aopts'); if (o) { const f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.ao : null; o.innerHTML = optHtml(); const n = f && o.querySelector(`[data-ao="${f}"]`); (n || o.querySelector('#aoptx')).focus(); } };
  const setOpt = (k, v) => { setPref(k, v); applyOpts(); if (k === 'anaEngine' && v) startEngine(); else show(); paintOpts(); };
  $('.topbar .aopt').onclick = () => {
    if ($('#aopts')) return closeOpts();
    const o = document.createElement('div'); o.className = 'aopts'; o.id = 'aopts'; o.innerHTML = optHtml(); root.prepend(o); o.querySelector('#aoptx').focus();
    o.onclick = e => {
      if (e.target.closest('#aoptx') || e.target.dataset.x) return closeOpts();
      if (e.target.closest('#ashare')) { closeOpts(); shareNow(); return; } // (Share is here, not in the top bar: a phone's bar has no room for it beside Flip and the options)
      if (e.target.closest('#ahide')) { // one tap: the engine and everything that comes from it off for thinking alone (or all back on)
        const hide = engOn(); for (const k of ['anaEngine', 'anaArrow', 'anaEval', 'anaLines']) PREF[k] = !hide;
        setPref('anaEngine', !hide); applyOpts(); if (!hide) startEngine(); else show(); return paintOpts();
      }
      const b = e.target.closest('[data-ao]'); if (b && b.getAttribute('aria-disabled') !== 'true') setOpt(b.dataset.ao, PREF[b.dataset.ao] === false);
    };
  };
  /* ----- Share: the PGN of the board (the game handed over, or the moves he made) with his variations ----- */
  const srcG = src && S.byRid[src] && S.byRid[src].uci.length === main.length && S.byRid[src].uci.every((u, i) => u === main[i].uci) ? S.byRid[src] : null; // (a game handed over whole keeps its names, clocks and stored analysis)
  const doneLine = fen => firstLine(done[fen]);
  const mineShare = (() => {
    const g = srcG, me = g ? myName(g) : '', c = g && S.cls[g.id];
    const headers = g ? PGN.gameHeaders(g, { me, score: c ? c.score : null, opening: openingName(g, S.openings), eco: PGN.ecoCode(g, S.openings) }) : PGN.analysisHeaders();
    return { kind: 'analysis', who: g ? `${me || '?'} vs ${g.opp}` : '', file: g ? PGN.fileName(g, me) : `analysis-${PGN.fileDate(Date.now())}.pgn`, fen: () => line[cur].fen,
      counts: () => ({ vars: rec.vars.filter(v => v.moves.length && v.at < main.length).length }),
      link: ({ labels }) => (main.length ? gameLink({ headers, startFen: start, san: main.map(h => h.san), flip: orient === 'b', labels: !labels ? null : g ? labelGame(g, { book: bookNow() }).map(x => x && x.label) : main.map(h => h.lab && h.lab.label) }, location.href) : null),
      build: ({ vars, labels }) => {
        const lines = vars ? rec.vars : [];
        let moves;
        if (g) { const LB = labels ? labelGame(g, { book: bookNow() }) : null; moves = PGN.gameMoves(g, { LB, vars: [], evOf: doneLine }); }
        else moves = main.map(h => ({ san: h.san, label: h.lab ? h.lab.label : null, ev: doneLine(h.fen) || (h.lab && h.lab.after ? firstLine(h.lab.after) : null) }));
        PGN.attach(moves, lines, doneLine);
        const o = { headers, startFen: start, moves };
        return { pgn: PGN.buildPgn(o, { vars, labels }), url: PGN.lichessUrl({ ...o, fen: line[cur].fen }, { vars }) };
      } };
  })();
  const prevShare = SHARE; SHARE = mineShare;
  const unshare = () => { if (SHARE === mineShare) SHARE = own ? prevShare : null; };
  if (!own) LEAVERS.add(() => { unshare(); closeShare(); });
  applyOpts();
  // (only a failed start says the engine could not start: an error of the board's own drawing is not the engine's)
  if (engOn()) startEngine(); else show();
  return () => { engine.cancelOwner(owner); closeOpts(); unshare(); closeShare(); if (ro) ro.disconnect(); if (bd) bd.destroy(); };
}
// moves (UCI from fen) and ply: the board opens with that game in its move list, at that ply (sparring's Analyse: the game from move 1, so the opening panel names it)
const openAnalysis = (fen, color = 'w', back = here(), { moves = null, ply = null, src = null } = {}) => { S.analysisFen = fen; S.analysisColor = color; S.analysisBack = back; S.analysisMoves = moves; S.analysisPly = ply; S.analysisSrc = src; go('analysis'); };
const openReview = rid => go('game-' + rid);

/* ---- coached games against the engine ---- */
// How far below the engine's best its reply may be (centipawns), against the rating it plays like.
const WIN_ELO = [[1100, 260], [1300, 190], [1500, 120], [1700, 80], [1900, 50], [2100, 25], [2300, 8]];
const lerp = (x, pts) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return pts[pts.length - 1][1]; };
const winForElo = e => Math.round(lerp(e, WIN_ELO));
const eloForWin = w => lerp(-w, WIN_ELO.map(([e, x]) => [-x, e]));
// your own level: the middle of your recent game ratings, else what you said at setup
const myLevel = () => { const e = SX.onSite(resGames(S.games), mainSite()).slice(0, 30).map(g => g.myElo).filter(Boolean).sort((a, b) => a - b); return e.length ? e[e.length >> 1] : S.meta.selfRating || null; };
// the coach starts a little above your level, then moves with your results
const coachWindow = () => S.meta.coachWindow ?? (myLevel() ? winForElo(myLevel() + 100) : 60);
const coachStrength = () => { const w = coachWindow(); return w <= 3 ? 'near full strength' : `about ${Math.round(eloForWin(w) / 50) * 50}`; };
// an unfinished coach game is kept on this device, so leaving (or the phone closing the app) doesn't lose it
const coachKey = () => 'coachSave:' + store.currentProfile();
const coachSaved = () => { try { const x = JSON.parse(localStorage.getItem(coachKey()) || 'null'); return x && x.sans && Date.now() - x.at < 7 * 86400000 ? x : null; } catch (e) { return null; } };
const coachForget = () => { try { localStorage.removeItem(coachKey()); } catch (e) { /* no storage */ } };
function vPlay() {
  const pref = S.meta.coachPrefs || { color: 'r', mode: 'coached' };
  const rec = S.meta.coach || { games: 0, wins: 0, draws: 0, losses: 0, asked: 0, spotted: 0 };
  view.innerHTML = `${topbar('Play the coach', { close: 'tr-play' })}
    <section class="hero" style="margin-top:8px"><h2>A full game against the engine</h2>
      <p><span>It plays ${coachStrength()} now and adjusts after each game so you win about half.</span>${rec.games ? ` <span>Your record: ${rec.wins} won, ${rec.draws} drawn, ${rec.losses} lost.</span>` : ''}</p></section>
    ${coachSaved() ? `<section class="card next"><h2>Unfinished game</h2><p>You play ${coachSaved().color === 'w' ? 'White' : 'Black'}, ${Math.ceil(coachSaved().sans.length / 2)} move${Math.ceil(coachSaved().sans.length / 2) === 1 ? '' : 's'} played.</p><div class="row"><button type="button" id="resume" data-key="enter">Continue it</button><button type="button" class="alt" id="drop">Discard</button></div></section>` : ''}
    <section class="card"><h2>Your colour</h2><div class="chips" data-g="color">${[['w', 'White'], ['b', 'Black'], ['r', 'Random']].map(([k, t]) => `<button type="button" data-v="${k}" class="${pref.color === k ? 'on' : ''}">${t}</button>`).join('')}</div></section>
    <section class="card"><h2>Coaching</h2><div class="chips" data-g="mode">${[['coached', 'Coached'], ['exam', 'Exam']].map(([k, t]) => `<button type="button" data-v="${k}" class="${pref.mode === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <p class="note" id="modenote"></p></section>
    <section class="card"><h2>Clock</h2><div class="chips" data-g="clock">${[['off', 'No clock'], ...clockChoices(pref.clock)].map(([k, t]) => `<button type="button" data-v="${k}" class="${(pref.clock || 'off') === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <p class="note">With a clock you get a time budget for each move, a warning when the opening takes too long, and a report of where your time went. The clock stops while the coach talks to you.</p></section>
    <section class="card"><h2>Thinking routine</h2><div class="chips" data-g="routine">${[['off', 'Off'], ['on', 'On']].map(([k, t]) => `<button type="button" data-v="${k}" class="${(pref.routine || 'off') === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <p class="note">On: before and after each move, you show his threat and what he can take. The engine checks you.</p></section>
    <div class="actions"><button type="button"${coachSaved() ? ' class="alt"' : ''} id="go">Start the game</button></div>`; // (one main button: an unfinished game comes first)
  const note = () => { $('#modenote').textContent = pref.mode === 'coached' ? 'At a few moments it asks what he is threatening, warns you at critical moves, and gives one retry after a blunder.' : 'No help during the game, like a real one. Everything is shown after it.'; };
  for (const g of view.querySelectorAll('.chips[data-g]')) for (const b of g.querySelectorAll('button')) b.onclick = () => {
    pref[g.dataset.g] = b.dataset.v; for (const x of g.querySelectorAll('button')) x.classList.toggle('on', x === b); note();
  };
  note();
  if ($('#resume')) { $('#resume').onclick = () => { const g = coachSaved(); if (g) coachGame({ ...g, resume: g }); }; $('#drop').onclick = () => { coachForget(); vPlay(); }; }
  $('#go').onclick = () => {
    coachForget();
    S.meta.coachPrefs = pref; saveMeta();
    coachGame({ color: pref.color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : pref.color, mode: pref.mode, routine: pref.routine === 'on', clock: pref.clock && pref.clock !== 'off' ? pref.clock : null });
  };
}
function coachGame({ color, mode, routine = false, clock = null, resume = null, persona = null }) { // persona: a person's bot (js/persbotui.js makePersona) in place of the engine
  enterSession(); cleanup(); paceStart('coach', 1);
  S.guard = { msg: persona ? PBT.leaveMsg : 'Leave this game? You can continue it later from Play the coach.', idle: () => !hist.slice(1).some((h, k) => new Chess(hist[k].fen).turn() === color) }; holdEngine(); // (idle: none of HIS moves made yet (a Black player's game begins with the engine's), so nothing to lose: Back leaves without asking)
  const coached = mode === 'coached';
  LEVELS.coach = { label: 'adaptive', window: coachWindow() };
  const startFen = new Chess().fen();
  const hist = [{ fen: startFen, uci: null, san: null }];
  if (resume) { const c = new Chess(); for (const san of resume.sans) { let mv; try { mv = c.move(san); } catch (e) { break; } hist.push({ fen: c.fen(), uci: mv.lan, san: mv.san, capture: !!mv.captured, check: /[+#]/.test(mv.san) }); } }
  const keepGame = () => {
    const sans = hist.slice(1).map(h => h.san);
    if (persona) return persona.keep({ color, mode, clock, sans, myTime, hisTime, asked, spotted }); // a bot's game is kept by js/persbotui.js, beside the coach's
    try { localStorage.setItem(coachKey(), JSON.stringify({ color, mode, routine, clock, sans, myTime, hisTime, at: Date.now() })); } catch (e) { /* no storage */ }
  };
  const swings = [];
  let asked = (resume && resume.asked) || 0, spotted = (resume && resume.spotted) || 0, busy = true, ended = false, retryUsed = false, mine = null, prevW = 50, decisive = 0;
  // the opening book: your own repertoire tree. The engine plays its lines, and you are corrected when you leave yours.
  let bookTree = color === 'w' && hasRep() && !persona ? slotBook('w') : null, bookHere = null, bookLeft = null, bookPlan = null, checks = 0, checksRight = 0;
  const metLines = new Set();
  let carry = null; // a note about your last move, kept on screen through his reply
  const bookAt = fen => { if (!bookTree) return null; const e = treeIndex(bookTree).get(posKey(new Chess(fen))); return e && e.next.size ? e : null; };
  const bookWhy = (e, ply, san) => { const P = e.teach.find(p => p.moves.split(' ')[ply] === san) || e.teach[0]; return P ? { P, why: fullWhy(P)[san] || '' } : { P: null, why: '' }; };
  view.innerHTML = `${topbar(`You play ${color === 'w' ? 'White' : 'Black'}`, { sub: persona ? '' : `${coached ? 'Coached' : 'Exam'} · engine ${coachStrength()}${clock ? ` · ${fmtTc(clock)}` : ''}`, subHtml: persona ? `<span>${esc(coached ? 'Coached' : 'Exam')}</span> · ${nm(persona.name)}${clock ? ` · ${esc(fmtTc(clock))}` : ''}` : '', close: persona ? persona.route : 'play' })}
    <div class="boardwrap">${clock ? '<div class="clocks"><span class="ck" id="ckHim"></span><span class="ckb" id="ckBud"></span><span class="ck me" id="ckMe"></span></div>' : ''}<div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"></div><p class="note" id="pmoves" data-notr></p></section>
    <div class="actions" id="gact"><button type="button" class="alt" id="resign">Resign</button></div>`;
  board = new Board($('#b'), { fen: hist[hist.length - 1].fen, orientation: color });
  if (hist.length > 1) board.lastMove(hist[hist.length - 1].uci);
  const sid = SID, myBoard = board, gone = () => sid !== SID || board !== myBoard;
  const say = (t, cls = '') => { $('#msg').className = 'msg ' + cls; $('#msg').textContent = t; };
  const prompt = t => { $('#prompt').textContent = t; };
  const movesLine = () => { $('#pmoves').textContent = hist.slice(1).map((h, i) => (i % 2 === 0 ? `${i / 2 + 1}. ` : '') + h.san).join(' '); };
  const myMoves = () => hist.slice(1).filter((h, i) => hist[i].fen.split(' ')[1] === color).length;
  // ---- the clock: yours runs only while the board waits for your move; his is simulated ----
  const CK = clock ? (() => { const [b, i] = clock.split('+').map(Number); return { base: b * 1000, inc: (i || 0) * 1000 }; })() : null;
  let myTime = CK ? (resume && resume.myTime) || CK.base : 0, hisTime = CK ? (resume && resume.hisTime) || CK.base : 0, runFrom = null, curSpent = 0, warned = false, tick = null;
  const spentLog = []; // [{ n: move number, ms }]
  const budget = () => { if (!CK) return 0; const n = myMoves() + 1; if (n <= 10) return Math.max(6000, CK.base / 75); return Math.max(8000, Math.min(120000, (myTime) / Math.max(15, 40 - n) + CK.inc * 0.8)); };
  const mmssMs = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  const shownMine = () => myTime - (runFrom ? Date.now() - runFrom : 0);
  const drawClock = () => {
    if (!CK || !$('#ckMe')) return;
    const mine = shownMine(), cur = curSpent + (runFrom ? Date.now() - runFrom : 0), bud = budget();
    $('#ckMe').textContent = `You ${mmssMs(mine)}`; $('#ckHim').textContent = `${persona ? persona.name : 'Engine'} ${mmssMs(hisTime)}`; if (persona) $('#ckHim').dataset.notr = '';
    $('#ckMe').classList.toggle('run', !!runFrom); $('#ckMe').classList.toggle('low', mine < 60000);
    $('#ckBud').textContent = runFrom || cur ? `This move ${mmssMs(cur)} / ${mmssMs(bud)}` : '';
    $('#ckBud').classList.toggle('over', cur > bud);
    if (runFrom && !warned && myMoves() < 10 && cur > bud * 2.5) { warned = true; say(`Move ${myMoves() + 1}: ${Math.round(cur / 1000)} s already. In the opening, play what you know quickly and save your time for later.`, 'warn'); }
    if (runFrom && mine <= 0 && !ended) { stopClock(); end(0, 'You lost on time.'); }
  };
  const startClock = () => { if (!CK || ended || runFrom) return; runFrom = Date.now(); if (!tick) tick = setInterval(() => { if (gone()) { clearInterval(tick); return; } drawClock(); }, 250); drawClock(); };
  const stopClock = () => { if (!CK || !runFrom) return; const d = Date.now() - runFrom; myTime -= d; curSpent += d; runFrom = null; drawClock(); };
  const myMoveDone = () => { if (!CK) return; stopClock(); spentLog.push({ n: myMoves(), ms: curSpent }); myTime += CK.inc; curSpent = 0; warned = false; drawClock(); };
  const hisMoveDone = book => { if (!CK) return; const n = Math.floor(hist.length / 2); const think = book ? 2000 + Math.random() * 3000 : Math.min(hisTime / 25, (n < 12 ? 5000 : 12000) + Math.random() * 15000); hisTime = Math.max(1000, hisTime - think + CK.inc); drawClock(); };
  if (CK) { const en = board.enable.bind(board); board.enable = c => { en(c); if (c === color) startClock(); }; const dis = board.disable.bind(board); board.disable = () => { dis(); stopClock(); }; drawClock(); }
  // Resign sits where other buttons were a moment ago, so it needs a second tap to confirm
  const resignBar = () => {
    $('#gact').innerHTML = '<button type="button" class="ghost" id="resign">Resign…</button>';
    let armed = false, t = null;
    $('#resign').onclick = () => {
      if (ended || busy) return;
      if (!armed) { armed = true; $('#resign').textContent = 'Tap again to resign'; $('#resign').className = 'alt'; t = setTimeout(() => { armed = false; const b = $('#resign'); if (b) { b.textContent = 'Resign…'; b.className = 'ghost'; } }, 3000); return; }
      clearTimeout(t); end(0, 'You resigned.');
    };
  };
  resignBar();
  const kingSq = () => { for (const row of new Chess(hist[hist.length - 1].fen).board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return p.square; return null; };
  const safe = p => p.catch(() => ({ b: null, l: [] }));
  const stalled = retry => { carry = null; busy = false; say('The engine did not answer.', 'bad'); $('#gact').innerHTML = '<button type="button" id="eretry">Retry</button>'; $('#eretry').onclick = () => { resignBar(); say(''); retry(); }; };

  function gameOver() {
    const c = board.chess, rep3 = threefold(hist.map(h => h.fen)); // from the game's own list: board.chess forgets its history on every board.set; the leave guard stays while the game goes on: it is cleared by end()
    if (!c.isGameOver() && !rep3) { if (myMoves() >= 120) { end(0.5, 'Move 120: called a draw.'); return true; } return false; }
    if (c.isCheckmate()) end(c.turn() === color ? 0 : 1, c.turn() === color ? 'Checkmate. He won this one.' : 'Checkmate! You won.');
    else end(0.5, c.isStalemate() ? 'Stalemate: a draw.' : rep3 || c.isThreefoldRepetition() ? 'Draw by repetition.' : 'Draw.');
    return true;
  }
  async function engineTurn(res = null) {
    busy = true;
    const top = hist[hist.length - 1];
    let u = null, pr = null;
    if (persona) { pr = await persona.move(hist.map(h => h.fen), gone); if (gone() || !pr) return; u = pr.uci; } // a person's bot: his book, then Maia at his level (js/persbotui.js)
    const be = !persona && hist.length <= 30 ? bookAt(top.fen) : null;
    if (be) { const san = oppPick(top.fen, be.next); try { u = new Chess(top.fen).move(san).lan; } catch (e) { u = null; } }
    if (!u) {
      res = res || await safe(engine.search(top.fen, { nodes: 120000, multipv: 5 }));
      if (gone()) return;
      if (!res.l.length) return stalled(() => engineTurn());
      u = pickReply(res, top.fen, 'coach');
    }
    const mv = await board.play(u); moveSound(mv);
    hist.push({ fen: board.fen(), uci: u, san: mv.san, capture: !!mv.captured, check: /[+#]/.test(mv.san) });
    keepGame(); movesLine(); hisMoveDone(!!be || !!(pr && pr.book));
    if (pr) carry = { t: pr.failed ? HUT.failed : '', cls: 'bad', html: (pr.left ? `<div class="helpbox warn"><p>${esc((persona.kind === 'me' ? PBT.leftMe : PBT.left)(persona.rating))}</p></div>` : '') + (pr.book && pr.share != null ? `<p class="note">${esc(PBT.inBook(`${Math.round(pr.share * 100)}%`))}</p>` : '') }; // the note about his book, shown with your move prompt
    if (hist.length === 2 && color === 'b' && hasRep() && !persona) bookTree = slotBook(mv.san === 'e4' ? 'e4' : 'd');
    if (gameOver()) return;
    await myTurn();
  }
  async function myTurn() {
    busy = true;
    const top = hist[hist.length - 1];
    prompt('…');
    mine = await safe(engine.search(top.fen, { nodes: 150000, multipv: 2 }));
    if (gone()) return;
    if (!mine.l.length) return stalled(() => myTurn());
    const w = winFor(mine.l[0], color);
    if (w >= 97 || w <= 3) decisive++; else decisive = 0;
    if (decisive >= 3 && myMoves() >= 10) return end(w >= 97 ? 1 : 0, w >= 97 ? 'Your advantage is decisive: the game is yours.' : 'The position is lost: the game goes to him.');
    $('#exp').innerHTML = carry && carry.html ? carry.html : '';
    if (carry && carry.t) say(carry.t, carry.cls); else say('');
    carry = null;
    bookHere = hist.length <= 30 ? bookAt(top.fen) : null;
    if (!bookHere && bookPlan && coached) { $('#exp').innerHTML += `<div class="helpbox"><p><b><span>Out of the book:</span> <span>${esc(bookPlan.name)}</span></b></p><p>${esc(bookPlan.plan.text)}</p></div>`; bookPlan = null; }
    if (bookHere) { const { P } = bookWhy(bookHere, hist.length - 1, [...bookHere.next][0]); if (P) { bookPlan = P; if (!pieceItem(P)) metLines.add(P.id); } }
    if (routine && !bookHere && myMoves() > 0) await threatQuestion(top.fen);
    else if (coached && myMoves() > 0 && !bookHere) {
      if (w - prevW >= 15 && w >= 60) say('Did he just blunder? Look for the punishment.', 'warn');
      else if (mine.l.length > 1 && w >= 20 && w - winFor(mine.l[1], color) >= 20) say('Critical moment: before you move, check his checks, captures and threats at the end of your line.', 'warn');
      const last = hist[hist.length - 1];
      if (asked < 8 && hist.length >= 8 && (last.capture || last.check || Math.random() < 0.25)) await threatQuestion(top.fen);
    }
    prompt(bookHere ? (bookHere.teach && bookHere.teach.some(P => pieceItem(P)) ? 'Your move: you know this line.' : 'Your move: this is in your repertoire.') : 'Your move.');
    busy = false; retryUsed = false;
    board.enable(color);
  }
  // "What is he threatening?": let him move twice and see whether that wins something.
  async function threatQuestion(fen) {
    const nf = nullMoveFen(fen);
    let threat = null;
    if (nf) {
      const r = await engine.search(nf, { nodes: 80000, multipv: 1 });
      if (gone()) return;
      if (!r.l.length) return;
      const u = r.l[0].pv[0];
      let mv = null; try { mv = new Chess(nf).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { /* no move */ }
      const mateThreat = r.l[0].t === 'm' && winFor(r.l[0], color) < 50;
      if (mv && winFor(mine.l[0], color) - winFor(r.l[0], color) >= 12) {
        if (mateThreat) threat = { uci: u, san: mv.san, sq: kingSq(), mate: true };
        else if (mv.captured && captureNet(nf, u) >= 1) threat = { uci: u, san: mv.san, sq: mv.to, piece: mv.captured }; // only a capture that really wins (a trade is no threat)
        else return; // a quiet threat: too vague for a tap question, so skip it
      }
    }
    asked++;
    await new Promise(resolve => {
      prompt('What is he threatening? Tap the piece in danger.');
      $('#gact').innerHTML = '<button type="button" class="alt" id="nothing">Nothing</button>';
      const off = board.onTap(sq => answer(sq));
      $('#nothing').onclick = () => answer(null);
      function answer(sq) {
        off();
        const right = threat ? sq === threat.sq : sq === null;
        if (right) { spotted++; sfx.good(); } else sfx.bad();
        if (threat) board.arrow(threat.uci, 'bad');
        if (threat && threat.sq) board.mark(threat.sq, 'hint');
        say(right ? 'Spotted.' : 'Not quite.', right ? 'ok' : 'bad');
        $('#exp').innerHTML = `<p>${threat ? (threat.mate ? `He threatens mate, starting with ${esc(threat.san)}.` : `He threatens ${esc(threat.san)}, winning your ${PIECE_NAME[threat.piece]} on ${threat.sq}.`) : 'Nothing direct: he doesn\'t threaten to win anything or mate. Still ask what his last move changed.'}</p>`;
        $('#gact').innerHTML = '<button type="button" id="cont">Continue</button>';
        $('#cont').onclick = async () => {
          board.clearArrows(); board.clearMarks('hint');
          await board.set(fen, false); board.lastMove(hist[hist.length - 1].uci);
          $('#exp').innerHTML = ''; say(''); resignBar(); resolve();
        };
      }
    });
  }
  // the thinking routine, checked: after your move, say what he can take (or "Safe"); the engine checks your answer
  const pieceOn = (fen, sq) => new Chess(fen).get(sq);
  board.onMove = async (uci, san, mv) => {
    if (busy || ended) return;
    if (!routine || bookHere) return commit(uci, san, mv);
    busy = true; board.disable(); moveSound(mv);
    const before = hist[hist.length - 1].fen, after = board.fen();
    const replyP = new Chess(after).isGameOver() ? Promise.resolve(null) : safe(engine.search(after, { nodes: 120000, multipv: 5 }));
    prompt(`Blunder check: ${san}`);
    say('After your move, can he win something? Tap the piece of yours he can take or win, or tap Safe.', 'warn');
    $('#gact').innerHTML = '<button type="button" id="safe">Safe</button>';
    let done = false;
    const off = board.onTap(sq => { const p = pieceOn(after, sq); if (p && p.color === color) answer(sq); });
    $('#safe').onclick = () => answer(null);
    async function answer(sq) {
      if (done) return; done = true; off();
      const r = await replyP; if (gone()) return;
      let danger = null, line = null, dangerLine = null;
      if (r && r.l.length) {
        line = r.l[0];
        const dg = dangerOf(after, line, color); // a piece is named only when his capture really wins it (the retake counted)
        if (dg) { danger = dg.sq; dangerLine = dg.line; }
      }
      checks++;
      const right = danger ? sq === danger : sq === null;
      if (right) checksRight++;
      const reply = line ? uciToSan(after, line.pv[0]) : '';
      if (!danger) {
        // the verdict is kept through his reply (commit clears the message): myTurn shows it with the next prompt
        if (right) { sfx.good(); carry = { t: 'Right: nothing of yours hangs.', cls: 'ok' }; } else carry = { t: `Nothing hangs on ${sq}: it is safe. Good that you looked.`, cls: '' };
        resignBar(); busy = false; return commit(uci, san, mv, true, r);
      }
      board.arrow(line.pv[0], 'bad'); board.mark(danger, 'hint');
      const piece = PIECE_NAME[pieceOn(after, danger).type] || 'piece';
      const what = line.t === 'm' ? `${reply} and it leads to mate`
        : dangerLine.length === 1 ? `${reply} wins your ${piece} on ${danger}` : `the line ${dangerLine.join(' ')} wins your ${piece} on ${danger}`;
      if (right) { sfx.good(); say(`Right: after ${san}, ${what}. Still want it?`, 'warn'); }
      else { sfx.bad(); say(`Careful: after ${san}, ${what}.`, 'bad'); }
      $('#gact').innerHTML = '<button type="button" class="alt" id="playit">Play it anyway</button><button type="button" id="takeback">Take it back</button>';
      $('#takeback').onclick = async () => { say(''); resignBar(); board.clearArrows(); board.clearMarks('hint'); await board.set(before, false); board.lastMove(hist[hist.length - 1].uci); prompt('Your move.'); busy = false; board.enable(color); };
      $('#playit').onclick = () => { say(''); resignBar(); board.clearArrows(); board.clearMarks('hint'); busy = false; commit(uci, san, mv, true, r); };
    }
  };
  async function commit(uci, san, mv, sounded = false, known = null) {
    if (busy || ended) return;
    busy = true; board.disable(); if (!sounded) moveSound(mv);
    const before = hist[hist.length - 1].fen, after = board.fen();
    if (new Chess(after).isGameOver() || threefold([...hist.map(h => h.fen), after])) { hist.push({ fen: after, uci, san }); movesLine(); myMoveDone(); return gameOver(); }
    prompt('…');
    const reply = known && known.l && known.l.length ? known : await safe(engine.search(after, { nodes: 120000, multipv: 5 }));
    if (gone()) return;
    if (!reply.l.length) { await board.set(before, false); board.lastMove(hist[hist.length - 1].uci); return stalled(() => { busy = false; board.enable(color); prompt('Your move.'); }); }
    // in your repertoire: a book move gets its reason; leaving the book gets corrected
    const wasBook = !!(bookHere && bookHere.next.has(san));
    if (bookHere) {
      const ply = hist.length - 1, books = [...bookHere.next];
      if (!coached && !bookHere.next.has(san) && !bookLeft) { const { P } = bookWhy(bookHere, ply, books[0]); bookLeft = { ply, san, bk: books[0], P }; if (P) metLines.add(P.id); }
      if (bookHere.next.has(san)) {
        const { why } = bookWhy(bookHere, ply, san);
        if (coached && why) { const note = `<p class="note">${esc(why)}</p>`; carry = carry ? { ...carry, html: (carry.html || '') + `<p class="note"><span>Book move ✓</span> <span>${esc(why)}</span></p>` } : { t: 'Book move ✓', cls: 'ok', html: note }; } // the blunder-check verdict stays the headline
      } else if (coached) {
        const bk = books[0], { P, why } = bookWhy(bookHere, ply, bk);
        bookLeft = { ply, san, bk, P }; if (P) metLines.add(P.id);
        sfx.bad(); prompt('Out of your repertoire');
        say(`${san} isn't your line. Here you play ${books.join(' or ')}.`, 'warn');
        $('#exp').innerHTML = `<div class="helpbox warn"><p><b>Why ${esc(bk)}</b></p><p>${esc(why || 'It is the move of your repertoire line.')}</p>${P ? `<p class="note">From your line "<span>${esc(P.name)}</span>"${pieceItem(P) ? '' : ' (not learned yet: it is in your tree)'}.</p>` : ''}</div>`;
        $('#gact').innerHTML = '<button type="button" class="alt" id="keepit">Keep my move</button><button type="button" id="usebook">Play the book move</button>';
        const mvB = new Chess(before).move(bk);
        $('#usebook').onclick = async () => { bookLeft = null; $('#exp').innerHTML = ''; say(''); resignBar(); await board.set(before, false); board.lastMove(hist[hist.length - 1].uci); board.arrow(mvB.from + mvB.to, 'good'); prompt(`Play ${bk} (green arrow).`); busy = false; board.enable(color); };
        $('#keepit').onclick = async () => { $('#exp').innerHTML = ''; say(''); resignBar(); bookTree = null; bookPlan = null; /* the plan of the line he did not play */ await board.set(after, false); board.lastMove(uci); busy = false; bookHere = null; busy = true; await afterChecks(); };
        showBelowBoard($('#msg'));
        return;
      }
    }
    return afterChecks();
    async function afterChecks() {
    const w0 = winFor(mine.l[0], color), w1 = winFor(reply.l[0], color), drop = w0 - w1;
    const best = mine.l[0].pv[0], bestSan = uciToSan(before, best);
    const blunder = drop >= 15 && !(w0 > 97 && w1 > 90) && uci !== best;
    const keep = async () => {
      if (drop >= 8 && uci !== best && !(w0 > 97 && w1 > 90)) swings.push({ fen: before, uci, san, best, bestSan, drop, mine, reply, lastUci: hist[hist.length - 1].uci });
      hist.push({ fen: after, uci, san }); keepGame(); movesLine(); myMoveDone();
      prevW = w1;
      if (coached && !wasBook && drop >= 4 && !blunder && uci !== best && !(w0 > 97 && w1 > 90)) {
        const bw = explainBetter({ fenBefore: before, best, betterLine: mine.l[0].pv, betterEval: mine.l[0], me: color, afterBadLine: reply.l[0], punishFirst: reply.l[0].pv[0], punishSan: uciToSan(after, reply.l[0].pv[0]), fenAfterBad: after });
        const t = `${san} ${drop >= 8 ? 'was a mistake' : 'was a little inaccurate'} (−${Math.round(drop)}%). Better was ${bestSan}.`;
        const html = `<div class="helpbox"><p><b>Why ${esc(bestSan)} was better</b></p>${bw.map(l => `<p>${esc(l)}</p>`).join('')}</div>`;
        carry = carry ? { ...carry, html: `<p class="note">${esc(t)}</p>${html}` } : { t, cls: 'warn', html }; // a blunder-check verdict stays the headline
      } else if (!blunder && !wasBook) say('');
      await engineTurn(reply);
    };
    const mistake = !wasBook && !blunder && drop >= 8 && uci !== best && !(w0 > 97 && w1 > 90);
    if (coached && (blunder || mistake) && !retryUsed) {
      retryUsed = true; sfx.bad();
      const mini = { startFen: before, color, san: [san], uci: [uci], clk: [], tc: '0', ev: [mine, { b: reply.l[0].pv[0], l: [reply.l[0]] }] };
      const ev = classifyGame(mini).events[0];
      const x = ev ? explain(mini, ev) : null;
      let why = x && ev.kind !== 'missed' ? lessBest(x, bestSan).filter(l => !l.includes('not counted')) : [];
      if (!why.length) why = blunder ? ['There is something much stronger here. Look at every check, capture and threat, for both sides.']
        : [[`After ${san}, his best answer is ${uciToSan(after, reply.l[0].pv[0])}, and your position gets worse:`, `${evalWords(reply.l[0])}.`], 'Think about your worst piece, his weak squares, and what your pawns want to do.'];
      prompt(blunder ? 'Blunder: one retry' : 'Mistake: one retry');
      say(dropLine(san, w0, w1), 'bad');
      $('#exp').innerHTML = `<div class="helpbox warn"><p><b>Why ${esc(san)} doesn't work</b></p>${why.map(sentences).join('')}<div id="demoBad"></div></div>`;
      $('#gact').innerHTML = '<button type="button" class="alt" id="keepit">Keep my move</button><button type="button" id="retry">Try again</button>';
      boardDemo($('#demoBad'), { start: after, moves: (reply.l[0].pv || []).slice(0, 4), me: color, firstLast: uci })(0);
      showBelowBoard($('#msg'));
      $('#retry').onclick = async () => {
        $('#exp').innerHTML = ''; say(''); resignBar();
        await board.set(before, false); board.lastMove(hist[hist.length - 1].uci);
        prompt('Your move: find something better.'); busy = false; board.enable(color);
      };
      $('#keepit').onclick = async () => {
        $('#exp').innerHTML = ''; resignBar();
        await board.set(after, false); board.lastMove(uci);
        await keep();
      };
      return;
    }
    await keep();
    }
  }
  function end(score, text) {
    if (ended) return;
    S.guard = null; stopClock(); if (tick) clearInterval(tick);
    ended = true; busy = true; board.disable(); board.onMove = null;
    if (persona) persona.forget(); else coachForget(); // (only this game's place: a bot's game leaves the coach's unfinished game alone)
    if (score === 1) sfx.good(); else if (score === 0) sfx.bad();
    if (!persona) S.meta.coachWindow = Math.max(0, Math.min(260, coachWindow() + (score === 1 ? -15 : score === 0 ? 20 : 0))); // (the coach's strength follows games against the coach only)
    const rec = S.meta.coach || { games: 0, wins: 0, draws: 0, losses: 0, asked: 0, spotted: 0 };
    if (!persona) { rec.games++; if (score === 1) rec.wins++; else if (score === 0) rec.losses++; else rec.draws++; }
    rec.asked += asked; rec.spotted += spotted; S.meta.coach = rec;
    addXP((score === 1 ? 40 : score === 0.5 ? 25 : 10) + spotted * 3);
    paceStop(1); const dl = daily(); dl.coach = (dl.coach || 0) + 1;
    saveMeta();
    // an exam game counts for your move cards like a real game (a coached game shows the book move, so it does not)
    if (!coached && hasRep() && hist.length > 2) { const gm = { id: 'coach-' + Date.now(), san: hist.slice(1).map(h => h.san), color, end: Date.now() / 1000 }, GT = treeForGame(gm); if (GT) gradeGameCards(gm, GT); }
    const top = swings.slice().sort((a, b) => b.drop - a.drop).slice(0, 3).sort((a, b) => hist.findIndex(h => h.fen === a.fen) - hist.findIndex(h => h.fen === b.fen));
    let practice = null;
    if (top[0]) {
      const big = swings.slice().sort((a, b) => b.drop - a.drop)[0];
      const mini = { startFen: big.fen, color, san: [big.san], uci: [big.uci], clk: [], tc: '0', ev: [big.mine, { b: big.reply.l[0].pv[0], l: [big.reply.l[0]] }] };
      const ev = classifyGame(mini).events[0];
      if (ev && PZ.VILLAIN_THEMES[ev.kind]) practice = ev.kind;
    }
    // lines from your repertoire you met but haven't learned: they go first in your openings queue
    const toLearn = [...metLines].map(pieceById).filter(P => P && !pieceItem(P));
    if (toLearn.length) { S.meta.learnFirst = [...new Set([...toLearn.map(P => P.id), ...(S.meta.learnFirst || [])])].slice(0, 20); saveMeta(); }
    if (routine) { rec.checks = (rec.checks || 0) + checks; rec.checksRight = (rec.checksRight || 0) + checksRight; saveMeta(); }
    prompt(text);
    say(score === 1 ? 'Won' : score === 0 ? 'Lost' : 'Draw', score === 1 ? 'ok' : score === 0 ? 'bad' : '');
    const opening = bookTree || bookLeft ? `<div class="helpbox ${bookLeft ? 'warn' : ''}"><p><b>Opening</b></p><p>${bookLeft ? `You left your repertoire at move ${Math.floor(bookLeft.ply / 2) + 1} with ${esc(bookLeft.san)}. Your line is ${esc(bookLeft.bk)}.` : 'You stayed in your repertoire as long as it went.'}</p>
      ${toLearn.length ? `<p><span>Lines you met that you haven't learned yet:</span> ${toLearn.map(P => `<bdi>${esc(P.name)}</bdi>`).join('; ')}. <span>They are now first in your openings plan.</span></p><div class="row"><button type="button" id="learnmet"><span>Learn</span> <bdi>${esc(toLearn[0].name)}</bdi></button></div>` : ''}</div>` : '';
    $('#exp').innerHTML = `${opening}${coached && asked ? `<p>Threats spotted: <b>${spotted} of ${asked}</b>.</p>` : ''}${routine && checks ? `<p>Blunder checks right: <b>${checksRight} of ${checks}</b>.</p>` : ''}
      ${persona ? personEnd() : `<p>Next game the engine plays ${coachStrength()}.</p>`}${clockReport()}
      ${top.length ? `<h3 style="margin:14px 0 8px">Your biggest swings</h3><div class="list">${top.map((sw, i) => `<button type="button" class="item" data-sw="${i}"><span><b>${esc(sw.san)}</b> <small>instead of ${esc(sw.bestSan)}</small></span><span class="tag loss">−${Math.round(sw.drop)}%</span></button>`).join('')}</div><div id="swing"></div>` : '<p>No big swings: a clean game.</p>'}`;
    $('#gact').innerHTML = `${practice ? '<button type="button" class="alt" id="prac">Practise it</button>' : '<button type="button" class="alt" id="done">Done</button>'}<button type="button" id="again">${persona ? esc(PERSON.endHtml(persona).againLabel) : 'New game'}</button>`;
    $('#again').onclick = () => go(persona ? persona.route : 'play');   // (not vPlay(): the session's history entry would stay, and Back would need two taps)
    if ($('#learnmet')) $('#learnmet').onclick = () => { const T = treeOf(toLearn[0]); const nx = treeNext(T); startLearn(nx || toLearn[0]); };
    if ($('#done')) $('#done').onclick = () => go('train');
    if (practice) $('#prac').onclick = () => drill({ title: `Practice: ${VILLAINS[practice].name}`, themes: PZ.VILLAIN_THEMES[practice], n: 10, showTheme: true });
    for (const b of view.querySelectorAll('[data-sw]')) b.onclick = async () => {
      const sw = top[+b.dataset.sw];
      const mini = { startFen: sw.fen, color, san: [sw.san], uci: [sw.uci], clk: [], tc: '0', ev: [sw.mine, { b: sw.reply.l[0].pv[0], l: [sw.reply.l[0]] }] };
      const ev = classifyGame(mini).events[0];
      const x = ev ? explain(mini, ev) : null;
      await board.set(sw.fen, false); board.lastMove(sw.lastUci); board.arrow(sw.uci, 'bad'); board.arrow(sw.best, 'good');
      $('#swing').innerHTML = `<div class="helpbox"><p><b>${esc(sw.san)} (red) instead of ${esc(sw.bestSan)} (green)</b></p>${x ? x.lines.map(l => `<p>${esc(l)}</p>`).join('') : ''}</div>`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  }
  // against a person's bot: where his book ended, and the way to his repertoire (the opponent's prep)
  function personEnd() { const e = PERSON.endHtml(persona); return `<div class="helpbox"><p><b>${esc(PBT.bookH)}</b></p><p>${esc(e.text)}</p><div class="row"><a class="btnlink quiet" href="${e.repHref}">${esc(e.repLabel)}</a></div></div>`; }
  // where your time went, and whether your long thinks paid off
  function clockReport() {
    if (!CK || !spentLog.length) return '';
    const sum = (a, b) => spentLog.filter(x => x.n >= a && x.n <= b).reduce((t, x) => t + x.ms, 0);
    const o = sum(1, 10), m = sum(11, 20), l = sum(21, 999);
    const long = spentLog.slice().sort((a, b) => b.ms - a.ms).slice(0, 3).filter(x => x.ms >= 30000);
    const badAt = new Set(swings.map(sw => { const i = hist.findIndex(h => h.fen === sw.fen); return i < 0 ? -1 : Math.floor(i / 2) + 1; }));
    const goal = CK.base >= 900000 ? 120000 : 90000;
    return `<div class="helpbox"><p><b>Your clock</b></p>
      <p>Moves 1–10: <b class="${o > goal ? 'loss' : 'win'}">${mmssMs(o)}</b> (goal: under ${mmssMs(goal)}). Moves 11–20: ${mmssMs(m)}. After move 20: ${mmssMs(l)}. Left at the end: ${mmssMs(myTime)}.</p>
      ${long.length ? `<p><span>Longest thinks:</span> ${long.map(x => `<span>move ${x.n} (${Math.round(x.ms / 1000)} s${badAt.has(x.n) ? ', and it was a mistake' : ''})</span>`).join(', ')}.</p>` : ''}
      ${long.some(x => badAt.has(x.n)) ? '<p>A long think ended in a mistake. When you think long, don\'t go deeper into your own idea: check his checks, captures and threats at the end of your line.</p>' : o > goal ? '<p>The opening took too long. Learn your lines until they are fast, and keep the time for the middlegame.</p>' : '<p>Good time use.</p>'}</div>`;
  }
  if (resume && hist.length >= 2 && color === 'b' && hasRep() && !persona) bookTree = slotBook(hist[1].san === 'e4' ? 'e4' : 'd');
  if (resume) movesLine();
  if (persona) keepGame(); // (from the start, so a reload before the first move keeps the colour and the clock)
  engine.start().then(() => (resume && gameOver()) || (hist[hist.length - 1].fen.split(' ')[1] === color ? myTurn() : engineTurn())).catch(err => say('The engine could not start: ' + err.message, 'bad'));
}

// Play a person (js/persbotui.js): the entry, a player's card, his repertoire; the game itself is coachGame with a `persona`
const PERSON = makePersonUI({ S, view, $, esc, nm, ic, topbar, go, saveMeta, store, scoutGames, lineText, coachGame, clockChoices, at: AT, fresh: () => !FROM, accuracy: g => { const a = accuracy(g); return a && typeof a.me === 'number' ? a.me : null; },
  ownRecords: () => S.games, labelsOf: g => { const l = S.labels[g.id]; return l && !l.lazy ? l : null; }, myName: () => USER,
  fallback: async fen => { try { await engine.start(); const r = await engine.search(fen, { nodes: 60000, multipv: 5 }); return r.l.length ? pickReply(r, fen, '1500') : null; } catch (e) { return null; } } });

/* ---- lessons ---- */
const lessonItem = L => S.deck['l-' + L.id];
const lessonTag = L => { const it = lessonItem(L); if (!it) return ''; const d = Math.round((new Date(it.due + 'T12:00') - new Date(localDate() + 'T12:00')) / 864e5); return d <= 0 ? 'Review now' : d === 1 ? 'Review tomorrow' : `Review in ${d} days`; };
const lessonDue = () => LESSONS.filter(L => lessonItem(L) && !lessonItem(L).retired && lessonItem(L).due <= localDate());
// the next lesson: at 1500 and above the Fundamentals are skipped (they stay in the list to open any time)
const lessonNext = () => { const lv = myLevel() || 1500; return LESSONS.find(L => !lessonItem(L) && !L.calc && !(lv >= 1500 && L.track === 'Fundamentals')) || LESSONS.find(L => !lessonItem(L) && !L.calc); };
// Lessons: the next one first, the ones to do by track, the finished ones folded
async function vLessons() {
  const tracks = [...new Set(LESSONS.map(L => L.track))];
  const due = lessonDue(), newOk = PL.newLessonsLeft(daily().lessonNew) > 0, next = newOk ? lessonNext() : null, pick = due[0] || next;
  const row = L => GU.rowHtml({ href: `#lesson-${L.id}`, title: esc(L.name), side: lessonTag(L) });
  const dueList = due.length > 1 ? due : [], listed = new Set(dueList.map(L => L.id)); // (one row per thing: what is due is not listed again below)
  const done = LESSONS.filter(L => lessonItem(L) && !listed.has(L.id));
  const folds = tracks.map(t => { const of = LESSONS.filter(L => L.track === t && !lessonItem(L)), k = 'ls-' + t;
    return of.length ? LU.foldHtml({ k, title: t, side: String(of.length), open: foldOpen(k, pick && pick.track === t), body: GU.listHtml(of.map(row)) }) : ''; }).join('');
  const dueFold = dueList.length ? LU.foldHtml({ k: 'ls-due', title: 'Due for review', side: String(dueList.length), open: foldOpen('ls-due'), body: GU.listHtml(dueList.map(row)) }) : '';
  underLearn({ page: 'lessons', title: 'Lessons',
    main: pick ? { label: due.length ? 'Review the lesson' : 'Start the lesson', why: `<span>${esc(pick.name)}</span>` } : null,
    top: !pick && !newOk && lessonNext() ? '<p class="note">2 new lessons today. More tomorrow.</p><p class="note">Ideas stick better spaced out. Your lesson reviews are open any time.</p>' : '',
    body: `${dueFold}${folds}${done.length ? LU.foldHtml({ k: 'ls-done', title: 'Finished', side: String(done.length), open: foldOpen('ls-done'), body: GU.listHtml(done.map(row)) }) : ''}` });
  wireMain(pick && (() => go('lesson-' + pick.id)));
}
// one easy example for the lesson page: the lowest-rated short puzzle of the theme
function lessonExample(L) { const all = PZ.themeList(L.theme).slice().sort((a, b) => a.rating - b.rating); const short = all.filter(p => p.moves.length <= 4); return short[Math.min(3, short.length - 1)] || all[0]; }
async function vLesson(id, part) {
  if (id === 'safetake') return location.replace('#lesson-swap');
  if (id === 'ctrades' || id === 'simplify') return location.replace('#lesson-finish');
  const inPlan = id === 'finish' && part === 'day'; // #lesson-finish-day, Today's way into the long lesson: PLAN_STEPS a day (lessonPlace)
  if (inPlan && S.deck['l-finish']) return location.replace('#lesson-finish');
  const L = LESSONS.find(x => x.id === id); if (!L) return go('lessons');
  // at most 2 new lessons a day (learning review 2026-12-17, finding 8: 12 lessons in 35 minutes); reviews are never held back
  if (!lessonItem(L) && !L.build && !PL.newLessonsLeft(daily().lessonNew)) {
    resultScreen(L.name, 'lessons', '2 new lessons today', '<p>Ideas stick better spaced out: this one is first in line tomorrow. Your lesson reviews are open any time.</p>', '<button type="button" id="hub">All lessons</button>');
    $('#hub').onclick = () => go('lessons'); return;
  }
  // the calculation lessons count in the Calculation block, this one in Your games; a lesson of puzzles has its own pace; lessonSkill: the skill it trains
  paceStart(L.id === 'bcheck' || L.id === 'swap' || L.id === 'histhreats' ? 'calc' : L.id === 'finish' ? 'convlesson' : PL.lessonKind(L), 1, lessonSkill(L));
  if (L.build && L.id === 'swap') { view.innerHTML = `${topbar(L.name, { sub: L.track, close: 'lessons' })}${motion.skeleton('lesson')}`; await ensureSwapStatic(); await ensurePuzzles(); if (location.hash !== '#lesson-swap') return; return vCourse(swapCourse(L)); }
  if (L.build && L.id === 'finish') { view.innerHTML = `${topbar(L.name, { sub: L.track, close: 'lessons' })}${motion.skeleton('lesson')}`; const C = await finishCourse(L); if (location.hash !== (inPlan ? '#lesson-finish-day' : '#lesson-finish')) return; return vCourse(inPlan ? { ...C, inParts: true } : C); }
  if (L.build && L.id === 'bcheck') return vCourse(bcCourse(L));
  if (L.build && L.id === 'histhreats') return vCourse(thrCourse(L));
  if (L.kind === 'course') return vCourse(L);
  if (L.kind === 'threat') { view.innerHTML = `${topbar(L.name, { sub: L.track, close: 'lessons' })}${motion.skeleton('lesson')}`; return vThreatLesson(L); }
  if (L.source === 'games') { view.innerHTML = `${topbar(L.name, { sub: L.track, close: 'lessons' })}${motion.skeleton('lesson')}`; return vGameLesson(L); }
  view.innerHTML = `${topbar(L.name, { sub: L.track, close: 'lessons' })}<p class="soft" style="margin-top:12px">Loading puzzles…</p>`;
  await ensurePuzzles();
  if (location.hash !== '#lesson-' + id) return;
  const ex = lessonExample(L);
  if (!ex) return lessonSession(L, null);
  const c = new Chess(ex.fen); const s0 = ex.moves[0]; c.move({ from: s0.slice(0, 2), to: s0.slice(2, 4), promotion: s0[4] || 'q' });
  const me = c.turn();
  view.innerHTML = `${topbar(L.name, { sub: L.track, close: 'lessons' })}
    <div class="boardwrap"><div class="board" id="b"></div>${navHtml()}</div>
    <section class="panel"><p class="prompt">The idea</p>${L.idea.map(t => `<p>${esc(t)}</p>`).join('')}
    <div class="helpbox"><p><b>An example: ${me === 'w' ? 'White' : 'Black'} to move</b></p><div id="demo"></div></div></section>
    <div class="actions"><button type="button" id="start">Solve 8 puzzles</button></div>`;
  board = new Board($('#b'), { fen: c.fen(), orientation: me });
  board.lastMove(s0);
  anaHere(() => ({ start: ex.fen, moves: [s0], color: me }));
  { const dr = boardDemo($('#demo'), { start: c.fen(), moves: ex.moves.slice(1), me, firstLast: s0 }); dr(0); boardNav({ at: () => dr.at(), n: () => dr.n(), go: p => dr(p), noLive: true }); }
  $('#start').onclick = () => lessonSession(L, ex.id);
}

/* ---- the long warm-up lesson inside the training plan (#lesson-finish-day, L.inParts): PLAN_STEPS steps a day, on from there the next
   day. Its place is S.meta.lessonAt[id] = { step, by } (synced; js/merge.js: the furthest step wins), forgotten when the lesson is
   finished. Opened from Lessons it runs in full. ---- */
const PLAN_STEPS = 8;
const lessonPlace = id => (S.meta.lessonAt || {})[id] || { step: 0, by: {} };
function keepPlace(id, step, by) { S.meta.lessonAt = { ...S.meta.lessonAt, [id]: { step: Math.max(lessonPlace(id).step, step), by: { ...by } } }; saveMeta(); }
function partDone(L, i, score) {
  daily().convDone = 1; keepPlace(L.id, i, score.by); AT.clear('course:' + location.hash);
  resultScreen(L.name, 'lessons', 'Done for today', `<p>${esc(`You did ${i} of ${L.steps.length} steps. The lesson goes on from here tomorrow.`)}</p>`, '', { cheer: false });
}

/* ---- step-by-step lessons (courses.js): show on the board, then you find the move or pick the idea ---- */
function vCourse(L, i, score) {
  const flow = 'course:' + location.hash, cid = contentId(L.steps.map(s => `${s.t}|${s.fen || ''}`));
  if (i === undefined) { // opened (or reloaded): at the step he was on
    const at = AT.load(flow, cid); i = at ? at.step : 0; score = { by: (at && at.by) || {} };
    if (L.inParts) {
      const p = lessonPlace(L.id), dl = daily();
      i = Math.max(i, Math.min(p.step, L.steps.length - 1)); score = { by: { ...p.by, ...score.by } };
      if (dl.convTo === undefined) dl.convTo = i + PLAN_STEPS; // where today's part ends
      S.fromPlan = true; // (only the plan leads here: after a reload its end still says "Next in plan")
    }
  }
  const st = L.steps[i]; if (!st) { AT.clear(flow); return courseFinish(L, score); }
  if (L.inParts && i >= daily().convTo) return partDone(L, i, score);
  const keep = () => { AT.save(flow, cid, i, { by: score.by }); if (L.inParts) keepPlace(L.id, i, score.by); };
  keep();
  if (window.__ct) window.__ct.step = st;
  const n = L.steps.length;
  const me = st.me || (st.fen ? st.fen.split(' ')[1] : 'w');
  view.innerHTML = `${topbar(L.name, { sub: L.track, cnt: `${i + 1} / ${n}`, pct: i / n * 100, close: L.close || 'lessons' })}
    ${st.fen ? `<div class="boardwrap"><div class="board" id="b"></div>${st.t === 'show' && st.moves ? navHtml() : ''}</div>` : ''}
    <section class="panel">${st.title ? `<p class="prompt">${esc(st.title)}</p>` : ''}${st.src ? `<p class="note">${st.src}</p>` : ''}${(st.text || []).map(t => `<p>${esc(t)}</p>`).join('')}
      ${st.t === 'show' && st.moves ? '<div class="helpbox"><div id="demo"></div></div>' : ''}
      ${st.t === 'find' ? `<p class="msg" id="msg">${esc(st.ask || (me === 'w' ? 'White to move. Find the move.' : 'Black to move. Find the move.'))}</p><div id="why" class="explain"></div>` : ''}
      ${st.t === 'pick' ? `<p class="prompt" style="font-size:calc(17px*var(--desk-scale,1))">${esc(st.q)}</p><div id="qopts"${st.chips ? ' class="chips" dir="ltr"' : ''}>${shuffle(st.options.map((o, k) => k)).map(k => `<button type="button" data-k="${k}">${esc(st.options[k].t)}</button>`).join('')}</div><div id="why" class="explain"></div>` : ''}
      ${st.t === 'sum' ? `<div class="helpbox"><p><b>Remember</b></p>${st.points.map(t => `<p><span data-notr>• </span>${esc(t)}</p>`).join('')}</div>` : ''}
    </section>
    <div class="actions"><button type="button" class="alt" id="cprev" ${i ? '' : 'disabled'}>Back</button>${st.t === 'find' && !st.noHint ? '<button type="button" class="alt" id="chint">Hint</button>' : ''}<button type="button" id="cnext" ${st.t === 'find' || st.t === 'pick' ? 'disabled' : ''}>${i === n - 1 ? 'Finish' : 'Next'}</button></div>`;
  const rec = f => { if (!score.by[i]) { score.by[i] = { f }; keep(); } };   // a step is scored once, by its first try, however often you come back to it
  // Analyze from here: a shown position at once; a question (find the move, pick the idea) once it is answered or the move is shown
  let open = st.t === 'find' || st.t === 'pick', shownU = null;
  $('#cprev').onclick = () => vCourse(L, i - 1, score);
  $('#cnext').onclick = () => vCourse(L, i + 1, score);
  if (st.t === 'pick') {
    let first = true;
    for (const b of view.querySelectorAll('#qopts [data-k]')) b.onclick = () => {
      const o = st.options[+b.dataset.k];
      if (first) { rec(o.ok ? 1 : 0); first = false; }
      b.classList.add(o.ok ? 'right' : 'wrong'); o.ok ? sfx.good() : sfx.bad(); buzz(o.ok ? 30 : 80);
      { const w = [].concat(o.why); $('#why').innerHTML = `<div class="helpbox ${o.ok ? '' : 'warn'}"><p><b>${o.ok ? 'Right.' : 'Not quite.'}</b> ${esc(w[0])}</p>${w.slice(1).map(t => `<p>${esc(t)}</p>`).join('')}</div>`; }
      if (o.san && board) { board.clearArrows && board.clearArrows(); const c = new Chess(st.fen); try { const mv = c.move(o.san); board.arrow(mv.from + mv.to, o.ok ? 'good' : 'bad'); } catch (e) { /* not a move */ } }
      if (o.ok) {
        open = false; for (const x of view.querySelectorAll('#qopts button')) x.disabled = true; $('#cnext').disabled = false;
        // (scroll by what the answer lacks under the bar, no more: otherwise the options jumped up under the finger for nothing)
        // (measured on the next frame: the Hebrew takes the English text's place after this handler, and its lines are not as many)
        requestAnimationFrame(() => {
          const why = $('#why'), bar = view.querySelector('.actions'); if (!why || !bar) return;
          const under = why.getBoundingClientRect().bottom - bar.getBoundingClientRect().top;
          if (under > 0) window.scrollBy({ top: under + 8, behavior: 'smooth' });
        });
      }
    };
  }
  if (!st.fen) return;
  board = new Board($('#b'), { fen: st.fen, orientation: st.flip ? (me === 'w' ? 'b' : 'w') : me, onMove: uci => onMove(uci) });
  anaHere(() => (open ? null : { start: st.fen, moves: shownU ? [shownU] : [], color: st.flip ? (me === 'w' ? 'b' : 'w') : me }));
  const paint = () => { for (const [u, k] of st.arrows || []) board.arrow(u, k || 'info'); for (const q of st.marks || []) board.mark(q, 'zone'); if (st.last) board.lastMove(st.last); };
  paint();
  if (st.t === 'show' && st.moves) {
    const c = new Chess(st.fen), ucis = [];
    for (const m of st.moves) { const mv = c.move(m); ucis.push(mv.from + mv.to + (mv.promotion || '')); }
    const dr = boardDemo($('#demo'), { start: st.fen, moves: ucis, me, notes: st.notes, marks: st.marks }); dr(0);
    boardNav({ at: () => dr.at(), n: () => dr.n(), go: p => dr(p), noLive: true });
  }
  let tries = 0, hinted = false;
  const mine = board, left = () => board !== mine || !$('#cnext');   // he went on (or away) while the board was drawing
  async function onMove(uci) {
    const c = new Chess(st.fen); let mv;
    try { mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { return; }
    board.disable();
    let verdict = st.accept.includes(mv.san) ? 'right' : 'wrong', also = false;
    // a position of his own (js/ownstruct.js): the stored analysis may not name every good move, so the engine looks before anything is
    // said or kept; the move he played in the game needs no look
    if (verdict === 'wrong' && st.own && mv.san !== st.own.played) {
      await board.play(uci, false); if (left()) return;
      const slow = setTimeout(() => { if (!left()) $('#msg').textContent = 'Checking your move…'; }, 300);
      verdict = await judgeOwnMove(st.fen, mv.san, st.accept[0], engine.search);
      clearTimeout(slow); if (left()) return;
      also = verdict === 'right';
    }
    if (verdict === 'unknown') {   // not scored, also when he comes back to it: the better move is shown, his is not called wrong
      if (!score.by[i]) { score.by[i] = { f: 0, skip: true }; keep(); }
      return shownAfter(uci, mv.san, true);
    }
    if (verdict === 'right') {
      rec(tries ? 0 : 1); open = false; shownU = mv.from + mv.to + (mv.promotion || '');
      sfx.good(); buzz(30); if (!also) await board.play(uci, false);
      if (left()) return;
      $('#msg').className = 'msg ok'; $('#msg').textContent = also ? T.rightAlt(st.accept[0]) : `${mv.san}: right.`;
      $('#why').innerHTML = `<div class="helpbox">${[].concat(st.why).map(t => `<p>${esc(t)}</p>`).join('')}</div>`;
      $('#cnext').disabled = false; if ($('#chint')) $('#chint').disabled = true; showBelowBoard($('#why'));
      return;
    }
    rec(0);
    tries++; sfx.bad(); buzz(80);
    if (st.once) return shownAfter(uci, mv.san);
    $('#msg').className = 'msg bad';
    const own = st.wrong && st.wrong[mv.san];
    $('#msg').textContent = own || (tries >= 2 ? `${mv.san} is not it.` : `${mv.san} is not it. Look again.`);
    if (tries >= 2) $('#msg').insertAdjacentHTML('beforeend', ` <span>Play ${esc(st.accept[0])} (green arrow).</span>`);
    // a move the lesson has no words for: what the engine sees wrong with it takes the place of "X is not it"
    if (!own) { const n = tries; whyWrong(st.fen, uci, me).then(why => { if (why && !left() && n === tries && $('#msg.bad')) $('#msg').innerHTML = `<span>${esc(why)}</span> <span>${n >= 2 ? `Play ${esc(st.accept[0])} (green arrow).` : 'Look again.'}</span>`; }); }
    await board.set(st.fen, false); if (left()) return; paint();   // set() clears the arrows and marks, so the green arrow and the hint squares go on after it
    if (tries >= 2) { const a = new Chess(st.fen).move(st.accept[0]); board.arrow(a.from + a.to, 'good'); open = false; if ($('#chint')) $('#chint').disabled = true; } // the move is shown: the question is over
    if (hinted) for (const q of st.hintSq || []) board.mark(q, 'hint');
    board.enable(me);
  }
  // one try (a check, or the move of a plan already picked): what is wrong with his move, then the right one with its reason
  async function shownAfter(uci, san, unsure = false) {
    open = false; const sid = SID;
    $('#msg').className = unsure ? 'msg' : 'msg bad'; $('#msg').textContent = unsure ? "Couldn't check that move." : `${san} is not it.`;
    await board.set(st.fen, false); if (left()) return; paint();
    const a = new Chess(st.fen).move(st.accept[0]); board.arrow(a.from + a.to, 'good');
    $('#why').innerHTML = `<div class="helpbox"><p><b><span>The move:</span> <span data-notr>${esc(st.accept[0])}</span></b></p>${[].concat(st.why).map(t => `<p>${esc(t)}</p>`).join('')}</div>`;
    $('#cnext').disabled = false; showBelowBoard($('#why'));
    if (unsure) return;
    const wrong = await whyWrong(st.fen, uci, me);
    if (sid === SID && wrong && $('#why')) $('#why').insertAdjacentHTML('afterbegin', `<div class="helpbox warn"><p>${esc(wrong)}</p></div>`);
  }
  if (st.t === 'find') {
    board.enable(me);
    if ($('#chint')) $('#chint').onclick = () => { if (st.hint) { $('#why').innerHTML = `<div class="helpbox"><p>${esc(st.hint)}</p></div>`; } for (const q of st.hintSq || []) board.mark(q, 'hint'); hinted = true; rec(0); tries = Math.max(tries, 1); };
  }
}
function courseFinish(L, score) {
  if (L.onFinish) return L.onFinish(score);
  const steps = Object.values(score.by), total = steps.length || 1, right = steps.reduce((n, x) => n + x.f, 0);
  lessonFinish(L, right, total, '');
}
function lessonSession(L, skipId) {
  const P = puzState();
  drill({
    title: L.name, themes: [L.theme], showTheme: true,
    // eight puzzles from easy to hard, around your puzzle rating: from 100 under it to 150 over it (js/puzzles.js pickLesson;
    // learning review 2026-12-17: they started 400 under it, so a 1919 solver got puzzles of about 1520-1750)
    preset: () => PZ.pickLesson(PZ.themeList(L.theme), P.rating, 8, new Set([...P.seen, skipId])),
    onFinish: (right, total, delta) => lessonFinish(L, right, total, `Puzzle rating ${delta >= 0 ? '+' : ''}${delta}.`),
  });
}
function lessonFinish(L, right, total, extra = '') {
  const ok = right >= Math.ceil(total * 0.75), first = !lessonItem(L); // first: its first finish (confetti then, or on a repeat at 100%)
  if (ok) addXP(20, 'lesson');
  let it = lessonItem(L);
  const dl0 = daily();
  if (!it) { it = { id: 'l-' + L.id, kind: 'lesson', lesson: L.id, due: addDays(localDate(), ok ? 3 : 1), step: ok ? 1 : -1, reps: 1, lapses: ok ? 0 : 1, learnedAt: Date.now() }; S.deck[it.id] = it; store.put('deck', it.id, it).catch(() => {}); if (!L.build) dl0.lessonNew = (dl0.lessonNew || 0) + 1; }
  else grade(it, ok);
  if (L.id === 'finish') for (const id of ['l-ctrades', 'l-simplify']) { const d = S.deck[id]; if (d && !d.retired) { d.retired = true; store.put('deck', d.id, d).catch(() => {}); } } // the old lessons it replaces never come due again (as l-safetake)
  if (S.meta.lessonAt) delete S.meta.lessonAt[L.id];
  const dl = daily(); dl.lesson = (dl.lesson || 0) + 1; saveMeta();
  const nx = lessonDue().filter(x => x !== L)[0] || (PL.newLessonsLeft(dl.lessonNew) ? lessonNext() : null);
  resultScreen(L.name, 'lessons', `${right} of ${total} solved`,
    `<p>${ok ? 'You have the idea. It comes back in a few days so it stays.' : 'Not solid yet: this lesson comes back tomorrow.'} ${extra}</p>`,
    `<button type="button" class="alt" id="back">All lessons</button>${L.practice ? `<button type="button" id="prac">${esc(L.id === 'swap' ? ST.practice : L.id === 'finish' ? CT.practise : L.id === 'histhreats' ? TT.practise : T.practice)}</button>` : ''}${nx ? `<button type="button" id="nxl">Next: <span>${esc(nx.name)}</span></button>` : ''}`, { cheer: first || (total > 0 && right === total) });
  $('#back').onclick = () => go('lessons');
  if (L.practice) $('#prac').onclick = () => go(L.practice);
  if (nx) $('#nxl').onclick = () => go('lesson-' + nx.id);
}

// What is wrong with a move, in a sentence, if it is clearly bad (a near-miss gets no explanation,
// so the exercise isn't given away). Returns '' when the move is fine or only slightly worse. The words: whyNotText (js/explain.js).
async function whyNotMove(fen, uci, me, bestW = null, force = false, best = null) {
  const c = new Chess(fen);
  try { c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { return ''; }
  if (c.isGameOver()) return '';
  let r; try { r = await engine.search(c.fen(), { nodes: 150000, multipv: 1 }); } catch (e) { return ''; }
  if (!r.l.length) return '';
  return whyNotText({ fen, uci, me, line: r.l[0], bestW, force, best });
}

// Why the wrong move he just played is wrong, as one sentence for the screen at once (never naming the better move): what his reply costs
// (whyNotText), else the first of moveWhy's reasons that points at the board, else his reply and what it does to your chances.
// `mine`: the search of the position before the move ({ b, l }), searched here when the screen has none. '' when the engine cannot say.
const soon = p => Promise.race([p, new Promise(r => setTimeout(r, 2500, ''))]); // an answer never waits longer than this for its reason (a slow phone, an engine still loading)
async function whyWrong(before, uci, me, mine = null) {
  const c = new Chess(before); let m;
  try { m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { return ''; }
  if (c.isGameOver()) return '';
  let reply; try { reply = (await engine.search(c.fen(), { nodes: 150000, multipv: 1 })).l[0]; } catch (e) { return ''; }
  if (!reply || !reply.pv || !reply.pv.length) return '';
  if (!mine) try { mine = await engine.search(before, { nodes: 150000, multipv: 1 }); } catch (e) { mine = null; }
  return wrongWhy({ before, uci, me, san: m.san, after: c.fen(), reply, mine });
}

/* ---- is it safe to take? ---- */
let L2 = null;
async function loadL2() { if (!L2) L2 = await (await fetch('data/lessons2.json')).json(); await seedOppReady(); return L2; }
function lessonIntro(L, ex, start, label) {
  view.innerHTML = `${topbar(L.name, { sub: L.track, close: 'lessons' })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt">The idea</p>${L.idea.map(t => `<p>${esc(t)}</p>`).join('')}</section>
    <div class="actions"><button type="button" id="start">${esc(label)}</button></div>`;
  board = new Board($('#b'), { fen: ex.fen, orientation: ex.me });
  $('#start').onclick = start;
}
// The lessons' "mine" positions (data/lessons2.json, positional.json, rookend.json) come from the owner's games (S.meta.owner): for anyone
// else they are just real games. They ship without his opponents' names, only the game's end time: his own copy of the game names them,
// from one map of end time -> opponent over his games and his seed file (a pruned game is still named), made again when the games change.
const ownGames = () => !!S.meta.owner;
let OPPS = null;
function oppOfEnd(end) {
  if (!OPPS || OPPS.v !== (S.gamesV || 0)) { const m = new Map(S.seedOpp || []); for (const g of S.games) if (!m.has(g.end)) m.set(g.end, g.opp); OPPS = { v: S.gamesV || 0, m }; }
  return OPPS.m.get(end) || '';
}
const mineOpp = x => oppOfEnd(x.end || (x.game && x.game.end));
// the owner's seed names his games even before its games are in (its file is read once; loadSeed takes the same request)
async function seedOppReady() {
  if (!ownGames() || S.seedOpp || !seedUrl()) return;
  try { const seed = await seedFetch(seedUrl()); if (!S.seedOpp) { S.seedOpp = new Map(seed.map(g => [g.end, g.opp])); S.gamesV = (S.gamesV || 0) + 1; } } catch (e) { /* named from his games alone */ }
}
// a master game's title, "White vs Black, 1909": each name isolated and kept as written, "vs" a word of its own (Hebrew: "נגד")
const vsTitle = t => { const m = /^(.+?) vs (.+?)(, \d{4})?$/.exec(t); return m ? `<bdi data-notr>${esc(m[1])}</bdi> <span>vs</span> <bdi data-notr>${esc(m[2])}</bdi>${m[3] || ''}` : `<bdi data-notr>${esc(t)}</bdi>`; };
const srcLine2 = x => x.src === 'master' ? `From ${vsTitle(x.title)}` : ownGames() && mineOpp(x) ? `From your game against <span data-notr>${esc(mineOpp(x))}</span>` : 'From a real game';
/* ---- what does he want? spot the threat, then stop it ---- */
async function vThreatLesson(L) {
  const all = (await loadL2()).threat || []; if (location.hash !== '#lesson-' + L.id) return;
  if (all.length < 4) { resultScreen(L.name, 'lessons', 'Coming soon', '<p>The positions for this lesson are still being prepared.</p>', '<button type="button" id="hub">Back</button>'); $('#hub').onclick = () => go('lessons'); return; }
  const mine = all.filter(x => x.src === 'mine'), ms = all.filter(x => x.src !== 'mine');
  const list = shuffle([...shuffle(mine).slice(0, 3), ...shuffle(ms).slice(0, 5)]);
  lessonIntro(L, list[0], () => threatStep(L, list, 0, 0), `${list.length} positions: his threat, then your answer`);
}
function threatStep(L, list, i, right) {
  cleanup();
  if (i >= list.length) return lessonFinish(L, right, list.length);
  const x = list[i], him = x.me === 'w' ? 'b' : 'w', sid = SID;
  let stage = 1, okAll = true, hinted = false, tries = 0;
  view.innerHTML = bsHtml(topbar(L.name, { subHtml: srcLine2(x), cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: 'lesson-' + L.id }));
  board = new Board($('#b'), { fen: x.nullFen, orientation: x.me, onMove: uci => move(uci) });
  const t = new Chess(x.nullFen).move({ from: x.threatPv[0].slice(0, 2), to: x.threatPv[0].slice(2, 4), promotion: x.threatPv[0][4] || 'q' });
  const position = async () => { // the step's position; step 2 keeps his threat as a red arrow
    await board.set(stage === 1 ? x.nullFen : x.fen, false); if (sid !== SID) return;
    board.clearMarks(); board.clearArrows(); if (stage === 2) board.arrow(t.from + t.to, 'bad');
    board.enable(stage === 1 ? him : x.me);
  };
  const ask = () => {
    hinted = false;
    bsSet(view, 'ask', { prompt: stage === 1 ? 'Step 1: If it were his move, what would he play? Move his piece.' : `Step 2: He threatens ${x.threatSan}. Stop it, or do something stronger.`,
      msg: '', say: '', why: '', small: '', act: btns(['hintb', 'Hint', 'alt']) });
    menuAdd(view, [stage === 1 && ['look', 'Where to look']]);
    if ($('#look')) $('#look').onclick = () => { $('#msg').textContent = 'Look for his checks, captures and attacks.'; };
    $('#hintb').onclick = () => { // the first tap marks the piece that moves, the second shows the answer: both count as a miss
      if (hinted) return stage === 1 ? finish1(false, null) : finish2(false, null);
      hinted = true; okAll = false;
      board.mark((stage === 1 ? x.threatPv[0] : x.defendPv[0]).slice(0, 2), 'hint'); hintNext();
      bsSet(view, 'ask', { prompt: '', msg: 'The marked piece moves. It counts as a miss.' });
    };
  };
  // not yet: one sentence, "Show me" gives the answer, Try again (or just move again)
  const again = (say, giveUp) => {
    bsSet(view, 'wrong', { say, act: btns(['show', 'Show me', 'alt'], ['retry', 'Try again']) });
    $('#retry').onclick = () => { ask(); position(); };
    $('#show').onclick = () => { giveUp(); $('#show').click(); };
  };
  // the end of a step: one word, one sentence; "Show me" plays the line
  const answer = ({ ok, uci, say, small = '', from, moves, next }) => {
    board.disable(); board.clearMarks();
    if (ok) sfx.good(); else sfx.bad();
    const [id, label, fn] = next;
    const paint = () => {
      bsSet(view, ok ? 'right' : 'wrong', { msg: ok ? 'Right' : uci ? 'Not this' : 'Answer', say, why: '', small, act: btns(['show', 'Show me', 'alt'], [id, label]) });
      menuAdd(view, []);
      $(`#${id}`).onclick = fn;
      $('#show').onclick = () => { board.disable(); board.clearArrows(); showLine(view, { demo: boardDemo, start: from, moves, me: x.me, done: [id, label], onDone: fn, onBack: paint }); };
    };
    paint();
  };
  const finish1 = async (ok, uci) => {
    if (!ok) okAll = false;
    // a wrong guess: what his threat does, as far as the board proves it
    answer({ ok, uci, say: (!ok && moveSay(x.nullFen, x.threatPv[0], false)) || `His threat is ${x.threatSan}.`, small: ok && hinted ? 'With a hint it counts as a miss.' : '', from: x.nullFen, moves: x.threatPv,
      next: ['s2', 'Now stop it', () => { stage = 2; ask(); position(); }] });
    if (!ok) { await board.set(x.nullFen, false); if (sid === SID && stage === 1 && $('.bs').dataset.bs !== 'show') board.arrow(t.from + t.to, 'bad'); }
  };
  const finish2 = (ok, uci, why = '') => {
    if (stage === 3) return; stage = 3;
    if (!ok) okAll = false;
    if (okAll) { right++; addXP(8); }
    const best = `The best answer is ${x.defendSan}.`, short = why && words(why) <= 16;
    answer({ ok, uci, say: ok ? 'That deals with it.' : short ? why : best, small: ok ? (hinted ? 'With a hint it counts as a miss.' : '') : short ? esc(best) : why ? esc(why) : '',
      from: x.fen, moves: x.defendPv, next: ['nx', 'Next', () => threatStep(L, list, i + 1, right)] });
  };
  async function move(uci) {
    if (stage === 3) return;
    if ($('#retry')) ask();
    if (stage === 1) {
      if (x.threat.includes(uci)) return finish1(true, uci);
      tries++;
      if (tries >= 2) return finish1(false, uci);
      sfx.bad(); again('Not his strongest idea. What is loose near your king?', () => finish1(false, null));
      await position(); return;
    }
    if (x.defend.includes(uci)) return finish2(true, uci);
    board.disable(); bsSet(view, 'checking', { msg: 'Checking…', act: '' });
    const why = await whyNotMove(x.fen, uci, x.me, winFor({ t: 'c', v: x.me === 'w' ? x.ev : -x.ev }, x.me), false, { t: 'c', v: x.me === 'w' ? x.ev : -x.ev, pv: x.defendPv });
    if (sid !== SID || stage !== 2) return;
    if (why || tries >= 3) return finish2(false, uci, why);
    tries++; sfx.bad(); again('Playable, but there is something better.', () => finish2(false, null));
    await position();
  }
  ask();
  board.enable(him);
}

// Positional lessons: positions from your own games
let POSITIONAL = null;
async function loadPositional() { if (!POSITIONAL) POSITIONAL = await (await fetch('data/positional.json')).json(); await seedOppReady(); return POSITIONAL; }
const CONCEPT_HINT = { openfile: 'Which file has none of your pawns on it?', break: 'Which pawn move would attack one of his pawns?', isolated: 'Which of his pawns has no pawns next to it?', chain: 'Which of his chain pawns has no pawn protecting it?', storm: 'Which pawn or piece goes towards his king?', develop: 'Which piece is still at home, or is your king still in the middle?', outpost: 'Which square can his pawns never attack?', rook7: 'Can a rook reach your 7th rank (his second)?', simplify: 'You are ahead: which trade makes the win easier?' };
async function vGameLesson(L) {
  const all = (await loadPositional()).filter(x => x.concept === L.concept);
  if (location.hash !== '#lesson-' + L.id) return;
  // positions you got wrong in the game first, then the clearest ones
  // your own misses first (up to 4), then a mix from your games and master games
  const missed = all.filter(x => x.src !== 'master' && ownGames() && (x.game.lost || 0) >= 40).sort((a, b) => b.game.lost - a.game.lost).slice(0, 4);
  const picked = [...missed, ...shuffle(all.filter(x => !missed.includes(x)))].slice(0, 9);
  const ex = picked[picked.length - 1];   // the intro's example is never also a graded question
  const list = picked.length > 1 ? picked.slice(0, -1) : picked;
  view.innerHTML = `${topbar(L.name, { sub: L.track, close: 'lessons' })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt">The idea</p>${L.idea.map(t => `<p>${esc(t)}</p>`).join('')}
    <div class="helpbox"><p><b>An example ${ex.src === 'master' ? `from ${vsTitle(ex.title)}` : ownGames() && mineOpp(ex) ? `from your game against <span data-notr>${nm(mineOpp(ex))}</span>` : 'from a real game'}</b></p><p>${esc(ex.why)}</p></div>
    <p class="note">${ownGames() ? `The ${list.length} positions come from your own games and from master games.` : `The ${list.length} positions come from real games.`}</p></section>
    <div class="actions"><button type="button" id="start">Solve ${list.length} position${list.length === 1 ? '' : 's'}</button></div>`;
  board = new Board($('#b'), { fen: ex.fen, orientation: ex.color });
  if (ex.last) board.lastMove(ex.last);
  board.arrow(ex.best, 'good');
  $('#start').onclick = () => gameLessonSession(L, list, 0, 0);
}
function gameLessonSession(L, list, i, right) {
  cleanup();
  if (i >= list.length) return lessonFinish(L, right, list.length);
  const x = list[i];
  let tries = 0, done = false;
  view.innerHTML = `${topbar(L.name, { sub: x.src === 'master' ? 'From a master game:' : ownGames() ? 'From your own games' : 'From a real game', subHtml: x.src === 'master' ? `<span>From a master game:</span> ${vsTitle(x.title)}` : '', cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: 'lesson-' + L.id })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt">${getLang() === 'he'   // Hebrew order, the names in one isolate with their full stop: "מסע 11 במשחק Capablanca vs Euwe, 1938." (a name between commas and a colon turned the line inside out)
      ? `<span>Move ${x.game ? x.game.moveNo : x.moveNo} in ${x.src === 'master' ? 'the game' : ownGames() && mineOpp(x) ? 'your game against' : 'a real game'}</span>${x.src === 'master' ? ` ${vsTitle(x.title)}.` : ownGames() && mineOpp(x) ? ` <bdi data-notr>${esc(mineOpp(x))}.</bdi>` : '.'} <span>${x.color === 'w' ? 'White' : 'Black'} to move: find the best move.</span>`
      : `${x.src === 'master' ? vsTitle(x.title) : ownGames() && mineOpp(x) ? `Your game against <span data-notr>${nm(mineOpp(x))}</span>` : 'A real game'}, move ${x.game ? x.game.moveNo : x.moveNo}. ${x.color === 'w' ? 'White' : 'Black'} to move: find the best move.`}</p>
    <p class="msg" id="msg"></p><div id="why" class="explain"></div><div class="row" id="act"></div></section>`;
  board = new Board($('#b'), { fen: x.fen, orientation: x.color, onMove: uci => attempt(uci) });
  if (x.last) board.lastMove(x.last);
  board.enable(x.color);
  const played = () => x.src === 'master' || !ownGames() ? '' : x.game.lost != null && x.game.lost >= 20 ? `<p class="note">In the game you played ${esc(x.game.playedSan)}, about ${(x.game.lost / 100).toFixed(1)} pawns worse.</p>` : x.game.played === x.best ? '<p class="note">You found it in the game too.</p>' : '';
  const finish = ok => {
    done = true; board.disable();
    if (ok) { right++; addXP(8); }
    $('#why').innerHTML = `<div class="helpbox"><p>${esc(x.why)}</p></div>${played()}`;
    $('#act').innerHTML = '<button type="button" id="nx">Next</button>';
    $('#nx').onclick = () => gameLessonSession(L, list, i + 1, right);
    showBelowBoard($('#msg'));
  };
  async function attempt(uci) {
    if (done) return;
    tries++;
    if (x.accept.includes(uci)) { sfx.good(); $('#msg').className = 'msg ok'; $('#msg').textContent = vsay(tries === 1 ? 'drill.right' : 'drill.second', tries === 1 ? 'Yes, that\'s the move.' : 'Got it on the second try.', tries); return finish(tries === 1); }
    sfx.bad();
    if (tries === 1) {
      board.disable();
      $('#msg').className = 'msg bad'; $('#msg').textContent = 'Checking…';
      const sidA = SID;
      const why = await whyWrong(x.fen, uci, x.color);
      if (done || sidA !== SID || !$('#msg')) return;
      $('#msg').innerHTML = `<span>${esc(why || 'Not the best here.')}</span> <span>Hint: ${esc(CONCEPT_HINT[L.concept] || 'think about the idea of this lesson.')}</span>`;
      await board.set(x.fen, false); if (x.last) board.lastMove(x.last); board.enable(x.color);
      return;
    }
    done = true; board.disable();
    $('#msg').className = 'msg bad'; $('#msg').textContent = 'Checking…';
    const sidB = SID, why = await soon(whyWrong(x.fen, uci, x.color));
    if (sidB !== SID || !$('#msg')) return;
    $('#msg').innerHTML = `${why ? `<span>${esc(why)}</span> ` : ''}<span>The move was ${esc(x.bestSan)}.</span>`;
    await board.set(x.fen, false); if (x.last) board.lastMove(x.last); board.arrow(x.best, 'good');
    finish(false);
  }
}

/* ---- endgames ---- */
// the rook-endgame course (js/rookcui.js; its lessons js/rookcdata.js, its cache data/rookc-tb.json): progress in S.meta.rookc
const ROOKC = makeRookCUI({ S, view, $, esc, topbar, go, at: AT, fresh: () => !FROM, enterSession, cleanup, sfx, saveMeta, addXP, resultScreen, paceStart, moveSound, uciToSan, winFor, daily,
  sid: () => SID, board: () => board, makeBoard: (el, o) => (board = new Board(el, o)), demo: (el, o) => boardDemo(el, o), search: (f, o) => engine.search(f, o), whyWrong });
const SLOW = makeSlowUI({ S, view, $, esc, topbar, go, cleanup, sfx, saveMeta, addXP, resultScreen, skeleton: () => motion.skeleton('drill'), ensurePuzzles, solvePuzzle, puzState, markSeen, grade, store, daily,
  dueItems, positionCandidates, myLevel, villains: () => villainStats(), localDate, addDays, engine, sid: () => SID, setTab, paceStart, paceCount, paceStop });
const rookcNext = () => RK.nextLesson(RK_LESSONS, S.meta.rookc || {});
// Today: one rook lesson a day while the Endgames skill reads below his level (js/skills.js), none once he has played a position of it today
const rookcToday = () => { const nx = rookcNext(); if (!nx || daily().rookc) return 0; if (window.__ct && window.__ct.rookcLow != null) return window.__ct.rookcLow ? 1 : 0; /* dev: the e2e */ const r = skillData().rows.endgames; return r && r.n >= SKL.MIN_DUELS && r.word === 'below' ? 1 : 0; };
// the Endgames skill's evidence from the course: lessons done and positions solved (Me > Skills, the card and its detail)
function rookcEvidence() {
  const p = S.meta.rookc || {}, n = RK_LESSONS.length, d = RK.doneCount(RK_LESSONS, p), sv = RK.solvedCount(RK_LESSONS, p);
  return `<p class="note" id="sk-rookc"><a href="#rookc"><span>${esc(d || sv ? RKT.skillRow(d, n) : RKT.skillNone)}</span></a>${sv ? ` · <span>${esc(RKT.skillSolved(sv))}</span>` : ''}</p>`;
}
const egItem = L => S.deck['e-' + L.id];
const egDue = () => ENDGAMES.filter(L => egItem(L) && egItem(L).due <= localDate());
const egNext = () => ENDGAMES.find(L => !egItem(L));
const egTag = L => {
  const it = egItem(L); if (!it) return '';
  const days = Math.round((new Date(it.due + 'T12:00') - new Date(localDate() + 'T12:00')) / 864e5);
  return days <= 0 ? 'Review now' : days === 1 ? 'Review tomorrow' : `Review in ${days} days`;
};
// Endgames: the next lesson, then the rook course, the practice rows, the endgame puzzles and the lessons by track
function vEndgames() {
  const due = egDue(), next = egNext(), pick = due[0] || next;
  const tracks = [...new Set(ENDGAMES.map(L => L.track))];
  const row = L => GU.rowHtml({ href: `#eg-${L.id}`, title: esc(L.name), sub: `${L.positions.length} position${L.positions.length === 1 ? '' : 's'} against the engine`, side: egTag(L) });
  const rc = RK.doneCount(RK_LESSONS, S.meta.rookc || {}), trd = dueItems('trd').length;
  const rows = `<div id="rookc-card">${GU.listHtml([GU.rowHtml({ href: '#rookc', title: 'Rook endgame course', sub: `<span>${esc(RKT.cardSub)}</span>`, side: `${rc}/${RK_LESSONS.length}` })])}</div>
    ${GU.listHtml([GU.rowHtml({ href: '#rookend', title: 'Real rook endings', sub: '<span>Win or hold rook endings from master games and yours</span>' }),
      GU.rowHtml({ href: '#trades', title: 'Trade or keep?', sub: '<span>Go into the pawn ending, or keep the pieces?</span>', side: trd ? `${trd} due` : '' }),
      GU.rowHtml({ attrs: 'id="mine"', title: 'Your endgames', sub: `<span>${egMoments().length} endgame positions you misplayed: win or hold them now</span>` })])}`;
  const puz = LU.foldHtml({ k: 'eg-puz', title: 'Endgame puzzles', open: foldOpen('eg-puz'), body: GU.listHtml(EG_PUZ.map(([t, n]) => GU.rowHtml({ attrs: `data-t="${t}"`, title: n, side: '10' }))) });
  const dueList = due.length > 1 ? due : [], listed = new Set(dueList.map(L => L.id)); // (one row per thing: what is due is not listed again below)
  const folds = tracks.map(t => { const of = ENDGAMES.filter(L => L.track === t), rest = of.filter(L => !listed.has(L.id)), k = 'eg-' + t;
    return rest.length ? LU.foldHtml({ k, title: t, side: `${of.filter(egItem).length}/${of.length}`, open: foldOpen(k), body: GU.listHtml(rest.map(row)) }) : ''; }).join('');
  const dueFold = dueList.length ? LU.foldHtml({ k: 'eg-due', title: 'Due for review', side: String(dueList.length), open: foldOpen('eg-due'), body: GU.listHtml(dueList.map(row)) }) : '';
  underLearn({ page: 'endgames', title: 'Endgames',
    main: pick ? { label: due.length ? 'Review the lesson' : 'Start the lesson', why: `<span>${esc(pick.name)}</span>` } : null,
    body: `${dueFold}${rows}${puz}${folds}` });
  wireMain(pick && (() => go('eg-' + pick.id)));
  $('#mine').onclick = () => { S.fzEg = false; egMine(egMoments().slice(0, 5), 0, 0); };
  for (const b of view.querySelectorAll('[data-t]')) b.onclick = () => drill({ title: EG_PUZ.find(x => x[0] === b.dataset.t)[1], themes: [b.dataset.t], n: 10, showTheme: false });
}
const EG_PUZ = [['pawnEndgame', 'Pawn endgames'], ['rookEndgame', 'Rook endgames'], ['queenEndgame', 'Queen endgames'], ['bishopEndgame', 'Bishop endgames'], ['knightEndgame', 'Knight endgames'], ['queenRookEndgame', 'Queen and rook endgames']];
// endgame moments from your games where you went wrong: newest first, ones you've already won again last
function egMoments() {
  const done = new Set(S.meta.egGames || []), out = [];
  for (const g of S.games) for (const e of S.cls[g.id].events) {
    if (!e.endgame || e.kind === 'deep' || e.wb < 40 || e.wb > 88) continue;
    out.push({ g, e, key: `${g.id}-${e.ply}`, done: done.has(`${g.id}-${e.ply}`) });
  }
  return out.filter(x => !x.done).concat(out.filter(x => x.done));
}
function egMine(list, i, wins) {
  enterSession(); cleanup(); if (i === 0 && list.length) paceStart('endgame', list.length);
  if (!list.length) return resultScreen('Your endgames', 'endgames', 'No endgame mistakes yet', '<p>When you misplay an endgame in a game you import, it shows up here to replay.</p>', '<button type="button" id="b">Back</button>'), $('#b').onclick = () => go('endgames');
  if (i >= list.length) {
    resultScreen('Your endgames', 'endgames', `${wins} of ${list.length} done`, '<p>Each one you win or hold moves to the back of the list. The rest come first next time.</p>',
      '<button type="button" class="alt" id="b">Back</button><button type="button" id="more">Next 5</button>');
    $('#b').onclick = () => go('endgames'); $('#more').onclick = () => egMine(egMoments().slice(0, 5), 0, 0); return;
  }
  const { g, e, key } = list[i], fens = fensOf(g);
  const win = e.wb >= 65;
  view.innerHTML = `${topbar('Your endgames', { sub: `Against ${g.opp}, ${shortDate(g.end * 1000)}`, cnt: `${i + 1} / ${list.length}`, pct: i / list.length * 100, close: 'endgames' })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"></div>
    <p class="note">In the game you played ${esc(e.san)} here (${Math.round(e.wb)}% → ${Math.round(e.wa)}%).</p><div class="row" id="actions"></div></section>`;
  board = new Board($('#b'), { fen: fens[e.ply], orientation: g.color });
  let result;
  playOut({
    startFen: fens[e.ply], color: g.color, lastUci: e.ply > 0 ? g.uci[e.ply - 1] : null, from: { start: g.startFen || ANA_START, moves: g.uci.slice(0, e.ply) }, strength: 'full', exitLabel: i + 1 < list.length ? 'Next' : 'Finish',
    title: win ? `Move ${e.moveNo}: you had ${Math.round(e.wb)}% here. Win it: reach +6 or mate.` : `Move ${e.moveNo}: about equal here. Hold at least the draw for 15 moves.`,
    goal: { ...(win ? { type: 'convert', max: 40 } : { type: 'draw', max: 15 }), hint: 'activate your king, and before every move check his checks, captures and threats.',
      onEnd: won => { if (result === undefined) { result = won; if (won) addXP(15); if (S.fzEg) fzAdd('endgame'); } if (won) { S.meta.egGames = [...new Set([...(S.meta.egGames || []), key])].slice(-500); saveMeta(); } } },
    onExit: () => egMine(list, i + 1, wins + (result ? 1 : 0)),
  });
}
function vEg(id) {
  const L = ENDGAMES.find(x => x.id === id); if (!L) return go('endgames');
  paceStart('endgame', 1);
  // a reload while a position was on the board opens that position (the page is not drawn under it: its demo's board would still be drawing)
  const kept = AT.page('eg:' + L.id, egContent(L), !FROM);
  if (kept.straight) return egResume(L, kept.at);
  const me = L.positions[0].color || 'w';
  view.innerHTML = `${topbar(L.name, { sub: L.track, close: 'endgames' })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><div class="helpbox"><p><b>Watch it on the board</b></p><p class="soft">Tap ▶ to go through the moves.</p><div id="demo"></div></div>
    <p class="prompt">The idea</p>${L.idea.map(t => `<p>${esc(t)}</p>`).join('')}</section>
    <div class="actions"><button type="button" id="start">Play ${L.positions.length} position${L.positions.length === 1 ? '' : 's'}</button></div>`;
  board = new Board($('#b'), { fen: L.demo.fen, orientation: me });
  boardDemo($('#demo'), { start: L.demo.fen, moves: L.demo.moves.split(' '), me: L.demo.fen.split(' ')[1], notes: L.demo.notes, marks: L.marks })(0);
  $('#start').onclick = () => egResume(L, AT.load('eg:' + L.id, egContent(L)));   // Play goes on from the one he was on
}
const egContent = L => contentId(L.positions.map(p => p.fen));
function egResume(L, at) {
  if (!at) return egSession(L, 0, []);
  const results = at.results.map(r => r ?? undefined);   // (JSON keeps a position not yet decided as null)
  if (!results[at.step]) return egSession(L, at.step, results, at.moves);
  return at.step + 1 < L.positions.length ? egSession(L, at.step + 1, results) : egDone(L, results);
}
function egSession(L, k, results, moves = []) {
  cleanup();
  const flow = 'eg:' + L.id, keep = () => AT.save(flow, egContent(L), k, { results, moves, on: true });
  keep(); AT.playing(flow);
  const P = L.positions[k], color = P.color || 'w', n = L.positions.length;
  view.innerHTML = `${topbar(L.name, { sub: 'Against the engine at full strength', cnt: `${k + 1} / ${n}`, pct: k / n * 100, close: 'eg-' + L.id })}
    <div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"></div><div class="row" id="actions"></div></section>`;
  board = new Board($('#b'), { fen: P.fen, orientation: color });
  playOut({
    startFen: P.fen, color, title: P.task, strength: 'full', exitLabel: k + 1 < n ? 'Next' : 'Finish',
    goal: { ...P.goal, hint: L.hint, onEnd: won => { if (results[k] === undefined) { results[k] = won; keep(); if (won) addXP(15); } } },
    saved: moves, onMoves: ucis => { moves = ucis; keep(); },
    onExit: () => k + 1 < n ? egSession(L, k + 1, results) : egDone(L, results),
  });
}
function egDone(L, results) {
  cleanup(); AT.clear('eg:' + L.id);
  const n = L.positions.length, wins = results.filter(Boolean).length, ok = wins === n;
  const first = !egItem(L); // its first finish: confetti (a repeat only when every position is done on the first try)
  let it = egItem(L);
  if (!it) { it = { id: 'e-' + L.id, kind: 'eg', lesson: L.id, due: addDays(localDate(), 1), step: ok ? 0 : -1, reps: ok ? 1 : 0, lapses: ok ? 0 : 1, learnedAt: Date.now() }; S.deck[it.id] = it; store.put('deck', it.id, it).catch(() => {}); }
  else grade(it, ok);
  const dl = daily(); dl.eg = (dl.eg || 0) + 1; saveMeta();
  const nx = egDue()[0] || egNext();
  resultScreen(L.name, 'endgames', `${wins} of ${n} done on the first try`,
    `<p>${ok ? 'Clean. This lesson comes back for review later, so the technique sticks.' : 'The ones you missed come back tomorrow. Read the idea again before you replay them.'}</p>`,
    `<button type="button" class="alt" id="back">All endgames</button>${nx ? `<button type="button" id="nxl">${egItem(nx) ? 'Review' : 'Next'}: ${esc(nx.name.split(':')[0])}</button>` : ''}`, { cheer: first || ok });
  $('#back').onclick = () => go('endgames');
  if (nx) $('#nxl').onclick = () => go('eg-' + nx.id);
}

/* ---- villains, trophies, progress ---- */
// Weak spots (Me › Details, also #villains): every weak spot of your last 40 games, the mistakes you repeat (this week against usually), your clock
function vSpots() {
  const all = weakSpots(), fk = new Set(focusSpots().map(x => x.key)), n = Math.min(FOCUS_GAMES, S.games.length);
  view.innerHTML = `${topbar('Weak spots', { sub: 'Your repeated mistakes', close: 'me' })}
    ${all.length ? `<section class="card" id="spots-all" style="margin-top:12px"><h2>From your last ${n} games</h2><div class="list">${all.map(x => `<button type="button" class="item fzrow" data-fz="${esc(x.key)}"><span><b>${esc(x.title)}</b><br><small>${esc(x.why)}</small></span><span class="tag">${fk.has(x.key) ? 'Focus' : 'Drill'}</span></button>`).join('')}</div></section>` : ''}
    <section class="card" id="villains"><h2>Mistakes you repeat</h2><p class="note" style="margin:0 0 8px">Costly moves (15% or more), by kind. The meter compares this week with your usual rate.</p>
    <div class="list">${villainStats().map(villainRow).join('')}</div></section>
    ${clockCard()}`;
  wireFocus(all);
}
function bestTrophies(n) {
  const out = [];
  for (const g of S.games) for (const t of S.cls[g.id].trophies) out.push({ ...t, g });
  return out.sort((a, b) => b.gap - a.gap).slice(0, n);
}
function vTrophies() {
  const ts = bestTrophies(24);
  view.innerHTML = `${topbar('Trophy wall', { sub: 'Only-moves you found in real games', close: 'me' })}
    <div class="trophies" style="margin-top:12px">${ts.map((t, i) => `<a href="#game-${t.g.rid}" style="text-decoration:none;color:inherit"><div class="mini" id="t${i}"></div><small><b>${esc(t.san)}</b> vs ${esc(t.g.opp)}, ${shortDate(t.g.end * 1000)}</small>${fpBadge(t.g) ? `<br>${fpBadge(t.g)}` : ''}</a>`).join('')}</div>`;
  const boards = ts.map((t, i) => { const b = new Board($('#t' + i), { fen: t.fen, orientation: t.g.color, coords: false }); b.arrow(t.g.uci[t.ply]); return b; });
  board = { destroy: () => boards.forEach(b => b.destroy()) };
}
/* ---- Profile (docs/specs/2026-12-19-one-truth.md D6, layout: docs/specs/2026-12-22-ui-plan.md step 5): the rating, this week, your focus, the rows; every number from js/stats.js ---- */
const snap = () => SX.snapshot(saveOf());
const gamesWord = (n = 2) => (n === 1 ? (isBlitz() ? 'rapid or blitz game' : 'rapid game') : isBlitz() ? 'rapid and blitz games' : 'rapid games');
const rangeHtml = (from, last) => `<span data-notr>${esc(SX.rangeText(from, last, getLang()))}</span>`;
const sign = d => `${d >= 0 ? '+' : ''}${d}`;
// the rating line of your last 40 games (counted games, js/stats.js ratingRecent), drawn by the report (a gradient id of its own each time)
let rgN = 0;
function ratingLine(R, h = 84) {
  if (R.elo.length < 2) return '';
  const rg = 'rg' + (++rgN);
  const W = 320, H = h, pts = R.elo.map((e, i) => `${(i / (R.elo.length - 1) * W).toFixed(1)},${(H - 6 - (e - R.lo) / Math.max(1, R.hi - R.lo) * (H - 14)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:${H + 6}px;display:block;margin-top:6px" role="img" aria-label="${isBlitz() ? 'Rapid and blitz' : 'Rapid'} rating over your last ${R.n} games, from ${R.from} to ${R.now}"><defs><linearGradient id="${rg}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".35"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs><polygon points="0,${H} ${pts} ${W},${H}" fill="url(#${rg})"/><polyline points="${pts}" fill="none" stroke="var(--ok)" stroke-width="2.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}
// for a player on both sites: the other site's rating, a small figure beside the main one (never mixed into its numbers)
function otherRating() {
  if (LI.sourceOf(S.meta) !== 'both') return '';
  const k = mainSite() === 'lichess' ? 'chesscom' : 'lichess', r = SX.siteRating(S.games, k, voidIds());
  return r == null ? '' : ` <span class="soft" id="me-other" data-st="other-rating" data-v="${r}"><span data-notr>${k === 'lichess' ? 'Lichess' : 'Chess.com'} ${r}</span></span>`;
}
// Profile's first line: rating now, +N in your last 40 games, and Lv (it opens Level and rank)
function meTop(sn) {
  const R = sn.recent, lv = xpLevel(xp().total);
  return PU.ratingHtml({ now: R.now, kind: isBlitz() ? 'rapid and blitz' : 'rapid', other: otherRating(), diff: R.diff, n: R.n, lv: `<a class="tag lvtag" href="#me-level" data-st="lv" data-v="${lv}">${esc(SX.lvText(lv))}</a>` });
}
// your focus (D4): the 3 focus spots, one tap to each drill (Me and the report); Must explained once, from js/stats.js
function focusCard(m, id = 'me-focus') {
  if (!m.length) return '';
  return `<section class="card" id="${id}"><h2>${esc(SX.FOCUS_TITLE)}</h2><p class="note" style="margin:0 0 8px">${esc(SX.focusNote(Math.min(FOCUS_GAMES, S.games.length)))}</p>
    <div class="list">${m.map(x => `<button type="button" class="item fzrow" data-fz="${esc(x.key)}">${ic('fire', 'var(--acc)')}<span><b data-st="focus">${esc(x.title)}</b><br><small>${esc(x.why)}</small></span><span class="tag">Drill</span></button>`).join('')}</div>
    ${id === 'me-focus' ? '' : `<p class="note" style="margin-top:6px">${esc(SX.MUST_NOTE)}</p>`}</section>`;
}
function wireFocus(m) { for (const b of view.querySelectorAll('[data-fz]')) b.onclick = () => { const x = m.find(y => y.key === b.dataset.fz); if (x) x.task.start(); }; }
// This week (the last 7 days, its dates shown) in three facts; it opens the report and the latest roast
function weekCard(sn) {
  const a = sn.week, b = sn.prev, r = a.rating, f = SX.perGameText, rk = roastLatest();
  return PU.weekHtml({ range: rangeHtml(a.from, a.last), n: a.n, games: gamesWord(a.n), won: a.wins, drawn: a.draws, lost: a.losses0, pct: a.pct, from: r.from, to: r.to,
    perGame: f(a.perGame), prevPerGame: f(b.perGame), roast: rk ? { title: RSTAT('me.row'), sub: rangeHtml(weekAt(rk).start, weekAt(rk).last) } : null });
}
// Profile's rows: everything else about him is one tap away
function detailsRows() {
  const P = puzState(), lv = xpLevel(xp().total), rk = rankOf(lv);
  const row = (href, t, sub) => ({ href: '#' + href, t, sub });
  return [
    row('me-spots', 'Weak spots', '<span>Every weak spot, the mistakes you repeat, your clock</span>'),
    row('me-weeks', 'Past weeks', '<span>Blunders a game and the roast, week by week</span>'),
    row('me-ratings', 'Ratings', `<span>Puzzles ${P.rating} · calculation ${S.meta.calc.rating}</span>`),
    row('me-level', 'Level and rank', `<span>${esc(SX.lvText(lv))}</span> · <span>${esc(rk.name)}</span>`),
    ...(hasRep() ? [row('me-lines', 'Lines', '<span>The opening lines you remember</span>')] : []),
    row('extras', 'Extras', '<span>Play the coach, the boss, rush, trophies and more</span>'),
    row('settings', 'Settings', '<span>Training, board, look, account and your data</span>'),
  ];
}
// Past weeks: the calendar weeks, named by their dates (js/stats.js calWeeks): the bars and the rows read the same weeks, and each row opens its roast
function weeksBars(weeks) {
  const rows = weeks.slice(0, 8).reverse();
  if (rows.length < 2) return '';
  const max = Math.max(...rows.map(x => x.perGame), 0.5), W = 320, H = 110, bw = W / rows.length;
  const bars = rows.map((x, i) => { const v = x.perGame, h = Math.max(2, v / max * (H - 30)); return `<rect x="${(i * bw + bw * 0.2).toFixed(1)}" y="${(H - 18 - h).toFixed(1)}" width="${(bw * 0.6).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${i === rows.length - 1 ? 'var(--acc)' : 'var(--brand)'}"/><text x="${(i * bw + bw / 2).toFixed(1)}" y="${(H - 22 - h).toFixed(1)}" text-anchor="middle" font-size="10" fill="currentColor">${v.toFixed(1)}</text><text x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9" fill="currentColor" opacity=".6">${SX.dateText(x.start, getLang())}</text>`; }).join('');
  return `<section class="card" id="weeks-bars" style="margin-top:12px"><h2>Blunders a game, by week</h2><div class="list" style="padding:12px 14px"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:130px;color:var(--ink)" role="img" aria-label="Blunders a game for the last ${rows.length} weeks">${bars}</svg><p class="note" style="margin:4px 0 0">Lower is better. The newest week is yellow.</p></div></section>`;
}
function weeksList(weeks) {
  if (!weeks.length) return '';
  return `<section class="card" id="roastcard"><h2>${RSTAT('me.past')}</h2><div class="list">${weeks.map(r => {
    const inner = `<span><b>${rangeHtml(r.start, r.last)}</b><br><small><span>${RSTAT('me.rowStat', { a: r.n, b: r.wins })}</span> · <span data-st="week-row-bpg">${RSTAT('me.blStat', { a: SX.perGameText(r.perGame) })}</span></small></span>`;
    return r.n >= MIN_GAMES ? `<a class="item" href="#roast-${argOfKey(r.key)}" data-week="${r.key}">${inner}</a>` : `<div class="item nochev" data-week="${r.key}">${inner}</div>`; }).join('')}</div></section>`;
}
/* ---- the weekly roast (docs/specs/2026-12-16-weekly-roast.md): story cards about the week's moves ---- */
// The pop-up: once, the first time he opens the app after a week ended (the week before this one), when that week has 3 or more analysed games, the first
// sync of the session has finished and no queued game ends in that week. In the browser tests (?dev, no database) only with &roast in the address.
const roastOn = () => store.storageMode() === 'db' || /[?&]roast\b/.test(location.search);
const MAIN_PAGES = ['today', 'train', 'openings', 'games', 'me'];
function roastCheck() {
  const R = S.roast;
  if (!R.sync || R.popped || !roastOn() || S.loadError || !S.meta.introDone || !S.games.length || inSession) return;
  if (!MAIN_PAGES.includes(location.hash.replace('#', '') || 'today')) return;
  const prev = weekAt(weekOf(Date.now()).key, -1);
  if ((S.meta.roastSeen || []).includes(prev.key)) { R.popped = true; return; }
  if (weekGames(S.games, prev.key).filter(g => g.ev && !g.pending).length < MIN_GAMES) return;
  if (S.queue.some(g => g.end * 1000 >= prev.start && g.end * 1000 < prev.end)) return; // a game of that week is still being analysed: not yet
  R.popped = true; go('roast-' + argOfKey(prev.key)); // marked as seen when its cover is shown
}
function roastSeen(key) { const a = (S.meta.roastSeen ||= []); if (!a.includes(key)) { a.push(key); while (a.length > 20) a.shift(); saveMeta(); } }
// what he did with it, for the last 12 weeks: { week, opened, seen (cards), fix (the button was tapped) }
function roastLog(key, fn) {
  const L = (S.meta.roastLog ||= []); let e = L.find(x => x.week === key);
  if (!e) { e = { week: key, opened: 0, seen: 0, fix: false }; L.push(e); while (L.length > 12) L.shift(); }
  fn(e); saveMeta();
}
// the week the route `roast` opens: this one when it has 3 games, else the latest one that has
function roastLatest() {
  const cur = weekOf(Date.now()).key;
  if (weekGames(S.games, cur).filter(g => g.ev && !g.pending).length >= MIN_GAMES) return cur;
  const r = SX.calWeeks(saveOf(), 12).find(x => x.n >= MIN_GAMES);
  return r ? r.key : null;
}
const weekRange = key => { const w = weekAt(key); return SX.rangeText(w.start, w.last, getLang()); };
const factsHtml = list => (list || []).map(f => (f.n != null ? `<span data-notr>${esc(f.n)}</span>` : (({ t, ...p }) => `<span>${esc(RSTAT(t, p))}</span>`)(f))).join('<span class="rdot" aria-hidden="true"> · </span>');
// The card of the roast as HTML. `fixSpot` is the weak spot of the last card (its button).
const fixFacts = f => [f.key === 'tactic' ? RSTAT(f.n === 1 ? 'f.tacN1' : 'f.tacN', { a: f.n }) : RSTAT(f.n === 1 ? 'f.fixN1' : 'f.fixN', { a: f.n }),
  ...(f.types || []).map(t => RSTAT(t.k, { a: t.n, k: t.piece })), RSTAT('f.fixD', { a: f.drop })].map(t => `<span>${esc(t)}</span>`).join('<span class="rdot" aria-hidden="true"> · </span>');
// the drill of a tactic fix: the week's own top motif (2 or more cases), else tactics in general
function tacticSpot(f) {
  const m = f.motif, name = m ? motifName(m) : null;
  return { key: 'tactic', title: SX.nameOf('tactic'), task: { label: `Puzzles: ${name || 'tactics against you'}`,
    start: () => drill({ title: name || 'Tactics', themes: m ? MOTIF_THEMES[m] : PZ.VILLAIN_THEMES.tactic, n: 10, showTheme: true, focusKey: 'tactic' }) } };
}
function roastCardHtml(c, r, fixSpot, fixItem) {
  const L = c.line ? `<p class="rline">${esc(c.line.text)}</p>` : '';
  const big = b => (b.n != null ? `<div class="rbig"><b class="rnum" data-to="${b.n}">${b.n}</b><span class="runit">${RSTAT(b.unit)}</span></div>` : `<div class="rbig"><b class="rtext" data-notr>${esc(b.text)}</b><span class="runit">${RSTAT(b.unit)}</span></div>`);
  const board = c.board ? '<div class="rboard board" id="rboard"></div>' : '';
  const facts = c.facts && c.facts.length ? `<p class="rfacts">${factsHtml(c.facts)}</p>` : '';
  if (c.id === 'cover') return `<div class="rkick"><span>${RSTAT('me.row')}</span> · <span data-notr>${esc(weekRange(r.key))}</span></div>
    <div class="rstats">${c.stats.map(x => `<div class="rstat">${x.n != null ? `<b class="rnum" data-to="${x.n}">${x.n}</b>` : `<b data-notr>${esc(x.text)}</b>`}<span>${RSTAT(x.label)}</span></div>`).join('')}</div>${L}${voiceLine('roast.in', { seed: r.key }, 'rline rvroast')}<p class="rhint">${RSTAT('hint')}</p>`;
  // the two weeks by their dates, never "this week" (that label is the last 7 days: docs/specs/2026-12-19-one-truth.md D2)
  if (c.id === 'trend') return `<div class="rkick">${RSTAT('h.trend')}</div>${L}<div class="rtrend"><div class="rtr rth"><span></span><span data-notr>${esc(weekRange(weekAt(r.key, -1).key))}</span><span data-notr>${esc(weekRange(r.key))}</span></div>${c.rows.map(x => {
    const up = parseFloat(x.now) > parseFloat(x.before), down = parseFloat(x.now) < parseFloat(x.before);
    return `<div class="rtr"><span>${RSTAT(x.label)}</span><b data-notr>${esc(x.before)}</b><b class="${x.dir > 0 ? 'good' : x.dir < 0 ? 'bad' : ''}"><span data-notr>${esc(x.now)}</span> <span aria-hidden="true">${up ? '▲' : down ? '▼' : '='}</span></b></div>`; }).join('')}</div>`;
  if (c.id === 'fix') return `<div class="rkick">${RSTAT('h.fix')}</div><div class="rbig"><b class="rtext">${esc(fixSpot.title)}</b></div><p class="rline">${esc(fixItem ? fixItem.line.text : fixSpot.why)}</p>
    ${fixItem ? `<p class="rfacts">${fixFacts(fixItem)}</p>` : ''}
    <p class="rline rmin">${RSTAT('minutes', { m: c.minutes })}</p>${voiceLine('roast.out', { seed: r.key }, 'rline rvroast')}<button type="button" class="rfix" id="rfix">${esc(fixSpot.task.label)}</button>`;
  // the unpunished-mistakes and slipped-wins cards are headed by the glossary's names (one name per idea, D3); their counts keep their own units
  const KICK = { miss: 'punish', thrown: 'slip' };
  return `<div class="rkick">${KICK[c.id] ? esc(SX.nameOf(KICK[c.id])) : RSTAT('h.' + c.id)}</div>${big(c.big)}${c.name ? `<div class="rname"><span>${RSTAT(c.lead)}</span> <span data-notr>${esc(c.name)}</span></div>` : ''}${L}${board}${facts}`;
}
async function vRoast(arg) {
  const sid = SID, key = keyOfArg(arg) || roastLatest(), rtl = getLang() === 'he';
  document.body.classList.add('roasting'); LEAVERS.add(() => document.body.classList.remove('roasting'));
  const close = () => { if ((S.navDepth || 0) > 0) history.back(); else go(S.lastPage || 'today'); };
  view.innerHTML = `<div class="roast rc-cover" id="roast" role="dialog" aria-label="${esc(RSTAT('me.row'))}"><button type="button" class="rx rhome" id="rhome" aria-label="${homeLabel()}" title="${homeLabel()}">${HOME_SVG}</button><button type="button" class="rx" id="rx" aria-label="${esc(RSTAT('close'))}">×</button><div class="rbody" id="rbody"><p class="rline" id="rload">${RSTAT(key ? 'loading' : 'nothing')}</p></div></div>`;
  $('#rx').onclick = close;
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey); LEAVERS.add(() => document.removeEventListener('keydown', onKey));
  if (!key) return;
  performance.mark('roast-open'); // (e2e/roast.mjs counts the long tasks from here)
  const tick = () => new Promise(r => setTimeout(r, 0)); // one task each for the openings, the cards, the weak spots and the focus: the cover's first open is cold and ran as one 120 ms task on a phone (4x CPU)
  // The labels of the week (kept with each game as a code string: only a game without them is labelled now, in idle slices, with its progress), then the cards.
  // The week before only matters for the trend card: it is read after the first cards are up.
  const labelWeek = async (list, onN) => {
    const todo = [];
    for (const g of list) { if (labelsReady(g)) continue; const m = S.labm[g.id]; if (labmOk(g) && primeLabels(g, m.c)) continue; todo.push(g); }
    let k = 0; onN && onN(0, todo.length);
    await new Promise(done => relabelInChunks(todo, g => {
      setLabels(g); if (S.imported.has(g.id)) store.put('games', g.id, gameDoc(g)).catch(() => {});
      onN && onN(++k, todo.length);
    }, { onDone: done }));
  };
  const ready = g => g.ev && !g.pending;
  await labelWeek(weekGames(S.games, key).filter(ready), (k, n) => { const el = $('#rload'); if (el && n) el.textContent = RSTAT('loadingN', { a: k, b: n }); });
  if (SID !== sid) return;
  await loadOpenings(); await tick(); if (SID !== sid) return;
  // the 1...d5 card follows the same rule as the game page's price line: only when no active answer to 1.e4 covers 1...d5
  const d5c = new Chess(); d5c.move('e4'); d5c.move('d5');
  const e4T = activeTrees().filter(x => x.slot === 'e4');
  const opts = { weekKey: key, openings: S.openings, owner: hasRep() && e4T.length > 0 && !e4T.some(x => treeIndex(x).has(posKey(d5c))), voidIds: voidIds(), site: mainSite() };
  const R = roastWeek(S.games, S.cls, S.labels, { ...opts, trend: false });
  await tick(); if (SID !== sid) return;
  if (!R) { $('#rload').textContent = RSTAT('nothing'); return; }
  // the last card is one of your 3 focus spots (docs/specs/2026-12-19-one-truth.md D4): the costliest of the week's kinds that is one of them
  // (a tactic with the week's own motif), else the first of them; with no focus yet, the first of the week's kinds that has a weak spot
  const spots = weakSpots(); await tick(); if (SID !== sid) return; const focus = focusSpots(spots); await tick(); if (SID !== sid) return; const fixes = (R.cards.find(c => c.id === 'fix') || { fixes: [] }).fixes;
  let fixItem = null, fixSpot = null;
  if (focus.length) {
    const f = fixes.find(x => focus.some(y => y.key === x.key));
    if (f) { fixItem = f; fixSpot = f.key === 'tactic' ? tacticSpot(f) : focus.find(y => y.key === f.key); }
    else fixSpot = focus[0];
  } else for (const f of fixes) {
    const sp = f.key === 'tactic' ? tacticSpot(f) : spots.find(x => x.key === f.key);
    if (sp) { fixItem = f; fixSpot = sp; break; }
  }
  const cards = R.cards.filter(c => c.id !== 'fix' || fixSpot);
  if (!cards.length) return;
  const ov = $('#roast'), reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), counted = new Set();
  let idx = -1, rb = null, shown = false;
  const barsHtml = () => `<div class="rbars" role="img" aria-label="${esc(RSTAT('cardOf', { a: idx + 1, b: cards.length }))}">${cards.map((_, j) => `<i class="${j < idx ? 'done' : j === idx ? 'now' : ''}"></i>`).join('')}</div>`;
  LEAVERS.add(() => { if (rb) { rb.destroy(); rb = null; } });
  const countUp = el => {
    const to = +el.dataset.to; if (reduce || !(to > 0)) return;
    const t0 = performance.now(), step = t => { const p = Math.min(1, (t - t0) / 700); el.textContent = String(Math.round(to * (1 - (1 - p) ** 3))); if (p < 1 && el.isConnected) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  };
  const show = i => {
    i = Math.max(0, Math.min(cards.length - 1, i)); if (i === idx) return;
    idx = i; const c = cards[i];
    if (rb) { rb.destroy(); rb = null; }
    ov.className = `roast rc-${c.id}`; ov.dataset.card = c.id; ov.dataset.idx = String(i);
    ov.innerHTML = `${barsHtml()}
      <button type="button" class="rx rhome" id="rhome" aria-label="${homeLabel()}" title="${homeLabel()}">${HOME_SVG}</button><button type="button" class="rx" id="rx" aria-label="${esc(RSTAT('close'))}">×</button><div class="rbody has-stk" id="rbody">${PICS.img('sticker', c.id, { size: 132, lang: getLang(), cls: 'rstk' })}${roastCardHtml(c, R, fixSpot, fixItem)}</div>`;
    $('#rx').onclick = close;
    { const st = ov.querySelector('.rstk'); if (st) { if (st.complete && st.naturalWidth) motion.slap(st); else st.addEventListener('load', () => motion.slap(st), { once: true }); } } // slapped on when it is there to see
    if (c.board) {
      rb = new Board($('#rboard'), { fen: c.board.fen, orientation: c.board.orientation, coords: false });
      if (c.board.best) rb.arrow(c.board.best, 'good'); if (c.board.bad) rb.arrow(c.board.bad, 'bad');
    }
    if (c.id === 'fix') $('#rfix').onclick = () => {
      roastLog(key, e => { e.fix = true; });
      cleanup(); try { history.replaceState(null, '', '#' + (S.lastPage || 'today')); } catch (e) { /* not allowed here */ }
      fixSpot.task.start();
    };
    if (!counted.has(i)) { counted.add(i); for (const el of ov.querySelectorAll('.rnum')) countUp(el); }
    if (i === 0 && !shown) { shown = true; roastSeen(key); roastLog(key, e => { e.opened++; }); addTrend(); } // seen once the cover is up
    roastLog(key, e => { if (i + 1 > e.seen) e.seen = i + 1; });
  };
  const step = d => show(idx + d);
  // the trend card needs the week before: read in the background, then added before the fix card
  const addTrend = async () => {
    await labelWeek(weekGames(S.games, weekAt(key, -1).key).filter(ready)); if (SID !== sid) return;
    const R2 = roastWeek(S.games, S.cls, S.labels, opts), t = R2 && R2.cards.find(c => c.id === 'trend');
    if (!t || cards.some(c => c.id === 'trend')) return;
    const at = cards.findIndex(c => c.id === 'fix'); cards.splice(at < 0 ? cards.length : at, 0, t);
    const bars = ov.querySelector('.rbars'); if (bars) bars.outerHTML = barsHtml();
  };
  // tap the right side (the left side in Hebrew) for the next card, the other side to go back; swipe the same way; the arrow keys on a computer
  ov.addEventListener('click', e => {
    if (e.target.closest('button, a')) return;
    const r = ov.getBoundingClientRect(), right = e.clientX > r.left + r.width / 2;
    step(right !== rtl ? 1 : -1);
  });
  let t0 = null;
  ov.addEventListener('touchstart', e => { const t = e.changedTouches[0]; t0 = { x: t.clientX, y: t.clientY }; }, { passive: true });
  ov.addEventListener('touchend', e => {
    if (!t0) return; const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y; t0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) { e.preventDefault(); step((dx < 0) !== rtl ? 1 : -1); }
  });
  const onArrow = e => { if (e.key === 'ArrowRight') step(rtl ? -1 : 1); else if (e.key === 'ArrowLeft') step(rtl ? 1 : -1); };
  document.addEventListener('keydown', onArrow); LEAVERS.add(() => document.removeEventListener('keydown', onArrow));
  show(0);
}

// Me: two phone screens (the rating, your focus, This week, Details); `sub` is a Details page (#me-spots, #me-weeks, #me-ratings, #me-level, #me-lines, #me-data)
function vProgress(sub) {
  if (sub) return meSub(sub);
  const sn = snap(), m = focusSpots();
  view.innerHTML = PU.profileHtml({ name: profName(), backLabel: trNow('Back'), tools: modeBtn(), learned: learnedDays(),
    top: meTop(sn), week: weekCard(sn), focus: focusCard(m), skill: skillMeCard(), rows: detailsRows() });
  wireBack();
  wireFocus(m);
  { const mb = $('#modebtn'); if (mb) { syncModeBtn(); mb.onclick = () => setPref('mode', MODE_NEXT[PREF.mode] || 'dark'); } } // one tap: Auto -> Dark -> Light -> Auto
  rankCheck();
}
function meSub(sub) {
  const P = puzState(), head = t => topbar(t, { close: 'me' });
  if (sub === 'spots') return vSpots();
  if (sub === 'skills') return vSkills();
  if (sub === 'weeks') { const weeks = snap().weeks; view.innerHTML = `${head(RSTAT('me.past'))}${weeks.length ? weeksBars(weeks) + weeksList(weeks) : '<p class="note" id="noweeks" style="margin-top:12px">No weeks yet. Each week shows here after you import its games.</p>'}`; return; }
  if (sub === 'ratings') {
    view.innerHTML = `${head('Ratings')}<section class="card" id="me-ratings" style="margin-top:12px"><div class="stat"><div><b class="num" data-count="rating-puz">${P.rating}</b>puzzles</div><div><b class="num" data-count="rating-calc">${S.meta.calc.rating}</b>calculation</div></div>
    <div class="stat"><div><b class="num">${streak()}</b>blunder-free games in a row</div></div></section>`;
    return;
  }
  if (sub === 'level') {
    view.innerHTML = `${head('Level and rank')}<div style="margin-top:12px">${xpCard()}</div>${rankCard()}<section class="card" id="lvnotes"><p class="note" style="margin:0 0 6px">${esc(SX.LV_NOTE)}</p><p class="note" style="margin:0">${esc(SX.MUST_NOTE)}</p></section>`;
    ladderToCurrent(); rankCheck(); return;
  }
  if (sub === 'lines' && hasRep()) {
    const kept = rememberedIn(activeTrees()), per = activeTrees().map(T => [T, rememberedIn([T])]);
    view.innerHTML = `${head('Lines')}<section class="card" id="me-lines" style="margin-top:12px"><p class="note" style="margin-top:0">${rememberText(kept.n, kept.total, kept.more)}</p><div class="stat">${per.map(([T, r]) => `<div><b class="num">${r.n}/${r.total}</b>${esc(T.key === 'white' ? 'White lines' : T.key === 'najdorf' ? 'Open Sicilian lines' : T.key === 'd' ? (TREES.gr.off ? 'Black vs 1.d4 lines' : 'Slav lines') : T.name + ' lines')}</div>`).join('')}</div></section>`;
    return;
  }
  go('me');
}

/* ---- skills (docs/specs/2026-12-18-skills.md): each game's facts (a module worker), the card on Me, the Skills page (#me-skills), each skill's
   detail (#skill-<id>), the skill of the week and its entry in the day plan. The windows and names are js/stats.js's, the computations js/skills.js's. ---- */
const SKL = SX.SK;
// The facts of each game, one game at a time off the main thread (js/skillwork.js, a module worker); where module workers fail, a move at a
// time in idle slices here. setSkill(g) asks for them again (every path that makes labels calls it); ver: an answer for an older ask is dropped.
// The worker stops after idleMs without work and starts again on demand; a game it does not answer within ms is made in idle slices instead
// (the worker is restarted for the next one), so the card never stays on "Reading your games". Three such games in a row: slices only.
const SKQ = { q: [], ver: {}, running: null, worker: null, dead: false, wait: new Map(), t: 0, bad: new Set(), ms: 10000, idleMs: 30000, idle: 0, late: 0 };
function setSkill(g) {
  if (!g || !g.ev || !g.ev.length || g.pending) return;
  SKQ.ver[g.id] = (SKQ.ver[g.id] || 0) + 1; SKQ.bad.delete(g.id);
  if (!SKQ.q.includes(g.id)) SKQ.q.push(g.id);
  skillPump();
}
const skillMsg = g => ({ id: g.id, color: g.color, tc: g.tc, result: g.result, term: g.term, san: g.san, uci: g.uci, clk: g.clk, ev: g.ev, thr: g.thr, startFen: g.startFen, end: g.end });
function skillWorkerStop() {
  clearTimeout(SKQ.idle); SKQ.idle = 0;
  const w = SKQ.worker; SKQ.worker = null; if (w) try { w.terminate(); } catch (e) { /* gone */ }
  for (const r of SKQ.wait.values()) r(null); SKQ.wait.clear();
}
function skillWorker() {
  clearTimeout(SKQ.idle); SKQ.idle = 0;
  if (SKQ.worker || SKQ.dead) return SKQ.worker;
  if (typeof Worker === 'undefined') { SKQ.dead = true; return null; }
  try {
    const w = new Worker(new URL('./skillwork.js', import.meta.url), { type: 'module' });
    w.onmessage = e => { const d = e.data || {}, r = SKQ.wait.get(d.id); if (r) { SKQ.wait.delete(d.id); r(d); } };
    w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); SKQ.dead = true; SKQ.worker = null; try { w.terminate(); } catch (x) { /* gone */ } for (const r of SKQ.wait.values()) r(null); SKQ.wait.clear(); };
    SKQ.worker = w;
  } catch (e) { SKQ.dead = true; }
  return SKQ.worker;
}
async function skillFactsOf(g) {
  const w = skillWorker();
  if (w) {
    const d = await new Promise(res => {
      const to = setTimeout(() => { SKQ.wait.delete(g.id); res({ late: true }); }, SKQ.ms);
      SKQ.wait.set(g.id, x => { clearTimeout(to); res(x); });
      try { w.postMessage({ id: g.id, g: skillMsg(g) }); } catch (e) { clearTimeout(to); SKQ.wait.delete(g.id); res({ err: e.message }); }
    });
    if (d && d.late) { skillWorkerStop(); if (++SKQ.late >= 3) SKQ.dead = true; } // no answer in time: this game in slices, a fresh worker for the next
    else if (d) { SKQ.late = 0; return d.f || null; } // (d.err: this game failed; null: the worker failed to start, so the slices below)
  }
  await idleWait();
  return SKL.factsOfGameAsync(gameCopy(g), slicer(BG_MS));
}
function skillPump() {
  if (SKQ.running || !SKQ.q.length) return SKQ.running;
  return SKQ.running = (async () => {
    try {
      await idleWait();
      while (SKQ.q.length) {
        const id = SKQ.q.shift(), g = S.byId[id], ver = SKQ.ver[id];
        if (!g || !g.ev || g.pending) continue;
        let f = null; try { f = await skillFactsOf(g); } catch (e) { f = null; }
        if (S.byId[id] !== g || SKQ.ver[id] !== ver) continue; // gone, or asked again meanwhile (queued again)
        if (!f) { SKQ.bad.add(id); continue; }
        S.skf[id] = f;
        if (S.imported.has(id)) store.put('games', id, gameDoc(g)).catch(() => {});
        skillDirty();
      }
    } finally {
      SKQ.running = null; skillDirty(true);
      if (SKQ.q.length) skillPump(); else { skillWeekCheck(); clearTimeout(SKQ.idle); SKQ.idle = setTimeout(skillWorkerStop, SKQ.idleMs); } // the worker stops when idle
    }
  })();
}
// the card's numbers (js/stats.js skillsNow), made again after any game's facts change: at most once per idle slice, and the card on screen redrawn
let SKTODAY = null; // the minutes Today's plan gives each skill (skillTodayNote)
let SKD = null, SKW8 = null; // SKW8: the weekly points of the Skills page's trend
const skillData = () => (SKD ||= SX.skillsNow(saveOf()));
function skillDirty(soon = false) {
  SKD = null; SKW8 = null;
  if (SKQ.t) return;
  SKQ.t = setTimeout(() => { SKQ.t = 0; idleWait().then(skillRefresh); }, soon ? 0 : 1500);
}
function skillRefresh() {
  const a = document.getElementById('me-skill'); if (a) a.outerHTML = skillMeCard();
  if (document.getElementById('skills-all') && location.hash === '#me-skills') vSkills(true);
}
const skillStatus = R => (SKQ.running || SKQ.q.length ? KT.reading(R.read, R.total) : R.recheck ? KT.recheck(R.recheck) : '');
// The week change: once a week, after the first sync of the session and the facts of every game, when no game of the week that ended is still
// being analysed (the roast's guard): the skill of the week and the insights, kept all week (S.meta.skillWeek); the z of every row at each week
// end for 12 weeks (S.meta.skillWeeks, backfilled from his games on the first run)
function skillWeekCheck() {
  if (!S.roast.sync || S.loadError || !S.games.length || SKQ.running || SKQ.q.length) return;
  const W = weekOf(Date.now()), had = S.meta.skillWeek;
  if (had && had.week === W.key) return;
  const prev = weekAt(W.key, -1);
  if (S.queue.some(g => g.end * 1000 >= prev.start && g.end * 1000 < prev.end)) return;
  const save = saveOf(), sw = SX.skillWeek(save, had, { book: skillBook });
  S.meta.skillWeek = sw;
  const H = Array.isArray(S.meta.skillWeeks) && S.meta.skillWeeks.length ? S.meta.skillWeeks : SX.skillHistory(save);
  S.meta.skillWeeks = [...H.filter(x => x.week !== sw.week), { week: sw.week, zs: sw.zs, pick: sw.pick }].slice(-SX.SKILL_KEEP);
  saveMeta(); SKD = null; SKW8 = null;
}
const curSkillWeek = () => { const sw = S.meta.skillWeek; return sw && sw.week === weekKey() ? sw : null; };
// the book insight's games (js/skills.js bookFacts and insights): each tree with its first learned card, and his games in it, walked through its
// cards (cards.js gradeGame counts only cards learned before the game; every learned card counts here, due or not): met one, left them first, where
function skillBook(w) {
  if (!hasRep()) return [];
  const trees = activeTrees().filter(T => BOOK_NAMES[T.key]).map(T => {
    const cards = cardsOf(T), on = Object.values(cards).reduce((a, c) => Math.min(a, c.learnedAt || Infinity), Infinity);
    const games = on > w.onBy ? [] : S.games.filter(g => g.san && g.end * 1000 > w.from && g.end * 1000 < w.to && treeForGame(g) === T).map(g => {
      const r = CD.gradeGame({ reg: regOf(T), cards, san: g.san, end: g.end * 1000, today: '9999-12-31', now: Infinity }), left = !!r.left && r.grades.some(x => x.G === 1);
      return { end: g.end, met: r.grades.length > 0, left, move: left ? Math.floor(r.left.ply / 2) + 1 : null };
    });
    return { key: T.key, on, games };
  });
  return SKL.bookFacts(trees, w);
}
// what he did with it, per day for 60 days: { date, card (Skills page opens), detail: { id: opens }, train: { id: "Train it now" taps }, entryDone }
function skillLog(fn) {
  const L = Array.isArray(S.meta.skillLog) ? S.meta.skillLog : (S.meta.skillLog = []), d = localDate();
  let e = L.find(x => x.date === d);
  if (!e) { e = { date: d, card: 0, detail: {}, train: {}, entryDone: false }; L.push(e); while (L.length > 60) L.shift(); }
  fn(e); saveMeta();
}
// the drill ratings (kept each day in daily().rt: a skill's detail shows their change over 4 weeks, never the number)
function drillRatings() {
  const m = S.meta || {}, r = o => (o && Number.isFinite(o.rating) ? o.rating : null);
  return { puz: r(m.puz), calc: r(m.calc), bc: r(m.calcDrill), swap: r(m.swapDrill), pun: r(m.convDrill && m.convDrill.pun) };
}
// the skill a lesson trains (its minutes)
const LESSON_SKILL = { 'Positional play': 'positional', 'Pawn structure': 'positional', Tactics: 'tactics', 'Mating patterns': 'tactics', Attack: 'tactics' };
function lessonSkill(L) { return L.id === 'bcheck' || L.id === 'histhreats' ? 'threats' : LESSON_SKILL[L.track] || null; }
// The entry's tasks (js/skills.js ENTRY): whether each has material now, and how it starts (each screen starts its own pace kind, the entry's)
const POS_TRACKS = ['Positional play', 'Pawn structure'];
function skillLesson() { // the positional or pawn-structure lesson he has not done, else the one he did worst on
  const ls = LESSONS.filter(L => POS_TRACKS.includes(L.track)), it = L => lessonItem(L) || {};
  return ls.find(L => !lessonItem(L)) || ls.slice().sort((a, b) => (it(b).lapses || 0) - (it(a).lapses || 0) || (it(a).step || 0) - (it(b).step || 0))[0] || null;
}
function skillCardTree() { // of the trees with cards due, the one whose games of the last 4 weeks have the worst Openings record
  const TS = hasRep() ? planTrees().filter(T => treeDue(T).length) : []; if (!TS.length) return null;
  const by = new Map(TS.map(T => [T, { p: 0, n: 0 }]));
  for (const x of SX.skillDuels(saveOf(), 'openings')) { const b = by.get(treeForGame(x.g)); if (b) { b.n++; b.p += x.s; } }
  const rate = T => { const b = by.get(T); return b.n ? b.p / b.n : 0.5; };
  return TS.sort((a, b) => rate(a) - rate(b))[0];
}
const thrKind = () => { const h = focusList('hung', { today: true }).length, i = focusList('ignored', { today: true }).length; return h + i ? (i > h ? 'ignored' : 'hung') : null; };
function skillTasks() {
  return {
    cards: { has: () => !!skillCardTree(), start: () => reviewMoves({ treeKeys: [skillCardTree().key] }) },
    tactic: { has: () => true, start: () => { const x = weakSpots().find(y => y.key === 'tactic'); if (x) return x.task.start(); return drill({ title: 'Tactics', themes: PZ.VILLAIN_THEMES.tactic, n: 10, showTheme: true }); } },
    thrpos: { has: () => !!thrKind(), start: () => focusMoments(thrKind()) },
    rc: { has: () => S.games.length > 0 && (RCD.dueCount() > 0 || RCD.newLeft() > 0), start: () => go(RCD.dueCount() ? 'rcdrill-due' : 'rcdrill-new') },
    bc: { has: () => S.games.length > 0, start: () => go('bcdrill-new') },
    swap: { has: () => swapDueCount() + swapNewCount() > 0, start: () => go(swapDueCount() ? 'swapdrill-due' : 'swapdrill-new') },
    calc: { has: () => true, start: () => calcSession(2) },
    lesson: { has: () => !!skillLesson(), start: () => go('lesson-' + skillLesson().id) },
    egmine: { has: () => egMoments().some(x => !x.done), start: () => egMine(egMoments().filter(x => !x.done).slice(0, 2), 0, 0) },
    rush: { has: () => true, start: () => go('rush') },
    rookc: { has: () => !!rookcNext(), start: () => go('rookc-' + rookcNext().id) },
  };
}
// The skill of the week's entry for js/plan.js (its one hook, SK.withSkill): this week's pick, with material, unless a focus spot is that skill;
// none once its session is done today (daily().skillDone)
function skillPlanEntry(must) {
  const sw = curSkillWeek(); if (!sw || !sw.pick) return null;
  const TK = skillTasks(), material = {};
  for (const o of SKL.ENTRY[sw.pick] || []) if (TK[o.task] && TK[o.task].has()) { material[o.task] = true; break; }
  const e = SKL.skillEntry(sw.pick, (must || []).map(x => x.key), material);
  return e && { ...e, n: daily().skillDone === sw.pick ? 0 : e.n, label: `${KT.weekChip} ${SX.skillName(sw.pick)}` };
}
// "Train it now" (the detail) and the plan's entry: the entry column's task; from the plan, its session marks the entry done (paceStart)
function skillStart(id, fromPlan = false) {
  S.fromPlan = !!fromPlan; S.skillRun = fromPlan ? { id, at: Date.now() } : null;
  if (!fromPlan) skillLog(e => { e.train[id] = (e.train[id] || 0) + 1; });
  if (id === 'all') return go('train');
  if (id === 'converting') return go('convert');
  const TK = skillTasks(), o = (SKL.ENTRY[id] || []).find(x => TK[x.task] && TK[x.task].has());
  if (o) TK[o.task].start(); else go('train');
}

/* the tracks and the chart: number lines in both languages (dir="ltr"), colour only at |z| >= 2 */
const SK_REACH = 200; // the track's ends: 200 points below and above his level
const skCol = r => (r.word === 'below' ? 'var(--acc)' : r.word === 'above' ? 'var(--ok)' : 'var(--ink)');
// one row's track (HTML, so it takes any width and the dot stays round): his level at the centre, the dot at D with its band of ±SE (an arrow at
// the edge past 200), faint ticks for D at the earlier week ends; a number line in both languages (dir="ltr")
function skTrack(r, past = [], label = '') {
  const x = v => Math.max(3, Math.min(97, 50 + v / SK_REACH * 47)).toFixed(1), c = skCol(r);
  let s = '<i class="skl"></i><i class="skc"></i>' + past.map(v => `<i class="skt" style="left:${x(v)}%"></i>`).join('');
  if (r.n >= SKL.MIN_DUELS && r.D != null) {
    const a = +x(r.D - r.se), b = +x(r.D + r.se);
    s += `<i class="skb" style="left:${a}%;width:${Math.max(1, b - a).toFixed(1)}%;background:${c}"></i>`;
    s += r.D < -SK_REACH ? `<i class="ska lo" style="border-right-color:${c}"></i>` : r.D > SK_REACH ? `<i class="ska hi" style="border-left-color:${c}"></i>` : `<i class="skd" style="left:${x(r.D)}%;background:${c}"></i>`;
  }
  return `<span class="sktrack" dir="ltr" role="img" aria-label="${esc(label)}">${s}</span>`;
}
// Me's strip: every track row as a dot by its z (the band in the middle is "your level", z between -2 and 2)
function skStrip(R) {
  const W = 96, H = 30, x = z => Math.max(5, Math.min(W - 5, W / 2 + z / 3 * (W / 2 - 5)));
  let s = `<rect x="${x(-2).toFixed(1)}" y="2" width="${(x(2) - x(-2)).toFixed(1)}" height="${H - 4}" rx="6" fill="var(--tonal)"/><line x1="${W / 2}" x2="${W / 2}" y1="4" y2="${H - 4}" stroke="var(--soft)" stroke-width="1.2"/>`;
  SKL.TRACK.forEach((id, i) => { const r = R.rows[id]; if (r.n >= SKL.MIN_DUELS) s += `<circle cx="${x(r.z).toFixed(1)}" cy="${6 + (i % 4) * 6}" r="3.2" fill="${skCol(r)}" opacity="${r.word === 'level' ? 0.6 : 1}"/>`; });
  return `<svg class="skstrip" viewBox="0 0 ${W} ${H}" dir="ltr" aria-hidden="true">${s}</svg>`;
}
const skPast = (R, id) => R.trend.slice(-7).map(p => p.pts[id] && p.pts[id].D).filter(v => v != null);
// the compact card on Me (between Your focus and This week): who is below or above, Converting, and the way to every row
function skillMeCard() {
  const R = skillData(), rated = SKL.TRACK.filter(id => R.rows[id].n >= SKL.MIN_DUELS);
  const lo = rated.filter(id => R.rows[id].word === 'below'), hi = rated.filter(id => R.rows[id].word === 'above');
  const names = L => L.map(id => `<span>${esc(SX.skillName(id))}</span>`).join(', ');
  const sum = !rated.length ? `<span>${esc(KT.sumFew)}</span>` : lo.length || hi.length ? [lo.length ? `<span>${esc(KT.sumBelow)}</span> ${names(lo)}` : '', hi.length ? `<span>${esc(KT.sumAbove)}</span> ${names(hi)}` : ''].filter(Boolean).join(' · ') : `<span>${esc(KT.sumLevel)}</span>`;
  const st = skillStatus(R), c = R.conv, sub = st ? `<span>${esc(st)}</span>` : c.n ? `<span>${esc(KT.sumConv(c.won, c.n))}</span>` : `<span>${esc(KT.meOpen)}</span>`;
  return `<section class="card" id="me-skill"><h2><span>${esc(KT.title)}</span> · <span>${esc(KT.window)}</span></h2><div class="list"><a class="item skme" href="#me-skills"><div class="skmt"><b class="sksum">${sum}</b><br><small>${sub}</small></div>${skStrip(R)}</a></div></section>`;
}
// The minutes Today's plan gives each skill, kept when Today draws (the Skills page reads it): by the entry's skill, its must-do spot's or its pace kind's
function skillTodayNote(plan) {
  const m = {};
  for (const b of plan.blocks) for (const e of b.entries) {
    const sk = e.skill || (String(e.id).startsWith('must:') ? SKL.focusSkill(String(e.id).slice(5)) : null) || SKL.KIND_SKILL[e.kind];
    if (sk && e.minutes > 0) m[sk] = (m[sk] || 0) + e.minutes;
  }
  SKTODAY = { date: localDate(), m };
}
// the Skills page (Me › Your skills, docs/specs/2026-12-18-skills.md "The Skills page"): one card per skill, weakest first: its estimated rating, its trend
// and a "?" for how it is measured; a card opens into the trend, the moments of his games behind the number (each opens the review at that move)
// and one action. A phone shows the cards in one list, closed; a computer (desktop mode) a grid, open. SKOPEN: the cards he opened or closed.
const SKOPEN = new Map(), SK_IDS = SKL.ORDER.filter(id => id !== 'all');
const skillWeekly = () => (SKW8 ||= SX.skillWeekly(saveOf()));
function skMoment(id, x) {
  const g = x.g, ev = ((S.cls[g.id] || {}).events || []).find(v => v.ply === x.ply) || null, m = SU.momentOf(g, x.ply, ev, (labelsOf(g) || [])[x.ply] || null);
  const tag = (m.kind && THROWN_KIND[m.kind]) || EV_TAG[id], meta = [m.best ? KT.evBetter(m.best) : '', m.loss ? KT.evLost(m.loss) : '', id === 'time' && m.clk != null ? KT.evClock(m.clk) : ''].filter(Boolean);
  const board = SU.miniBoard(m.fen, g.color, m.uci, m.bestUci, classicBoard(PREF.board));
  return `<a class="skmom" href="#game-${g.rid}-${m.ply}" data-ply="${m.ply}">${board}<div class="skmt"><div class="skmh"><b class="skmv" dir="ltr">${m.moveNo}${m.black ? '...' : '.'}${esc(m.san)}</b> <span class="sktag">${esc(tag)}</span></div>
    <div class="skmg"><b>${nm(g.opp)}</b> <small data-notr>${esc(SX.dateText(g.end * 1000, getLang()))}</small></div><p class="skml">${esc(m.line || (ev ? '' : KT.evSlip))}</p>${meta.length ? `<small class="skmm">${meta.map(t => `<span>${esc(t)}</span>`).join(' · ')}</small>` : ''}</div></a>`;
}
function skEvidence(id) {
  const list = SX.skillMoments(saveOf(), id, 3), conv = id === 'converting';
  return `<h3 class="sectitle">${esc(KT.evT)}</h3><p class="note">${esc(conv ? KT.evSubConv : KT.evSub)}</p>${list.length ? `<div class="skmoms">${list.map(x => skMoment(id, x)).join('')}</div>` : `<p class="note">${esc(KT.evNone)}</p>`}${id === 'endgames' ? rookcEvidence() : ''}`;
}
function skCard(id, e, R, W, sw, open) {
  const conv = id === 'converting', tr = SU.trendOf(W, id), few = e.state === 'few', lang = getLang();
  const num = few ? `<b class="skfew">${esc(SKW.few)}</b><span class="skpm">${esc(KT.fewHint(SKL.MIN_DUELS, e.n))}</span>`
    : conv ? `<b class="skrt" dir="ltr">${e.rate}%</b><span class="skpm"><span>${esc(KT.convRow(e.won, e.n))}</span> · <span>${esc(KT.conf[e.conf])}</span></span>`
    : `<b class="skrt" dir="ltr">≈ ${e.rating}</b><span class="skpm"><bdi dir="ltr">±${e.se}</bdi> · <span>${esc(KT.conf[e.conf])}</span></span>`;
  const d = tr.delta, cls = d == null ? '' : d > 0 ? 'up' : d < 0 ? 'dn' : 'fl', unit = conv ? '%' : '';
  const trend = few || (d == null && SU.spark(tr.vals) === '') ? '' : `<span class="sktr ${cls}${tr.noise ? ' nz' : ''}">${d == null ? '' : `<b dir="ltr">${d > 0 ? '↑' : d < 0 ? '↓' : '→'} ${d === 0 ? '' : Math.abs(d) + unit}</b>${d === 0 ? ` <span>${esc(KT.steady)}</span>` : ''}`}${SU.spark(tr.vals)}</span>`;
  let tl = '';
  if (few) tl = '';
  else if (d == null) tl = `<p>${esc(KT.noTrend)}</p>`;
  else {
    const f = d === 0 ? KT.flatL(tr.weeks) : conv ? (d > 0 ? KT.upP(d, tr.weeks) : KT.downP(-d, tr.weeks)) : d > 0 ? KT.upL(d, tr.weeks) : KT.downL(-d, tr.weeks), rm = conv ? null : SU.ratingMoved(W, tr.weeks);
    tl = `<p><b>${esc(f)}</b>${tr.noise && d !== 0 ? ` <span class="note">${esc(KT.noise)}</span>` : ''}</p>${rm ? `<p class="note"><span>${esc(rm > 0 ? KT.ratRose(rm) : KT.ratFell(-rm))}</span>${tr.gap ? ` <span>${esc(tr.gap > 0 ? KT.gapUp(tr.gap) : KT.gapDown(-tr.gap))}</span>` : ''}</p>` : ''}`;
  }
  const gap = !few && !conv ? `<p><b>${esc(KT.gap(e.D, R.rows[id].se))}</b></p>` : '';
  const help = `<p>${esc(SKHOW[id])}</p>${conv ? '' : `<p>${esc(SKHOW.gap)}</p>`}<p class="note">${esc(conv ? KT.window : SKWIN[id](e.n))}</p>`;
  const mins = SKTODAY && SKTODAY.date === localDate() ? (SKTODAY.m[id] > 0 ? KT.todayMin(Math.max(1, Math.round(SKTODAY.m[id]))) : KT.todayNone) : '';
  const week = sw && sw.pick === id ? ` <span class="sktag">${esc(KT.weekTag)}</span>` : '';
  return `<article class="skcard" id="skc-${id}" data-sk="${id}" data-state="${e.state}" data-word="${conv ? 'rate' : e.word || 'few'}" data-open="${open ? 1 : 0}">
    <div class="skhd"><button type="button" class="sktop" aria-expanded="${open}" aria-controls="skb-${id}">
      <span class="skname"><b>${esc(SX.skillName(id))}</b>${week}<span class="skmean">${esc(SKMEAN[id])}</span></span>
      <span class="sknum">${num}</span>${trend}<i class="skchev" aria-hidden="true"></i></button>
      <button type="button" class="ibtn ghost skq" aria-expanded="false" aria-label="${esc(KT.helpAria)}" aria-controls="skh-${id}">?</button></div>
    <div class="skhelp" id="skh-${id}" hidden>${help}</div>
    <div class="skbody" id="skb-${id}"${open ? '' : ' hidden'}>
      <div class="sktl">${SU.spark(tr.vals, { w: 160, h: 48, dots: true })}<div>${tl}${gap}</div></div>
      <div class="skev" data-ready="0">${open ? '' : ''}</div>
      <div class="skact"><button type="button" class="acc skgo" data-sk="${id}">${esc(KT.trainThis)}</button>${mins ? `<span class="skmin">${esc(mins)}</span>` : ''}
        <span class="note sktrains"><span>${esc(KT.trainsLine)}</span> ${SKTR[id].slice(0, 2).map(t => `<span>${esc(t)}</span>`).join(', ')}</span><a class="skmore" href="#skill-${id}">${esc(KT.fullPic)}</a></div>
    </div></article>`;
}
function vSkills(redraw = false) {
  const R = skillData(), sw = curSkillWeek(), W = skillWeekly();
  if (!redraw) skillLog(e => { e.card++; });
  const ests = Object.fromEntries(SK_IDS.map(id => [id, SU.estimate(R, id)])), order = SU.weakestFirst(SK_IDS, ests), openOf = id => (SKOPEN.has(id) ? SKOPEN.get(id) : DESKQ.matches);
  const ins = sw ? sw.insights : [], fresh = new Set((sw && sw.fresh) || []);
  const insHtml = x => `<p class="skins">${fresh.has(x.key) ? `<span class="sktag">${esc(KT.newTag)}</span> ` : ''}<span>${esc(insightText(x))}</span></p>`;
  const st = skillStatus(R);
  view.innerHTML = `${topbar(KT.title, { sub: KT.window, close: 'me' })}
    <p class="note skintro">${R.rating ? esc(KT.sumRating(R.rating)) : ''}</p>
    <div class="skgrid" id="skills-all">${order.map(id => skCard(id, ests[id], R, W, sw, openOf(id))).join('')}</div>
    ${st ? `<p class="note skstat">${esc(st)}</p>` : ''}
    ${ins.length ? `<section class="card" id="skills-ins"><h2>${esc(KT.insT)}</h2>${insHtml(ins[0])}${ins.length > 1 ? `<details class="tgroup"><summary><b>${esc(KT.allIns)}</b><span class="tag">${ins.length - 1}</span></summary>${ins.slice(1).map(insHtml).join('')}</details>` : ''}</section>` : ''}
    <p class="note" id="skills-relate">${esc(KT.relate)}</p>`;
  const fill = c => { const ev = c.querySelector('.skev'); if (ev && ev.dataset.ready !== '1') { ev.innerHTML = skEvidence(c.dataset.sk); ev.dataset.ready = '1'; } };
  const grid = $('#skills-all');
  for (const c of grid.querySelectorAll('.skcard')) if (c.dataset.open === '1') fill(c);
  grid.onclick = ev => {
    const c = ev.target.closest('.skcard'); if (!c) return; const id = c.dataset.sk;
    const go = ev.target.closest('.skgo'), q = ev.target.closest('.skq'), hd = ev.target.closest('.sktop');
    if (go) return skillStart(id, false);
    if (q) { const h = c.querySelector('.skhelp'); h.hidden = !h.hidden; q.setAttribute('aria-expanded', String(!h.hidden)); return; }
    if (hd) {
      const open = c.dataset.open !== '1'; c.dataset.open = open ? '1' : '0'; hd.setAttribute('aria-expanded', String(open)); c.querySelector('.skbody').hidden = !open; SKOPEN.set(id, open);
      if (open) { fill(c); skillLog(e => { e.detail[id] = (e.detail[id] || 0) + 1; }); }
    }
  };
}
// the minutes a skill trained this week (daily().ss, kept in S.meta.hist), and a drill rating's change over 4 weeks (daily().rt)
function skillMinutes(id) {
  const w = SX.rollingWeek(Date.now(), 0), at = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  let s = 0;
  for (const [k, h] of Object.entries(S.meta.hist || {})) if (h && h.ss && at(k) >= w.from && at(k) < w.to) s += h.ss[id] || 0;
  s += (daily().ss || {})[id] || 0;
  return Math.round(s / 60);
}
function skillRateChange(key) {
  const now = drillRatings()[key], from = Date.now() - SX.SKILL_DAYS * DAY;
  const old = Object.entries(S.meta.hist || {}).filter(([k, h]) => h && h.rt && h.rt[key] != null && new Date(k).getTime() >= from).sort((a, b) => (a[0] < b[0] ? -1 : 1))[0];
  const then = old ? old[1].rt[key] : (daily().rt || {})[key];
  return now != null && then != null ? now - then : null;
}
// the 8 week ends of a skill: its gap with the band and his level at 0 (Converting: its rate)
function skillChart(id, R) {
  const pts = R.trend.map(p => ({ t: p.t, v: id === 'converting' ? (p.conv.n ? { D: p.conv.won / p.conv.n * 100 } : null) : p.pts[id] })).filter(p => p.v);
  if (!pts.length) return `<p class="note">${esc(KT.chartNone)}</p>`;
  const W = 320, H = 150, L = 30, Rr = 10, T = 12, B = 26, conv = id === 'converting';
  const hi = conv ? 100 : Math.max(100, ...pts.map(p => Math.abs(p.v.D) + p.v.se)), lo = conv ? 0 : -hi;
  const x = i => (pts.length === 1 ? (L + W - Rr) / 2 : L + i / (pts.length - 1) * (W - L - Rr)), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let s = '';
  if (!conv) {
    s += `<line x1="${L}" x2="${W - Rr}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="var(--soft)" stroke-dasharray="4 4"/><text x="${L - 4}" y="${(y(0) + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--soft)">0</text>`;
    s += `<polygon points="${[...pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v.D + p.v.se).toFixed(1)}`), ...pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v.D - p.v.se).toFixed(1)}`).reverse()].join(' ')}" fill="var(--brand)" opacity=".15"/>`;
  } else for (const v of [0, 50, 100]) s += `<line x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 4}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="var(--soft)">${v}%</text>`;
  s += `<polyline points="${pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v.D).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linejoin="round"/>`;
  s += pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v.D).toFixed(1)}" r="4" fill="${conv ? 'var(--brand)' : skCol({ word: p.v.z <= -2 ? 'below' : p.v.z >= 2 ? 'above' : 'level' })}"/><text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="var(--soft)">${esc(SX.dateText(p.t - DAY, getLang()))}</text>`).join('');
  return `<svg class="skchart" viewBox="0 0 ${W} ${H}" dir="ltr" role="img" aria-label="${esc(conv ? KT.chartConv : KT.chartT)}">${s}</svg>${conv ? '' : `<p class="note skleg"><span>${esc(KT.chartLevel)}</span>: 0</p>`}`;
}
// a skill's detail: the word, the gap and its band, plays like, the window; the trend; how it is measured; the games; what moves it; its insights; Train it now
function vSkill(id) {
  if (!SKL.ORDER.includes(id)) return go('me-skills');
  const R = skillData(), sw = curSkillWeek(), lang = getLang(), save = saveOf(), conv = id === 'converting';
  skillLog(e => { e.detail[id] = (e.detail[id] || 0) + 1; });
  const dt = g => `<small data-notr>${esc(SX.dateText(g.end * 1000, lang))}</small>`, res = g => esc(KT.res[(S.cls[g.id] || {}).score ?? resultScore(g.result)] || '');
  let head, games, how;
  if (conv) {
    const c = R.conv, T = c.thrown, kinds = {}; for (const x of T) kinds[x.kind] = (kinds[x.kind] || 0) + 1;
    head = `<p class="skbig">${esc(c.n ? KT.winConv(c.won, c.n, c.drew) : KT.convNone)}</p>${T.length ? `<p>${esc(KT.thrownN(T.length, c.lost, c.drew))}</p><p class="skkinds">${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span class="skchip"><b>${n}</b> <span>${esc(THROWN_KIND[k] || THROWN_KIND.none)}</span></span>`).join('')}</p>` : ''}`;
    how = `<p>${esc(SKHOW.converting)}</p>`;
    const list = SX.skillDuels(save, id).slice(0, 12);
    games = { sub: KT.thrownSub, rows: list.map(x => `<a class="item" href="#game-${x.g.rid}${x.ply != null ? '-' + x.ply : ''}" data-ply="${x.ply ?? ''}"><span><b data-notr>${nm(x.g.opp)}</b> ${dt(x.g)}<br><small><span>${res(x.g)}</span> · <span>${esc(THROWN_KIND[x.kind] || THROWN_KIND.none)}</span></small></span></a>`) };
  } else {
    const r = R.rows[id];
    head = `<p class="skbig ${r.word}" data-word="${r.word}">${esc(SKW[r.word])}</p>${r.n >= SKL.MIN_DUELS ? `<p><b>${esc(KT.gap(r.D, r.se))}</b> · <span>${esc(KT.playsLike(Math.round((R.rating || 0) + r.D)))}</span></p>` : ''}<p class="note">${esc(SKWIN[id](r.n))}</p>${skTrack(r, skPast(R, id), SX.skillName(id))}`;
    how = `<p>${esc(SKHOW[id])}</p><p>${esc(SKHOW.gap)}</p><p class="skrec">${esc(KT.record(r.l, r.w, r.d))}</p>`;
    const list = SX.skillDuels(save, id).filter(x => x.s === 0).slice(0, 12);
    games = { sub: KT.gamesSub, rows: list.map(x => `<a class="item" href="#game-${x.g.rid}${x.ply != null ? '-' + x.ply : ''}" data-ply="${x.ply ?? ''}"><span><b data-notr>${nm(x.g.opp)}</b> ${dt(x.g)}<br><small><span>${res(x.g)}</span> · <span>${esc(KT.lossVs(Math.round(x.a), Math.round(x.b)))}</span></small></span></a>`) };
  }
  const mins = skillMinutes(id), rk = SKRAT[id], ch = rk ? skillRateChange(rk[0]) : null;
  const moves = `<p class="note">${esc(KT.movesGames)}</p><p class="skkinds"><span>${esc(KT.trainers)}</span> ${SKTR[id].map(t => `<span class="skchip">${esc(t)}</span>`).join('')}</p>
    <p id="skmin"><span>${esc(mins ? KT.trainMin(mins) : KT.trainNone)}</span></p>${id === 'endgames' ? rookcEvidence() : ''}${ch != null ? `<p id="skrate"><span>${esc(rk[1])}</span> <span>${esc(KT.rateCh(ch))}</span></p>` : ''}`;
  const ins = (sw ? sw.insights : []).filter(x => x.skill === id);
  view.innerHTML = `${topbar(SX.skillName(id), { sub: KT.window, close: 'me-skills' })}
    <section class="card skhead" id="skill-head" style="margin-top:12px">${head}</section>
    <section class="card" id="skill-chart"><h2>${esc(conv ? KT.chartConv : KT.chartT)}</h2>${skillChart(id, R)}</section>
    <section class="card" id="skill-how"><h2>${esc(KT.howT)}</h2>${how}</section>
    <section class="card" id="skill-games"><h2>${esc(KT.gamesT)}</h2><p class="note">${esc(games.sub)}</p>${games.rows.length ? `<div class="list">${games.rows.join('')}</div>` : `<p class="note">${esc(KT.noGames)}</p>`}</section>
    <section class="card" id="skill-moves"><h2>${esc(KT.movesT)}</h2>${moves}</section>
    ${ins.length ? `<section class="card" id="skill-ins"><h2>${esc(KT.insT)}</h2>${ins.map(x => `<p class="skins"><span>${esc(insightText(x))}</span></p>`).join('')}</section>` : ''}
    <section class="card" id="skill-train"><button type="button" id="sktrain">${esc(KT.train)}</button></section>`;
  $('#sktrain').onclick = () => skillStart(id, false);
}

/* ---- profiles ---- */
const profName = () => { const id = store.currentProfile(), p = (S.profiles || []).find(x => x.id === id); return p ? p.name : ''; };
async function switchTo(id) {
  // let queued saves finish first (up to 8 seconds), so nothing of this profile is lost
  for (let t = 0; t < 40 && store.unsaved() > 0; t++) await new Promise(r => setTimeout(r, 200));
  store.switchProfile(id); try { history.replaceState(null, '', '#today'); } catch (e) { /* ignore */ } location.reload();
}
function vNoRep() {
  view.innerHTML = `${topbar('Openings', { close: 'today' })}<section class="hero" style="margin-top:12px">${emptyFig()}<h2>Your repertoire isn't built yet</h2>
    ${S.meta.legacy ? `<p>The opening trees in this app are built for one player, from his games, with every move checked by the engine.</p>
    <p><span>To get yours, say this in your chat with Claude:</span> <bdi data-notr>build the opening repertoire for ${esc(USER)}</bdi></p><p>Claude looks at what you play and what your opponents play against you, then builds your lines.</p>` : '<p>Soon you pick your openings here: a few trees of lines, every move checked by the engine.</p>'}</section>`;
}

/* ---- settings ---- */
// a look preview: the look's own tokens (data-look on the element) give its background, card, accent and heading font
const lookOpt = id => `<button type="button" class="opt lookopt ${PREF.look === id ? 'on' : ''}" data-pick="${id}" aria-pressed="${PREF.look === id}"><span class="lp" data-look="${id}" data-notr aria-hidden="true"><i class="lp-card"></i><i class="lp-acc"></i><b class="lp-aa">Aa אב</b></span><span class="lp-nm"><b data-notr>${setName(id, LOOKS[id].name)}</b><small>${LOOKS[id].blurb}</small></span></button>`;
const loadPreviewFonts = () => { for (const id of LOOK_IDS) if (id !== PREF.look) lookFont(id, true); };
// the one-time "Pick your look" sheet (Today, until lookAsked)
function showLookPicker() {
  if (document.getElementById('looksheet')) return;
  loadPreviewFonts();
  const el = document.createElement('div'); el.id = 'looksheet'; el.className = 'looksheet';
  el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="lsh-t"><h2 id="lsh-t">Pick your look</h2><div class="lookopts">${LOOK_IDS.map(lookOpt).join('')}</div><p class="note">You can change it any time in Settings.</p><button type="button" class="ghost" id="lsh-x">Keep Club Night</button></div>`;
  document.body.appendChild(el);
  const onKey = e => { if (e.key === 'Escape') close(); };
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey); if (!PREF.lookAsked) setPref('lookAsked', true); };
  document.addEventListener('keydown', onKey);
  for (const b of el.querySelectorAll('[data-pick]')) b.onclick = () => { setLook(b.dataset.pick); close(); };
  $('#lsh-x').onclick = close;
  const first = el.querySelector('.lookopt.on') || el.querySelector('.lookopt'); if (first) first.focus();
}
// roughly how many moves (each side) a search of this size sees, from measured depths
function depthWord(k, nodes) { return Math.round((14 + 1.8 * Math.log2(Math.max(1, nodes / 100000)) + (k === 'full' ? 1 : 0)) / 2); }
// remember what each device can do, so it can be checked from a distance
function noteDevice() {
  const info = engine.deviceInfo(); info.at = Date.now();
  S.meta.devices = S.meta.devices || {}; S.meta.devices[info.phone ? 'phone' : 'pc'] = info; saveMeta();
}
// Settings -> Sounds: which pack plays ("The look's own" follows the look), each with a play button; the Sounds switch on Sound and coach stays the master
// Settings -> Coach: the voice of the coach (js/voice.js), each with its preview line in the language of the app (docs/specs/2026-12-19-coach-voices.md)
const voiceOpt = v => { const L = getLang() === 'he' ? 'he' : 'en', on = (PREF.voice || 'classic') === v;
  return `<button type="button" class="opt voiceopt ${on ? 'on' : ''}" data-voice-pick="${v}" aria-pressed="${on}"><span class="vo-nm"><b>${esc(VNAME[v][L])}</b><small>${esc(VBLURB[v][L])}</small></span><span class="vo-pv">${esc(VPREV[v][L])}</span></button>`; };
const coachCard = () => `<section class="card" id="coachcard"><h2>Coach</h2><div class="voiceopts" id="voiceopts">${VOICES.map(voiceOpt).join('')}</div><p class="note" style="margin-top:8px">How the coach talks. The chess facts never change, only the tone: the opener, the praise and the sign-off.</p></section>`;
const soundsCard = () => `<section class="card" id="soundcard"><h2>Sounds</h2><div class="sndrows">${SOUND_CHOICES.map(v => { const on = (PREF.sounds || 'look') === v, nm = v === 'look' ? "The look's own" : setName(v, LOOKS[v].name); return `<div class="sndrow"><button type="button" class="opt sndopt ${on ? 'on' : ''}" data-k="sounds" data-v="${v}" aria-pressed="${on}"><span ${v === 'look' ? '' : 'data-notr'}>${nm}</span></button><button type="button" class="sndplay" data-play="${v}" aria-label="Play ${nm}">▶</button></div>`; }).join('')}</div></section>`;
const gameRules = () => S.meta.rules ?? false; // (the profile's config: off by default)
/* ---- Board and pieces: our own sets (img/sets/sets.json), the look's own first, Classic last (the old pieces on four board colours) ---- */
const curSet = () => resolveSet(PREF.set, PREF.look, setList().map(s => s.id));
// what the offline copy needs to know about this player (js/warm.js coreFiles); reads only, no puzzle state is made here
function offlineNeeds() {
  const set = curSet(), s = setList().find(x => x.id === set), r = [(S.meta.puz && S.meta.puz.rating) || myLevel(), S.meta.calc && S.meta.calc.rating].filter(Boolean);
  return { set, board: !!(s && s.board), pack: soundPack(), rating: r.length ? Math.max(...r) : 0, lo: r.length ? Math.min(...r) : 0, threads: (navigator.hardwareConcurrency || 1) > 1, seed: seedUrl() };
}
// Classic's tile: the corner of a board in its colours with the old pieces, like the sets' own tiles
function classicTile() {
  const b = classicBoard(PREF.board), P = ['br', 'bn', 'bb', 'bq', 'bp', 'bp', 'bp', 'bp', '', '', '', '', 'wp', 'wp', 'wp', 'wp'];
  return `<svg class="cltile" viewBox="0 0 160 160" style="--a:var(--bt-${b}-l);--b:var(--bt-${b}-d)">${P.map((p, i) => { const x = i % 4 * 40, y = Math.floor(i / 4) * 40; return `<rect class="${(i % 4 + Math.floor(i / 4)) % 2 ? 'd' : 'l'}" x="${x}" y="${y}" width="40" height="40"/>${p ? `<use href="lib/cm-assets/pieces/standard.svg#${p}" x="${x}" y="${y}" width="40" height="40"/>` : ''}`; }).join('')}</svg>`;
}
const setArt = id => id === 'classic' ? classicTile() : `<img src="img/sets/${id}.webp" alt="" width="160" height="160" decoding="async">`;
const setTile = (id, name, art, notr = true) => `<button type="button" class="opt settile ${PREF.set === id ? 'on' : ''}" data-set="${id}" aria-pressed="${PREF.set === id}"><span class="stimg" aria-hidden="true">${art}</span><span class="stnm"${notr ? ' data-notr' : ''}>${esc(name)}</span></button>`;
const BOARD_COLOURS = [['green', 'Green'], ['brown', 'Wood'], ['blue', 'Blue'], ['grey', 'Stone']];
const setTiles = () => setTile('look', "The look's own", setArt(LOOK_SET[PREF.look] || 'club'), false) + setList().map(s => setTile(s.id, setName(s.id, s.name), setArt(s.id))).join('') + setTile('classic', getLang() === 'he' ? 'קלאסי' : 'Classic', classicTile(), false);
// Piece shape: one chip per shape, a small row of four pieces (white king, black queen, white knight, black pawn) in the current set's own paint,
// from its inlined sprite (board.js inlinePieces): a sprite is fetched once per set (a pick of a set fetches the two of that set, never again), and until it is in
// the page the chip shows four grey placeholders, never empty boxes. data-k="shape" is picked like the other options (setPref).
const SHAPE_CHIPS = [['classic', 'Standard', 'The shapes you know from diagrams'], ['studio', 'Drawn', "The set's own drawn pieces"]];
const PH = [0, 1, 2, 3].map(i => `<rect class="ph" x="${i * 40 + 9}" y="6" width="22" height="30" rx="9"/>`).join('');
const shapeArt = v => { const set = curSet(); if (!piecesInlined(set, v)) { piecesReady(set, v).then(() => markShape()); return PH; } const p = inlinePieces(set, v); return ['wk', 'bq', 'wn', 'bp'].map((id, i) => `<use href="#${p}${id}" x="${i * 40}" y="0" width="40" height="40"/>`).join(''); };
const shapeChips = () => SHAPE_CHIPS.map(([v, l, sub]) => `<button type="button" class="opt shapeopt ${PREF.shape === v ? 'on' : ''}" data-k="shape" data-v="${v}" aria-pressed="${PREF.shape === v}"><svg class="shapeprev" viewBox="0 0 160 40" aria-hidden="true">${shapeArt(v)}</svg><b>${l}</b><span>${sub}</span></button>`).join('');
const markShape = () => { for (const c of document.querySelectorAll('#shapeopts .shapeopt')) { const on = c.dataset.v === PREF.shape; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); c.querySelector('.shapeprev').innerHTML = shapeArt(c.dataset.v); } };
// the credit (CC BY-SA asks for the authors and the licence): the Latin names and the licence link are isolated left-to-right, so a Hebrew line never splits them
const shapeCredit = () => { const he = getLang() === 'he'; return `<p class="note shapecredit" data-notr>${he ? 'הצורות הסטנדרטיות: כלי <bdi dir="ltr">cburnett</bdi> של ' : 'Standard shapes: the <bdi dir="ltr">cburnett</bdi> pieces by '}<bdi dir="ltr">Colin M.L. Burnett</bdi>${he ? ' ושל ' : ' and '}<bdi dir="ltr">Rfc1394</bdi>${he ? ', רישיון ' : ', licence '}<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener"><bdi dir="ltr">CC&nbsp;BY-SA&nbsp;3.0</bdi></a>.</p>`; };
// Credits (GPL asks for the source and the licence): Stockfish, Maia, the opening explorer's games, the standard pieces. English and Hebrew inline, like the piece credit; names and licences stay left-to-right
const creditsCard = () => {
  const he = getLang() === 'he', L = (t, u) => `<a href="${u}" target="_blank" rel="noopener"><bdi dir="ltr">${t}</bdi></a>`, B = t => `<bdi dir="ltr">${t}</bdi>`;
  const row = (what, name, lic, url) => `<p class="note" data-notr>${what}: ${L(name, url)}, ${he ? 'רישיון' : 'licence'} ${B(lic)}.</p>`;
  return `<section class="card" id="creditscard"><h2>${he ? 'קרדיטים' : 'Credits'}</h2>
    ${row(he ? 'מנוע השחמט' : 'Chess engine', 'Stockfish 19', 'GPLv3', 'https://github.com/official-stockfish/Stockfish')}
    ${row(he ? 'היריב שמשחק כמו בן אדם' : 'The opponent that plays like a human', 'Maia (CSSLab, University of Toronto)', 'GPL-3.0', 'https://github.com/CSSLab/maia-chess')}
    ${row(he ? 'נתוני סייר הפתיחות' : 'Opening explorer data', 'lichess.org database, Dec 2017', 'CC0', 'https://database.lichess.org/')}
    ${row(he ? 'הצורות הסטנדרטיות' : 'Standard piece shapes', 'cburnett (Colin M.L. Burnett)', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/')}
    <p class="note" data-notr>${he ? 'קוד המקור של האפליקציה' : 'The source code of this app'}: ${L('github.com/oryosef1/chess-trainer', 'https://github.com/oryosef1/chess-trainer')}.</p></section>`;
};
function setCard() {
  const on = classicBoard(PREF.board);
  return `<section class="card" id="setcard"><div class="setgal">${setTiles()}</div>
    <h3 class="sectitle">Piece shape</h3><div class="opts two" id="shapeopts">${shapeChips()}</div>
    ${shapeCredit()}
    <div class="list skinsw"><button type="button" class="item nochev sw" data-sw="setSkin" role="switch" aria-checked="${!!PREF.setSkin}"><span><b>Match the app to the set</b><br><small>The whole app in the set's colours and heading font</small></span><span class="switch"><i></i></span></button></div>
    <div id="classicbt" ${curSet() === 'classic' ? '' : 'hidden'}><h3 class="sectitle">Board colours</h3><div class="opts">${BOARD_COLOURS.map(([v, l]) => `<button type="button" class="opt ${on === v ? 'on' : ''}" data-k="board" data-v="${v}" aria-pressed="${on === v}"><i class="sw4" style="--a:var(--bt-${v}-l);--b:var(--bt-${v}-d)"></i><span>${l}</span></button>`).join('')}</div></div></section>`;
}
// after a pick, a look change or a board colour: the marked tile, the look's own tile art, Classic's colours (shown while Classic is on the board)
function markSets() {
  const card = $('#setcard'); if (!card) return;
  for (const o of card.querySelectorAll('[data-set]')) { const on = o.dataset.set === PREF.set; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); }
  const own = card.querySelector('[data-set="look"] .stimg'); if (own) own.innerHTML = setArt(LOOK_SET[PREF.look] || 'club');
  const cl = card.querySelector('[data-set="classic"] .stimg'); if (cl) cl.innerHTML = classicTile();
  card.querySelector('#classicbt').hidden = curSet() !== 'classic';
  markShape(); // the chips wear the new set's paint
  markMode();
}
// Settings -> Colours: the mode marked (it decides for every look and set skin)
function markMode() {
  const row = $('#modeopts'); if (!row) return;
  for (const o of row.querySelectorAll('.opt[data-k="mode"]')) { const on = o.dataset.v === PREF.mode; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); }
}
// Settings, Games to bring in: where his games come from (S.meta.source) and his username on each site. A new Lichess name is checked with Lichess
// first (one request, through the queue: js/sites.js). Saved: the next sync asks the sites at once.
function srcCard() {
  const src = LI.sourceOf(S.meta), sites = LI.sitesOf(S.meta), main = src === 'both' ? mainSite() : S.meta.mainSite || SX.mainSiteOf(S.games);
  const opt = (k, t) => `<button type="button" class="opt ${src === k ? 'on' : ''}" data-src="${k}" aria-pressed="${src === k}" style="min-height:52px;justify-content:center"><b${k === 'both' ? '' : ' data-notr'}>${t}</b></button>`;
  const field = (id, site, label, v) => `<div class="srcname" data-site="${site}" style="margin-top:12px" ${sites.includes(site) ? '' : 'hidden'}><label for="${id}"><b>${label}</b></label><input id="${id}" class="field" value="${esc(v)}" autocomplete="off" autocapitalize="off" spellcheck="false"></div>`;
  return `<h3 class="sectitle">Where they come from</h3><div class="opts" id="srcopts" role="group" aria-label="Where your games come from" style="grid-template-columns:repeat(3,minmax(0,1fr))">${opt('chesscom', 'Chess.com')}${opt('lichess', 'Lichess')}${opt('both', 'Both')}</div>
    ${field('liname', 'lichess', 'Your Lichess username', liUser())}
    <div id="mainrow" style="margin-top:12px" ${src === 'both' ? '' : 'hidden'}><b>Main site</b><div class="opts" id="mainopts" role="group" aria-label="Main site" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:6px">${['chesscom', 'lichess'].map(k => `<button type="button" class="opt ${main === k ? 'on' : ''}" data-main="${k}" aria-pressed="${main === k}" style="min-height:52px;justify-content:center"><b data-notr>${k === 'lichess' ? 'Lichess' : 'Chess.com'}</b></button>`).join('')}</div>
    <p class="note" style="margin-top:6px">Your rating numbers follow this site. The other one's rating shows beside them on Me.</p></div>
    <div class="row"><button type="button" class="alt" id="srcsave">Save</button></div><p class="msg" id="srcmsg"></p><h3 class="sectitle">Speed</h3>`;
}
function srcWire() {
  let src = LI.sourceOf(S.meta), main = (view.querySelector('[data-main].on') || {}).dataset?.main || 'chesscom';
  const show = () => { const sites = src === 'both' ? ['chesscom', 'lichess'] : [src]; for (const el of view.querySelectorAll('.srcname')) el.hidden = !sites.includes(el.dataset.site); $('#mainrow').hidden = src !== 'both'; };
  for (const b of view.querySelectorAll('[data-main]')) b.onclick = () => {
    main = b.dataset.main;
    for (const o of view.querySelectorAll('[data-main]')) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); }
  };
  for (const b of view.querySelectorAll('[data-src]')) b.onclick = () => {
    src = b.dataset.src; show();
    for (const o of view.querySelectorAll('[data-src]')) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); }
  };
  $('#srcsave').onclick = async () => {
    const msg = $('#srcmsg'), bt = $('#srcsave'), bad = t => { msg.className = 'msg bad'; msg.textContent = t; };
    const li = $('#liname').value.trim().toLowerCase(), needCc = src !== 'lichess', needLi = src !== 'chesscom';
    if (needCc && !USER) { const c = $('#ccn'); if (c) c.focus(); return bad('Type your username as it shows on Chess.com.'); } // (the Chess.com username has its own card: setUsername)
    if (needLi && !LI.LI_NAME.test(li)) return bad('Type your username as it shows on Lichess.');
    const liNew = needLi && li !== liUser();
    if (liNew) { // is there such a player? (offline or busy: kept; the import says it if the name is wrong)
      msg.className = 'msg'; msg.textContent = 'Checking Lichess…'; bt.disabled = true;
      const no = await noLiPlayer(li);
      bt.disabled = false;
      if (no === 'missing') { msg.className = 'msg bad'; msg.innerHTML = noLiHtml(li); return; }
      if (no === 'closed') return bad('That Lichess account is closed.');
    }
    // the profile's config (js/profile.js CFG_FIELDS: source, liUser, mainSite): a profile with only a Lichess name gets the defaults now
    S.meta.source = src; if (src === 'both') S.meta.mainSite = main; // (the series his rating numbers read: js/stats.js)
    if (needLi) S.meta.liUser = li;
    if (liNew) S.meta.liCur = { u: li, t: null }; // a new account: its last 90 days, as a first import
    chkSet({ tried: 0 }); saveMeta(); applyConfig(); ensureCards();
    msg.className = 'msg ok'; msg.textContent = 'Saved. Your new games come in by themselves.';
    const note = $('#gmnote'); if (note) note.textContent = src === 'chesscom' ? 'Which of your Chess.com games are imported and arrive by themselves. Bullet never comes in. Games already in your list stay.' : 'Which of your games are imported and arrive by themselves. Bullet never comes in. Games already in your list stay.';
    if (syncOn()) fetchNew({ force: true }).then(() => pumpQueue()).catch(() => {});
  };
}
// ---- the daily reminder as a calendar file (docs/specs/2026-12-19-new-users.md section 2: no server, so no push) ----
// The time is kept on this device (PREF.remindAt). One widget, used in Settings and on Today when the day's plan is done.
const remindAt = () => (RM.validTime(PREF.remindAt) ? PREF.remindAt : RM.DEFAULT_AT);
const remindHtml = id => `<div class="remind" id="${id}"><div class="row" style="align-items:center;gap:10px"><input type="time" class="field remindat" value="${remindAt()}" aria-label="Reminder time" data-notr style="width:auto" step="900"><button type="button" class="alt remindbtn">Add a daily reminder to my calendar</button></div><p class="msg remindmsg" role="status"></p></div>`;
function remindWire(root) {
  if (!root) return;
  const inp = root.querySelector('.remindat'), msg = root.querySelector('.remindmsg');
  inp.onchange = () => { if (RM.validTime(inp.value)) setPref('remindAt', inp.value); else inp.value = remindAt(); };
  root.querySelector('.remindbtn').onclick = () => {
    if (RM.validTime(inp.value)) setPref('remindAt', inp.value);
    const url = location.origin + location.pathname.replace(/index\.html$/, '') + '#today';
    const ok = RM.downloadIcs(RM.icsReminder({ at: remindAt(), lang: getLang(), url }));
    msg.className = 'msg remindmsg ' + (ok ? 'ok' : 'bad'); msg.textContent = trNow(ok ? 'Reminder file saved. Open it to add it to your calendar.' : 'The reminder file could not be made.');
  };
}
// ---- Delete my data (Settings). Behind a localhost-only flag (?deldata) until the product decision to ship it. ----
const DELDATA = typeof location !== 'undefined' && location.hostname === 'localhost' && /[?&]deldata\b/.test(location.search);
function deleteDataWire() {
  const open = $('#deldata'); if (!open) return;
  const box = $('#delbox');
  open.onclick = () => {
    open.hidden = true;
    box.innerHTML = `<div class="helpbox" role="alertdialog" aria-labelledby="delq"><p id="delq"><b>Delete everything saved for this profile? This cannot be undone, and you will be signed out.</b></p>
      <div class="row"><button type="button" class="alt" id="delyes">Yes, delete everything</button><button type="button" class="alt" id="delno">Keep my data</button></div><p class="msg" id="delmsg" role="status"></p></div>`;
    $('#delno').onclick = () => { box.innerHTML = ''; open.hidden = false; open.focus(); };
    $('#delyes').onclick = async () => {
      const yes = $('#delyes'), no = $('#delno'), m = $('#delmsg'); yes.disabled = no.disabled = true; m.className = 'msg'; m.textContent = trNow('Deleting…');
      try {
        const n = await store.eraseProfile(); await store.eraseLocal(); window.__deleted = n; // (window.__deleted: what went, for the browser test)
        m.className = 'msg ok'; m.textContent = trNow('Deleted. Signing you out…');
        forgetAccount(); try { await store.signOut(); } catch (e) { /* not signed in (memory mode) */ }
        setTimeout(() => { location.hash = ''; location.reload(); }, DELDATA && /[?&]nodelreload\b/.test(location.search) ? 3.6e6 : 900);
      } catch (e) { yes.disabled = no.disabled = false; m.className = 'msg bad'; m.textContent = trNow('Not everything was deleted. Try again.') + (e && e.code ? ' (' + e.code + ')' : ''); }
    };
  };
}
// The mode button on Me (beside Settings): the icon of the mode in effect (the sun while light, the moon while dark) and the word of the setting (Auto, Dark or Light).
// One tap cycles Auto -> Dark -> Light -> Auto (setPref applies it at once); Settings -> Colours has the same three.
const SUN = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const MOON = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>';
const MODE_WORD = { auto: 'Auto', dark: 'Dark', light: 'Light' }, MODE_NEXT = { auto: 'dark', dark: 'light', light: 'auto' };
const modeBtn = () => '<button type="button" class="modebtn" id="modebtn"></button>';
function syncModeBtn() {
  const b = document.getElementById('modebtn'); if (!b) return;
  const dark = darkNow(), word = trNow(MODE_WORD[PREF.mode] || 'Auto'), label = `${trNow('Colours')}: ${word}`;
  b.innerHTML = `${dark ? MOON : SUN}<span data-notr>${esc(word)}</span>`; b.setAttribute('aria-label', label); b.title = label; b.dataset.mode = PREF.mode; b.dataset.now = dark ? 'dark' : 'light';
}
try { new MutationObserver(syncModeBtn).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (e) { /* old browser */ } // the language changed: the label follows
/* ---- Settings (docs/specs/2026-12-22-ui-plan.md, step 6; js/settingsui.js draws them): the first page (#settings) and one page per group
   (#settings-<sub>). A setting applies at once and is kept where it always was: PREF on this device, S.meta per profile. ---- */
const SET_FEN = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'; // (the preview board, and the engine's test position)
const hoursLabel = h => (getLang() === 'he' ? heHours(h) : h === 0.5 ? '30 min' : h === 1 ? '1 hour' : `${h} hours`);
// what each row of the first page says under its title: the value in use
function settingsValues() {
  const he = getLang() === 'he', t = w => `<span>${w}</span>`, n = w => `<span data-notr>${esc(w)}</span>`, join = xs => xs.join(' · ');
  const set = PREF.set, named = setList().find(x => x.id === set), mail = (store.user && store.user.email) || '';
  return {
    training: n(he ? `${heHours(dayHours())} ביום` : `${hoursLabel(dayHours())} a day`),
    board: set === 'look' ? t("The look's own") : set === 'classic' ? n(he ? 'קלאסי' : 'Classic') : n(setName(set, named ? named.name : set)),
    look: join([n(setName(PREF.look, LOOKS[PREF.look].name)), t(MODE_WORD[PREF.mode] || 'Auto'), ...(PREF.text === 'l' ? [t('Large text')] : [])]),
    sound: join([t(PREF.sound ? 'Sounds on' : 'Sounds off'), `${t('Coach')}: ${n(VNAME[PREF.voice || 'classic'][he ? 'he' : 'en'])}`]),
    games: join([LI.sitesOf(S.meta).some(k => (k === 'lichess' ? liUser() : USER)) ? `<bdi dir="ltr">${acctHtml('span')}</bdi>` : t('No username yet'), t(gamesMode() === 'rapid' ? 'Rapid only' : 'Rapid and blitz')]),
    language: n(he ? 'עברית' : 'English'),
    data: mail ? n(mail) : t('Not signed in'),
    engine: t(engine.wanted() === 'full' ? 'Full engine' : 'Lite engine'),
  };
}
// Back to the page above this one: the way he came, when he came from there (the history keeps its order), else that page itself. In its place in the history,
// except when the app opened right on this page: then there is nothing behind it, and the phone's Back after this one must not leave the app
function wireUp(parent) {
  const b = view.querySelector(':scope > .t2 .t2back');
  if (b) b.onclick = () => (history.state && history.state.from === parent ? history.back() : S.navDepth > 0 ? location.replace('#' + parent) : go(parent));
}
// the backup file's content (a game still being analysed is in S.queue, not here)
const backupJson = () => JSON.stringify({ exported: new Date().toString(), meta: S.meta, reviews: S.reviews, deck: { ...S.deck, ...Object.fromEntries(Object.entries(S.cards).map(([k, m]) => [store.cardsDocId(k), store.packCards(k, m)])) }, games: exportable(S.games, S.imported) });
// what one page of settings is drawn from
function settingsData(sub) {
  const o = { prefs: PREF, backLabel: trNow('Back') };
  if (sub === 'training') Object.assign(o, { hours: PL.HOURS.map(h => ({ h, on: h === dayHours(), label: hoursLabel(h) })), remind: remindHtml('remind-s'), hasRep: hasRep(), newLimit: newLimit(), rules: !!gameRules() });
  if (sub === 'board') o.setCard = setCard();
  if (sub === 'look') { loadPreviewFonts(); o.looks = LOOK_IDS.map(lookOpt).join(''); }
  if (sub === 'sound') Object.assign(o, { sounds: soundsCard(), voices: coachCard() });
  if (sub === 'games') Object.assign(o, { username: USER, src: srcCard(), gamesMode: gamesMode(), fp: { on: fpCountThem(), label: FP.T.setting, sub: FP.T.settingSub },
    gmNote: LI.sourceOf(S.meta) === 'chesscom' ? 'Which of your Chess.com games are imported and arrive by themselves. Bullet never comes in. Games already in your list stay.' : 'Which of your games are imported and arrive by themselves. Bullet never comes in. Games already in your list stay.' });
  if (sub === 'language') o.lang = getLang();
  if (sub === 'data') {
    const cur = store.currentProfile(), plist = S.profiles && S.profiles.length ? S.profiles : [{ id: '', name: 'Me' }], signedIn = store.storageMode() === 'db';
    Object.assign(o, { acct: `<bdi dir="ltr">${acctHtml()}</bdi>`, gameCount: S.games.length, importedCount: S.imported.size, email: (store.user && store.user.email) || '', delData: DELDATA,
      profiles: { signedIn, on: signedIn && !!S.profilesOk, addIcon: pi('wq'), acct: acctHtml('span'), list: plist.map(p => ({ id: p.id, name: p.name, active: p.id === cur, icon: pi(p.id === cur ? 'wk' : 'wp') })) } });
  }
  if (sub === 'engine') Object.assign(o, { wanted: engine.wanted(), credits: creditsCard() });
  return o;
}
function vSettings(arg) {
  const sub = SG.subOf(arg);
  if (!sub) {
    view.innerHTML = SG.mainHtml({ values: settingsValues(), backLabel: trNow('Back') });
    wireUp(SG.parentOf(sub));
    if (!setList().length) setsReady.then(() => { if (location.hash === '#settings') vSettings(); }); // the set's name, once sets.json is here
    return;
  }
  view.innerHTML = SG.subHtml(sub, settingsData(sub));
  wireUp(SG.parentOf(sub));
  const all = (sel, f) => { for (const b of view.querySelectorAll(sel)) b.onclick = () => f(b); };
  const one = (id, f) => { const b = view.querySelector('#' + id); if (b) b.onclick = () => f(b); };
  const mark = (sel, b) => { for (const o of view.querySelectorAll(sel)) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); } };
  const draw = () => { const el = view.querySelector('#b'); if (!el) return; if (board) board.destroy(); board = new Board(el, { fen: SET_FEN, orientation: 'w' }); board.lastMove('d1h5'); board.arrow('h5f7', 'good'); };
  draw();
  all('#hrsset button', b => { S.meta.dayHours = Number(b.dataset.h); saveMeta(); mark('#hrsset button', b); });
  all('.lookopt[data-pick]', b => { setLook(b.dataset.pick); mark('.lookopt', b); markSets(); });
  markMode();
  all('.opt[data-k]', b => {
    setPref(b.dataset.k, b.dataset.v); mark(`.opt[data-k="${b.dataset.k}"]`, b);
    if (b.dataset.k === 'board') markSets();
    if (b.dataset.k === 'sounds') preloadPack();
  });
  all('[data-voice-pick]', b => { // the coach's voice: kept in the prefs, used by the next screen that speaks
    setPref('voice', b.dataset.voicePick);
    for (const o of view.querySelectorAll('[data-voice-pick]')) { const on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); }
  });
  all('[data-play]', b => previewPack(packFor(b.dataset.play === 'look' ? PREF.look : b.dataset.play, PREF.look)));
  // Board and pieces: a pick applies to the boards on screen at once (board.js restyles them in place)
  if (view.querySelector('#setcard')) {
    view.querySelector('#setcard').onclick = e => { const t = e.target.closest('[data-set]'); if (t) { setPref('set', t.dataset.set); markSets(); } };
    if (!setList().length) setsReady.then(() => { const g = $('#setcard .setgal'); if (g) { g.innerHTML = setTiles(); markSets(); } }); // sets.json still on its way
  }
  all('[data-sw]', b => {
    const k = b.dataset.sw; setPref(k, !PREF[k]); b.setAttribute('aria-checked', !!PREF[k]);
    if (k === 'coords') draw(); if (k === 'sound' && PREF.sound) sfx.move(); if (k === 'vibe') buzz(40); if (k === 'setSkin') markMode();
  });
  one('sout', async b => { // a second tap confirms (it leaves this device: it must not be one stray tap)
    const t = b.querySelector('b');
    if (!b.dataset.sure) { b.dataset.sure = '1'; t.textContent = 'Tap again to sign out'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; t.textContent = 'Sign out'; } }, 5000); return; }
    forgetAccount(); await store.signOut(); location.hash = ''; location.reload();
  });
  if (view.querySelector('#bkin2')) backupPicker(view.querySelector('#bkin2'));
  one('exp', () => {
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([backupJson()], { type: 'application/json' })); a.download = `chess-trainer-backup-${localDate()}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); $('#emsg').textContent = 'Backup saved.'; }
    catch (e) { $('#emsg').innerHTML = `<span>Not saved:</span> <bdi data-notr>${esc(e.code || e.message)}</bdi>. <span>Use Copy instead.</span>`; }
  });
  one('cp', async () => { try { await navigator.clipboard.writeText(backupJson()); $('#emsg').textContent = 'Copied.'; } catch (e) { $('#emsg').textContent = 'Copy failed.'; } });
  remindWire(view.querySelector('#remind-s')); deleteDataWire();
  one('ccnsave', async () => {
    const u = $('#ccn').value.trim().toLowerCase(), msg = $('#ccnmsg');
    if (!/^[a-z0-9_-]{3,25}$/.test(u)) { msg.className = 'msg bad'; msg.textContent = trNow('Type your username as it shows on Chess.com.'); return; }
    if (u !== USER) {
      msg.className = 'msg'; msg.textContent = '';
      if (await noCcPlayer(u)) { msg.className = 'msg bad'; msg.innerHTML = noCcHtml(u); return; }
      await setUsername(u);
    }
    document.body.classList.toggle('norep', !hasRep());
    msg.className = 'msg ok'; msg.textContent = trNow('Saved.');
  });
  // Enter in a username field saves it, like the button (js/keys.js leaves Enter alone while he types)
  for (const [field, save] of [['ccn', 'ccnsave'], ['liname', 'srcsave']]) {
    const el = view.querySelector('#' + field);
    if (el) el.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); view.querySelector('#' + save).click(); } };
  }
  one('rules', b => { S.meta.rules = !gameRules(); saveMeta(); b.setAttribute('aria-checked', !!S.meta.rules); });
  one('fpcount', b => { S.meta.fpCount = !fpCountThem(); saveMeta(); b.setAttribute('aria-checked', fpCountThem()); }); // fair play (js/fairplay.js): per profile
  all('#langs [data-l]', b => { setLang(b.dataset.l); applyDir(); route(); });
  const engStat = () => {
    const k = engine.kind(), nps = engine.speed(k), w = engine.wanted();
    // one sentence a span, so each has its Hebrew (js/i18n-he-ui.js)
    const says = [engine.crashed() ? 'The app closed while the engine was starting (the phone ran out of memory), so a safer setup is used now. To try the strong one again, tap Full and reopen the app.' : w === 'full' && engine.fullFailed() ? "The full engine didn't load on this device, so the lite one is used. Test again on Wi-Fi to retry." : '',
      `Now: ${engine.label()}.`, nps ? `On this device a deep check takes about ${Math.round(engine.budget('deep') / nps)} s and looks about ${depthWord(k, engine.budget('deep'))} moves ahead.` : 'Not measured on this device yet.',
      engine.fullLater() ? 'This first visit runs the lite engine; the full one is downloaded at a later start, when a screen first needs it.' : '', // (js/engine.js kind)
      w === 'full' ? 'The download is about 100 MB, once; use Wi-Fi.' : ''].filter(Boolean);
    $('#engstat').innerHTML = says.map(x => `<span>${esc(x)}</span>`).join(' ');
  };
  if (view.querySelector('#engstat')) engStat();
  all('[data-nm]', b => { S.meta.newMoves = +b.dataset.nm; saveMeta(); mark('[data-nm]', b); });
  if (view.querySelector('#srcsave')) srcWire();
  all('[data-gm]', b => {
    if (S.meta.games !== b.dataset.gm && fromSite('lichess')) { S.meta.liCur = { u: liUser(), t: null }; chkSet({ tried: 0 }); } // Lichess is asked again from the start (the speeds it left out)
    S.meta.games = b.dataset.gm; saveMeta(); mark('[data-gm]', b);
  });
  all('[data-eng]', b => { engine.choose(b.dataset.eng); mark('[data-eng]', b); engStat(); });
  one('engtest', async bt => {
    bt.disabled = true; bt.textContent = 'Starting…';
    engine.onDownload((d, n) => { if (bt.isConnected) bt.textContent = `Downloading ${d} of ${n}…`; });
    try { await engine.search(SET_FEN, { nodes: 200000, multipv: 1, keep: true }); noteDevice(); } catch (e) { $('#engstat').textContent = 'The engine could not start: ' + e.message; }
    engine.onDownload(null);
    if (bt.isConnected) { bt.disabled = false; bt.textContent = 'Test it on this device'; engStat(); }
  });
  all('[data-prof]', b => {
    const id = b.dataset.prof, cur = store.currentProfile(), plist = S.profiles && S.profiles.length ? S.profiles : [{ id: '', name: 'Me' }];
    if (id !== cur) return switchTo(id);
    // the active profile: rename it
    $('#profform').innerHTML = `<div class="helpbox" style="margin-top:10px"><label for="pn"><b>Name of this profile</b></label><input id="pn" class="field" maxlength="24" value="${esc(profName() || 'Me')}"><div class="row"><button type="button" id="pnsave">Save</button>${cur ? '<button type="button" class="alt" id="prm">Remove this profile</button>' : ''}</div><p class="note" id="pnmsg"></p></div>`;
    $('#pnsave').onclick = async () => {
      const name = $('#pn').value.trim(); if (!name) return;
      const list = plist.map(p => p.id === cur ? { ...p, name } : p); if (!list.some(p => p.id === cur)) list.unshift({ id: cur, name });
      await store.saveProfiles(list); S.profiles = list; vSettings('data');
    };
    if ($('#prm')) $('#prm').onclick = () => {
      $('#pnmsg').innerHTML = 'Remove it from the list? Its saved progress stays, but nobody can open it any more. <button type="button" class="alt" id="prmyes" style="margin-top:6px">Yes, remove</button>';
      $('#prmyes').onclick = async () => { const list = plist.filter(p => p.id !== cur); await store.saveProfiles(list); switchTo(''); };
    };
  });
  one('addprof', () => {
    $('#profform').innerHTML = `<div class="helpbox" style="margin-top:10px"><label for="pn"><b>Name</b></label><input id="pn" class="field" maxlength="24" placeholder="${esc(trNow('For example: Dan'))}"><div class="row"><button type="button" id="pnadd">Add and switch to it</button></div><p class="note">Next, the new profile asks for its Chess.com username.</p></div>`;
    $('#pn').focus();
    $('#pnadd').onclick = async () => {
      const name = $('#pn').value.trim(); if (!name) return;
      const id = Math.random().toString(36).slice(2, 10);
      const base = plist.some(p => p.id === '') ? plist : [{ id: '', name: 'Me' }, ...plist];
      const list = [...base, { id, name }];
      await store.saveProfiles(list); switchTo(id);
    };
  });
}

/* ---- import ---- */
// The import screen asks the profile's sites (S.meta.source): Chess.com's month file, Lichess's export (read as it arrives), or both.
function vImport() {
  const now = new Date(), ym = d => `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  const url = d => `https://api.chess.com/pub/player/${USER}/games/${ym(d)}/pgn`;
  const last = S.games.slice().sort((a, b) => b.end - a.end)[0];
  const li = fromSite('lichess'), cc = fromSite('chesscom') || !li;
  const liFile = `${LI.LI}/api/games/user/${encodeURIComponent(liUser())}?max=${LI.SYNC_MAX}&perfType=${LI.perfsOf(gamesMode()).join(',')}&clocks=true&evals=true&opening=true`; // (a PGN file)
  view.innerHTML = GU.pageHtml({ page: 'import', title: 'Import games', back: true, backLabel: trNow('Back'), body: `<section class="card">
    <h2>${cc && li ? 'New games from Chess.com and Lichess' : li ? 'New games from Lichess' : 'New games from Chess.com'}</h2>
    <p class="note" id="lastg">${last ? `Last game: ${esc(last.opp)}, ${shortDate(last.end * 1000)}` : ''}</p>
    <div class="p5act"><button type="button" class="t2main" id="fetchcc" data-key="enter">Check for new games</button></div>
    <details class="p5fold" id="byfile"><summary><b>Or from a downloaded file</b></summary>
    ${cc ? `<a class="btnlink" href="${url(now)}" target="_blank" rel="noopener"><span>1</span>Download this month's games</a>` : ''}
    ${li ? `<a class="btnlink" href="${esc(liFile)}" target="_blank" rel="noopener" id="lifile"><span>1</span>Download your newest Lichess games</a>` : ''}
    <label class="btnlink" for="file"><span>2</span>Choose the downloaded file</label>
    <input type="file" id="file" accept=".pgn,text/plain,application/x-chess-pgn,application/vnd.chess-pgn,*/*" style="position:absolute;width:1px;height:1px;opacity:0"></details>
    <div id="prog">${S.queue.length || S.sync.cur ? '<div id="qprog"></div>' : ''}</div></section>
    <details class="p5fold" id="bypaste"><summary><b>Or paste one game</b></summary>
    ${cc ? '<p class="note">In the Chess.com app: open the game, Share, PGN, Copy.</p>' : ''}${li ? '<p class="note">On Lichess: open the game, then Share & export, and copy its PGN.</p>' : ''}<textarea id="paste" aria-label="${esc(trNow('Or paste one game'))}"></textarea>
    <div class="row"><button type="button" class="alt" id="go">Import pasted text</button></div></details>` });
  wireBackTo('games');
  tickImport();
  if (S.openPaste) { S.openPaste = false; const d = $('#paste') && $('#paste').closest('details'); if (d) { d.open = true; $('#paste').focus(); } } // (from Paste a game on Today and Games)
  // straight from the sites: Chess.com's month (and last month in the first days of a new month), Lichess's games after the newest one here
  $('#fetchcc').onclick = async () => {
    const bt = $('#fetchcc'); bt.disabled = true;
    let text = '', liGames = null; const errs = [];
    if (cc) try {
      bt.textContent = 'Getting your games from Chess.com…';
      text = await ccText(now);
    } catch (e) { errs.push(e.name === 'AbortError' ? '<p class="msg bad">Chess.com did not answer. Try again, or use a downloaded file.</p>' : `<p class="msg bad"><span>Couldn't reach Chess.com:</span> <bdi data-notr>${esc(e.message)}</bdi>. <span>Try again, or use a downloaded file.</span></p>`); }
    if (li) try {
      bt.textContent = 'Getting your games from Lichess…';
      const r = await fetchLichess(n => { const p = $('#prog'); if (p) p.innerHTML = `<p class="msg" id="liread">Reading Lichess: ${n} games</p>`; });
      liGames = r.games;
    } catch (e) { errs.push(`<p class="msg bad" id="lierr">${liErrHtml(e)}</p>`); }
    bt.textContent = 'Check for new games'; bt.disabled = false;
    if (errs.length < (cc ? 1 : 0) + (li ? 1 : 0)) { chkSet({ at: Date.now(), tried: Date.now() }); refreshChk(); }
    const pr = $('#prog'); if (!pr) return;
    if (!text.trim() && !(liGames && liGames.length)) {
      pr.innerHTML = errs.join('') + (errs.length === (cc ? 1 : 0) + (li ? 1 : 0) ? '' : [cc && !text.trim() ? `<p class="msg">${isBlitz() ? 'No rapid or blitz games this month yet.' : 'No rapid games this month yet.'}</p>` : '', li ? '<p class="msg" id="linone">No new games on Lichess.</p>' : '', !isBlitz() && !S.games.length ? rapidOnlyHtml() : ''].join(''));
      return;
    }
    runImport(text, liGames);
    if (errs.length) pr.insertAdjacentHTML('afterbegin', errs.join(''));
  };
  $('#file').onchange = async ev => { const f = ev.target.files && ev.target.files[0]; if (f) { runImport(await f.text()); ev.target.value = ''; } };
  $('#go').onclick = () => { const t = $('#paste').value.trim(); if (t) { $('#prog').scrollIntoView({ block: 'center' }); runImport(t); } };
}
const header = (pgn, k) => { const m = new RegExp('\\[' + k + ' "([^"]*)"\\]').exec(pgn); return m ? m[1] : ''; };
function parsePgn(pgn) {
  if (LI.pgnIsLichess(pgn)) { // a Lichess game (pasted, or a downloaded file): read as its export line would be (js/sites.js), his side by either username
    const lid = LI.pgnGameId(pgn), id = lid && LI.idOf(lid);
    if (id && (S.byId[id] || S.queue.some(x => x.id === id))) return { id };
    return LI.gameOfPgn(pgn, [liUser(), USER], gamesMode());
  }
  const white = header(pgn, 'White'), black = header(pgn, 'Black');
  const color = white.toLowerCase() === USER ? 'w' : black.toLowerCase() === USER ? 'b' : null;
  const tc = header(pgn, 'TimeControl'); if (!color || !wantGame(tc, gamesMode())) return null;
  if (/\[FEN "/.test(pgn)) return null; // a game from a set-up position (an arena's): its moves are not from the start, so the analysis would stop on it for good and the queue behind it
  const link = header(pgn, 'Link');
  // a game the app already has (by its Chess.com id) is not read move by move: pickNew asks only its id (the month's file, every start)
  { const lid = link.split('/').pop(); if (lid && (S.byId[lid] || S.queue.some(x => x.id === lid))) return { id: lid }; }
  const c = new Chess();
  try { c.loadPgn(pgn); } catch (err) { try { c.loadPgn(pgn.replace(/(1-0|0-1|1\/2-1\/2|\*)[^\]\n]*$/, '$1')); } catch (e2) { return null; } }
  // a game pasted without its Chess.com link gets an id made from its players, date and moves
  let id = link.split('/').pop();
  if (!id) { const key = [white, black, header(pgn, 'Date'), c.history().join(' ')].join('|'); let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0; id = 'p' + h.toString(36); }
  const hist = c.history({ verbose: true });
  const clk = []; const re = /\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g; let mm;
  while ((mm = re.exec(pgn))) clk.push(Math.round((+mm[1] * 3600 + +mm[2] * 60 + parseFloat(mm[3])) * 10) / 10);
  const res = header(pgn, 'Result'), sc = res === '1/2-1/2' ? 0.5 : (res === '1-0') === (color === 'w') ? 1 : 0;
  const [d1, d2] = [header(pgn, 'EndDate') || header(pgn, 'UTCDate'), header(pgn, 'EndTime') || header(pgn, 'UTCTime')];
  let end = Math.round(Date.parse((d1 || '').replace(/\./g, '-') + 'T' + d2 + 'Z') / 1000);
  if (!end) { const d = (header(pgn, 'Date') || '').replace(/\./g, '-'); end = !d || d === localDate() ? Math.round(Date.now() / 1000) : Math.round(Date.parse(d + 'T12:00:00') / 1000) || Math.round(Date.now() / 1000); }
  return { id, url: link, end, tc, color, result: sc === 1 ? 'win' : sc === 0.5 ? 'agreed' : 'loss',
    opp: color === 'w' ? black : white, myElo: +(color === 'w' ? header(pgn, 'WhiteElo') : header(pgn, 'BlackElo')),
    oppElo: +(color === 'w' ? header(pgn, 'BlackElo') : header(pgn, 'WhiteElo')),
    eco: header(pgn, 'ECOUrl').split('/').pop(), term: header(pgn, 'Termination'), ...(FP.pgnOnChessCom(pgn) ? { site: 'chess.com' } : {}), // (site: the fair-play check asks only about Chess.com games)
    san: hist.map(h => h.san), uci: hist.map(h => h.lan), clk, ev: [], engine: 'sf19-lite-single', nodes: [100000, 60000] };
}
async function runImport(text, li = null) {
  if (S.importing) { const pr = $('#prog'); if (pr) pr.insertAdjacentHTML('afterbegin', '<p class="msg warn">An import is already running. Wait for it to finish.</p>'); return; }
  S.importing = true;
  try { await runImport2(text, li); } finally { S.importing = false; }
}
// A game whose analysis is done: it joins the games, gets its labels and XP, is saved and feeds the line checks and the surprise scan.
// `scan: false` leaves the two scans to the caller (an import of several games scans once at the end).
function finishGame(g, { scan = true } = {}) {
  addGame(g); S.imported.add(g.id); S.games.sort((a, b) => b.end - a.end);
  delete g.pending; delete g.lev; // (Lichess's evaluations were a first look: the app's own analysis replaces them)
  if (!S.skf[g.id]) setSkill(g); // its skill facts: addGame asked while it was still pending, and setSkill leaves a pending game alone
  if (!beforeProfile(g)) addXP(nBl(g) ? 10 : 50, nBl(g) ? 'game imported' : 'blunder-free game');
  store.put('games', g.id, gameDoc(g)).catch(() => {});
  if (scan) { caroCheckGames(); surpriseScan(); }
}

/* ---- games that arrive by themselves (lane S) ---- */
// The one queue: S.queue holds the games waiting or half analysed (a saved game with pending: true). Chess.com's month file (on start and when the
// app comes back, when this device last asked over a minute ago, and every 3 minutes while open: fetchNew) and the Import screen both put games in it; pumpQueue() analyses them one at a time with
// background searches, so a screen that needs the engine is served first. A game is saved every 10 plies and again as its key moments are checked.
const syncOn = () => store.storageMode() === 'db' || /[?&]sync\b/.test(location.search); // (memory mode, localhost ?dev: only with ?sync, so tests never reach Chess.com by accident)
// Two devices can analyse the same game: a stored copy that is finished (not pending) is never overwritten with a pending one. A game found
// finished elsewhere goes in S.sync.skip (id -> its stored doc) and its analysis here stops.
const savePending = g => savePendingGame(g, { putPending: (c, id, d) => store.putPending(c, id, d).catch(() => ({ deferred: true })), byId: S.byId, skip: S.sync.skip });
// a checkpoint kept offline found its game finished when the page came back online: the analysis here stops, the stored copy is taken
store.onFinishedElsewhere((coll, id, st) => { if (coll !== 'games' || S.byId[id]) return; if (S.queue.some(x => x.id === id)) S.sync.skip.set(id, st); else adoptStored(st); });
// a game another device finished: take its stored copy into the list
function adoptStored(st) {
  if (!st || S.byId[st.id]) return;
  addGame(st, st.clsv === CLSV ? st.cls : undefined, { lazy: st.labv !== LABV }); S.imported.add(st.id); S.games.sort((a, b) => b.end - a.end);
  if (st.labv !== LABV) relabelLater([st]);
}
const dropFromQueue = g => { S.queue = S.queue.filter(x => x.id !== g.id); };
// Games the month file brings that are already finished in the saved data: another device, or the cloud job (docs/cloud-analysis.md), analysed them
// while this page was open (the games are read at the start only). They are taken as they are and never queued or analysed again. -> the rest.
async function takeStored(fresh) {
  const todo = []; let took = 0;
  // one batched read (store.getMany: queries of 30 ids; at the first one that fails or is slow it stops and the rest is analysed as usual)
  const { found } = await store.getMany('games', fresh.filter(g => !seedCovers(g)).map(g => g.id)).catch(() => ({ found: new Map() })); // (offline: queued as before, savePending looks again)
  for (const g of fresh) {
    const st = found.get(String(g.id)) || null;
    if (st && !st.pending && Array.isArray(st.ev) && Array.isArray(st.san) && st.ev.length === st.san.length + 1) { adoptStored(st); took++; } else todo.push(g);
  }
  if (took) { caroCheckGames(); surpriseScan(); quickKick(); fpKick(); if (listPage(['today', 'games', 'dayplay'])) routeIdle(); } // (as when a game of the queue is finished here)
  return todo;
}
function enqueue(fresh) {
  for (const g of fresh) { if (S.byId[g.id] || S.queue.some(x => x.id === g.id) || seedCovers(g)) continue; g.pending = true; S.queue.push(g); savePending(g); }
  newestFirst(S.queue, S.sync.cur); // the newest game is analysed first: the one he just played is there at once, the older ones follow
  if (fresh.length) pumpQueue();
}
// Fetch the new games of the profile's sites and queue the ones not seen yet: Chess.com's month file (this month, and last month in a month's
// first days) and Lichess's export (js/sites.js: the games after the newest one here). -> how many.
// When: `why` 'open' (the app opens or comes back to the front: if this device last tried over a minute ago) or 'tick' (the app open and in front:
// every 3 minutes); `force` (Check now, Settings) asks at once. The stamp is this device's own (chkGet), never the synced meta: another device's
// fetch must not stop this one. Never while the app is hidden. Waits for the seed (the saved games decide what is new), then goes on.
// A site that fails does not stop the other one; the failure shows on the line under Today's header (chkLine).
async function fetchNew({ force = false, why = 'open' } = {}) {
  const Y = S.sync, cc = fromSite('chesscom'), li = fromSite('lichess');
  if (Y.fetching || !(cc || li) || S.loadError || !store.canSave()) return 0;
  if (!force && (document.visibilityState === 'hidden' || (why !== 'retry' && !syncDue(chkGet().tried, Date.now(), why === 'tick' ? SYNC_EVERY : SYNC_BACK)))) return 0;
  Y.fetching = true; Y.fetchErr = null; refreshChk();
  try {
    await seedIdle();
    chkSet({ tried: Date.now() });
    let n = 0, err = null, ok = false;
    if (cc) try { const fresh = await takeStored(await fetchChessCom()); enqueue(fresh); n += fresh.length; ok = true; } catch (e) { err = failInfo('Chess.com', e); }
    if (li) try { const r = await fetchLichess(), fresh = await takeStored(r.fresh); enqueue(LI.queueOrder(fresh)); n += fresh.length; ok = true; } catch (e) { err = err || failInfo('Lichess', e); }
    if (ok) chkSet({ at: Date.now() });
    Y.lastN = n; if (n) Y.retry = null; // (a game came in: no more asking again)
    if (err) { Y.fetchErr = err; throw new Error(failText(err)); }
    return n;
  } catch (e) { if (!Y.fetchErr) Y.fetchErr = failInfo(cc ? 'Chess.com' : 'Lichess', e); if (force) throw e; return 0; } // (the line says it; a forced ask throws too)
  finally { Y.fetching = false; refreshChk(); }
}
// This device's own last check of the sites: { at: the last time it got an answer, tried: the last time it asked }, kept per account and profile in
// localStorage (the memory copy where there is none). Not in the saved meta: that is shared with the phone or the computer.
const chkKey = () => `ctChk:${uidNow() || 'x'}:${store.currentProfile()}`;
function chkGet() {
  const k = chkKey();
  try { const x = JSON.parse(localStorage.getItem(k) || 'null'); if (x && typeof x === 'object') return { at: +x.at || 0, tried: +x.tried || 0 }; } catch (e) { /* none */ }
  return S.sync.chkMem[k] || { at: 0, tried: 0 };
}
function chkSet(o) {
  const k = chkKey(), v = { ...chkGet(), ...o }; S.sync.chkMem[k] = v;
  try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* no storage */ }
}
const chkSite = () => (fromSite('chesscom') && fromSite('lichess') ? 'both' : fromSite('lichess') ? 'lichess' : 'chesscom');
// The one small line on Today and Games: "Checked Chess.com 2 min ago" + Check now + Paste a game; while asking "Checking…"; after a failure the note, which is
// the button. When the last check found nothing new it says honestly that Chess.com's list can be a few minutes behind a game just finished.
const chkPaste = '<button type="button" class="ghost" id="chkpaste">Paste a game (PGN)</button>';
function chkInner() {
  const Y = S.sync;
  if (Y.fetching) return { k: 'busy', html: `<span class="ct">Checking ${SITE_NAME[chkSite()]}…</span>` };
  if (Y.fetchErr) return { k: 'err' + Y.fetchErr.kind, html: `<button type="button" class="ghost chkbad" id="chknow">${esc(failText(Y.fetchErr))}</button>${chkPaste}` };
  const at = chkGet().at, t = checkedText(chkSite(), at), late = fromSite('chesscom') && at && Y.lastN === 0 && Date.now() - at < RECENT_GAME;
  return { k: 'ok' + t + (late ? 'late' : ''), html: `<span class="ct"><span>${esc(t)}</span>${late ? ' · <span class="ch">A game you just finished can take a few minutes to reach Chess.com\'s list</span>' : ''}</span><button type="button" class="ghost" id="chknow">Check now</button>${chkPaste}` };
}
const chkLine = () => (syncOn() && (fromSite('chesscom') || fromSite('lichess')) ? `<div class="chk" id="chk" role="status">${chkInner().html}</div>` : '');
function refreshChk() {
  const el = document.getElementById('chk'); if (!el) return;
  const n = chkInner(); if (el.dataset.k !== n.k) { el.dataset.k = n.k; el.innerHTML = n.html; }
}
document.addEventListener('click', e => {
  const p = e.target.closest && e.target.closest('#chkpaste'); if (p) { S.openPaste = true; location.hash = '#import'; return; } // (the Import screen opens its paste box)
  const b = e.target.closest && e.target.closest('#chknow'); if (!b || S.sync.fetching) return;
  fetchNew({ force: true }).then(n => { pumpQueue(); if (!n && !S.sync.fetchErr) retryArm('now'); }).catch(() => {});
});
// Chess.com's list can be a few minutes behind a game just finished: after Check now finds nothing, and when the app opens soon after his last game,
// it asks again at 1, 3 and 6 minutes (chkTick) while the app is in front, then stops (or when a game comes in).
const lastEnd = () => Math.max(0, ...S.games.map(g => g.end || 0), ...S.queue.map(g => g.end || 0)) * 1000;
function retryArm(why) {
  const Y = S.sync; if (!fromSite('chesscom')) return;
  Y.retry = { t0: Date.now(), i: 0 }; (Y.retryLog ||= []).push(why);
}
// Chess.com's month files as one text: this month (and last month in a month's first days), every request giving up after 20 seconds.
// A profile with no game yet that finds none of its speed there (a casual player, a month just begun) gets the newest FIRST_CC games of the
// nearest of the two months before, so a new account does not open empty.
const FIRST_CC = 30;
async function ccText(now = new Date()) {
  const get = async u => {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), S.fetchMs || 20000);
    try { const r = await fetch(u, { signal: ac.signal }); if (r.ok) return await r.text(); if (r.status !== 404) throw new Error('Chess.com answered ' + r.status); return ''; }
    finally { clearTimeout(t); }
  };
  let text = '';
  for (const u of monthUrls(USER, now)) text += (await get(u)) + '\n\n';
  if (S.games.length || S.queue.length || pickNew(text, parsePgn, [], []).fresh.length) return text;
  for (const u of olderUrls(USER, now)) {
    const mine = splitPgn(await get(u)).filter(p => parsePgn(p)).slice(-FIRST_CC);
    if (mine.length) return mine.join('\n\n');
  }
  return text;
}
// -> the games not seen yet
async function fetchChessCom() {
  return pickNew(await ccText(), parsePgn, S.games, S.queue).fresh;
}
// What went wrong with Lichess, in words that have their Hebrew (the name stays as it is)
function liErrHtml(e) {
  const c = e && e.code;
  if (c === 'li-404') return `<span>No Lichess player called</span> <b data-notr>${esc(e.user)}</b>. <span>Check your username in Settings.</span>`;
  if (c === 'li-429') return '<span>Lichess asked the app to slow down. Try again later.</span>';
  if (c === 'li-status') return `<span>Lichess answered ${+e.status}. Try again, or use a downloaded file.</span>`;
  return '<span>Lichess did not answer. Try again, or use a downloaded file.</span>';
}
// Lichess: his games after the newest Lichess game here (the first time, the last 90 days), read as they arrive; one request at a time through the
// queue Lichess's rules ask for (js/sites.js LIQ: a 429 waits a minute and asks once more). onRead(n): how many games have come so far.
// -> { games (every one of his, mapped), fresh, dups, read }
async function fetchLichess(onRead = null) {
  const u = liUser(), mode = gamesMode(), games = [];
  const since = LI.sinceOf([...S.games, ...S.queue], { user: u, cur: S.meta.liCur }), max = since ? LI.SYNC_MAX : LI.FIRST_MAX;
  let read = 0, newest = 0, clean = false;
  await LI.LIQ.run(LI.gamesUrl(u, { mode, since }), { headers: LI.headersFor() }, async r => {
    if (r.status === 404) throw Object.assign(new Error(`No Lichess player called ${u}`), { code: 'li-404', user: u });
    if (!r.ok) throw Object.assign(new Error('Lichess answered ' + r.status), { code: 'li-status', status: r.status });
    ({ clean } = await LI.readNdjson(r, j => {
      read++; if (j && j.createdAt > newest) newest = j.createdAt;
      const g = LI.gameOf(j, u, mode); if (g) games.push(g);
      if (onRead) onRead(read);
    }));
  });
  S.meta.liCur = LI.nextCursor({ user: u, since, read, max, clean, newest }); saveMeta(); // (moved only by a whole export: js/sites.js nextCursor)
  return { games, read, ...pickFresh(games, S.games, S.queue) };
}
// where the analysis of the game on screen is (0..1): the quick pass is about 60% of the time, the deeper check of its key moments the rest
function setProg(g, frac, line) { const Y = S.sync; Y.cur = g; Y.pct = Math.min(99, Math.round(frac * 100)); Y.line = line; refreshPill(); }
// Time per game of this session, by kind (js/sync.js etaMs), kept on the device so the next start has a time left from its first game
const ANA_KEY = 'anaMs1';
function anaTimes() {
  const Y = S.sync; if (Y.times) return Y.times;
  Y.times = { deep: [], quick: [] };
  try { const o = JSON.parse(localStorage.getItem(ANA_KEY) || 'null'); if (o) for (const k of ['deep', 'quick']) if (Array.isArray(o[k])) Y.times[k] = o[k].filter(x => x > 0).slice(-5); } catch (e) { /* none */ }
  return Y.times;
}
const anaKind = g => (deepAuto(g, S.games, S.queue) ? 'deep' : 'quick');
// the time left for the game on screen and the ones waiting (ms, or null before a game has been timed on this device)
const anaEta = () => { const Y = S.sync; return Y.cur ? etaMs(anaTimes(), Y.curKind || 'deep', Y.pct / 100, Y.restKinds || []) : null; };
async function analyseGame(g) {
  const stale = () => S.sync.skip.has(g.id);
  const Y = S.sync, t0 = Date.now(), kind = anaKind(g), auto = kind === 'deep';
  Y.curKind = kind; Y.restKinds = S.queue.filter(x => x !== g).map(anaKind); anaTimes();
  const w = auto ? 0.6 : 1; // the quick pass is about 60% of a game's time, the deep check of its key moments the rest (a game that is not checked deep: all of it)
  const ok = await analyseQuick(g, { stale, search: engine.search, budget: engine.budget, save: savePending, progress: (k, n) => setProg(g, w * k / n, { move: Math.ceil(k / 2), of: Math.ceil((n - 1) / 2) }) });
  if (!ok) return false;
  if (auto) {
    const r = await deepCheck(g, (k, n) => setProg(g, 0.6 + 0.4 * (n ? k / n : 0), n ? { key: k, of: n } : { tb: 1 }), null, { save: savePending, stale });
    if (r < 0) return false;
  }
  await quickCheck(g, { stale }); // a label that still waits (stopped here, or a failed search) is done by quickKick later
  const T = anaTimes()[kind]; T.push(Date.now() - t0); if (T.length > 5) T.shift();
  try { localStorage.setItem(ANA_KEY, JSON.stringify(Y.times)); } catch (e) { /* none */ }
  return true;
}
function pumpQueue() {
  const Y = S.sync;
  if (Y.running) return Y.running;
  if (S.loadError || seedHold || !S.queue.length || (Y.err && Date.now() - Y.errAt < 30000)) return Promise.resolve();
  Y.err = null;
  return Y.running = (async () => {
    let any = false;
    try {
      await engine.startBackground(); // (once background work may start the engine: js/engine.js allowBackground)
      while (S.queue.length) {
        newestFirst(S.queue, Y.cur); // (a game saved as pending by an earlier start comes back in any order)
        const g = S.queue[0];
        if (S.byId[g.id] || !playable(g)) { dropFromQueue(g); continue; }
        setProg(g, 0, null);
        const ok = await analyseGame(g);
        if (!ok && !Y.skip.has(g.id)) { Y.err = 'the analysis was cut short'; Y.errAt = Date.now(); break; }
        if (ok) { // the last look at the stored copy: another device may have finished it meanwhile
          try { const st = await store.getDoc('games', g.id); if (st && !st.pending) Y.skip.set(g.id, st); } catch (e) { /* offline */ }
        }
        dropFromQueue(g);
        if (Y.skip.has(g.id)) { adoptStored(Y.skip.get(g.id)); Y.skip.delete(g.id); continue; }
        const first = !S.games.length;
        finishGame(g, { scan: false }); any = true; if (thrAuto()) thrCatchUp(); // its threat searches, in the background
        if (first && listPage(['today', 'games'])) routeIdle(); // the very first game shows at once, not when the whole run ends
        if (g.end >= (Y.doneEnd || 0)) { Y.doneEnd = g.end; Y.ready = { rid: g.rid, opp: g.opp }; } // ("ready" names the newest game of the run: they come newest first, an older one finishing later does not take its place)
      }
    } catch (e) { Y.err = e.message || String(e); Y.errAt = Date.now(); }
    finally {
      Y.running = null; Y.cur = null; Y.line = null;
      if (any) { caroCheckGames(); surpriseScan(); quickKick(); fpKick(); } // (fpKick: the new games' opponents)
      refreshPill();
      if (any && listPage(['today', 'games', 'dayplay'])) routeIdle(); // the list and Today show the new game
    }
  })();
}
// the start, and whenever the app comes back: fetch if it is due, and go on with games left in the queue
function syncKick() {
  if (!syncOn()) { S.roast.sync = true; roastCheck(); skillWeekCheck(); fpKick(); return; } // (no sync here: nothing to wait for)
  pumpQueue();
  if (!S.sync.retry && lastEnd() && Date.now() - lastEnd() < RECENT_GAME) retryArm('open'); // (a game ended a few minutes ago: Chess.com's list may not have it yet)
  fetchNew().then(() => pumpQueue()).catch(() => {}).finally(() => { if (!S.roast.sync) { S.roast.sync = true; roastCheck(); skillWeekCheck(); } fpKick(); }); // the roast waits for the first fetch and its analysis; the opponents' statuses come after the sync
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { syncKick(); repairKick(); quickKick(); } });
window.addEventListener('focus', () => { if (document.visibilityState === 'visible') syncKick(); }); // (a desktop window in front again: the tab was never hidden)
window.addEventListener('online', () => { if (document.visibilityState === 'visible') syncKick(); });
// While the app is open and in front: a fetch every 3 minutes, and the "2 min ago" on Today and Games kept true. Nothing while it is hidden.
function chkTick() {
  refreshChk();
  if (!syncOn() || document.visibilityState !== 'visible') return Promise.resolve(0);
  const R = S.sync.retry; let why = 'tick';
  if (R && Date.now() - R.t0 >= RETRY_AT[R.i]) { why = 'retry'; if (++R.i >= RETRY_AT.length) S.sync.retry = null; }
  return fetchNew({ why }).then(n => { pumpQueue(); return n; }).catch(() => 0);
}
setInterval(chkTick, 20000);

// The Import screen's own view of the queue: the games waiting, a bar, and what the engine is doing.
function tickImport() {
  const prog = document.getElementById('qprog'); if (!prog) return;
  const Y = S.sync, n = S.queue.length;
  if (!Y.cur || !n) { if (!Y.cur) prog.innerHTML = ''; return; }
  const line = Y.line, txt = !line ? '' : line.move ? `Move ${line.move} of ${line.of}` : line.key ? `Double-checking key moment ${line.key} of ${line.of}` : 'Checking the endgame with the tablebase';
  if (prog.dataset.k !== Y.cur.id + ':' + n) {
    prog.dataset.k = Y.cur.id + ':' + n;
    prog.innerHTML = `<p><b>${n === 1 ? '1 game waiting.' : `${n} games waiting.`}</b> <span>Analysing the game vs</span> <b data-notr>${nm(Y.cur.opp)}</b>. <span>It goes on in the background: you can leave this screen.</span></p><div class="progress"><i id="pbar" style="width:${Y.pct}%"></i></div><p class="soft" id="ptext"></p><p class="soft" id="peta"></p>`;
  }
  const pb = prog.querySelector('#pbar'), pt = prog.querySelector('#ptext');
  if (pb) pb.style.width = Y.pct + '%';
  if (pt && pt.dataset.t !== txt) { pt.dataset.t = txt; pt.textContent = txt; }
  const pe = prog.querySelector('#peta'), et = etaText(anaEta()); // (the time left: only once a game has been timed here)
  if (pe && pe.dataset.t !== et) { pe.dataset.t = et; pe.textContent = et; }
}
// Import (a pasted text, a file, Chess.com, or `li`: the games Lichess's export gave, js/sites.js): the new games join the queue and this screen
// follows it to the end.
async function runImport2(text, li = null) {
  surScanOnce(); // the older games are scanned first, so the count after the import is only the new games
  const prog = $('#prog');
  const c = text ? pickNew(text, parsePgn, S.games, S.queue) : { fresh: [], dups: [], skipped: 0 };
  const l = li ? pickFresh(li, S.games, [...S.queue, ...c.fresh]) : { fresh: [], dups: [] };
  const fresh = [...c.fresh, ...l.fresh].sort((a, b) => a.end - b.end), dups = [...c.dups, ...l.dups], skipped = c.skipped;
  if (!fresh.length) {
    if (dups.length) prog.innerHTML = `<p class="msg ok">${dups.length === 1 ? 'This game is already in your games.' : `All ${dups.length} games are already in your games.`}</p>
      <div class="list">${dups.slice(0, 5).map(g => `<a class="item" href="#game-${g.rid}"><span><b>${nm(g.opp)}</b><br><small>${shortDate(g.end * 1000)} · open its review</small></span></a>`).join('')}</div>`;
    else if (S.queue.length) { prog.innerHTML = '<div id="qprog"></div>'; tickImport(); }
    else if (/https?:\/\//.test(text) && !/\[Event /.test(text)) prog.innerHTML = `<p class="msg bad">That's a link, not the game itself.</p><p>The app can't open Chess.com. In the Chess.com app, open the game, tap Share, choose PGN and copy it, then paste it here.${S.meta.legacy ? ' Or send the link to Claude in your chat, and Claude can import it for you.' : ''}</p>`;
    else if (skipped) prog.innerHTML = isBlitz() ? `<p class="msg bad">No rapid or blitz games in this text.</p><p>Only your own games at 3 minutes or longer are imported; bullet is skipped.</p>` : `<p class="msg bad">No rapid games in this text.</p><p>Only your own games at 10 minutes or longer are imported; blitz and bullet are skipped.</p>${S.games.length ? '' : rapidOnlyHtml()}`;
    else prog.innerHTML = `<p class="msg bad">No game found in this text.</p><p>Paste the full PGN: it starts with lines like [Event "Live Chess"] followed by the moves.</p>`;
    return;
  }
  prog.innerHTML = '<div id="qprog"></div>';
  const todo = new Set((await takeStored(fresh)).map(g => g.id)); // (a game the cloud job or another device finished is taken as it is)
  enqueue([...c.fresh, ...LI.queueOrder(l.fresh)].filter(g => todo.has(g.id))); // (Lichess's games where it saw a big mistake of his first)
  tickImport();
  if (S.sync.running) await S.sync.running; else await pumpQueue();
  const pr = $('#prog'); if (!pr || !pr.isConnected) return;
  const done = fresh.filter(g => S.byId[g.id]);
  if (done.length < fresh.length) { pr.innerHTML = `<p class="msg bad"><span>The engine stopped.</span>${S.sync.err ? ` <bdi data-notr>(${esc(S.sync.err)})</bdi>` : ''} <span>${done.length} of ${fresh.length} games are added; the rest are waiting and go on when it is back.</span></p>`; if (!done.length) return; }
  const newest = done[done.length - 1];
  const bl = done.reduce((s, g) => s + nBl(g), 0), clean = done.filter(g => !nBl(g)).length;
  sfx.good();
  const freshIds = new Set(done.map(x => x.id)); const surN = Object.values(S.deck).filter(x => x.kind === 'sur' && surOn(x) && freshIds.has(x.gameId) && x.reps === 0).length;
  { const lg = $('#lastg'); if (lg && newest) lg.textContent = `Last game: ${newest.opp}, ${shortDate(newest.end * 1000)}`; }
  pr.innerHTML = `<p class="msg ok"><span>${done.length} game${done.length > 1 ? 's' : ''} added.</span> <span>${clean} of ${done.length} without a clear blunder.</span>${bl ? ` <span>Blunders to fix: ${bl}.</span>` : ''}</p>${surN ? `<p class="banner"><span>${surN === 1 ? "Your opponent played a move your lines don't cover." : `Your opponents played ${surN} moves your lines don't cover.`}</span> <a href="#surprise">${surN === 1 ? 'Learn the answer' : 'Learn the answers'}</a></p>` : ''}
    <div class="row"><a href="#game-${newest.rid}"><button type="button">Review the newest game</button></a><a href="#today"><button type="button" class="alt">Today</button></a></div>`;
  S.sync.ready = null; refreshPill();
}

/* ---------------- save status and errors ---------------- */
// an error code or an engine's own message beside a sentence: its own element, so the sentence is still found in the Hebrew words
function asIs(text) { const b = document.createElement('bdi'); b.dataset.notr = ''; b.textContent = text; return b; }
function statusLine() {
  let el = document.getElementById('savestate');
  if (!el) { el = document.createElement('p'); el.id = 'savestate'; el.className = 'savestate'; el.setAttribute('role', 'status'); document.body.appendChild(el); keepOff(el, BOARDS, `${CONTROLS}, .bs .bsay > *`); }
  return el;
}
store.onSaveState((n, err) => {
  const el = statusLine();
  if (err && n > 0) { el.textContent = /^(invalid.argument|quota.exceeded|resource.exhausted)$/.test(err.code || '') ? (legacyNow() ? "Couldn't save. Send Claude a screenshot." : "Couldn't save. Try again later.") : "Couldn't save just now. Retrying by itself…"; el.append(asIs(` (${err.code || err.message})`)); el.className = 'savestate bad'; }
  else if (n > 0) { el.textContent = 'Saving…'; el.className = 'savestate'; }
  else { el.textContent = 'Saved'; el.className = 'savestate ok'; const t = Date.now(); el.dataset.t = t; setTimeout(() => { if (el.dataset.t === String(t)) el.textContent = ''; }, 1500); }
});
// One closable error bar, outside the page, so it never pushes the board around or stacks up.
function showError(msg) {
  let p = document.getElementById('errbar');
  if (!p) { p = document.createElement('div'); p.id = 'errbar'; p.className = 'errbar'; p.setAttribute('role', 'alert'); document.body.appendChild(p); }
  p.innerHTML = `<span></span><button type="button" aria-label="Close">✕</button>`;
  const said = p.querySelector('span'); said.textContent = legacyNow() ? 'Something went wrong. Send Claude a screenshot of this.' : 'Something went wrong. Try again, or reload the app.';
  said.append(asIs(` (${msg})`));
  p.querySelector('button').onclick = () => p.remove();
}
window.addEventListener('error', e => showError(e.message || 'unknown error'));
window.addEventListener('unhandledrejection', e => showError((e.reason && (e.reason.message || e.reason.code)) || String(e.reason)));

/* ---------------- start ---------------- */
// The head start (docs/notes/2026-12-18-perf.md): while the saved games load, the page mostly waits on the network. The work the first
// screen needs anyway is done meanwhile, in idle slices (js/idle.js): the walks of the profile's trees (the move cards' registries) and,
// once its seed file is in, its games' positions and the facts of their moments that Today's pools ask (kept by js/memo.js). The same
// answers, only earlier. It starts when the profile's saved settings are read (metaEarly) and stops once the first screen is drawn (warmStop).
let warmStop = false;
// the derived data of the last start (js/dcache.js): his games' positions and the memo caches, when the code is the same
const dcReady = (async () => { const d = await dcLoad(); if (d) setFensFrom(g => { const e = d.fens.get(g.id); return e && e.sig === movesSig(g) ? e.fens : null; }); return d; })().catch(() => null);
let dcSaved = 0;
function dcKeep() { if (Date.now() - dcSaved < 30000) return; dcSaved = Date.now(); idleWait(3000).then(() => dcSave(S.games)).catch(() => {}); }
// rep, url: the profile's trees (S.meta.rep) and seed file, as its config will be; once a start
let warmed = false;
async function bootWarm(rep, url) {
  if (warmed || warmStop) return; warmed = true;
  const sp = url && seedReq && seedReq.url === url ? seedReq.p : null, pause = slicer(BG_MS), want = RC.repTrees(rep);
  try {
    for (const k of REP_ORDER) { const w = want[k]; if (w && w.on) for (const P of (w.lines || TREE_BASE[k]).P) { if (warmStop) return; CD.walkPiece(P); await pause(); } }
    await dcReady; // (its positions and answers first: then only what it lacks is worked out)
    const seed = sp && await sp.catch(() => null); if (!seed) return;
    for (const g of seed) {
      if (warmStop) return;
      fensOf(g); await pause();
      const evs = (S.cls[g.id] || g.cls || {}).events || [];
      for (const e of evs) { if (warmStop) return; punishItem(g, e); blunderItem(g, e); if (g.thr && g.thr.p && g.thr.p[e.ply]) thrItemAt(g, evs, e.ply); await pause(); }
    }
  } catch (e) { /* only a head start: the screens do the same work themselves */ }
}
(async () => {
  const step = s => { window.__boot = s; };
  if (/[?&]dev\b/.test(location.search)) window.__ct = { S, addXP, resultScreen, weekDrill, HU, routeIdle, roastCheck, fpKick, fpNotice, fpState: () => ({ running: !!FPS.running, asked: FPS.asked, stopped: FPS.stopped, void: [...voidIds()] }), PZ, blunderCount, nBl, bookNow, loadOpenings, finishGame, surpriseScan, surDue, dueItems, grade, localDate, addDays, syncKick, fetchNew, pumpQueue, chkTick, retryArm, chkGet, chkSet, holdSeed, seedHeld: () => seedHold, peekSaved: (c, id) => store.peek(c, id), repairKick, repairState: () => ({ running: !!RP.running, games: RP.games, plies: RP.plies, left: RP.left, err: RP.err }) }; // dev only: for the e2e tests
  const langReady = initI18n(); applyDir(); // (Hebrew: its dictionary loads meanwhile; the first screen waits for it below)
  ensureConvOk().catch(() => {}); // drill D's file is requested now, while the network is busy (bootWarm starts once the saved settings are read)
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) document.addEventListener(ev, () => { if (PACE) PACE.t.touch(Date.now()); }, { passive: true, capture: true });
  store.onAuthLost(() => { forgetAccount(); location.reload(); }); // (signed in here before, the sign-in is gone: the start went on from this device's copy)
  step('sign-in check'); await store.finishRedirect();
  step('your account');
  if (/[?&]signin\b/.test(location.search) && (await fbUser())) { location.replace('./' + location.hash); return; }
  // (on this computer only, ?dev opens the app without signing in, for testing; nothing is saved)
  if (!(await fbUser()) && !(location.hostname === 'localhost' && /dev/.test(location.search))) { await signInScreen(); return; }
  step('your saved games');
  try { await load(); }
  catch (e) { view.innerHTML = `<p class="banner stop"><span>Could not load your games:</span> <bdi data-notr>${esc(e.message)}</bdi></p>`; return; }
  if (S.loadError && !(await loadFailedScreen())) return;
  LI.LIQ.wait = devMs('li429', LI.WAIT_429); LI.LIQ.onWait = liWaitShow; // (?li429=ms: the e2e's shorter wait after a 429, memory mode only)
  step('profiles');
  { // (the list of profiles is not worth a wait on a slow link: without it the switcher is simply not shown yet)
    const pp = S.profilesP || store.loadProfiles(); S.profilesP = null;
    const pl = await Promise.race([pp, new Promise(r => setTimeout(() => r(undefined), bootLeft(2300))), openOffline.then(() => undefined)]);
    if (pl === undefined) { S.profilesOk = false; S.profiles = []; pp.then(p => { S.profilesOk = p !== null; S.profiles = p || []; if (p) routeIdle(); }, () => {}); }
    else { S.profilesOk = pl !== null; S.profiles = pl || []; }
  }
  step('');
  // for the browser tests, on localhost ?dev only: the state and the card functions
  if (location.hostname === 'localhost' && /dev/.test(location.search)) Object.assign(window.__ct ||= { }, { store, addXP, setupScreen: vWelcome, swapCourse, lessonFinish, lessonDue, punServes, positionCandidates, convRecSync, convBad, punRun, punPick, punDue, punState, convPoolNow, ensureConvOk, convRec, convPick: punPick, finishCourse, convertCandidates, swapRun, swapMig, weakSpots, swapBuilt, swapPoolNow, swapPick, swapDue, swapState, bcCounts, bcPick, bcDue, bcPoolNow, drillState, S, CD, TREES, activeTrees, prepTrees, allTrees, planTrees, prepOn, allDueN, regOf, cardsOf, treeDue, nowCtx, daily, learnBlock, newMovesLeft, dayNewLimit, treeBudget, lastGameUnreviewed, pieceItem, treeNext, PL, paceStart, paceStop, dayHours, caroMatch, bossCandidates, reviewMoves, PREF, engineRequests: () => engine.requests(), ana: () => ({ open: !!ANA, now: anaNow() }), engineWaiting: () => engine.waiting(), SP, sparScope, sparTargets, sparPlanScope, learnChain, PR, prepById, prepMake, prepSave, prepReady, scoutKept, focusSpots, focusDone, forceSpots: list => { FORCED_SPOTS = Array.isArray(list) ? list : null; }, ensureCards, startOver, bringBack, resetOf, oldLeft, dayLimit, mergeServer, startLearn, bcPuzzles, replyRateLine, focusList, focusGraded, bforceLeft, markSeen, puzState, thrPoolNow, thrDue, thrDay, thrState, thrSearch, thrCatchUp, refMig, thrMissedOpen, thrPickNew, thrDueCount, ownerNow, villainStats, loadSeed, storeGame: g => store.put('games', g.id, gameDoc(g)), thrRunList: list => { S.thrList = list; go('thrdrill-list'); }, snapshot: () => SX.snapshot(saveOf()), saveOf, SX });
  if (location.hostname === 'localhost' && /dev/.test(location.search)) Object.assign(window.__ct, { RC: RCD, resultScreen, lessonList: () => LESSONS, navState: () => ({ inSession, guard: !!S.guard, ana: !!ANA, depth: S.navDepth || 0 }) }); // dev only: the end screens' coach and confetti (e2e/artwire.mjs)
  if (location.hostname === 'localhost' && /dev/.test(location.search)) Object.assign(window.__ct, { skillData: () => skillData(), skillFacts: () => S.skf, SKQ, setSkill, skillWeekCheck, skillClear: () => { S.skf = {}; skillDirty(); for (const g of S.games) setSkill(g); }, skillSetWeek: sw => { S.meta.skillWeek = sw; saveMeta(); }, skillPlanEntry: () => skillPlanEntry(focusSpots()) }); // dev only: the skills (e2e/skills.mjs)
  if (!USER) await decideUser();
  { // drill D's cached lines: loaded once before the first screen, so Today, the weak spots and the missed positions agree on what drill D serves (on a slow link they come when they come, then the screen is drawn again)
    const w = ensureConvOk().catch(() => {});
    if (!(await Promise.race([w.then(() => 1), new Promise(r => setTimeout(r, bootLeft(2500))), openOffline]))) w.then(() => routeIdle());
  }
  refMig(); // once: the Find his reply items move to their owners (after drill D's lines: the owner rule asks what drill D serves)
  if (!USER && S.loadError) await offlineProfile(); // (training without saving: the profile as this device kept it)
  await langReady;
  await Promise.race([dcReady, new Promise(r => setTimeout(r, bootLeft(2700)))]); // the kept positions, unless the browser's storage is slow
  window.addEventListener('hashchange', () => route(true));
  // the back button in the top bar works like the phone's Back when there is an app page to go back to
  document.addEventListener('click', e => { const hm = e.target.closest('.topbar .home, #rhome'); if (hm) { e.preventDefault(); return goHome(); } const x = e.target.closest('.topbar .x'); if (!x) return; e.preventDefault(); if (S.navDepth > 0 || inSession) history.back(); else go(x.dataset.close); });
  // a villain row starts its kind's drill: the drill of its weak spot when it has one (as the focus does), else puzzles of its themes
  document.addEventListener('click', e => { const r = e.target.closest('[data-vk]'); if (!r) return; const k = r.dataset.vk, sp = weakSpots().find(x => x.key === k); if (sp) return sp.task.start(); if (k === 'punish') return go('pundrill'); const v = villainStats().find(x => x.k === k); if (v && PZ.VILLAIN_THEMES[k]) drill({ title: v.name, themes: PZ.VILLAIN_THEMES[k], n: 20, showTheme: false }); });
  // a one-row move list: the mouse wheel scrolls it sideways
  document.addEventListener('wheel', e => { const m = e.target.closest && e.target.closest('.moves'); if (!m || getComputedStyle(m).flexWrap === 'wrap' || m.scrollWidth <= m.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; m.scrollLeft += e.deltaY; e.preventDefault(); }, { passive: false });
  // PC: the arrow keys step through the game, the analysis line or a shown line
  document.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' || /input|textarea/i.test((e.target && e.target.tagName) || '')) return;
    const ids = e.key === 'ArrowLeft' ? ['#prev', '#aprev', '#sb', '#showback', '.demo .dp'] : ['#nextm', '#anext', '#sf', '#shownext', '.demo .dn'];
    for (const q of ids) { const b = document.querySelector(q); if (b && b.offsetParent && !b.disabled) { e.preventDefault(); b.click(); return; } }
  });
  // PC: Enter = the screen's primary button, H = the hint, Esc = back (js/keys.js); Enter waits while the board takes his move
  installMenu(); // the top bar's "..." (before the keys: its Esc is its own)
  window.addEventListener('resize', barPaint);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(barPaint);
  installKeys({ root: view, boardWaits: () => !!(board && board.inputOn && !board.free) }); // (board.free: the review's board takes a move any time, it does not wait for his)
  // Analyze from here: the top bar's button (or A) opens the analysis board over the screen; the button shows while the screen gives a position
  document.addEventListener('click', e => { if (e.target.closest('.topbar .ana')) { e.preventDefault(); anaOpen(); } else if (e.target.closest('.topbar .flip')) { e.preventDefault(); flipNow(); } else if (e.target.closest('.topbar .shr')) { e.preventDefault(); shareNow(); } });
  { let t = null; new MutationObserver(() => { barPlace(view); if (!t) t = setTimeout(() => { t = null; barPaint(); }, 90); }).observe(view, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); }
  // while it is open, the screen under it takes no keys (its move browser, Enter, H): ◀ ▶ step the analysis, Esc is Back
  window.addEventListener('keydown', e => {
    if (!ANA) return;
    if ([...ANA.ov.querySelectorAll('[role="dialog"]')].some(d => d.childElementCount > 0 && !d.closest('.tmenu'))) return; // the promotion picker keeps its keys (not the "..." menu)
    if (document.getElementById('shsheet')) return; // (the Share sheet has its own keys)
    e.stopImmediatePropagation();
    { const so = ANA.ov.querySelector('#aopts'); if (so) { if (e.key === 'Escape' && !e.repeat) { e.preventDefault(); so.querySelector('#aoptx').click(); } return; } } // (the options sheet is open: Esc closes it)
    if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test((e.target && e.target.tagName) || '')) return;
    const click = q => { const b = ANA.ov.querySelector(q); if (b && !b.disabled) { e.preventDefault(); b.click(); } };
    if (e.key === 'ArrowLeft') click('#aprev'); else if (e.key === 'ArrowRight') click('#anext');
    else if ((e.key === 'Enter' && !e.repeat && !(e.target && e.target.closest && e.target.closest('button, a[href], summary'))) && ANA.ov.querySelector('#aback:not([hidden])')) click('#aback'); // (Enter: back to the game from a variation)
    else if ((e.key === 'f' || e.key === 'F' || e.code === 'KeyF') && !e.repeat) click('#aflip');
    else if (e.key === 'Escape' && !e.repeat) { e.preventDefault(); if (ANA.ov.querySelector('#aback:not([hidden])')) click('#aback'); else history.back(); } // (Esc: out of a variation first, then back)
  }, true);
  // board size, per device: large, medium or small (small leaves the most room for text on a phone)
  // Auto (the default) keeps room for a few lines of text under the board on any screen height
  const SIZES = ['a', 'l', 'm', 's'], SNAME = { a: 'Board: auto size', l: 'Board: large', m: 'Board: medium', s: 'Board: small' }, SLABEL = { a: 'Auto', l: 'L', m: 'M', s: 'S' };
  const setSize = z => { for (const k of SIZES) document.body.classList.toggle('bsz-' + k, k === z); for (const sp of document.querySelectorAll('.bsz span')) sp.textContent = SLABEL[z]; };
  let size = 'a'; try { size = localStorage.getItem('boardSize2') || 'a'; } catch (e) { /* no storage here */ }
  setSize(size);
  document.addEventListener('click', e => {
    const b = e.target.closest('.topbar .bsz'); if (!b) return;
    size = SIZES[(SIZES.indexOf(size) + 1) % SIZES.length]; setSize(size);
    for (const o of document.querySelectorAll('.xptoast.sz')) o.remove();
    const t = document.createElement('div'); t.className = 'xptoast sz'; t.textContent = SNAME[size]; toastAt(t); document.body.appendChild(t); setTimeout(() => t.remove(), 1200);
    try { localStorage.setItem('boardSize2', size); } catch (err) { /* no storage */ }
  });
  new MutationObserver(() => setSize(size)).observe(view, { childList: true });
  barGuard(document.body); // a button that turns into another one ignores the pointer for a moment (js/bscreen.js)
  new MutationObserver(deskAttach).observe(view, { childList: true }); // session (a top bar: a training screen) or, on a computer, a list and its detail
  new MutationObserver(deskOneMain).observe(view, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'disabled', 'open'] });
  // tapping the tab of the page you're already on (or a link to it) still opens it fresh
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (e.defaultPrevented) return; // the link handled its own tap (a tree line, say)
    if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); window.scrollTo(0, 0); }
  });
  warmStop = true; route();
  window.dispatchEvent(new Event('ct-ready')); // the first screen is up: index.html registers the service worker once the page is idle
  warmSoon(() => coreFiles(offlineNeeds())); // once it controls the page: what the core pages need offline (js/warm.js)
  idleWait(3000).then(() => engine.allowBackground()); // background work may start the engine now (a full engine not yet downloaded still waits for a screen)
  // the puzzles (4 MB; Today's plan, drill A and the tactics use them every day) are read once the page is idle, in slices, so the first
  // drill that needs them finds them ready (on the database; memory mode, localhost ?dev, keeps its tests as they were)
  if (store.storageMode() === 'db') setTimeout(() => idleWait(5000).then(() => PZ.load(null, { background: true })).catch(() => {}), 5000);
  // the derived data (js/dcache.js) is kept for the next start: once the first background work is likely done, and whenever the page is hidden
  setTimeout(dcKeep, 20000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') dcKeep(); });
  if (store.storageMode() === 'db') { syncKick(); repairKick(); quickKick(); } // (memory mode starts them after a backup is loaded, see loadBackupMemory)
  if (thrAuto()) setTimeout(thrCatchUp, 4000); // the threat searches his games still lack, after the first screen
  if (store.storageMode() !== 'db' && fpOn()) setTimeout(fpKick, 1500); // (memory mode, ?dev&fp: the opponents' statuses without a sync; db mode starts them from syncKick)
  // not signed in (the dev mode, or a real visitor without an account): said for 5 s, then gone, so it never sits on the buttons of a session
  if (store.storageMode() !== 'db') { const el = statusLine(), t = String(Date.now()); el.className = 'savestate bad'; el.textContent = 'Not signed in: nothing is saved.'; el.dataset.t = t; setTimeout(() => { if (el.dataset.t === t) el.textContent = ''; }, 5000); }
})();

// If saved progress didn't load, nothing may be saved (it would overwrite the real progress).
// Offer to try again; training without saving is allowed, with a reminder on screen.
function loadFailedScreen() {
  if (/permission/.test(String(S.loadError))) { signInScreen(legacyNow() ? "This Google account can't use the app yet. Ask Or to add it, or sign in with another account." : "This Google account can't use the app yet. Ask the person who invited you to add it, or sign in with another account."); store.signOut(); return Promise.resolve(false); }
  return new Promise(resolve => {
    const draw = (msg, code) => {
      view.innerHTML = `<section class="hero" style="margin-top:24px"><h2>Your saved progress didn't load</h2>
        <p><span>${esc(msg)}</span> <bdi data-notr>${esc(code)}</bdi></p><p>Your progress is safe: the app saves nothing until it has loaded it.</p>
        <button type="button" id="retry">Try again</button></section>
        <div class="list"><button type="button" class="item" id="nosave"><span><b>Train without saving</b><br><small>Nothing you do now will be saved.</small></span></button></div>`;
      $('#retry').onclick = async () => {
        $('#retry').disabled = true; $('#retry').textContent = 'Loading…';
        await loadSaved();
        if (!S.loadError) resolve(true); else draw('It failed again. Check your connection and try again in a moment.', S.loadError);
      };
      $('#nosave').onclick = () => {
        const el = statusLine(); el.className = 'savestate bad'; el.textContent = 'Not saving: tap to load your progress';
        el.style.pointerEvents = 'auto';
        el.onclick = async () => { el.textContent = 'Loading…'; await loadSaved(); if (!S.loadError) await decideUser(); if (!S.loadError) { el.textContent = 'Progress loaded'; el.className = 'savestate ok'; el.onclick = null; route(); } else el.textContent = 'Still not loading: tap to try again'; };
        resolve(true);
      };
    };
    draw('Reason:', S.loadError);
  });
}
