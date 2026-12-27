// The walk through every screen and session state, for desktop mode (docs/specs/2026-12-19-desktop.md): shots and checks share it.
// walk(page, { on(name, { board }), only }) reaches each state and calls on(name) there; a state that cannot be reached throws, so a
// missing screen fails the run rather than going unchecked.
import { Chess } from '../lib/chess.js';
import { alapinOn, barClick } from './helpers.mjs';
const sleep = (page, ms) => page.waitForTimeout(ms);
export const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };

const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (!m) return 'illegal';
  if (m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: m.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);
const plyOf = fen => { const f = fen.split(' '); return (parseInt(f[5], 10) - 1) * 2 + (f[1] === 'b' ? 1 : 0); };
const posOf = fen => fen.split(' ').slice(0, 3).join(' ');
const uciOf = m => m.from + m.to + (m.promotion || '');
async function playLine(page, { slipAt = -1, onSlip = null } = {}) {
  let mine = 0; const out = { slip: null };
  for (let guard = 0; guard < 120; guard++) {
    const st = await page.evaluate(() => ({ input: !!(window.__tb && window.__tb.inputOn), fen: window.__tb && window.__tb.fen(), end: !!document.querySelector('#playon') || (!!document.querySelector('#act #nx')), cont: !!document.querySelector('#cont'), t: window.__ct.spar && window.__ct.spar.target }));
    if (st.end) return out;
    if (st.cont) { await page.click('#cont'); await sleep(page, 500); continue; }
    if (!st.input) { await sleep(page, 150); continue; }
    const ply = plyOf(st.fen), right = st.t.moves.split(' ')[ply];
    if (mine === slipAt) {
      const c = new Chess(st.fen), bad = c.moves({ verbose: true }).filter(m => m.san !== right && !m.captured && !/[+#]/.test(m.san)).sort((a, b) => (a.san < b.san ? -1 : 1))[0];
      const card = await page.evaluate(([pos, san, tk]) => { const T = window.__ct.TREES[tk], id = window.__ct.CD.cardIdAt(window.__ct.regOf(T), pos, san), c = window.__ct.cardsOf(T)[id]; return { id, lapses: c ? c.lapses || 0 : null }; }, [posOf(st.fen), right, st.t.tree]);
      await playUci(page, uciOf(bad)); await waitFor(page, () => !!document.querySelector('#cont'), 8000); await sleep(page, 300);
      const seen = await page.evaluate(() => ({ arrow: !!document.querySelector('#b .ar-good'), why: document.querySelector('#why')?.innerText || '', msg: document.querySelector('#msg')?.textContent || '' }));
      const l1 = await page.evaluate(([id, tk]) => { const c = window.__ct.cardsOf(window.__ct.TREES[tk])[id]; return c ? c.lapses || 0 : null; }, [card.id, st.t.tree]);
      out.slip = { card: card.id, lapses0: card.lapses, lapses1: l1, arrow: seen.arrow, why: seen.why, msg: seen.msg, right, played: bad.san };
      if (onSlip) await onSlip(out.slip);
      mine++; continue;
    }
    await playUci(page, uciOf(new Chess(st.fen).move(right))); await sleep(page, 350);
    mine++;
  }
  throw new Error('the line did not end');
}
// his play-out moves: the first legal move by SAN order (it makes mistakes); the engine's replies seeded the same way (__ct.fixedReply)
async function playOutMoves(page, n) {
  let done = 0;
  for (let k = 0; k < n; k++) {
    const ok = await waitFor(page, () => document.body.dataset.poReady === '1' || !!document.querySelector('#spverdict') || /stopped/.test(document.querySelector('#msg')?.className || ''), 150000);
    if (!ok) throw new Error('the play-out did not come back to his move');
    if (await page.$('#spverdict')) break;
    const fen = await page.evaluate(() => window.__tb.fen()), c = new Chess(fen);
    const m = c.moves({ verbose: true }).sort((a, b) => (a.san < b.san ? -1 : 1))[0]; c.move(m);
    const r = c.isGameOver() ? null : c.moves({ verbose: true }).sort((a, b) => (a.san < b.san ? -1 : 1))[0];
    await page.evaluate(u => { window.__ct.fixedReply = u ? [u] : []; }, r ? uciOf(r) : null);
    await playUci(page, uciOf(m)); done++;
    await sleep(page, 300);
  }
  return done;
}
export async function walk(page, { on, only }) {
  const at = async (name, opts) => { if (only && !name.includes(only)) return; await on(name, opts || {}); };
  const route = async (name, hash, ms, opts) => { if (only && !name.includes(only)) return; await go(page, hash, ms); await on(name, opts || {}); };
  await route('today', 'today', 2500);
  await route('train', 'train', 1500);
  await route('openings', 'openings', 1500);
  await route('games', 'games', 3500);
  await route('me', 'me', 2500);
  await route('settings', 'settings', 1500);
  await route('import', 'import', 1500);
  await route('roast', 'roast', 2500);
  // the roast's cards with a board (the worst move, a miss): the board scales with the screen (e2e/desktop.mjs checks its size)
  if (!only || only.includes('roast')) {
    const next = (await page.evaluate(() => document.documentElement.classList.contains('rtl'))) ? 'ArrowLeft' : 'ArrowRight'; // (right to left: the arrows are turned round)
    for (let k = 0; k < 10 && !(await page.$('.rboard')); k++) { await page.keyboard.press(next); await sleep(page, 500); }
    if (!(await page.$('.rboard'))) throw new Error('no roast card with a board');
    await sleep(page, 700); await at('roast-board', {});
  }
  await route('endgames', 'endgames', 1500);
  await route('lessons', 'lessons', 1500);
  await route('tactics', 'tactics', 1500);
  await route('week', 'week', 1500);
  await route('scout', 'scout', 1500);
  await route('spar-picker', 'spar', 2000);
  if (!only || only.includes('endgame')) {
    await go(page, 'endgames', 1500);
    await page.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true; })); // (the tracks are folded groups)
    const eg = await page.$('main a.item[href^="#eg-"]');
    if (eg) { await eg.click(); await sleep(page, 2500); await at('endgame-lesson', { board: true }); }
  }
  await lessonsWalk(page, at, only);
  await drillsWalk(page, at, only);
  await openingsWalk(page, at, only);
  await gamesWalk(page, at, only);
  await route('analysis', 'analysis', 2500, { board: true });
  // sparring: a round, the play-out, stopped (the verdict), the results
  if (!only || only.startsWith('spar')) {
    await alapinOn(page); // the line sparred here is one of his Alapin lines
    await page.evaluate(() => { const m = window.__ct.S.meta; m.spar = m.spar || {}; m.spar.last = { scope: 'white', fmt: 'spar' }; });
    await go(page, 'spar-white-p-w-al-nf6', 2000);
    await at('spar-round', { board: true });
    await playLine(page);
    await at('spar-lineend', { board: true });
    await page.click('#playon');
    await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
    await at('spar-playing', { board: true });
    await playOutMoves(page, 4);
    await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
    await page.click('#exit');
    await waitFor(page, () => !!document.querySelector('#spverdict'), 240000);
    await waitFor(page, () => !!document.querySelector('#b .ar-bad') || /No mistakes/.test(document.body.innerText), 8000);
    await sleep(page, 800);
    await at('spar-stopped', { board: true });
    await page.click('#nx'); await sleep(page, 900);
    await playLine(page); await page.click('#playon');
    await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
    await page.click('#exit'); await sleep(page, 800);
    await page.click('#nx'); await sleep(page, 1500);
    await at('spar-results', {});
  }
  await welcomeWalk(page, at, only);
}

