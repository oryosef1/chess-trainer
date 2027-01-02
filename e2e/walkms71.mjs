// A walk's findings (2026-12-25): reviews, sparring, sign-in, the first Today and import. Phone, English and Hebrew.
//   CT_BACKUP=... node e2e/run.mjs with CT_E2E=walkms71 (CT_ONLY=phone-en,phone-he; CT_PART=review,spar,import,new,signin)
// Every Chess.com, Lichess and sign-in request is answered or cut here; nothing signs in and nothing is written anywhere.
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, alapinOn } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1200) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (!m) return 'illegal';
  if (m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: m.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);
const uciOf = m => m.from + m.to + (m.promotion || '');
const HE = /[֐-׿]/;
const OUTSIDE = /^https:\/\/([\w-]+\.)*(chess\.com|chesscomfiles\.com|lichess\.org|lichess\.ovh|lichess1\.org|googleapis\.com|firebaseapp\.com|firebaseio\.com|workers\.dev|google\.com)\//;
const NAME = 'newfriend_demo';
const BROKEN = '[Event "Live Chess"]\n[White "nobody_demo"]\n[Black "somebody_demo"]\n[Result "*"]\n[TimeControl "600"]\n\n1. e4 e5 2. Nxe5 Nc6 *';

/* ---------- a sparring game steered to a mate: both sides' moves are chosen here (__ct.fixedReply answers for the opponent) ---------- */
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const after = (fen, m) => { const c = new Chess(fen); c.move(m); return c; };
const material = c => c.board().flat().filter(Boolean).length;
// his move with mate in one, or null
const mateNow = c => c.moves({ verbose: true }).find(m => m.san.endsWith('#')) || null;
// a quiet, winning choice while the game has to go on: take the biggest piece; their answer walks a piece into ours. Never mate, never a draw.
function walk(fen) {
  const c = new Chess(fen), me = c.turn();
  const mine = c.moves({ verbose: true }).map(m => {
    const d = after(fen, m); if (d.isGameOver()) return null;
    const hung = d.moves({ verbose: true }).filter(r => r.to === m.to).length ? VAL[m.promotion || m.piece] : 0;
    return { m, d, s: (m.captured ? VAL[m.captured] * 10 : 0) + (m.promotion === 'q' ? 60 : 0) - hung * 12 + (m.piece === 'p' ? 2 : 0) + (material(d) < 8 && m.captured ? -200 : 0) };
  }).filter(Boolean).sort((a, b) => b.s - a.s || (a.m.san < b.m.san ? -1 : 1));
  for (const { m, d } of mine) {
    const replies = d.moves({ verbose: true }).map(r => {
      const e = after(d.fen(), r); if (e.isGameOver()) return null;
      const offered = e.moves({ verbose: true }).some(x => x.to === r.to && x.color === me) ? VAL[r.piece] : 0;
      return { r, s: offered * 10 - (r.captured ? VAL[r.captured] * 20 : 0) - (e.inCheck() ? 30 : 0) - (mateNow(e) ? 5 : 0) };
    }).filter(Boolean).sort((a, b) => b.s - a.s || (a.r.san < b.r.san ? -1 : 1));
    if (replies.length) return { move: uciOf(m), reply: uciOf(replies[0].r) };
  }
  return null;
}
// the way to mate: mate now; else a move and an answer after which he has mate in one; else null
function toMate(fen) {
  const c = new Chess(fen), now = mateNow(c); if (now) return { move: uciOf(now), reply: null };
  for (const m of c.moves({ verbose: true })) {
    const d = after(fen, m); if (d.isGameOver()) continue;
    for (const r of d.moves({ verbose: true })) { const e = after(d.fen(), r); if (!e.isGameOver() && mateNow(e)) return { move: uciOf(m), reply: uciOf(r) }; }
  }
  return null;
}
const ready = page => waitFor(page, () => document.body.dataset.poReady === '1' || !!document.querySelector('#spverdict'), 180000);
async function herMove(page, choice) {
  await page.evaluate(u => { window.__ct.fixedReply = u ? [u] : []; }, choice.reply);
  await playUci(page, choice.move); await sleep(page, 250);
}
// the line of the current sparring round to its end
async function playLine(page) {
  for (let guard = 0; guard < 120; guard++) {
    const st = await page.evaluate(() => ({ input: !!(window.__tb && window.__tb.inputOn), fen: window.__tb && window.__tb.fen(), end: !!document.querySelector('#playon'), cont: !!document.querySelector('#cont'), moves: window.__ct.spar && window.__ct.spar.target && window.__ct.spar.target.moves }));
    if (st.end) return true;
    if (st.cont) { await page.click('#cont'); await sleep(page, 500); continue; }
    if (!st.input) { await sleep(page, 150); continue; }
    const f = st.fen.split(' '), ply = (parseInt(f[5], 10) - 1) * 2 + (f[1] === 'b' ? 1 : 0);
    await playUci(page, uciOf(new Chess(st.fen).move(st.moves.split(' ')[ply]))); await sleep(page, 350);
  }
  return false;
}

