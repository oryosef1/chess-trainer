# Choose your openings (2026-12-28)

A starter player (`js/starter.js` `useStarter`) chooses which openings to learn. A profile with trees of its own sees no
change, and neither does a starter player who never opens the page.

## The page

Openings, one quiet row "Choose your openings" (`#choose`). Three groups:

| Group | Choices | Rule |
|---|---|---|
| As White | The Italian and 1.e4 (`starter-w`), the Queen's Gambit (`starter-qg`, tree `qg`) | either or both, never none |
| Against 1.e4 | 1...e5 (`starter-e4`), the Sicilian (`starter-sic`, tree `dragon`) | one of two |
| Against 1.d4 | the Queen's Gambit Declined (`starter-d`), the King's Indian (`starter-kid`, tree `kid`) | one of two |

A change takes effect at once. A set switched off stays as a tree that is off: its lines, cards and own changes come
back as they were.

## Saved

`S.meta.gambits[<catalogue id>] = { on, at }`, the field the gambits use. `js/merge.js` keeps each id apart and the later
switch wins; older versions keep ids they do not know. `chosen()` settles what two devices can leave behind: in a group of
one answer the later switch wins; if both White openings ended up off, the one switched off first comes back.

## Two White openings

With both on, the tree `qg` has `alt: true` and is treated as a gambit beside the repertoire where it matters: the other
opening's first move is not a miss (`otherOpening`), either is in book (`leftAt`, `repAt`), and the header of a drill
names the opening asked. A game belongs to the tree whose first move it played (`treeForGame`). Unlike a gambit it has
no `skip`: the two share no first move. Scouting shows one block for each.

## Not done

- A PGN import of White lines that start 1.d4 goes to the 1.e4 tree, not to `qg` (`js/ownimport.js` `treeFor`).
- No Black answer to 1.c4 and 1.Nf3 beyond what the two 1.d4 sets hold.
