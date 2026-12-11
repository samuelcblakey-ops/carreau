# owner-keeps: the device that made a competition before organiser login can keep it

- **Status:** built with this pull request (11 Dec 2026)
- **Why:** Organiser login went back on (8 Dec). Since then, a device that made a competition without a code can't change it any more. Movember in December (Stirling Wolves, Sun 13 Dec, t9jw2j7e) was made that way, and its organiser hasn't asked for a code. Sam wants that device to keep running it, without anyone having to do anything on the day and without changing the competition.
- **Touches:** firestore.rules (`ownerKept`, `canEdit`, `organiser`, `flagsOk`, create), src/web-boot.js (`S.permFn`, `sharingPanel`), src/carreau.html (translations), tests/web-owner-keeps.js, tests/run.js

## What changes

- **A new admin-only tick** in Setup → Sharing: "Let the device that made it keep control". It saves `ownerKeeps: true` on the competition.
  - It's shown to the admin only, while organiser login is on, and only for a competition the admin didn't make.
- **With the flag on and organiser login on**, the device whose uid is the competition's `ownerUid` is an organiser again, in the rules (`canEdit`, `organiser`) and on its screen (`S.permFn`). It can run registration, draws and scores, and read the private codes (so it can share its organiser link).
- **Only the admin** can set or clear `ownerKeeps`. A non-admin can't create a competition with it, nor change it.
- **Unchanged:**
  - With login on, the device still can't rewrite the private codes, nor remove other organisers (rules-login-gaps).
  - No other competition is affected.
  - Unticking takes the control away again.

## Acceptance (`web-owner-keeps.js`)

```
login on, before: owner edits denied permission-denied | owner sets ownerKeeps denied permission-denied
admin tick shows true | saved true
after: owner edits allowed | reads the codes true | the other competition denied permission-denied | turns the flag off denied permission-denied | rewrites the codes denied permission-denied
stranger edits denied permission-denied | sets ownerKeeps on the other competition denied permission-denied
owner screen: organiser true | 46 checked in, round 1 games 11 | everyone in one game true | all on pistes true | result saved true
unticked: owner edits denied permission-denied
login off: new competition with ownerKeeps denied permission-denied | without allowed | admin with it allowed
errs []
```

## After it's live

The admin opens Movember in December, goes to Setup → Sharing and ticks the box. The organiser's device only needs to open (or reload) the competition.
