// Prep for an opponent (docs/specs/2026-12-18-prep.md), with the private backup (CT_BACKUP) in memory mode. Chess.com and Lichess are mocked by
// route interception with the fixture user of tests/fixtures/prep-games.json (20 games of his as Black against 1.e4 c5 2.c3, 3 as White).
// phone-en runs every flow; phone-he the screens and the no-English checks; computer-en the Lichess path, the lines and Today.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/run.mjs   with CT_E2E=prep   (CT_ONLY=phone-en picks devices)
// Shots: e2e/shots/prep-lines-phone, prep-lines-phone-he, prep-today-phone, prep-spar-phone, prep-byopening-phone, prep-byopening-phone-he,
// prep-lines-computer.
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, alapinOn } from './helpers.mjs';

const FIX = JSON.parse(readFileSync(new URL('../tests/fixtures/prep-games.json', import.meta.url), 'utf8'));
export const USER = FIX.user;
const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (!m) return 'illegal';
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);
const uciOf = (fen, san) => { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion || ''); };
const tap = async (page, sel, phone) => { await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(page, 200); if (phone) await page.tap(sel); else await page.click(sel); };
const dayPlus = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const HE = /[֐-׿]/;

// the fixture user's games, as Chess.com and Lichess send them
const resOf = (score, me) => (score === 1 ? (me ? 'win' : 'resigned') : score === 0.5 ? 'agreed' : (me ? 'resigned' : 'win'));
function chessComMonth() {
  return { games: FIX.games.map((g, i) => {
    const c = new Chess(); for (const m of g.san) c.move(m);
    const w = g.color === 'w', moves = c.pgn().split('\n').filter(l => l && !l.startsWith('[')).join(' ');
    const pgn = `[Event "Live Chess"]\n[White "${w ? USER : 'opp' + i}"]\n[Black "${w ? 'opp' + i : USER}"]\n\n${moves} *`;
    return { rules: 'chess', time_class: g.speed, end_time: g.end, url: 'https://www.chess.com/game/live/' + (1000 + i), pgn,
      white: { username: w ? USER : 'opp' + i, rating: w ? g.hisElo : g.oppElo, result: resOf(g.score, w) }, black: { username: w ? 'opp' + i : USER, rating: w ? g.oppElo : g.hisElo, result: resOf(g.score, !w) } };
  }) };
}
function lichessNd() {
  return FIX.games.map((g, i) => {
    const w = g.color === 'w', me = { user: { id: USER, name: USER }, rating: g.hisElo }, opp = { user: { id: 'opp' + i, name: 'opp' + i }, rating: g.oppElo };
    return JSON.stringify({ id: 'g' + i, variant: 'standard', speed: g.speed, status: g.score === 0.5 ? 'draw' : 'resign', ...(g.score === 0.5 ? {} : { winner: (g.score === 1) === w ? 'white' : 'black' }),
      players: { white: w ? me : opp, black: w ? opp : me }, moves: g.san.join(' '), lastMoveAt: g.end * 1000, createdAt: g.end * 1000 });
  }).join('\n') + '\n';
}
export async function mock(page, hits) {
  const H = { 'access-control-allow-origin': '*' };
  await page.route('https://api.chess.com/**', r => {
    const u = r.request().url(); hits.push(u);
    if (/\/games\/archives$/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ archives: [`https://api.chess.com/pub/player/${USER}/games/2026/12`] }) });
    if (/\/games\/2026\/12$/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(chessComMonth()) });
    return r.fulfill({ status: 404, headers: H, body: '{}' });
  });
  await page.route('https://lichess.org/api/**', r => { hits.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/x-ndjson', headers: H, body: lichessNd() }); });
}

export async function prep({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('prep: CT_BACKUP is not set'); return 1; }
  const fails = [];
  const check = (dev, name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).replace(/\n/g, ' | ').slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).replace(/\n/g, ' | ').slice(0, 240)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const ign = [...opponentNames(), USER.toLowerCase()];
  const noEnglish = async (dev, where, page, root = 'body') => { const e = await visibleEnglish(page, ign, root); check(dev, `no English: ${where}`, e.length === 0, e.join(' | ')); };
  const session = async ({ phone, lang }, body) => {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (only && !only.includes(dev)) return;
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page), hits = [];
    try { await mock(page, hits); await openApp(page, 'today'); await loadBackup(page, backup); await alapinOn(page); errs.clear(); await body(page, dev, phone, lang === 'en', hits); }
    catch (e) { check(dev, 'ran without crashing', false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `prep-crash-${dev}`).catch(() => {}); }
    check(dev, 'no console errors', errs.list.length === 0, [...new Set(errs.list)].slice(0, 3).join(' | '));
    await close();
  };
  // scout -> Prep for him (White, a date): the prep page
  const fromScout = async (page, dev, phone, { site = 'chesscom', date = dayPlus(3) } = {}) => {
    await go(page, `scout-${site}-${USER}`, 500);
    const ok = await waitFor(page, () => !!document.querySelector('#prepfor [data-pc="w"]'), 30000);
    check(dev, 'scout: the result has Prep for him with I\'m White / I\'m Black / Both and a date', ok && (await page.$$('#prepfor [data-pc]')).length === 3 && !!(await page.$('#prepfor #pdate')));
    if (!ok) throw new Error('no Prep for him card');
    await page.fill('#pdate', date);
    await tap(page, '#prepfor [data-pc="w"]', phone);
    const opened = await waitFor(page, () => /^#prep-p/.test(location.hash) && !!document.querySelector('.prepline'), 30000);
    check(dev, 'Prep for him (White) opens the prep page', opened, await page.evaluate(() => location.hash));
    await sleep(page, 800);
    return page.evaluate(() => window.__ct.prep.id);
  };
  const linesCheck = async (page, dev, en, phone) => {
    // the lines after the third are behind a closed row: open it, as he would, to read them all
    if (await page.$('.plines:not([open]) > summary')) { await tap(page, '.plines > summary', phone); await sleep(page, 300); }
    const L = await page.evaluate(() => ({ rows: [...document.querySelectorAll('.prepline')].map(b => ({ moves: b.querySelector('.pl-moves').textContent, tag: b.querySelector('.tag').textContent.trim(), text: b.innerText })),
      lines: window.__ct.prep.prep.parts[0].lines.map(x => ({ san: x.san.join(' '), p: x.p })) }));
    check(dev, 'predicted lines: 3 to 6 rows, each with its probability', L.rows.length >= 3 && L.rows.length <= 6 && L.rows.every(r => /^\d+%$/.test(r.tag)), JSON.stringify(L.rows.map(r => r.tag)));
    check(dev, 'the top line is his most frequent one: 1.e4 c5 2.c3 d5 … 6.Be2 e6, 30%', /^1\.e4 c5 2\.c3 d5 3\.exd5 Qxd5 4\.d4 Nf6 5\.Nf3 Bg4 6\.Be2 e6/.test(L.rows[0].moves) && L.rows[0].tag === '30%', L.rows[0].moves + ' ' + L.rows[0].tag);
    check(dev, 'each line shows his games there and the readiness', L.rows.every(r => (en ? /Readiness \d+% · \d+ of \d+ moves? known/ : /מוכנות/).test(r.text)) && (en ? /6 of his games got here|His games stop at 10\.Nc3: 6 games, he scored 75%/.test(L.rows[0].text) : HE.test(L.rows[0].text)), L.rows[0].text);
    const ready = await page.evaluate(() => window.__ct.prep.ready.all);
    check(dev, 'readiness from the backup\'s cards (some of the Alapin lines are learned)', ready.total > 10 && ready.known > 0, JSON.stringify(ready));
    // the moves of his that are not in the tree sit behind one closed row
    check(dev, 'the gaps are behind one closed row', await page.evaluate(() => { const d = document.querySelector('.pgaps'); return !!d && !d.open; }));
    await tap(page, '.pgaps > summary', phone); await sleep(page, 300);
    const gap = await page.evaluate(() => [...document.querySelectorAll('.prepgap')].map(g => g.innerText));
    check(dev, 'a gap row: 2...a6, not in the tree', gap.some(t => (en ? /He plays 2\.\.\.a6 in 10% of games: not in your tree/ : /2\.\.\.a6/).test(t)), gap.join(' | '));
    check(dev, 'the gap offers Add to my surprises and Open on the board', (await page.$$('[data-gsur]')).length >= 1 && (await page.$$('[data-gan]')).length >= 1);
  };

  // the drill's second look at a missed card, with no engine: the move shown there was not "answered right"
  const drillShown = async (page, dev, phone, en, pid) => {
    await go(page, 'today', 800); await go(page, 'prep-' + pid, 1500);
    await page.evaluate(() => { window.__ct.PREF.leadin = 'auto'; });
    await tap(page, '#pdrill', phone);
    await waitFor(page, () => !!(window.__ct.run && window.__tb && window.__tb.inputOn), 30000);
    let missed = false, shown = false;
    for (let guard = 0; guard < 600; guard++) {
      const s = await page.evaluate(() => {
        if (document.querySelector('#pspar2')) return { end: true };
        if (document.querySelector('#act #nx')) return { nx: true };
        const r = window.__ct.run; if (!r || !window.__tb || !window.__tb.inputOn || document.querySelector('#checkshow')) return {};
        return { san: r.moves[r.k()], fen: window.__tb.fen(), redo: r.sess.redo };
      });
      if (s.end) break;
      if (s.nx) { await page.click('#act #nx'); await sleep(page, 500); continue; }
      if (!s.san) { await sleep(page, 200); continue; }
      if (!missed && await page.$('#hint')) { await page.click('#hint'); missed = true; await sleep(page, 300); continue; } // the first card: a miss, so it is asked again
      if (s.redo && !shown) {
        await page.evaluate(() => { window.__ct.retrySearch = async () => { throw new Error('dead'); }; });
        const tries = new Chess(s.fen).moves({ verbose: true }).filter(m => m.san !== s.san && !m.captured && !/[+#]/.test(m.san)).sort((a, b) => (a.san < b.san ? -1 : 1));
        for (const m of tries.slice(0, 6)) {
          await playUci(page, uciOf(s.fen, m.san));
          if (await waitFor(page, () => !!document.querySelector('#checkshow'), 5000)) { await page.click('#checkshow'); shown = true; await sleep(page, 900); break; }
          await waitFor(page, () => window.__tb.inputOn, 5000);
        }
        if (!shown) break;
        continue;
      }
      await playUci(page, uciOf(s.fen, s.san)); await sleep(page, 500);
    }
    await sleep(page, 600);
    const end = await page.evaluate(() => document.querySelector('#view').innerText);
    check(dev, 'drill: a move shown in the second look, and the end does not say every move was answered', shown && (en ? /a move was shown before yours could be checked/.test(end) && !/answered right today/.test(end) : /מסע הוצג לפני/.test(end) && !/נענה נכון היום/.test(end)), `shown=${shown} ${end}`);
    if (!en) await noEnglish(dev, 'the drill end with a move shown', page, '#view');
    await shot(page, `prep-drill-shown-${dev}`);
  };

  /* ---------- phone, English: every flow ---------- */
  await session({ phone: true, lang: 'en' }, async (page, dev, phone, en, hits) => {
    const id = await fromScout(page, dev, phone);
    check(dev, 'network: only scout\'s two Chess.com requests', hits.length === 2 && hits.every(u => u.startsWith('https://api.chess.com/pub/player/' + USER)), hits.join(' '));
    await linesCheck(page, dev, en, phone);
    const s1 =await noHorizontalScroll(page); check(dev, 'prep page: no sideways scroll', s1.ok, `${s1.scrollWidth}>${s1.clientWidth}`);
    await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, 'prep-lines-phone');
    // a gap into the surprises
    const sur0 = await page.evaluate(() => Object.values(window.__ct.S.deck).filter(x => x.kind === 'sur').length);
    const ga6 = await page.evaluate(() => [...document.querySelectorAll('.prepgap')].find(g => /2\.\.\.a6/.test(g.innerText))?.dataset.gap);
    await tap(page, `[data-gsur="${ga6}"]`, phone); await sleep(page, 300);
    const sur = await page.evaluate(() => Object.values(window.__ct.S.deck).filter(x => x.kind === 'sur'));
    check(dev, 'Add to my surprises makes an Opening surprises item for his move', sur.length === sur0 + 1 && sur.some(x => x.his === '2...a6' && x.opp === 'prepfix' && x.prep), JSON.stringify(sur.slice(-1)));
    // about one phone screen (it was 1.89 at 390x844): three lines, the others and the rest behind closed rows, nothing out of reach
    const fold = () => page.evaluate(() => ({ screens: +(document.documentElement.scrollHeight / innerHeight).toFixed(2), all: document.querySelectorAll('.prepline').length,
      seen: [...document.querySelectorAll('.prepline')].filter(b => b.checkVisibility()).length, more: document.querySelector('.plines > summary')?.textContent || '', main: [...document.querySelectorAll('#view .t2main')].filter(b => b.checkVisibility()).length }));
    await page.evaluate(() => { for (const d of document.querySelectorAll('#view details')) d.open = false; window.scrollTo(0, 0); });
    const f0 = await fold();
    check(dev, 'prep page: about one screen, with one main button', f0.screens <= 1.2 && f0.main === 1, JSON.stringify(f0));
    const want = await page.evaluate(() => (document.querySelector('#habit, #preptree') ? 2 : 3));
    check(dev, 'prep page: the likeliest lines show, the others are behind "N more lines"', f0.seen === Math.min(want, f0.all) && (f0.all <= want || f0.more === `${f0.all - want} more line${f0.all - want === 1 ? '' : 's'}`), JSON.stringify(f0));
    if (f0.all > want) { await tap(page, '.plines > summary', phone); await sleep(page, 300); const f1 = await fold(); check(dev, 'prep page: the row opens all his lines', f1.seen === f1.all, JSON.stringify(f1)); }
    await tap(page, '#opmore > summary', phone); await sleep(page, 300);
    check(dev, 'prep page: More keeps the spar choice, the date, Scout him again and Delete', await page.evaluate(() => ['#pdate2', '#prescout', '#pdel'].every(q => document.querySelector(q)?.checkVisibility())));
    await page.evaluate(() => { for (const d of document.querySelectorAll('#view details')) d.open = false; window.scrollTo(0, 0); });
    await shot(page, 'prep-fold-phone');
    // a scout again within 24 h: no request
    hits.length = 0; await go(page, `scout-chesscom-${USER}`, 2500);
    check(dev, 'a scout within 24 h is served from the kept games (no request)', hits.length === 0 && !!(await page.$('#prepfor')), hits.join(' '));

    // Openings: the dated prep (it moved there from Today)
    await go(page, 'openings', 2500);
    const t = await page.evaluate(() => document.querySelector('.prept')?.innerText || '');
    check(dev, 'Openings: a row "Prep for prepfix: N lines, readiness R%" with the days left', /Prep for\s+prepfix/.test(t) && /\d+ lines · readiness \d+%/.test(t) && /The game is in 3 days/.test(t), t);
    await page.evaluate(() => document.querySelector('.prept').scrollIntoView({ block: 'center' })); await sleep(page, 300);
    await shot(page, 'prep-today-phone');

    // Drill: only these lines' cards (the row opens the prep's page, where Drill and Spar are)
    await tap(page, '.prept', phone);
    await waitFor(page, () => !!document.querySelector('#pdrill'), 10000);
    check(dev, 'the row opens the prep page, with Drill and Spar', !!(await page.$('#pdrill')) && !!(await page.$('#pspar')));
    await tap(page, '#pdrill', phone);
    const started = await waitFor(page, () => !!(window.__ct.run && window.__tb && window.__tb.inputOn), 20000);
    check(dev, 'Drill starts a card session', started);
    const d0 = await page.evaluate(() => ({ ids: window.__ct.prepDrill.ids, cnt: document.querySelector('.topbar .cnt')?.textContent || '' }));
    check(dev, 'Drill: the session has exactly the known cards of these lines', d0.ids.length > 3 && d0.cnt === `1 / ${d0.ids.length}`, `${d0.cnt} vs ${d0.ids.length}`);
    // answer 4 asks right (a card with a game note waits on Continue)
    for (let guard = 0, n = 0; guard < 120 && n < 4; guard++) {
      const st = await page.evaluate(() => { const r = window.__ct.run, nx = !!document.querySelector('#act #nx'); if (nx || !r || !window.__tb || !window.__tb.inputOn) return { nx, wait: true }; const T = window.__ct.TREES[r.tree], id = r.id(); return { id, san: window.__ct.regOf(T).cards.get(id).san, fen: window.__tb.fen() }; });
      if (st.nx) { await page.click('#act #nx'); await sleep(page, 500); continue; }
      if (st.wait) { await sleep(page, 250); continue; }
      await playUci(page, uciOf(st.fen, st.san)); n++; await sleep(page, 600);
    }
    const d1 = await page.evaluate(() => { const asked = window.__ct.prepDrill.asked, ids = new Set(window.__ct.prepDrill.ids), T = window.__ct.TREES; const cards = Object.assign({}, ...Object.keys(T).map(k => window.__ct.S.cards[k] || {})); return { asked, inside: asked.every(id => ids.has(id)), graded: asked.filter(id => cards[id] && cards[id].last && window.__ct.localDate(cards[id].last) === window.__ct.localDate()).length }; });
    check(dev, 'Drill asks only those lines\' cards', d1.asked.length >= 3 && d1.inside, JSON.stringify(d1));
    check(dev, 'Drill: a right answer is a normal review (the card was reviewed today)', d1.graded >= 3, JSON.stringify(d1));
    // a second drill today: the cards reviewed today are asked again, say so, and are not graded twice. (The drill now starts on the prep
    // page, at its address: the back button of the drill is the way back to the page.)
    await tap(page, '.topbar .x', phone);
    await waitFor(page, () => !!document.querySelector('#pdrill'), 10000);
    check(dev, 'back from the drill: the prep page', !!(await page.$('#pdrill')));
    await tap(page, '#pdrill', phone);
    await waitFor(page, () => !!(window.__ct.run && window.__tb && window.__tb.inputOn), 20000);
    const again = await page.evaluate(() => ({ id: window.__ct.run.id(), note: document.querySelector('#asknote')?.textContent || '' }));
    const was = d1.asked.includes(again.id);
    check(dev, 'Drill again: a card reviewed today says "Already reviewed today" in small print', !was || /^Already reviewed today/.test(again.note), JSON.stringify(again));
    if (was) {
      const st = await page.evaluate(() => { const r = window.__ct.run, T = window.__ct.TREES[r.tree], id = r.id(); return { san: window.__ct.regOf(T).cards.get(id).san, fen: window.__tb.fen(), tree: r.tree, card: JSON.stringify(window.__ct.cardsOf(T)[id]) }; });
      await playUci(page, uciOf(st.fen, st.san)); await sleep(page, 700);
      const after = await page.evaluate(([tk, cid]) => JSON.stringify(window.__ct.cardsOf(window.__ct.TREES[tk])[cid]), [st.tree, again.id]);
      check(dev, 'Drill again: that card is not graded a second time', after === st.card, `${st.card} -> ${after}`);
    }

    // Spar: his fixture move at his turn (the drill ran on the prep page's own address: leave it first)
    await go(page, 'today', 1200);
    await go(page, 'prep-' + id, 1500);
    await page.evaluate(() => { window.__ct.prepSeed = 3; });
    await tap(page, '#pspar', phone);
    let ready = await waitFor(page, () => document.body.dataset.poReady === '1', 120000);
    check(dev, 'Spar: a play-out from move 1, his turn after yours', ready && (await page.evaluate(() => window.__tb.fen())) === new Chess().fen());
    await playUci(page, 'e2e4');
    ready = await waitFor(page, () => document.body.dataset.poReady === '1' && window.__ct.prepSpar.log.length >= 1, 120000);
    const sp1 = await page.evaluate(() => ({ log: window.__ct.prepSpar.log, fen: window.__tb.fen() }));
    check(dev, 'Spar: at his turn he plays his move from his games (1...c5, all 20 of them)', ready && sp1.log[0].san === 'c5' && sp1.log[0].his && new Chess(sp1.fen).get('c5')?.type === 'p', JSON.stringify(sp1));
    await playUci(page, 'c2c3');
    ready = await waitFor(page, () => document.body.dataset.poReady === '1' && window.__ct.prepSpar.log.length >= 2, 120000);
    const sp2 = await page.evaluate(() => ({ log: window.__ct.prepSpar.log, cnt: document.querySelector('#pocount')?.textContent || '' }));
    check(dev, 'Spar: after 2.c3 he answers from his games (2...d5, Nf6, a6, d6 or e6)', ready && sp2.log[1].his && ['d5', 'Nf6', 'a6', 'd6', 'e6'].includes(sp2.log[1].san), JSON.stringify(sp2.log));
    check(dev, 'Spar: the counter runs to the end of the prep lines plus 8', /^Move 3 of \d+ · against his moves$/.test(sp2.cnt), sp2.cnt);
    await shot(page, 'prep-spar-phone');
    await tap(page, '#exit', phone);
    const ver = await waitFor(page, () => !!document.querySelector('#spverdict'), 150000);
    check(dev, 'Spar: Stop here gives spar\'s verdict, with Analyse', ver && !!(await page.$('#spana')), await page.evaluate(() => document.querySelector('#msg')?.textContent));

    // No username: the Najdorf, White, a date
    await go(page, 'scout', 1200);
    await tap(page, '#byop > summary', phone);
    await page.fill('#bname', 'Club Najdorf');
    await tap(page, '#bcol [data-c="w"]', phone);
    await page.fill('#bdate', dayPlus(2));
    await page.fill('#bq', 'najdorf');
    const sug = await waitFor(page, () => !!document.querySelector('#bsug [data-on="Sicilian Defense: Najdorf Variation"]'), 20000);
    check(dev, 'by opening: the search finds "Sicilian Defense: Najdorf Variation"', sug);
    await tap(page, '#bsug [data-on="Sicilian Defense: Najdorf Variation"]', phone);
    await tap(page, '#bgo', phone);
    const op = await waitFor(page, () => /^#prep-p/.test(location.hash) && !!document.querySelector('.prepline'), 30000);
    check(dev, 'by opening: Make the prep opens its page', op);
    await sleep(page, 800);
    if (await page.$('.plines > summary')) { await tap(page, '.plines > summary', phone); await sleep(page, 300); }   // (all his lines: the rest are behind a row)
    const bo = await page.evaluate(() => ({ prep: window.__ct.prep.prep, rows: [...document.querySelectorAll('.prepline')].map(b => b.innerText), why: document.querySelector('.prepwhy')?.innerText || '', habit: document.querySelector('#habit')?.innerText || '', tree: document.querySelector('#preptree')?.innerText || '' }));
    // the Open Sicilian is part of his White (2026-12-22), no prep tree: an opponent known only as a Najdorf player is met 2.Nf3 and 6.Be3
    check(dev, 'by opening: the lines go 2.Nf3 into his Open Sicilian (6...e5, 6...e6 or 6...Ng4 among them), no prep-tree note, no habit warning', bo.rows.every(r => /^1\.e4 c5 2\.Nf3 d6 3\.d4 cxd4 4\.Nxd4 Nf6 5\.Nc3 a6 6\.Be3/.test(r)) && ['e5', 'e6', 'Ng4'].every(m => bo.prep.parts[0].lines.some(L => L.san[11] === m)) && !bo.tree && !bo.habit, bo.rows.map(r => r.split('\n')[0]).join(' | ') + ' | ' + bo.tree + ' | ' + bo.habit);
    check(dev, 'by opening: readiness on every line, no games count', bo.rows.every(r => /Readiness \d+%/.test(r) && !/his games/.test(r)), bo.rows[0]);
    const s2 = await noHorizontalScroll(page); check(dev, 'by-opening page: no sideways scroll', s2.ok, `${s2.scrollWidth}>${s2.clientWidth}`);
    await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, 'prep-byopening-phone');
    await go(page, 'openings', 2500);
    const tt = await page.evaluate(() => [...document.querySelectorAll('.prept')].map(b => b.innerText));
    check(dev, 'by opening: the dated prep shows on Openings too', tt.length === 2 && tt.some(x => /Club Najdorf/.test(x) && /The game is in 2 days/.test(x)), tt.join(' | '));
    // dismissed: gone from Openings (the control is on the prep's page, under More)
    await tap(page, '.prept', phone); await sleep(page, 1200);
    await tap(page, '#opmore > summary', phone); await sleep(page, 300);
    await tap(page, '#phide', phone); await sleep(page, 800);
    await go(page, 'openings', 1500);
    check(dev, 'a prep can be hidden from Openings', (await page.$$('.prept')).length === 1);
    await drillShown(page, dev, phone, en, id);
  });

  /* ---------- phone, Hebrew: the screens ---------- */
  await session({ phone: true, lang: 'he' }, async (page, dev, phone, en) => {
    await go(page, `scout-chesscom-${USER}`, 500);
    await waitFor(page, () => !!document.querySelector('#prepfor [data-pc="w"]'), 30000); await sleep(page, 600);
    await noEnglish(dev, 'Prep for him', page, '#prepfor');
    await fromScout(page, dev, phone);
    await linesCheck(page, dev, en, phone);
    await sleep(page, 1500);
    await noEnglish(dev, 'the prep page', page, '#view');
    await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, 'prep-lines-phone-he');
    await go(page, 'openings', 2500);
    await noEnglish(dev, 'the prep card on Openings', page, '.prept');
    await go(page, 'scout', 1200);
    await tap(page, '#byop > summary', phone);
    await noEnglish(dev, 'No username? Tell me what he plays', page, '#byop');
    await page.fill('#bname', 'Club Najdorf');
    await page.fill('#bdate', dayPlus(2));
    await page.fill('#bq', 'najdorf');
    await waitFor(page, () => !!document.querySelector('#bsug [data-on="Sicilian Defense: Najdorf Variation"]'), 20000);
    await tap(page, '#bsug [data-on="Sicilian Defense: Najdorf Variation"]', phone);
    await tap(page, '#bgo', phone);
    const op = await waitFor(page, () => /^#prep-p/.test(location.hash) && !!document.querySelector('.prepline'), 30000);
    check(dev, 'by opening: Make the prep opens its page', op);
    await sleep(page, 1500);
    await noEnglish(dev, 'the by-opening prep page', page, '#view');
    await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, 'prep-byopening-phone-he');
    await drillShown(page, dev, phone, en, await page.evaluate(() => window.__ct.prep.id));
  });

  /* ---------- computer, English: the Lichess path ---------- */
  await session({ phone: false, lang: 'en' }, async (page, dev, phone, en, hits) => {
    await fromScout(page, dev, phone, { site: 'lichess' });
    check(dev, 'network: one Lichess request', hits.length === 1 && hits[0].startsWith('https://lichess.org/api/games/user/' + USER), hits.join(' '));
    await linesCheck(page, dev, en, phone);
    await shot(page, 'prep-lines-computer');
    await page.click('.pwrongbox > summary');
    // where he goes wrong: his moves checked in the background (engine queue, background priority), then up to 5 rows
    const wr = await waitFor(page, () => !!document.querySelector('.pwrong [data-wr]') || /No clear weak move/.test(document.querySelector('.pwrong')?.innerText || ''), 300000);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.pwrong [data-wr]')].map(b => b.innerText));
    check(dev, 'where he goes wrong: rows "He often plays X here (Y games, he scored Z%). Your best answer: W" (6...Nc6: 3 games, 0%)', wr && rows.length >= 1 && rows.length <= 5 && rows.some(t => /He often plays 6\.\.\.Nc6 here \(3 games, he scored 0%\)\.\s+Your best answer: 7\./.test(t)), rows.join(' | '));
    const gb = await page.evaluate(() => [...document.querySelectorAll('.prepgap .gbest')].map(x => x.textContent));
    check(dev, 'each gap shows the engine\'s best answer', gb.length >= 1 && gb.every(t => /^Your best answer: \d+\./.test(t)), gb.join(' | '));
    if (rows.length) { await page.evaluate(() => document.querySelector('.pwrong').scrollIntoView({ block: 'center' })); await sleep(page, 300); await shot(page, 'prep-wrong-computer'); }
    if (rows.length) {
      await page.click('.pwrong [data-wr]');
      const an = await waitFor(page, () => /^#analysis/.test(location.hash), 10000);
      check(dev, 'a row opens the analysis board', an, await page.evaluate(() => location.hash));
    }
    await go(page, 'openings', 2500);
    check(dev, 'Openings shows the prep', /Prep for\s+prepfix/.test(await page.evaluate(() => document.querySelector('.prept')?.innerText || '')));
  });

  if (fails.length) console.log('\nprep failures:\n' + fails.join('\n'));
  return fails.length;
}
