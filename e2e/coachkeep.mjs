// A finished game against the coach is kept (docs/specs/2026-12-30-coach-games-kept.md): under five moves nothing is saved; a resigned game is
// saved once, the end screen offers its review (one main button), it sits in the Games list as "vs Coach" after a reload, ending the same
// game again makes no second copy, it is in none of his games (S.games), and it can be deleted. Phone and computer, English and Hebrew, on
// the fake database of e2e/fakefb.mjs.
//   CT_E2E=coachkeep node e2e/run.mjs   (CT_ONLY=phone-en,phone-he,computer-en,computer-he)   CT_SHOTS=<dir>: screenshots
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from '../lib/chess.js';
import { launch, errors, noHorizontalScroll, barClick, twiceIds, visibleEnglish, SHOTS } from './helpers.mjs';
import { dbServer, installFake } from './fakefb.mjs';

const BAD = /undefined|NaN|\bnull\b|\[object|vs\s*(·|$)/;
// quiet moves for White, the first legal one each turn (any legal move when none is)
const PREF = ['e4', 'Nf3', 'Bc4', 'd3', 'O-O', 'h3', 'a3', 'Nc3', 'a4', 'h4', 'Kh2', 'Re1'];

export async function coachkeep({ url, browser }) {
  const fails = [], dir = process.env.CT_SHOTS || SHOTS; mkdirSync(dir, { recursive: true });
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  for (const [phone, lang] of [[true, 'en'], [true, 'he'], [false, 'en'], [false, 'he']]) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const check = (name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 300)}`); return ok; };
    const db = await dbServer(0, { meta: { v: 1, ccUser: 'test_player', xp: { total: 0 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: {}, reviews: {}, deck: {} });
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    await ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
    await installFake(ctx);
    await ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
    const errs = errors(page);
    const sleep = ms => page.waitForTimeout(ms);
    const at = hash => `${url}/?fscache=1&fsurl=${encodeURIComponent(db.url)}&dev=1#${hash}`;
    const booted = p => p.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 60000 });
    const open = async (hash, ms = 1800) => { await page.goto('about:blank'); await page.goto(at(hash), { waitUntil: 'commit' }); await booted(page); await sleep(ms); };
    const go = async (hash, ms = 1500) => { await page.evaluate(h => { location.hash = h; }, hash); await sleep(ms); };
    const text = (p = page) => p.evaluate(() => (document.querySelector('#view')?.innerText || '').replace(/\s+/g, ' '));
    const snap = name => page.screenshot({ path: join(dir, `coachkeep-${name}-${dev}.png`) });
    const full = name => page.screenshot({ path: join(dir, `coachkeep-${name}-${dev}.png`), fullPage: true });
    const docs = () => Object.values(db.data.games || {});
    // (until it is analysed it waits in the queue, then it is held in coachGames; never in games)
    const held = () => page.evaluate(() => ({ games: window.__ct.S.games.length, coach: [...new Set([...window.__ct.S.coachGames, ...window.__ct.S.queue].map(g => g.id))] }));
    const rows = (p = page) => p.$$eval('#view a[href^="#game-"]', a => a.map(x => x.innerText.replace(/\s+/g, ' ')));
    const reviewed = () => page.waitForFunction(() => /\d/.test(document.querySelector('#rv-acc')?.textContent || ''), null, { timeout: 180000 });
    const until = async (ok, ms = 180000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(1000)) if (ok()) return true; return false; };
    const myTurn = (not = '') => page.waitForFunction(f => window.__tb?.inputOn && window.__tb.fen() !== f && window.__tb.fen().split(' ')[1] === 'w', not, { timeout: 90000 });
    const move = async () => {
      const fen = await page.evaluate(() => window.__tb.fen()), c = new Chess(fen);
      const m = PREF.map(san => c.moves({ verbose: true }).find(x => x.san === san)).find(Boolean) || c.moves({ verbose: true })[0];
      await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]);
      await myTurn(fen);
    };
    const start = async () => {
      await page.waitForSelector('#go', { timeout: 30000 });
      for (const [g, v] of [['color', 'w'], ['mode', 'exam'], ['clock', 'off']]) await page.click(`.chips[data-g="${g}"] [data-v="${v}"]`);
      await page.click('#go'); await myTurn();
    };
    const resign = async () => { await page.click('#resign'); await page.click('#resign'); await page.waitForSelector('#again', { timeout: 20000 }); await sleep(600); };
    const buttons = () => page.$$eval('#gact button', b => b.map(x => ({ id: x.id, main: !x.classList.contains('alt') && !x.classList.contains('quiet'), text: x.textContent.trim() })));
    // the main buttons anywhere on the page
    const mains = () => page.$$eval('#view button', b => b.filter(x => x.getClientRects().length && !x.matches('.alt, .quiet, .linklike, .item, .x, .icon, .tmb') && !x.closest('.topbar, .chips, .tmenu, .board, .cm-chessboard, .ckrow')).map(x => x.id || x.textContent.trim()));
    const english = async (name, root) => { if (!en) { const left = await visibleEnglish(page, [], root); check(`${name}: no English left`, !left.length, JSON.stringify(left.slice(0, 5))); } };
    try {
      // ---- under five moves of his: nothing is saved, and the end screen is as before
      await open('play'); await start();
      for (let k = 0; k < 2; k++) await move();
      await resign();
      let b = await buttons();
      check('two moves: no review offered, one main button', !b.some(x => x.id === 'greviewend') && b.filter(x => x.main).length === 1, JSON.stringify(b));
      await sleep(1500);
      check('two moves: nothing saved', !docs().length && !(await held()).coach.length, docs().length);
      // ---- a game of five moves, resigned
      await page.click('#again'); await start();
      for (let k = 0; k < 5; k++) await move();
      const place = await page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('coachSave:')); return k && [k, localStorage.getItem(k)]; });
      check('the unfinished game is saved on the device', !!place);
      await resign();
      b = await buttons();
      check('the end screen: review is the main button, a new game the quiet one', b.length === 2 && b[0].id === 'again' && !b[0].main && b[1].id === 'greviewend' && b[1].main && b[1].text === (en ? 'Review this game' : 'סקור את המשחק'), JSON.stringify(b));
      const m = await mains();
      check('one main button on the page', m.length === 1 && m[0] === 'greviewend', JSON.stringify(m));
      check('no horizontal scroll', (await noHorizontalScroll(page)).ok);
      await english('end screen', '#gact');
      await snap('end'); await full('end-full');
      check('held apart from his games', (await held()).games === 0 && (await held()).coach.length === 1, JSON.stringify(await held()));
      // ---- its review
      await page.click('#greviewend'); await sleep(900);
      const route = await page.evaluate(() => location.hash), rid = route.slice(6, -5);
      check('lands in the review', /^#game-otbcoach\w+-full$/.test(route), route);
      await reviewed(); await sleep(1500);
      let t = await text();
      check('the review says the coach', t.includes(en ? 'Coach' : 'מאמן') && !BAD.test(t), t.slice(0, 200));
      check('no id twice', !(await twiceIds(page)).length, await twiceIds(page));
      await snap('review');
      await until(() => docs().length === 1 && !docs()[0].pending);
      const d = docs()[0];
      check('one game saved', docs().length === 1 && d.otb === true && !!d.coach && d.coach.mode === 'exam' && d.opp === 'Coach' && d.color === 'w' && d.result === 'loss' && d.term === 'resigned' && !d.pending && d.san.length >= 9 && d.ev.length === d.san.length + 1,
        JSON.stringify(docs().map(x => [x.id, x.coach, x.opp, x.result, x.term, x.pending, x.san?.length, x.ev?.length])));
      // ---- after a reload: in the list, once, and nowhere else
      await open('games', 2500);
      let r = await rows();
      check('in the Games list as a game against the coach, once', r.length === 1 && r[0].includes(en ? 'Coach' : 'מאמן') && r[0].includes(en ? 'Exam' : 'מבחן') && !BAD.test(r[0]), JSON.stringify(r));
      check('still held apart after a reload', (await held()).games === 0 && (await held()).coach.length === 1, JSON.stringify(await held()));
      await english('list', '#view a[href^="#game-"]');
      check('no horizontal scroll in the list', (await noHorizontalScroll(page)).ok);
      await snap('list');
      await go('today', 2000);
      t = await text();
      check('Today does not ask him to review it', !(await page.$(`#view a[href^="#game-${rid}"]`)), t.slice(0, 200));
      await snap('today');
      // ---- the same game ended again (a page closed before its place was dropped): still one
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), place);
      await go('play', 1500); await page.click('#resume'); await myTurn();
      await resign();
      await sleep(2000);
      check('ending the same game again: one copy', docs().length === 1 && !docs()[0].pending && docs()[0].ev.length > 0 && (await held()).coach.length === 1, `${docs().length} ${JSON.stringify(await held())}`);
      // ---- a second tab
      const two = await ctx.newPage();
      await two.goto(at('games'), { waitUntil: 'commit' }); await booted(two); await two.waitForTimeout(2500);
      r = await rows(two);
      check('a second tab has one copy', r.length === 1 && docs().length === 1, JSON.stringify(r));
      await two.close();
      // ---- delete
      await open(`game-${rid}-full`, 2500); await reviewed();
      await barClick(page, '#rvdel'); await sleep(400);
      check('delete asks first', !!(await page.$('#otbdel')) && docs().length === 1);
      await page.click('#otbyes'); await sleep(1500);
      check('deleted: gone from the list and the database', await page.evaluate(() => location.hash) === '#games' && !docs().length && !(await rows()).length && !!(await page.$('#otbgone')), `${docs().length}`);
      await snap('deleted');
      await page.click('#otbundo'); await sleep(1500);
      check('undo brings it back, still apart', docs().length === 1 && (await rows()).length === 1 && (await held()).games === 0, `${docs().length} ${JSON.stringify(await held())}`);
      await go(`game-${rid}-full`, 2500); await reviewed();
      await barClick(page, '#rvdel'); await sleep(400); await page.click('#otbyes'); await sleep(1500);
      await open('games', 2500);
      check('deleted stays deleted after a reload', !docs().length && !(await rows()).length && !(await held()).coach.length, `${docs().length}`);
      check('no page errors', !errs.list.filter(e => !/Failed to load resource|ERR_FAILED/.test(e)).length, errs.list.join(' | '));
    } catch (e) {
      check('ran to the end', false, e.message.split('\n')[0]); await snap('crash').catch(() => {});
    }
    await close(); db.close();
  }
  if (fails.length) console.log(`\ncoachkeep: ${fails.length} failed\n  ${fails.join('\n  ')}`);
  return fails.length;
}
