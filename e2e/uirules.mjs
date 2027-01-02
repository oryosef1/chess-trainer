// The rules of the board screen (docs/specs/2026-12-22-ui-plan.md), measured on every screen that uses js/bscreen.js, in each state
// it has: visible words (question 15, after an answer 25, buttons included, the top bar and the move strip not), at most one main
// button and one quiet button beside it, text sizes 28/20/17/14 (times --desk-scale), the board in the same place and size, nothing
// under the bottom bar (no scroll on a phone), the title not cut, no sideways scroll. Phone 360x740 and 412x915, computer 1440x900,
// English and Hebrew.   CT_BACKUP=... CT_E2E=uirules node e2e/run.mjs   (CT_ONLY=360-en picks one; without CT_BACKUP: puzzles, learn,
// the rook course, the slow puzzles, calculation, forcing moves and threats)
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, barClick } from './helpers.mjs';

const DEVICES = [['360', 360, 740], ['412', 412, 915], ['1440', 1440, 900]];
if (/390/.test(process.env.CT_ONLY || '')) DEVICES.push(['390', 390, 844]); // the plan's third phone, run on request
const MAX = { ask: 15, after: 25, step: 40 };
// States the word limit does not hold for yet. Their questions were not changed in this step, or the screen is a lesson, not an answer.
const LONG = {
  'trades ask': 'the trade question is as before', 'thrdrill ask': 'the threat question is as before', 'thrdrill step2': 'the threat question is as before',
  'pundrill ask': 'the punish question is as before', 'bcdrill ask': 'the safety question is as before', 'learn guided': 'the guided round teaches: the move and its reason',
  'rooklesson lesson': 'a lesson to read', 'rook hint': 'the hint is the lesson\'s own hint, as before',
  'game summary open': 'every fold of the full game open: the numbers he asked for',
};

const DB = JSON.parse(readFileSync(new URL('../data/rookc-tb.json', import.meta.url), 'utf8'));
// a lesson beside its board is text to read: it may be long and scroll; its board and buttons still follow the rules
const READ = new Set(['rooklesson lesson', 'game summary open']);

