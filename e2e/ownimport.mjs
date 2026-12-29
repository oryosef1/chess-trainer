// Import a PGN (docs/specs/2026-12-27-own-openings.md, step 2): paste and file, the report, White and Black, too many lines, a text with
// nothing in it, a chapter named with HTML (plain text), Add, Undo, the starter lines off and on, nothing of the file in a shared game or
// in an address, and on a fake database: a reload, two devices and what the pages say with no network (the sync line lies over nothing).
// A line's page cuts no button off, and a line named for a chapter of the file keeps its name in Hebrew. Every study here is made up.
//   CT_E2E=ownimport node e2e/run.mjs   (CT_ONLY=phone-en picks devices; CT_SHOTS=<dir> saves the screens)
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { read } from '../js/gamelink.js';
import { cleanName } from '../js/own.js';
import { launch, errors, visibleEnglish, opponentNames, noHorizontalScroll, tapMore, openFold, barClick, loadBackup } from './helpers.mjs';
import { dbServer, installFake } from './fakefb.mjs';

const DEVICES = [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['wide-en', false, 'en']];
const sleep = ms => new Promise(r => setTimeout(r, ms));

const MARK = 'Quillon';
// one game of the seed, so the Games page has its search box
const SEED = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'))[0];
const NASTY = `${MARK} <img src=x onerror=window.__pwn=1>`;
const NAMES = [`${MARK} open`, NASTY, `${MARK} queen side`];
const tags = (chapter, more = '') => `[Event "${MARK} study: ${chapter}"]\n[ChapterName "${chapter}"]\n${more}\n`;
const STUDY = [
  tags(NAMES[0], '[Orientation "white"]\n') + `1. e4 e5 2. Nf3 (2. Nc3 Nc6 3. g3) Nc6 3. Bc4 {${MARK} note <b>bold</b>} Bc5 4. c3 (4. d3 Nf6) *`,
  tags(NAMES[1], '[Orientation "black"]\n') + '1. e4 c6 2. d4 d5 3. e5 (3. Nc3 dxe4) Bf5 *',
  tags(NAMES[2], '[Orientation "black"]\n') + '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 *',
  tags(`${MARK} ending`, '[SetUp "1"]\n[FEN "8/8/8/8/8/8/4k3/4K2R w - - 0 1"]\n') + '1. Rh2+ *',
].join('\n\n');
const D4 = tags(`${MARK} other first move`, '[Orientation "white"]\n') + '1. d4 d5 2. c4 *';
// (a 1.d4 line the app's Queen's Gambit does not have: D4 is the start of its lines, so adding it writes no line of his)
const D4_HIS = tags(`${MARK} his own 1.d4`, '[Orientation "white"]\n') + '1. d4 d5 2. c4 a6 3. cxd5 *';
// 1.e4 e5 as Black, into a profile whose answer to 1.e4 is the Accelerated Dragon (a made-up backup: that opening and nothing else)
const PHILIDOR = tags(`${MARK} e5`, '[Orientation "black"]\n') + '1. e4 e5 2. Nf3 d6 3. d4 *';
const DRAGON = { name: 'dragon.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'chess-trainer', meta: { v: 1, ccUser: 'own_fixture', games: 'rapid', cfg: 1, rep: { w: 'white', e4: 'dragon' }, rules: false, xp: { total: 10 }, introDone: true }, games: [], reviews: [], deck: [] })) };
// a chapter with the name of lines the app has: it stays as the file writes it, in Hebrew too
const KNIGHTS = '[ChapterName "Two Knights"]\n[Orientation "white"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Bc5 5. c3 d6 (5... a6 6. b4 Ba7) 6. b4 Bb6 *';
const SECOND = tags(`${MARK} second`, '[Orientation "white"]\n') + '1. e4 e5 2. Bc4 Nc6 3. Qf3 *';
const C4 = tags(`${MARK} third first move`, '[Orientation "white"]\n') + '1. c4 e5 2. Nc3 *';
const NF3 = tags(`${MARK} fourth first move`, '[Orientation "white"]\n') + '1. Nf3 d5 2. g3 *';
const VIENNA = tags(`${MARK} knight`, '[Orientation "white"]\n') + '1. e4 e5 2. Nc3 Nc6 3. g3 *';

// two chapters of some 600 lines each, more than 1000 together: Black's answers branch (10, then every one, then three), White plays one move
function bigStudy() {
  const chapter = (name, from) => {
    const c = new Chess();
    c.move('e4');
    let left = 750;
    const grow = (depth, replies) => {
      const kids = [];
      for (const b of replies) {
        if (!left) break;
        const black = `${c.moveNumber()}... ${b}`;
        c.move(b);
        const white = `${c.moveNumber()}. ${c.moves()[0]}`;
        c.move(c.moves()[0]);
        const next = depth < 2 ? grow(depth + 1, c.moves().slice(0, depth ? 3 : 40)) : [];
        if (depth === 2) left--;
        kids.push({ black, white, next });
        c.undo(); c.undo();
      }
      return kids;
    };
    // (PGN: a bracket stands in place of the move before it: the other answers come right after the first, then White's move to it)
    const write = kids => {
      if (!kids.length) return '';
      const [a, ...others] = kids;
      return ` ${a.black}${others.map(o => ` (${o.black} ${o.white}${write(o.next)})`).join('')} ${a.white}${write(a.next)}`;
    };
    return tags(name, '[Orientation "white"]\n') + '1. e4' + write(grow(0, c.moves().slice(from, from + 10))) + ' *';
  };
  return chapter(`${MARK} big one`, 0) + '\n\n' + chapter(`${MARK} big two`, 10);
}

export async function ownimport({ url, browser }) {
  let fails = 0;
  const check = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ownimport: ${name}${ok ? '' : '  <= ' + String(info).slice(0, 400)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, shots = process.env.CT_SHOTS || null;
  const ign = [...opponentNames(), ...NAMES.map(cleanName), `${MARK} second`, `${MARK} other first move`, `${MARK} third first move`, `${MARK} knight`, `${MARK} study`, MARK, 'PGN'];
  const big = bigStudy();

  for (const [dev, phone, lang] of DEVICES) {
    if (only && !only.includes(dev)) continue;
    const en = lang === 'en';
    const device = async () => {
      const d = await launch({ phone, lang, baseURL: url, browser }), page = d.page;
      const asked = [];
      page.on('request', r => asked.push(r.url()));
      await d.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin }).catch(() => {});
      const go = async (h, ms = 1000) => { await page.evaluate(() => { location.hash = 'today'; }); await sleep(400); await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); };
      const tap = async sel => { await page.waitForSelector(sel, { timeout: 30000 }); await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(200); if (phone) await page.tap(sel); else await page.click(sel); await sleep(350); };
      const more = async (sel, fold) => { await openFold(page, fold); await tapMore(page, sel); await sleep(700); };
      const snap = async name => { if (shots) await page.screenshot({ path: `${shots}/ownimport-${dev}-${name}.png` }); };
      const mv = async san => {
        const fen = await page.evaluate(() => window.__tb.fen()), m = new Chess(fen).move(san);
        await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]); await sleep(450);
      };
      const toStart = async () => { for (let i = 0; i < 40 && await page.$('#view #aprev:not([disabled])'); i++) await tap('#view #aprev'); };
      // the sheet as he sees it: its title, its text, how many main buttons are in sight, and whether it scrolls sideways
      const sheet = () => page.evaluate(() => {
        const s = document.querySelector('#ownsheet');
        if (!s) return null;
        const main = [...s.querySelectorAll('.shacts button:not(.alt)')].filter(b => b.checkVisibility()).map(b => b.id);
        return { title: s.querySelector('.sh b').textContent, text: s.querySelector('.sheet').innerText, main, wide: s.querySelector('.sheet').scrollWidth > s.querySelector('.sheet').clientWidth + 1 };
      });
      const fine = async (what, root = '#ownsheet') => {
        const s = await noHorizontalScroll(page);
        check(`${dev} ${what}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`);
        if (root === '#ownsheet') { const h = await sheet(); check(`${dev} ${what}: one main button at most, the sheet not wider than itself`, h && h.main.length <= 1 && !h.wide, JSON.stringify(h && [h.main, h.wide])); }
        if (en) return;
        await sleep(300);
        const left = (await visibleEnglish(page, ign, root)).filter(x => !/^[\w-]+$/.test(x));
        check(`${dev} ${what}: no English left`, !left.length, JSON.stringify(left.slice(0, 6)));
      };
      // no element came out of a name in the file, and its script did not run
      const plain = async what => {
        const bad = await page.evaluate(() => ({ ran: window.__pwn || 0, imgs: document.querySelectorAll('img[src="x"], [onerror]').length }));
        check(`${dev} ${what}: a name with HTML in it is only text`, !bad.ran && !bad.imgs, JSON.stringify(bad));
      };
      const lines = () => page.evaluate(() => Object.fromEntries(Object.entries(window.__ct.TREES).filter(([, T]) => !T.off).map(([k, T]) => [k, T.P.map(P => ({ moves: P.moves, own: !!P.own, group: P.group || '', name: P.name }))])));
      const open = async () => { await go('openings'); await more('#ownimport', 'opmore'); await page.waitForSelector('#ownsheet #oitext', { timeout: 30000 }); };
      const paste = async text => { await page.fill('#oitext', text); await tap('#oicheck'); await page.waitForSelector('#ownsheet #oiadd', { state: 'attached', timeout: 90000 }); await sleep(500); };
      const file = async text => { await page.setInputFiles('#oiinput', { name: 'study.pgn', mimeType: 'application/x-chess-pgn', buffer: Buffer.from(text) }); await page.waitForSelector('#ownsheet #oiadd', { state: 'attached', timeout: 90000 }); await sleep(500); };
      const addLabel = () => page.evaluate(() => { const b = document.querySelector('#oiadd'); return b && !b.hidden ? b.textContent : ''; });
      return { ...d, asked, go, tap, more, snap, mv, toStart, sheet, fine, plain, lines, open, paste, file, addLabel, errs: errors(page) };
    };

    /* ---- a fresh profile (the starter repertoire), memory mode ---- */
    {
      const d = await device(), { page, go, tap, more, snap, mv, toStart, sheet, fine, plain, lines, open, paste, file, addLabel, errs, asked } = d;
      try {
        await page.goto(`${url}/?dev&fresh#openings`);
        await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 90000 });
        await sleep(1200); errs.clear();
        const before = await lines();

        // 1. the first screen: one main button, the file; with text, the check
        await open();
        let s = await sheet();
        check(`${dev} first screen: the main button is the file`, s.main.join() === 'oifile' && (!en || s.title === 'Bring your own lines'), JSON.stringify(s));
        await snap('start'); await fine('the first screen');
        await page.fill('#oitext', 'this is not a game at all, only words');
        check(`${dev} with text the main button is the check`, (await sheet()).main.join() === 'oicheck');
        await tap('#oicheck'); await page.waitForSelector('#ownsheet #oiadd', { state: 'attached', timeout: 60000 }); await sleep(500);
        s = await sheet();
        check(`${dev} nothing usable: it says so and offers no Add`, !(await addLabel()) && s.main.join() === 'oiagain' && (!en || s.title === 'No lines found in this text.'), JSON.stringify(s));
        await snap('nothing'); await fine('nothing usable');
        const chooser = page.waitForEvent('filechooser', { timeout: 10000 }).then(() => true, () => false);
        if (await page.$('#oiagain')) await tap('#oiagain');
        check(`${dev} "Choose another file" asks for a file`, await chooser && (await sheet()).main.join() === 'oifile', JSON.stringify(await sheet()));
        await tap('#ownx');

        // 2. the report of a pasted study
        await open(); await paste(STUDY);
        s = await sheet();
        const pressed = () => page.evaluate(() => document.querySelector('#oistart [aria-pressed="true"]')?.dataset.v);
        check(`${dev} a few lines do not cover an opening: the starter lines are kept unless he turns them off`, (await pressed()) === 'keep' && (!en || s.title === '5 lines in 3 chapters'), JSON.stringify([await pressed(), s.title]));
        await snap('report-kept'); await fine('the report');
        await tap('#oistart [data-v="off"]');
        s = await sheet();
        check(`${dev} the report says how many lines in how many chapters`, !en || s.title === '4 lines in 3 chapters', s.title);
        check(`${dev} Add is its one main button`, s.main.join() === 'oiadd' && (!en || (await addLabel()) === 'Add 4 lines'), JSON.stringify([s.main, await addLabel()]));
        await snap('report'); await fine('the report with the starter lines off');
        await tap('#oichsum'); await tap('#oithsum');
        s = await sheet();
        check(`${dev} the chapters are listed by name, the HTML as letters`, s.text.includes(cleanName(NASTY)) && s.text.includes(NAMES[0]), s.text.slice(0, 300));
        check(`${dev} no comment of the file is shown`, !s.text.includes('bold'), s.text.slice(0, 300));
        check(`${dev} the things to know: the set-up chapter and the two moves`, !en || (s.text.includes('1 chapter starts from a set-up position and is left out.') && s.text.includes('In 2 positions you have more than one move.')), s.text);
        await plain('the report'); await snap('report-open'); await fine('the report with everything open');
        // the rows count what will be added, and what is left out for another move is said, with the move
        const rowText = () => page.$$eval('#oichlist small', a => a.map(x => [...x.children].map(c => c.textContent).join(', ')));
        check(`${dev} the rows add up to the title`, !en || (await rowText()).join(' | ') === '1 line, 2 left out | 2 lines | 1 line', JSON.stringify(await rowText()));
        const out = await page.evaluate(() => document.querySelector('#oileft')?.innerText || '');
        check(`${dev} the left out lines are said, with his move there and how to change it`, !en || (out.includes('1 line plays 2.Nc3 and is left out: your move there is 2.Nf3.') && out.includes('1 line plays 4.d3 and is left out: your move there is 4.c3.') && out.includes('tap Change a move')), out);
        // White or Black, chapter by chapter and all at once
        const colors = () => page.$$eval('#oichlist button[data-k]', a => a.map(b => b.textContent));
        const c0 = await colors();
        await tap('#oichlist button[data-k="0"]');
        check(`${dev} a chapter's colour can be turned`, (await colors())[0] !== c0[0] && (await colors())[1] === c0[1], JSON.stringify(await colors()));
        await tap('#oicolor [data-v="b"]');
        check(`${dev} "You play: Black" turns every chapter`, new Set(await colors()).size === 1, JSON.stringify(await colors()));
        await tap('#oichlist button[data-k="0"]');
        check(`${dev} both colours again: four lines`, (await colors()).join() === c0.join() && (!en || (await addLabel()) === 'Add 4 lines'), JSON.stringify([await colors(), await addLabel()]));
        await tap('#oinone');
        s = await sheet();
        check(`${dev} no chapters chosen: it says so and offers no Add`, !(await addLabel()) && (!en || s.title === 'No lines chosen.'), JSON.stringify(s.title));
        await tap('#oiall');

        // 3. Add, with the starter lines off, then Undo
        await tap('#oiadd');
        s = await sheet();
        check(`${dev} added: one main button, and Undo`, s.main.join() === 'oilearn' && !!(await page.$('#ownundo')) && (!en || s.title === '4 lines added.'), JSON.stringify(s));
        check(`${dev} the note that came with the lines is said too`, !en || s.text.includes('1 note added.'), s.text);
        await snap('added'); await fine('added');
        check(`${dev} no "My own: None yet" beside his lines`, !(await page.$('#view #repmode')));
        const after = await lines(), mine = Object.values(after).flat().filter(x => x.own);
        check(`${dev} the four lines are in the openings, with their chapters`, mine.length === 4 && mine.every(x => x.name.startsWith(MARK) && x.group), JSON.stringify(mine));
        const names = await page.evaluate(() => Object.values(window.__ct.TREES).filter(T => !T.off && T.own).map(T => T.name));
        check(`${dev} an opening with only his lines is not called the starter's`, names.length === 3 && !names.some(n => /Starter/.test(n)), JSON.stringify(names));
        check(`${dev} White and Black both`, after.white.length === 1 && after.white[0].own && Object.entries(after).filter(([k]) => k !== 'white').flatMap(([, v]) => v).filter(x => x.own).length === 3, JSON.stringify(after.white));
        await tap('#ownundo');
        check(`${dev} Undo takes the whole import away and gives the starter lines back`, JSON.stringify(await lines()) === JSON.stringify(before));
        check(`${dev} and the repertoire choice is back`, !!(await page.$('#view #repmode')));

        // 4. the same from a file; the opening's page, its switch for the starter lines
        await open(); await file(STUDY);
        await tap('#oistart [data-v="off"]');
        check(`${dev} a file reads as the pasted text does`, !en || (await addLabel()) === 'Add 4 lines', await addLabel());
        await tap('#oiadd'); await tap('#ownx');
        const route = await page.evaluate(() => window.__ct.TREES.white.route);
        await go(route, 1500);
        await page.evaluate(() => { for (const x of document.querySelectorAll('#view details[data-ch]')) x.open = true; }); await sleep(500);
        await plain('the opening page'); await snap('opening'); await fine('the opening page with a file\'s lines', '#view');
        await openFold(page, 'opmore');
        const sw = () => page.evaluate(() => document.querySelector('#view #ownbase')?.getAttribute('aria-checked') || null);
        check(`${dev} the page has the switch for the starter lines, off`, (await sw()) === 'false', await sw());
        await page.evaluate(() => document.querySelector('#view #ownbase').scrollIntoView({ block: 'center' })); await sleep(300);
        await snap('switch'); await fine('the switch', '#view');
        await tap('#view #ownbase'); await sleep(900);
        const withStarters = (await lines()).white;
        check(`${dev} on: every line of the app's is there whole`, before.white.every(m => withStarters.some(x => !x.own && x.moves === m.moves)), JSON.stringify(before.white.filter(m => !withStarters.some(x => x.moves === m.moves)).slice(0, 3)));
        // (his line may now be the start of one of the app's: then that one plays it)
        check(`${dev} on: the app's lines are asked again, his move stays`, withStarters.some(x => !x.own) && withStarters.some(x => `${x.moves} `.startsWith('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 ')) && (await sw()) === 'true', JSON.stringify([withStarters.length, await sw()]));
        await openFold(page, 'opmore'); await tap('#view #ownbase'); await sleep(900);
        check(`${dev} off again`, (await lines()).white.every(x => x.own));
        // a line's page: every button's words are whole, in the look's own font and in the device's
        const at = await page.evaluate(() => { const T = window.__ct.TREES.white; return `${T.line}-${T.P.find(P => P.own).id}`; });
        await go(at, 2000);
        const cut = () => page.evaluate(() => [...document.querySelectorAll('#act button')].filter(b => b.checkVisibility() && (b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight + 1)).map(b => `${b.textContent} ${b.scrollWidth}>${b.clientWidth}`));
        await page.evaluate(() => document.fonts.ready);
        let short = await cut();
        check(`${dev} a line's page: no button cut off`, !!(await page.$('#act #sparit')) && !short.length, JSON.stringify(short));
        await snap('line');
        const style = await page.addStyleTag({ content: '*{font-family:system-ui,sans-serif!important}' }); await sleep(300); // (what the look falls back to)
        short = await cut();
        check(`${dev} nor in the device's font`, !short.length, JSON.stringify(short));
        await snap('line-fallback'); await style.evaluate(x => x.remove());

        // 5. nothing of the file goes into a shared game, a shared PGN or an address
        await go('analysis', 1800); await toStart();
        for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3']) await mv(m);
        await sleep(1200);
        await barClick(page, '.topbar .shr', { tap: phone });
        await page.waitForSelector('#shsheet #sh-link', { state: 'attached', timeout: 30000 });
        await page.evaluate(() => { const x = document.querySelector('#sh-more'); if (x) x.open = true; }); await sleep(500);
        const shared = await page.evaluate(() => ({ all: document.querySelector('#shsheet').innerHTML, pgn: document.querySelector('#sh-text')?.value || '', href: document.querySelector('#sh-li')?.href || '' }));
        await tap('#sh-link'); await sleep(500);
        const copied = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
        const g = read((copied.split('#g=')[1] || '').split(/\s/)[0]);
        check(`${dev} the shared game link holds the moves`, !!g && g.san.join(' ') === 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3', JSON.stringify([copied.slice(0, 200), g]));
        check(`${dev} no name or note from the file in the shared link or PGN`, shared.pgn.includes('Bc4') && ![shared.all, shared.pgn, decodeURIComponent(shared.href), copied, JSON.stringify(g)].some(x => x.includes(MARK) || x.includes('onerror')), JSON.stringify([shared.pgn, shared.href.slice(0, 200)]));
        const dl = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
        await tap('#sh-dl');
        const got = await dl, saved = got ? readFileSync(await got.path(), 'utf8') : '';
        check(`${dev} the saved PGN file has the moves and nothing from the file`, saved.includes('Bc4') && !saved.includes(MARK) && !saved.includes('onerror'), saved.slice(0, 300));
        await page.keyboard.press('Escape'); await sleep(300);
        check(`${dev} no name or note from the file in any address asked for`, !asked.concat(page.url()).some(u => /quillon|onerror/i.test(u)), asked.filter(u => /quillon|onerror/i.test(u)).join(' '));
        await plain('the analysis board');

        // 6. "Your changes": one row for the import, and its Undo
        await go('openings');
        await more('#ownlist', 'opmore');
        const rows = await page.$$eval('#ownrows .item', a => a.map(x => x.innerText.replace(/\s+/g, ' ')));
        check(`${dev} "Your changes" has one row an opening for the import`, rows.length === 3, JSON.stringify(rows));
        await snap('changes'); await fine('the list', '#ownsheet');
        for (let i = 0; i < 6 && await page.$('#ownrows [data-u="0"]'); i++) await tap('#ownrows [data-u="0"]');
        await tap('#ownx');
        check(`${dev} after their Undo the lines are as before`, JSON.stringify(await lines()) === JSON.stringify(before), JSON.stringify((await lines()).white.slice(0, 3)));

        // 7. a file that another move of his blocks altogether: the true reason, never "no lines found"
        await open(); await paste(SECOND); await tap('#oiadd'); await tap('#ownx');
        await open(); await paste(C4);
        check(`${dev} 1.c4 after an import that starts with the app's 1.e4 is added`, !en || (await addLabel()) === 'Add 1 line', await addLabel());
        await tap('#oiadd'); await tap('#ownx');
        await open(); await paste(NF3);
        s = await sheet();
        check(`${dev} all blocked: said why, and no Add`, !(await addLabel()) && s.main.join() === 'oiagain' && (!en || (s.title === 'Nothing new to add.' && s.text.includes('1 line starts with 1.Nf3 and is left out: your first move is 1.c4.'))), JSON.stringify(s));
        await snap('blocked'); await fine('all blocked');
        await tap('#ownx');

        // 8. too many lines: told, and fewer chapters chosen
        await open(); await file(big);
        s = await sheet();
        check(`${dev} more than 1,000 lines: told, and no Add`, !(await addLabel()) && (!en || /\b1[0-9]{3} lines with the ones you have\. Choose chapters, up to 1000\./.test(s.text)), s.text.slice(0, 300));
        await snap('toomany'); await fine('too many lines');
        await tap('#oichlist .oich:nth-child(2) input'); await sleep(1500);
        check(`${dev} with one chapter of them it can be added`, !en || /^Add [5-7]\d\d lines$/.test(await addLabel()), await addLabel());
        await snap('toomany-one'); await fine('one chapter of them');
        await tap('#ownx');

        // 9. a chapter with the name of lines the app has: one name everywhere, the file's (a fresh profile: no move of his blocks it)
        await page.goto(`${url}/?dev&fresh#today`); await page.reload();
        await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 90000 });
        await sleep(1200);
        await open(); await paste(KNIGHTS); await tap('#oiadd'); await tap('#ownx');
        const k = await page.evaluate(() => { const T = window.__ct.TREES.white, P = T.P.find(x => x.own); return { at: `${T.line}-${P.id}`, name: P.name }; });
        await go(k.at, 2000);
        const bar = await page.evaluate(() => document.querySelector('#view .topbar .tt').textContent.replace(/[\u2066-\u2069]/g, ''));
        check(`${dev} a line of a chapter named as the app's lines are keeps the file's words`, k.name.startsWith('Two Knights: ') && bar.includes(k.name), JSON.stringify([k.name, bar]));
        await snap('knights');

        // 10. a 1.c4 file with "Keep": every starter line stays whole beside it, and the move they share a position with is no mistake
        await page.goto(`${url}/?dev&fresh#today`); await page.reload();
        await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 90000 });
        await sleep(1200);
        const starters = (await lines()).white.map(x => x.moves);
        await open(); await paste(C4);
        await tap('#oithsum');
        s = await sheet();
        check(`${dev} keep, another first move: preselected, two moves in one position, nothing said to stop`, (await pressed()) === 'keep' && !(await page.$('#oistops:not(:empty)')) && (!en || (s.text.includes('In 1 position you have more than one move. Each line asks its own') && !/\bstops?\b|left out/.test(s.text))), s.text);
        await snap('keep-report'); await fine('the report with another first move kept');
        await tap('#oiadd');
        s = await sheet();
        check(`${dev} keep: added`, !en || s.title === '1 line added.', JSON.stringify(s));
        await snap('keep-added'); await fine('added beside the starter lines');
        const kept = await page.evaluate(() => ({ name: window.__ct.TREES.white.name, off: ['najdorf'].filter(x => window.__ct.TREES[x].shut) }));
        const now = (await lines()).white;
        check(`${dev} keep: every starter line is there and the new one, and the opening's name fits both`, starters.every(m => now.some(x => !x.own && x.moves === m)) && now.filter(x => x.own).map(x => x.moves).join() === 'c4 e5 Nc3' && kept.name === 'White repertoire' && !kept.off.length, JSON.stringify([kept, starters.length, now.length]));
        await tap('#oilearn');
        await page.waitForFunction(() => window.__ct.line && window.__ct.line.moves[0] === 'c4' && window.__tb.inputOn, null, { timeout: 60000 }); await sleep(600);
        await mv('e4'); await sleep(900);
        const said = await page.evaluate(() => [document.querySelector('#view #msg')?.innerText || '', window.__ct.line.k(), window.__ct.line.errors()]);
        check(`${dev} keep: 1.e4 in the lesson of the 1.c4 line is said to be his move in another line, not a mistake`, said[1] === 0 && !said[2] && (!en || /^That is your move in .+ too\./.test(said[0])), JSON.stringify(said));
        await snap('keep-lesson'); await fine('the lesson of the new line', '#view');
        await mv('c4'); await sleep(1500);
        check(`${dev} keep: and its own move goes on`, await page.evaluate(() => window.__ct.line.k() >= 1), JSON.stringify(await page.evaluate(() => window.__ct.line.k())));
        const route2 = await page.evaluate(() => window.__ct.TREES.white.route);
        await go(route2, 1500); await snap('keep-opening'); await fine('the opening page with both first moves', '#view');
        await go('openings', 1500); await snap('keep-openings'); await fine('Openings with both first moves', '#view');
        await go('today', 1500); await snap('keep-today');

        // 11. two first moves of his, the starter lines switched off: one of his lines is not asked then, and the row says so
        const fresh = async () => { await page.goto(`${url}/?dev&fresh#today`); await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 90000 }); await sleep(1200); };
        const row = async () => { await openFold(page, 'opmore'); await page.evaluate(() => document.querySelector('#view #ownbase').scrollIntoView({ block: 'center' })); await sleep(300); return page.evaluate(() => document.querySelector('#view #ownbase').closest('.item, .set, div').innerText.replace(/\s+/g, ' ')); };
        await fresh();
        await open(); await paste(`${VIENNA}\n\n${C4}`); await tap('#oiadd'); await tap('#ownx');
        await go(await page.evaluate(() => window.__ct.TREES.white.route), 1500);
        await row(); await tap('#view #ownbase'); await sleep(900);
        const said2 = await row();
        check(`${dev} off with two first moves of his: the row says one of them is not asked`, !en || said2.includes('Off: only your own lines are asked. 1 of your lines plays another move and is not asked.'), said2);
        check(`${dev} and one of the two is asked`, (await lines()).white.map(x => x.moves.split(' ')[0]).join() === 'e4', JSON.stringify((await lines()).white));
        await snap('off-hides'); await fine('the switch off with a line not asked', '#view');

        // 12. the same file again with Keep, after Turn off: the button says what it brings back, and it does
        await fresh();
        await open(); await paste(VIENNA); await tap('#oistart [data-v="off"]'); await tap('#oiadd'); await tap('#ownx');
        await open(); await paste(VIENNA);
        s = await sheet();
        check(`${dev} the same file again: here already, Turn off stays`, !(await addLabel()) && (await pressed()) === 'off' && (!en || s.title === 'You have these lines already.'), JSON.stringify([await pressed(), s.title]));
        await snap('again'); await fine('the same file again');
        await tap('#oistart [data-v="keep"]');
        check(`${dev} Keep: one button to bring the app's lines back`, (await sheet()).main.join() === 'oiadd' && (!en || (await addLabel()) === "Bring back the app's lines"), JSON.stringify([(await sheet()).main, await addLabel()]));
        await snap('bring-back'); await fine('the button that brings the app\'s lines back');
        await tap('#oiadd');
        s = await sheet();
        check(`${dev} brought back: said`, !en || s.title === "The app's lines are asked too.", s.title);
        await snap('brought-back'); await fine('the app\'s lines brought back');
        const all = (await lines()).white;
        check(`${dev} and they are whole beside his`, starters.every(m => all.some(x => !x.own && x.moves === m)) && all.some(x => x.own), JSON.stringify([starters.length, all.length]));
        await tap('#ownx');

        // 13. Turn off a 1.c4 file, then a 1.e4 file: nothing to add with the app's lines off, and Keep is still offered, which adds
        await fresh();
        await open(); await paste(C4); await tap('#oistart [data-v="off"]'); await tap('#oiadd'); await tap('#ownx');
        await open(); await paste(VIENNA);
        s = await sheet();
        check(`${dev} another first move than his file's, the app's off: nothing to add, and the choice is there`, !(await addLabel()) && (await pressed()) === 'off' && await page.evaluate(() => !document.querySelector('#oistartrow').hidden), JSON.stringify([await pressed(), s.title]));
        await snap('other-choice'); await fine('the choice where only Keep adds');
        await tap('#oistart [data-v="keep"]');
        check(`${dev} Keep there: a button that adds`, !!(await addLabel()), JSON.stringify(await sheet()));
        await snap('other-choice-keep'); await fine('Keep chosen where only it adds');
        await tap('#ownx');

        // 14. a file kept by an older version (nothing marked), the switch on: none of the app's lines is asked, and the row does not say they are
        await fresh();
        await open(); await paste(C4); await tap('#oiadd'); await tap('#ownx');
        await page.evaluate(() => { const d = window.__ct.S.deck['own-white-s']; delete d.picks; d.base = { on: true, at: Date.now() }; for (const e of Object.values(d.lines)) delete e.ks; });
        // (starting a gambit works every tree out again; a fresh profile is not kept over a reload)
        await go(await page.evaluate(() => window.__ct.TREES.evans.route), 1200); await tap('#gstart'); await sleep(900);
        await go(await page.evaluate(() => window.__ct.TREES.white.route), 1500);
        const said3 = await row();
        check(`${dev} an older file in place of the app's lines: the row says so`, (await lines()).white.every(x => x.own) && (!en || said3.includes("Your file's lines are asked instead of the app's.")), JSON.stringify([said3, (await lines()).white]));
        await snap('instead'); await fine('the switch on with the file instead', '#view');
        // 15. a file with both first moves, the Queen's Gambit not chosen: said, split between the two, chosen; Undo takes all of it back
        await fresh();
        const sets = () => page.evaluate(() => { const own = k => window.__ct.TREES[k].off ? null : window.__ct.TREES[k].P.filter(x => x.own).map(x => x.moves).sort().join(); return [own('white'), own('qg')]; });
        const both0 = await sets();
        await open(); await paste(`${VIENNA}\n\n${D4_HIS}`);
        s = await sheet();
        check(`${dev} both first moves: the report says the Queen's Gambit is added too`, !en || s.text.includes("This also adds the Queen's Gambit to your openings."), s.text);
        await snap('both-report'); await fine('a file for two openings');
        await tap('#oiadd');
        const both = await sets();
        check(`${dev} both first moves: each line in its own opening, and the set is chosen`, both0[1] === null && JSON.stringify(both) === JSON.stringify(['e4 e5 Nc3 Nc6 g3', 'd4 d5 c4 a6 cxd5']), JSON.stringify([both0, both]));
        await snap('both-added'); await fine('added to two openings');
        await tap('#ownundo'); await sleep(900);
        check(`${dev} Undo takes the lines and the set back`, JSON.stringify(await sets()) === JSON.stringify(both0), JSON.stringify(await sets()));
        // (a file the app's set already has: the one button adds the set)
        await open(); await paste(D4);
        check(`${dev} lines the set already has: the button adds the set`, !en || (await addLabel()) === "Add the Queen's Gambit", await addLabel());
        await snap('set-only'); await fine('a file that only adds the set');
        await tap('#oiadd');
        s = await sheet();
        check(`${dev} and it is chosen`, (await sets())[1] === '' && (!en || s.title === "The Queen's Gambit is in your openings."), JSON.stringify([await sets(), s.title]));
        await snap('set-added'); await fine('the set added');
        await tap('#ownx');
        await go('openings', 1500); await snap('both-openings'); await fine('Openings with the set added', '#view');
        check(`${dev} no page or console error`, errs.list.length === 0, errs.list.join(' | '));
      } catch (e) { check(`${dev} the walk on a fresh profile ran`, false, e.message.split('\n')[0]); await snap('broke'); }
      await d.close();
    }

    /* ---- a database: a reload, two devices ---- */
    {
      const db = await dbServer(0, { meta: { v: 1, ccUser: 'own_fixture', games: 'rapid', cfg: 1, rules: false, xp: { total: 10 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: {}, reviews: {}, deck: {} });
      const ready = async page => { await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 120000 }); await sleep(1500); };
      const openDb = async () => {
        const d = await device();
        await installFake(d.ctx);
        await d.page.route('https://api.chess.com/**', r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }));
        await d.page.goto(`${url}/?fscache=1&fsurl=${encodeURIComponent(db.url)}&dev=1#openings`, { waitUntil: 'commit' });
        await ready(d.page);
        return d;
      };
      const docs = () => Object.entries(db.data.deck || {}).filter(([k]) => k.startsWith('own-')).map(([, v]) => (v && v.__json ? JSON.parse(v.__json) : v));
      const count = () => docs().reduce((n, doc) => n + Object.values(doc.lines || {}).filter(e => !e.off).length, 0);
      const until = async f => { for (let i = 0; i < 200; i++) { if (f()) return true; await sleep(100); } return false; };
      let A = null, B = null;
      try {
        A = await openDb(); B = await openDb();
        await A.open(); await A.paste(STUDY); await A.tap('#oistart [data-v="off"]'); await A.tap('#oiadd'); await A.tap('#ownx');
        // (six lines of the file are kept, also the two that stop at a second move: a later change of his can bring them in)
        check(`${dev} database: the file's lines are written`, await until(() => count() === 6), JSON.stringify(docs()).slice(0, 400));
        // B was loaded before that and brings a file of its own
        await B.open(); await B.paste(SECOND); await B.tap('#oiadd'); await B.tap('#ownx');
        check(`${dev} two devices: both imports are in the database`, await until(() => count() === 7), count());
        // one move is asked in the position both files answer, the other two count as right
        const state = d => d.page.evaluate(() => { const T = window.__ct.TREES.white, pos = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq'; return { asked: T.P.filter(P => P.own).map(P => P.moves), also: [...((T.also && T.also.get(pos)) || [])].sort(), starters: T.P.some(P => !P.own) }; });
        const want = x => x.asked.join() === 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3' && x.also.join() === 'Bc4,Nc3' && !x.starters;
        await A.page.reload({ waitUntil: 'commit' }); await ready(A.page);
        check(`${dev} reload: the first device has both imports`, want(await state(A)), JSON.stringify(await state(A)));
        await B.page.reload({ waitUntil: 'commit' }); await ready(B.page);
        check(`${dev} reload: and so has the second`, want(await state(B)), JSON.stringify(await state(B)));
        check(`${dev} no page or console error (database)`, !A.errs.list.length && !B.errs.list.length, [...A.errs.list, ...B.errs.list].join(' | '));

        // no network: the account page says only what is true, and the sync line lies over nothing
        const { page, ctx, go, snap, fine } = A;
        const said = () => page.evaluate(() => document.querySelector('#view').innerText.replace(/[\u2066-\u2069]/g, ''));
        const SAVED = en ? 'Progress is saved to your account.' : 'ההתקדמות נשמרת בחשבון שלך.';
        await go('settings-data', 1500);
        check(`${dev} with a network: progress is in the account`, (await said()).includes(SAVED), await said());
        await ctx.setOffline(true);
        await page.evaluate(() => { window.__fsOffline = true; window.__ct.S.profilesOk = false; window.dispatchEvent(new Event('offline')); });
        await page.waitForFunction(() => document.querySelector('#syncstate')?.textContent, null, { timeout: 30000 });
        await go('settings-data', 1500);
        const t = await said();
        check(`${dev} no network: it does not say the progress is in the account`, !t.includes(SAVED) && t.includes(en ? 'The latest progress is on this device' : 'ההתקדמות האחרונה נמצאת במכשיר הזה'), t);
        check(`${dev} no network: it does not say to reopen the app for the profiles`, t.includes(en ? 'Profiles need a connection.' : 'פרופילים דורשים חיבור לרשת.'), t);
        await snap('offline-data'); await fine('the account page with no network', '#view');
        // the line stands inside the tab bar (a phone) or the sidebar (a computer), on no tab and no button; with no tab bar, under the page's buttons
        const place = () => page.evaluate(() => {
          const note = document.querySelector('#syncstate'), r = note.getBoundingClientRect(), bar = document.querySelector('.tabs');
          const over = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
          const t = bar.checkVisibility() ? bar.getBoundingClientRect() : null;
          const hit = [...document.querySelectorAll('.tabs a, .t2act button')].filter(e => e.checkVisibility() && over(e.getBoundingClientRect(), r)).map(e => e.textContent.trim());
          return { text: note.textContent, shown: r.height > 0 && getComputedStyle(note).visibility !== 'hidden', inBar: t ? r.top >= t.top - 1 && r.bottom <= t.bottom + 1 : r.bottom >= innerHeight - 2, hit, at: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] };
        });
        for (const h of ['settings-data', 'me', 'settings-games', 'openings', 'today', 'opfind']) {
          await go(h, 1500);
          const p = await place();
          check(`${dev} no network, ${h}: the sync line lies over nothing`, p.shown && p.inBar && !p.hit.length, JSON.stringify(p));
          await snap(`offline-${h}`);
          // at the end of the page nothing of it is left behind the bar
          await page.evaluate(() => window.scrollTo(0, 1e6)); await sleep(300);
          const under = await page.evaluate(() => {
            const r = document.querySelector('#syncstate').getBoundingClientRect();
            return [...document.querySelectorAll('#view button, #view a, #view p, #view small, #view b')].filter(e => { const b = e.getBoundingClientRect(); return b.height > 0 && e.checkVisibility() && b.left < r.right && b.right > r.left && b.top < r.bottom - 1 && b.bottom > r.top + 1; }).map(e => e.textContent.trim().slice(0, 40));
          });
          check(`${dev} no network, ${h}, the end of the page: nothing under the line`, !under.length, JSON.stringify(under));
        }
        await ctx.setOffline(false);
        await page.evaluate(() => { window.__fsOffline = false; window.dispatchEvent(new Event('online')); });
        check(`${dev} the network is back: the line goes away`, await page.waitForFunction(() => !document.querySelector('#syncstate')?.textContent, null, { timeout: 60000 }).then(() => true, () => false));
      } catch (e) { check(`${dev} the walk on a database ran`, false, e.message.split('\n')[0]); if (A) await A.snap('broke-db'); }
      for (const d of [A, B]) if (d) await d.close();
      await db.close();
    }

    /* ---- an opening's name stays true for the lines in it ---- */
    {
      const d = await device(), { page, go, tap, more, snap, fine, open, paste, errs } = d;
      try {
        await page.goto(`${url}/?dev&fresh#openings`);
        await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 90000 });
        await loadBackup(page, DRAGON); await go('openings'); errs.clear();
        const tree = () => page.evaluate(() => { const T = window.__ct.TREES.dragon; return { name: T.name, off: T.off, mine: T.P.filter(P => P.own).map(P => P.moves) }; });
        const card = () => page.evaluate(() => document.querySelector('#view .oprow[data-tree="dragon"]').innerText); // (his card only: the White one may name the Dragon he faces)
        const dragon = en ? 'Accelerated Dragon' : 'הדרקון המואץ', black = en ? 'Black against 1.e4' : 'שחור נגד';
        const was = await tree();
        await open(); await paste(PHILIDOR); await tap('#oiadd'); await tap('#ownx'); await go('openings');
        let t = await tree(), text = await card();
        check(`${dev} a 1.e4 e5 line in the Accelerated Dragon: the opening is named for what it holds`, !was.off && was.name === 'Accelerated Dragon' && t.mine.length === 1 && t.name === 'Black against 1.e4' && text.includes(black) && !text.includes(dragon), JSON.stringify([was.name, t, text.slice(0, 200)]));
        await snap('renamed'); await fine('the renamed opening', '#view');
        await go('dragon'); await snap('renamed-page'); await fine('the renamed opening\'s page', '#view');
        await go('openings'); await more('#ownlist', 'opmore');
        for (let i = 0; i < 6 && await page.$('#ownrows [data-u="0"]'); i++) await tap('#ownrows [data-u="0"]');
        await tap('#ownx'); await go('openings');
        t = await tree(); text = await card();
        check(`${dev} after Undo it is the Accelerated Dragon again`, !t.mine.length && t.name === 'Accelerated Dragon' && text.includes(dragon), JSON.stringify([t, text.slice(0, 200)]));
        check(`${dev} no page or console error (names)`, !errs.list.length, errs.list.join(' | '));
      } catch (e) { check(`${dev} the walk of the names ran`, false, e.message.split('\n')[0]); await snap('broke-names'); }
      await d.close();
    }

    /* ---- the openings table (data/openings.json) is slow or does not come: nothing waits for it, the names fill in after ---- */
    {
      const db = await dbServer(0, { meta: { v: 1, ccUser: 'own_fixture', games: 'rapid', cfg: 1, rules: false, xp: { total: 10 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: { [SEED.id]: SEED }, reviews: {}, deck: {} });
      let mode = 'ok', asks = 0, C = null;
      const held = [];
      try {
        C = await device();
        const { page, go, tap, more, open, paste, errs } = C;
        await installFake(C.ctx);
        await page.route('https://api.chess.com/**', r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }));
        await page.route('**/data/openings.json', r => { asks++; if (mode === 'stall') return held.push(r); if (mode === '404') return r.fulfill({ status: 404, body: 'no' }); return r.continue(); });
        const address = `${url}/?fscache=1&fsurl=${encodeURIComponent(db.url)}&dev=1#today`;
        const drawn = async () => { await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 120000, polling: 20 }); return page.evaluate(() => performance.now()); };
        const names = () => page.evaluate(() => Object.values(window.__ct.TREES).flatMap(T => (T.off ? [] : T.P.filter(P => P.own).map(P => P.name))).join(' / '));
        const named = () => page.waitForFunction(() => window.__ct.TREES.white.P.some(P => P.own && /Italian/.test(P.name)), null, { timeout: 15000 }).then(() => true, () => false);
        const buttons = () => page.evaluate(() => [...document.querySelectorAll('#view button')].filter(b => b.checkVisibility()).map(b => { const r = b.getBoundingClientRect(); return `${b.id} ${Math.round(r.x)},${Math.round(r.y)}`; }).join(' | '));
        await page.goto(address, { waitUntil: 'commit' }); await drawn();
        await open(); await paste('[Orientation "white"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 (3... Nf6 4. Ng5) 4. b4 *'); await tap('#oiadd'); await tap('#ownx');
        await sleep(2000);
        check(`${dev} with the table: the line is named by its opening`, /Italian/.test(await names()), await names());

        await page.reload({ waitUntil: 'commit' }); const usual = await drawn();
        mode = 'stall'; await page.reload({ waitUntil: 'commit' }); const slow = await drawn();
        check(`${dev} a stalled table does not hold up the first screen`, slow < usual + 700, `${Math.round(slow)} ms, usually ${Math.round(usual)}`);
        await sleep(1200);
        const at = await buttons();
        check(`${dev} until it is in, no opening is named`, !/Italian/.test(await names()), await names());
        mode = 'ok'; for (const r of held.splice(0)) await r.continue();
        check(`${dev} the names fill in when it comes`, await named(), await names());
        await sleep(800);
        check(`${dev} and no button on the page moved`, (await buttons()) === at, `${at}  ->  ${await buttons()}`);

        // only a page of the openings is drawn again when it comes: not Games while he searches, nothing under an open sheet
        const stalled = async () => { mode = 'stall'; await page.reload({ waitUntil: 'commit' }); await drawn(); await sleep(600); };
        const release = async () => { mode = 'ok'; for (const r of held.splice(0)) await r.continue(); const ok = await named(); await sleep(800); return ok; };
        const marked = () => page.evaluate(() => !!document.querySelector('#view').firstElementChild.__mark);
        const mark = () => page.evaluate(() => { document.querySelector('#view').firstElementChild.__mark = 1; });
        await stalled(); await go('games'); await tap('#gfind'); await page.click('#gq'); await page.keyboard.type('ab'); await mark();
        const came = await release();
        await page.keyboard.type('c');
        const box = await page.evaluate(() => ({ at: document.activeElement.id, text: document.querySelector('#gq')?.value, open: document.querySelector('#gpanel')?.checkVisibility() }));
        check(`${dev} the table comes while he searches his games: the box keeps his typing`, came && box.at === 'gq' && box.text === 'abc' && box.open && await marked(), JSON.stringify(box));
        await stalled(); await go('openings'); await mark();
        check(`${dev} on the Openings page it is drawn again with the names`, await release() && !(await marked()), await names());
        await stalled(); await go('openings'); await more('#ownimport', 'opmore'); await page.waitForSelector('#ownsheet #oitext', { timeout: 4000 });
        await page.fill('#oitext', '1. d4 d5'); await page.focus('#oitext'); await mark();
        const under = await release();
        const sheetNow = await page.evaluate(() => ({ at: document.activeElement.id, text: document.querySelector('#oitext')?.value }));
        check(`${dev} under an open sheet nothing is drawn again`, under && await marked() && sheetNow.at === 'oitext' && sheetNow.text === '1. d4 d5', JSON.stringify(sheetNow));
        await tap('#ownx');
        mode = 'stall'; await page.reload({ waitUntil: 'commit' }); await drawn(); await sleep(600);
        await go('openings'); await more('#ownimport', 'opmore');
        check(`${dev} a stalled table does not hold up the import sheet`, await page.waitForSelector('#ownsheet #oitext', { timeout: 4000 }).then(() => true, () => false));
        await tap('#ownx');
        for (const r of held.splice(0)) await r.abort();

        mode = '404'; await page.reload({ waitUntil: 'commit' }); await drawn(); await sleep(1500);
        const asked1 = asks;
        await sleep(3000);
        check(`${dev} a failed table is not asked for again and again`, asks === asked1, `${asked1} -> ${asks}`);
        mode = 'ok'; await go('openings');
        check(`${dev} a failed table is asked for again on a later page`, await named(), `${asks} asks; ${await names()}`);
        errs.list = errs.list.filter(x => !/404|Failed to load resource|ERR_FAILED/.test(x));
        check(`${dev} no page or console error (slow table)`, !errs.list.length, errs.list.join(' | '));
      } catch (e) { check(`${dev} the walk with a slow table ran`, false, e.message.split('\n')[0]); if (C) await C.snap('broke-slow'); }
      if (C) await C.close();
      await db.close();
    }
  }
  return fails;
}
