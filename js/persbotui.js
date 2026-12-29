// Play a person: the screens (docs/specs/2026-12-21-play-a-person.md). The profile, its book and its choices are js/persbot.js (pure); the words are
// js/persbottext.js. This file draws them and gets the games. app.js gives it what it needs (makePersonUI(env)): the store (S), the shell (topbar, go,
// saveMeta), the scout's games (scoutGames), the coach's game (coachGame, which takes a `persona`) and the engine's answer for when Maia is down.
// A game left unfinished is kept on every device of the account (env.open, js/coachopen.js), and as this device's place (env.at, js/resume.js: one key per
// player, a day): coachGame saves both through persona.keep. A reload or a closed tab during the game opens it again; otherwise his card offers Continue.
//   #person                   the entry: the second player, Me, recent players, a field for a Chess.com username
//   #person-bini | -me | -cc-<username>   the player's card (built on first use, kept on this device): strength, style, book, then Play him
//   #personrep-<same>         his repertoire: his main lines as each colour, with their share of his games and his score
import { Chess } from '../lib/chess.js';
import * as PB from './persbot.js';
import * as HU from './human.js';
import * as LEG from './legacy.js';
import { T } from './persbottext.js';
import { fetchIdle } from './neterr.js';
import { holds } from './coachopen.js';

