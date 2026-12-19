# Legal drafts (2026-12-19)

**Draft, not legal advice. Have it checked by a lawyer before launch.** Nothing here is linked in the app or published. The pages are
plain Markdown; turning them into `privacy.html` / `terms.html` (English and Hebrew, spec D16) is a later lane.

Files: `terms.md` (Terms of Use), `privacy.md` (Privacy Policy). Both are written for a small, one-person Israeli subscription app that
trains chess players. They describe how the app works **today** (Firebase Google sign-in, Firestore, GitHub Pages) and mark what changes
at launch in `[brackets]`.

## Placeholders Or must supply

| Placeholder | What it is |
|---|---|
| `[LEGAL NAME]` | Or's full legal name (or the registered business name, once he is an osek patur / osek murshe) |
| `[CONTACT EMAIL]` | one address for privacy requests, support and legal notices |
| `[APP NAME]` | the app's public name (not chosen yet) |
| `[DOMAIN]` | the app's web address (today: the GitHub Pages link) |
| `[MIN AGE]` | the minimum age, see below |
| `[POSTAL ADDRESS]` | optional; some stores and the Israeli law ask for a way to reach the business |
| `[PAYMENT PROVIDER]` | Paddle, Lemon Squeezy, Stripe or Play Billing: not chosen |
| `[CITY]` | the city whose courts decide disputes (terms section 10) |
| `[FIRESTORE REGION]` | where Firestore holds the data (a console setting; check it) |
| `[DATE]` | the date each page takes effect |

## Open decisions

1. **Minimum age.** The spec suggests 13 (COPPA), with a parent's OK under 16 in EU countries that set 16, and under 18 to pay. A lawyer should confirm.
2. **Who is "the operator".** A private person or a registered dealer (osek patur)? The Israeli registration and the tax number go in the terms once it exists.
3. **Payment provider.** A merchant of record (Paddle) is its own controller of payment data; Stripe or Play Billing change the wording of both pages.
4. **Chess.com.** Before charging, ask `legal@chess.com` about using its public data in a paid app (spec section 5). The terms and privacy page say "not affiliated"; keep that true.
5. **Data location.** Firestore's location is chosen when the database is created (check the console: it may be a US region). Say it in the privacy page and mention the transfer safeguards.
6. **Retention of idle accounts.** The draft says anonymous trials are deleted after 30 days idle (spec D6) and signed-in accounts are kept until deleted. Decide if signed-in accounts also expire.
7. **Hebrew.** The pages need a Hebrew version that a person reads; the Hebrew text controls for Israeli users or the English does. Pick one.
8. **Governing law and court.** The draft says Israeli law and the courts of `[CITY]` Israel. Consumers abroad may keep their local rights.
9. **Refunds and the trial.** Terms section 6 is a placeholder until the paywall plan (spec section 4) is final.
10. **Delete my data / Delete my account.** The in-app action exists behind a localhost flag (`?deldata`) and deletes the profile's documents. A full account deletion (the sign-in record too) needs a server function (spec B1); until then the privacy page says to write to `[CONTACT EMAIL]` for that.

## What the drafts rely on (check these are true before launch)

- No ads, no analytics, no tracking, no selling of data. If any is added, the privacy page changes first.
- The app calls Chess.com's and Lichess's public APIs from the user's browser, and Lichess's tablebase; it fetches fonts from Google Fonts until they are self-hosted (spec D16).
- Firebase project `chess-trainer-de1b5`: Google sign-in; Firestore under `users/{uid}`; local caches in `localStorage` and IndexedDB.
- Israel's Privacy Protection Law (with Amendment 13, in force August 2025: **check**) and the EU's GDPR (for users in the EU) are described in plain words only.
