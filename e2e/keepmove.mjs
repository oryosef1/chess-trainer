// A move he keeps playing becomes his line, and an opening saved as PGN (docs/specs/2026-12-27-own-openings.md, step 4): the one quiet row on an
// opening's page, its sheet with the position, "No, keep my line", Undo, the week between two rows, the move the engine calls weak (the engine
// stood in for with window.__ct.retrySearch), the saved file, and the Undo of notes that came without a line. Every game and note is made up.
//   CT_E2E=keepmove node e2e/run.mjs   (CT_ONLY=phone-en picks devices; CT_SHOTS=<dir> saves the screens)
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, errors, visibleEnglish, noHorizontalScroll, tapMore, openFold } from './helpers.mjs';

const DEVICES = [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['wide-en', false, 'en']];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WEEK = 8 * 24 * 60 * 60 * 1000;
const RIVAL = 'Quillon';

// moves and how many games of White had them
const games = list => list.flatMap(([moves, n], k) => Array.from({ length: n }, (_, i) => ({ id: `made-${k}-${i}`, color: 'w', san: moves.split(' '), uci: [], ev: [],
  result: 'draw', end: 1700000000 + k * 100 + i, tc: '600', opp: RIVAL, oppElo: 1000, myElo: 1000 })));
const BC5 = 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3', SIC = 'e4 c5 Nf3', KNIGHT = 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5';
const fenAfter = moves => { const c = new Chess(); for (const m of moves.split(' ')) c.move(m); return c.fen(); };
const NOTE_PGN = '[Event "Made up"]\n[Orientation "white"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 {A word added later.} *';

