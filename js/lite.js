// Who is a newcomer, and what a newcomer is spared (docs/specs/2027-01-01-first-run.md).
// meta.simple is written once, when the config of a profile with nothing saved is made (js/profile.js configure). Before a config there
// is only "nothing saved". A profile that had a config before never gets the mark: nothing of its screens changes.
export const isNew = (meta, hasData) => !!(meta && (meta.simple || (!meta.cfg && !hasData)));

// The one list of what a newcomer does not meet. A name is a page's address without "#", or the short name of a part of a page.
// Nothing is deleted: the pages stay at their addresses and their progress is kept; Settings > "Show everything" brings the entries back.
export const SPARED = new Set([
  'surprise', 'scout', 'find',                                              // Openings
  'rush', 'bforce', 'rcdrill', 'rc', 'rcnew', 'refute', 'blind', 'see', 'vision', // drills (rc, rcnew, bforce, see are also the day plan's)
  'rookend', 'person', 'boss', 'trophies',
  'extras', 'me-weeks', 'me-ratings', 'me-level', 'me-lines',                // Profile
  'engine', 'cheaters',                                                     // Settings
]);
const nameOf = s => String(s || '').replace(/^#/, '').replace(/^see(-|plan$).*/, 'see');
export const spares = (meta, hasData, name) => isNew(meta, hasData) && !meta.showAll && SPARED.has(nameOf(name));
