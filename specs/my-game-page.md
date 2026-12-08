# My game page: a player opens their profile with their player code

- **Status:** ready to build
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `parseLiveHash` (a new `practice` view), `liveWatch` (the practice page loads its own data, like hof/cal/pe), `renderLiveRoute` (calls a new `renderPracticePage`), the new practice page functions and their `data-act` handlers
  - src/web-boot.js: the practice store the page calls (e.g. `S.practice = { state, link, unlink }`), using `playercodes`, `playerdev` and `players`
  - tests/app-my-game.js (new), tests/web-my-game.js (new), tests/run.js
- **Depends on:** specs/player-codes.md merged first (the rules, `config/site.practice` and the codes)

## Why

Players get a player code from Sam (specs/player-codes.md). They need a page to type it into, so their phone opens their own profile from then on. The profile itself (practice sessions, the player chart, the tactics test) comes in later specs; this page is where it will live. Plan: claude/practice-profile-plan.md in the project.

## What changes

A new page at **snpetanque.com/#practice**, for players, phone first. It isn't linked from the start screen, header or footer yet: players get there from the link in the message Sam sends with their code.

### Header and back button

The normal header. Under it, like the Hall of Fame page:

- heading "My game", with the line "Your practice, your player profile."
- a "‹ Back" button on the right: back to the open competition's tab, or to the start screen when none is open (copy the Hall of Fame page's `back`).

### What the page shows, in order of checks

1. **Local build** (no website layer, e.g. the Claude artifact): "My game is on snpetanque.com."
2. **Still loading** (sign-in or the device's code not checked yet): "Loading…"
3. **Switched off** (`config/site.practice` isn't true) and this device isn't linked: "My game isn't open yet." No form.
4. **This device isn't linked**, or its code was revoked:
   - if it was revoked: a notice "Your player code has changed. Enter your new code."
   - the line "Enter the player code you were given."
   - a text box labelled "Player code": 16 px text, capitals, spaces ignored, `autocomplete="off"`, `autocapitalize="characters"`, `data-notr` on the value
   - a button "Open my profile". While it checks: "Checking…", disabled.
   - empty box: "Enter your player code first."
   - a code that doesn't exist or is revoked: "That code doesn't work. Check it and try again, or ask for a new one."
   - no connection: "That didn't save. Check your connection and try again."
5. **Linked:**
   - "Hello, {x}" with the player's name (`data-notr`)
   - "Your player profile starts here. Practice sessions and your player chart come next."
   - a small ghost button at the bottom: "Not you? Use a different code". It removes this device's link (`playerdev/{uid}`) and goes back to step 4. No confirm step: the code still works and can be typed again.

### Linking

- "Open my profile" reads `playercodes/{code}` (allowed for a device that knows the code), then writes `playerdev/{uid} = { code, at: serverTimestamp() }`, then reads `players/{id}` for the name.
- The device stays linked across reloads: on opening #practice it reads its own `playerdev/{uid}`, then the code, then the profile.
- If the profile read is refused (the code was revoked or replaced), the device shows step 4 with the "changed" notice. Leave its `playerdev` doc as it is; typing a new code overwrites it.
- A different browser on the same phone (Safari vs the home-screen app) is a different device, so it asks for the code once more. That's expected.

## Not changing

- The start screen, header menus and footer (no My game link yet).
- #admin and the player codes from specs/player-codes.md.
- Firestore rules: none in this spec.
- Competition pages, streams, the Hall of Fame and the Season Calendar.

## Data and rules

None new: `playerdev/{uid}` and the reads are covered by the rules from specs/player-codes.md.

## New text

- My game
- Your practice, your player profile.
- My game is on snpetanque.com.
- Loading…
- My game isn't open yet.
- Your player code has changed. Enter your new code.
- Enter the player code you were given.
- Player code
- Open my profile
- Checking…
- Enter your player code first.
- That code doesn't work. Check it and try again, or ask for a new one.
- That didn't save. Check your connection and try again.
- Hello, {x}
- Your player profile starts here. Practice sessions and your player chart come next.
- Not you? Use a different code

(Reuse any of these that already exist in the tables, e.g. "Loading…".)

## Acceptance checks

**tests/app-my-game.js** (from disk, no website layer):
- `practice route: view practice`
- `local page: My game is on snpetanque.com.`
- `back from a competition: tab draw`
- `errs []`

**tests/web-my-game.js** (emulators; make a code the way tests/web-player-codes.js does, then use a plain device):
- `switched off: My game isn't open yet. | form false`
- `entry screen: true | box 16px true`
- `empty: Enter your player code first.`
- `wrong code: That code doesn't work. Check it and try again, or ask for a new one.`
- `lower case with a space: linked true` (e.g. `abcd 1234` for `ABCD1234`)
- `linked: Hello, Test Player`
- `after reload: Hello, Test Player`
- `revoked: Your player code has changed. Enter your new code.`
- `new code: Hello, Test Player`
- `use a different code: entry screen true | playerdev gone true`
- `French: Mon jeu` (or whatever the French heading is; checks the page is translated)
- `phone 390: no sideways scroll true | buttons 44px true`
- `errs []`

Look at the screenshots of the entry screen and the linked screen at 390 px and on desktop.

## Notes for the builder

- Follow the Petanque England calendar page (`renderPePage`, `peLoad`, `pePaint`): the page loads its own data and redraws only its own box, so the code box keeps its focus while the player types.
- `liveWatch` must return early for the practice view, as it does for hof/cal/pe.
- The website layer should check the device's link once per page open, not on every render.
- Normalise the typed code: remove spaces, then upper-case.

## Open questions

None.
