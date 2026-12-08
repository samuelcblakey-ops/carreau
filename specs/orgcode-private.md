# Organiser codes stay private: public documents carry a non-secret organiser id instead

- **Status:** ready to build (Sam, 8 Dec 2026: "let's fix 3 now", after organiser login went live)
- **Size:** one pull request.
- **Touches:**
  - firestore.rules: `orgEdits`, a new `myOrg()`, `match /tournaments/{tid}` (create, update), `hofOrganiser`, `match /hallOfFame/{tid}` (`hofShape`, create, update), `calShape`, `calEvShape`, `evOrg`, `match /calendar/{cid}` (create, update)
  - src/web-boot.js: `ORG.info` (the code's id), the "org" query in `watchTournaments`, `S.permFn`, `S.isMine`, `S.hofCanPublish`, `S.calCanEdit`, `S.hofWho`, `S.decorateNew`, `runsComp`, `loginView` ("Your competitions"), `makeOrgCode`, `watchOrgCodes` and the code rows in `orgAdminPanel`
  - src/carreau.html: the three places that save `S.hofWho()` (the Hall of Fame entry, a competition's Season Calendar listing, an event listing)
  - tests/web-organiser-login.js, tests/web-calendar.js, tests/app-calendar.js, tests/run.js
- **Depends on:** none

## Why

Organiser login went live on 8 Dec 2026. A competition made by a logged-in organiser saves the raw organiser code as `orgCode` on the competition document, which anyone can read without signing in. Hall of Fame entries and Season Calendar listings save it as `byCode`, and event listings as `orgCode`. Anyone who reads one of those can log in with the code until it expires. They can then create competitions and run every competition made with that code. (Found 4 Nov, claude/device-linking-2026-11-04.md.)

## What changes

Nothing visible for organisers, players or the admin. Logging in, creating, running and publishing work as now.

- **Each organiser code gets an id** (`orgcodes/{code}.id`): random and not secret, e.g. `o` + 12 letters and digits. It isn't a code: it can't be used to log in.
  - New codes get one when the admin creates them.
  - The admin page gives any code without one an id when it lists the codes (admin only).
- **Public documents carry the id, never the code:**
  - competitions: `orgId` instead of `orgCode`
  - Hall of Fame entries and Season Calendar listings: `byOrg` instead of `byCode`
  - event listings: `orgId` instead of `orgCode`
- **The rules compare ids.** A device logged in with a valid code may act for that code's id: `myOrg()` reads `orgcodes/{myCode()}.id`. Every place that compared `orgCode` or `byCode` with `myCode()` compares `orgId` or `byOrg` with `myOrg()` instead.
- The device finds "Your competitions" for its code by `orgId`.
- The admin page's "N competitions" on each code counts competitions by the code's id.

## Not changing

- How the admin makes, extends, revokes or restores codes; the login page; the 3-day life of a code.
- Organiser links, team links, owners when login is off, open testing.
- `organisers/{uid}` (it holds the code, but only its own device and the admin can read it) and `orgcodes/{code}` (only a device that already knows the code can read it).

## Data and rules

- `orgcodes/{code}`: new field `id` (string).
- `tournaments/{tid}`:
  - **create:** for anyone but the admin, `orgCode` must be absent or `''`, and `orgId` must be absent, `''`, or `myOrg()`. While login is on, a non-admin needs a valid code and `orgId == myOrg()` (not `''`).
  - **update:** `orgId` and `orgCode` can't change (admin excepted).
  - `orgEdits(tid)`: the competition's `orgId` isn't `''` and equals `myOrg()`.
- `hallOfFame/{tid}`: `byOrg` allowed in `hofShape`. On create, a non-admin's `byCode` must be `''` or absent, and `byOrg` must be `''`, absent or `myOrg()`. On update, `byOrg` and `byCode` stay the same. `hofOrganiser` uses `orgId`.
- `calendar/{cid}`: the same for `byCode` / `byOrg`. Events: `orgId` allowed in `calEvShape` and checked like `byOrg`; `orgCode` must be `''` on a non-admin create and can't change. `evOrg` with login on: `orgId != ''` and `orgId == myOrg()`.
- The client keeps writing `byCode: ''` / `orgCode: ''` carried from the saved document, so updates to existing documents (which all hold `''`) still pass `same()`.
- **Existing data (checked live, 8 Dec):** only one document holds a code: the archived test competition tmzohomn (its code is revoked). No Hall of Fame entries or calendar listings hold one. The three codes have no id yet. After it's live, Claude opens #admin (which gives the codes their ids) and moves tmzohomn's `orgCode` to `orgId` from the admin's browser.
- A phone still on the old page (before its service worker updates) that's logged in with a code can't create a competition until it reloads: the rules now want `orgId`.

## New text

None.

## Acceptance checks

**tests/web-organiser-login.js** (new lines):
- `organiser created: true | on registration true` stays, now meaning `orgId` is the code's id.
- `public doc: orgCode absent true | orgId is the code's id true | orgId isn't the code true`
- `code id made by the admin: true`
- `log in with the id: blocked permission-denied` (a stranger who read `orgId` tries `organisers/{uid} = { code: <orgId> }`)
- `create with the raw code: blocked permission-denied` (an organiser sets `orgCode` on a new competition)
- `create with another code's id: blocked permission-denied` (an organiser stamps a different code's id)
- `stranger stamps someone's orgId: blocked permission-denied` (login off, so only the id check stops it)
- `organiser cannot move it to another code: blocked permission-denied` (now changes `orgId`)
- `hall of fame byOrg: true | with the raw code blocked permission-denied | with the id WROTE` (`S.hofWho()` gives the id and no `byCode`; an entry with the raw code is refused, one with the id is saved)
- `admin count: true` (the code's row says "1 competitions", counted by id).

**tests/web-calendar.js:** `rules, organiser login on: … | with a valid code true` now with `orgId`/`byOrg`, plus `| with the raw code false`.

**tests/app-calendar.js:** `event listing: … | orgCode "" | orgId "" | …`.

`errs []` in each.

## Open questions

None.
