// The opening fixer (docs/specs/2027-01-02-opening-fixer.md): phone and computer, English and Hebrew, on made-up games with a stand-in engine.
// The card on Openings, the lesson (a wrong try, the move, the line added), the cards, Today's entry, the review's line, By opening, "since you
// learned it", the list, and nothing found. Shots (light and dark): e2e/shots/fx-*, or CT_SHOTS.
//   CT_E2E=openfix node e2e/run.mjs      (CT_ONLY=phone-en picks a variant)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from '../lib/chess.js';
import { hebrewLtrLines } from './hecheck.mjs';
import { launch, openApp, errors, noHorizontalScroll, visibleEnglish, SHOTS } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = process.env.CT_SHOTS || SHOTS;
const offline = ctx => ctx.route(/^https?:\/\/([\w.-]+\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
const DAY = 86400;

const posOf = moves => { const c = new Chess(); for (const m of moves ? moves.split(' ') : []) c.move(m); return c.fen().split(' ').slice(0, 3).join(' '); };
const uciOf = (moves, san) => { const c = new Chess(); for (const m of moves ? moves.split(' ') : []) c.move(m); const m = c.move(san); return m.from + m.to + (m.promotion || ''); };
const A6 = 'e4 a6', ITALIAN = 'e4 e5 Nf3 Nc6 Bc4 Bc5';
// what the stand-in engine says (White's view), by position: [move, centipawns] in the order of its lines
const SAYS = [[A6, { d4: 60, Nf3: 50, Nc3: 40, Bxa6: -200 }], [`${A6} d4 b5`, { Bd3: 50 }], [`${A6} d4 b5 Bd3`, { Bb7: 40 }], [`${A6} d4 b5 Bd3 Bb7`, { Nf3: 50 }],
  [ITALIAN, { 'O-O': 150, c3: 140, b4: 120, d3: 10 }]].map(([m, says]) => [posOf(m), Object.entries(says).map(([san, v]) => [uciOf(m, san), v])]);

// the line after a move, where the stand-in engine has one: 2.Bxa6 gives the bishop for a pawn
const THEN = [[A6, 'Bxa6', 'Nxa6 d4 Nf6 Nc3 e6 Nf3'], [A6, 'd4', 'b5 Bd3 Bb7 Nf3 e6'], [ITALIAN, 'd3', 'Nf6 Nc3 d6'], [ITALIAN, 'O-O', 'Nf6 d3 d6']].map(([m, first, rest]) => {
  const c = new Chess(); for (const x of `${m} ${first}`.split(' ')) c.move(x);
  return [`${posOf(m)} ${uciOf(m, first)}`, rest.split(' ').map(san => { const y = c.move(san); return y.from + y.to + (y.promotion || ''); })];
});

// one made-up game; `bad`: the ply (of his) whose move loses
let n = 0; // (the ids of the fixes' games start at made-1 in every variant: GAMES)
const game = (moves, { color = 'w', daysAgo = 1, result = 'loss', bad = -1 } = {}) => {
  const c = new Chess(), san = [], uci = [], ev = [];
  const list = moves.split(' ');
  const line = (v, pv) => ({ b: pv, l: [{ t: 'c', v, pv: [pv] }] });
  for (let i = 0; i <= list.length; i++) {
    const legal = c.moves({ verbose: true })[0];
    ev.push(line(bad >= 0 && i > bad ? -150 : 30, legal ? legal.from + legal.to : 'a1a1'));
    if (i === list.length) break;
    const m = c.move(list[i]); san.push(m.san); uci.push(m.from + m.to + (m.promotion || ''));
  }
  n++;
  return { id: `made-${n}`, url: '', end: Math.floor(Date.now() / 1000) - daysAgo * DAY - n, tc: '600', color, result, opp: `rival_${n}`, myElo: 1000, oppElo: 1000, eco: '', term: '', san, uci, clk: san.map(() => 500), ev, engine: 'sf19-lite-single', nodes: [100000, 60000], v: 1 };
};
const GAMES = () => {
  n = 0;
  return [
    ...[1, 2, 3].map(d => game(`${A6} Bxa6 Nxa6 d4 Nf6`, { daysAgo: d, bad: 2 })),
    game(`${A6} d4 b5 Bd3 Bb7 Nf3 e6`, { daysAgo: 4, result: 'win' }),
    game(`${ITALIAN} d3 Nf6 Nc3 d6`, { daysAgo: 5, bad: 6 }),
  ];
};

const stub = ([table, then]) => {
  const by = new Map(table), after = new Map(then);
  window.__ctFixAsked = [];
  window.__ctFixSearch = async (fen, o = {}) => {
    window.__ctFixAsked.push(location.hash);
    const key = fen.split(' ').slice(0, 3).join(' '), says = by.get(key) || [];
    const line = (uci, v) => ({ t: 'c', v, pv: [uci, ...(after.get(`${key} ${uci}`) || [])], dp: 20 });
    if (o.only) return { l: o.only.map(u => line(u, (says.find(x => x[0] === u) || [u, 0])[1])) };
    const l = says.slice(0, o.multipv || 1).map(([u, v]) => line(u, v));
    return { l };
  };
};

const measure = (page, sel) => page.evaluate(sel => {
  const root = document.querySelector(sel); if (!root) return null;
  const vis = e => e.checkVisibility({ checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0;
  const scale = parseFloat(getComputedStyle(root).getPropertyValue('--desk-scale')) || 1, badSize = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const t = walk.currentNode, el = t.parentElement;
    if (!t.textContent.trim() || el.closest('svg, .board, .tmenu') || !vis(el)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    if (![28, 20, 17, 14].some(s => Math.abs(px - s * scale) < 0.6)) badSize.push(`${px}px "${t.textContent.trim().slice(0, 24)}" .${el.className}`);
  }
  const acts = [...root.querySelectorAll('button, a, summary')].filter(b => vis(b) && !b.closest('.tmenu, .board'));
  const small = acts.filter(b => b.getBoundingClientRect().height < 43.5).map(b => `${b.textContent.trim().slice(0, 20)} ${Math.round(b.getBoundingClientRect().height)}`);
  const main = acts.filter(b => (b.classList.contains('t2main') || (b.tagName === 'BUTTON' && b.closest('.row, .actions, #act') && !b.classList.contains('alt') && !b.classList.contains('item'))) && !b.classList.contains('alt')).length;
  return { main, actions: acts.length, badSize: badSize.slice(0, 4), small: small.slice(0, 4) };
}, sel);

export async function openfix({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), failures = [];
  mkdirSync(OUT, { recursive: true });
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').some(x => name.startsWith(x))) continue;
    const t0 = Date.now(), check = (cond, msg) => { if (!cond) failures.push(`${name}: ${msg}`); return !!cond; };
    const open = async (games, real = false) => { // (real: the app's own engine instead of the stand-in)
      const l = await launch({ phone, lang, baseURL: url, browser });
      await offline(l.ctx);
      if (real) await l.ctx.addInitScript(() => { window.__ctFixSearch = true; });
      else await l.ctx.addInitScript(stub, [SAYS, THEN]);
      await l.page.route(/\/data\/games-seed\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(games) }));
      return { ...l, errs: errors(l.page) };
    };
    const en = lang === 'en';
    const tools = page => {
      const go = async (h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await sleep(wait); };
      const text = sel => page.evaluate(s => document.querySelector(s)?.innerText.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim() || '', sel);
      const pic = async label => {
        for (const scheme of ['light', 'dark']) { await page.emulateMedia({ colorScheme: scheme }); await sleep(300); await page.screenshot({ path: join(OUT, `fx-${name}-${label}-${scheme}.png`), fullPage: phone }); }
        await page.emulateMedia({ colorScheme: 'light' }); await sleep(150);
      };
      const rules = async (label, sel, { actions = 12 } = {}) => {
        const m = await measure(page, sel);
        if (check(m, `${label}: drawn`)) {
          check(m.main <= 1, `${label}: one main button (${m.main})`);
          check(m.actions <= actions, `${label}: at most ${actions} actions (${m.actions})`);
          check(!m.badSize.length, `${label}: text sizes are 28/20/17/14 (${m.badSize.join(', ')})`);
          check(!m.small.length, `${label}: targets of 44 px (${m.small.join(', ')})`);
        }
        const h = await noHorizontalScroll(page); check(h.ok, `${label}: no sideways scroll (${h.scrollWidth} > ${h.clientWidth})`);
        if (lang === 'he') {
          const ltr = await page.evaluate(hebrewLtrLines); check(!ltr.length, `${label}: Hebrew lines run right to left (${ltr.slice(0, 3).join(' | ')})`);
          const eng = await visibleEnglish(page, ['rival_'], sel); check(!eng.length, `${label}: no English (${eng.slice(0, 4).join(' | ')})`);
        }
      };
      const move = async san => {
        const m = new Chess(await page.evaluate(() => window.__tb.fen())).move(san);
        await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]);
      };
      // a lesson's line, stop by stop to its end: the sentence at each stop (the board plays the moves between two stops by itself)
      const said = () => page.waitForSelector('#view #why > p', { timeout: 15000 });
      const through = async id => {
        const says = [];
        for (let i = 0; i < 8; i++) {
          await said();
          says.push(await page.evaluate(() => [...document.querySelectorAll('#view #why > p')].map(p => p.innerText.replace(/[\u2066-\u2069\u200e\u200f]/g, '').trim()).join(' ')));
          if (await page.$(`#view #${id}`)) return says;
          await page.click('#view #shownext');
        }
        return says;
      };
      return { go, text, pic, rules, move, through };
    };
    const playLesson = async (page, move) => {
      for (let i = 0; i < 160; i++) {
        if (await page.$('#view #fxback')) return true;
        if (await page.$('#view #qopts')) { // (a line's own question: one tap at a time until it goes on)
          for (const b of await page.$$('#view #qopts button')) { if (await page.$('#view #qnext')) break; await b.click().catch(() => {}); await sleep(250); }
          if (await page.$('#view #qnext')) await page.click('#view #qnext');
          await sleep(500); continue;
        }
        if (await page.$('#view #go2')) { await page.click('#view #go2'); await sleep(500); continue; }
        const s = await page.evaluate(() => { const r = window.__ct.line; return r ? { k: r.k(), moves: r.moves, on: !!window.__tb.inputOn } : null; });
        if (s && s.on && s.k < s.moves.length && s.k % 2 === 0) { await sleep(300); await move(s.moves[s.k]); await sleep(600); } else await sleep(250);
        if (await page.$('#view #nx')) { await page.click('#view #nx'); await sleep(600); }
      }
      return false;
    };

    /* the fixes */
    let l = await open(GAMES());
    try {
      const { page } = l, { go, text, pic, rules, move, through } = tools(page);
      await openApp(page, 'today');
      await page.evaluate(() => Object.assign(window.__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }));
      await page.waitForFunction(() => Object.keys(window.__ct.S.deck['fix-checks']?.checks || {}).length >= 2, null, { timeout: 30000 });
      await go('openings', 1500);
      let card = await text('#fxcard');
      check(en ? /From your games: 2 things to fix/.test(card) && /After 1\.\.\.a6\. You played Bxa6 here 3 times\./.test(card) : /מהמשחקים שלך: 2 דברים לתקן/.test(card), `the card names the dearest first (${card})`);
      check(await page.evaluate(() => { const b = document.querySelector('#fxgo'); return !!b && document.querySelectorAll('#view .t2main').length === 1; }), 'the card has the one main button');
      await rules('openings', '#view .t2'); await pic('openings');

      // Today's first openings entry is the fix
      await go('today', 1500);
      const entry = await page.evaluate(() => window.__ct.lastDay?.parts?.openings?.go);
      check(entry?.id === 'fix' && entry.planned === 1, `Today: the openings part starts with the fix (${JSON.stringify(entry)})`);

      // the review says it
      await go(`game-${await page.evaluate(() => window.__ct.S.games.find(g => g.id === 'made-1').rid)}-3`, 3000);
      const rv = await text('#fxrev');
      check(en ? /The 3rd time in this position\./.test(rv) : /פעם 3 בעמדה הזאת/.test(rv), `the review on that move (${rv})`);
      await pic('review');

      // By opening: the faults in place of the repeated mistake
      const slug = await page.evaluate(async () => { location.hash = 'games'; await new Promise(r => setTimeout(r, 800)); document.querySelector('#gview [data-v="opening"]').click(); await new Promise(r => setTimeout(r, 900)); return [...document.querySelectorAll('.p5op')].map(a => a.getAttribute('href')); });
      await go(slug[0].slice(1), 1500);
      const sec = await text('#opfix');
      check(!!sec, `the opening's page lists its faults (${slug}: ${sec})`);
      await rules('opening', '#view .p5[data-page="gamesopening"]', { actions: 25 }); await pic('opening');

      // the lesson: first the move they keep playing, and what punishes it, a sentence a step with no move named
      await go('openings', 1500);
      await page.click('#fxgo'); await sleep(1800);
      const NOTATION = /\b(?:O-O|[KQRBN]?[a-h]?x?[a-h][1-8])\b/;
      const head = await text('#view .bs');
      check(en ? /You play this here: 3 of 4 games\./.test(head) && /0 \/ \d/.test(head) : /אתה משחק כאן את זה: ב־3 מתוך 4/.test(head), `the move they play (${head})`);
      check(/St\. George/.test(head) && !/Bxa6/.test(head), `the opening is named, the move is not (${head})`);
      const onBoard = () => page.evaluate(() => window.__tb.fen().split(' ')[0]);
      const start = await onBoard();
      await rules('punish-start', '#view'); await pic('punish-start');
      await page.click('#shownext'); await sleep(900);
      const one = await onBoard();
      check(start !== one && /1 \/ 2/.test(await text('#view .bs')), `the board plays up to the next thing worth saying (${await text('#view .bs')})`);
      await rules('punish', '#view'); await pic('punish');
      await page.keyboard.press('ArrowLeft'); await sleep(900);
      check(await onBoard() === start, 'and back');
      await page.click('#shownext'); await sleep(900);
      await page.click('#shownext'); await sleep(900);
      const midway = await onBoard();
      check(!await page.$('#view #why > p') && midway !== one, 'the moves between are played one by one, with no words');
      const says = [await text('#view #why'), ...(await through('fxfind'))].filter(Boolean);
      check(says.every(x => !NOTATION.test(x)), `no move names (${says.join(' | ')})`);
      check(en ? /bishop/.test(says[says.length - 1]) : /רץ/.test(says[says.length - 1]), `the last one says what is lost (${says[says.length - 1]})`);
      const end = await onBoard();
      await rules('punish-end', '#view'); await pic('punish-end');
      // with reduced motion the board jumps to the stop
      await page.click('#showback'); await sleep(900);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.click('#shownext'); await sleep(500);
      check(await onBoard() === end && !!await page.$('#view #why > p'), 'reduced motion: a jump');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      // now their turn; the same wrong move gets its answer again
      await page.click('#fxfind'); await sleep(1500);
      const ask = await text('#view .bs');
      check(en ? /Find a better move\./.test(ask) : /תמצא מסע טוב יותר/.test(ask), `the question (${ask})`);
      await rules('ask', '#view'); await pic('ask');
      await move('Bxa6'); await sleep(1800);
      const again1 = await text('#view .bs');
      check(en ? /Not this\. You have played this here 3 times\./.test(again1) : /לא זה/.test(again1), `the wrong move again (${again1})`);
      await rules('wrong-line', '#view'); await pic('wrong-line');
      await through('fxmove');
      await page.click('#fxmove'); await sleep(1800);
      const ans = await text('#view .bs');
      check((en ? /Not this/ : /לא זה/).test(ans) && ans.split('d4').length === 2 && !/Bxa6/.test(ans), `the answer: the move named once (${ans})`);
      check(!await page.$('#view .tsheet #showback'), 'no step-back row is left behind');
      await rules('answer', '#view'); await pic('answer');
      const linesBefore = await page.evaluate(() => Object.keys(window.__ct.S.deck['own-white']?.lines || {}).length);
      await page.click('#fxline'); await sleep(2000);
      const added = await page.evaluate(() => Object.values(window.__ct.S.deck['own-white']?.lines || {}).map(x => x.m));
      check(added.length === linesBefore + 1 && added.some(m => m.startsWith('e4 a6 d4 b5 Bd3')), `a line of his own is added, against his opponents' reply (${JSON.stringify(added)})`);
      await pic('lesson');
      check(await playLesson(page, move), 'the lesson ends with the fix done');
      await sleep(500);
      await pic('fixed'); // (the app's shared end screen, with its own sizes)
      const cards = await page.evaluate(() => Object.keys(window.__ct.S.cards.white || {}).length);
      check(cards > 0, `the move cards are made (${cards})`);
      check(await page.evaluate(() => !!window.__ct.S.deck['fix-log']?.fixes && Object.keys(window.__ct.S.deck['fix-log'].fixes).length === 1), 'the fix is noted');

      // one a day
      await go('today', 1500);
      check(await page.evaluate(() => window.__ct.lastDay?.parts?.openings?.go?.id !== 'fix'), 'one fix a day: Today moves on');

      // since you learned it: a later game plays it right
      const later = (id, ahead, g) => page.evaluate(([id, ahead, g]) => {
        const S = window.__ct.S, copy = { ...S.games[0], id, rid: id, end: Math.floor(Date.now() / 1000) + ahead, san: g.san, uci: g.uci, ev: g.ev };
        delete copy._fens; S.games.unshift(copy); S.cls[id] = S.cls[S.games[1].id];
      }, [id, ahead, g]);
      await later('later-1', 60, game(`${A6} d4 b5 Bd3`, { daysAgo: 0 }));
      await go('openings', 3500);
      await go('fixes', 1500);
      const list = await text('#view .p5[data-page="fixes"]');
      check(en ? /Since you learned it: right the one time you got there\./.test(list) && /Fixed/.test(list) : /מאז שלמדת: נכון בפעם האחת/.test(list), `the list says it helped (${list})`);
      await rules('list', '#view .p5[data-page="fixes"]'); await pic('list');

      // missed again in a later game: the move is due today, and it is back on the list
      const cardAt = set => page.evaluate(([pos, set]) => {
        const c = window.__ct;
        for (const T of c.activeTrees()) {
          if (T.side !== 'w') continue;
          const id = c.CD.cardIdAt(c.regOf(T), pos, 'd4'), k = id && c.cardsOf(T)[id];
          if (k) { if (set) k.due = set; return { due: k.due, today: c.localDate() }; }
        }
        return null;
      }, [posOf(A6), set]);
      check(!!await cardAt('2099-01-01'), 'the added move has a card');
      await later('later-2', 120, game(`${A6} Bxa6 Nxa6`, { daysAgo: 0, bad: 2 }));
      await go('openings', 3500);
      const due = await cardAt();
      check(due && due.due <= due.today, `missed again: due today (${JSON.stringify(due)})`);
      // (once for that game: a card he has since passed stays where the review put it)
      await cardAt('2099-01-01');
      await go('today', 800); await go('openings', 3500);
      const twice = await cardAt();
      // (the app's own game grader may put a missed card to tomorrow; the fixer does not pull it to today again)
      check(twice && twice.due !== twice.today, `the same miss does not make it due twice (${JSON.stringify(twice)})`);
      // and the page is not drawn again and again
      const draws = await page.evaluate(() => new Promise(res => { let n = 0; const o = new MutationObserver(() => n++); o.observe(document.querySelector('#view'), { childList: true }); setTimeout(() => { o.disconnect(); res(n); }, 5000); }));
      check(draws === 0, `Openings stays still (${draws} redraws in 5 s)`);
      await go('fixes', 1500);
      const again = await text('#view .p5[data-page="fixes"]');
      check(en ? !/Fixed/.test(again) && /After 1\.\.\.a6 You played Bxa6 here 4 times\./.test(again) : /שיחקת כאן Bxa6 4 פעמים/.test(again), `back on the list (${again})`);

      await page.click('#view .t2back'); await sleep(1200);
      check(await page.evaluate(() => location.hash === '#openings'), 'the list\'s back button goes back');
      await go('fixes', 1200);

      // the other one is his own line forgotten: the line itself is the lesson
      await page.click('#view [data-key-fix]:has-text("3...Bc5")'); await sleep(1800);
      // (it lost nothing: the wrong move is not played)
      const why = await text('#view .bs');
      check(en ? /You played this\. There was something better\./.test(why) : /היה משהו טוב יותר/.test(why), `a move that lost nothing (${why})`);
      check(!await page.$('#view #shownext') && !/d3/.test(why), 'no wrong line, no move named');
      await rules('missed', '#view'); await pic('missed');
      await page.click('#fxfind'); await sleep(1500);
      check(en ? /Find it\./.test(await text('#view .bs')) : /תמצא את זה/.test(await text('#view .bs')), 'find it');
      await move('O-O'); await sleep(1800);
      const won = await through('fxline');
      check(en ? /better game/.test(won[won.length - 1]) : /עמדה טובה/.test(won[won.length - 1]), `the right move's line is played and says how it ends (${won.join(' | ')})`);
      check(en ? /Right/.test(await text('#view .bs')) : /נכון|טוב/.test(await text('#view .bs')), 'his own line: the right move');
      await rules('right', '#view'); await pic('right');
      const before = await page.evaluate(() => Object.keys(window.__ct.S.deck['own-white']?.lines || {}).length);
      await page.click('#fxline'); await sleep(1500);
      const done = await playLesson(page, move);
      check(done, `his own line: the lesson ends (${done ? '' : (await text('#view')).slice(0, 200)} ${JSON.stringify(await page.evaluate(() => { const r = window.__ct.line; return r && { k: r.k(), moves: r.moves, on: !!window.__tb.inputOn }; }))})`);
      if (!done) await page.screenshot({ path: join(OUT, `fx-${name}-stuck.png`) });
      check(before === await page.evaluate(() => Object.keys(window.__ct.S.deck['own-white']?.lines || {}).length), 'his own line: nothing added');
      check(!l.errs.list.length, `no errors (${l.errs.list.slice(0, 3).join(' | ')})`);
    } catch (e) { failures.push(`${name}: ${e.message.split('\n').slice(0, 6).join(' / ')}`); }
    await l.close();

    /* the real engine in the browser (once, on the phone in English): what it checks is shown, from searches of the same position */
    if (phone && en) {
      l = await open(GAMES(), true);
      try {
        const { page } = l, { go, text } = tools(page);
        await openApp(page, 'today');
        await page.evaluate(() => Object.assign(window.__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }));
        const started = Date.now();
        await page.waitForFunction(() => Object.keys(window.__ct.S.deck['fix-checks']?.checks || {}).length >= 2, null, { timeout: 240000 });
        const recs = await page.evaluate(() => Object.values(window.__ct.S.deck['fix-checks'].checks).map(r => ({ d: r.d, b: r.b, n: Object.keys(r.w).length, ln: r.ln || '' })));
        console.log(`real engine: ${recs.length} positions in ${Math.round((Date.now() - started) / 1000)} s, ${JSON.stringify(recs)}`);
        check(recs.every(r => r.d >= 14 && r.n >= 3), `real engine: deep enough (${JSON.stringify(recs)})`);
        await go('openings', 2000);
        // the made-up evaluations call 4.d3 bad as well; 4.d3 is a good move, so the real check leaves one thing, not two
        check(/From your games: 1 thing to fix/.test(await text('#fxcard')), `real engine: a good move is not blamed, whatever the stored evaluations say (${await text('#fxcard')})`);
      } catch (e) { failures.push(`${name} real engine: ${e.message.split('\n').slice(0, 4).join(' / ')}`); }
      await l.close();
    }

    /* the check waits while the page is hidden or a board is open, and goes on after (once) */
    if (phone && en) {
      l = await open(GAMES());
      await l.ctx.addInitScript(() => { window.__hidden = true; Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => window.__hidden }); });
      try {
        const { page } = l, { go } = tools(page), asked = () => page.evaluate(() => window.__ctFixAsked.length);
        await openApp(page, 'today');
        await page.evaluate(() => Object.assign(window.__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }));
        await sleep(8000);
        check(await asked() === 0, `hidden: nothing searched (${await asked()})`);
        await page.evaluate(() => { location.hash = 'analysis'; });
        await sleep(500);
        await page.evaluate(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); });
        await sleep(5000);
        check(await asked() === 0, `analysis open: nothing searched (${await asked()})`);
        await go('me', 500);
        await page.waitForFunction(() => Object.keys(window.__ct.S.deck['fix-checks']?.checks || {}).length >= 2, null, { timeout: 20000 });
      } catch (e) { failures.push(`${name} waiting: ${e.message.split('\n').slice(0, 4).join(' / ')}`); }
      await l.close();
    }

    /* nothing repeats yet */
    l = await open([game('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6', { result: 'win' })]);
    try {
      const { page } = l, { go, text, pic, rules } = tools(page);
      await openApp(page, 'today');
      await page.evaluate(() => Object.assign(window.__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }));
      await go('openings', 3500);
      const card = await text('#fxcard');
      check(en ? card === 'Nothing repeats yet. Play on: I look after every game.' : /עוד אין טעות שחוזרת/.test(card), `nothing yet, said honestly (${card})`);
      await rules('empty', '#view .t2'); await pic('empty');
      await go('fixes', 1200); await rules('empty-list', '#view .p5[data-page="fixes"]'); await pic('empty-list');
      check(!l.errs.list.length, `nothing: no errors (${l.errs.list.slice(0, 3).join(' | ')})`);
    } catch (e) { failures.push(`${name} empty: ${e.message.split('\n').slice(0, 6).join(' / ')}`); }
    await l.close();
    console.log(`${name}: ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  if (!given) await browser.close();
  for (const f of failures) console.log('FAIL ' + f);
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const r = await openfix({ url: s.url, browser });
  await browser.close(); await s.close(); process.exit(r ? 1 : 0);
}
