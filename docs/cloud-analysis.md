# Cloud analysis of new games

Your games are analysed even when the app is closed. A job on GitHub runs up to every 15 minutes, fetches the new Chess.com games of the
app's users, analyses them with Stockfish and saves them in the database exactly as the app does. When you open the app they are
already there, analysed. Nothing about the app changes for you: a game the cloud has analysed is a game like any other: the document carries `cloud: 1`, but nothing in the app shows it (there is no mark on the game or its review).

## One-time setup (about 3 minutes, you do it, nobody else touches the key)

1. **Make the key.** In the Firebase console (signed in with the account that owns the project `chess-trainer-de1b5`):
   Project settings, then Service accounts, then **Generate new private key**. A JSON file downloads.
2. **Give it to GitHub.** Open the repo `oryosef1/chess-trainer` on GitHub: Settings, Secrets and variables, Actions,
   **New repository secret**. Name: `FIREBASE_SA`. Value: the whole content of the JSON file (open it in a text editor, select all,
   copy, paste). Save.
3. **Delete the downloaded file** (also from the Trash). The key now lives only in the GitHub secret.
4. **Try it.** Actions tab, "Analyze games" in the list on the left, **Run workflow**. A run with games to analyse takes a few
   minutes; open its log: it says how many games it read, how many were new and how many it wrote. The first run of a profile can
   have up to 150 games; the next runs bring the rest.

Until the secret exists the job runs, prints `FIREBASE_SA not set: skipping` and ends green. Nothing is touched.

## What it does, up to every 15 minutes

- Lists the app's users and their profiles (`users/<uid>/data/app` and `p-<profile>`), reads each profile's Chess.com username
  (`ccUser`), its "games to bring in" setting (rapid, or rapid and blitz) and, for the owner's and the second profile's profiles, their seed file.
  A profile without a Chess.com name, or whose games come from Lichess only, is left alone (Lichess is not read by the job).
- Fetches this month's games from `api.chess.com` (last month's too in a month's first 3 days) with the User-Agent
  `chess-trainer-cloud/1.0 (github.com/oryosef1/chess-trainer)`. A 429 or a server error is waited out and asked again: 4 tries in all (3 retries, after 5, 15 and 45 seconds unless Chess.com says
  how long), with 400 ms between requests and between profiles.
- Finds the games the profile has not got with the app's own matching (`js/sync.js` `pickNew`: by id, or the same game under another
  id), plus the games still waiting in its queue (`pending: true`, saved part way by a phone), and goes on from where those ended.
- Analyses them as the app does: the quick pass with the app's own lite engine (100,000 nodes a position, 3 lines for your moves), the
  deep check of the key moments with native Stockfish (2,000,000 nodes, the newest 30 games), the quick search and deep second line the
  Brilliant and Great labels wait on, then the classification, the labels (LABV 4) and the skill facts with the app's own modules
  (`tools/cloud/game.mjs`, sharing `tools/analib.mjs` with the offline seed pipeline). The tablebase check is not made (the seeds do not
  have it either): the app makes it when you open the game's review. His threat searches are the app's, made in the background.
- Writes each finished game as `users/<uid>/data/<profile>/games/<id>` with the same fields, ids and packing as the app, and a field
  `cloud: 1`. A queued game becomes the finished game under the same id: its pending copy is gone. A queued game whose document was
  deleted while it was analysed is not written back.
