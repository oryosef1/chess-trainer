# [APP NAME] Privacy Policy

*Draft, not legal advice. Have it checked before launch. Effective: [DATE].*

[APP NAME] (the "app", at [DOMAIN]) is a chess-training app made and run by one person: **[LEGAL NAME]**, Israel (the "operator", "I").
Questions, requests and complaints about your data: **[CONTACT EMAIL]**.

This page says in plain words what the app stores about you, where, why, for how long, and how you can have it deleted. The short
version: it stores your training, it does not sell it, and there are no ads and no tracking.

## 1. What is stored

**Your account.** When you sign in with Google, the app receives your Google account's **email address** and a **user id (uid)**
from Google Firebase Authentication. (It also receives your name and photo address from Google, but the app does not use or save them.)
If you try the app without signing in, Firebase gives you an anonymous uid with no email. [Open sign-up and anonymous trials: planned, not live.]

**Your chess accounts.** You type your **Chess.com** and/or **Lichess username**. The app stores it, and fetches **your public games**
from the public Chess.com and Lichess programming interfaces (APIs) to analyse them. Those games contain moves, clocks, ratings, results
and your opponents' public usernames. The same goes for a player you ask the app to scout (their public games are fetched and kept only on your device).

**Your training progress** is saved in Firestore, in your account's private area: your settings, the games and their analysis and
reviews, your opening cards and their schedule, training records, preps you write (including opponent names you type), and the names of
profiles you create. If you ask for a daily reminder, the app does not store the time: it creates a calendar file on your device.
[At launch: the plan you chose and its payment status.]

**Opening lines you import.** A PGN file you choose, or text you paste, is read on your device; the file and the text are not kept or
uploaded. The lines you add from it (their moves, chapter names and notes) are stored only in your account and on your devices. They are not
put into a game or a PGN you share, and your notes are not sent to be translated.

**On your device.** The app keeps local copies so that it opens fast and works offline: settings and language (`localStorage`),
a cache of games and engine results, derived positions (IndexedDB), and the app's own files (service worker cache). These stay on your
device. They are never synced and are removed when you clear the site's data in your browser, or use Delete my data.

**Not stored:** passwords (you sign in with Google), payment card numbers (the payment provider handles them), your location, contacts,
or anything from your device beyond the above. The app has **no advertising, no analytics and no tracking cookies**.

## 2. Why, and the legal basis

I use your data only to run the app for you: to sign you in, save and show your progress, analyse your games and plan your training, and
(from launch) to give you your paid plan. Under the GDPR the basis is **performing the service you asked for (a contract)**; for the
fair-play check of your opponents' public accounts it is my **legitimate interest** in a trustworthy app. Where the law needs consent, I ask for it.

## 3. Who else handles your data (processors and other services)

| Who | What for | What they get |
|---|---|---|
| **Google Firebase** (Authentication, Firestore) | sign-in and saving your progress | your email, uid and everything saved in section 1. Google acts as my processor under its terms. Data is held in the region chosen for the project: [FIRESTORE REGION]. |
| **GitHub Pages** | hosting the app's files | the visitor's IP address and standard web-server logs, as for any website. No account data. |
| **Chess.com and Lichess** | public games, via their public APIs | the username you typed, and your IP address (your browser contacts them directly). |
| **Lichess tablebase** | endgame results | chess positions, with your IP address. |
| **Google Fonts** (until the fonts are hosted by the app) | text styles | your IP address. |
| **[PAYMENT PROVIDER]** (from launch) | taking payment | your payment details and email. It is its own controller of those. |

I do not sell your data and do not share it for advertising. I may disclose it if a law or a court requires it.

Some of these services are outside Israel and the EU (for example in the United States). They handle data under their own safeguards
(for example Standard Contractual Clauses); the operator relies on those.

## 4. How long it is kept

- Your saved progress stays **until you delete it** (or ask me to).
- [Anonymous trials with no sign-in are deleted after 30 days without use.]
- Backups made by Google Firebase may keep deleted data for a short while before it is purged.
- After you stop paying, your free-plan data stays unless you delete it. [Payment records are kept as long as tax law requires.]

## 5. Your rights, and deleting your data

You can ask me to **see, export, correct or delete** your data, or to stop using it. Israel's Privacy Protection Law gives you the right to
look at, and ask to correct or delete, information held about you in a database; the GDPR gives people in the EU the same rights, plus
portability and the right to complain to their data-protection authority (in Israel: the Privacy Protection Authority).

- **Export:** Me, then "Save backup file" gives you all your progress as a file.
- **Delete from inside the app:** Settings, **Delete my data** deletes this profile's games, reviews and opening cards from your account,
  clears this device's copies, and signs you out. [Not live yet.]
- **Delete everything, including the sign-in record:** write to **[CONTACT EMAIL]** from the address you signed in with. I answer within
  30 days (usually much sooner) and delete the data and the Firebase account.

Chess.com and Lichess keep their own copies of your public games: I cannot delete those.

## 6. Children

[APP NAME] is for people aged **[MIN AGE]** or older. I do not knowingly collect data from younger children. If you are under 18 (or
under the age of adulthood where you live), you need a parent's or guardian's permission to use the app and to pay. If you think a child
has given me data, write to [CONTACT EMAIL] and I will delete it. There is no chat or social feature and no advertising.

## 7. Security

Your progress is protected by Firebase security rules: only your signed-in account can read or write your own data. Connections use HTTPS.
No online service is perfectly secure, and I cannot promise it; if a breach affects you I will tell you and the authorities as the law requires.

## 8. Changes

If this page changes in a way that matters, I will say so in the app before it takes effect, and the date above changes.

## 9. Contact

**[LEGAL NAME]**, [POSTAL ADDRESS], Israel. **[CONTACT EMAIL]**.
