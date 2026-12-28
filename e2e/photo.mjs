// "From a photo" on the set-up screen (js/photoview.js): pick a picture and the board is filled, the corner screen by
// touch or mouse, a picture with no board, one the browser cannot open, Back, paste and drop on a computer, a big one.
//   CT_E2E=photo node e2e/run.mjs   (CT_ONLY=phone-en,phone-he,computer-en)
// The pictures are tests/fixtures/photo (the app's own art). Shots: e2e/shots/photo-*-{phone,computer}-{en,he}.png
import { readFileSync } from 'node:fs';
import { launch, openApp, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const DIR = new URL('../tests/fixtures/photo/', import.meta.url);
const truth = JSON.parse(readFileSync(new URL('truth.json', DIR)));
const file = (name) => ({ name: `${name}.png`, mimeType: 'image/png', buffer: readFileSync(new URL(`${name}.png`, DIR)) });

// the placement part of a FEN for { e4: 'wp', ... }
function placement(pieces) {
  const rows = [];
  for (let r = 8; r >= 1; r--) {
    let row = '', gap = 0;
    for (const f of 'abcdefgh') {
      const p = pieces[f + r];
      if (!p) { gap++; continue; }
      row += (gap || '') + (p[0] === 'w' ? p[1].toUpperCase() : p[1]); gap = 0;
    }
    rows.push(row + (gap || ''));
  }
  return rows.join('/');
}

export async function photo({ url, browser }) {
  const fails = [];
  const check = (dev, name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 300)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  for (const [phone, lang] of [[true, 'en'], [true, 'he'], [false, 'en']]) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    await ctx.route(/^https:\/\/([^/]*\.)?(lichess\.org|lichess\.ovh|chess\.com)\//, (r) => r.abort());
    const errs = errors(page);
    const sent = [];
    ctx.on('request', (r) => { if (r.method() !== 'GET') sent.push(r.method() + ' ' + r.url()); });
    const press = (sel) => phone ? page.tap(sel) : page.click(sel);
    const su = () => page.evaluate(() => { const e = document.querySelector('.su'); return e ? { fen: e.dataset.fen, msg: e.querySelector('#pmsg').textContent, unsure: e.dataset.unsure || '', marks: e.querySelectorAll('use.marker.mk-unsure').length, off: e.querySelector('#pset').disabled, photo: !e.querySelector('.su-photo').hidden } : null; });
    const sheet = () => page.evaluate(() => { const e = document.querySelector('.su-ph'); return e ? { say: e.querySelector('.su-ph-say')?.textContent || '', corners: e.dataset.corners || null, handles: e.querySelectorAll('.su-ph-h').length, main: e.querySelectorAll('.su-ph-main').length, text: e.innerText } : null; });
    const gone = () => page.waitForSelector('.su-ph', { state: 'detached', timeout: 60000 });
    const cornersShown = () => page.waitForSelector('.su-ph .su-ph-h', { timeout: 60000 });
    const choose = async (name, button = '.su-ph-main') => {
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press(button)]);
      await chooser.setFiles(typeof name === 'string' ? file(name) : name);
    };
    const open = async () => { await press('#suphoto'); await page.waitForSelector('.su-ph-main'); };
    // where a1 is drawn: which way round the board is seen
    const a1 = () => page.evaluate(() => { const r = document.querySelector('.su-board rect[data-square="a1"]').getBoundingClientRect(), b = document.querySelector('.su-board svg').getBoundingClientRect(); return `${r.x < b.x + b.width / 2 ? 'left' : 'right'} ${r.y < b.y + b.height / 2 ? 'top' : 'bottom'}`; });
    const english = async (name) => { if (!en) { const t = await visibleEnglish(page, opponentNames(), '.su'); check(dev, `no English: ${name}`, !t.length, t.slice(0, 4).join(' | ')); } };
    // drag corner i to the point (x, y) of the picture, by finger on a phone
    const cdp = phone ? await ctx.newCDPSession(page) : null;
    const dragCorner = async (i, x, y) => {
      await page.locator(`.su-ph-h[data-c="${i}"]`).scrollIntoViewIfNeeded();
      const h = await page.locator(`.su-ph-h[data-c="${i}"]`).boundingBox();
      const at = JSON.parse((await sheet()).corners)[i];
      const k = await page.evaluate(() => { const f = document.querySelector('.su-ph-fit'); return f.getBoundingClientRect().width / f.querySelector('canvas').width; });
      const from = { x: h.x + h.width / 2, y: h.y + h.height / 2 }, to = { x: from.x + (x - at[0]) * k, y: from.y + (y - at[1]) * k };
      if (!phone) { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 6 }); await page.mouse.up(); return; }
      const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
      await touch('touchStart', from);
      for (let s = 1; s <= 6; s++) await touch('touchMove', { x: from.x + (to.x - from.x) * s / 6, y: from.y + (to.y - from.y) * s / 6 });
      await touch('touchEnd');
    };
    try {
      await openApp(page, 'today');
      await page.evaluate(() => { location.hash = 'analysis'; }); await sleep(page, 1500); errs.clear();
      await press('#apos'); await page.waitForSelector('.su .su-board rect[data-square="e4"]'); await sleep(page, 250);
      const before = (await su()).fen;

      await open();
      let sh = await sheet();
      check(dev, '"From a photo": one main button, and it says the photo stays here', sh.main === 1 && (en ? /stays on this device/.test(sh.text) : /נשארת במכשיר/.test(sh.text)), sh.text);
      check(dev, 'a picture from the camera, the library or files (no capture)', await page.evaluate(() => { const i = document.querySelector('#suphfile'); return i.accept === 'image/*' && !i.hasAttribute('capture'); }));
      check(dev, 'the computer is told about pasting, the phone is not', /⌘V|Ctrl\+V/.test(sh.text) === !phone, sh.text);
      await english('the sheet');
      await shot(page, `photo-sheet-${dev}`);
      // Back (and Esc on a computer) closes the sheet and only the sheet
      if (phone) await page.goBack(); else await page.keyboard.press('Escape');
      await gone(); await sleep(page, 250);
      check(dev, phone ? 'Back closes the sheet, the set-up screen stays' : 'Esc closes the sheet, the set-up screen stays', (await su())?.fen === before, JSON.stringify(await su()));

      // a screenshot: the board is filled
      await open();
      const t0 = Date.now();
      await choose('screen'); await gone(); await sleep(page, 400);
      console.log(`     ${dev} a screenshot read in ${Date.now() - t0} ms (first time, with the reader fetched)`);
      let st = await su();
      check(dev, 'a screenshot fills the board', st.fen.split(' ')[0] === placement(truth.screen.pieces) && !st.off && st.photo, st.fen);
      check(dev, 'castling only where king and rook are at home; whose move is the page\'s own', /^\S+ [wb] - /.test(st.fen), st.fen);
      check(dev, 'seen with White at the bottom', await a1() === 'left bottom', await a1());
      let s = await noHorizontalScroll(page); check(dev, 'no horizontal scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`);
      await english('a board read from a photo');
      await shot(page, `photo-read-${dev}`);

      // seen from Black's side, and the correction: the pieces turn, the view stays
      await open(); await choose('black'); await gone(); await sleep(page, 500);
      st = await su();
      check(dev, 'a picture from Black\'s side: the position is right, Black at the bottom', st.fen.split(' ')[0] === placement(truth.black.pieces) && await a1() === 'right top', `${st.fen} ${await a1()}`);
      await press('#surot'); await sleep(page, 300);
      const rotated = (await su()).fen.split(' ')[0];
      check(dev, '"Rotate the pieces" turns them half round', rotated === placement(truth.black.pieces).split('').reverse().join('') && await a1() === 'right top', rotated);
      await press('#surot'); await sleep(page, 300);

      // a square the reader is not sure of is marked until it is touched
      await open(); await choose('doubt'); await gone(); await sleep(page, 500);
      st = await su();
      const marked = st.unsure.split(' ').filter(Boolean);
      check(dev, 'unsure squares are marked, with one sentence', marked.length > 0 && st.marks === marked.length && (en ? st.msg === 'Check the marked squares.' : /המסומנות/.test(st.msg)), JSON.stringify(st));
      await shot(page, `photo-marked-${dev}`);
      for (const sq of marked) {
        const r = await page.locator(`.su-board rect[data-square="${sq}"]`).boundingBox();
        if (phone) await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); else await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
        await sleep(page, 120);
      }
      st = await su();
      check(dev, 'touched, the marks go', !st.unsure && !st.marks, JSON.stringify(st));

      // a tilted photo, then "Fix the corners"
      await open(); await choose('photo'); await gone(); await sleep(page, 500);
      st = await su();
      check(dev, 'a tilted photo fills the board', st.fen.split(' ')[0] === placement(truth.photo.pieces), st.fen);
      await press('#sucorners'); await cornersShown(); await sleep(page, 300);
      sh = await sheet();
      check(dev, '"Fix the corners": four handles on the photo, one main button', sh.handles === 4 && sh.main === 1, JSON.stringify(sh));
      const sizes = await page.evaluate(() => [...document.querySelectorAll('.su-ph-h')].map((h) => { const r = h.getBoundingClientRect(); return Math.min(r.width, r.height); }));
      check(dev, 'the corner handles are 44 px', sizes.every((v) => v >= 43.5), sizes.join(' '));
      await english('the corner screen');
      await shot(page, `photo-corners-${dev}`);
      const start = JSON.parse(sh.corners);
      await dragCorner(0, start[0][0] + 40, start[0][1] + 30);
      const moved = JSON.parse((await sheet()).corners)[0];
      check(dev, `a corner moves under the ${phone ? 'finger' : 'mouse'}`, Math.hypot(moved[0] - start[0][0] - 40, moved[1] - start[0][1] - 30) < 6, JSON.stringify([start[0], moved]));
      await dragCorner(0, ...truth.photo.corners[0]);
      await press('.su-ph-main'); await gone(); await sleep(page, 500);
      st = await su();
      check(dev, '"Read the board" reads it where the corners are', st.fen.split(' ')[0] === placement(truth.photo.pieces), st.fen);

      // a page of text: no board, nothing is filled
      const kept = st.fen;
      await open(); await choose('text'); await cornersShown(); await sleep(page, 300);
      sh = await sheet();
      check(dev, 'no board found: one sentence and the corner screen', (en ? sh.say === 'No chessboard found: drag the corners to it, if there is one.' : /לא נמצא לוח/.test(sh.say)) && (await su()).fen === kept, sh.say);
      await shot(page, `photo-noboard-${dev}`);
      await press('.su-ph-main'); await page.waitForFunction((was) => { const e = document.querySelector('.su-ph-say'); return e && e.textContent !== was && document.querySelector('.su-ph-h'); }, sh.say, { timeout: 60000 });
      sh = await sheet();
      check(dev, 'pressed on: there is no board there, and nothing is filled', (en ? sh.say === 'There is no chessboard between these corners.' : /אין לוח/.test(sh.say)) && (await su()).fen === kept, sh.say);

      // a picture the browser cannot open
      await choose({ name: 'x.heic', mimeType: 'image/heic', buffer: Buffer.from('not a picture at all') }, '.su-ph [data-do="choose"].ghost');
      await page.waitForFunction(() => !document.querySelector('.su-ph-h') && !document.querySelector('.su-ph progress'), null, { timeout: 30000 });
      sh = await sheet();
      check(dev, 'a picture it cannot open: one plain sentence', en ? /cannot open that picture/.test(sh.say) : /לא פותח/.test(sh.say), sh.say);
      await english('a picture that cannot be opened');
      await press('.su-ph [data-do="cancel"]'); await gone(); await sleep(page, 250);
      check(dev, 'Cancel leaves the board as it was', (await su()).fen === kept);

      // a 12-megapixel photo: read, and the page keeps drawing while it is
      await press('#suclear'); await sleep(page, 200);
      const big = await page.evaluate(async (b64) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = 3000; c.height = 4000;
        const g = c.getContext('2d'); g.fillStyle = '#2b2926'; g.fillRect(0, 0, 3000, 4000);
        g.drawImage(img, 0, 0, img.width * 7, img.height * 7);
        const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
        window.__gap = 0; let last = performance.now();
        const tick = (now) => { window.__gap = Math.max(window.__gap, now - last); last = now; if (window.__gap >= 0) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
        const dt = new DataTransfer(); dt.items.add(new File([blob], 'big.jpg', { type: 'image/jpeg' }));
        window.__t = performance.now();
        document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        return blob.size;
      }, readFileSync(new URL('screen.png', DIR)).toString('base64'));
      await page.waitForFunction((want) => !document.querySelector('.su-ph') && document.querySelector('.su').dataset.fen.startsWith(want), placement(truth.screen.pieces), { timeout: 90000 }).catch(() => {});
      st = await su();
      const took = await page.evaluate(() => [Math.round(performance.now() - window.__t), Math.round(window.__gap)]);
      console.log(`     ${dev} a 3000 x 4000 JPEG (${big} bytes) read in ${took[0]} ms, longest gap between frames ${took[1]} ms`);
      check(dev, 'a 12-megapixel picture is read (pasted)', st.fen.split(' ')[0] === placement(truth.screen.pieces), st.fen);

      if (!phone) { // dropped on the page
        await press('#suclear'); await sleep(page, 200);
        await page.evaluate((b64) => {
          const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
          const dt = new DataTransfer(); dt.items.add(new File([bytes], 'a.png', { type: 'image/png' }));
          for (const type of ['dragover', 'drop']) document.querySelector('.su').dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
        }, readFileSync(new URL('screen.png', DIR)).toString('base64'));
        await page.waitForFunction((want) => !document.querySelector('.su-ph') && document.querySelector('.su').dataset.fen.startsWith(want), placement(truth.screen.pieces), { timeout: 60000 }).catch(() => {});
        check(dev, 'a picture dropped on the page is read', (await su()).fen.split(' ')[0] === placement(truth.screen.pieces), (await su()).fen);
        check(dev, 'and the app is still where it was', await page.evaluate(() => location.hash) === '#analysis');
      }

      // the page goes on as before: the position is analysed
      await press('#pset'); await sleep(page, 900);
      check(dev, 'Analyse takes the position to the board', !(await su()) && (await page.evaluate(() => window.__tb.cb.getPosition())).startsWith(placement(truth.screen.pieces)));
      check(dev, 'nothing was sent anywhere', !sent.length, sent.join(' '));
    } catch (e) { check(dev, 'ran to the end', false, e.message.split('\n')[0]); }
    const real = errs.list.filter((e) => !/Failed to load resource|ERR_FAILED/.test(e));
    check(dev, 'no page errors', !real.length, real.slice(0, 3).join(' | '));
    await close();
  }
  if (fails.length) console.log('\n' + fails.join('\n'));
  return fails.length;
}