- Never writes over a game that is already finished (a transaction reads it first), never touches the profile's settings document, and
  runs again safely: a second run finds nothing new and changes nothing. It keeps one small document beside each profile,
  `users/<uid>/data/cloud-<profile>` (the ids of this month's games it has seen), so a quiet run costs about three database reads a profile.
- A game that fails (the engine chokes, a bad document) is counted in that same document (`fails`: a count and a time per game, no
  text): the first 3 failures retry at the next run, then it waits 6 hours between tries, and after 6 failures it is given up for good. The
  log says only counts (`failed`, `waiting after failures`, `given up`). Deleting the profile in the app deletes this document too.
- A game waiting in the queue whose moves do not play from its start (saved from an arena's set-up position before the import left those out) is not
  tried, here or in the app (`playable` in `js/sync.js`): it stays stored, and the games behind it go on.
- At most 150 games a run and no new game after 17 minutes; what is left waits for the next run, newest games first.

## What the app does with them

The app reads its games when it opens, so a game written meanwhile is not on screen yet. The next time it fetches the month (on
start, when you come back to it, every 10 minutes at most) it looks the new games up in the saved data first (`takeStored` in
`js/app.js`): one read for all of them (`store.getMany`, queries of 30 ids; at the first query that fails or takes 15 seconds the rest is
analysed as usual, so a big first import never waits on it). One the cloud has finished is taken as it is, in the list at once, never queued, never analysed or saved again.

A phone never undoes a finished game. A game saved part way (`pending: true`) is written by a transaction that reads the stored copy first
(`store.putPending`); when the phone is offline the checkpoint stays on the phone only and goes in the same way when it is online again. If
the cloud finished the game meanwhile, the phone stops analysing it and takes the finished copy. The Import
screen's "Check for new games" does the same. `e2e/cloud.mjs` tests it. XP is not given for games the cloud analysed.

## Turn it off

GitHub, Actions tab, "Analyze games", the "..." menu at the top right, **Disable workflow**. Enable it again the same way. To remove it
for good, delete the secret (Settings, Secrets and variables, Actions) and, in the Firebase console, the key
(Project settings, Service accounts, Manage service account permissions, Keys). GitHub also pauses scheduled workflows by itself
after 60 days without any activity in the repo: Run workflow once, or push anything, to wake it.

## Cost and safety

- **Minutes:** free. On a public repo GitHub's standard runners cost nothing and have no minute limit. A quiet run (no new games)
  takes about a minute (installing Stockfish and the packages); one with games takes a few minutes, up to 25 at most.
- **Database:** a quiet run reads about three documents per profile, a run with new games about one month of that profile's games once,
  so 48 runs a day stay far inside Firebase's free daily quota.
- **The key** can read and write the whole project, so only the GitHub secret holds it: the workflow runs only on its schedule and
  when you press Run workflow (never on a pull request, so a stranger's change cannot reach the secret). The repo and its logs are
  public: the job prints counts only, never a uid, an email, a Chess.com username, a game id or any key material, and every error
  message goes through `redact` first. If you think the key leaked, delete it in the Firebase console and make a new one.

## For the next builder

- `tools/cloud/analyze.mjs` (the run), `lib.mjs` (Chess.com, the profile's wishes, log redaction), `game.mjs` (one game to its document);
  its own `package.json` (only `firebase-admin`): `npm ci --prefix tools/cloud`.
- `npm run test:cloud`: the whole job against the Firestore emulator and a local Chess.com (skips cleanly without Java, the job's packages
  or native Stockfish; `CT_STOCKFISH` names the binary). `tests/cloud-unit.test.mjs` is in `npm test`.
- A stored game is not trusted with the engine: its positions are made from its moves (a stored `_fens` is dropped), only a position in FEN characters and moves in UCI are sent (`tools/sfnode.mjs`), and a search that takes more than `CT_CLOUD_SEARCH_MS` (2 minutes) kills the engine and counts the game as failed.
- Knobs for tests and tuning: `CT_CLOUD_MAX_GAMES`, `CT_CLOUD_MAX_MIN`, `CT_CLOUD_PARALLEL`, `CT_CLOUD_NODES`, `CT_CLOUD_DEEP_NODES`, `CT_CLOUD_SEARCH_MS`
  (head of `analyze.mjs`). If the app's analysis changes (its budgets, CLSV, LABV, the deep rule), the job follows by importing the same
  modules; the budgets in `analyze.mjs` mirror `tools/seedgen.mjs` and must be changed together with it.
