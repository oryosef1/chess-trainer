// No dead ends: a screen whose engine fails says so and offers a way on, and a finished sparring session says how it went with one next step.
// Also: the play-out with a dead engine, the pages that have nothing to offer yet, a page whose data file does not come, and every other
// screen that asks the engine (coach game, surprise, punish drill, blindfold, rook course) with its files missing or an engine gone silent.
//   node e2e/noends.mjs      (CT_ONLY=phone-en,phone-he,computer-en picks devices; CT_ENDS=engine,play,games,empty,spar picks parts)
// The sparring part and the surprise and punish drill of the games part need CT_BACKUP (loaded in memory only). Shots: e2e/shots/noends-*.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, alapinOn } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const move = async (page, f, t) => { await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [f, t]); await sleep(page, 700); };
const plyOf = fen => { const f = fen.split(' '); return (parseInt(f[5], 10) - 1) * 2 + (f[1] === 'b' ? 1 : 0); };

// the ways the engine can fail: its script is not there, its net is not there, it answers nothing, it dies on the first search
const FAKE_DIES = "onmessage = e => { const c = String(e.data); if (c === 'uci') postMessage('uciok'); else if (c === 'isready') postMessage('readyok'); else if (c.startsWith('go')) setTimeout(() => { throw new Error('boom'); }, 200); };";
// an engine that starts and then never answers a search; the app gives up on a search after 45 s
const SILENT = "onmessage = e => { const c = String(e.data); if (c === 'uci') postMessage('uciok'); else if (c === 'isready') postMessage('readyok'); };";
// wait for fn with the page's clock pushed on past the engine's limit again and again (page.clock is installed): minutes pass in seconds
const pushOn = async (page, fn, pushes = 8) => { for (let i = 0; i < pushes; i++) { if (await waitFor(page, fn, 2000)) return true; await page.clock.fastForward(46000); } return waitFor(page, fn, 5000); };
const legal = async page => new Chess(await page.evaluate(() => window.__tb.fen())).moves({ verbose: true });
const tapSq = async (page, sq) => { const p = await page.evaluate(s => { const q = document.querySelector(`#b rect[data-square="${s}"]`).getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, sq); await page.touchscreen.tap(p.x, p.y); await sleep(page, 300); };
const BREAK = {
  script404: r => r.fulfill({ status: 404, body: 'no' }),
  wasm404: r => (/\.wasm/.test(r.request().url()) ? r.fulfill({ status: 404, body: 'no' }) : r.continue()),
  mute: r => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'onmessage = () => {};' }),
  dies: r => r.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_DIES }),
};

