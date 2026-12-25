// A walk's findings (2026-12-25), on a test profile (CT_BACKUP) in memory mode, with every Chess.com and Lichess request answered here:
// a game with a move that cannot be played says which move (Import, Set up position); Next opponent says no connection, no such name and a
// busy site apart; a prep with no learned line has learning as its main button and comes back to it; Today's game step has a quiet way to Learn 2.
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, alapinOn } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1200) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const BROKEN = '[Event "Live Chess"]\n[White "nobody_demo"]\n[Black "somebody_demo"]\n[Result "*"]\n[TimeControl "600"]\n\n1. e4 e5 2. Nxe5 Nc6 *';
const NAME = 'walk_demo';

export async function walkg70({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('walkg70: CT_BACKUP is not set'); return 1; }
  let fails = 0;
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  for (const lang of ['en', 'he']) {
    const dev = `phone-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const check = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).replace(/\n/g, ' | ').slice(0, 300)}`); };
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    const errs = errors(page), ign = [...opponentNames(), NAME, 'nobody_demo', 'somebody_demo', 'club najdorf'];
    let site = 404; // what Chess.com answers: a status, or 'off' (no connection)
    await page.route(/^https:\/\/(api\.chess\.com|([\w-]+\.)?lichess\.(org|ovh))\//, r => (site === 'off' ? r.abort('internetdisconnected') : r.fulfill({ status: site, headers: { 'access-control-allow-origin': '*' }, body: '{}' })));
    const english = async (what, root) => { if (en) return; const left = await visibleEnglish(page, ign, root); check(`no English: ${what}`, !left.length, left.join(' | ')); };
    const fits = async what => { const s = await noHorizontalScroll(page); check(`${what}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); };
    const text = sel => page.evaluate(q => document.querySelector(q)?.innerText.replace(/\s+/g, ' ').trim() || '', sel);
    const see = sel => page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); await alapinOn(page); errs.clear();

      /* a move that cannot be played */
      await go(page, 'import');
      await page.click('#bypaste > summary'); await page.fill('#paste', BROKEN); await page.click('#go');
      await waitFor(page, () => !!document.querySelector('#broken'), 15000);
      let t = await text('#broken');
      check('Import names the move', /2\.Nxe5/.test(t) && (!en || t === 'Move 2.Nxe5 cannot be played there.'), t || await text('#prog'));
      await english('the import message', '#prog'); await see('#broken'); await shot(page, `walkg70-import-${lang}`);
      await go(page, 'analysis', 2500); await page.click('#apos'); await page.waitForSelector('#pfen');
      await page.fill('#pfen', BROKEN); await sleep(page, 400);
      t = await text('#pmsg');
      check('Set up position names the move', /2\.Nxe5/.test(t) && (!en || t === 'Move 2.Nxe5 cannot be played there.') && await page.$eval('#pset', b => b.disabled), t);
      await english('the set up message', '#pmsg'); await see('#pmsg'); await shot(page, `walkg70-setup-${lang}`);
      await page.click('.su-top .x'); await sleep(page, 600);

      /* Next opponent: three kinds of failure */
      const fail = async (answer, user) => {
        site = answer;
        await go(page, 'scout', 700); await go(page, `scout-chesscom-${user}`, 300);
        await waitFor(page, () => !!document.querySelector('#scfail'), 20000);
        return text('#scfail');
      };
      t = await fail(404, NAME);
      check('a name Chess.com does not have', en ? t === `No Chess.com player called ${NAME}.` : /[֐-׿]/.test(t) && t.includes(NAME), t);
      await english('no such name', '#scfail'); await shot(page, `walkg70-noname-${lang}`);
      t = await fail(429, NAME + '2');
      check('a busy site', en ? t === 'Chess.com is busy. Try again later.' : /[֐-׿]/.test(t), t);
      await english('busy', '#scfail');
      await page.context().setOffline(true);
      t = await fail('off', NAME + '3');
      check('no connection', en ? t === 'No connection. Try again.' : /[֐-׿]/.test(t), t);
      await english('offline', '#scfail'); await shot(page, `walkg70-offline-${lang}`);
      await page.context().setOffline(false); site = 404;

      /* a prep with nothing learned: the main button is learning its first line */
      await page.evaluate(() => { for (const k of Object.keys(window.__ct.S.cards)) window.__ct.S.cards[k] = {}; });
      await go(page, 'scout'); await page.click('#byop > summary');
      await page.fill('#bname', 'Club Najdorf'); await page.click('#bcol [data-c="w"]'); await page.fill('#bq', 'najdorf');
      await page.waitForSelector('#bsug [data-on="Sicilian Defense: Najdorf Variation"]');
      await page.click('#bsug [data-on="Sicilian Defense: Najdorf Variation"]'); await page.click('#bgo');
      await waitFor(page, () => /^#prep-p/.test(location.hash) && !!document.querySelector('#pdrill'), 30000);
      await sleep(page, 700);
      const prep = await page.evaluate(() => location.hash);
      t = await text('#pdrill');
      check('the main button is learning the first line', en ? t === 'Learn the first line' : t === 'למד את הווריאנט הראשון', t);
      check('one main button', await page.$$eval('#view .t2main', b => b.filter(e => e.checkVisibility()).length) === 1);
      await english('the prep page', '#view'); await fits('prep page'); await see('#pdrill'); await shot(page, `walkg70-prep-${lang}`);
      await page.click('#pdrill');
      const started = await waitFor(page, () => !document.querySelector('#pdrill') && !!window.__tb, 20000);
      check('it starts a learning session, not a dead end', started, await text('#view'));
      await sleep(page, 800);
      check('the line it teaches is on his lines (his 2...d6)', /2\.Nf3 d6/.test(await text('#view')), await text('#view'));
      await sleep(page, 1200); await shot(page, `walkg70-learning-${lang}`);
      await page.click('.topbar .x');
      const back = await waitFor(page, () => !!document.querySelector('#pdrill'), 10000);
      check('the back arrow comes back to the prep', back && await page.evaluate(() => location.hash) === prep, await page.evaluate(() => location.hash));
      // to the end of the line: play the moves of the prep's lines
      const lines = await page.evaluate(() => window.__ct.prep.prep.parts.flatMap(p => p.lines.map(l => l.san)));
      const at = {}, pos = f => f.split(' ').slice(0, 3).join(' ');
      for (const sans of lines) { const c = new Chess(); for (const san of sans) { const k = pos(c.fen()), m = c.move(san); at[k] ||= { from: m.from, to: m.to }; } }
      await page.click('#pdrill');
      let done = false, moved = 0;
      for (let i = 0; i < 200 && !done; i++) {
        await sleep(page, 300);
        const s = await page.evaluate(() => ({ prep: !!document.querySelector('#pdrill'), nx: !!document.querySelector('#nx'), q: !!document.querySelector('#qopts'), qn: !!document.querySelector('#qnext'), pq: !!document.querySelector('#pq'), go2: !!document.querySelector('#go2'), fen: window.__tb && window.__tb.inputOn ? window.__tb.fen() : null }));
        if (s.prep) done = true;
        else if (s.qn) await page.click('#qnext');
        else if (s.q) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext')) break; await b.click().catch(() => {}); await sleep(page, 150); } }
        else if (s.nx) await page.click('#nx');
        else if (s.pq) await page.click('#pq');
        else if (s.go2) await page.click('#go2');
        else if (s.fen && at[pos(s.fen)]) { moved++; await page.evaluate(m => window.__tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to }), at[pos(s.fen)]); }
      }
      check('the line learned: back on the prep page', done && await page.evaluate(() => location.hash) === prep, `${moved} moves; ${await text('#view')}`);

      /* Today's game step */
      await go(page, 'today');
      await page.evaluate(() => { const S = window.__ct.S; for (const g of S.games) S.reviews[g.id] = { id: g.id, flags: {}, done: true, at: 0 }; }); // no game waits for a review
      await page.evaluate(() => { const dl = window.__ct.daily(); dl.blockSecs = { ...(dl.blockSecs || {}) }; for (const b of ['games', 'calc', 'tactics', 'openings']) dl.blockSecs[b] = 6 * 3600; });
      await go(page, 'train', 500); await go(page, 'today');
      const now = () => page.evaluate(() => [...document.querySelectorAll('.t2step.now')].map(s => s.dataset.step).join());
      const step = await now();
      t = await text('#daylater');
      check('the game step has a quiet "Learn first"', step === 'games1' && (en ? t === 'Learn first' : t === 'למד קודם') && await page.$$eval('#view .t2main', b => b.filter(e => e.checkVisibility()).length) === 1, `${step} "${t}"`);
      await english('Today', '#view .t2'); await fits('Today'); await shot(page, `walkg70-today-${lang}`);
      await page.click('#daylater'); await sleep(page, 2000);
      const h = await page.evaluate(() => location.hash);
      check('it opens a Learn 2 step', !/^#(today)?$/.test(h), h);
      await shot(page, `walkg70-later-${lang}`);
      await go(page, 'today');
      check('the game step stays open', await now() === 'games1', await now());
    } catch (e) { check('ran without crashing', false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `walkg70-crash-${lang}`).catch(() => {}); }
    // (the refused requests are the browser's own console lines)
    const other = errs.list.filter(e => !/Failed to load resource/.test(e));
    check('no console errors', !other.length, [...new Set(other)].slice(0, 3).join(' | '));
    await close();
  }
  return fails;
}
