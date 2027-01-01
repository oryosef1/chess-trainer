// Who is a newcomer, and what a newcomer is spared (docs/specs/2027-01-01-first-run.md).
// meta.simple is written once, when the config of a profile with nothing saved is made (js/profile.js configure). Before a config there
// is only "nothing saved". A profile that had a config before never gets the mark: nothing of its screens changes.
export const isNew = (meta, hasData) => !!(meta && (meta.simple || (!meta.cfg && !hasData)));