export async function noends({ url, browser }) {
  const fails = [];
  const check = (dev, name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).replace(/\n/g, ' | ').slice(0, 200)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const parts = process.env.CT_ENDS ? process.env.CT_ENDS.split(',') : ['engine', 'play', 'games', 'empty', 'spar'];
  const session = async (name, { phone, lang }, body) => {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (only && !only.includes(dev)) return;
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    try { await body({ page, ctx, dev, phone, en: lang === 'en', errs }); }
    catch (e) { check(dev, `${name}: ran without crashing`, false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `noends-crash-${name}-${dev}`).catch(() => {}); }
    await close();
  };

  /* -- the analysis board: the engine fails, the board says so, Try again starts a fresh one and keeps his board -- */
  const analysis = async (how, { page, ctx, dev, phone, en }) => {
    let broken = true;
    await ctx.route(/\/engine\//, r => (broken ? BREAK[how](r) : r.continue()));
    await openApp(page, 'analysis');
    // e4 e5, back, c5: a main line with a side line; then the board turned
    // (the turn first: a phone's bar has no Flip inside a variation)
    await move(page, 'e2', 'e4'); await move(page, 'e7', 'e5'); await page.click('#aflip'); await sleep(page, 500); await page.click('#aprev'); await sleep(page, 500); await move(page, 'c7', 'c5');
    if (how === 'mute') { // a long start is said before it gives up
      const slow = await waitFor(page, () => !!document.getElementById('engslow') && document.querySelector('#engdown').hidden, 18000);
      await sleep(page, 400);
      // (the line takes no taps, so it is made to for the moment it is asked whether anything lies over it)
      const seen = slow && await page.evaluate(() => { const e = document.getElementById('engslow'), r = e.getBoundingClientRect(); e.style.pointerEvents = 'auto'; const top = e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); e.style.pointerEvents = '';
        // (the words of the title, not their full-width boxes; and the buttons beside it)
        const words = t => { const g = document.createRange(); g.selectNodeContents(t); return g.getBoundingClientRect(); };
        const title = [...[...document.querySelectorAll('#view .topbar .tt > *')].map(words), ...[...document.querySelectorAll('#view .topbar button')].map(t => t.getBoundingClientRect())].some(b => b.width && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top);
        return { text: e.textContent, ok: r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && top && !title, top, title }; });
      check(dev, 'mute: says the engine is still loading, in sight', slow && seen.ok && (!en || seen.text === 'The engine is still loading.'), JSON.stringify(seen));
      if (slow && !en) check(dev, 'mute: still loading, in Hebrew', /[\u0590-\u05FF]/.test(seen.text), seen.text);
      if (slow) await shot(page, `noends-analysis-slow-${dev}`);
    }
    const board = () => page.evaluate(() => ({ moves: document.querySelector('#mv').innerText.replace(/\s+/g, ' ').trim(), down: document.querySelector('.evalbar').classList.contains('bdown'), fen: window.__tb.fen() }));
    const before = await board();
    const said = await waitFor(page, () => !document.querySelector('#engdown').hidden, 45000);
    check(dev, `${how}: the board says the engine is not running`, said);
    if (!said) return;
    await sleep(page, 600);
    check(dev, `${how}: the still-loading line is gone`, !(await page.$('#engslow')));
    const st = await page.evaluate(() => ({ text: document.querySelector('#engdown').innerText.replace(/\s+/g, ' ').trim(), btns: document.querySelectorAll('#engdown button.alt').length, lines: document.querySelector('#lines').innerText.trim(), box: !!document.querySelector('#lines').offsetParent, coach: document.querySelector('#coach').innerText.trim(), evt: document.querySelector('#evt').textContent }));
    check(dev, `${how}: one quiet Try again beside the sentence, nothing left waiting`, st.btns === 1 && !st.box && !/…|\.\.\./.test(st.lines + st.coach + st.evt) && (!en || /The engine is not running\./.test(st.text)), JSON.stringify(st));
    if (!en) { const e = await visibleEnglish(page, [], '#engdown'); check(dev, `${how}: Hebrew`, e.length === 0, e.join(' | ')); }
    if (phone) { const s = await noHorizontalScroll(page); check(dev, `${how}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
    await shot(page, `noends-analysis-${how}-${dev}`);
    // still broken: Try again tries, and comes back to the same sentence
    await page.click('#engretry'); await sleep(page, 200);
    check(dev, `${how}: still broken, it says so again`, await waitFor(page, () => !document.querySelector('#engdown').hidden, 45000));
    broken = false;
    await page.click('#engretry');
    const ok = await waitFor(page, () => document.querySelector('#evrow').dataset.ev === 'ready' && !!document.querySelector('#lines .item') && document.querySelector('#engdown').hidden, 60000);
    check(dev, `${how}: Try again starts a working engine`, ok, await page.evaluate(() => document.querySelector('.panel').innerText.slice(0, 200)));
    const after = await board();
    check(dev, `${how}: moves, side line and direction are kept`, after.moves.replace(/[^\w. ]/g, '') === before.moves.replace(/[^\w. ]/g, '') && /c5/.test(after.moves) && /e5/.test(after.moves) && after.down === true && after.fen === before.fen, JSON.stringify({ before, after }));
    await shot(page, `noends-analysis-${how}-after-${dev}`);
  };
  if (parts.includes('engine')) {
    for (const how of Object.keys(BREAK)) await session(how, { phone: true, lang: 'en' }, a => analysis(how, a));
    await session('he', { phone: true, lang: 'he' }, a => analysis('dies', a));
    await session('pc', { phone: false, lang: 'en' }, a => analysis('mute', a));
    await session('slow-he', { phone: true, lang: 'he' }, a => analysis('mute', a));
  }

  /* -- a position played out against the engine: it is not there, he is told, Try again goes on -- */
  if (parts.includes('play')) {
    const play = async ({ page, ctx, dev, en }) => {
      let broken = true;
      await ctx.route(/\/engine\//, r => (broken ? BREAK.script404(r) : r.continue()));
      await openApp(page, 'boss');
      const said = await waitFor(page, () => !!document.querySelector('#poretry'), 45000);
      check(dev, 'play-out: says the engine is not running, with Try again', said && (!en || /The engine is not running\./.test(await page.locator('#msg').innerText())), await page.locator('#view').innerText());
      if (!said) return;
      if (!en) { const e = await visibleEnglish(page, opponentNames(), '#msg'); check(dev, 'play-out: Hebrew', e.length === 0, e.join(' | ')); }
      check(dev, 'play-out: no evaluation is waited for', await page.evaluate(() => document.querySelector('#evt').textContent === '–'));
      await shot(page, `noends-playout-${dev}`);
      broken = false; await page.click('#poretry');
      check(dev, 'play-out: Try again goes on', await waitFor(page, () => !document.querySelector('#poretry') && document.body.dataset.poReady === '1', 90000), await page.locator('#view').innerText());
    };
    // (the evaluation shows "–" beside the failure, not "…": no number is on its way)
    await session('play', { phone: true, lang: 'en' }, play);
    await session('play-he', { phone: true, lang: 'he' }, play);
  }

  /* -- every other screen that asks the engine: its files missing (404), or it starts and goes silent. Each says so or goes on without, has a
     way on, and works once the engine is back -- */
  if (parts.includes('games')) {
    const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
    const broke = async (name, how, body) => session(`${name}-${how}`, { phone: true, lang: 'en' }, async a => {
      const state = { broken: true }, dev = `${a.dev} ${how}`;
      await a.ctx.route(/\/engine\//, r => (!state.broken ? r.continue() : how === '404' ? BREAK.script404(r) : r.fulfill({ status: 200, contentType: 'text/javascript', body: SILENT })));
      if (how === 'silent') await a.page.clock.install();
      const told = fn => (how === 'silent' ? pushOn(a.page, fn) : waitFor(a.page, fn, 45000));
      const view = () => a.page.locator('#view').innerText().then(t => t.replace(/\s+/g, ' '));
      a.errs.clear();
      await body({ ...a, dev, how, told, view, mend: () => { state.broken = false; } });
      await shot(a.page, `noends-${name}-${how}-after`);
    });
    for (const how of ['404', 'silent']) {
      if (how === 'silent') await broke('playout', how, async ({ page, dev, told, view, mend }) => { // (404: the play part)
        await openApp(page, 'boss');
        const said = await told(() => !!document.querySelector('#poretry'));
        check(dev, 'play-out: says the engine did not answer, with Try again', said && /The engine did not answer\./.test(await view()) && await page.evaluate(() => document.querySelector('#evt').textContent === '–'), await view());
        if (!said) return;
        await shot(page, 'noends-playout-silent');
        mend(); await page.click('#poretry');
        check(dev, 'play-out: Try again goes on', await waitFor(page, () => !document.querySelector('#poretry') && document.body.dataset.poReady === '1', 90000), await view());
      });

      await broke('coach', how, async ({ page, dev, told, view, mend }) => {
        await openApp(page, 'play'); await page.click('.chips[data-g="color"] button[data-v="w"]'); await page.click('#go');
        const said = await told(() => !!document.querySelector('#eretry'));
        check(dev, 'coach game: says so, with a retry', said && (how === '404' ? /The engine is not running\./ : /The engine did not answer\./).test(await view()), await view());
        if (!said) return;
        await shot(page, `noends-coach-${how}`);
        mend(); await page.click('#eretry');
        // (with a line he does not know, the coach game starts by showing its first move: "New move", 7882efd2)
        const on = await waitFor(page, () => window.__tb.inputOn && /Your move|New move: 1\.e4\./.test(document.querySelector('#prompt').textContent), 90000);
        check(dev, 'coach game: the retry gives him the move', on, await view());
        if (!on) return;
        await move(page, 'e2', 'e4');
        check(dev, 'coach game: and the engine replies', await waitFor(page, () => window.__tb.inputOn && window.__tb.fen().split(' ')[5] === '2', 60000), await view());
      });

      await broke('blindgame', how, async ({ page, dev, told, view, mend }) => {
        await openApp(page, 'see-gm');
        for (const c of ['color"][data-v="w', 'strength"][data-v="1500', 'view"][data-v="hidden']) await page.click(`.opt[data-g="${c}"]`);
        await page.click('#go'); await page.waitForSelector('#sanin', { timeout: 20000 }); await sleep(page, 300);
        await page.fill('#sanin', 'e4'); await page.click('#pkplay');
        const said = await told(() => !!document.querySelector('#bgretry'));
        check(dev, 'blind game: says the engine did not answer, with Try again', said && /The engine did not answer\./.test(await view()), await view());
        if (!said) return;
        await shot(page, `noends-blindgame-${how}`);
        mend(); await page.click('#bgretry');
        check(dev, 'blind game: Try again plays his move', await waitFor(page, () => !!document.querySelector('#sanin') && /1\.e4\s*\S/.test(document.querySelector('#bgml').textContent), 60000), await view());
      });

      // blindfold: a move that is not the stored one needs the engine
      await broke('blindfold', how, async ({ page, dev, view }) => {
        await openApp(page, 'blind');
        const shown = await waitFor(page, () => !!document.querySelector('#clr') && /these moves/.test(document.querySelector('#prompt').textContent), 30000);
        check(dev, 'blindfold: a puzzle is asked', shown, await view());
        if (!shown) return;
        const c = new Chess(await page.evaluate(() => window.__tb.fen()));
        for (const t of (await page.locator('#prompt').innerText()).split(':').slice(1).join(':').trim().split(/\s+/)) c.move(t.replace(/^\d+\.(\.\.)?/, ''));
        const m = c.moves({ verbose: true }).filter(x => !x.san.includes('#') && !x.promotion);
        for (let i = 0; i < m.length; i += Math.ceil(m.length / 2)) { // (two tries at most: one of them is not the puzzle's own move)
          await tapSq(page, m[i].from); await tapSq(page, m[i].to);
          const said = await waitFor(page, () => !!document.querySelector('#nx'), 20000);
          check(dev, 'blindfold: the answer is taken, with Next', said, await view());
          const msg = said ? await page.locator('#msg').innerText() : '';
          if (/Yes:|is good too/.test(msg)) { await page.click('#nx'); }
          else check(dev, 'blindfold: an unchecked move is not called wrong', /Couldn't check that move\./.test(msg), msg);
          break;
        }
        await shot(page, `noends-blindfold-${how}`);
      });

      // the rook course: a practice the engine plays (it moves first here), and a card judged by it
      await broke('rookc', how, async ({ page, dev, told, view, mend }) => {
        await openApp(page, 'rookc-fourthree-1');
        const said = await told(() => !!document.querySelector('#again'));
        check(dev, 'rook course: says the engine did not answer, with Try again', said && /The engine did not answer\./.test(await view()), await view());
        if (!said) return;
        await shot(page, `noends-rookc-${how}`);
        mend(); await page.click('#again');
        const up = await waitFor(page, () => window.__tb.inputOn && !document.querySelector('#again'), 90000);
        check(dev, 'rook course: Try again gives him the move', up, await view());
        if (!up) return;
        const m = (await legal(page))[0], before = await page.evaluate(() => window.__tb.fen()); await move(page, m.from, m.to);
        check(dev, 'rook course: and his move is judged', await waitFor(page, f => !/did not answer/.test(document.querySelector('#view').innerText) && ((window.__tb.inputOn && window.__tb.fen().split(' ')[5] !== f.split(' ')[5]) || !!document.querySelector('#retry, #exit')), 60000, before), await view());
      });
      await broke('rookcard', how, async ({ page, dev, view }) => {
        await openApp(page, 'rookc-mine-3');
        const up = await waitFor(page, () => window.__tb && window.__tb.inputOn && !!window.__ct.rookcPlay, 30000);
        check(dev, 'rook card: asked', up, await view());
        if (!up) return;
        const ok = await page.evaluate(() => window.__ct.rookcPlay.card.ok), m = (await legal(page)).find(x => !ok.includes(x.from + x.to) && !x.san.includes('#'));
        await move(page, m.from, m.to);
        check(dev, 'rook card: an unchecked move goes back, uncounted', await waitFor(page, () => /Couldn't check that move\./.test(document.querySelector('#view').innerText) && window.__tb.inputOn && window.__ct.rookcPlay.tries() === 0, 20000), await view());
        await shot(page, `noends-rookcard-${how}`);
      });

      if (!backup) continue;
      await broke('surprise', how, async ({ page, dev, told, view, mend }) => {
        await openApp(page, 'today'); await loadBackup(page, backup);
        // (nothing stored about the best move, so the engine is needed for the question itself)
        const n = await page.evaluate(() => { const l = Object.values(window.__ct.S.deck).filter(x => x.kind === 'sur'); for (const x of l) { delete x.best; x.due = '2000-01-01'; x.retired = false; } location.hash = 'surprise'; return l.length; });
        const said = await told(() => !!document.querySelector('#reload'));
        check(dev, 'surprise: says so, with Try again and Next', said && !!(await page.$('#nx')), `${n} items: ${await view()}`);
        if (!said) return;
        await shot(page, `noends-surprise-${how}`);
        mend(); await page.click('#reload');
        check(dev, 'surprise: Try again asks the question', await waitFor(page, () => window.__tb.inputOn && !document.querySelector('#reload'), 90000), await view());
      });

      // the punish drill: with the stored records the engine is hardly needed; without them nothing can be checked, and that is said
      await broke('punish', how, async ({ page, dev, told, view }) => {
        await openApp(page, 'today'); await loadBackup(page, backup);
        await page.evaluate(() => { location.hash = 'pundrill'; });
        const up = await told(() => !!document.querySelector('#nothing') && window.__tb.inputOn);
        check(dev, 'punish drill: a question is asked', up, await view());
        if (!up) return;
        for (let q = 1; q <= 2; q++) {
          const m = (await legal(page))[0]; await move(page, m.from, m.to);
          const taken = await waitFor(page, () => !!document.querySelector('#nx') || (/Couldn't check/.test(document.querySelector('#msg').textContent) && window.__tb.inputOn), 20000);
          check(dev, `punish drill: answer ${q} is taken`, taken, await view());
          if (!(await page.$('#nx'))) await page.click('#nothing');
          if (!(await waitFor(page, () => !!document.querySelector('#nx'), 20000))) { check(dev, `punish drill: ${q} has Next`, false, await view()); return; }
          await page.click('#nx');
          check(dev, `punish drill: Next goes on after ${q}`, await told(() => (!!document.querySelector('#nothing') && window.__tb.inputOn) || !!document.querySelector('#hub')), await view());
          if (await page.$('#hub')) break;
        }
        await shot(page, `noends-punish-${how}`);
      });
      await broke('punishlive', how, async ({ page, ctx, dev, told, view }) => {
        await ctx.route(/data\/conv-ok\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"games":[],"items":{}}' }));
        await openApp(page, 'today'); await loadBackup(page, backup);
        await page.evaluate(() => { window.__ct.S.meta.convOk = {}; location.hash = 'pundrill'; });
        // (no engine and an empty check file: the positions still prove themselves on the board, so this is an ordinary question)
        const asked = await told(() => !!document.querySelector('#nothing') && !!window.__tb && !!window.__tb.inputOn);
        check(dev, 'punish drill with no engine and an empty check file: a question on screen', asked && /Is there a punishment\?/.test(await view()), await view());
        await shot(page, `noends-punishlive-${how}`);
        if (!asked) return;
        await page.click('#nothing');
        const on = await told(() => !!document.querySelector('#nx'));
        check(dev, 'punish drill with no engine: an answer is judged, and Next goes on', on, await view());
      });
    }
  }

  /* -- a stranger with no games: every such page says why it is empty; and a data file that does not come -- */
  if (parts.includes('empty')) {
    const empty = async ({ page, ctx, dev, en, errs }) => {
      await page.goto(`${url}/?dev&fresh#boss`); await waitFor(page, () => window.__boot === ''); await sleep(page, 1500);
      for (const [hash, want] of [['boss', /Import your games/i], ['deck', /Import your games/i], ['convert', /Import your games/i], ['trophies', /None yet/]]) {
        await page.evaluate(h => { location.hash = h; }, hash); await sleep(page, 1200);
        const s = await page.evaluate(() => ({ text: document.querySelector('#view').innerText.replace(/\s+/g, ' ').trim(), back: !!document.querySelector('#view .topbar .x, #view .topbar button, #view .topbar a') }));
        check(dev, `empty ${hash}: says why, with a way back`, s.back && s.text.length > 10 && !/converted every|0 of 0|Nothing due/.test(s.text) && (!en || want.test(s.text)), JSON.stringify(s));
        if (!en) { const e = await visibleEnglish(page, []); check(dev, `empty ${hash}: Hebrew`, e.length === 0, e.join(' | ')); }
        await shot(page, `noends-empty-${hash}-${dev}`);
      }
      // a page that waits for games has one button, and it goes to where they are brought in
      for (const hash of ['bcdrill', 'thrdrill', 'swapdrill', 'pundrill', 'rcdrill', 'calc', 'boss', 'deck', 'convert']) {
        await page.evaluate(h => { location.hash = h; }, 'train'); await sleep(page, 500);
        await page.evaluate(h => { location.hash = h; }, hash); await sleep(page, 1500);
        const s = await page.evaluate(() => ({ text: document.querySelector('#view').innerText.replace(/\s+/g, ' ').trim(), btns: [...document.querySelectorAll('#view button:not(.x):not(.alt)')].filter(b => b.offsetParent && !b.closest('.topbar, nav, .tabs')).map(b => b.id) }));
        const says = /Import your games|ייבא/.test(s.text);
        check(dev, `empty ${hash}: what it asks for has a button`, !says || (s.btns.length === 1 && s.btns[0] === 'enext'), JSON.stringify(s));
        if (!says || s.btns[0] !== 'enext') continue;
        await shot(page, `noends-empty-button-${hash}-${dev}`);
        await page.click('#enext'); await sleep(page, 700);
        check(dev, `empty ${hash}: the button goes to Import`, await page.evaluate(() => location.hash === '#import' && document.querySelector('#view').innerText.length > 40), await page.evaluate(() => location.hash));
      }
      await openApp(page, 'today'); errs.clear();
      for (const [hash, file] of [['models', /data\/models\.json/], ['trades', /data\/trades\.json/]]) {
        await ctx.route(file, r => r.abort('internetdisconnected'));
        await page.evaluate(h => { location.hash = h; }, hash);
        const said = await waitFor(page, () => !!document.querySelector('#dataretry'), 15000);
        check(dev, `no data ${hash}: said, with Try again`, said, await page.locator('#view').innerText());
        if (!said) continue;
        if (!en) { const e = await visibleEnglish(page, []); check(dev, `no data ${hash}: Hebrew`, e.length === 0, e.join(' | ')); }
        await shot(page, `noends-nodata-${hash}-${dev}`);
        await ctx.unroute(file); await page.click('#dataretry');
        check(dev, `no data ${hash}: Try again loads it`, await waitFor(page, () => !document.querySelector('#dataretry') && document.querySelector('#view').innerText.length > 60, 15000), await page.locator('#view').innerText());
        await page.evaluate(() => { location.hash = 'today'; }); await sleep(page, 700);
      }
    };
    await session('empty', { phone: true, lang: 'en' }, empty);
    await session('empty-he', { phone: true, lang: 'he' }, empty);
  }

  /* -- sparring: the page after the last round -- */
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (parts.includes('spar') && !backup) console.log('noends: CT_BACKUP is not set, the sparring part is not run');
  if (parts.includes('spar') && backup) {
    const spar = async ({ page, dev, phone, en, errs }, fromPlan) => {
      await openApp(page, 'today'); await loadBackup(page, backup); await alapinOn(page); errs.clear();
      await page.evaluate(() => { location.hash = 'spar'; }); await sleep(page, 2000);
      await page.click('#spall'); await sleep(page, 1500);
      for (let round = 0; round < 3; round++) {
        for (let g = 0; g < 100; g++) { // the line, from memory
          const s = await page.evaluate(() => ({ input: !!(window.__tb && window.__tb.inputOn), fen: window.__tb && window.__tb.fen(), end: !!document.querySelector('#playon'), cont: !!document.querySelector('#cont'), t: window.__ct.spar && window.__ct.spar.target }));
          if (s.end) break;
          if (s.cont) { await page.click('#cont'); await sleep(page, 500); continue; }
          if (!s.input) { await sleep(page, 200); continue; }
          const m = new Chess(s.fen).move(s.t.moves.split(' ')[plyOf(s.fen)]);
          await move(page, m.from, m.to);
        }
        // the play-out: round 1 stopped at once, the last one after one move of his (so there is a game with a verdict)
        await page.click('#playon'); await waitFor(page, () => document.body.dataset.poReady === '1', 120000);
        if (round === 2) {
          const u = await page.evaluate(() => window.__tb.fen()), m = new Chess(u).moves({ verbose: true })[0];
          await move(page, m.from, m.to); await waitFor(page, () => document.body.dataset.poReady === '1' || !!document.querySelector('#spverdict'), 120000);
        }
        if (await page.$('#exit') && !await page.$('#spverdict')) await page.click('#exit');
        await waitFor(page, () => !!document.querySelector('#act #nx'), 120000);
        if (round < 2) { await page.click('#nx'); await sleep(page, 1200); }
      }
      if (fromPlan) await page.evaluate(() => { window.__ct.S.fromPlan = true; });
      await page.click('#nx'); await sleep(page, 1500);
      const sum = await page.evaluate(() => ({ head: document.querySelector('.hero h2')?.textContent || '', main: [...document.querySelectorAll('#view .actions button:not(.alt)')].map(b => b.id), quiet: [...document.querySelectorAll('#view .actions button.alt')].map(b => b.id), rows: document.querySelectorAll('#sprows [data-r]').length }));
      check(dev, `spar${fromPlan ? ' from the plan' : ''}: a sentence, one main button, one quiet one`, /3 of 3|of 3|מתוך/.test(sum.head) && sum.rows === 3 && sum.main.length === 1 && sum.main[0] === (fromPlan ? 'plannext' : 'hub') && sum.quiet.length === 1, JSON.stringify(sum));
      if (!en) { const e = await visibleEnglish(page, opponentNames()); check(dev, 'spar summary: Hebrew', e.length === 0, e.join(' | ')); }
      await shot(page, `noends-spar-summary${fromPlan ? '-plan' : ''}-${dev}`);
      // every row opens its game, and Analyse shows all of it, with the way back to the summary
      for (let k = 0; k < 3; k++) {
        await page.evaluate(() => { document.querySelector('#spshow').hidden = true; });
        await page.click(`#sprows [data-r="${k}"]`); await sleep(page, 900);
        check(dev, `spar: row ${k + 1} shows its game`, await page.evaluate(() => !document.querySelector('#spshow').hidden && !!document.querySelector('#spshow .cm-chessboard') && !!document.querySelector('#spshowt').textContent.trim()));
      }
      await shot(page, `noends-spar-row-${dev}`);
      const n = await page.evaluate(() => { const r = window.__ct.spar.sess.rounds[2]; return r.ucis.length + (r.record ? r.record.plies.length : 0); });
      await page.click('#spgame');
      check(dev, 'spar: Analyse opens the whole game', await waitFor(page, k => location.hash === '#analysis' && document.querySelectorAll('#mv button[data-i]').length === k, 30000, n), n);
      await page.click('.topbar .x'); await sleep(page, 1500);
      check(dev, 'spar: Back returns to the summary', await page.evaluate(() => !!document.querySelector('#sprows')));
      if (fromPlan) { await page.click('#plannext'); await sleep(page, 2500); check(dev, 'spar from the plan: Next in plan leaves the summary', await page.evaluate(() => !document.querySelector('#sprows'))); }
      else { await page.click('#hub'); await sleep(page, 1500); check(dev, 'spar: Done goes to the picker', await page.evaluate(() => !!document.querySelector('#spall'))); }
      check(dev, 'spar: no console errors', errs.list.length === 0, [...new Set(errs.list)].slice(0, 3).join(' | '));
    };
    await session('spar', { phone: true, lang: 'en' }, a => spar(a, false));
    await session('spar-plan', { phone: true, lang: 'he' }, a => spar(a, true));
  }

  console.log(fails.length ? `\nnoends: ${fails.length} failed\n${fails.join('\n')}` : '\nnoends: all passed');
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(), browser = await chromium.launch();
  const n = await noends({ url: s.url, browser });
  await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
