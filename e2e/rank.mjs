// Sounds and ranks (docs/specs/2026-12-17-looks.md): the level chip shows the rank emblem (from the private backup), Me's Rank card and ladder, the rank-up card
// once per new rank, Settings -> Sounds lists the packs and the play button starts a Web Audio source. Phone and computer, English and Hebrew.
// Shots: rank-chip-<phone|computer>[-he], rank-me-<...>, rank-up-<...>, sounds-settings-<...> in e2e/shots/.   CT_BACKUP=<file> node e2e/rank.mjs
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, shot, noHorizontalScroll, visibleEnglish } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function rank({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, 220)}`); if (!ok) fails++; };
  if (!backup) { console.log('CT_BACKUP not set: the rank e2e needs the private backup (Bishop II)'); return 1; }
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const he = lang === 'he', dev = `${phone ? 'phone' : 'computer'}-${lang}`, sfx = `${phone ? 'phone' : 'computer'}${he ? '-he' : ''}`;
    const { page, close } = await launch({ phone, lang, baseURL: url, browser }); const errs = errors(page);
    await page.addInitScript(() => { window.__src = 0; const s = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.__src++; return s.apply(this, a); }; });
    const go = async h => { await page.evaluate(x => { location.hash = x; }, h); await sleep(1100); };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      if (await page.$('#roast')) { await page.click('#rx'); await sleep(500); }
      await go('today');
      // the level and the emblem: on Level and rank (Today has only the Profile button)
      check(dev, 'Today has the Profile button', await page.evaluate(() => document.querySelector('[data-page=today] ~ .probtn, .probtn')?.getAttribute('href') === '#me'));
      await go('me-level');
      const chip = await page.evaluate(() => { const i = document.querySelector('#rankcard img.rkbig'), x = document.querySelector('.xpbar'); return i && x && { src: i.getAttribute('src'), w: i.naturalWidth, text: x.textContent.replace(/\s+/g, ' ').trim(), bar: x.querySelector('.progress i').style.width }; });
      check(dev, 'Level and rank shows the Bishop II emblem, loaded', chip && /bishop2/.test(chip.src) && chip.w > 0, JSON.stringify(chip));
      check(dev, 'the level number and XP today, and the bar fills', chip && /8/.test(chip.text) && /XP|ניסיון/.test(chip.text) && /^\d+%$/.test(chip.bar), JSON.stringify(chip));
      await shot(page, `rank-chip-${sfx}`);
      await go('today');
      check(dev, 'the backup first lands silently: no rank-up card, rankSeen recorded', !(await page.$('#rankup')) && await page.evaluate(() => __ct.S.meta.rankSeen) === 7);
      // Me › Level and rank (changed 2026-12-19, docs/specs/2026-12-19-one-truth.md D6: the Rank card moved from Me to its Details page; Me shows "Lv 8")
      await go('me');
      check(dev, 'Me: the Lv link opens Level and rank', await page.evaluate(() => { const a = document.querySelector('#me-top [data-st="lv"]'); return !!a && a.getAttribute('href') === '#me-level' && a.dataset.v === '8'; }));
      await go('me-level');
      const me = await page.evaluate(() => ({ name: document.querySelector('#rankcard .rkname')?.textContent.trim(), n: document.querySelectorAll('#rkladder .rk').length,
        earned: document.querySelectorAll('#rkladder .rk.earned').length, next: [...document.querySelectorAll('#rkladder .rk.next')].map(e => e.dataset.rank), locked: document.querySelectorAll('#rkladder .rk.locked').length,
        cur: document.querySelector('#rkladder .rk.cur')?.dataset.rank, scrolls: (l => l.scrollWidth > l.clientWidth)(document.getElementById('rkladder')) }));
      check(dev, 'Me: the Rank card names the rank', me.name === (he ? 'רץ II' : 'Bishop II'), JSON.stringify(me));
      check(dev, 'Me: the ladder has 19, 8 earned, 1 next (Bishop III), 10 locked, current is Bishop II, and it scrolls', me.n === 19 && me.earned === 8 && me.next.join() === 'bishop3' && me.locked === 10 && me.cur === 'bishop2' && me.scrolls, JSON.stringify(me));
      const vis = await page.evaluate(() => { const l = document.getElementById('rkladder').getBoundingClientRect(), c = document.querySelector('#rkladder .cur').getBoundingClientRect(); return c.left >= l.left - 1 && c.right <= l.right + 1; });
      check(dev, 'Me: the ladder is scrolled to the current rank', vis);
      check(dev, 'Me: the card is compact (under 230px tall)', await page.evaluate(() => document.getElementById('rankcard').getBoundingClientRect().height < 230));
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'Me: no horizontal page scroll', s.ok); }
      if (he) check(dev, 'Me: no English left in the Rank card', (await visibleEnglish(page, [], '#rankcard')).length === 0, (await visibleEnglish(page, [], '#rankcard')).join('|'));
      await page.evaluate(() => { document.getElementById('rankcard').scrollIntoView({ block: 'center' }); }); await sleep(200);
      await shot(page, `rank-me-${sfx}`);
      // rank-up: cross Bishop (level 9) -> Rook I (level 10, 4860 XP)
      await page.evaluate(() => { __ct.S.meta.xp.total = 4900; }); await go('today');
      const up = await page.evaluate(() => ({ t: document.querySelector('#rankup .sheet')?.textContent.replace(/\s+/g, ' ').trim(), img: document.querySelector('#rankup img')?.getAttribute('src'), seen: __ct.S.meta.rankSeen }));
      check(dev, 'crossing into Rook I shows the rank-up card with its emblem, rankSeen = 9', !!up.t && /rook1/.test(up.img) && up.seen === 9 && (he ? /צריח I/.test(up.t) : /You reached Rook I/.test(up.t)), JSON.stringify(up));
      check(dev, 'the rank-up card names the next rank', he ? /צריח II/.test(up.t || '') : /Rook II/.test(up.t || ''), up.t);
      if (he) check(dev, 'rank-up: no English left', (await visibleEnglish(page, [], '#rankup')).length === 0, (await visibleEnglish(page, [], '#rankup')).join('|'));
      await shot(page, `rank-up-${sfx}`);
      await page.click('#ru-x'); await sleep(200);
      check(dev, 'tapping closes it', !(await page.$('#rankup')));
      await go('train'); await go('today'); await go('me'); await go('today');
      check(dev, 'it does not come back (shown once)', !(await page.$('#rankup')));
      await go('me-level');
      const chip2 = await page.evaluate(() => document.querySelector('#rankcard img.rkbig')?.getAttribute('src'));
      check(dev, 'Level and rank now shows Rook I', /rook1/.test(chip2 || ''), chip2);
      // Settings -> Sounds: its row is right after Look's on the first page, the choices are on the Sound page
      await go('settings');
      const order = await page.evaluate(() => [...document.querySelectorAll('.p5[data-page="settings"] .p5list a')].map(a => a.getAttribute('href')));
      await go('settings-sound');
      const sn = await page.evaluate(() => ({ card: !!document.getElementById('soundcard'), rows: [...document.querySelectorAll('#soundcard .sndrow .sndopt')].map(e => e.dataset.v), on: document.querySelector('#soundcard .sndopt.on')?.dataset.v, plays: document.querySelectorAll('#soundcard .sndplay').length }));
      check(dev, 'Settings -> Sounds sits right after Look and lists the five choices with a play button each', sn.card && order.indexOf('#settings-look') >= 0 && order.indexOf('#settings-sound') === order.indexOf('#settings-look') + 1 && sn.rows.join() === 'look,club,arcade,study,classic' && sn.plays === 5 && sn.on === 'look', JSON.stringify(sn));
      check(dev, 'the Sounds master switch is still there', await page.evaluate(() => !!document.querySelector('[data-sw=sound]')));
      await page.evaluate(() => { window.__src = 0; }); errs.clear();
      await page.click('#soundcard [data-play=club]'); await sleep(900);
      const n1 = await page.evaluate(() => window.__src);
      check(dev, 'play starts Web Audio sources (the pack\'s good and move cues)', n1 >= 1, n1);
      await page.click('#soundcard [data-play=arcade]'); await sleep(900);
      check(dev, 'another pack plays too', await page.evaluate(() => window.__src) > n1);
      await page.click('#soundcard [data-play=classic]'); await sleep(700);
      await page.click('#soundcard .sndopt[data-v=study]'); await sleep(300);
      const st = await page.evaluate(() => ({ pref: JSON.parse(localStorage.getItem('prefs1')).sounds, on: document.querySelector('#soundcard .sndopt.on')?.dataset.v }));
      check(dev, 'picking Study is kept in prefs1 and marked', st.pref === 'study' && st.on === 'study', JSON.stringify(st));
      check(dev, 'no console error from the sounds', errs.list.length === 0, errs.list.join(' | '));
      if (he) check(dev, 'Settings sounds card: no English left', (await visibleEnglish(page, [], '#soundcard')).filter(s => !/club night|arcade|study|classic/i.test(s)).length === 0, (await visibleEnglish(page, [], '#soundcard')).join('|'));
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'Settings: no horizontal page scroll', s.ok); }
      await page.evaluate(() => { document.getElementById('soundcard').scrollIntoView({ block: 'start' }); scrollBy(0, -80); }); await sleep(200);
      await shot(page, `sounds-settings-${sfx}`);
      check(dev, 'no page errors overall', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(dev, 'ran without crashing', false, e.message.split('\n')[0]); }
    await close();
  }
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await rank({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