export async function walkms71({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('walkms71: CT_BACKUP is not set'); return 1; }
  let fails = 0;
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const parts = process.env.CT_PART ? process.env.CT_PART.split(',') : null;
  const wants = p => !parts || parts.includes(p);
  for (const lang of ['en', 'he']) {
    const dev = `phone-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const check = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).replace(/\n/g, ' | ').slice(0, 300)}`); };
    const ign = [...opponentNames(), NAME, 'nobody_demo', 'somebody_demo', 'Chess.com', 'English'];
    const english = async (page, what, root) => { if (en) return; const left = await visibleEnglish(page, ign, root); check(`no English: ${what}`, !left.length, left.join(' | ')); };
    const fits = async (page, what) => { const s = await noHorizontalScroll(page); check(`${what}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); };
    const text = (page, sel) => page.evaluate(q => document.querySelector(q)?.innerText.replace(/\s+/g, ' ').trim() || '', sel);
    const see = (page, sel) => page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel);
    const session = async (name, body) => {
      if (!wants(name)) return;
      const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
      const errs = errors(page);
      await page.route(OUTSIDE, r => r.abort('internetdisconnected'));
      try { await body(page, errs); }
      catch (e) { check(`${name} ran to its end`, false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `walkms71-crash-${name}-${lang}`).catch(() => {}); }
      check(`${name}: no console errors`, !errs.list.filter(x => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(x)).length, [...new Set(errs.list)].slice(0, 3).join(' | '));
      await close();
    };
    const withBackup = async (page, errs) => { await openApp(page, 'today'); await loadBackup(page, backup); await alapinOn(page); errs.clear(); };

    /* 1. Fix my mistakes: after "Closer" the button is Show me, and it opens the answer */
    await session('review', async (page, errs) => {
      await withBackup(page, errs);
      const pick = await page.evaluate(async () => {
        const { S, nBl, loadOpenings, bookNow } = window.__ct, R = await import('./js/review.js'); await loadOpenings();
        const ok = g => S.imported.has(g.id) && S.cls[g.id].score === 0 && Date.now() - g.end * 1000 > 2 * 86400000 && !(S.reviews[g.id] && S.reviews[g.id].done) && nBl(g) > 0;
        const c = S.games.filter(ok).map(g => { const L = R.labelGame(g, { book: bookNow() }); return { g, mist: R.mistakePlies(g, L).length, quick: R.quickPlies(L).length }; }).filter(x => x.mist >= 1 && x.mist <= 14 && !x.quick).sort((a, b) => a.mist - b.mist)[0];
        return c ? { rid: c.g.rid } : null;
      });
      check('a lost game to fix is in the backup', !!pick);
      await go(page, 'game-' + pick.rid + '-full', 2500);
      await page.click('#rv-fix');
      await waitFor(page, () => window.__tb && window.__tb.inputOn && !!document.querySelector('#rv-coach .rvfixk'), 15000);
      await sleep(page, 400);
      const uci = await page.evaluate(async () => {
        const { Chess } = await import('./lib/chess.js'), { winFor } = await import('./js/core.js'), R = window.__ct.review, g = R.g, me = R.me, sign = me === 'w' ? 1 : -1;
        const fen = window.__tb.fen(), p = R.fens.findIndex(f => f === fen);
        const old = Math.max(...[g.ev[p].l.find(l => l.pv[0] === g.uci[p]), g.ev[p + 1] && g.ev[p + 1].l[0]].filter(Boolean).map(l => winFor(l, me)));
        let cp = -1000; while (cp < 1000 && winFor({ t: 'cp', v: sign * cp }, me) < old + 10) cp += 5;
        window.__ct.retrySearch = async (f, o) => ({ l: o.only.map((u, i) => ({ t: 'cp', v: sign * (i ? cp : 1000), dp: o.depth, pv: [u] })) });
        const stored = g.ev[p].l.map(l => l.pv[0].slice(0, 4));
        return new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to).find(u => !stored.includes(u) && u !== g.uci[p].slice(0, 4));
      });
      await playUci(page, uci);
      await waitFor(page, () => !!document.querySelector('#rv-closer') && window.__tb.inputOn, 20000);
      await sleep(page, 900);
      const look = () => page.evaluate(() => ({ coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim() || '', input: window.__tb.inputOn, skip: !document.querySelector('#rv-skip').hidden, showme: !!document.querySelector('#rv-showme'), fnext: !document.querySelector('#rv-fnext').hidden, good: document.querySelectorAll('#b g.arrow.ar-good').length, bad: document.querySelectorAll('#b g.arrow.ar-bad').length }));
      const a = await look();
      check('after "Closer": he may try again, and the button is Show me, not Skip', a.input && a.showme && !a.skip && !a.fnext && a.good === 0, JSON.stringify(a));
      await english(page, 'after Closer'); await see(page, '#rv-showme'); await shot(page, `walkms71-closer-${lang}`);
      await page.click('#rv-showme'); await sleep(page, 900);
      const b = await look();
      check('Show me opens the answer: the engine\'s move named and drawn, nothing called wrong, Next', !b.input && !b.showme && !b.skip && b.fnext && b.good === 1 && b.bad === 0 && (en ? /Best was \S+\./.test(b.coach) && !/Not this one/.test(b.coach) : HE.test(b.coach)), JSON.stringify(b));
      await english(page, 'the answer'); await fits(page, 'the answer'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `walkms71-showme-${lang}`);
    });

    /* 3 and 5. Sparring: one Start button on the picker; a game played on goes to mate; one main button after it */
    await session('spar', async (page, errs) => {
      await withBackup(page, errs);
      await go(page, 'spar', 2500);
      const mains = () => page.evaluate(() => [...document.querySelectorAll('#view button')].filter(b => b.offsetParent && !b.closest('.topbar, .list, .chips, details') && !/\b(alt|ghost|item)\b/.test(b.className)).map(b => b.innerText.replace(/\s+/g, ' ').trim()));
      const pm = await mains();
      check('the picker has one main button, and it starts everything', pm.length === 1 && await page.evaluate(() => document.querySelectorAll('[data-sc="all"]').length === 1 && !!document.querySelector('button#spall[data-sc="all"]')), JSON.stringify(pm));
      const chips = await page.evaluate(() => [...document.querySelectorAll('[data-fmt]')].map(b => { const s = getComputedStyle(b); return { bg: s.backgroundColor, ink: getComputedStyle(document.body).color, ring: getComputedStyle(b, '::before').width }; }));
      check('the two choices look like choices: a ring on each, none filled like a button', chips.length === 2 && chips.every(c => c.ring === '14px' && c.bg !== c.ink), JSON.stringify(chips));
      await english(page, 'the picker'); await fits(page, 'the picker'); await shot(page, `walkms71-picker-${lang}`);
      await page.click('#spall'); await sleep(page, 1500);
      check('the main button starts Everything', await page.evaluate(() => window.__ct.spar && window.__ct.spar.scope === 'all'));

      await page.evaluate(() => { window.__ct.S.meta.spar.last = { scope: 'white', fmt: 'spar' }; });
      await go(page, 'spar-white-p-w-al-nf6', 1500);
      check('the line is played to its end', await playLine(page));
      await page.click('#playon'); await ready(page);
      let n = 0;
      for (; n < 10 && !(await page.$('#spverdict')); n++) { await herMove(page, walk(await page.evaluate(() => window.__tb.fen()))); await ready(page); }
      await waitFor(page, () => !!document.querySelector('#spkeep'), 240000);
      check('the 10 moves end with Keep playing', n === 10 && !!(await page.$('#spkeep')), `${n} moves; ${await text(page, '#prompt')}`);
      await page.click('#spkeep'); await ready(page);
      // four more moves while clearly winning (the app used to call it "decided" after three), then the mate
      let extra = 0, done = false;
      for (; extra < 30 && !done; extra++) {
        const fen = await page.evaluate(() => window.__tb.fen()), mate = extra >= 4 ? toMate(fen) : null, choice = mate || walk(fen);
        await herMove(page, choice); await ready(page);
        done = !!(await page.$('#spverdict'));
      }
      await waitFor(page, () => !!document.querySelector('#spverdict'), 240000); await sleep(page, 1200);
      const prompt = await text(page, '#prompt');
      check('played on to mate, past the old "decided"', done && extra > 4 && (en ? prompt === 'Checkmate. You won.' : /מט/.test(prompt)), `${extra} moves; ${prompt}`);
      const end = await page.evaluate(() => ({ keep: !!document.querySelector('#spkeep'), main: [...document.querySelectorAll('#view button')].filter(b => b.offsetParent && !b.closest('.topbar, details, #mv') && !/\b(alt|ghost|item)\b/.test(b.className)).map(b => b.id || b.innerText), msg: document.querySelector('#msg')?.textContent }));
      check('after the mate: no Keep playing, one main button', !end.keep && end.main.length === 1, JSON.stringify(end));
      await english(page, 'the verdict after mate'); await fits(page, 'the verdict');
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `walkms71-mate-${lang}`);
      await see(page, '#spverdict'); await shot(page, `walkms71-mate-verdict-${lang}`);
    });

    /* 8. Import: a profile link is the name, a paste error stands by the paste box, no "0 key moments left" */
    await session('import', async (page, errs) => {
      await withBackup(page, errs);
      await go(page, 'import'); await page.click('#bypaste > summary'); await page.fill('#paste', BROKEN); await page.click('#go');
      await waitFor(page, () => !!document.querySelector('#broken'), 15000);
      check('the paste error stands in the paste section', await page.evaluate(() => !!document.querySelector('#bypaste #prog #broken')), await text(page, '#broken'));
      await see(page, '#broken'); await shot(page, `walkms71-paste-${lang}`);

      const M = await page.evaluate(async () => (await (await fetch('data/models.json')).json())[0]);
      await go(page, 'model-0', 1800);
      // the game's opening sentence, the note after a guess and the closing sentence, in the page's language
      const own = (sel, str) => page.evaluate(([sel, str]) => { const e = document.querySelector(sel), t = e?.offsetParent ? e.textContent : ''; return { t, same: t === str }; }, [sel, str]);
      const inLang = r => en ? r.same : !r.same && HE.test(r.t);
      const intro = await own('#intro', M.intro);
      check('the opening sentence stands before the first question', inLang(intro), intro.t);
      await fits(page, 'the master game, its opening sentence'); await shot(page, `walkms71-intro-${lang}`);
      let seen = '', noted = false;
      for (let i = 0; i < 40; i++) {
        await page.click('#nextq'); await sleep(page, 700);
        const k = await page.$$eval('#lm span', e => e.length), mom = M.moments.find(m => m.ply === k);
        if (mom && await page.evaluate(() => window.__tb.inputOn)) {
          await playUci(page, mom.uci); await sleep(page, 1200);
          if (!noted) {
            noted = true;
            const note = await own('#why p', mom.note), gone = !(await own('#intro', M.intro)).t;
            check('after a guess: the note, and the opening sentence is gone', inLang(note) && gone, note.t);
            await fits(page, 'the master game, a note'); await see(page, '#why'); await shot(page, `walkms71-note-${lang}`);
          }
        }
        const s = await page.evaluate(() => ({ p: document.querySelector('#prompt').textContent, n: document.querySelectorAll('#lm span').length, b: document.querySelector('#nextq').textContent }));
        if (s.n >= M.moments[M.moments.length - 1].ply + 1) { seen = JSON.stringify(s); break; }
      }
      const s = JSON.parse(seen || '{}'), over = s.n === M.san.length;
      check('after the last key move: no "0 key moments left"', !!seen && !/\b0 key|jump to the next/.test(s.p) && (over || (en ? s.p === 'No more key moments. Step through to the end.' && s.b === 'To the end' : HE.test(s.p) && HE.test(s.b))), seen);
      await english(page, 'the master game, the line above the board', '#prompt'); await english(page, 'the master game, its button', '#nextq'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `walkms71-model-${lang}`);
      for (let i = 0; i < 3 && !(await page.$('#why .helpbox b')); i++) { await page.click('#nextq'); await sleep(page, 900); }
      const last = await own('#why .helpbox p:last-child', M.outro);
      check('at the end: the closing sentence', inLang(last), last.t);
      await fits(page, 'the master game, its end'); await see(page, '#why'); await shot(page, `walkms71-end-${lang}`);

      await go(page, 'settings-games', 900);
      const sel = await page.$('#ccn') ? 'settings-games' : (await go(page, 'settings-data', 900), 'settings-data');
      await page.fill('#ccn', 'https://www.chess.com/stats/live/rapid/' + NAME); await page.click('#ccnsave'); await sleep(page, 900);
      const saved = await page.evaluate(() => ({ box: document.querySelector('#ccn')?.value, msg: document.querySelector('#ccnmsg')?.textContent }));
      check(`Settings takes a profile link as the name (${sel})`, saved.box === NAME, JSON.stringify(saved));
    });

    /* 6 and 8. A new person: the link in first run; Today says the games are fetched, then that none were found */
    await session('new', async (page, errs) => {
      let month = 'slow';
      await page.route(/^https:\/\/api\.chess\.com\//, async r => {
        const h = { 'access-control-allow-origin': '*' }, u = r.request().url();
        if (/\/games\//.test(u)) { while (month === 'slow') await new Promise(ok => setTimeout(ok, 300)); return r.fulfill({ status: 200, headers: h, contentType: 'application/x-chess-pgn', body: '' }).catch(() => {}); }
        return r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify({ username: NAME, player_id: 1 }) });
      });
      await page.goto(`${url}/?dev&fresh&sync#today`);
      await waitFor(page, () => !!document.querySelector('#ccu'), 30000); errs.clear();
      await page.fill('#ccu', `chess.com/member/${NAME}/`); await page.click('#ccgo');
      await waitFor(page, () => !!document.querySelector('#isyes'), 20000); await english(page, 'Is this you?', '#isyou'); await page.click('#isyes');
      await waitFor(page, () => !document.querySelector('#ccu') || document.querySelector('#ccmsg')?.textContent, 20000);
      await sleep(page, 1500);
      await go(page, 'today', 1500);
      check('the link is taken as the name', await page.evaluate(n => window.__ct.username && window.__ct.username() === n || JSON.stringify(window.__ct.S.meta).includes(n) || Object.keys(localStorage).some(k => (localStorage.getItem(k) || '').includes('"' + n + '"')), NAME), await text(page, '#ccmsg'));
      await waitFor(page, () => /\S/.test(document.querySelector('#firstget')?.textContent || ''), 15000);
      let t = await text(page, '#firstget');
      check('Today: the games are being fetched', en ? t === 'Getting your games from Chess.com…' : HE.test(t) && /Chess\.com/.test(t), t || await text(page, '#view'));
      await english(page, 'Today while fetching', '#view'); await shot(page, `walkms71-fetching-${lang}`);
      month = 'empty';
      await waitFor(page, n => (document.querySelector('#firstget')?.textContent || '').includes(n), 30000, NAME);
      t = await text(page, '#firstget');
      check('Today: none found under that name', t.includes(NAME) && (en ? /^No recent rapid or blitz games found under this name:/.test(t) : HE.test(t)), t);
      await english(page, 'Today with none found', '#view'); await fits(page, 'Today'); await see(page, '#firstget'); await shot(page, `walkms71-none-${lang}`);
    });
  }

  /* 4 and 7. The sign-in screen (no ?dev): plain words, a language switch, and the first language of a new browser */
  const signIn = async (name, { locale, seed = null }, body) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', locale });
    if (seed) await ctx.addInitScript(s => { try { if (!localStorage.getItem(s.k)) localStorage.setItem(s.k, s.v); } catch (e) { /* none */ } }, seed);
    await ctx.route(OUTSIDE, r => r.abort('internetdisconnected'));
    const page = await ctx.newPage();
    try { await page.goto(url + '/'); await page.waitForSelector('#gsign', { timeout: 60000 }); await sleep(page, 1200); await body(page); }
    catch (e) { fails++; console.log(`FAIL sign-in ${name}  <= ${e.message.split('\n')[0]}`); await shot(page, `walkms71-crash-signin-${name}`).catch(() => {}); }
    await ctx.close();
  };
  if (wants('signin')) {
    const check = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} sign-in ${name}${ok ? '' : '  <= ' + String(info).replace(/\n/g, ' | ').slice(0, 300)}`); };
    const state = page => page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, btn: document.querySelector('#gsign')?.textContent.trim(), msg: document.querySelector('#smsg')?.innerText.trim(), sw: [...document.querySelectorAll('#slang button')].map(b => `${b.dataset.l}:${b.getAttribute('aria-pressed')}`).join(), main: [...document.querySelectorAll('#view button')].filter(b => b.offsetParent && !/\b(alt|ghost)\b/.test(b.className)).length }));
    await signIn('new-he', { locale: 'he-IL' }, async page => {
      let s = await state(page);
      check('a new visitor with a Hebrew browser starts in Hebrew', s.lang === 'he' && s.dir === 'rtl' && HE.test(s.btn) && s.sw === 'en:false,he:true', JSON.stringify(s));
      await shot(page, 'walkms71-signin-he');
      await page.reload(); await page.waitForSelector('#gsign', { timeout: 60000 }); await sleep(page, 1200);
      s = await state(page);
      check('and stays in Hebrew on the next visit', s.lang === 'he' && HE.test(s.btn), JSON.stringify(s));
      await page.click('#slang [data-l="en"]'); await sleep(page, 600);
      s = await state(page);
      check('the switch turns it to English', s.lang === 'en' && s.dir !== 'rtl' && !HE.test(s.btn) && s.sw === 'en:true,he:false' && s.main === 1, JSON.stringify(s));
      // the sign-in cannot reach Google (cut above) while the browser thinks it is online: a plain sentence, the code only as small print
      const press = async () => { await page.evaluate(() => { const m = document.querySelector('#smsg'); m.textContent = ''; }); await page.click('#gsign'); await waitFor(page, () => /\S/.test(document.querySelector('#smsg')?.textContent || ''), 40000); await sleep(page, 500); };
      await press(); s = await state(page);
      const said = await page.evaluate(() => ({ plain: document.querySelector('#smsg > span')?.textContent || '', small: document.querySelector('#smsg > small')?.textContent || '' }));
      check('a failed sign-in: plain words, the code only as small print', !/auth\//.test(said.plain) && said.plain.length > 10 && (!said.small || /^auth\//.test(said.small)), JSON.stringify(said));
      await shot(page, 'walkms71-signin-failed-en');
      await page.context().setOffline(true); await press(); s = await state(page);
      check('no internet at sign-in: says so, no code', s.msg === 'No connection. Try again.', s.msg);
      await shot(page, 'walkms71-signin-offline-en');
      await page.click('#slang [data-l="he"]'); await sleep(page, 900);
      s = await state(page);
      const left = await visibleEnglish(page, ['Google', 'Chess.com', 'English'], '#view');
      check('and in Hebrew, the message too', HE.test(s.msg) && !left.length, s.msg + ' | ' + left.join(' | '));
      await shot(page, 'walkms71-signin-offline-he');
    });
    await signIn('new-en', { locale: 'en-US' }, async page => { const s = await state(page); check('a new visitor with an English browser starts in English', s.lang === 'en' && !HE.test(s.btn), JSON.stringify(s)); });
    await signIn('used-he', { locale: 'he-IL', seed: { k: 'prefs1', v: '{"lookAsked":true}' } }, async page => { const s = await state(page); check('someone who used the app on this device stays in English', s.lang === 'en' && !HE.test(s.btn), JSON.stringify(s)); });
  }
  console.log(`walkms71: ${fails} failed`);
  return fails;
}