const sleep = ms => new Promise(r => setTimeout(r, ms));
// What the rules look at. Also used by e2e/keyrev.mjs for the game review, whose start has no board: then `board` is '' and the board rules
// do not apply. The list of games beside the screen on a computer and the label badges (icons) are not this screen's text.
export const measure = page => page.evaluate(() => {
  const view = document.querySelector('#view'), vis = e => e.checkVisibility({ checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0;
  const scale = parseFloat(getComputedStyle(view.querySelector('.topbar') || view).getPropertyValue('--desk-scale')) || 1;
  const words = [], sizes = new Set(), badSize = [], walk = document.createTreeWalker(view, NodeFilter.SHOW_TEXT), texts = [];
  while (walk.nextNode()) {
    const n = walk.currentNode, el = n.parentElement;
    if (!n.textContent.trim() || el.closest('.board, svg, .tmenu, .dsk-list, i.lb') || !vis(el)) continue;
    if (getComputedStyle(el).color === 'rgba(0, 0, 0, 0)') continue; // an arrow button: its glyph is not drawn, an icon is
    const px = parseFloat(getComputedStyle(el).fontSize); sizes.add(Math.round(px * 10) / 10);
    if (![28, 20, 17, 14].some(s => Math.abs(px - s * scale) < 0.6)) badSize.push(`${px}px "${n.textContent.trim().slice(0, 20)}"`);
    if (el.closest('.topbar, .linemoves, .moves, [data-notr]')) continue; // (the move strip and the game's move list)
    words.push(...n.textContent.split(/\s+/).filter(w => /[A-Za-z֐-׿]/.test(w)));
    texts.push(el);
  }
  const panel = view.querySelector('.panel.bs') || view, act = panel.querySelector('#act, #gameact') || view.querySelector(':scope > .actions') || document.createElement('div');
  const buttons = [...panel.querySelectorAll('button')].filter(b => vis(b) && !b.closest('.linemoves, .moves, .demo, .chips, #qopts, .topbar, .tmenu, .dsk-list') && !b.matches('.expm') && !b.matches('.rvfolds :is(.rvchip, .cnt, .item, .rvjump)')); // (inside the full game's folds these are rows, the plan's third kind)
  const boardEl = view.querySelector('.panel.bs') && view.querySelector('#b'), r = boardEl ? boardEl.getBoundingClientRect() : null;
  const actTop = act.children.length ? act.getBoundingClientRect().top : innerHeight, phone = innerWidth < 760;
  const under = [...new Set(texts)].filter(e => !act.contains(e) && e.getBoundingClientRect().bottom > (phone ? actTop : innerHeight) + 1).map(e => e.textContent.trim().slice(0, 30));
  if (act.children.length && act.getBoundingClientRect().bottom > innerHeight + 1) under.push('the buttons themselves');
  const title = view.querySelector('.topbar .tt b');
  return {
    words: words.length, text: words.join(' '), main: buttons.filter(b => !b.matches('.alt, .ghost')).length, quiet: buttons.filter(b => b.matches('.alt, .ghost')).length,
    sizes: [...sizes].sort((a, b) => b - a).join('/'), badSize: badSize.slice(0, 3), board: r ? [r.x, r.y + scrollY, r.width, r.height].map(Math.round).join(',') : '',
    clipped: buttons.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent.trim()),
    english: document.documentElement.lang === 'he' || document.documentElement.classList.contains('rtl') ? [...new Set(texts)].map(e => e.textContent).filter(t => /\b[A-Za-z]{3,} [a-z]{2,}\b/.test(t)).slice(0, 3) : [],
    under, scroll: phone ? Math.max(0, document.documentElement.scrollHeight - innerHeight) : 0, edges: !r || !phone || (Math.round(r.x) === 0 && Math.round(r.width) === innerWidth),
    cut: !!title && (title.scrollWidth > title.clientWidth + 1), side: document.documentElement.scrollWidth > innerWidth + 1,
  };
});

// The rules one measured state breaks, as [what] sentences. max: the word limit (0: none); board: the board's place on the states before it;
// read: a lesson beside its board may be long and scroll.
export function faults(m, { max = 0, board = '', read = false, english = true } = {}) {
  const out = [];
  if (max && m.words > max) out.push(`${m.words} words (max ${max}): ${m.text}`);
  if (m.main > 1 || m.quiet > 1) out.push(`${m.main} main and ${m.quiet} quiet buttons`);
  if (m.badSize.length) out.push(`text size: ${m.badSize.join(', ')}`);
  if (board && m.board && m.board !== board) out.push(`the board moved: ${board} -> ${m.board}`);
  if (!m.edges) out.push(`the board does not touch both edges: ${m.board}`);
  if (m.under.length && !read) out.push(`under the bottom bar: ${m.under.join(' | ')}`);
  if (m.scroll > 1 && !read) out.push(`the page scrolls ${m.scroll}px`);
  if (m.cut) out.push('the title is cut');
  if (m.english.length && english) out.push(`English in Hebrew: ${m.english.join(' | ')}`);
  if (m.clipped.length) out.push(`a button's words are cut: ${m.clipped.join(' | ')}`);
  if (m.side) out.push('sideways scroll');
  return out;
}

export async function uirules({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), rows = [], fails = [];
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('uirules: no CT_BACKUP, the screens that need his games (lines, missed, his reply, the drills, surprises, swaps) are not measured');
  for (const [name, W, H] of DEVICES) for (const lang of ['en', 'he']) {
    const dev = `${name}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    const L = await launch({ phone: W < 760, lang, baseURL: url, browser, scheme: process.env.CT_SCHEME || undefined }); // CT_LOOK, CT_SCHEME=dark: the other looks
    const { page } = L, errs = errors(page);
    await page.setViewportSize({ width: W, height: H });
    let boards = null, screen = '';
    const fail = (what, detail) => { fails.push(`${dev} ${what}: ${detail}`); console.log(`FAIL ${dev} ${what}: ${detail}`); };
    const state = async (st, after = true) => {
      await sleep(450);
      const m = await measure(page), id = `${screen} ${st}`, max = after === 'step' ? MAX.step : after ? MAX.after : MAX.ask;
      rows.push({ dev, state: id, words: m.words, main: m.main, quiet: m.quiet, sizes: m.sizes, board: m.board, scroll: m.scroll });
      if (process.env.CT_SHOTS) await page.screenshot({ path: `${process.env.CT_SHOTS}/${dev}-${id.replace(/ /g, '-')}.png` });
      for (const f of faults(m, { max: LONG[id] ? 0 : max, board: boards, read: READ.has(id), english: id !== 'learn guided' })) fail(id, f);
      boards ||= m.board;
    };
    const go = async hash => { await page.evaluate(() => { location.hash = 'today'; }); await sleep(500); await page.evaluate(h => { location.hash = h; }, hash); await sleep(900); };
    const ready = sel => page.waitForFunction(s => window.__tb && window.__tb.inputOn && (!s || document.querySelector(s)), sel || null, { timeout: 60000 });
    const has = (sel, ms = 90000) => page.waitForSelector(sel, { timeout: ms });
    const tap = u => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t, promotion: 'q' }), [u.slice(0, 2), u.slice(2, 4)]);
    // a solver's or a table's move may be a promotion: it goes past the board's piece picker
    const play = u => u[4] ? page.evaluate(([f, t, pr]) => { const tb = window.__tb, m = tb.chess.move({ from: f, to: t, promotion: pr }); tb.onMove(m.lan, m.san, m); }, [u.slice(0, 2), u.slice(2, 4), u[4]]) : tap(u);
    // a quiet legal move that is none of these, and no promotion (a tap on one opens the piece picker and waits there: puzzle 9lPLL, 2026-12-22)
    const other = not => page.evaluate(not => { const ms = window.__tb.chess.moves({ verbose: true }).filter(m => !m.promotion); return (ms.find(m => !not.includes(m.lan) && !m.captured && !/[+#]/.test(m.san)) || ms.find(m => !not.includes(m.lan))).lan; }, not);
    // a move the opening screens cannot call good: it leaves a piece or pawn to be taken for nothing (a quiet move may be as good as the line's, e.g. 1...Nc6)
    const blunder = async not => (await page.evaluate(not => { const c = window.__tb.chess, me = c.turn(), him = me === 'w' ? 'b' : 'w';
      const hung = c.moves({ verbose: true }).find(m => { if (m.promotion || m.captured || /[+#]/.test(m.san) || not.includes(m.lan)) return false; c.move(m.san); const yes = c.isAttacked(m.to, him) && !c.isAttacked(m.to, me); c.undo(); return yes; });
      return hung ? hung.lan : null; }, not)) || other(not);
    const run = async (label, fn) => {
      screen = label; boards = null;
      try { await fn(); } catch (e) { const id = await page.evaluate(() => document.body.dataset.puzzle || '').catch(() => ''); fail(label, 'did not run: ' + e.message.split('\n')[0] + (id ? ` (puzzle ${id})` : '')); if (process.env.CT_SHOTS) await page.screenshot({ path: `${process.env.CT_SHOTS}/${dev}-${label}-fail.png` }); }
    };
    await openApp(page, 'today', { caro: true });

    await run('puzzle', async () => {
      await go('tr-tactics'); await page.click('[data-act="mix"]');
      const next = async () => { await page.waitForFunction(() => document.body.dataset.puzzle && window.__tb && window.__tb.inputOn && document.querySelector('#hintb'), null, { timeout: 60000 }); return page.evaluate(() => window.__ct.PZ.byId(document.body.dataset.puzzle).moves.slice(1)); };
      let sol = await next(); await state('ask', false);
      await tap(await other([sol[0]])); await has('#retry, #nx'); await state('wrong');
      await page.click('#show'); await has('#shownext, #nx'); await state('show');
      while (await page.$('#shownext')) { await page.click('#shownext'); await sleep(350); }
      await state('show end'); await page.click('#nx');
      sol = await next(); await state('ask', false);
      for (let k = 0; k < sol.length; k += 2) { await ready(); await play(sol[k]); await sleep(900); }
      await has('#nx'); await state('right');
    });

    const lineMove = which => page.evaluate(w => { const r = window.__ct[w]; return { k: r.k(), moves: r.moves, fen: window.__tb.fen() }; }, which)
      .then(i => new Chess(i.fen).move(i.moves[i.k]).lan);
    await run('learn', async () => {
      await go('caro'); await page.click('#learn'); await page.waitForSelector('#qopts, #hint, .panel.bs #msg', { state: 'attached', timeout: 30000 }); await sleep(1500);
      await state('guided');
      for (let i = 0; i < 80 && (await page.evaluate(() => window.__ct.line.round())) !== 'memory'; i++) {
        if (await page.$('#qopts')) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext')) break; await b.click().catch(() => {}); await sleep(200); } await page.click('#qnext'); await sleep(500); continue; }
        if (await page.evaluate(() => window.__tb.inputOn)) { await tap(await lineMove('line')); await sleep(600); continue; }
        await sleep(300);
      }
      await ready('#hint'); await state('ask', false); // (the run from memory starts by itself)
      await page.click('#hint'); await state('hint', false);
    });

    // the rook endgame course: the lesson, a practice won and one failed, the cards
    const on = () => page.waitForFunction(() => document.body.dataset.poReady === '1' && window.__tb && window.__tb.inputOn, null, { timeout: 60000 });
    const over = st => page.waitForFunction(x => document.body.dataset.rcState === x, st, { timeout: 60000 });
    const node = () => page.evaluate(() => window.__tb.fen()).then(f => DB.nodes[f.split(' ').slice(0, 4).join(' ')]);
    await run('rooklesson', async () => { await go('rookc-lucena'); await has('#start'); await state('lesson', false); });
    await run('rook', async () => {
      await go('rookc-lucena-1'); await on(); await state('ask', false);
      await page.click('#hintb'); await state('hint', false);
      await page.click('#hintb'); await state('answer', false);
      for (let k = 0; k < 40 && (await page.evaluate(() => document.body.dataset.rcState)) === 'play'; k++) {
        await page.waitForFunction(() => document.body.dataset.poReady === '1' || document.body.dataset.rcState !== 'play', null, { timeout: 60000 });
        if ((await page.evaluate(() => document.body.dataset.rcState)) !== 'play') break;
        await play((await node()).b); await sleep(250);
      }
      await over('won'); await state('right');
    });
    await run('rookfail', async () => {
      await go('rookc-philidor-1'); await on(); await state('ask', false);
      const lose = (await node()).m.split(' ').find(t => t.endsWith('l')).slice(0, -1);
      await tap(lose); await over('fail'); await state('wrong');
      await page.click('#showme'); await state('show');
    });
    await run('rookcard', async () => {
      await go('rookc-mine-1'); await has('#hintb'); await on().catch(() => {}); await state('ask', false);
      await tap(await other(await page.evaluate(() => window.__ct.rookcPlay.card.ok))); await has('#retry'); await state('wrong');
      await page.click('#showme'); await state('show');
      await go('rookc-mine-2'); await has('#hintb'); await sleep(600);
      await tap(await page.evaluate(() => window.__ct.rookcPlay.card.ok[0])); await has('#nx, #exit'); await state('right');
    });

    // slow puzzles (js/slowpzui.js): the first position wrong and shown, the second hinted twice and solved (the end screen: e2e/slowpz.mjs)
    await run('slow', async () => {
      await go('slow');
      const next = async n => { await page.waitForFunction(x => document.querySelector('#view .topbar .cnt')?.textContent === x && window.__tb && window.__tb.inputOn && document.querySelector('#hintb'), `${n} / 5`, { timeout: 90000 }); return page.evaluate(() => window.__ct.slowNow.moves.slice(1)); };
      let sol = await next(1); await state('ask', false);
      await tap(await other([sol[0]])); await has('#retry, #nx'); await state((await page.$('#retry')) ? 'wrong' : 'right');
      if (await page.$('#show')) { await page.click('#show'); await has('#shownext, #nx'); await state('show'); }
      while (await page.$('#shownext')) { await page.click('#shownext'); await sleep(350); }
      await state('show end'); await page.click('#nx');
      sol = await next(2);
      await page.click('#hintb'); await state('hint', false);
      await page.click('#hintb'); await state('answer', false);
      for (let k = 0; k < sol.length; k += 2) { await ready(); await play(sol[k]); await sleep(900); }
      await has('#nx'); await state('hinted right');
    });

    // calculation: the board stays still, the line is tapped square by square
    const tapSq = async sq => {
      const pt = await page.evaluate(sq => {
        document.querySelector('#b').scrollIntoView({ block: 'nearest' });
        const r = document.querySelector('#b svg').getBoundingClientRect(), black = window.__tb.orient === 'b';
        let f = 'abcdefgh'.indexOf(sq[0]), k = +sq[1] - 1; if (black) { f = 7 - f; k = 7 - k; }
        return { x: r.left + (f + 0.5) * r.width / 8, y: r.top + (7 - k + 0.5) * r.height / 8 };
      }, sq);
      await page.mouse.click(pt.x, pt.y); await sleep(150);
    };
    const tapLine = async moves => { for (const u of moves) { await tapSq(u.slice(0, 2)); await tapSq(u.slice(2, 4)); await sleep(200); } };
    const calcReady = () => page.waitForFunction(() => window.__ct.calcLine && window.__ct.calcLine.ready() && document.querySelector('#hintb'), null, { timeout: 60000 });
    await run('calc', async () => {
      await go('calc'); await calcReady(); await state('ask', false);
      const sol = await page.evaluate(() => window.__ct.calcLine.sol);
      await tapLine(sol.slice(0, 1)); await state('entered', false);
      await barClick(page, '#mhint'); await state('hint', false);
      await tapLine(sol.slice(1)); await page.click('#check'); await has('#bcok, #nx');
      if (await page.$('#bcok')) { await state('safety', false); await page.click('#bcok'); }
      await has('#nx'); await state('result');
      await page.click('#show'); await has('#shownext, #nx'); await state('show');
      await go('calc'); await calcReady(); await page.click('#hintb'); await state('first hint', false);
      await page.click('#hintb'); await has('#nx'); await state('answer');
    });

    // forcing moves first: one found, the hint, the end, then the puzzle
    await run('bforce', async () => {
      await go('bforce'); await ready('#bdone'); await state('ask', false);
      const one = await page.evaluate(async () => {
        const { Chess } = await import('/lib/chess.js'), m = new Chess(window.__tb.chess.fen()).moves({ verbose: true }).find(x => x.captured || /[+#]/.test(x.san));
        return m.from + m.to;
      });
      await tap(one); await sleep(600); await state('found', false);
      await page.click('#hintb'); await state('hint', false);
      await page.click('#bdone'); await has('#bsolve'); await state('result');
      await page.click('#bsolve'); await ready('#hintb'); await state('solve', false);
    });

    // what does he want: both steps, a wrong try, the hint and the answer
    await run('threat', async () => {
      await go('lesson-threats'); await has('#start'); await page.click('#start'); await ready('#hintb'); await state('ask', false);
      await tap(await other([])); await has('#retry, #s2'); await state('wrong');
      if (await page.$('#retry')) { await page.click('#retry'); await ready('#hintb'); await page.click('#hintb'); await state('hint', false); await page.click('#hintb'); await has('#s2'); await state('answer'); }
      await page.click('#show'); await has('.bs[data-bs=show]'); await state('show'); // (a threat of mate in one is a line of one move: no Next move)
      while (await page.$('#shownext')) { await page.click('#shownext'); await sleep(350); }
      await page.click('#s2'); await ready('#hintb'); await state('step2', false);
      await page.click('#hintb'); await state('step2 hint', false);
      await page.click('#hintb'); await has('#nx'); await state('step2 answer');
    });

    if (backup) {
      await openApp(page, 'today', { caro: true }); await loadBackup(page, backup);

      // opening surprises: a wrong try, the answer shown, then the hint and a right answer
      await run('surprise', async () => {
        await page.evaluate(() => window.__ct.surpriseScan());
        // a card whose game move was good ("Nothing to learn here") has only Next: which cards those are depends on the day, so it steps past them
        const asked = async () => {
          for (let k = 0; k < 40; k++) {
            await page.waitForFunction(() => document.querySelector('#nx') || (document.querySelector('#hintb') && window.__tb && window.__tb.inputOn), null, { timeout: 60000 });
            if (!(await page.$('#nx'))) return;
            await page.click('#nx'); await sleep(200);
          }
          throw new Error('no surprise that asks a question');
        };
        await go('surprise'); await asked(); await state('ask', false);
        await tap(await other(await page.evaluate(() => Object.values(window.__ct.S.deck).filter(x => x.kind === 'sur' && x.best).flatMap(x => x.best.map(b => b.uci)))));
        await has('#retry, #nx'); await state('wrong');
        if (await page.$('#retry')) { await page.click('#show'); await has('#shownext'); await state('show'); while (await page.$('#shownext')) { await page.click('#shownext'); await sleep(350); } }
        await page.click('#nx'); await sleep(200); await asked();
        await page.click('#hintb'); await state('hint', false);
        await tap(await page.evaluate(() => { const fen = window.__tb.chess.fen(); return Object.values(window.__ct.S.deck).find(x => x.kind === 'sur' && x.best && x.fen === fen).best[0].uci; }));
        await has('#nx'); await state('right');
      });

      // count the swap: the count with its hint, a right count, a wrong one, then a playout of a missed one
      await run('swap', async () => {
        await go('swapdrill'); await has('button[data-n]'); await state('ask', false);
        const count = right => page.evaluate(ok => { const net = window.__ct.asking.net; [...document.querySelectorAll('button[data-n]')].find(b => (+b.dataset.n === net) === ok).click(); }, right);
        await page.click('#hintb'); await state('hint', false);
        await count(false); await has('#nx'); await state('wrong');
        await page.click('#nx'); await has('button[data-n]'); await count(true); await has('#nx, #take');
        if (await page.$('#take')) { await state('take or keep', false); await page.click('#take'); await has('#nx'); }
        await state('right');
        for (let k = 0; k < 30 && !(await page.$('#stop')); k++) {
          if (await page.$('#nx')) await page.click('#nx');
          else if (await page.$('button[data-n]')) await count(false);
          else if (await page.$('#keep')) await page.click('#keep');
          await sleep(700);
        }
        await has('#stop'); await state('play', false);
        await page.click('#stop'); await has('#nx'); await state('played');
      });

      // the full game (`#game-<id>-full`): the summary, its folds, a move of the step screen, its line and a retry
      await run('game', async () => {
        const x = await page.evaluate(async () => {
          const { S, nBl, loadOpenings, bookNow } = window.__ct, R = await import('/js/review.js'); await loadOpenings();
          const g = S.games.filter(g => S.imported.has(g.id) && S.cls[g.id].score === 0 && nBl(g) > 0).find(g => R.labelGame(g, { book: bookNow() }).some(e => e.label === 'blunder' && e.color === g.color));
          return { rid: g.rid, ply: R.labelGame(g, { book: bookNow() }).find(e => e.label === 'blunder' && e.color === g.color).ply + 1 };
        });
        await go(`game-${x.rid}-full`); await has('#rv-summary'); await sleep(1200); await state('summary', 'step');
        for (const k of await page.$$eval('.rvfolds > details', d => d.map(e => e.id))) await page.click(`#${k} > summary`);
        await state('summary open', 'step');
        boards = null;
        await go(`game-${x.rid}-${x.ply}`); await has('#rv-panel'); await sleep(1500); await state('step', 'step');
        await barClick(page, '#rv-retry'); await ready(); await state('retry ask', false); // (on his mistake Retry is a row of the menu)
        await tap(await other([])); await page.waitForFunction(() => ['right', 'wrong', 'unknown'].includes(window.__ct.review.retry()?.state), null, { timeout: 90000 }); await sleep(900); await state('retry answered');
      });

      await run('line', async () => {
        await go('caro'); await page.click('#rev'); await ready('#hint'); await state('ask', false);
        const good = await lineMove('run');
        await tap(await blunder([good])); await has('#retry'); await ready(); await state('wrong');
        await tap(await blunder([good])); await has('#say'); await sleep(900); await state('shown');
        await tap(good); await sleep(1500); if (await page.$('#nx')) await state('right');
      });

      await run('missed', async () => {
        await go('deck'); await ready('#hint'); await state('ask', false);
        await page.click('#hint'); await state('hint', false);
        await page.click('#hint'); await has('#cont'); await state('wrong');
        await page.click('#show'); await has('#shownext, #cont'); await state('show');
        while (await page.$('#shownext')) { await page.click('#shownext'); await sleep(350); }
        await state('show end'); await page.click('#cont'); await ready('#hint');
        await tap(await page.evaluate(() => window.__ct.fixNow.best)); await has('#cont'); await state('right');
      });

      await run('reply', async () => {
        await page.evaluate(async () => {
          const R = await import('/js/reply.js'), P = __ct.RC.pool(), used = new Set(), out = [];
          const safe = P.filter(it => R.safeAlt(__ct.S.byId[it.gameId], it));
          const take = (arr, force) => { const it = arr.find(x => !used.has(x.gameId)); if (it) { used.add(it.gameId); out.push({ ...it, force }); } };
          take(P, { mode: 'name', cand: 'blunder' }); take(P, { mode: 'name', cand: 'blunder' }); take(safe, { mode: 'safe', cand: 'blunder' });
          __ct.S.rcList = out;
        });
        await go('rcdrill-list');
        const asked = () => page.waitForFunction(() => document.body.dataset.rcReady === '1', null, { timeout: 30000 });
        const done = () => page.waitForFunction(() => document.body.dataset.rcDone, null, { timeout: 30000 });
        const reply = () => page.evaluate(() => __ct.rcAsking.reply);
        await asked(); await state('ask', false);
        await tap(await reply()); await done(); await state('right');
        await page.click('#more'); await has('#shownext, #nx'); await state('show');
        while (await page.$('#shownext')) { await page.click('#shownext'); await sleep(350); }
        await page.click('#nx'); await sleep(500);
        await asked(); await tap(await other([await reply()])); await done(); await state('wrong'); await page.click('#nx'); await sleep(500);
        await asked(); await state('safe ask', false);
        await page.click('#rcsafe'); await done(); await state('safe wrong');
      });

      await run('refute', async () => {
        await go('refute'); await ready('#hintb'); await state('ask', false);
        await page.evaluate(() => { const ms = window.__tb.chess.moves({ verbose: true }).filter(m => !m.captured && !/[+#]/.test(m.san)), m = ms[ms.length - 1]; window.__tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to, promotion: 'q' }); });
        await has('#retry, #nx'); await state('wrong');
        if (await page.$('#show')) { await page.click('#show'); await has('#shownext, #nx'); await state('show'); }
      });

      for (const [label, hash, answer] of [['trades', 'trades', '#yes'], ['bcdrill', 'bcdrill', '#safe'], ['thrdrill', 'thrdrill-due', '#nothr'], ['pundrill', 'pundrill', null]]) {
        await run(label, async () => {
          await go(hash); await has('#b', 30000).catch(() => {});
          if (!(await page.$('#b'))) { console.log(`  ${dev} ${label}: nothing due, not measured`); return; }
          await sleep(1200); await state('ask', false);
          if (answer && await page.$(answer)) await page.click(answer);
          else await tap(await other([]));
          await has('#nx, #nx2'); await state('answer');
          // after "Show me" the ◀ ▶ that play the line are not under the bar (the threat drill: e2e/threats.mjs)
          if (label !== 'thrdrill' && W < 600 && await page.$('#more')) {
            await page.click('#more'); await sleep(900);
            const r = await page.evaluate(() => { const d = document.querySelector('.bmore .demo'); return d ? [d.getBoundingClientRect().bottom, document.querySelector('#act').getBoundingClientRect().top].map(Math.round) : null; });
            if (!r) console.log(`  ${dev} ${label}: no line to step here, arrows not measured`);
            else { console.log(`  ${dev} ${label}: arrows end at ${r[0]}, the bar starts at ${r[1]}`); if (r[0] > r[1]) fail(`${label} show`, `the line's arrows are under the bar: ${r.join(' > ')}`); }
          }
          if (await page.$('#nx2')) { await page.click('#nx2'); await sleep(900); await state('step2', false); }
        });
      }
    }
    if (errs.list.length) fail('page errors', errs.list.slice(0, 2).join(' | '));
    await L.close();
  }
  console.table(rows);
  for (const f of fails) console.log('FAIL ' + f);
  console.log(`uirules: ${rows.length} states, ${fails.length} failed`);
  if (!given) await browser.close();
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve();
  const n = await uirules({ url: s.url });
  await s.close(); process.exit(n ? 1 : 0);
}
