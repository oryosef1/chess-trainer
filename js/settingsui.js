// Settings (docs/specs/2026-12-22-ui-plan.md, step 6): a short first page of rows, each opening one page of settings; the rows are in the order
// they are used in, and each says its current value. Pure: HTML from what js/app.js gives it (vSettings wires the controls by their ids and
// data attributes). Cards that are built elsewhere (the set gallery, the coach's voices, the sources of games) come in as HTML.
import { pageHtml, rowHtml, listHtml, esc } from './gamesui.js';

// [address part (#settings-<key>), title]
export const SUBS = [
  ['training', 'Training'], ['board', 'Board and pieces'], ['look', 'Look and text'], ['sound', 'Sound and coach'],
  ['games', 'Your chess accounts'], ['language', 'Language'], ['data', 'Account and data'], ['engine', 'Engine and credits'],
];
export const subOf = s => (SUBS.some(([k]) => k === s) ? s : '');
export const hrefOf = sub => (sub ? `#settings-${sub}` : '#settings');
export const parentOf = sub => (sub ? 'settings' : 'me'); // where Back goes

const card = (inner, attrs = '') => `<section class="card"${attrs ? ' ' + attrs : ''}>${inner}</section>`;
const note = (text, attrs = '') => `<p class="note"${attrs}>${text}</p>`;
const under = text => note(text, ' style="margin-top:8px"');
// one choice of a few, marked when it is the one in use
const pick = (on, attrs, inner) => `<button type="button" class="opt ${on ? 'on' : ''}" ${attrs} aria-pressed="${!!on}">${inner}</button>`;
// a choice kept in the prefs (js/app.js setPref)
const choice = prefs => (k, v, label, extra = '') => pick(prefs[k] === v, `data-k="${k}" data-v="${v}"`, `${extra}<span>${label}</span>`);
const switchRow = (attrs, on, label, sub) => `<button type="button" class="item nochev sw" ${attrs} role="switch" aria-checked="${!!on}"><span><b>${label}</b><br><small>${sub}</small></span><span class="switch"><i></i></span></button>`;
const switches = rows => `<div class="p5list">${rows.join('')}</div>`;
const prefSwitch = prefs => (k, label, sub) => switchRow(`data-sw="${k}"`, prefs[k], label, sub);

/* ---------- the pages: what each one holds (o: see vSettings in js/app.js) ---------- */
function training(o) {
  const opt = choice(o.prefs), sw = prefSwitch(o.prefs);
  return card(`<h2>Training a day</h2><div class="chips" id="hrsset" role="group" aria-label="Training a day">${o.hours.map(x => `<button type="button" data-h="${x.h}" class="${x.on ? 'on' : ''}" aria-pressed="${x.on}">${x.label}</button>`).join('')}</div>
      ${under('Fewer hours give fewer and shorter steps: learning first, then games.')}`, 'id="hourscard"')
    + card(`<h2>Daily reminder</h2>${o.remind}${note('Saves a calendar file with one event a day. Open it to add it to your calendar. Nothing is sent anywhere.')}`, 'id="remindcard"')
    + card(`<h2>New opening moves a day</h2><div class="opts" id="nmopts">${[15, 25, 40].map(n => pick(o.newLimit === n, `data-nm="${n}"`, `<b class="aa">${n}</b><span>${n === 25 ? 'Usual' : n < 25 ? 'Slower' : 'Faster'}</span>`)).join('')}</div>
      ${under('How many new moves Today gives you. In Openings you can learn as many as you like. Today\'s number halves when 60 moves are due and stops at 120. Each move comes back again and again, further apart as you know it better.')}`, `id="nmcard"${o.hasRep ? '' : ' hidden'}`)
    + card(`<h2>Lead-in moves</h2><div class="opts two">${opt('leadin', 'me', 'I play them')}${opt('leadin', 'auto', 'Played for me')}</div>
      ${under('The moves before the part of a line you are reviewing. I play them: you play your own moves from the first move, and his replies are played for you. Played for me: the start plays itself and you only enter the move asked. A slip in the lead-in shows the right move, and that move comes back tomorrow. A new line always starts at its first new move.')}`, `id="leadcard"${o.hasRep ? '' : ' hidden'}`)
    + card(`<h2>Speed of his moves</h2><div class="opts">${[['f', 'Fast', '0.25 sec'], ['n', 'Normal', '0.7 sec'], ['s', 'Slow', '1.2 sec']].map(([v, l, t]) => opt('speed', v, l, `<b class="aa">${t}</b>`)).join('')}</div>
      ${under('How long the board waits between moves when it plays his side of a line, and in the replay from move 1.')}`, 'id="speedcard"')
    + card(`<h2>Puzzles and games</h2>${switches([
      sw('auto', 'Next puzzle automatically', 'After a first-try solve, the next puzzle starts by itself'),
      switchRow('id="rules"', o.rules, 'Game rules', 'Review your last game before the next one, stop after 2 losses, 1 hour break after a loss. For this profile.'),
    ])}`);
}

