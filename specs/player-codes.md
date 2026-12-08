# Player codes: the admin makes a code for each player in #admin

- **Status:** ready to build (Sam, 8 Dec 2026: player codes made by the admin for now, automated later)
- **Size:** one pull request. The page players type the code into comes next, in specs/my-game-page.md.
- **Touches:**
  - firestore.rules: new functions `practiceOn`, `pcode`, `pcodeLive`, `pdev`, `myPlayer`; new `match /playercodes/{code}`, `match /playerdev/{uid}`, `match /players/{pid}`. Nothing else in the rules changes.
  - src/web-boot.js: a new "My game" section in #admin, next to `orgAdminPanel` (its own functions, e.g. `playerAdminPanel`, `makePlayerCode`, `watchPlayerCodes`); its acts in `S.extraAction`; the practice switch beside the other config/site switches.
  - a new test, tests/web-player-codes.js, plus its lines in tests/run.js
- **Depends on:** none (organiser codes, specs/orgcode-private.md, are already on main: reuse their code generator, don't change them)

## Why

My game (claude/practice-profile-plan.md in the project) gives each player a practice profile that builds up over months. A player needs a way back to their profile on any phone, without a login. Sam decided (8 Dec) that he makes each player a code in #admin and sends it to them; a "get a code" button can come later. Organiser codes can't be reused: they expire, they let you create competitions, and they're for organisers.

## What changes

Only the admin sees anything new, in #admin. Players get the page to use the code in the next spec.

### A "My game" section in #admin (admin only, phone and desktop)

- **Heading:** "My game"
- **Intro:** "Players track their practice and build a player profile. Each player needs a player code from you."
- **Switch:** "My game is on" (off by default). Saved as `config/site.practice` (true/false). While it's off, no device can start using a code (the next spec's page says My game isn't open yet). Turning it off doesn't touch codes or profiles.
- **Make a code:**
  - a text box "Player's name" (1–40 characters, required)
  - a button "Make a code"
  - an empty name shows "Enter the player's name first." next to the box and makes nothing
- **After making a code**, a box under the form shows:
  - "Code for {x}:" with the name, then the code in big letters (`data-notr`)
  - a button "Copy code"
  - a ready-to-send message with a button "Copy message": "Your SN Pétanque player code is {x}. Open snpetanque.com/#practice and enter it to start your player profile." (the code in place of {x}; keep `snpetanque.com/#practice` as it is)
- **Player codes list**, newest first. Each row:
  - the player's name (`data-notr`), the code (`data-notr`) and the date it was made
  - a pill: "Active" or "Revoked"
  - an active code: buttons "Revoke" and "New code"
  - a revoked code: a button "Restore"
  - "New code" makes a new code for the same player (same profile) and revokes the old one in the same write. The new code then shows in the box above, as after "Make a code".
  - No codes yet: "No player codes yet."

## Not changing

- Organiser codes, organiser login, `orgcodes`, `organisers`, `orgAdminPanel`, every other rule.
- The start screen, the header and the menus: My game isn't linked from anywhere public yet.

## Data and rules

New collections (no arrays at all):

- `playercodes/{code}`: `{ id, name, at, revoked }`
  - `id`: the player's id, `p` + 12 random letters and digits. Not secret, and can't be used as a code.
  - `name` (string, 1–40), `at` (ms when made), `revoked` (bool)
  - The code is the document id, made by the same generator as organiser codes (8 characters).
- `players/{pid}`: `{ name, at }`, the player's profile. Later specs add practice sessions under it (`players/{pid}/sessions/{sid}`).
- `playerdev/{uid}`: `{ code, at }`, one per device: the code that device entered (written by the next spec's page).

"Make a code" writes `players/{pid}` and `playercodes/{code}` in one batch. "New code" writes the new `playercodes/{code}` (same `id` and `name`) and sets `revoked: true` on the old one, in one batch.

Rules (in firestore.rules, after `match /organisers/{uid}`):

```
// My game (player-codes): the admin makes player codes; a device that entered a live code may read that player's profile.
// A player code carries no organiser powers, and an organiser code opens no profile.
function practiceOn() { return exists(cfg()) && get(cfg()).data.get('practice', false) == true; }
function pcode(c) { return /databases/$(database)/documents/playercodes/$(c); }
function pcodeLive(c) { return c is string && c.size() >= 6 && c.size() <= 20 && exists(pcode(c)) && get(pcode(c)).data.get('revoked', false) != true; }
function pdev() { return /databases/$(database)/documents/playerdev/$(request.auth.uid); }
function myPlayer() { let c = signedIn() && exists(pdev()) ? get(pdev()).data.get('code', '') : ''; return c != '' && pcodeLive(c) ? get(pcode(c)).data.get('id', '') : ''; }

match /playercodes/{code} {
  allow get: if signedIn();             // a device looks up one code it already knows
  allow list, write: if isAdmin();
}
match /playerdev/{uid} {
  allow get: if signedIn() && (request.auth.uid == uid || isAdmin());
  allow list: if isAdmin();
  allow create, update: if signedIn() && request.auth.uid == uid && practiceOn()
                        && request.resource.data.keys().hasOnly(['code', 'at']) && request.resource.data.at == request.time
                        && pcodeLive(request.resource.data.code);
  allow delete: if signedIn() && (request.auth.uid == uid || isAdmin());
}
match /players/{pid} {
  allow get: if isAdmin() || (myPlayer() != '' && myPlayer() == pid);
  allow list, write: if isAdmin();
}
```

- Revoking a code cuts off every device that entered it at once (`myPlayer()` checks the code is live on every read).
- Existing data: none. Nothing else is migrated.

## New text

- My game
- Players track their practice and build a player profile. Each player needs a player code from you.
- My game is on
- Player's name
- Make a code
- Enter the player's name first.
- Code for {x}:
- Copy code
- Your SN Pétanque player code is {x}. Open snpetanque.com/#practice and enter it to start your player profile.
- Copy message
- Player codes
- Active
- Revoked
- Revoke
- New code
- Restore
- No player codes yet.

(If #admin text is English-only today, follow what `orgAdminPanel` does; `node scripts/i18n-check.js` decides.)

## Acceptance checks

New **tests/web-player-codes.js** (emulators). It signs in as the admin the way tests/web-organiser-login.js does, and uses plain devices for the rest. Lines:

- `admin panel: My game true | switch off | list empty true`
- `make with no name: Enter the player's name first. | codes 0`
- `admin makes a code: true | code 8 chars | player doc name Test Player | code doc id starts p true`
- `message: has the code true | has the link true`
- `switch on: config practice true`
- `stranger lists codes: blocked permission-denied`
- `stranger makes a code: blocked permission-denied`
- `stranger writes a player: blocked permission-denied`
- `device links with the code: true`
- `link with a made-up code: blocked permission-denied`
- `link someone else's device: blocked permission-denied` (writes `playerdev/{another uid}`)
- `linked device reads its profile: true | name Test Player`
- `unlinked device reads it: blocked permission-denied`
- `player code as organiser login: blocked permission-denied` (`organisers/{uid} = { code: <player code> }`)
- `new code: old revoked true | same player true | old code device reads blocked permission-denied | new code device reads true`
- `restore: old code device reads true`
- `switch off: link blocked permission-denied | linked device still reads true`
- `errs []`

Look at the #admin screenshot at 390 px and on desktop: the new section must not scroll sideways, and buttons are at least 44 px tall.

## Notes for the builder

- Reuse the organiser-code generator for the code, and the organiser-code fix's way of making a random id (`o` + 12) for the player id, with `p` instead.
- The switch is a plain boolean, unlike `streaming` (which also has 'admin'). Read it with the rest of config/site.
- The admin's list is one listener on `playercodes` (admin only). Order by `at` in the browser.
- Copy buttons: use the same copy helper and "Copied." toast as the Sharing links.
- Don't link My game from the start screen, header or footer yet. That comes once players have something to do there.

## Open questions

None.
