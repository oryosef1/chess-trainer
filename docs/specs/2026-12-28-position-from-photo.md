# Position from a photo

Asked for: set up a position from a picture. On "Set up position", a quiet button **From a photo**.

## What he does

1. Picks a picture (camera, library or files; no `capture`), or on a computer pastes it or drops it on the page.
2. The board on the set-up screen fills. Squares the reader is not sure of carry a dashed mark and one sentence,
   "Check the marked squares.", until he touches them (the screen's own tools).
3. **Rotate the pieces** if the side at the bottom was guessed wrong (a half turn of the pieces; Flip only turns the view).
   **Fix the corners** if the board was found in the wrong place. Then Analyse as before.
4. When the finder is not sure where the board is: the photo with four corners on it, "Drag the corners to the board",
   **Read the board**. No chequered board between the corners, or no piece on it: one sentence, nothing is filled.

The picture stays on the device: never uploaded, stored or logged; it is gone when the set-up screen closes.

## Scope

Screenshots of a board from any app or site; camera photos of a screen or a printed diagram (tilt, perspective, moire,
glare, uneven light). **Not** photos of a real wooden or plastic board.

## How it works

| Step | File | What |
|---|---|---|
| picture | `js/photoview.js` | decoded at most 1600 px, turned by its EXIF; sheet, corner screen, paste, drop |
| find | `js/photogrid.js` | X-junctions, grown into a lattice, a homography, the 8x8 window that alternates |
| straighten | `js/photogrid.js` | perspective fix to 228 x 228 |
| read | `js/photonet.js` | each square (32 x 32) through a small CNN, then one look across all 64 (attention), 13 classes; plain typed arrays |
| position | `js/photoread.js`, `js/photosquares.js` | one king a side; unsure squares; the side at the bottom from pawns and kings |

It runs in a module worker (`js/photowork.js`); where that cannot start, on the page with a pause every four squares.
The look across the board is there because a set the reader never saw can have "black" pieces that are light: which
side a piece is on, and which of two crowns is the king, show best beside the other pieces. **One king a side:** two of
one colour, or none, and the likeliest other reading is taken (the darker king is Black's, the second "king" the queen);
those squares are marked. So a picture that really has two kings of a colour is changed, and marked. With no king and
nothing like one, the board is filled as read and the screen's own check says so.

Whose move is not in a picture: the screen's own control keeps it. Castling follows the screen's rule (king and rook at
home). An impossible position fills the board and the screen's own check says what is wrong.

**Weights:** `models/photo/squares-v1.bin` (int8, one scale per output), fetched at the first use, not in SHELL or
modulepreload; `sw.js` keeps it cache-first in `models-ct` like the Human opponent's nets, across versions. So the
first photo needs the internet once; after that it works offline (else one sentence says so).

**Training:** `tools/photo-train/` (synthetic boards only; sets and licences in its README).

## Measured

Pictures the tools made from piece sets and boards the network **never trained on** (chessnut, rhosgfx, spatial,
mpchess; boards candy, jade, ocean, steam), read by the app's own code (`maketests.py`, `eval.mjs`). No real Chess.com
or Lichess screen and no real camera photo was tried.

| Pictures | squares right | boards fully right | wrong squares marked | finder |
|---|---|---|---|---|
| clean screenshots (400) | 99.95% | 97.5% | 10 of 14 (71%) | 99.8% |
| screenshots with marks, arrows, badges, page around (200) | 99.53% | 90.5% | 41 of 60 (68%) | 99.5% |
| simulated photos, corners found (400) | 99.63% | 92.7% | 62 of 94 (66%) | 98.8% |
| simulated photos, corners by hand (400) | 99.76% | 89.5% | 60 of 62 (97%) | n/a |

- Targets met: clean 99.8% / 95%; photos 98.5% / 70%. **Missed:** "80% of wrong squares are marked" on screenshots
  and on automatically found photos. The misses are confident mistakes (a bishop or queen taken for another piece in an
  unseen set, a faint piece read as empty); drawing the line higher marks more squares without catching them.
- About 2% of squares are marked (one or two a board). The line is at 0.99 (chosen on boards from trained sets).
- 38 pictures without a board (face-like, text, crossword, spreadsheet, chequered cloth, blur): none filled; 36 got
  the corner screen, 2 cloths "no piece on this board".
- Time: 0.45-0.65 s a picture in Node on a loaded Mac; in the browser 1.2-1.9 s the first time (fetching the reader)
  and 0.4-1.1 s for a 3000 x 4000 JPEG, with no frame gap over 90 ms. **Not measured on a phone.**
- Weights: 180 KB. HEIC that the browser cannot open gets one sentence.
- Weakest: a set whose "black" pieces are light colours, or whose queen looks like a king (rhosgfx: most of the errors).

## A real board (not built)

A photo of a wooden board is another problem: pieces stand up, hide each other and lean over neighbouring squares, and
look alike from above. It would need: corners of the playing surface found without a flat pattern under the pieces
(or placed by hand every time); a detector that sees each piece where it stands (its base, not its top) instead of
reading a square as a flat picture; thousands of labelled real photos of many sets, or renders in 3D with real
lighting; which side is which asked of him; and a much larger model. A top-down photo of a small set would be the
easy first case. Until then such a picture gets the corner screen or "no chessboard" sentences, never a guess filled in
as if sure.
