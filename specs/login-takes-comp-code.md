# The Organiser login page also takes a competition's organiser code

- **Status:** built in the pull request that adds this file (bug sweep 8 Dec 2026, #3; Sam: "the rest can be fixed")
- **Size:** one pull request.
- **Touches:** `orgLogin` and `joinWithCode` in src/web-boot.js. New tests/web-login-comp-code.js.
- **Depends on:** none

## Why

Setup → Sharing shows "Organiser code: XXXXXXXX" so an organiser can read it out to a helper. While organiser login is on, there's nowhere to type it:
- the header's "Organiser code" button is replaced by "Organiser login"
- the Organiser login page only takes the admin's organiser login codes, and answers "That code isn't valid or has expired".

Only the organiser link worked. Reproduced twice.

## What changes

On the Organiser login page, when the code typed isn't an organiser login code, it's tried as the organiser code (or scorer code) of the competition this device came from. That's the competition whose header "Organiser login" button was tapped. If it works:
- the device becomes one of that competition's organisers (or a scorer), as the organiser link does
- the usual toast shows ("You're now an organiser for this competition.")
- the page goes back to the competition.

Otherwise the page shows the usual "That code isn't valid or has expired…" message.

## Not changing

Organiser login codes log in as before. The organiser link. The rules: a member joins with the competition's code, as the link does.

## Data and rules

None.

## New text

None.

## Acceptance checks

New `tests/web-login-comp-code.js`, at 390 px:
- `wrong code: That code isn't valid or has expired. Check it with the SN Pétanque admin. | hash #login`
- `competition code: edit true | back on true | toast You're now an organiser for this competition. | setup tab true`
- `scorer code: score true | edit false`
- `organiser login code: logged in true | still not an organiser of this one true`
- `errs []`

## Notes for the builder

`joinWithCode` gets a `quiet` flag, so a failed try doesn't toast "That code didn't work…" on top of the login page's own message.

## Open questions

None.
