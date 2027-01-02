// Your own openings, step 1 (docs/specs/2026-12-27-own-openings.md): "Change a move" from a line's page and the analysis board, the card that
// stays, Undo from "Your changes", "Add this line", "Remove this line", the offer on the last page of a game review (CT_BACKUP), and on a fake
// database: two devices whose different changes both stay, and a reload. CT_OLD=<a folder with an older release>: that page on the same database
// neither breaks nor touches the changes.
//   CT_BACKUP=... CT_E2E=own node e2e/run.mjs   (CT_ONLY=phone-en picks devices; CT_SHOTS=<dir> saves the screens)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, visibleEnglish, opponentNames, noHorizontalScroll, tapMore, openFold } from './helpers.mjs';
import { serve } from './serve.mjs';
import { dbServer, installFake } from './fakefb.mjs';

const DEVICES = [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['wide-en', false, 'en']];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const posOf = fen => fen.split(' ').slice(0, 3).join(' ');
const after = sans => { const c = new Chess(); for (const s of sans) c.move(s); return c; };
const open1 = d => (d && d.__json ? JSON.parse(d.__json) : d) || null;

// a move of the side to move after `path` that no line of `lines` (SAN strings) plays in that position, a developing one where there is one
function freeMove(path, lines) {
  const c = after(path), pos = posOf(c.fen()), used = new Set();
  for (const m of lines) {
    const x = new Chess(), l = m.split(' ');
    for (const san of l) { if (posOf(x.fen()) === pos) used.add(san); x.move(san); }
  }
  const free = c.moves().filter(s => !used.has(s) && !/[+#x=]/.test(s));
  return ['Nc3', 'd3', 'h3', 'a3', 'Be2', 'a6', 'h6', 'Nc6', 'd6', 'g6'].find(s => free.includes(s)) || free[0];
}

export async function own({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + String(extra).replace(/\n/g, ' | ').slice(0, 500)}`); };
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const old = process.env.CT_OLD && existsSync(join(process.env.CT_OLD, 'index.html')) ? process.env.CT_OLD : null;
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, shots = process.env.CT_SHOTS;
  for (const [dev, phone, lang] of DEVICES) {
    if (only && !only.includes(dev)) continue;
    const en = lang === 'en', ign = [...opponentNames(), 'chess.com', 'lichess'];
    // one page and what is done with it
    const device = async () => {
      const d = await launch({ phone, lang, baseURL: url, browser }), page = d.page;
      const go = async (h, ms = 1000) => { await page.evaluate(() => { location.hash = 'today'; }); await sleep(400); await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); };
      const tap = async sel => { await page.waitForSelector(sel, { timeout: 15000 }); await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(200); if (phone) await page.tap(sel); else await page.click(sel); await sleep(350); };
      const more = async (sel, fold) => { await openFold(page, fold); await tapMore(page, sel); await sleep(700); };
      const snap = async name => { if (shots) await page.screenshot({ path: `${shots}/own-${dev}-${name}.png` }); };
      const fine = async (what, root) => {
        const s = await noHorizontalScroll(page); check(`${dev} ${what}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`);
        if (en) return;
        await sleep(300);
        const left = (await visibleEnglish(page, ign, root)).filter(x => !/^[\w-]+$/.test(x)); check(`${dev} ${what}: no English left`, !left.length, JSON.stringify(left.slice(0, 6)));
      };
      const mv = async san => {
        const fen = await page.evaluate(() => window.__tb.fen()), m = new Chess(fen).move(san);
        await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]); await sleep(450);
      };
      const tree = key => page.evaluate(k => { const T = window.__ct.TREES[k]; return { key: T.key, side: T.side, route: T.route, line: T.line, lines: T.P.map(P => ({ id: P.id, moves: P.moves, own: P.own || null, name: P.name })) }; }, key);
      const toStart = async () => { for (let i = 0; i < 40 && await page.$('#view #aprev:not([disabled])'); i++) await tap('#view #aprev'); };
      const sheet = () => page.evaluate(() => { const s = document.querySelector('#ownsheet'); return s ? { title: s.querySelector('.sh b').textContent, text: s.querySelector('.sheet').innerText, main: s.querySelectorAll('.shacts button:not(.alt)').length, wide: s.querySelector('.sheet').scrollWidth > s.querySelector('.sheet').clientWidth + 1 } : null; });
      // the sheet must be what a tap at its button's place reaches (the analysis board is a layer over the page)
      const onTop = sel => page.evaluate(q => { const b = document.querySelector(q); if (!b) return false; const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (e === b || b.contains(e)) && r.bottom <= innerHeight + 1 && r.height >= 40; }, sel);
      return { ...d, go, tap, more, snap, fine, mv, tree, sheet, onTop, toStart, errs: errors(page) };
    };

    /* ---- a fresh profile (the starter repertoire), memory mode ---- */
    {
      const d = await device(), { page, go, tap, more, snap, fine, mv, tree, sheet, onTop, toStart, errs } = d;
      try {
        await page.goto(`${url}/?dev&fresh#openings`);
        await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 60000 });
        await sleep(1200); errs.clear();
        const T0 = await tree('white'), L = T0.lines[0], sans = L.moves.split(' '), PLY = 4;
        const path = sans.slice(0, PLY), was = sans[PLY], all = T0.lines.map(x => x.moves), san = freeMove(path, all);
        const text = i => JSON.stringify(i);
        // the line is learned, so the replaced move has a card with a history
        const card = await page.evaluate(([id, fen, was]) => {
          const c = window.__ct, T = c.TREES.white;
          c.S.deck['k-' + id] = { id: 'k-' + id, kind: 'caro2', piece: id, due: '2026-01-01', step: 1, reps: 2, lapses: 0, learnedAt: Date.now() - 40 * 864e5, last: Date.now() - 5 * 864e5 };
          c.S.meta.cardsV = 0; c.ensureCards();
          const reg = c.regOf(T), cid = [...(reg.byPos.get(fen) || [])].find(x => reg.cards.get(x).san === was);
          if (!cid || !c.cardsOf(T)[cid]) return null;
          Object.assign(c.cardsOf(T)[cid], { due: '2026-01-01', reps: 7 });
          return { id: cid, data: JSON.stringify(c.cardsOf(T)[cid]) };
        }, [L.id, posOf(after(path).fen()), was]);
        check(`${dev} the move to be replaced has a card`, !!card, was);

        // 1. "Change a move" from the line's page
        await go(`${T0.line}-${L.id}`);
        await more('#ownchange', 'lmore');
        await page.waitForSelector('#anaview #aprev', { timeout: 30000 }); await sleep(1500);
        check(`${dev} the analysis board says how to change it`, !!(await page.$('#anaview .opnown')));
        for (let i = sans.length; i > PLY; i--) { await tap('#anaview #aprev'); }
        check(`${dev} a move of the lines offers nothing`, !(await page.$('#anaview #ownoffer')));
        await mv(san);
        await page.waitForSelector('#anaview #ownoffer', { timeout: 15000 });
        await page.evaluate(() => document.querySelector('#anaview #ownoffer').scrollIntoView({ block: 'center' })); await sleep(300);
        await snap('offer'); await fine('the offer', '#anaview #opening');
        check(`${dev} the offer is a second button, not the main one`, await page.$eval('#anaview #ownoffer', b => b.classList.contains('alt')));
        await tap('#anaview #ownoffer'); await sleep(2500); // (the engine's answer on the move comes meanwhile, if it comes)
        const s1 = await sheet();
        check(`${dev} the sheet asks, with one main button`, s1 && s1.main === 1 && !s1.wide && (!en || (s1.title.includes(`3.${san}`) && s1.text.includes(`It replaces 3.${was}.`))), text(s1));
        check(`${dev} the sheet is over the board and its button can be tapped`, await onTop('#owngo'));
        await snap('ask'); await fine('the question', '#ownsheet');
        await tap('#owngo');
        const s2 = await sheet();
        check(`${dev} it says the move is his now`, s2 && (!en || s2.title === `3.${san} is your move now.`) && !!(await page.$('#ownundo')), text(s2));
        await snap('done'); await fine('done', '#ownsheet');
        await tap('#ownx');
        check(`${dev} the offer goes once it is his move`, !(await page.$('#anaview #ownoffer')));
        const T1 = await tree('white'), pre = path.join(' ') + ' ';
        check(`${dev} no line plays the old move there, one plays the new`, !T1.lines.some(x => (x.moves + ' ').startsWith(pre + was + ' ')) && T1.lines.some(x => x.moves.startsWith(pre + san)), text(T1.lines.map(x => x.moves).filter(m => m.startsWith(pre)).slice(0, 4)));
        const kept = await page.evaluate(id => { const c = window.__ct, T = c.TREES.white; return { data: JSON.stringify(c.cardsOf(T)[id] || null), due: c.treeDue(T).includes(id), shown: c.regOf(T).cards.has(id) }; }, card.id);
        check(`${dev} the old move's card keeps its history and is not asked`, kept.data === card.data && !kept.due, text([card, kept]));
        await go(`${T0.line}-${L.id}`);
        const listed = T1.lines.find(x => x.id === L.id);
        check(`${dev} the line's page still opens, and shows the moves that are left`, !!(await page.$('#view h1, #view .topbar')) && (!listed || !listed.moves.split(' ').includes(was) || !(listed.moves + ' ').startsWith(pre + was)), text(listed));
        await snap('linecut'); await fine('the line that ends early', '#view');

        // 2. "Your changes" and Undo
        await go('openings');
        await more('#ownlist', 'opmore');
        const rows = await page.$$eval('#ownrows .item', a => a.map(x => x.innerText.replace(/\s+/g, ' ')));
        check(`${dev} "Your changes" has the change`, rows.length === 1 && rows[0].includes(`3.${san}`) && rows[0].includes(`3.${was}`), text(rows));
        check(`${dev} its Undo can be tapped`, await onTop('#ownrows [data-u="0"]'));
        await snap('changes'); await fine('the list', '#ownsheet');
        await tap('#ownrows [data-u="0"]');
        check(`${dev} after Undo the list is empty`, !(await page.$('#ownrows')) && !!(await page.$('#ownsheet')));
        await tap('#ownx');
        const T2 = await tree('white');
        check(`${dev} after Undo the lines are as before`, text(T2.lines) === text(T0.lines), text([T2.lines.length, T0.lines.length]));
        check(`${dev} and the card is asked again`, await page.evaluate(id => { const c = window.__ct; return c.treeDue(c.TREES.white).includes(id) && c.cardsOf(c.TREES.white)[id].reps === 7; }, card.id));
        check(`${dev} no row for changes when there are none`, !(await page.$('#ownlist')));

        // 3. "Add this line": another answer of Black's, and his move against it
        const reply = freeMove(sans.slice(0, 3), all), mine = freeMove([...sans.slice(0, 3), reply], all);
        await go('analysis', 1800); await toStart(); // (the board keeps the last position looked at)
        for (const m of [...sans.slice(0, 3), reply, mine]) await mv(m);
        await page.waitForSelector('#view #ownoffer', { timeout: 15000 });
        await page.evaluate(() => document.querySelector('#view #ownoffer').scrollIntoView({ block: 'center' })); await sleep(300);
        await snap('addoffer');
        await tap('#view #ownoffer'); await sleep(2000);
        const s3 = await sheet();
        check(`${dev} "Add this line" asks, with one main button`, s3 && s3.main === 1 && (!en || s3.title === 'Add this line?'), text(s3));
        await snap('addask'); await fine('the question on a new line', '#ownsheet');
        await tap('#owngo'); await tap('#ownx');
        const T3 = await tree('white'), added = T3.lines.filter(x => x.own);
        check(`${dev} one line of his own is in the lines`, added.length === 1 && T3.lines.length === T0.lines.length + 1 && added[0].moves === [...sans.slice(0, 3), reply, mine].join(' '), text(added));
        const P = added[0];
        await go(T3.route);
        check(`${dev} the opening's page lists it`, !!(await page.$(`#view [data-p="${P.id}"]`)));
        await page.evaluate(id => { const row = document.querySelector(`#view [data-p="${id}"]`); if (!row) return; row.closest('details').open = true; row.scrollIntoView({ block: 'center' }); }, P.id); await sleep(400);
        await snap('listed'); await fine('the opening page with his line', '#view');

        // 4. "Remove this line" from the line's page
        await go(`${T3.line}-${P.id}`, 1500);
        await snap('ownline'); await fine('his own line', '#view');
        await more('#ownremove', 'lmore');
        check(`${dev} removed, with Undo`, !!(await page.$('#ownundo')) && (await tree('white')).lines.length === T0.lines.length, text(await sheet()));
        await snap('removed'); await fine('removed', '#ownsheet');
        await tap('#ownundo');
        check(`${dev} Undo brings it back, on its own page`, (await tree('white')).lines.length === T0.lines.length + 1 && (await page.evaluate(() => location.hash)) === `#${T3.line}-${P.id}` && !(await page.$('#ownsheet')));
        await more('#ownremove', 'lmore');
        await tap('#ownx'); await sleep(900);
        check(`${dev} closed: back on the opening's page without it`, (await page.evaluate(() => location.hash)) === `#${T3.route}` && (await tree('white')).lines.length === T0.lines.length);
        await go('openings');
        await more('#ownlist', 'opmore');
        const rows2 = await page.$$eval('#ownrows .item', a => a.map(x => x.innerText.replace(/\s+/g, ' ')));
        check(`${dev} "Your changes" has the removed line`, rows2.length === 1 && (!en || rows2[0].includes('Line removed')), text(rows2));
        await snap('changes-removed'); await fine('the list with a removed line', '#ownsheet');
        await tap('#ownrows [data-u="0"]'); await tap('#ownx');
        check(`${dev} Undo from the list brings it back`, (await tree('white')).lines.some(x => x.id === P.id));

        // 5. another first move with White: the tree takes his 1.d4 games, and what belongs to 1.e4 goes until he takes it back
        const games = () => page.evaluate(() => { const c = window.__ct; const left = (id, san) => (c.leftOwnLine({ id, color: 'w', san, end: Date.now() / 1000 }) || {}).say || null; return { d: left('own-d' + Math.random(), ['d4', 'd5', 'Nc3', 'Nf6']), e: left('own-e' + Math.random(), ['e4', 'e5', 'Bc4', 'Nc6']) }; });
        const g0 = await games();
        await go('openings');
        const gambit0 = !!(await page.$('#view a[href="#evans"]'));
        await go('analysis', 1800); await toStart();
        for (const m of ['d4', 'd5', 'c4']) await mv(m);
        await page.waitForSelector('#view #ownoffer', { timeout: 15000 });
        // every line of White's and of the openings that go with 1.e4
        const lost = await page.evaluate(() => ['white', 'najdorf', 'evans', 'vienna'].reduce((n, k) => { const T = window.__ct.TREES[k]; return n + (T.off ? 0 : T.P.length); }, 0));
        await tap('#view #ownoffer'); await sleep(2000);
        const s4 = await sheet();
        check(`${dev} a new first move says what it replaces`, s4 && (!en || (s4.title.includes('1.d4') && s4.text.includes('It replaces 1.e4.'))), text(s4));
        check(`${dev} and how many lines stop, those of the openings it turns off too`, lost > 0 && s4 && (!en || s4.text.includes(`${lost} lines stop here.`)), text([lost, s4 && s4.text]));
        await tap('#owngo'); await tap('#ownx');
        const T4 = await tree('white'), g1 = await games();
        check(`${dev} every White line starts 1.d4`, T4.lines.length > 0 && T4.lines.every(x => x.moves.startsWith('d4')), text(T4.lines.map(x => x.moves)));
        check(`${dev} a 1.d4 game is measured against them, a 1.e4 game is not`, !g0.d && !!g0.e && !!g1.d && !g1.e, text([g0, g1]));
        await go('openings');
        check(`${dev} no 1.e4 gambit is offered to a 1.d4 player`, gambit0 && !(await page.$('#view a[href="#evans"]')));
        await snap('first-move'); await fine('Openings with 1.d4', '#view');
        await more('#ownlist', 'opmore');
        await tap('#ownrows [data-u="0"]'); await tap('#ownx');
        await go('openings');
        check(`${dev} Undo brings 1.e4, its lines and the gambit back`, !!(await page.$('#view a[href="#evans"]')) && (await tree('white')).lines.filter(x => !x.own).every(x => x.moves.startsWith('e4')) && !!(await games()).e);
        check(`${dev} no page or console error`, errs.list.length === 0, errs.list.join(' | '));
      } catch (e) { check(`${dev} the walk on a fresh profile ran`, false, e.message.split('\n')[0]); await snap('broke'); }
      await d.close();
    }

    /* ---- the last page of a game review ---- */
    if (backup) {
      const d = await device(), { page, go, tap, more, snap, fine, sheet, errs } = d;
      try {
        await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
        const rids = await page.evaluate(() => { const c = window.__ct; return [...c.S.games].sort((a, b) => b.end - a.end).filter(g => c.S.cls[g.id] && (c.leftOwnLine(g) || {}).own).slice(0, 12).map(g => g.rid); });
        check(`${dev} the backup has a reviewed game that left the lines by his own move`, rids.length > 0);
        let found = null;
        for (const rid of rids) {
          await go(`game-${rid}`, 2000);
          if (await page.$('#view #ownoffer')) { found = rid; break; }
        }
        check(`${dev} the review offers to play that move from now on`, !!found);
        if (found) {
          await page.evaluate(() => document.querySelector('#view #ownoffer').scrollIntoView({ block: 'center' })); await sleep(300);
          await snap('review'); await fine('the review with the offer', '#krleftbox');
          check(`${dev} the review page still has at most one main button`, (await page.evaluate(() => [...document.querySelectorAll('#view button, #view a.btn, #act button')].filter(b => b.checkVisibility() && !b.classList.contains('alt') && b.closest('#act')).length)) <= 1);
          await tap('#view #ownoffer'); await sleep(1500);
          await snap('review-ask'); await fine('the question from the review', '#ownsheet');
          await tap('#owngo');
          const s = await sheet();
          check(`${dev} changed from the review`, s && !!(await page.$('#ownundo')), JSON.stringify(s && s.title));
          await tap('#ownx');
          check(`${dev} the review no longer offers it`, !(await page.$('#view #ownoffer')));
          await go('openings');
          await more('#ownlist', 'opmore');
          await tap('#ownrows [data-u="0"]'); await tap('#ownx');
          await go(`game-${found}`, 2000);
          check(`${dev} after Undo the review offers it again`, !!(await page.$('#view #ownoffer')));
        }
        check(`${dev} no page or console error (review)`, errs.list.length === 0, errs.list.join(' | '));
      } catch (e) { check(`${dev} the walk from a review ran`, false, e.message.split('\n')[0]); await snap('broke-review'); }
      await d.close();
    } else console.log('own: no CT_BACKUP, the review page is not checked');

    /* ---- a database: two devices, a reload, an older release ---- */
    {
      const db = await dbServer(0, { meta: { v: 1, ccUser: 'own_fixture', games: 'rapid', cfg: 1, rules: false, xp: { total: 10 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: {}, reviews: {}, deck: {} });
      const open = async (base, hash = 'openings') => {
        const d = await device();
        await installFake(d.ctx);
        await d.page.route('https://api.chess.com/**', r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }));
        await d.page.goto(`${base}/?fscache=1&fsurl=${encodeURIComponent(db.url)}&dev=1#${hash}`, { waitUntil: 'commit' });
        await ready(d.page);
        return d;
      };
      const ready = async page => { await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 90000 }); await sleep(1500); };
      // the document of the changes: not the notes (-c1) or the checked moves (-w) kept beside it, which may be written first
      const docOf = () => { const k = Object.keys(db.data.deck || {}).find(x => x.startsWith('own-') && !/-(w|c\d+)$/.test(x)); return k ? { id: k, doc: open1(db.data.deck[k]) } : null; };
      const count = doc => (doc ? { ans: Object.values(doc.ans || {}).filter(e => !e.off).length, lines: Object.values(doc.lines || {}).filter(e => !e.off).length } : null);
      const until = async f => { for (let i = 0; i < 150; i++) { if (f()) return true; await sleep(100); } return false; };
      const board = async (d, sans) => { await d.go('analysis', 1800); await d.toStart(); for (const m of sans) await d.mv(m); await d.page.waitForSelector('#view #ownoffer', { timeout: 15000 }); await d.tap('#view #ownoffer'); await d.tap('#owngo'); await d.tap('#ownx'); };
      let A = null, B = null, C = null, server = null;
      try {
        A = await open(url); B = await open(url);
        const T0 = await A.tree('white'), sans = T0.lines[0].moves.split(' '), all = T0.lines.map(x => x.moves);
        // "Play ... from now on" is offered on the board only for a line of his (docs/specs/2027-01-01-first-run.md): he has learned this one
        await A.page.evaluate(id => { const c = window.__ct, item = { id: 'k-' + id, kind: 'caro2', piece: id, due: '2030-01-01', step: 1, reps: 1, lapses: 0, learnedAt: Date.now(), last: Date.now() }; c.S.deck[item.id] = item; return c.store.put('deck', item.id, item); }, T0.lines[0].id);
        const changed = [...sans.slice(0, 4), freeMove(sans.slice(0, 4), all)];
        const reply = freeMove(sans.slice(0, 3), all), addedPath = [...sans.slice(0, 3), reply, freeMove([...sans.slice(0, 3), reply], all)];
        await board(A, changed);
        check(`${dev} database: the change is written`, await until(() => (count((docOf() || {}).doc) || {}).ans === 1), JSON.stringify(docOf()));
        // B loaded before that write and adds a line of its own
        await board(B, addedPath);
        check(`${dev} two devices: both changes are in the database`, await until(() => { const n = count((docOf() || {}).doc); return n && n.ans === 1 && n.lines === 2; }), JSON.stringify(docOf()));
        const has = async d => { const T = await d.tree('white'); return { changed: T.lines.some(x => x.moves.startsWith(changed.join(' '))), added: T.lines.some(x => x.moves === addedPath.join(' ')), old: T.lines.some(x => (x.moves + ' ').startsWith(sans.slice(0, 5).join(' ') + ' ')) }; };
        const want = h => h.changed && h.added && !h.old;
        await sleep(1500);
        check(`${dev} two devices: the one that wrote last has both at once`, want(await has(B)), JSON.stringify(await has(B)));
        await A.page.reload({ waitUntil: 'commit' }); await ready(A.page);
        check(`${dev} reload: the other has both too`, want(await has(A)), JSON.stringify(await has(A)));
        await B.page.reload({ waitUntil: 'commit' }); await ready(B.page);
        check(`${dev} reload: and the writer still has both`, want(await has(B)), JSON.stringify(await has(B)));
        if (old) {
          const before = JSON.stringify(docOf().doc);
          server = await serve({ rewrite: (p, body) => { const f = join(old, p === '/' ? 'index.html' : p); return existsSync(f) && !/[\\/]$/.test(f) ? readFileSync(f) : body; } });
          C = await open(server.url, 'openings');
          const version = await C.page.evaluate(async () => (await (await fetch('js/version.js')).text()).slice(0, 80));
          const T = await C.tree('white');
          check(`${dev} older release: it starts and shows its own lines`, T.lines.length === T0.lines.length && !T.lines.some(x => x.own), JSON.stringify([version, T.lines.length]));
          // it learns something and saves the settings and the deck
          await C.page.evaluate(id => { const c = window.__ct; const item = { id: 'k-' + id, kind: 'caro2', piece: id, due: '2030-01-01', step: 1, reps: 1, lapses: 0, learnedAt: Date.now(), last: Date.now() }; c.S.deck[item.id] = item; return c.store.put('deck', item.id, item); }, T0.lines[1].id);
          for (const h of ['today', 'white', `whiteline-${T0.lines[0].id}`, 'analysis', 'settings-data', 'openings']) await C.go(h, 700);
          await sleep(1500);
          check(`${dev} older release: the changes in the database are untouched`, JSON.stringify((docOf() || {}).doc) === before);
          check(`${dev} older release: no page or console error`, C.errs.list.length === 0, C.errs.list.join(' | '));
          await A.page.reload({ waitUntil: 'commit' }); await ready(A.page);
          check(`${dev} after it, this release still has both`, want(await has(A)), JSON.stringify(await has(A)));
        } else console.log('own: CT_OLD is not set, the older release is not checked');
        check(`${dev} no page or console error (database)`, !A.errs.list.length && !B.errs.list.length, [...A.errs.list, ...B.errs.list].join(' | '));
      } catch (e) { check(`${dev} the walk on a database ran`, false, e.message.split('\n')[0]); if (A) await A.snap('broke-db'); }
      for (const d of [A, B, C]) if (d) await d.close();
      if (server) await server.close();
      await db.close();
    }
  }
  return fails;
}
