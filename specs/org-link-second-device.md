# A second device logged in with the organiser code gets the organiser link

- **Status:** built in the pull request that adds this file (bug sweep 8 Dec 2026, #2; Sam: "the rest can be fixed")
- **Size:** one pull request.
- **Touches:** `watchCodes` in src/web-boot.js.
- **Depends on:** none

## Why

With organiser login on, an organiser who logs in with their code on a second device (a laptop as well as a phone) can run the competition there. But Setup → Sharing on that device stays on "Loading the private codes…" for good, even after a reload, so there's no organiser link to hand to helpers.

## What changes

On any device logged in with the code a competition was made with, Sharing shows the organiser link, as it does on the device that made it.

## Not changing

Who can read the codes. The rules already let that device read them (`canEdit` → `orgEdits`); only the page didn't ask.

## Data and rules

None.

## New text

None.

## Acceptance checks

Extend `tests/web-organiser-login.js`, second device:
- `second device organiser link: true`
- `errs []`

## Notes for the builder

`watchCodes` only started its listener for the owner, the admin or an organiser-link member (`ROLE[tid] === "edit"`). Add `byMyOrg(t)`. `S.onTournaments` calls `watchCodes` again once the code's id has loaded.

## Open questions

None.
