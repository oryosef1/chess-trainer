// Desktop mode for wide screens (docs/specs/2026-12-19-desktop.md): the pure part, no DOM. js/app.js asks it which routes show a list and a
// detail side by side and which game the Games page opens; css/base.css holds the layout ("desktop mode" at its end); tests/desk.test.mjs.

// a computer screen wide and tall enough for the desktop layout (the same numbers as the @media blocks in css/base.css)
export const DESK_QUERY = '(min-width:1600px) and (min-height:760px)';
// the text scale (--desk-scale) by the viewport's height in desktop mode: the board grows with the height, the text with it
export const deskScale = h => (h >= 1300 ? 1.4 : h >= 1000 ? 1.1 : 1);

// Me's sub-pages: on a computer they open in the pane beside the Me page. A new sub-page of Me registers here (the roast stays full screen):
// ME_PAGES are routes of their own, ME_SUBS the Details pages of Me (#me-<sub>, vProgress(sub)).
export const ME_PAGES = ['week', 'trophies', 'villains', 'settings', 'extras'];
export const ME_SUBS = ['spots', 'weeks', 'ratings', 'level', 'lines'];
// the Skills page (#me-skills) and a skill's detail (#skill-<id>) take the whole screen: the page is a grid of cards (docs/specs/2026-12-18-skills.md), not a list
// the route that draws each list
export const LISTS = { games: ['games'], me: ['me'] };

// The list and the detail a route shows on a computer: { list: 'games' | 'me', detail: [route, ...args] | null } (null: the list's own default),
// or null when the route is not one of them. An opening's page of Games (games-opening-<colour>-<name>), a game's start and its full summary (game-<rid>-full) are details; a deep link into its step-through (game-<rid>-<ply>) is a board screen.
export function splitOf(hash) {
  const [name, ...args] = String(hash || '').replace(/^#/, '').split('-');
  if (name === 'games' && !args.length) return { list: 'games', detail: null };
  if (name === 'games' && args.length === 3 && args[0] === 'opening' && args[1] && args[2]) return { list: 'games', detail: ['games', ...args] }; // an opening's page
  if (name === 'game' && args.length === 1 && args[0]) return { list: 'games', detail: ['game', args[0]] };
  if (name === 'game' && args.length === 2 && args[0] && args[1] === 'full') return { list: 'games', detail: ['game', args[0], 'full'] };
  if ((name === 'me' || name === 'progress') && !args.length) return { list: 'me', detail: null };
  if (name === 'me' && args.length === 1 && ME_SUBS.includes(args[0])) return { list: 'me', detail: ['me', args[0]] };
  if (ME_PAGES.includes(name) && !args.length) return { list: 'me', detail: [name] };
  if (name === 'settings' && args.length === 1 && args[0]) return { list: 'me', detail: ['settings', args[0]] }; // a page of Settings
  return null;
}

// The game the Games page opens beside its list: the newest loss not reviewed yet, else the newest game; null without games.
// games: newest first, each { rid, id }; lost(g), reviewed(g) -> boolean.
export function pickGame(games, { lost = () => false, reviewed = () => false } = {}) {
  if (!games || !games.length) return null;
  const g = games.find(x => lost(x) && !reviewed(x)) || games[0];
  return g.rid;
}

// the default detail of a list: Games opens a game's summary, Me the weekly report
export function defaultDetail(list, rid) {
  if (list === 'games') return rid ? ['game', rid] : null;
  if (list === 'me') return ['week'];
  return null;
}