export async function keepmove({ url, browser }) {
  let fails = 0;
  const check = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} keepmove: ${name}${ok ? '' : '  <= ' + String(info).slice(0, 500)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, shots = process.env.CT_SHOTS || null;

  for (const [dev, phone, lang] of DEVICES) {
    if (only && !only.includes(dev)) continue;
    const en = lang === 'en';
    const d = await launch({ phone, lang, baseURL: url, browser }), page = d.page, errs = errors(page);
    const go = async (h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); };
    const tap = async sel => { await page.waitForSelector(sel, { timeout: 30000 }); await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(200); if (phone) await page.tap(sel); else await page.click(sel); await sleep(500); };
    const snap = async name => { if (shots) await page.screenshot({ path: `${shots}/keepmove-${dev}-${name}.png` }); };
    const fine = async (what, root = '#view') => {
      const s = await noHorizontalScroll(page);
      check(`${dev} ${what}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`);
      if (en) return;
      await sleep(300);
      const left = (await visibleEnglish(page, [], root)).filter(x => !/^[\w-]+$/.test(x));
      check(`${dev} ${what}: no English left`, !left.length, JSON.stringify(left.slice(0, 6)));
    };
    const text = sel => page.evaluate(q => (document.querySelector(q)?.innerText || '').replace(/[⁦⁩]/g, '').replace(/\s+/g, ' ').trim(), sel);
    const row = async () => { await page.waitForSelector('#view #keeprow', { timeout: 30000 }).catch(() => {}); return text('#view #opkeep'); };
    // how many lines of text the row takes, its two sentences together
    const tall = () => page.evaluate(() => [...document.querySelectorAll('#keeprow .optext > *')].reduce((n, e) => n + Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), 0));
    const noRow = async () => { await sleep(1800); return !(await page.$('#view #keeprow')); };
    // (his changes to White: the starter lines keep theirs apart, js/app.js ownDocId)
    const own = () => page.evaluate(() => JSON.parse(JSON.stringify(Object.values(window.__ct.S.deck).find(x => x.kind === 'own') || {})));
    const play = list => page.evaluate(g => { window.__ct.S.games = g; }, games(list));
    // the answers so far are more than a week old
    const weekLater = ms => page.evaluate(w => { const d = Object.values(window.__ct.S.deck).find(x => x.kind === 'own'); for (const k of Object.values((d && d.keep) || {})) k.at -= w; }, ms);
    const again = async route => { await go('openings', 700); await go(route); };
    try {
      await page.goto(`${url}/?dev&fresh#openings`);
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 90000 });
      await sleep(1200);
      // the engine: 4.Ng5 is weak here (53% falls to 37%), everything else is fine
      const engine = () => page.evaluate(async ([before, after]) => {
        const { Chess } = await import('/lib/chess.js'), pos = f => f.split(' ').slice(0, 3).join(' ');
        window.__ct.retrySearch = async (f, o) => {
          // the look at his move and the line's together, in that order: his is the worse one
          if (o && o.only) return { l: o.only.map((u, i) => ({ t: 'cp', v: i ? 40 : -150, dp: 10, pv: [u] })) };
          const m = new Chess(f).moves({ verbose: true })[0];
          return { l: [{ t: 'cp', v: pos(f) === pos(after) ? -150 : pos(f) === pos(before) ? 40 : 30, dp: 10, pv: [m.from + m.to] }] };
        };
      }, [fenAfter('e4 e5 Nf3 Nc6 Bc4 Nf6'), fenAfter(KNIGHT)]);
      await engine();
      errs.clear();
      const route = await page.evaluate(() => window.__ct.TREES.white.route);

      // four games are not enough
      await play([[BC5, 4]]); await go(route);
      check(`${dev} four games: no row`, await noRow());

      await play([[BC5, 8], [SIC, 6]]); await again(route);
      let said = await row();
      check(`${dev} the row: the move, the games, and the question`, !en || said === 'You often play 4.d3 (8 games). After 3...Bc5. Keep it?', said);
      check(`${dev} the row on a page wrote nothing to his data`, await page.evaluate(() => !Object.values(window.__ct.S.deck).some(x => x.kind === 'ownseen')));
      let lines = await tall();
      check(`${dev} the row takes two lines at most`, lines <= 2, lines);
      check(`${dev} one row, not a pop-up`, (await page.$$('#view #keeprow')).length === 1 && !(await page.$('#ownsheet')));
      await snap('row'); await fine('the opening page with the row');
      check(`${dev} a row in sight: More says nothing of it`, !(await page.$('#view .opmorehint')));

      await tap('#view #keeprow'); await page.waitForSelector('#ownsheet #owngo', { timeout: 30000 }); await sleep(600);
      await snap('sheet'); await fine('the sheet', '#ownsheet');
      const sheet = await page.evaluate(() => ({ title: document.querySelector('#ownsheet .sh b').textContent, board: !!document.querySelector('#ownsheet .keeppos svg'), moves: document.querySelector('#ownsheet .keeppos p')?.textContent,
        main: document.querySelector('#owngo').textContent, no: document.querySelector('#ownno').textContent }));
      const box = await page.evaluate(() => { const r = document.querySelector('#ownsheet .keeppos .board').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      check(`${dev} its board is square`, box[0] === box[1] && box[0] >= 200, box.join('x'));
      check(`${dev} the sheet shows the position and the moves to it`, sheet.board && sheet.moves === '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5', JSON.stringify(sheet));
      check(`${dev} it asks as for any change of a move`, !en || (sheet.title === 'Play 4.d3 from now on?' && sheet.main === 'Play 4.d3' && sheet.no === 'No, keep my line'), JSON.stringify(sheet));
      // closed without an answer: the row stays
      await tap('#ownx');
      check(`${dev} closing it is no answer`, !!(await page.$('#view #keeprow')) && !(await own()).keep);

      await tap('#view #keeprow'); await tap('#ownno'); await sleep(600);
      await snap('refused'); await fine('refused', '#ownsheet');
      check(`${dev} refused: his line stays, with Undo`, (!en || (await text('#ownsheet .sh b')) === 'Your line stays.') && !!(await page.$('#ownundo')), await text('#ownsheet'));
      let doc = await own();
      check(`${dev} the answer is kept with his data, no move changed`, Object.values(doc.keep || {}).map(k => k.yes).join() === 'false' && !Object.keys(doc.ans || {}).length, JSON.stringify(doc));
      await tap('#ownundo');
      said = await row();
      check(`${dev} Undo: asked again`, !en || said.startsWith('You often play 4.d3 (8 games). After 3...Bc5.'), said);
      await tap('#view #keeprow'); await tap('#ownno'); await tap('#ownx');
      await again(route);
      check(`${dev} after an answer no other row in that week`, await noRow());
      await weekLater(WEEK); await again(route);
      said = await row();
      check(`${dev} a week later the next one, never the refused one`, !en || said === 'You often play 2.Nf3 (6 games). After 1...c5. Keep it?', said);
      await snap('next');

      await tap('#view #keeprow'); await page.waitForSelector('#ownsheet #owngo', { timeout: 30000 }); await sleep(600);
      await snap('sheet-lines'); await fine('the sheet of a move that stops lines', '#ownsheet');
      await tap('#owngo'); await sleep(900);
      await snap('kept'); await fine('kept', '#ownsheet');
      check(`${dev} kept: it says the move is his`, !en || (await text('#ownsheet .sh b')) === '2.Nf3 is your move now.', await text('#ownsheet'));
      doc = await own();
      check(`${dev} and it is written as a change`, Object.values(doc.ans || {}).some(a => a.san === 'Nf3' && a.was === 'c3' && !a.off), JSON.stringify(doc.ans));
      await tap('#ownundo'); await sleep(900);
      doc = await own();
      check(`${dev} Undo takes the change and the answer back`, !Object.values(doc.ans || {}).some(a => !a.off) && Object.values(doc.keep || {}).filter(k => !k.off).length === 1, JSON.stringify(doc));
      await row(); await tap('#view #keeprow'); await tap('#owngo'); await tap('#ownx'); await sleep(900);
      check(`${dev} kept again: no other row`, await noRow());

      // a weak move is never offered: the line is named as better
      await weekLater(WEEK); await play([[KNIGHT, 10]]); await again(route);
      said = await row();
      check(`${dev} a weak move: the line is named, nothing to keep`, !en || said === 'You often play 4.Ng5 (10 games). After 3...Nf6, your 4.d3 is better.', said);
      lines = await tall();
      check(`${dev} that row too`, lines <= 2, lines);
      await snap('better'); await fine('the row of a weak move');
      await tap('#view #keeprow'); await sleep(2000);
      const there = await page.evaluate(() => ({ hash: location.hash, sheet: !!document.querySelector('#ownsheet'), lesson: window.__ct.line ? window.__ct.line.moves.join(' ') : '' }));
      check(`${dev} a tap goes to that line, with nothing to answer`, !there.sheet && (there.hash !== `#${route}` || there.lesson.startsWith('e4 e5 Nf3 Nc6 Bc4 Nf6 d3')), JSON.stringify(there));
      await snap('line');
      await again(route);
      check(`${dev} looked at once, not asked again`, await noRow());

      // Save as PGN
      await openFold(page, 'opmore'); await sleep(400);
      await page.evaluate(() => document.querySelector('#ownpgn').scrollIntoView({ block: 'center' }));
      await snap('more'); await fine('More');
      const [file] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), tapMore(page, '#ownpgn')]);
      const pgn = readFileSync(await file.path(), 'utf8');
      await sleep(400); await snap('saved'); await fine('saved');
      check(`${dev} the file is named for the opening and the day`, /^chess-trainer-white-lines-\d{4}-\d\d-\d\d\.pgn$/.test(file.suggestedFilename()), file.suggestedFilename());
      check(`${dev} it holds his colour, the chapters and his changed move`, pgn.includes('[Orientation "white"]') && pgn.includes('[ChapterName "The Italian Game: 3.Bc4"]') && /1\. e4[^*]*c5 2\. Nf3/.test(pgn.replace(/\s+/g, ' ')), pgn.slice(0, 600));
      check(`${dev} and no name, game or link`, !pgn.includes(RIVAL) && !pgn.includes('http') && !/made-\d/.test(pgn), pgn.slice(0, 600));
      check(`${dev} saying so`, !en || (await text('body')).includes('PGN saved.'), '');

      // notes that come with no new line are in "Your changes": the line is imported, then the same line with a note
      const bring = async (text, off) => {
        await go('openings', 700); await openFold(page, 'opmore'); await tapMore(page, '#ownimport'); await page.waitForSelector('#ownsheet #oitext', { timeout: 30000 });
        await page.fill('#oitext', text); await tap('#oicheck'); await page.waitForSelector('#ownsheet #oiadd', { state: 'attached', timeout: 90000 }); await sleep(700);
        if (off) { await tap('#oistart [data-v="off"]'); await sleep(300); } // (the app's lines hold this one: it is added as his once theirs are off)
        await tap('#oiadd'); await sleep(900); await tap('#ownx');
      };
      await bring(NOTE_PGN.replace(/ \{[^}]*\}/, ''), true); await bring(NOTE_PGN);
      const notes = () => page.evaluate(() => JSON.stringify(Object.values(window.__ct.S.deck).filter(x => x.kind === 'ownnote')));
      check(`${dev} the note is added`, (await notes()).includes('A word added later.'), await notes());
      await go('openings', 700); await openFold(page, 'opmore'); await tapMore(page, '#ownlist'); await page.waitForSelector('#ownrows', { timeout: 30000 }); await sleep(600);
      await snap('changes'); await fine('Your changes', '#ownsheet');
      const first = await text('#ownrows .orgone');
      check(`${dev} Your changes lists the note that came alone`, !en || first.startsWith('1 note from a PGN file'), await text('#ownrows'));
      await tap('#ownrows [data-u="0"]'); await sleep(600);
      check(`${dev} its Undo takes it`, !(await notes()).includes('A word added later.') && !(await text('#ownsheet')).includes('note from a PGN'), await notes());

      // a page already at 12 actions (the made-up profile with the long White page, a move due): the row goes under More, which says so
      await page.goto(`${url}/?dev#openings`);
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 90000 });
      await sleep(1200); await engine();
      await page.evaluate(() => { const { TREES, regOf, cardsOf } = window.__ct, T = TREES.white, id = [...regOf(T).cards.keys()][0];
        cardsOf(T)[id] = { S: 3, D: 4, due: '2000-01-01', reps: 1, lapses: 0, learnedAt: 1, last: 1 }; });
      await play([[BC5, 8]]); await go(route);
      await page.waitForSelector('#view #opmore #keeprow', { state: 'attached', timeout: 30000 }).catch(() => {}); await sleep(600);
      const full = () => page.evaluate(() => {
        const shown = e => e.checkVisibility() && e.getBoundingClientRect().width > 0, s = document.querySelector('#view #opmore > summary'), h = s.querySelector('.opmorehint');
        return { actions: [...document.querySelectorAll('#view a[href], #view button, #view summary, #view input, #view select, #view textarea')].filter(shown).length, open: s.parentElement.open,
          says: s.textContent.replace(/[⁦⁩‏]/g, ''), hint: !!h && shown(h), size: h ? getComputedStyle(h).fontSize : '', first: document.querySelector('#view #opmore .opmorebody > :first-child')?.id };
      });
      let at = await full();
      check(`${dev} a full page: the row is under More, first there`, at.first === 'opkeep' && !at.open, JSON.stringify(at));
      check(`${dev} and still 12 actions`, at.actions === 12, JSON.stringify(at));
      check(`${dev} the closed More says so`, at.hint && (!en || at.says === 'More, You often play 4.d3'), JSON.stringify(at));
      if (phone) check(`${dev} in 14px`, at.size === '14px', at.size);
      await snap('full'); await fine('the full page');
      await tap('#view #opmore > summary'); await page.evaluate(() => document.querySelector('#keeprow').scrollIntoView({ block: 'center' })); await sleep(300);
      at = await full();
      check(`${dev} opened: the row, and no hint over it`, at.open && !at.hint && !!(await page.$('#view #keeprow')), JSON.stringify(at));
      await snap('full-open'); await fine('the full page with More open');
      await tap('#view #keeprow'); await tap('#ownno'); await tap('#ownx'); await sleep(1800);
      at = await full();
      check(`${dev} answered: no hint and no row`, !(await page.$('#view .opmorehint')) && !(await page.$('#view #keeprow')), JSON.stringify(at));
      check(`${dev} no page or console error`, errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(`${dev} the walk ran`, false, e.message.split('\n')[0]); await snap('broke'); }
    await d.close();
  }
  return fails;
}
