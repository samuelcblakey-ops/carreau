# My game: play a practice session and log every boule with one tap

- **Status:** ready to build (Sam, 8 Dec 2026: "super slick and user friendly")
- **Size:** one pull request. The player chart that reads these sessions comes next (specs/practice-chart.md).
- **Touches:**
  - src/carreau.html: `parseLiveHash` (`#practice.<id>.go`), the guide from specs/practice-library.md (a Start button), the hub (a "Carry on" card), new session functions (`prRun…`, `prTarget…`, `prSummary…`), their `data-act` handlers and styles
  - src/web-boot.js: `S.practice.save(doc)` and `S.practice.del(sid)`
  - firestore.rules: a `match /sessions/{sid}` block inside `match /players/{pid}`. Nothing else in the rules changes.
  - tests/app-practice-logger.js (new), tests/web-practice-sessions.js (new), tests/run.js
- **Depends on:** specs/practice-library.md merged first (the `PRACTICE` data and the guides)

## Why

The guides tell a player how to practise. Now they need to log a session on the piste, with a phone in one hand and boules in the other, often in bright sun. Logging has to be quicker than not logging: one tap per boule, nothing lost if the phone locks or the signal drops, and a summary at the end that tells them something useful straight away.

## What changes

For a linked player only, phone first. Everything a player taps is at least 48 px tall (bigger than the site's usual 44 px, because hands are full and it's outdoors) and sits in the bottom half of the screen. Text a player needs to read is full contrast.

### 1. Starting

- Each guide gets a **Start session** button: primary, full width on phones, sticky at the bottom of the screen while the guide scrolls.
- Tapping it opens `#practice.<id>.go` with a short **Before you start** step:
  - "Surface" with three big toggle buttons: **Hard**, **Gravel**, **Loose**. The last choice is remembered on the device and pre-selected. Choosing one is optional.
  - the session's `kit` as a short reminder list (no tick boxes)
  - a primary button **Let's go**
- From then on the screen stays awake (`wakeSet(true)`), until the summary or until the player leaves.

### 2. A round

The session screen, top to bottom:

- **Top bar:** the session's name (small), "Round {n} of {n}", a segmented progress bar (one segment per round, filled as rounds finish), the running score "{n} pts", and a ✕ button to leave.
- **The call**, in large text: what to play, from the round (see "Calls"), with the session's small diagram for this round beside or above it.
- **One line of instruction:**
  - pointing or placing, 3 boules: "Throw your 3 boules, then walk up and tap where each one finished."
  - shooting: "Tap the result straight after each shot, then put the target back."
  - a single boule (pressure, precision card): "One go. Tap the result when it's played."
- **The input** (below), then a row of dots for the round's boules (filled as they're logged) and an **Undo** button (removes the last boule logged in this session, even from the round before).

### 3. Logging a pointed boule: the target

- A portrait view of the ground around the jack: the jack in the middle, rings at **10, 30 and 50 cm** with small labels, and the space out to about 1 m around them. "Long" is written at the top edge and "Short" at the bottom edge (towards the circle).
- **Tap where the boule finished.** A numbered marker (1, 2, 3) appears there, with its score popping up beside it for a moment (5, 3, 1 or 0), and the phone gives a short buzz (`vibrate(10)`).
- Score from the tap's distance to the jack: within 10 cm 5, within 30 cm 3, within 50 cm 1, further 0.
- Tap a marker to remove it.
- Under the target, a row of quick buttons for players who'd rather not tap the picture: **10 cm**, **30 cm**, **50 cm**, **Further**. They log 5, 3, 1 or 0 with no position. They're also how a screen reader logs a boule.
- A boule more than about 1 m away: tap the edge of the view, or "Further".
- **Placing in front** (`front` rounds) uses the same view with a shaded zone 20–50 cm short of the jack and up to 15 cm either side of the line. Inside the zone 5, within 20 cm of it 3, anywhere else 0. No rings.

Positions are saved in centimetres from the jack: `x` left (−) or right (+), `y` long (+) or short (−), rounded to whole numbers.

### 4. Logging a shot

- Four big buttons in a 2 × 2 grid, each with its word, its points and a few words of meaning:
  - **Carreau** 5: stayed on the spot
  - **Hit** 3: knocked it away
  - **Touched** 1: barely moved it
  - **Miss** 0: no contact
