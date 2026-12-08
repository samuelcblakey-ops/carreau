# The Organiser login page says how to get a code

- **Status:** built in the pull request that adds this file (bug sweep 8 Dec 2026, #10's dead end and the 8 Dec status "a way to get a code"; Sam: "the rest can be fixed", and he OK'd showing his WhatsApp number)
- **Size:** one pull request.
- **Touches:** `loginView` (logged-out form) and a new `ORG_HELP` constant in src/web-boot.js; two strings in the translation tables (just before the organiser login lines). New tests/web-login-help.js.
- **Depends on:** none

## Why

With organiser login live, anyone who wants to run a competition is sent to the Organiser login page. That includes the start card, "Start a competition" on /worlds2026 and #new. The page only says "Enter the organiser code you were given". A newcomer has no way to find out how to get one.

## What changes

Under the login form, for anyone not logged in:
- **Need a code?**
- a button, **Message SN Pétanque on WhatsApp**, that opens a WhatsApp chat with Sam (wa.me) in a new tab
- the number beside it, for people on a computer.

It's the number Sam gives for organisers' questions on the Season Calendar guide's end card. Change it in one place: `ORG_HELP` in src/web-boot.js.

## Not changing

The rest of the login page. Logged-in organisers don't see it.

## Data and rules

None.

## New text

"Need a code?", "Message SN Pétanque on WhatsApp", in all 8 languages. The number isn't translated (`data-notr`).

## Acceptance checks

New `tests/web-login-help.js`, at 390 px (the exact lines are in tests/run.js):
- `need a code: Need a code? Message SN Pétanque on WhatsApp <number> | link <wa.me link> true | button 40+ px true | sideways scroll false`
- `french: Besoin d'un code ? Écrivez à SN Pétanque sur WhatsApp <number>`
- `logged in: shown false`
- `errs []`

## Notes for the builder

Screenshot: test-results/login-need-a-code-390.png.

## Open questions

None.