export const CACHE = 'persbot1', KEEP = 8, RECENT = 8, WINDOW = 183 * 86400; // the profiles kept on this device; the last 6 months of a player's games
export const NAME = /^[A-Za-z0-9_-]{2,30}$/;
export const TABS = { person: 'train', personrep: 'train' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pace = () => new Promise(r => setTimeout(r, 0));
export const idOf = (kind, user = '') => (kind === 'cc' ? 'cc:' + user.toLowerCase() : kind);
export const routeOf = (kind, user = '') => (kind === 'cc' ? `person-cc-${user}` : `person-${kind}`);
export const GAME = 'g1'; // the id of a kept game (js/resume.js): change it when what is kept changes
export const flowOf = (kind, user = '') => 'person:' + idOf(kind, user);
// has HE made a move in a kept game? (as Black the bot's first move is in it already)
export const started = g => !!g && Array.isArray(g.sans) && g.sans.length > (g.color === 'b' ? 1 : 0);
const repRouteOf = (kind, user = '') => (kind === 'cc' ? `personrep-cc-${user}` : `personrep-${kind}`);
const pctText = x => `${Math.round(x)}%`;

// The bot of one game, for the coach's game screen: move(fens, gone) -> { uci, book, share?, left?, failed? } | null (the screen was left).
// In his book: his own move by how often he played it, after a short natural pause. Out of it: Maia at his level, nudged by his style.
export function makePersona(p, botColor, { fallback = null, rng = Math.random, route = '', pause = true } = {}) {
  const bot = PB.makeBot(p, botColor, rng);
  const persona = {
    kind: p.kind, name: p.user, rating: PB.roundRating(p.rating || 1500), level: p.level, route, bot, style: p.style, profile: p,
    async move(fens, gone = () => false) {
      const fen = fens[fens.length - 1], was = bot.left, t0 = Date.now();
      const b = bot.pick(fen), u = b && PB.sanToUci(fen, b.san);
      if (b && !u) bot.left = true; // a book move that is not legal here (an old profile): out of the book, never a crash
      if (b && u) { if (pause) await sleep(450 + rng() * 900); return gone() ? null : { uci: u, book: true, share: b.share }; }
      let uci = null, failed = false;
      try {
        const probs = await HU.humanProbs({ fens, level: p.level, temperature: PB.tempFor(p.style) });
        if (gone()) return null;
        uci = PB.sampleProbs(PB.adjustProbs(probs, fen, p.style), rng);
      } catch (e) { if (gone()) return null; failed = true; }
      if (!uci) { failed = true; uci = fallback ? await fallback(fen) : null; if (gone()) return null; }
      if (!uci) { const ms = new Chess(fen).moves({ verbose: true }), m = ms[Math.floor(rng() * ms.length)]; uci = m ? m.from + m.to + (m.promotion || '') : null; } // nothing answered: any legal move, never a stuck game
      if (pause) { const left = 500 + rng() * 700 - (Date.now() - t0); if (left > 0) await sleep(left); }
      return gone() || !uci ? null : { uci, book: false, left: !was && bot.left, failed };
    },
  };
  return persona;
}

export function makePersonUI(env) {
  const { S, view, $, esc, nm, ic, topbar, go, saveMeta, store, at } = env;
  let gen = 0; // the latest drawing of a player's page: an older one still loading must not draw (or start a game) over it

  /* ---------- the profiles kept on this device ---------- */
  let chain = Promise.resolve();
  const kept = async key => { const c = await store.cacheGet(CACHE), p = c && c.profiles && c.profiles[key]; return PB.usable(p) ? p : null; };
  const keep = (key, p) => (chain = chain.then(async () => {
    const c = (await store.cacheGet(CACHE)) || { order: [], profiles: {} }, order = [key, ...c.order.filter(k => k !== key && c.profiles[k])].slice(0, KEEP), profiles = {};
    for (const k of order) profiles[k] = k === key ? p : c.profiles[k];
    return store.cachePut(CACHE, { order, profiles });
  }).catch(() => false));
  const allKept = async () => { const c = await store.cacheGet(CACHE); return c && c.profiles ? c.profiles : {}; };

  /* ---------- his games, and the profile built from them ---------- */
  const ownRows = () => env.ownRecords().map(g => ({ ...g, lab: env.labelsOf(g) }));
  // the accuracy of the latest analysed games (a few: it is the slow part), put on the rows
  function withAcc(rows, recs) {
    if (!env.accuracy) return rows;
    const idx = recs.map((g, i) => [g, i]).filter(([g]) => g.ev && g.uci).sort((a, b) => (b[0].end || 0) - (a[0].end || 0)).slice(0, 40);
    for (const [g, i] of idx) { try { const a = env.accuracy(g); if (typeof a === 'number' && a >= 0) rows[i].acc = a; } catch (e) { /* no accuracy for this one */ } }
    return rows;
  }
  async function gamesFor(kind, user, onStep) {
    if (kind === 'bini') {
      let seed;
      try { const r = await fetchIdle(LEG.seedUrl('bini')); if (!r.ok) throw new Error('Could not read his games (' + r.status + ')'); seed = await r.json(); }
      catch (e) { if (e.code === 'li-idle') throw Object.assign(new Error(T.failed), { plain: true }); throw e; } // (not Chess.com: a file of the app)
      return { rows: withAcc(seed.map(PB.fromRecord), seed), source: 'seed' };
    }
    if (kind === 'me') { const recs = ownRows(); return { rows: withAcc(recs.map(PB.fromRecord), recs), source: 'own' }; }
    let games = await env.scoutGames('chesscom', user, onStep);
    const cut = Date.now() / 1000 - WINDOW, recent = games.filter(g => (g.end || 0) >= cut);
    if (recent.length >= 30) games = recent; // the last 6 months, unless that leaves too few to see his book
    return { rows: games, source: 'chess.com' };
  }
  const nameOf = (kind, user) => (kind === 'bini' ? 'Bini' : kind === 'me' ? env.myName() || T.meName : user);
  // -> the profile of a player: the kept one, or built now (force: built again)
  async function ensure(kind, user = '', { force = false, onStep = null } = {}) {
    const key = idOf(kind, user);
    let p = force ? null : await kept(key);
    if (p && kind === 'me' && p.n !== env.ownRecords().length) p = null; // his own games changed
    if (p) return p;
    onStep && onStep(T.getting);
    const { rows, source } = await gamesFor(kind, user, onStep);
    if (!rows.length) throw Object.assign(new Error(T.noGames), { plain: true });
    onStep && onStep(T.building(rows.length));
    await pace();
    const old = await kept(key);
    p = await PB.buildProfile(rows, { kind, user: nameOf(kind, user), source, speed: old && old.speed, tick: pace });
    await keep(key, p);
    return p;
  }
  // the unfinished games against one player, newest first. This device's place of an older version joins them
  const heldOf = key => {
    const l = at.load('person:' + key, GAME), of = () => env.open.list().filter(g => g.who === key && started(g));
    if (started(l) && l.gid && !of().some(g => holds(g.sans, l))) { const { id, step, on, ...g } = l; env.open.put({ ...g, who: key }); }
    return of();
  };
  const errText = e => (e && e.plain ? e.message : /No Chess\.com player/.test(e && e.message) ? T.noPlayer : /Chess\.com answered (\d+)/.test(e && e.message) ? T.chessAnswered(RegExp.$1) : /Failed to fetch|NetworkError|Load failed/i.test(e && e.message) ? T.offline : e && e.code === 'li-idle' ? T.slow : (e && e.message) || T.failed);
  const remember = (kind, user, p) => {
    if (kind !== 'cc') return;
    const list = (S.meta.persons || []).filter(x => x.user.toLowerCase() !== user.toLowerCase());
    S.meta.persons = [{ user, at: Date.now(), n: p.n }, ...list].slice(0, 12); saveMeta();
  };

  /* ---------- #person: who to play ---------- */
  async function list() {
    const h0 = location.hash, keptAll = await allKept(); if (location.hash !== h0) return;
    const own = env.ownRecords().length, showBini = !!S.meta.legacy && S.meta.seed !== 'bini';
    const row = (href, name, sub, key, ico = 'swords') => `<a class="item" href="#${esc(href)}">${ic(ico, 'var(--a-train, var(--soft))')}<span><b>${name}</b><br><small>${esc(sub)}</small></span>${heldOf(key)[0] ? `<span class="tag">${esc(T.held)}</span>` : ''}</a>`;
    const subOf = (key, dflt) => (keptAll[key] && PB.usable(keptAll[key]) ? T.builtFrom(keptAll[key].n) : dflt);
    const rows = [
      showBini ? row('person-bini', nm('Bini'), subOf('bini', T.biniSub), 'bini') : '',
      own ? row('person-me', esc(T.meName), subOf('me', T.yourGames(own)), 'me') : `<div class="item nochev"><span><b>${esc(T.meName)}</b><br><small>${esc(T.noOwn)}</small></span></div>`,
    ].join('');
    const recent = (S.meta.persons || []).slice(0, RECENT);
    const recentHtml = recent.length ? `<section class="card" id="pbrecent"><h2>${esc(T.recent)}</h2><div class="list">${recent.map(x => row(routeOf('cc', x.user), nm(x.user), T.recentSub((keptAll[idOf('cc', x.user)] || x).n || 0), idOf('cc', x.user))).join('')}</div></section>` : '';
    view.innerHTML = `${topbar(T.title, { close: 'tr-play' })}
      <section class="hero" style="margin-top:8px"><h2>${esc(T.heroH)}</h2><p>${esc(T.heroP)}</p></section>
      <section class="card" id="pbwho"><h2>${esc(T.who)}</h2><div class="list">${rows}</div></section>
      ${recentHtml}
      <section class="card"><h2>${esc(T.another)}</h2><p class="note">${esc(T.anotherNote)}</p>
        <input id="pbu" class="field" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Username" aria-label="${esc(T.userAria)}">
        <div class="row"><button type="button" id="pbgo">${esc(T.build)}</button></div><p class="msg" id="pbmsg"></p></section>`;
    const submit = () => {
      const u = $('#pbu').value.trim().replace(/^@/, '');
      if (!NAME.test(u)) { $('#pbmsg').className = 'msg bad'; $('#pbmsg').textContent = T.badName; return; }
      go(routeOf('cc', u));
    };
    $('#pbgo').onclick = submit; $('#pbu').onkeydown = e => { if (e.key === 'Enter') submit(); };
  }

  /* ---------- #person-<who>: the card, then the game ---------- */
  async function setup(kind, user = '') {
    if (!['bini', 'me', 'cc'].includes(kind) || (kind === 'cc' && !NAME.test(user))) return go('person');
    const h0 = location.hash, my = ++gen, alive = () => my === gen && location.hash === h0;
    const flow = flowOf(kind, user), key = idOf(kind, user), choice = { color: 'r', mode: 'coached' };
    let { straight } = at.page(flow, GAME, env.fresh()); // straight: the app has just loaded on a game he was playing
    view.innerHTML = `${topbar(T.title, { subHtml: nm(nameOf(kind, user)), close: 'person' })}<section class="card"><p class="soft" id="pbstep">${esc(T.getting)}</p></section>`;
    // the game on the coach's screen: a new one by the card's choices, or the kept one (held) where it was
    const play = (p, held, pref) => {
      const color = held ? held.color : pref.color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : pref.color;
      const prof = held && held.speed ? PB.setSpeed({ ...p }, held.speed) : p; // the same bot, even if the card's time control was changed since
      const persona = makePersona(prof, color === 'w' ? 'b' : 'w', { fallback: env.fallback, route: routeOf(kind, user) });
      if (held) Object.assign(persona.bot, held.bot); // (still in his book, or where he left it)
      persona.keep = g => {
        const all = { ...g, speed: prof.speed, bot: { left: persona.bot.left, ply: persona.bot.ply, moves: persona.bot.moves } }, gid = env.open.put({ ...all, who: key });
        at.save(flow, GAME, g.sans.length, { ...all, gid, on: true }); return gid;
      };
      persona.resume = g => play(p, g); // (further along on another device)
      persona.forget = () => at.clear(flow);
      at.playing(flow);
      const clock = held ? held.clock : pref.clock && pref.clock !== 'off' ? pref.clock : null;
      env.coachGame({ color, mode: held ? held.mode : pref.mode, routine: false, clock, persona, resume: held });
    };
    let off = () => {}; // the card hears of games from other devices while it is shown
    env.onLeave(() => off());
    const run = async force => {
      let p;
      try { p = await ensure(kind, user, { force, onStep: t => { const el = $('#pbstep'); if (el) el.textContent = t; } }); }
      catch (e) {
        if (!alive()) return;
        view.innerHTML = `${topbar(T.title, { subHtml: nm(nameOf(kind, user)), close: 'person' })}<section class="card"><p class="msg bad" id="pberr">${esc(errText(e))}</p><div class="row"><button type="button" id="pbretry">${esc(T.retry)}</button></div></section>`;
        $('#pbretry').onclick = () => run(true); return;
      }
      if (!alive()) return;
      remember(kind, user, p);
      const last = straight ? at.load(flow, GAME) : null, held = started(last) ? heldOf(key).find(g => holds(g.sans, last)) : last; straight = false;
      if (held) play(p, held); else draw(p);
    };
    const draw = p => {
      const pref = S.meta.coachPrefs || choice;
      const choices = PB.speedChoices(p), me = kind === 'me', c = PB.castleOf(p), st = p.style, rating = PB.roundRating(p.rating || 1500);
      const lines = [];
      if (c) lines.push((c.side === 'short' ? T.castleShort : c.side === 'long' ? T.castleLong : T.castleNone)(pctText(c.pct)));
      lines.push(({ high: T.tradeHigh, mid: T.tradeMid, low: T.tradeLow })[PB.band(st.trade)], ({ high: T.aggrHigh, mid: T.aggrMid, low: T.aggrLow })[PB.band(st.aggr)]);
      lines.push(typeof st.blunder === 'number' ? T.blunders(pctText(st.blunder * 100)) : T.guessed);
      const nW = Object.keys(p.book.w).length, nB = Object.keys(p.book.b).length;
      const list = heldOf(key), held = list[0];
      if (!held) at.clear(flow); // he left before his first move, or the game ended on another device: nothing to continue
      const again = `<button type="button" class="${held ? 'ghost' : 'alt'}" id="pbagain">${esc(T.buildAgain)}</button>`;
      const chip = (g, v, t, on) => `<button type="button" data-v="${v}" class="${on ? 'on' : ''}">${esc(t)}</button>`;
      view.innerHTML = `${topbar(T.title, { subHtml: nm(p.user), close: 'person' })}
        <section class="hero" style="margin-top:8px"><div class="eyebrow">${esc(T.builtFrom(p.n))}</div><h2>${nm(p.user)}</h2>
          <p id="pbplays"><span>${esc(T.plays(rating))}</span>${p.rating > 1900 ? ` <span>${esc(T.capped(1900))}</span>` : ''}</p>
          ${p.n < 30 ? `<p class="msg warn">${esc(T.thin(p.n))}</p>` : ''}</section>
        ${held ? `<section class="card" id="pbopen"><p id="pbheld"><b>${esc(T.held)}</b><br><span>${esc(T.heldLine(held.color, Math.ceil(held.sans.length / 2)))}</span>${list.length > 1 ? ` ${env.held.last(held)}` : ''}</p><div class="row"><button type="button" class="ghost" data-drop="0">Discard</button></div>${env.held.rest(list)}</section>` : ''}
        <section class="card"><h2>${esc(T.strength)}</h2>
          ${choices.length > 1 ? `<div class="chips" data-g="speed" role="group" aria-label="${esc(T.strength)}">${choices.map(s => chip('speed', s, T.speedRating(s, p.speeds[s].rating), s === p.speed)).join('')}</div>` : `<p class="soft">${esc(p.speed ? T.speedRating(p.speed, p.speeds[p.speed].rating) : '')}</p>`}</section>
        <section class="card"><h2>${esc(T.style)}</h2><div class="list" id="pbstyle">${lines.map(t => `<div class="item nochev"><span>${esc(t)}</span></div>`).join('')}</div></section>
        <section class="card"><h2>${esc(T.bookH)}</h2><p class="soft" id="pbbook">${esc(T.bookSize(nW, nB))}</p><p class="note">${esc(T.bookNote)}</p>
          <div class="row"><a class="btnlink quiet" id="pbrep" href="#${repRouteOf(kind, user)}">${esc(me ? T.repLinkMe : T.repLink)}</a>${held ? again : ''}</div></section>
        <section class="card"><h2>${esc(T.colour)}</h2><div class="chips" data-g="color">${[['w', 'White'], ['b', 'Black'], ['r', 'Random']].map(([k, t]) => chip('color', k, t, pref.color === k)).join('')}</div></section>
        <section class="card"><h2>${esc(T.coaching)}</h2><div class="chips" data-g="mode">${[['coached', 'Coached'], ['exam', 'Exam']].map(([k, t]) => chip('mode', k, t, pref.mode === k)).join('')}</div></section>
        <section class="card"><h2>${esc(T.clock)}</h2><div class="chips" data-g="clock">${[['off', T.noClock], ...env.clockChoices(pref.clock)].map(([k, t]) => chip('clock', k, t, (pref.clock || 'off') === k)).join('')}</div><p class="note">${esc(T.clockNote)}</p></section>
        <div class="actions">${held ? `<button type="button" class="alt" id="pbplay">${esc(T.newGame)}</button><button type="button" id="pbcont">${esc(T.cont)}</button>` : `${again}<button type="button" id="pbplay">${esc(me ? T.playMe : T.playHim)}</button>`}</div>`;
      for (const g of view.querySelectorAll('.chips[data-g]')) for (const b of g.querySelectorAll('button')) b.onclick = () => {
        if (g.dataset.g === 'speed') { PB.setSpeed(p, b.dataset.v); keep(idOf(kind, user), p); return draw(p); }
        pref[g.dataset.g] = b.dataset.v; for (const x of g.querySelectorAll('button')) x.classList.toggle('on', x === b);
      };
      $('#pbagain').onclick = () => { view.innerHTML = `${topbar(T.title, { subHtml: nm(nameOf(kind, user)), close: 'person' })}<section class="card"><p class="soft" id="pbstep">${esc(T.getting)}</p></section>`; run(true); };
      $('#pbplay').onclick = () => { S.meta.coachPrefs = pref; saveMeta(); at.clear(flow); play(p, null, pref); };
      if (held) { $('#pbcont').onclick = () => play(p, held); env.held.bind($('#pbopen'), list, g => play(p, g), () => { at.clear(flow); draw(p); }); }
      off(); off = env.open.listen(() => { if (alive() && $('#pbplay') && list.map(g => g.gid + g.sans.length).join() !== heldOf(key).map(g => g.gid + g.sans.length).join()) draw(p); });
    };
    run(false);
  }

  /* ---------- #personrep-<who>: his repertoire ---------- */
  async function rep(kind, user = '') {
    if (!['bini', 'me', 'cc'].includes(kind) || (kind === 'cc' && !NAME.test(user))) return go('person');
    const h0 = location.hash, alive = () => location.hash === h0, me = kind === 'me';
    view.innerHTML = `${topbar(me ? T.repTitleMe : T.repTitle, { subHtml: nm(nameOf(kind, user)), close: routeOf(kind, user) })}<section class="card"><p class="soft" id="pbstep">${esc(T.getting)}</p></section>`;
    let p;
    try { p = await ensure(kind, user, { onStep: t => { const el = $('#pbstep'); if (el) el.textContent = t; } }); }
    catch (e) { if (alive()) view.querySelector('.card').innerHTML = `<p class="msg bad">${esc(errText(e))}</p>`; return; }
    if (!alive()) return;
    const lt = env.lineText;
    const part = (c, title, headTitle) => {
      const R = PB.repertoire(p, c);
      const row = (x, big) => `<div class="item nochev pbline"><span><b class="${big ? 'pbhead' : ''}">${esc(lt(x.san))}</b><br><small><span>${esc(T.repGames(x.n, pctText(x.pct)))}</span> · <span>${esc((me ? T.repScoreMe : T.repScore)(pctText(x.score)))}</span></small><div class="meter"><i class="good" style="width:${Math.min(100, x.pct)}%"></i></div></span></div>`;
      return `<section class="card pbrep" data-c="${c}"><h2>${esc(title)}</h2>
        ${R.heads.length ? `<h3 class="soft">${esc(headTitle)}</h3><div class="list">${R.heads.map(x => row(x, true)).join('')}</div>` : ''}
        ${R.lines.length ? `<h3 class="soft">${esc(T.repLines)}</h3><div class="list">${R.lines.map(x => row(x, false)).join('')}</div>` : `<p class="soft">${esc(T.repEmpty)}</p>`}</section>`;
    };
    view.innerHTML = `${topbar(me ? T.repTitleMe : T.repTitle, { subHtml: `${nm(p.user)} · ${esc(T.repSub(p.n))}`, close: routeOf(kind, user) })}
      ${part('w', T.repW, T.repFirst)}${part('b', T.repB, T.repAnswer)}
      <p class="note">${esc(T.repNote)}</p>
      <div class="actions"><button type="button" id="pbplay">${esc(me ? T.playMe : T.playHim)}</button></div>`;
    $('#pbplay').onclick = () => go(routeOf(kind, user));
  }

  // the end of a game against him: where his book ended, and the way to his repertoire and to another game
  function endHtml(persona) {
    const bot = persona.bot, me = persona.kind === 'me';
    const where = !bot.left ? T.endAll : bot.ply <= 1 ? T.endNone : T.endAt(Math.floor(bot.ply / 2) + 1);
    return { text: where, repHref: '#' + repRouteOf(persona.kind, persona.kind === 'cc' ? persona.name : ''), repLabel: me ? T.repLinkMe : T.repLink, againLabel: me ? T.playAgainMe : T.playAgain };
  }
  return { list, setup, rep, endHtml, ensure, kept, keep, views: { person: (kind, ...rest) => (kind ? setup(kind, rest.join('-') || (kind === 'cc' ? '' : '')) : list()), personrep: (kind, ...rest) => rep(kind, rest.join('-')) } };
}