function board(o) {
  const sw = prefSwitch(o.prefs);
  return `<div class="setprev"><div class="board" id="b"></div></div>${o.setCard}`
    + switches([sw('coords', 'Coordinates', 'Letters and numbers on the board edge')])
    + note('Board size: tap the size button at the top of any board screen (Auto, L, M, S).');
}

function look(o) {
  const opt = choice(o.prefs);
  return card(`<h2>Look</h2><div class="lookopts">${o.looks}</div>
      <h3 class="sectitle">Colours</h3>${note("Light, dark, or the phone's own setting. It applies to every look and every set.", ' style="margin:0 0 8px"')}
      <div class="opts three" id="modeopts">${[['auto', 'Auto', '◐'], ['light', 'Light', '○'], ['dark', 'Dark', '●']].map(([v, l, i]) => opt('mode', v, l, `<b class="aa" data-notr>${i}</b>`)).join('')}</div>`, 'id="lookcard"')
    + card(`<h2>Text size</h2><div class="opts two">${opt('text', 'm', 'Normal', '<b class="aa" data-notr>Aa</b>')}${opt('text', 'l', 'Large', '<b class="aa big2" data-notr>Aa</b>')}</div>`, 'id="textcard"');
}

function sound(o) {
  const sw = prefSwitch(o.prefs);
  return switches([sw('sound', 'Sounds', 'Moves, right and wrong answers'), sw('vibe', 'Vibration', 'A short buzz on right and wrong answers (Android)')])
    + o.sounds
    + switches([sw('coach', 'Show the coach', "The knight beside the coach's words and on end screens")])
    + o.voices;
}

function games(o) {
  return card(`<h2>Chess.com username</h2>${note('Your games are found by this name.')}
      <input id="ccn" class="field" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Chess.com username" value="${esc(o.username)}">
      <div class="p5act"><button type="button" class="t2main" id="ccnsave" data-key="enter">Save</button></div><p class="msg" id="ccnmsg"></p>`, 'id="namecard"')
    + card(`<h2>Games to bring in</h2>${o.src}<div class="opts two" id="gmopts">${[['rapid', 'Rapid only', 'Ten minutes and up'], ['blitz', 'Rapid and blitz', 'From three minutes']].map(([k, t, sub]) => pick(o.gamesMode === k, `data-gm="${k}"`, `<b class="aa">${t}</b><span>${sub}</span>`)).join('')}</div>
      <p class="note" style="margin-top:8px" id="gmnote">${o.gmNote}</p>
      ${o.fp ? `<div class="p5list" style="margin-top:10px">${switchRow('id="fpcount"', o.fp.on, esc(o.fp.label), esc(o.fp.sub))}</div>` : ''}`, 'id="gamescard"');
}

function language(o) {
  return card(`<div class="opts two" id="langs" data-notr>${[['en', 'En', 'English'], ['he', 'עב', 'עברית']].map(([l, a, n]) => `<button type="button" data-l="${l}" class="opt ${o.lang === l ? 'on' : ''}" aria-pressed="${o.lang === l}"><b class="aa">${a}</b><span>${n}</span></button>`).join('')}</div>
    <p class="note" data-notr style="margin-top:8px">${o.lang === 'he' ? 'התפריטים, השיעורים, הסיומים, הפתיחות שלך וההסברים בסקירת המשחקים בעברית. רק שמות של שחקנים ושל פתיחות נשארים באנגלית.' : 'Menus, lessons, endgames, your opening lines and game-review explanations switch to Hebrew. Only names of players and openings stay in English.'}</p>`, 'id="langcard"');
}