const want = (only, name) => !only || name.includes(only) || only.includes(name.split('-')[0]);

// a lesson end to end: its first step, a step with a board, a pick step, the finish
async function lessonsWalk(page, at, only) {
  if (!want(only, 'lesson')) return;
  await go(page, 'lesson-finish', 1500);
  await waitFor(page, () => !!document.querySelector('#cnext'), 60000);
  await at('lesson-start', {});
  const seen = {};
  for (let k = 0; k < 80; k++) {
    if (await page.$('#prac')) break;
    if (await page.$('#qopts')) {
      if (!seen.pick) { seen.pick = 1; await at('lesson-pick', {}); }
      for (const b of await page.$$('#qopts button')) { if (await page.$eval('#cnext', e => !e.disabled)) break; await b.click(); await sleep(page, 250); }
      await sleep(page, 200); await page.click('#cnext'); await sleep(page, 350); continue;
    }
    if (await page.$('#chint')) {
      const info = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'), st = window.__ct.step, c = new Chess(st.fen), m = c.move(st.accept[0]); return m.from + m.to + (m.promotion || ''); });
      if (!seen.find) { seen.find = 1; await at('lesson-find', { board: true }); }
      await playUci(page, info); await sleep(page, 800);
    } else if (!seen.board && await page.$('.board')) { seen.board = 1; await at('lesson-board', { board: true }); }
    await page.click('#cnext'); await sleep(page, 350);
  }
  await sleep(page, 400);
  await at('lesson-finish', {});
}