- Shooting the jack (`sit` `jack`): three buttons: **Hit** 5, **Touched** 1, **Miss** 0.
- Precision card (`A1`–`A5`): four buttons **5**, **3**, **1**, **0** in the style of the shooting scorecard (`.shotpad`).
- Same buzz and dot as a pointed boule.

### 5. End of a round

- When the round's last boule is logged, the input fades and a bar slides up: "This round: {n} of {n}" and a big **Next round** button (on the last round: **See my summary**). Undo still works from here.
- No automatic jump: the player walks back to the circle in their own time.

### 6. Pressure boules

A `{ pressure: n }` entry in the session's rounds becomes n single-boule rounds when the session starts, saved with the run so a resumed session keeps the same calls:

- About half point (distance 6–10 m) and half shoot (6–9 m), shuffled (with an odd n, one more point). Whole metres, picked at random.
- Each gets a scene for its kind, no scene twice in a row within a session.
- The screen shows "Pressure boule {n} of {n}" in small text, the scene in large type, then the call ("Point at {n} m" or "Shoot at {n} m"), then the input.

Scenes (ids for saving, then the text):

| id | Kind | Scene |
|---|---|---|
| `p1` | point | 12–12. Nobody's holding yet. This boule decides it. |
| `p2` | point | Match point to you. Their boule is 40 cm from the jack: beat it. |
| `p3` | point | 11–12 down with your last boule. Their best is 30 cm away. |
| `p4` | point | First boule of the last mène. Set the standard. |
| `s1` | shoot | 12–12. Their boule is touching the jack. Your last boule. |
| `s2` | shoot | They're holding 3 and you're 10–12 down. Take out their best boule. |
| `s3` | shoot | Match point to them. Their boule is 5 cm from the jack. |
| `s4` | shoot | 11–11. They have 2 boules left, you have 1. Shoot. |

### 7. Leaving and carrying on

