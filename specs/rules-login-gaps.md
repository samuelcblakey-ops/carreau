# Rules: an old owner can't take a competition back, and the pick game is the admin's from the start

- **Status:** built in the pull request that adds this file (bug sweep 8 Dec 2026, #4 and #5; Sam: "the rest can be fixed")
- **Size:** one pull request (both are small changes to `match /tournaments` in firestore.rules, with one web test).
- **Touches:** `match /tournaments/{tid}`: `allow create`, `match /private` `allow write`, `match /members` `allow delete`, in firestore.rules. New tests/web-rules-login-gaps.js.
- **Depends on:** none

## Why

- **Old owners (#4).** Since organiser login went live, the device that made a competition without a code can't change it any more (Sam's choice). But the rules still let that device write the competition's private codes (`owns(tid) || isAdmin()`). From the browser console it could write a new organiser code, join with it as an organiser and edit again. That also stops the old organiser link working for new devices. It could also remove other organisers (`members` delete allowed `owns(tid)`). Reproduced twice on the emulators.
- **Pick the Winner (#5).** Only the admin may switch a Pick the Winner game on (`pick`, `pickClose`), but that was only checked on update. Anyone who can create a competition could create one with the game already on. Reproduced twice.

## What changes

- `private/codes`: the admin can write them at any time. The device that made the competition can write them while organiser login is off (as now), and while it's on only if they don't exist yet. That is the first save of a new competition, which writes them.
- `members` delete: the device itself, the admin, or (organiser login off) the device that made the competition.
- `create`: a non-admin's new competition can't carry `pick` or `pickClose`.

## Not changing

- Nothing in the app: it never rewrites codes after creation, never removes members as the owner, and never creates a competition with the pick game.
- The Hall of Fame and Season Calendar keep counting the device that made a competition (`hofOrganiser` → `owns`). Organisers who list early need it to manage entries after their code runs out.

## Data and rules

The three rule changes above. Existing competitions are unaffected.

## New text

None.

## Acceptance checks

New `tests/web-rules-login-gaps.js` (allowed and denied):
- `login off: owner rewrites the codes allowed | owner removes the helper allowed`
- `login on: owner edits denied permission-denied | rewrites the codes denied permission-denied | joins with a made-up code denied permission-denied | removes the helper denied permission-denied`
- `login on: helper edits allowed | leaves allowed | admin writes the codes allowed`
- `login on: organiser's new competition has codes true | organiser rewrites them denied permission-denied`
- `new competition with the pick game on: organiser denied permission-denied | with pickClose denied permission-denied | without allowed | admin allowed`
- `login off: visitor with the pick game on denied permission-denied | without allowed`
- `errs []`

## Notes for the builder

`exists()` on the codes document reads it as it was before the write, so the first write (create) passes and later ones don't.

## Open questions

None.