// drills and puzzles, answered right and wrong
async function drillsWalk(page, at, only) {
  if (!want(only, 'drill') && !want(only, 'puzzle')) return;
  // missed positions (his own mistakes): asked, wrong, right
  await go(page, 'deck', 2500);
  await at('puzzle-asked', { board: true });
  const w = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'), N = window.__ct.fixNow, c = new Chess(window.__tb.fen()); return c.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).find(u => !N.accepted.includes(u)); });
  await playUci(page, w); await sleep(page, 1200);
  await at('puzzle-wrong', { board: true });
  const r = await page.evaluate(() => window.__ct.fixNow.accepted[0]);
  await playUci(page, r); await waitFor(page, () => /ok/.test(document.querySelector('#msg')?.className || ''), 8000); await sleep(page, 1200);
  await at('puzzle-right', { board: true });
  // drill A (blunder check): one answered each way
  await go(page, 'bcdrill', 2500);
  await waitFor(page, () => !!document.body.dataset.bc, 20000);
  await at('drill-asked', { board: true });
  const got = new Set();
  for (let k = 0; k < 10 && got.size < 2; k++) {
    const info = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'), it = window.__ct.bcAsking; if (!it) return null; const fen = window.__tb.fen(), good = (it.accepted || []).map(u => u.slice(0, 4));
      return { safe: !!document.querySelector('#safe'), good: good[0], wrong: new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to).find(u => !good.includes(u)) }; });
    if (!info) { await sleep(page, 500); continue; }
    const wantWrong = !got.has('wrong') && (got.has('right') || k % 2 === 1);
    if (info.safe) { await page.click(wantWrong ? '#unsafe' : '#safe').catch(() => {}); }
    else await playUci(page, wantWrong ? info.wrong : info.good);
    await waitFor(page, () => !!document.querySelector('#nx') && !!document.querySelector('#msg.ok, #msg.bad'), 15000); await sleep(page, 900);
    const cls = await page.evaluate(() => document.querySelector('#msg')?.className || '');
    const kind = /ok/.test(cls) ? 'right' : 'wrong';
    if (!got.has(kind)) { got.add(kind); await at('drill-' + kind, { board: true }); }
    await page.click('#nx').catch(() => {}); await sleep(page, 900);
  }
  await go(page, 'swapdrill', 2500); await at('drill-swap', { board: true });
  await go(page, 'rush', 1500); await at('rush', {});
  await page.click('[data-m]').catch(() => {}); await sleep(page, 2500);
  await at('puzzle-rush', { board: true });
}

