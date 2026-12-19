# Navigation (Or, 2026-12-18: "we have a lot of navigation bugs", "a home button from everywhere")

Checked by `e2e/nav.mjs` (the crawler, run.mjs name `nav`) and `e2e/nav-flows.mjs` (hand-played flows, `nav-flows`).

- **Back goes to where he came from.** The header arrow and the browser's Back do the same. A session (drill, sparring round, coach game) pushes one
  history entry (`enterSession`); leaving it pops it. A session asks nothing on Back or Home, except a coach game in which he has made a move.
- **Home** (house, `topbar()` and the roast) goes to Today from every screen with a top bar. It leaves a session like Back does and cleans up
  (nothing in `inSession`, no guard, no analysis board, no engine search). **Back after Home lands on the session's base page** (the picker or hub
  he started it from), not in the session: a session's entry is replaced by Today.
- **Analyse in sparring** replaces the session entry's address with `#spar-back` and returns to it; `sparBack` puts the session's own address back,
  so the restored verdict is the session again (arrow, Back and Next line all behave as before Analyse).
- **A session's entry carries a token** (`history.state.s`, this page load's nonce + a counter). Forward into an entry whose session is gone
  (left, or the page reloaded since) bounces back to the entry he was on. An entry left for the analysis board stays valid (`RESUME_SESS`).
- **Redirects replace** (`location.replace`), so Back never lands on an address that sends him on again.
- **A button that cannot do anything is disabled** (a step at the end of a line, Undo with nothing played, Clear tap before a tap). Sign out takes two taps.
- **Sparring play-out**: Stop is refused while his reply is pending; the exam end and Keep playing can never start a second reply. A record that does
  not replay is not judged: no chips, "Couldn't review this line.", Analyse opens at the last good ply.