- Every tap saves the run on the device (localStorage, one run per player): the session id, the player's id, when it started, the surface, the rounds (pressure calls included) and every boule logged.
- **✕** shows, in place of the input: "Leave this session? Your progress stays on this phone." with **Keep playing** and **Leave** (Leave goes back to the hub; the run stays).
- The phone's back button, a reload, a locked screen or a closed app lose nothing.
- **The hub** shows a card at the top while a run is unfinished: "Carry on: {x}" (the session's name), "Round {n} of {n}", and two buttons: **Carry on** (back into the round) and **Start again** (discards the run, then opens the guide). A run older than 3 days is dropped without asking.
- Starting a different session while one is unfinished asks first, inline: "You have an unfinished {x}. Start this one instead?" **Start this one** / **Carry on with {x}**.

### 8. The summary

When the last round is done:

- The total, large: "{n}" with "out of {n}" under it. The30's max is 150; every session's max is 5 × its boules.
- One row per round: the call (short form, e.g. "6 m", "Lob over · 7 m", "Pressure · Shoot 8 m"), a small bar and "{n}/{n}".
- **Up to three insights** from this session, in this order, each shown only when its data is there:
  1. Pointing direction, with at least 6 pointed boules with a position and at least 4 of them further than 10 cm: if 60% or more of those finished on one side, "Most of your boules finished short ({n} of {n})." (or long, left, right; short/long win over left/right when both qualify).
  2. Distance, with at least two distances of the same kind: "Best at {n} m, hardest at {n} m." (by average score)
  3. Shooting, with at least 4 hits (3 or 5): "Carreaux: {n} of your {n} hits."
  4. Technique, in Three ways in: "Your best throw today: {x}." (rolling, half-lob or high lob)
  5. Placing in front: "In the zone: {n} of {n}."
  6. Pressure, with pressure boules and normal boules in the same session: "Under pressure: {n} per boule, against {n} normally." (averages to one decimal)
- **Saving happens by itself** when the summary opens, with a status line:
  - "Saved" with a tick once the server has it
  - "Saved on this phone. It uploads when you're back online." if the server hasn't answered after 3 s
  - "That didn't save. Check your connection and try again." with **Try again** if it failed (e.g. My game was switched off)
  - Once saved, the run is cleared from the device.
- Buttons: **Back to My game** (primary) and **Do it again**.
- A small ghost button **Delete this session**, confirmed inline: "Delete this session? It can't be undone." **Delete** / **Keep it**.
- The screen may sleep again (`wakeSet(false)`).

### Calls

| Round | Call |
|---|---|
| point, open | Point at {n} m |
| point, blocker | Point past the blocker at {n} m |
| point, blocker, `portee` | Lob over the blocker at {n} m |
| point, blocker, `round` | Go round the blocker at {n} m |
| point, technique, `roulette` | Roll it to the jack at {n} m |
| point, technique, `demi` | Half-lob to the jack at {n} m |
| point, technique, `portee` | High lob to the jack at {n} m |
| front | Place in front of the jack at {n} m |
| shoot, lone | Shoot the lone boule at {n} m |
| shoot, between | Shoot the middle boule at {n} m |
| shoot, jack | Shoot the jack at {n} m |
| shoot, `A1`–`A5` | Workshop {n}: {x} at {n} m (with the desk's workshop names: Lone boule, Boule behind the jack, Boule between two boules, Boule behind an obstacle, The jack) |
| pressure | Point at {n} m / Shoot at {n} m |

## Not changing

- The guides' content, the hub's groups and cards (only the Carry on card and the Start button are added).
- Linking, player codes, #admin.
- No chart or history yet: specs/practice-chart.md.

## Data and rules

**`players/{pid}/sessions/{sid}`**, one document per finished session, written once:

```
{
  sc: "point-ladder",         // the session's id
  v: 1,                       // data version
  start: 1765200000000,       // ms when the player tapped Let's go
  at: serverTimestamp(),      // when it was saved
  surface: "gravel",          // "", "hard", "gravel" or "loose"
  total: 41, max: 75,
  rounds: [                   // lists of objects only: no arrays inside arrays
    { k: "point", d: 6, sit: "open", tech: "", p: false, scene: "",
      b: [ { s: 5, x: -3, y: -8 }, { s: 3, x: 12, y: 20 }, { s: 0, x: null, y: null } ] },
    { k: "shoot", d: 8, sit: "lone", tech: "", p: true, scene: "s2", b: [ { s: 3, x: null, y: null } ] }
  ]
}
```

- `b[].s` is 0, 1, 3 or 5. `x`/`y` are whole centimetres for a tapped position, `null` for a shot or a quick button.
- The website layer adds it with a random id under the linked player (`S.practice.save(doc)`), and deletes with `S.practice.del(sid)`.

Rules, inside `match /players/{pid}`:

```
// My game sessions (practice-logger): the linked player saves finished sessions and can delete them; nobody edits one
match /sessions/{sid} {
  allow read: if isAdmin() || (myPlayer() != '' && myPlayer() == pid);
  allow create: if myPlayer() != '' && myPlayer() == pid && practiceOn()
    && request.resource.data.keys().hasOnly(['sc', 'v', 'start', 'at', 'surface', 'total', 'max', 'rounds'])
    && request.resource.data.sc is string && request.resource.data.sc.size() >= 1 && request.resource.data.sc.size() <= 30
    && request.resource.data.v is int && request.resource.data.start is int && request.resource.data.at == request.time
    && request.resource.data.surface in ['', 'hard', 'gravel', 'loose']
    && request.resource.data.total is int && request.resource.data.max is int
    && request.resource.data.total >= 0 && request.resource.data.max <= 200 && request.resource.data.total <= request.resource.data.max
    && request.resource.data.rounds is list && request.resource.data.rounds.size() >= 1 && request.resource.data.rounds.size() <= 40;
  allow delete: if isAdmin() || (myPlayer() != '' && myPlayer() == pid);
}
```

Existing data: none.

## New text

- Start session
- Before you start
- Surface
- Hard
- Gravel
- Loose
- Let's go
- Round {n} of {n}
- {n} pts
- Throw your 3 boules, then walk up and tap where each one finished.
- Tap the result straight after each shot, then put the target back.
- One go. Tap the result when it's played.
- Long
- Short
- 10 cm
- 30 cm
- 50 cm
- Further
- Carreau
- Hit
- Touched
- Miss
- stayed on the spot
- knocked it away
- barely moved it
- no contact
- Undo
- This round: {n} of {n}
- Next round
- See my summary
- Pressure boule {n} of {n}
- the 8 scenes above
- every call in "Calls" above
- Leave this session? Your progress stays on this phone.
- Keep playing
- Leave
- Carry on: {x}
- Carry on
- Start again
- You have an unfinished {x}. Start this one instead?
- Start this one
- Carry on with {x}
- out of {n}
- Most of your boules finished short ({n} of {n}).
- Most of your boules finished long ({n} of {n}).
- Most of your boules finished left ({n} of {n}).
- Most of your boules finished right ({n} of {n}).
- Best at {n} m, hardest at {n} m.
- Carreaux: {n} of your {n} hits.
- Your best throw today: {x}.
- rolling
- half-lob
- high lob
- In the zone: {n} of {n}.
- Under pressure: {n} per boule, against {n} normally.
- Saved
- Saved on this phone. It uploads when you're back online.
- That didn't save. Check your connection and try again.
- Try again
- Back to My game
- Do it again
- Delete this session
- Delete this session? It can't be undone.
- Delete
- Keep it
- Lob over · {n} m, Go round · {n} m, Pressure · Point {n} m, Pressure · Shoot {n} m (and the other short calls for the summary rows)

Reuse any that already exist with the same meaning (e.g. "Undo", "Try again", "Delete", "Keep it").

## Acceptance checks

**tests/app-practice-logger.js** (from disk), with a fake linked device: `S.practice = { state: () => ({ name: "Test Player", on: true, pid: "pTEST" }), save: async d => { saved.push(d); return { ok: true } }, del: async () => {}, link() {}, unlink() {} }`.

- `start: hash #practice.point-ladder.go | surface buttons 3 | let's go true`
- `round 1: Round 1 of 5 | call Point at 6 m`
- `tap at 8 cm short: score 5 | marker 1 | y -8`
- `tap at 25 cm: score 3 | tap at 45 cm: score 1 | tap at 70 cm: score 0`
- `quick buttons: 10 cm 5 | Further 0 | position null`
- `undo: boules 2`
- `round done: This round: {n} of 15 | next true`
- `reload mid-round: carry on card true | Round 2 of 5`
- `carry on: boules kept true`
- `shooting: buttons Carreau,Hit,Touched,Miss | jack buttons Hit,Touched,Miss | card buttons 5,3,1,0`
- `front: zone 5 at y -35 | near 3 at y -10 | 0 at y 30`
- `pressure: the30 rounds 14 | pressure 6 | points 3 shoots 3 | scenes ok true | point d 6..10 shoot d 6..9`
- `resume keeps the same pressure calls: true`
- `summary: total 41 | out of 75 | rows 5`
- `insight short: Most of your boules finished short (5 of 7).`
- `insight carreau: Carreaux: 2 of your 5 hits.`
- `saved doc: keys sc,v,start,at,surface,total,max,rounds | arrays in arrays false | b s in 0,1,3,5 true`
- `saved: run cleared true | status Saved`
- `delete: confirm true | del called true`
- `start another while unfinished: asks true`
- `phone 390: no sideways scroll true | input buttons 48px true | target fits true`
- `errs []`

**tests/web-practice-sessions.js** (emulators: admin makes a code and switches My game on, as in tests/web-player-codes.js; a device links):

- `linked device saves: true | reads it back true`
- `wrong player: blocked permission-denied` (saves under another `pid`)
- `unlinked device saves: blocked permission-denied`
- `extra field: blocked permission-denied`
- `total over max: blocked permission-denied`
- `edit a saved session: blocked permission-denied`
- `other device reads: blocked permission-denied`
- `switched off: save blocked permission-denied | read true`
- `revoked code: read blocked permission-denied`
- `delete own: true`
- `admin reads: true`
- `errs []`

Look at the screenshots of: Before you start, a pointing round with 2 markers, a shooting round, a pressure boule, the end-of-round bar, the summary (saved), at 390 px in light and dark, and once on desktop.

## Notes for the builder

- The target is the heart of this. Draw it as one SVG that fills the width (portrait, about 4:5), with a fixed scale in cm so tap → cm is exact: e.g. a viewBox of −80…80 by −100…100 cm with the jack at 0,0 and "long" up. Take the tap from the pointer event, not from a click on a ring, so a tap anywhere counts. Prevent double-tap zoom on it (`touch-action: manipulation`).
- Redraw only the session box, like `practicePaint`, so nothing flickers.
- Pressure calls are made with `Math.random()` once, at Let's go, and stored in the run.
- Totals are sums of `s`. Check `total <= max` before saving.
- `S.practice.save` resolves when the server has the document. Start a 3 s timer when saving begins for the "Saved on this phone" line, and switch to "Saved" when the promise resolves.
- `wakeSet` is shared with the timed-games clock; turn it off only when a session ends or is left.

## Open questions

None.
