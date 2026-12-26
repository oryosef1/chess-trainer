# How many nodes the first pass needs (2026-12-26)

The first pass (`js/sync.js` analyseQuick) searches every position of a game before the first review question can be asked. It had
`clamp(nps * 0.35, 80000, 2500000)` nodes a position: the same 0.35 s on any device. It now has its own job, `budget('first')`:
`clamp(nps * 0.35, 80000, 500000)` (`js/engine.js` FIRST_CAP), for the lite and the full engine alike. `budget('quick')` is unchanged for its
other users (the extension of a short line, the analysis board, the repair of stored lines): nothing was measured about them. Stored games are
not analysed again. The cloud analysis (`tools/cloud`) and the seed files (`tools/seedgen.mjs`) pass their own node counts: not affected.

## Method (`tools/first_pass.mjs`)

30 bundled games (1321 positions), half from each seed file, 20 to 64 plies, stored analysis left out. At each budget: the app's own
analyseQuick with the app's WASM engines, then the deep check's own rule (`recheckPlies`, 3 rounds) with one deep result per position
(5,000,000 nodes), the same for every budget, then the app's labels, accuracy and key moments. Each budget against 2,500,000 nodes.
`repeat` is 2,500,000 again with another hash size: what is noise. 60k, 1M and the repeat were measured on 20 of the games (60k and 1M were
dropped once they could not be the cap; 1M over 8 threads is on all 30). `t8`: the same node count over 8 threads (the threaded build),
which searches less well per node; only devices with several threads are fast enough to reach the cap.

```
node tools/first_pass.mjs run --dir DIR --games 30 --mt 250000,500000,1000000
node tools/first_pass.mjs report --dir DIR --games 30 --mt 250000,500000,1000000
```

## The review after the deep check

"Asked": the moments the review asks about, lost/added. "All": every key moment. "Labels": moves with another label. "Accuracy": mean gap
per side, in points. +- is a 95% half-width (games taken as independent). 0 lost of 41 still allows about 7% (one-sided 95%).

| lite | asked | all | labels % | accuracy gap | deep positions a game |
|---|---|---|---|---|---|
| repeat | 0/0 of 28 | 0/0 of 39 | 9.5 +-3.1 | 0.41 | 10.2 |
| 60k | 1/0 of 28 | 4/0 of 39 | 18.3 +-3.5 | 0.77 | 11.3 |
| 120k | 0/0 of 40 | 0/0 of 56 | 15.4 +-2.9 | 0.69 | 12.2 |
| 250k | 0/0 of 40 | 1/0 of 56 | 13.9 +-2.8 | 0.61 | 11.5 |
| 500k | 0/0 of 40 | 0/0 of 56 | 12.1 +-2.5 | 0.60 | 11.2 |
| 1M | 0/0 of 28 | 0/0 of 39 | 12.0 +-2.8 | 0.61 | 9.8 |
| 250k t8 | 0/0 of 40 | 0/0 of 56 | 15.5 +-2.4 | 0.76 | 11.7 |
| 500k t8 | 0/0 of 40 | 0/0 of 56 | 13.0 +-2.6 | 0.51 | 11.5 |
| 1M t8 | 0/0 of 40 | 0/0 of 56 | 12.9 +-2.8 | 0.57 | 11.1 |

| full | asked | all | labels % | accuracy gap | deep positions a game |
|---|---|---|---|---|---|
| repeat | 0/0 of 28 | 0/0 of 43 | 9.6 +-2.6 | 0.35 | 10.3 |
| 60k | 1/0 of 28 | 2/0 of 43 | 15.6 +-3.4 | 0.77 | 11.6 |
| 120k | 0/0 of 41 | 1/0 of 62 | 14.8 +-2.8 | 0.69 | 11.8 |
| 250k | 1/0 of 41 | 2/1 of 62 | 12.5 +-2.6 | 0.58 | 11.7 |
| 500k | 0/0 of 41 | 0/1 of 62 | 10.1 +-2.2 | 0.43 | 11.7 |
| 1M | 0/0 of 28 | 1/0 of 43 | 9.6 +-2.9 | 0.48 | 10.6 |
| 250k t8 | 0/0 of 41 | 1/0 of 62 | 13.2 +-2.4 | 0.50 | 11.7 |
| 500k t8 | 0/0 of 41 | 1/0 of 62 | 12.3 +-2.3 | 0.52 | 11.4 |
| 1M t8 | 0/0 of 41 | 1/0 of 62 | 10.8 +-2.4 | 0.46 | 11.9 |

