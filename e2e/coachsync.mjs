// An unfinished game against the coach continues on another device (docs/specs/2026-12-29-coach-sync.md): two devices, a phone and a computer, of one
// account on the fake database of e2e/fakefb.mjs. The game goes on from the same move with the same clock; a page left open on it takes the moves
// made on the other device; played on in two ways offline, both are offered; ended on one, it is gone on both and is in the games list once. Then the
// same with a person's bot (Chess.com answered by e2e/persbot.mjs), with the game open on both devices and a piece picked up when the news comes.
//   CT_E2E=coachsync node e2e/run.mjs   (CT_ONLY=phone-en,phone-he,computer-en,computer-he: the device looked at)   CT_SHOTS=<dir>: screenshots
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from '../lib/chess.js';
import { launch, errors, noHorizontalScroll, twiceIds, visibleEnglish, SHOTS } from './helpers.mjs';
import { dbServer, installFake } from './fakefb.mjs';
import { mock } from './persbot.mjs';
import { USER } from '../tests/fixtures/persbot-games.mjs';

const QUIET = ['e4', 'Nf3', 'Bc4', 'd3', 'O-O', 'h3', 'a3', 'Nc3'];

export async function coachsync({ url, browser }) {
  const fails = [], dir = process.env.CT_SHOTS || SHOTS; mkdirSync(dir, { recursive: true });
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  for (const [phone, lang] of [[true, 'en'], [true, 'he'], [false, 'en'], [false, 'he']]) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const check = (name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 400)}`); return ok; };
    const db = await dbServer(0, { meta: { v: 1, ccUser: 'test_player', xp: { total: 0 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: {}, reviews: {}, deck: {} });
    const openDoc = () => JSON.parse((db.data['coach-app'] || {}).__json || '{"games":{},"done":{}}'), openGames = () => Object.values(openDoc().games);
    const until = async (ok, ms = 60000) => { for (const t = Date.now(); Date.now() - t < ms; await new Promise(r => setTimeout(r, 300))) if (await ok()) return true; return false; };
    const device = async isPhone => {
      const { page, ctx, close } = await launch({ phone: isPhone, lang, baseURL: url, browser });
      await ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
      await installFake(ctx);
      await ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
      const d = { page, close, errs: errors(page) };
      d.open = async hash => {
        await page.goto('about:blank'); await page.goto(`${url}/?fscache=1&fsurl=${encodeURIComponent(db.url)}&dev=1#${hash}`, { waitUntil: 'commit' });
        await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 60000 }); await page.waitForTimeout(1500);
      };
      d.go = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(600); const y = await page.$('#lgo'); if (y) { await y.click(); await page.waitForTimeout(900); } };
      d.fen = () => page.evaluate(() => window.__tb?.fen());
      d.turn = (not = '') => page.waitForFunction(f => window.__tb?.inputOn && window.__tb.fen() !== f && window.__tb.fen().split(' ')[1] === 'w', not, { timeout: 90000 });
      d.move = async (first = null, not = null) => { // -> the move made (`not`: one that must not be it)
        const fen = await d.fen(), c = new Chess(fen), legal = c.moves({ verbose: true }), all = legal.length > 1 ? legal.filter(x => x.san !== not) : legal;
        const m = [first, ...QUIET].map(san => all.find(x => x.san === san)).find(Boolean) || all[0];
        await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]);
        await d.turn(fen);
        return m.san;
      };
      d.mine = () => page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('ctCoach:')); return k ? Object.values(JSON.parse(localStorage.getItem(k)).games).sort((a, b) => b.at - a.at) : []; });
      d.offline = on => page.evaluate(v => { window.__fsOffline = v; if (!v) window.dispatchEvent(new Event('online')); }, on);
      d.card = () => page.evaluate(() => (document.querySelector('#openslot')?.innerText || '').replace(/\s+/g, ' ').trim());
      d.writes = () => page.evaluate(() => (window.__fsCalls || []).filter(c => /^set .*\/coach-/.test(c)).length);
      return d;
    };
    const a = await device(phone), b = await device(!phone), shot = (name, d = a) => d.page.screenshot({ path: join(dir, `coachsync-${name}-${dev}.png`) });
    try {
      // ---- begun on the other device, continued here
      await b.open('play');
      const clocks = await b.page.$$eval('.chips[data-g="clock"] [data-v]', x => x.map(y => y.dataset.v)), clock = clocks.find(v => v !== 'off');
      for (const [g, v] of [['color', 'w'], ['mode', 'exam'], ['clock', clock]]) await b.page.click(`.chips[data-g="${g}"] [data-v="${v}"]`);
      await b.page.click('#go'); await b.turn();
      for (let k = 0; k < 3; k++) await b.move();
      check('three moves made at once cost at most one write', (await b.writes()) <= 1, await b.writes());
      const left = (await b.mine())[0], fenB = await b.fen();
      await b.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      check('the page hidden: the game is in the account', await until(() => openGames().length === 1 && openGames()[0].sans.length === 6), JSON.stringify(openDoc()));
      await b.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      await a.open('play');
      check('it is offered here', await until(() => a.page.$('#resume')) && (en ? /Unfinished game You play White, 3 moves played\./i : /משחק שלא הסתיים אתה משחק בלבן/).test(await a.card()), await a.card());
      if (!en) { const w = await visibleEnglish(a.page, [], '#openslot'); check('no English left', !w.length, JSON.stringify(w)); }
      await shot('one');
      await a.page.click('#resume'); await a.turn();
      check('the same position', (await a.fen()) === fenB, `${await a.fen()} | ${fenB}`);
      const c = await a.page.evaluate(() => document.querySelector('#ckMe')?.textContent || ''), secs = (m => (m ? +m[1] * 60 + +m[2] : -1))(/(\d+):(\d\d)/.exec(c));
      check('the same clock', secs > 0 && Math.abs(secs - left.myTime / 1000) < 45, `${c} for ${left.myTime}`);
      // ---- the other page, still open on the game, takes the moves made here
      await a.move(); await a.move(); await a.go('today');
      const on = (await a.mine())[0], same = k => JSON.stringify(on[k]) === JSON.stringify(left[k]);
      check('the same settings, and what was counted before is still counted', ['gid', 'color', 'mode', 'routine', 'clock', 'strength'].every(same) && on.spent.length === 5 && left.spent.every((x, i) => JSON.stringify(on.spent[i]) === JSON.stringify(x)) && left.swings.every(x => on.swings.some(y => y.fen === x.fen && y.uci === x.uci)), JSON.stringify([left, on]).slice(0, 400));
      check('left here: the longer game is in the account', await until(() => openGames().length === 1 && openGames()[0].sans.length === 10), JSON.stringify(openGames().map(g => g.sans.length)));
      const longer = await until(async () => (await b.fen()) !== fenB && (await b.mine())[0].sans.length === 10);
      await b.turn(fenB);
      check('the open page of the other device has them, and says so', longer && (await b.page.evaluate(() => document.querySelector('#view').innerText)).includes(en ? 'The moves you played on another device are here now.' : 'המסעים ששיחקת במכשיר אחר נמצאים כאן עכשיו.'), (await b.page.evaluate(() => document.querySelector('#view').innerText)).slice(0, 400));
      await shot('news', b);
      // ---- both go on offline, in two ways
      await a.go('play'); await until(() => a.page.$('#resume')); await a.page.click('#resume'); await a.turn();
      await a.offline(true); await b.offline(true);
      // (the two ways must differ from the first move: when the coach has just given check, h4 and a4 cannot be played and both would take the same move)
      const aMove = await a.move('h4'); await b.move('a4', aMove); await b.move('b3');
      await a.offline(false); await b.offline(false); await a.go('today'); await b.go('today');
      check('played on in two ways: both are in the account', await until(() => openGames().length === 2), JSON.stringify(openGames().map(g => [g.gid, g.sans.join(' ')])));
      await a.go('play'); await a.page.waitForTimeout(1500);
      const card = await a.card(), rows = await a.page.$$eval('.heldgame', x => x.length);
      check('both are offered, with one sentence', rows === 1 && card.includes(en ? 'This game went two ways on two devices, so both are here.' : 'המשחק הזה המשיך אחרת בשני מכשירים, ולכן שניהם כאן.'), card);
      check('no sideways scroll, no id twice', (await noHorizontalScroll(a.page)).ok && !(await twiceIds(a.page)).length);
      const mains = await a.page.$$eval('#view button', x => x.filter(y => y.getClientRects().length && !y.matches('.alt, .quiet, .ghost, .linklike, .item, .x, .icon') && !y.closest('.topbar, .chips, .tmenu')).map(y => y.id));
      check('one main button', mains.join() === 'resume', mains.join());
      if (!en) { const w = await visibleEnglish(a.page, [], '#openslot'); check('no English left (two games)', !w.length, JSON.stringify(w)); }
      await shot('two');
      // ---- one of them ended here: gone there, the other stays, and the games list has it once
      const [first, second] = await a.mine();
      await a.page.click('#resume'); await a.turn(); await a.page.click('#resign'); await a.page.click('#resign'); await a.page.waitForSelector('#again', { timeout: 20000 });
      check('ended: no longer open in the account', await until(() => openGames().length === 1 && openGames()[0].gid === second.gid), JSON.stringify(openGames().map(g => g.gid)));
      check('in the games list, once', await until(() => Object.keys(db.data.games).length === 1) && Object.keys(db.data.games)[0] === 'otb-coach-' + first.gid, Object.keys(db.data.games).join());
      await b.open('play');
      check('the other device offers only the one still open', await until(async () => (await b.page.$('#resume')) && !(await b.page.$('.heldgame'))), await b.card());
      // ---- a new game there, while this one is open: nothing is dropped
      await b.page.click('#go'); await b.turn(); await b.move(); await b.go('today');
      check('a new game beside the old one: both in the account', await until(() => openGames().length === 2), openGames().length);
      await a.page.click('#again'); await a.page.waitForTimeout(1500);
      check('two different games: both offered, without the two-ways sentence', (await a.page.$$('.heldgame')).length === 1 && !(await a.page.$('#twoways')), await a.card());
      await a.page.click('[data-drop="1"]'); await a.page.waitForTimeout(500);
      check('Discard drops that one', !(await a.page.$('.heldgame')) && !!(await a.page.$('#resume')) && await until(() => openGames().length === 1), await a.card());
      // ---- a person's bot: begun there, continued here
      const bots = () => openGames().filter(g => g.who), him = async d => { await d.go('person'); await d.page.fill('#pbu', USER); await d.page.click('#pbgo'); await d.page.waitForSelector('#pbplay', { timeout: 60000 }); await d.page.waitForTimeout(800); };
      await mock(a.page, []); await mock(b.page, []);
      await b.open('today');
      check('a start with nothing to send does not touch the unfinished games in the account', !(await b.page.evaluate(() => window.__fsCalls.filter(c => /coach-/.test(c)))).length, JSON.stringify(await b.page.evaluate(() => window.__fsCalls.filter(c => /coach-/.test(c)))));
      await him(b); await b.page.click('.chips[data-g="color"] [data-v="w"]'); await b.page.click('.chips[data-g="mode"] [data-v="exam"]'); await b.page.click('#pbplay'); await b.turn();
      for (const m of ['e4', 'd4', 'Nc3']) await b.move(m);
      const fenBot = await b.fen(); await b.go('today');
      check('bot: left there, the game is in the account', await until(() => bots().length === 1 && bots()[0].sans.length === 6), JSON.stringify(openGames().map(g => [g.who, g.sans.length])));
      await a.open('today'); await him(a);
      const held = await until(() => a.page.$('#pbcont')) && (await a.page.innerText('#pbheld')).replace(/\s+/g, ' ');
      check('bot: it is offered here', !!held && (en ? /3 moves/i : /[\u0590-\u05ff]/).test(held), held);
      if (!en) { const w = await visibleEnglish(a.page, [], '#pbopen'); check('no English left (bot)', !w.length, JSON.stringify(w)); }
      await shot('bot');
      await a.page.click('#pbcont'); await a.turn();
      check('bot: the same position', (await a.fen()) === fenBot, `${await a.fen()} | ${fenBot}`);
      await a.move('Nxe4');
      check('bot: he still answers from his book', bots()[0].bot && (await a.mine()).find(g => g.who).sans[7] === 'Bf5', JSON.stringify((await a.mine()).find(g => g.who)).slice(0, 300));
      // ---- the bot's game open on both devices: a move here while a piece is picked up there
      await a.go('today'); await until(() => bots()[0].sans.length === 8);
      for (const d of [a, b]) { await d.go('today'); await him(d); await until(() => d.page.$('#pbcont')); await d.page.click('#pbcont'); await d.turn(); }
      const fen8 = await b.fen(); await b.page.click('[data-square="g1"]', { force: true }); await b.page.waitForTimeout(400);
      check('bot: both pages show the same position', fen8 === await a.fen(), fen8);
      await b.page.evaluate(() => { window.__jumps = []; let last = window.__tb.fen(); window.__seen = setInterval(() => { const f = window.__tb?.fen(); if (f && f !== last) { window.__jumps.push(f); last = f; } }, 20); });
      await a.move('Ng3'); await a.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      await until(() => bots()[0].sans.length === 10); await b.turn(fen8);
      const now = await a.fen(), jumps = await b.page.evaluate(() => { clearInterval(window.__seen); return window.__jumps; });
      check('bot: the other page is where this one is', (await b.fen()) === now, `${await b.fen()} | ${now}`);
      console.log(`     ${dev} positions the other board went through: ${jumps.length}`);
      await shot('bot-news', b);
      await b.move('Nf3');
      check('bot: a move after the news goes on with the one game', (await b.mine()).filter(g => g.who).map(g => g.sans.length).join() === '12', JSON.stringify((await b.mine()).map(g => [g.gid, g.sans.length])));
      await b.page.click('#resign'); await b.page.click('#resign'); await b.page.waitForSelector('#again', { timeout: 20000 });
      check('bot: ended there, it is open nowhere and once in the games list', await until(() => !bots().length && Object.values(db.data.games).length === 2), JSON.stringify([bots().length, Object.keys(db.data.games)]));
      await a.go('today'); await him(a);
      check('bot: not offered here any more', !(await a.page.$('#pbcont')) && !bots().length, bots().length);
      const errs = [...a.errs.list, ...b.errs.list].filter(e => !/Failed to load resource|ERR_FAILED/.test(e));
      check('no page errors', !errs.length, errs.join(' | '));
    } catch (e) { check('ran to the end', false, e.message.split('\n')[0]); await shot('crash-a').catch(() => {}); await shot('crash-b', b).catch(() => {}); }
    await a.close(); await b.close(); db.close();
  }
  if (fails.length) console.log(`\ncoachsync: ${fails.length} failed\n  ${fails.join('\n  ')}`);
  return fails.length;
}