const actionRow = (id, title, sub) => rowHtml({ attrs: `id="${id}"`, title, sub });
function data(o) {
  const p = o.profiles;
  const profiles = !p.on ? note(!p.signedIn ? 'Profiles need you to be signed in.' : o.online === false ? 'Profiles need a connection. Open the app again once you are online.' : 'Profiles could not be loaded right now. Reopen the app to manage them.')
    : card(`<h2>Profiles</h2><div class="list" id="profs">
      ${p.list.map(x => `<button type="button" class="item nochev" data-prof="${esc(x.id)}">${x.icon}<span><b>${esc(x.name)}</b>${x.active ? ' <span class="tag win">Active</span>' : ''}<br><small>${x.active ? p.acct : 'Tap to switch'}</small></span></button>`).join('')}
      <button type="button" class="item nochev" id="addprof">${p.addIcon}<span><b>Add a profile</b><br><small>For someone else using this account</small></span></button>
    </div>
    <div id="profform"></div>
    ${under("Each profile has its own games, progress and settings for openings. Anyone signed in with this account can open every profile. Someone with their own account doesn't need a profile: they sign in with their own.")}`, 'id="profcard"');
  const yours = card(`<h2>Your data</h2>${note(`${o.acct}. ${o.gameCount} games, ${o.importedCount} imported here. ${!p.signedIn ? 'Progress is saved only until you close this page.' : o.synced === false ? 'The latest progress is on this device and goes to your account once it syncs.' : 'Progress is saved to your account.'}`)}
    ${o.aside ? note(o.aside === 1 ? '1 saved item is damaged and was left aside. It is still in your account.' : `${o.aside} saved items are damaged and were left aside. They are still in your account.`, ' id="asidenote"') : ''}
    ${listHtml([
      actionRow('exp', 'Save backup file', 'Everything here, in one file'),
      actionRow('cp', 'Copy backup', 'The same, to paste somewhere safe'),
      rowHtml({ href: '#import', title: 'Import games by hand', sub: 'From a downloaded file, or paste one game' }),
    ])}
    <p class="msg" id="emsg" role="status"></p>
    <details class="p5fold" id="restore"><summary><b>Bring over progress from a backup file</b></summary>${note("Replaces this profile's progress with the backup's.")}<div id="bkin2"></div></details>`, 'id="datacard"');
  const account = card(`<h2>Account</h2>${note(`Signed in as <b data-notr>${esc(o.email)}</b>. These settings are kept on this device; your training progress ${o.synced === false ? 'goes to your account once it syncs' : 'is in your account'}.`)}
    ${listHtml([actionRow('sout', 'Sign out', 'On this device only')])}`, 'id="accountcard"');
  const del = o.delData ? card(`<h2>Delete my data</h2>${note("Deletes this profile's games, reviews and opening cards from your account and signs you out. Backup files you saved stay where you put them.")}<div class="row"><button type="button" class="alt" id="deldata">Delete my data</button></div><div id="delbox"></div>`, 'id="delcard"') : '';
  return profiles + yours + account + del;
}

function engine(o) {
  if (o.spare) return o.credits; // (a newcomer cannot choose between engines: the credits alone, js/lite.js)
  return card(`<h2>Engine</h2>
      <div class="opts two">${['full', 'lite'].map(k => pick(o.wanted === k, `data-eng="${k}"`, `<b class="aa">${k === 'full' ? 'Full' : 'Lite'}</b><span>${k === 'full' ? 'Strongest · 100 MB once' : 'Small · fast'}</span>`)).join('')}</div>
      <p class="note" id="engstat" style="margin-top:8px"></p>
      <div class="row"><button type="button" class="alt" id="engtest">Test it on this device</button></div>`, 'id="engcard"')
    + o.credits;
}

const BODIES = { training, board, look, sound, games, language, data, engine };

// the first page: o = { values: { <sub>: HTML } , backLabel }
export const mainHtml = o => pageHtml({ page: 'settings', title: 'Settings', back: true, backLabel: o.backLabel,
  body: listHtml(SUBS.map(([k, title]) => rowHtml({ href: hrefOf(k), title, sub: o.values[k] || '' })))
    + (o.all ? switches([switchRow('id="showall"', o.all.on, 'Show everything', 'Every drill, page and option')]) : '') }); // (o.all: a newcomer's profile)
// one page of settings
export const subHtml = (sub, o) => pageHtml({ page: `settings-${sub}`, title: SUBS.find(([k]) => k === sub)[1], back: true, backLabel: o.backLabel, body: BODIES[sub](o) });
