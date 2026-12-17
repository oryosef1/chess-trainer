// Looks: the names, boot colours and font links of the four looks, and the prefs migration. Pure (no DOM, no storage), node-tested.
// The head script of index.html repeats the boot colours and font links (it runs before any module); tests/looks.test.mjs checks they agree.
export const LOOK_IDS = ['club', 'arcade', 'study', 'classic'];
const GF = 'https://fonts.googleapis.com/css2?';
export const LOOKS = {
  club: { name: 'Club Night', nameHe: 'Club Night', blurb: 'Felt and brass', blurbHe: 'לבד ופליז', bg: { light: '#eef0ec', dark: '#121413' },
    fonts: GF + 'family=Frank+Ruhl+Libre:wght@500;700;900&family=Assistant:wght@400;600;700&display=swap' },
  arcade: { name: 'Arcade', nameHe: 'Arcade', blurb: 'Bright, chunky, playful', blurbHe: 'בהיר, עבה ומשחקי', bg: { light: '#ffffff', dark: '#131f24' },
    fonts: GF + 'family=Fredoka:wght@500;600;700&family=Rubik:wght@400;500;700&display=swap' },
  study: { name: 'Study', nameHe: 'Study', blurb: 'Quiet paper and graphite', blurbHe: 'נייר וגרפיט שקטים', bg: { light: '#f7f7f6', dark: '#0f1011' },
    fonts: GF + 'family=IBM+Plex+Sans+Hebrew:wght@400;500;600&family=Cascadia+Mono:wght@400;600&display=swap' },
  classic: { name: 'Classic', nameHe: 'Classic', blurb: 'The original look', blurbHe: 'המראה המקורי', bg: { light: '#f3f5f2', dark: '#0d120f' },
    fonts: GF + 'family=Figtree:wght@400;600;800&family=Heebo:wght@400;600;800&display=swap' },
};
export const fontHref = id => (LOOKS[id] || LOOKS.club).fonts;
export const bootBg = (id, mode) => (LOOKS[id] || LOOKS.club).bg[mode === 'dark' ? 'dark' : 'light'];

export const PREF_DEF = { board: 'look', pieces: 'staunty', text: 'm', sound: true, vibe: true, coords: true, auto: false, speed: 'n', look: 'club', mode: 'auto', lookAsked: false };
// saved prefs (any older shape) -> the prefs to use. Once, when the save has no `look` key: board 'green' (the old default) becomes 'look'.
export function migratePrefs(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const p = { ...PREF_DEF, ...s };
  if (!('look' in s) && (s.board === 'green' || !('board' in s))) p.board = 'look';
  if (!LOOKS[p.look]) p.look = PREF_DEF.look;
  if (!['auto', 'light', 'dark'].includes(p.mode)) p.mode = 'auto';
  if (!['look', 'green', 'brown', 'blue', 'grey'].includes(p.board)) p.board = 'look';
  p.lookAsked = !!p.lookAsked;
  return p;
}
export const needsPicker = p => !p.lookAsked;
// S.meta.lookLog: {date, from, to}, the last 20
export function logLook(meta, from, to, date = new Date().toISOString().slice(0, 10)) {
  const log = Array.isArray(meta.lookLog) ? meta.lookLog : [];
  log.push({ date, from, to }); meta.lookLog = log.slice(-20); return meta.lookLog;
}