Mistake-or-blunder flips after the deep check, at 120k to 1M: 0 to 3 moves of 800 to 1300. A smaller first pass sends few more positions
to the deep check: 1.4 a game at most (60k), 0.5 or less from 250k up.

## The first pass alone (a game that is not deep-checked until it is opened, `deepAuto`)

| | labels % lite / full | accuracy gap lite / full | mistake-or-blunder flips lite / full |
|---|---|---|---|
| repeat | 12.4 / 11.2 | 1.20 / 0.76 | 11 / 5 of 814 |
| 120k | 19.8 / 18.7 | 2.12 / 1.99 | 24 / 29 of 1291 |
| 250k | 17.0 / 15.8 | 1.75 / 1.82 | 18 / 20 |
| 500k | 14.7 / 13.6 | 1.55 / 1.38 | 15 / 20 |
| 1M (20 games) | 16.2 / 10.9 | 1.17 / 0.99 | 12 / 9 of 814 |
| 500k t8 | 17.3 / 14.7 | 1.87 / 1.57 | 21 / 18 |
| 1M t8 | 16.0 / 14.8 | 1.25 / 1.25 | 15 / 20 |

## Why 500,000

- 60k loses a real moment (a move that dropped 17-18 points of winning chances, never sent to the deep check), with both engines.
- 250k loses one asked moment of 41 with the full engine on one thread (a drop of 11) and so changes that game's first question; its labels
  are also a little further off. This is one case (250k over 8 threads lost none): 500k is the cautious choice, not a proven edge.
- From 500k up the asked moments are the same, and twice the nodes changes the final review no further, within the spread.
- The price: the accuracy of a game that has only the first pass is 0.3 to 0.6 points further off on average than at 1M.
- A small pass followed by a second look at positions whose value moved was not built: at 250k + 500k on moves of 5 points or more, 27% of
  positions need the second look, 385k nodes a position against 500k (23% less), with more code and unmeasured quality.

## What it gains

Nothing on a device below 1.4 million nodes a second (0.35 s is under 500k nodes there). Above that, the first pass over a game of 40 plies:

| nodes a second | before | after |
|---|---:|---:|
| 1.1 M | 14 s | 14 s |
| 1.75 M | 14 s | 12 s |
| 3 M | 14 s | 7 s |
| 5 M | 14 s | 4 s |

The wait for the first question is this pass plus the deep check of the first moment's positions (`budget('deep')`: 7 s a position on a
computer, 4 s on a phone), which this change leaves alone.

## In the browser

A game pasted on the app's import page, before and after interleaved, 5 games of 53 to 71 positions, mean seconds from the paste. One
10-core desktop that was busy with other work (1-minute load 7 to 117), so single times are rough. "Phone" is the phone layout and the lite
engine on the same desktop, not a phone. Threaded runs had `crossOriginIsolated` true; one-thread runs had the service worker blocked.

| | first pass before / after | first question before / after | whole analysis before / after |
|---|---|---|---|
| computer, full, 8 threads, 2.5-2.8M nodes a second | 24.5 / 10.9 | 48.3 / 28.6 | 157 / 135 |
| phone, lite, 6 threads, 3.7-4.1M | 22.8 / 8.6 | 34.7 / 18.5 | 107 / 92 |
| computer, full, 1 thread, 0.38M (below the cap: same budget) | 20.0 / 19.3 | 39.4 / 39.6 | 151 / 151 |

The first question came sooner in all 10 threaded pairs (computer 7 to 41 s, phone 13 to 19 s). About 14 s of that is the first pass; the
rest of the computer's mean difference is in the deep check, whose budget did not change, and is read as load. The threaded runs searched 1
(computer) and 2 (phone) more positions a game deeply after the change, more than the offline measurement's 0.5 (5 games: not settled).
