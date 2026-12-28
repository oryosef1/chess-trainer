// A game typed in by hand on the analysis board and reviewed (js/otb.js, js/otbui.js): the button shows only from ten full moves and never moves
// the board; the sheet preselects his side and a certain result; the review is made by the engine and shows accuracy; it survives a reload, sits
// in the Games list as "Over the board", is never made twice, is shared with his side, result and names, and can be deleted (with undo).
// The date field, and the deletion mark in the settings. Both colours, phone and computer, English and Hebrew, on the fake database of e2e/fakefb.mjs (so a reload is a real one). The games are made up.
//   CT_E2E=otb node e2e/run.mjs   (CT_ONLY=phone-en,phone-he,computer-en)   CT_SHOTS=<dir>: screenshots, and the saved data as otb-db-<device>.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from '../lib/chess.js';
import { read } from '../js/gamelink.js';
import { launch, errors, noHorizontalScroll, barClick, twiceIds, SHOTS } from './helpers.mjs';
import { dbServer, installFake } from './fakefb.mjs';

const ucis = text => { const c = new Chess(); return text.split(' ').map(s => c.move(s).lan); };
// he wins with White: a mate, so the result is known from the board
const MATE = ucis('e4 e5 Nf3 Nc6 Bc4 d6 a3 a6 h3 h6 d3 b6 g3 g6 Nc3 Bg4 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#');
// he played Black: no certain end, so he picks the result
const QUIET = ucis('e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O d6 c3 O-O h3 a6 Re1 h6 Nbd2 Be6 Bxe6 fxe6 Nf1 Qe8');
const BAD = /undefined|NaN|\bnull\b|\[object|vs\s*(·|$)|\(0\)/;
// the local day of a moment, as the date field and the PGN write it
const day = (ms, sep = '-') => { const d = new Date(ms), two = n => String(n).padStart(2, '0'); return [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join(sep); };

export async function otb({ url, browser }) {
  const fails = [], dir = process.env.CT_SHOTS || SHOTS; mkdirSync(dir, { recursive: true });
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  for (const [phone, lang] of [[true, 'en'], [true, 'he'], [false, 'en']]) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const check = (name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 300)}`); return ok; };
    const db = await dbServer(0, { meta: { v: 1, ccUser: 'test_player', xp: { total: 0 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: {}, reviews: {}, deck: {} });
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    const asked = [];
    await ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => { asked.push(r.request().url()); r.abort(); });
    await installFake(ctx);
    await ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin }).catch(() => {});
    const errs = errors(page);
    const sleep = ms => page.waitForTimeout(ms);
    const open = async (hash, ms = 1800) => { await page.goto('about:blank'); await page.goto(`${url}/?fscache=1&fsurl=${encodeURIComponent(db.url)}#${hash}`, { waitUntil: 'commit' });
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 60000 }); await sleep(ms); };
    const go = async (hash, ms = 1500) => { await page.evaluate(h => { location.hash = h; }, hash); await sleep(ms); };
    const text = () => page.evaluate(() => (document.querySelector('#view')?.innerText || '').replace(/\s+/g, ' '));
    const snap = name => page.screenshot({ path: join(dir, `otb-${name}-${dev}.png`) });
    const full = name => page.screenshot({ path: join(dir, `otb-${name}-${dev}.png`), fullPage: true });
    const play = u => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [u.slice(0, 2), u.slice(2, 4)]);
    const board = () => page.evaluate(() => { const r = document.querySelector('#view .cm-chessboard').getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(Math.round).join(' '); });
    const button = () => page.evaluate(() => { const b = document.querySelector('#arev'); if (!b || !b.getClientRects().length) return null; const r = b.getBoundingClientRect(); return { text: b.textContent.trim(), w: r.width, h: r.height, left: r.left, right: r.right, inView: r.top >= 0 && r.bottom <= innerHeight, n: document.querySelectorAll('#arev').length }; });
    // (the board keeps what he had on it: start over from its options sheet first)
    const clear = async () => { await go('analysis', 2500); await barClick(page, '.topbar .aopt'); await sleep(300); await page.click('#anew'); await sleep(900); };
    const type = async (moves) => { await clear(); for (const u of moves) { await play(u); await sleep(90); } await sleep(700); };
    const vars = () => page.evaluate(() => [...document.querySelectorAll('#mv .rvvar')].map(x => x.innerText.replace(/[?!]+/g, '').replace(/\s+/g, ' ').trim()).join(' | ')); // (a label may come in later)
    const until = async (ok, ms = 180000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(1000)) if (ok()) return true; return false; };
    const sheetState = () => page.evaluate(() => { const s = document.querySelector('#otbs'); if (!s) return null; const on = a => s.querySelector(`[data-${a}].on`)?.dataset[a] || '';
      return { side: on('side'), res: on('res'), disabled: s.querySelector('#otbgo').disabled, text: s.innerText.replace(/\s+/g, ' ') }; });
    const reviewed = () => page.waitForFunction(() => /\d/.test(document.querySelector('#rv-acc')?.textContent || ''), null, { timeout: 180000 });
    const docs = () => Object.values(db.data.games || {});
    const meta = () => (db.data.meta && db.data.meta.__json ? JSON.parse(db.data.meta.__json) : db.data.meta) || {};
    const dateField = () => page.$eval('#otbdate', i => [i.type, i.value, i.max]);
    try {
      await open('today');
      // ---- the button: nothing before ten full moves, then there, and the board has not moved
      await clear();
      const b0 = await board();
      check('no button on an empty board', !(await button()));
      for (const u of MATE.slice(0, 19)) { await play(u); await sleep(90); }
      await sleep(400);
      check('no button after 19 moves', !(await button()));
      for (const u of MATE.slice(19)) { await play(u); await sleep(90); }
      await sleep(1200);
      const b = await button();
      check('the button shows from ten full moves', b && b.n === 1 && b.text === (en ? 'Review this game' : 'סקור את המשחק'), JSON.stringify(b));
      check('seen without scrolling or opening a menu', b && b.inView && b.h >= 40, JSON.stringify(b));
      check('the board did not move', await board() === b0, `${b0} -> ${await board()}`);
      check('no horizontal scroll', (await noHorizontalScroll(page)).ok);
      await snap('board');
      // a side line off the game's 20th move, then back to the end of the main line
      for (let k = 0; k < 3; k++) { await page.click('#aprev'); await sleep(350); }
      await play('e1d1'); await sleep(900);
      const side = await vars();
      check('a variation is on the board', side.includes('Kxd1'), side);
      // ---- the sheet: his side from the bottom of the board, the result from the mate
      await page.click('#arev'); await sleep(400);
      let s = await sheetState();
      check('the sheet preselects White and Won', s && s.side === 'w' && s.res === 'won' && !s.disabled, JSON.stringify(s));
      await page.click('#otbs [data-side="b"]'); check('the other side of a mate lost it', (await sheetState()).res === 'lost');
      await page.click('#otbs [data-side="w"]');
      await page.fill('#otbopp', 'Test Rival');
      const df = await dateField();
      check('the date played: today unless he says otherwise, no day to come', df[0] === 'date' && df[1] === day(Date.now()) && df[2] === df[1], JSON.stringify(df));
      await snap('sheet');
      await page.keyboard.press('Escape'); await sleep(300);
      check('Escape closes the sheet, nothing saved', !(await sheetState()) && !docs().length, docs().length);
      await page.click('#arev'); await sleep(300); await page.fill('#otbopp', 'Test Rival'); await page.click('#otbgo');
      await sleep(700);
      const route1 = await page.evaluate(() => location.hash);
      check('lands in the review', /^#game-otb\w+-full$/.test(route1), route1);
      if (await page.$('#otbwait')) await snap('waiting');
      await reviewed(); await sleep(1500);
      const acc = await page.$eval('#rv-acc', e => e.textContent.replace(/\s+/g, ' ').trim());
      check('the review shows accuracy', (acc.match(/\d+\.\d/g) || []).length === 2 && !BAD.test(acc), acc);
      let t = await text();
      check('says who and Over the board, nothing undefined', t.includes('Test Rival') && t.includes(en ? 'Over the board' : 'על לוח אמיתי') && !BAD.test(t), t.slice(0, 200));
      check('no id twice', !(await twiceIds(page)).length, await twiceIds(page));
      await snap('review'); await full('review-full');
      const rid1 = route1.slice(6, -5);
      await go('game-' + rid1, 2500); await snap('keymoments');
      t = await text(); check('the key moments page renders', t.length > 40 && !BAD.test(t), t.slice(0, 200));
      // ---- what is saved
      const d = docs()[0];
      check('one game saved, marked', docs().length === 1 && d.otb === true && d.color === 'w' && d.result === 'win' && d.opp === 'Test Rival' && !d.pending && d.tc === '' && d.url === '' && d.ev.length === d.san.length + 1,
        JSON.stringify(docs().map(x => [x.id, x.otb, x.color, x.result, x.opp, x.pending, x.ev?.length])));
      // ---- reload, the list
      await open('games', 2500);
      t = await text();
      check('after a reload it is in the Games list as Over the board', t.includes('Test Rival') && t.includes(en ? 'Over the board' : 'על לוח אמיתי') && !BAD.test(t), t.slice(0, 300));
      await snap('list');
      await open(`game-${rid1}-full`, 2500); await reviewed();
      check('after a reload the review is still there', await page.$eval('#rv-acc', e => e.textContent.replace(/\s+/g, ' ').trim()) === acc, acc);
      // ---- back to the board: his variation is as it was; then the same moves typed again: the same game
      await go('analysis', 2500);
      check('the variations on the analysis board stayed', await vars() === side, `${side} -> ${await vars()}`);
      await type(MATE);
      check('typed again: the button is there', !!(await button()));
      await page.click('#arev'); await sleep(900);
      check('typed again: opens the one there is', (await page.evaluate(() => location.hash)).startsWith('#game-' + rid1) && !(await sheetState()) && docs().length === 1, `${await page.evaluate(() => location.hash)} ${docs().length}`);
      // ---- share: names and result
      await go(`game-${rid1}-full`, 2500);
      const share = async () => {
        await barClick(page, '.topbar .shr'); await page.waitForSelector('#shsheet', { timeout: 8000 });
        await page.click('#sh-link'); await sleep(300);
        const link = await page.evaluate(() => navigator.clipboard.readText());
        const pgn = await page.evaluate(() => { document.querySelector('#sh-more').open = true; return document.querySelector('#sh-text').value; });
        const c = new Chess(); c.loadPgn(pgn);
        return { url: link, link: read(link.split('#g=')[1] || ''), h: c.getHeaders(), n: c.history().length, pgn };
      };
      let sh = await share();
      check('PGN: White is him, Black the opponent, 1-0, over the board', sh.h.White === 'test_player' && sh.h.Black === 'Test Rival' && sh.h.Result === '1-0' && sh.h.Event === 'Over the board' && sh.n === MATE.length && !BAD.test(sh.pgn) && !/Link|TimeControl|Elo/.test(sh.pgn), sh.pgn.slice(0, 250));
      check('link: the same names and result', sh.link && sh.link.white === 'test_player' && sh.link.black === 'Test Rival' && sh.link.result === '1-0' && sh.link.san.length === MATE.length, JSON.stringify(sh.link && [sh.link.white, sh.link.black, sh.link.result]));
      await snap('share');
      await page.keyboard.press('Escape'); await sleep(300);
      // ---- the second game: Black, no name, the result picked by hand
      await open('today');
      await type(QUIET);
      await barClick(page, '#aflip'); await sleep(600);
      await page.click('#arev'); await sleep(400);
      s = await sheetState();
      check('Black preselected after the flip; no result until he picks', s && s.side === 'b' && s.res === '' && s.disabled, JSON.stringify(s));
      await snap('sheet-black');
      await page.click('#otbs [data-res="draw"]');
      check('the result picked', !(await sheetState()).disabled);
      const earlier = Date.now() - 3 * 864e5;
      await page.fill('#otbdate', day(earlier));
      await page.click('#otbgo'); await sleep(500);
      const route2 = await page.evaluate(() => location.hash), rid2 = route2.slice(6, -5);
      check('the second game lands in its own review', /^#game-otb\w+-full$/.test(route2) && rid2 !== rid1, route2);
      // (a reload while it is being analysed: it is saved already, kept and finished)
      check('saved while it waits', docs().some(x => x.color === 'b' && x.otb), JSON.stringify(docs().map(x => [x.color, x.pending])));
      if (await page.$('#otbwait')) {
        await snap('waiting'); await open('games', 1500);
        check('a reload does not lose the waiting game', await until(() => docs().some(x => x.color === 'b' && !x.pending && x.ev?.length === x.san.length + 1)), JSON.stringify(docs().map(x => [x.color, x.pending, x.ev?.length])));
        await open(`game-${rid2}-full`, 2500);
      }
      await reviewed(); await sleep(1500);
      t = await text();
      check('a nameless opponent is never a blank', !BAD.test(t) && t.includes(en ? 'vs Opponent' : 'יריב'), t.slice(0, 200));
      await snap('review-black');
      const d2 = docs().find(x => x.color === 'b');
      check('saved as Black, a draw', docs().length === 2 && d2 && d2.result === 'agreed' && d2.opp === '' && !d2.pending, JSON.stringify(docs().map(x => [x.color, x.result, x.opp, x.pending])));
      check('saved with the day he picked', d2 && day(d2.end * 1000) === day(earlier), d2 && day(d2.end * 1000));
      sh = await share();
      check('PGN: the day he picked', sh.h.Date === day(earlier, '.'), sh.h.Date);
      check('PGN without a name: White and test_player, a draw', sh.h.White === 'White' && sh.h.Black === 'test_player' && sh.h.Result === '1/2-1/2', JSON.stringify(sh.h));
      check('link without a name: none in it, the same result', sh.link && sh.link.white === '' && sh.link.black === 'test_player' && sh.link.result === '1/2-1/2', JSON.stringify(sh.link && [sh.link.white, sh.link.black]));
      // (the page the link opens says White in the reader's language where no name came)
      const pub = await page.context().newPage();
      await pub.goto(sh.url); await pub.waitForSelector('bdi.gname', { timeout: 20000 });
      const names = await pub.$$eval('bdi.gname', els => els.map(e => e.textContent));
      check('the shared page: White and test_player, never a blank', names.length === 2 && names.includes('test_player') && names.includes(en ? 'White' : 'לבן') && !BAD.test(await pub.innerText('body')), JSON.stringify(names));
      await pub.screenshot({ path: join(dir, `otb-shared-${dev}.png`) });
      await pub.close();
      await page.keyboard.press('Escape'); await sleep(300);
      // ---- no site is asked about these games
      check('no request names the opponent', !asked.some(u => /rival/i.test(u)), asked.filter(u => /rival/i.test(u))[0]);
      writeFileSync(join(dir, `otb-db-${dev}.json`), JSON.stringify(db.data));
      // ---- delete, undo, delete
      await barClick(page, '#rvdel'); await sleep(400);
      check('delete asks first', !!(await page.$('#otbdel')) && docs().length === 2);
      check('delete says what goes', (await page.$eval('#otbdel', e => e.innerText)).includes(en ? 'practice cards' : 'כרטיסי התרגול'), await page.$eval('#otbdel', e => e.innerText));
      await snap('delete');
      await page.click('#otbyes'); await sleep(1500);
      check('deleted: gone from the list and the database', await page.evaluate(() => location.hash) === '#games' && docs().length === 1 && !!(await page.$('#otbgone')), `${docs().length}`);
      await snap('deleted');
      check('the deletion is in the synced settings', meta().otbDel?.[d2.id]?.off === false, JSON.stringify(meta().otbDel));
      await page.click('#otbundo'); await sleep(1500);
      check('undo brings it back', docs().length === 2 && !(await page.$('#otbgone')) && docs().some(x => x.color === 'b' && x.otb && x.ev?.length === x.san.length + 1), `${docs().length}`);
      check('Undo switches the mark off', meta().otbDel?.[d2.id]?.off === true, JSON.stringify(meta().otbDel));
      await go(`game-${rid2}-full`, 2500); await reviewed();
      await barClick(page, '#rvdel'); await sleep(400); await page.click('#otbyes'); await sleep(1500);
      await open('games', 2500);
      t = await text();
      check('deleted stays deleted after a reload', docs().length === 1 && t.includes('Test Rival') && !(await page.$('#otbgone')) && !Object.keys(db.data.reviews || {}).some(k => k === d2.id), `${docs().length}`);
      check('no page errors', !errs.list.filter(e => !/Failed to load resource|ERR_FAILED/.test(e)).length, errs.list.join(' | '));
    } catch (e) {
      check('ran to the end', false, e.message.split('\n')[0]); await snap('crash').catch(() => {});
    }
    await close(); db.close();
  }
  if (fails.length) console.log(`\notb: ${fails.length} failed\n  ${fails.join('\n  ')}`);
  return fails.length;
}
