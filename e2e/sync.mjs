// Games that arrive by themselves (docs/specs/2026-12-16-game-review.md, lane S, e2e test 9): chess.com is mocked by request interception.
// A mocked month with one new game shows the pill on Today, analyses while Today is open, a timed drill opened meanwhile holds the background
// work and a screen search is answered first, a reload at about half resumes (the saved pending game goes back in through a backup file, as the
// memory store does not outlive a reload), the pill ends "ready" and opens the game. Needs CT_BACKUP. Shots: sync-pill, sync-ready (-phone / -computer, -he).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/sync.mjs      (CT_ONLY=phone-en,computer-he picks variants)
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const pad = n => String(n).padStart(2, '0');
// a game of the backup as the PGN chess.com would send it
function pgnOf(g, { id, user, end }) {
  const d = new Date(end * 1000), me = g.color === 'w';
  const moves = g.san.map((s, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + s).join(' ');
  return `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}"]\n[White "${me ? user : g.opp}"]\n[Black "${me ? g.opp : user}"]\n[Result "${g.result === 'win' ? (me ? '1-0' : '0-1') : g.result === 'loss' ? (me ? '0-1' : '1-0') : '1/2-1/2'}"]\n[WhiteElo "1500"]\n[BlackElo "1500"]\n[TimeControl "900+10"]\n[EndDate "${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}"]\n[EndTime "${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}"]\n[Link "https://www.chess.com/game/live/${id}"]\n\n${moves} ${g.result === 'win' ? (me ? '1-0' : '0-1') : g.result === 'loss' ? (me ? '0-1' : '1-0') : '1/2-1/2'}\n`;
}

export async function sync({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('sync: CT_BACKUP not set or not found, skipped'); return 0; }
  const failures = [], rows = [], englishLeft = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const data = JSON.parse(readFileSync(backup, 'utf8')), user = data.meta.ccUser;
  const ign = [...opponentNames(), ...data.games.map(g => String(g.opp).toLowerCase())];
  const tpl = data.games.find(g => g.san.length >= 26 && g.san.length <= 40 && g.color === 'w') || data.games.find(g => g.san.length >= 26 && g.san.length <= 40);
  const known = data.games.find(g => g !== tpl && g.url && g.url.split('/').pop() === g.id); // (an older game's id is not always its link's)
  const NEWID = '9900112233', OPP = 'sync_opp_e2e', plies = tpl.san.length;
  const now = Math.round(Date.now() / 1000);
  const month = pgnOf(known, { id: known.id, user, end: known.end }) + '\n' + pgnOf({ ...tpl, opp: OPP }, { id: NEWID, user, end: now - 60 });
  const dir = mkdtempSync(join(tmpdir(), 'ctsync-'));
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page), sfx = (phone ? 'phone' : 'computer') + (lang === 'he' ? '-he' : ''), t0 = Date.now(), tag = s => `${name}: ${s}`;
    const row = { variant: name }; let hits = 0;
    await page.route('https://api.chess.com/**', r => { hits++; r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: month }); });
    const scroll = async where => { if (phone) { const s = await noHorizontalScroll(page); check(s.ok, tag(`horizontal scroll at ${where}: ${s.scrollWidth}>${s.clientWidth}`)); } };
    const he = async where => { if (lang === 'he') for (const s of await visibleEnglish(page, [...ign, OPP.toLowerCase()])) englishLeft.push(`${name} ${where}: ${s}`); };
    const boot = async file => {
      await page.goto(`${url}/?dev&sync#today`);
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      await sleep(600); await loadBackup(page, file);
    };
    const prog = () => page.evaluate(() => { const Y = __ct.S.sync; return { pct: Y.pct, cur: Y.cur && Y.cur.id, q: __ct.S.queue.length, evs: __ct.S.queue[0] ? __ct.S.queue[0].ev.length : null, games: __ct.S.games.length, err: Y.err }; });
    try {
      await boot(backup);
      const games0 = await page.evaluate(() => __ct.S.games.length);
      check(await waitFor(page, () => !!document.querySelector('#syncslot .syncpill.busy'), 30000), tag('the pill appears on Today'));
      check(hits >= 1, tag('chess.com was asked'));
      const pill = await page.evaluate(() => document.querySelector('#syncslot')?.innerText || '');
      check(lang === 'he' ? /מנתח את המשחק שלך נגד/.test(pill) : /Analysing your game vs/.test(pill), tag('the pill says what it is doing: ' + pill.replace(/\n/g, ' ')));
      check(pill.includes('sync_opp_e2e') && /\d+%/.test(pill), tag('the pill names the opponent and shows a percentage: ' + JSON.stringify(pill)));
      let p0 = await prog();
      check(p0.q === 1 && p0.games === games0, tag(`one game queued, none added yet: ${JSON.stringify(p0)}`));
      await he('Today with the pill'); await scroll('Today with the pill');
      await shot(page, `sync-pill-${sfx}`);
      // it analyses while Today stays open
      check(await waitFor(page, () => (__ct.S.queue[0]?.ev.length || 0) >= 6, 40000), tag('the analysis moves on while Today is open: ' + JSON.stringify(await prog())));
      const live = await page.evaluate(() => /\d+%/.exec(document.querySelector('#syncslot .pct')?.textContent || '')?.[0]);
      check(!!live, tag('the percentage is live: ' + live));
      // the pending game is saved, and stays out of the export and the list
      check(await waitFor(page, () => !!__ct.peekSaved('games', '9900112233'), 40000), tag('the game is saved as it goes'));
      const exp = await page.evaluate(() => __ct.S.games.some(g => g.id === '9900112233') || __ct.S.imported.has('9900112233'));
      check(!exp, tag('the pending game is not in the games list'));

      /* a drill opened meanwhile: the timed route holds the background work, and a screen search is answered first */
      await go(page, 'rush', 1200);
      const held = await page.evaluate(async () => (await import('/js/engine.js')).holds());
      check(held === 1, tag('a timed drill holds the engine (holds=' + held + ')'));
      const ans = await page.evaluate(async () => {
        const E = await import('/js/engine.js'), t = performance.now();
        const r = await E.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { nodes: 100000, multipv: 1 });
        return { ms: Math.round(performance.now() - t), n: r.l.length, w: E.waiting() };
      });
      check(ans.n === 1 && ans.ms < 8000, tag(`a screen search is answered first: ${JSON.stringify(ans)}`));
      await go(page, 'today', 900);
      check(await page.evaluate(async () => (await import('/js/engine.js')).holds()) === 0, tag('leaving the drill lets the engine go on'));
      const before = (await prog()).evs;
      // (a screen search with the analysis running) then the analysis still goes on
      const mid = await page.evaluate(async () => {
        const E = await import('/js/engine.js'), t = performance.now();
        const a = await E.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { nodes: 100000, multipv: 1 });
        return { ms: Math.round(performance.now() - t), n: a.l.length };
      });
      check(mid.n === 1 && mid.ms < 8000, tag('a search while the analysis runs is answered at once: ' + JSON.stringify(mid)));
      check(await waitFor(page, b => (__ct.S.queue[0]?.ev.length || 0) > b || !__ct.S.queue.length, 30000, before), tag('and the analysis goes on afterwards'));

      /* a reload at about half: the saved game resumes where it was saved */
      const half = Math.ceil((plies + 1) / 2);
      check(await waitFor(page, h => (__ct.peekSaved('games', '9900112233')?.ev.length || 0) >= h, 90000, half), tag('the saved copy reaches about half'));
      const saved = await page.evaluate(() => __ct.peekSaved('games', '9900112233'));
      check(saved && saved.pending === true && saved.ev.length >= half && saved.ev.length <= plies, tag(`saved at ${saved && saved.ev.length} of ${plies + 1} positions, pending`));
      const file = join(dir, `${name}.json`);
      writeFileSync(file, JSON.stringify({ ...data, games: [...data.games, saved] }));
      await page.reload();
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      await sleep(600); await loadBackup(page, file);
      const back = await page.evaluate(() => ({ n: __ct.S.queue.length, evs: __ct.S.queue[0]?.ev.length ?? -1, inList: __ct.S.games.some(g => g.id === '9900112233') }));
      check(back.n === 1 && back.evs >= saved.ev.length && !back.inList, tag(`after the reload the game is back in the queue with its analysis: ${JSON.stringify(back)}`));
      const same = await page.evaluate(s => JSON.stringify(__ct.S.queue[0].ev.slice(0, s.ev.length)) === JSON.stringify(s.ev), saved);
      check(same, tag('the positions already analysed were not done again'));
      check(await waitFor(page, () => !!document.querySelector('#syncslot .syncpill.busy'), 20000), tag('the pill is back after the reload'));

      /* done: ready, the list updates, the pill opens its game */
      check(await waitFor(page, () => !!document.querySelector('#syncslot #syncready'), 240000), tag('the pill ends "ready"'));
      const rt = await page.evaluate(() => document.querySelector('#syncslot')?.innerText || '');
      check(lang === 'he' ? /המשחק שלך נגד[^]*מוכן/.test(rt) : /Your game vs[^]*is ready/.test(rt), tag('ready text: ' + rt.replace(/\n/g, ' ')));
      await he('Today with the ready pill'); await scroll('Today with the ready pill');
      await shot(page, `sync-ready-${sfx}`);
      const end = await page.evaluate(() => { const g = __ct.S.byId['9900112233']; const sv = __ct.peekSaved('games', '9900112233'); return { inList: !!g, evs: g && g.ev.length, labelled: !!(__ct.S.labels['9900112233'] || {}).opp, savedPending: sv && sv.pending, q: __ct.S.queue.length, games: __ct.S.games.length, opp: __ct.S.games.filter(g => g.opp === 'sync_opp_e2e').map(g => g.id + ':' + g.ev.length), ready: __ct.S.sync.ready, syncOn: location.search }; });
      check(end.inList && end.evs === plies + 1 && end.labelled && !end.savedPending && end.q === 0, tag('the game joined the list, fully analysed, saved without pending: ' + JSON.stringify(end)));
      check(end.games === games0 + 1, tag(`exactly one game was added (${games0} -> ${end.games})`));
      check(await waitFor(page, () => !!window.__ct.skillFacts()['9900112233'] && !!(window.__ct.peekSaved('games', '9900112233') || {}).skf, 60000), tag('its skill facts are made and stored with it (js/skills.js)'));
      await go(page, 'games', 1000); await he('Games'); await scroll('Games');
      check(await page.evaluate(() => !!document.querySelector('a[href^="#game-"][href*="9900112233"]')), tag('the Games list has the new game'));
      await go(page, 'today', 900);
      await page.click('#syncready'); await sleep(1500);
      check(await page.evaluate(() => /^#game-9900112233$/.test(location.hash)), tag('tapping the pill opens the game'));
      check(await page.evaluate(() => (document.querySelector('#view')?.innerText || '').length > 200), tag('the game screen has content'));
      await go(page, 'today', 900);
      check(await page.evaluate(() => !document.querySelector('#syncready')), tag('the pill is gone once it was used'));
      // Import: the new button text, and a second month fetch finds nothing new
      await go(page, 'import', 900); await he('Import'); await scroll('Import');
      const btn = await page.evaluate(() => document.querySelector('#fetchcc')?.innerText);
      check(lang === 'he' ? /בדוק/.test(btn) : btn === 'Check for new games', tag('the Import button reads ' + btn));
      await page.click('#fetchcc'); await sleep(1500);
      const imp = await page.evaluate(() => document.querySelector('#prog')?.innerText || '');
      check(/already in your games/i.test(imp) || /כבר/.test(imp), tag('Import finds nothing new: ' + imp.slice(0, 80)));
      check(errs.list.length === 0, tag('console errors: ' + [...new Set(errs.list)].slice(0, 4).join(' | ')));
      row.seconds = Math.round((Date.now() - t0) / 1000);
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 3).join(' / '))); try { await shot(page, `sync-crash-${name}`); } catch (e2) { /* none */ } }
    await close();
    rows.push(row);
  }
  const uniq = [...new Set(englishLeft)];
  check(uniq.length === 0, `English left in the Hebrew sweep (${uniq.length}): ` + uniq.slice(0, 12).join(' || '));
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('sync: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await sync({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