// opening lines and trees, the prep page
async function openingsWalk(page, at, only) {
  if (!want(only, 'opening') && !want(only, 'line') && !want(only, 'prep')) return;
  await go(page, 'dragon', 1800); await at('tree', {});
  await page.evaluate(() => { const d = document.querySelector('#opchapters details.tgroup'); if (d) d.open = true; }); await page.click('main a.item[data-p]'); await sleep(page, 2000);
  await at('line-learn', { board: true });
  await go(page, 'white', 1800); await at('tree-white', {});
  await go(page, 'scout', 1200); await page.click('#byop > summary'); await page.fill('#bname', 'Desk prep'); await page.click('#bcol [data-c="w"]'); await page.fill('#bq', 'najdorf');
  await page.waitForSelector('#bsug [data-on="Sicilian Defense: Najdorf Variation"]', { timeout: 20000 }); await page.click('#bsug [data-on="Sicilian Defense: Najdorf Variation"]'); await page.click('#bgo');
  await page.waitForFunction(() => /^#prep-p/.test(location.hash) && !!document.querySelector('.prepline'), null, { timeout: 30000 }); await sleep(page, 800);
  await at('prep', {});
}

// Games, the review and its states
async function gamesWalk(page, at, only) {
  if (!want(only, 'game') && !want(only, 'review') && !want(only, 'analyze')) return;
  await go(page, 'games', 3500); await at('games', {});
  if (!(await page.$('#kr-start'))) { const g = await page.$('a.item[href^="#game-"]:has(.p5res.loss)') || await page.$('a.item[href^="#game-"]'); if (g) { await g.click(); await sleep(page, 2500); } } // (a phone lists the games: open one)
  // the start of the review, then its Full game (the summary, move by move and all that goes with them)
  if (await page.$('#kr-start')) { await at('review-start', {}); await page.click('main#view > .topbar .tmb'); await page.click('#krfull'); await sleep(page, 2500); await barClick(page, '#rv-sum'); await sleep(page, 1500); }
  else if (await page.$('.bs')) { await at('review-moment', { board: true }); await page.evaluate(() => { location.hash += '-full'; }); await sleep(page, 2500); }
  await at('review-intro', {});
  await page.click(await page.$('#rv-mine') ? '#rv-mine' : '#rv-start'); await sleep(page, 2000);
  await at('review-step', { board: true });
  if (await page.$('#rv-next:not([hidden])')) { await page.click('#rv-next'); await sleep(page, 1500); }
  await at('review-keymoment', { board: true });
  if (await page.$('#rv-retry:not([hidden])')) {
    await barClick(page, '#rv-retry'); await waitFor(page, () => window.__tb.inputOn, 8000); await sleep(page, 800);
    await at('review-retry', { board: true });
    const bad = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'); const c = new Chess(window.__tb.fen()); return c.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).sort()[0]; });
    await playUci(page, bad); await sleep(page, 5000);
    await at('review-retry-wrong', { board: true });
  }
  const lineAt = await page.evaluate(() => { const b = [...document.querySelectorAll('#mv button')].find(x => x.className.includes('l-')); return b ? +b.dataset.i : null; });
  if (lineAt) { await page.click(`#mv button[data-i="${lineAt}"]`); await sleep(page, 1200); }
  if (await page.$('#rv-line:not([hidden])')) { await barClick(page, '#rv-line'); await sleep(page, 1200); await at('review-line', { board: true }); await page.keyboard.press('Escape'); await sleep(page, 900); }
  await page.keyboard.press('a'); await sleep(page, 3000);
  await at('analyze-here', { board: true });
  await go(page, 'games', 2500);
  if (await page.$('#rv-sum')) { await barClick(page, '#rv-sum'); await sleep(page, 1500); }
  await at('review-summary', {});
}

// Welcome (the first-run screen), last: it leaves Today again afterwards
async function welcomeWalk(page, at, only) {
  if (!want(only, 'welcome')) return;
  await page.evaluate(() => { window.__ct.setupScreen(); });
  await sleep(page, 800);
  await at('welcome', {});
  await page.evaluate(() => { document.body.classList.remove('setup'); location.hash = 'today'; });
  await sleep(page, 1500);
}
