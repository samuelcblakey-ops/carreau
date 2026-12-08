# My game: four more pointing sessions (Moving jack, Beat their boule, Placing behind, Promote your boule)

- **Status:** ready to build (Sam, 8 Dec 2026, 17:10: "let's build more practice scenarios"; 17:45: every session 30 boules, and "add a pointing one where you have to promote a boule in front")
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `PR_SESSIONS` (four new sessions), `prBoules`, `prDiagram` (four new kinds), the logger (a `mix` entry made at Let's go, the target view for `beat`, `behind` and `promote` rounds, calls, short calls, insights), `prAreas` and the chart's area texts and "To work on it" lists
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-chart.js, tests/run.js
- **Depends on:** specs/practice-30-boules.md merged first (both change `PR_SESSIONS`; that one also makes the tests count sessions from the data)

## Why

The pointing sessions are all "same jack, same set-up, three boules". In a game the jack is somewhere new every mène, there's usually a boule there already, good players leave boules behind the jack on purpose, and a boule of yours that stops short can be pushed up to the jack. These four sessions practise exactly that, using the same one-tap target the player already knows. Like every session, each is 30 boules: 10 rounds of 3.

## What changes

Four new sessions in the **Pointing** group, after Placing in front, in this order. Everything about the guide, the hub card and the logger works as for the other sessions unless it says otherwise below.

### 1. `moving-jack` · Moving jack

- line: 10 rounds, a new distance every time.
- trains: pointing, range · also: consistency · 30 boules · about 30 min · diagram `mix`
- why: In a game the jack is somewhere new every mène. A ladder lets you settle into one distance; this doesn't, so it's closer to the real thing.
- setup:
  1. Mark 6, 7, 8, 9 and 10 m from your circle.
  2. The app calls a distance for each round.
  3. Put the jack on that mark and point 3 boules, then log them.
- kit: 3 boules · A jack · A tape measure · Chalk or markers for the distances
- score: Tap where each boule finished. Within 10 cm of the jack scores 5, within 30 cm 3, within 50 cm 1, further 0.
- tip: Take a moment to look at the new distance before you step in. The first boule at a new length is the one that catches people out.
- rounds: `{ mix: 10, n: 3, k: "point", ds: [6, 7, 8, 9, 10] }`

**The `mix` entry** (new, alongside `{ pressure: n }`): at Let's go it becomes `mix` rounds of `n` boules each, `{ k, d, sit: "open", n }`, saved with the run so a resumed session keeps the same distances:

- each distance in `ds` is used ⌊mix ÷ ds.length⌋ times; the rest are picked at random from `ds` (for 10 rounds over 5 distances: each distance twice)
- shuffled so that **no distance comes twice in a row** (reshuffle until it holds)
- the call is the usual "Point at {n} m", with the usual 3-boule instruction

`prBoules` counts a `mix` entry as mix × n.

### 2. `beat` · Beat their boule

- line: Their boule is 30 cm away. Get closer.
- trains: versatility · also: pointing, consistency · 30 boules · about 30 min · diagram `beat`
- why: Most pointing in a game is to beat a boule that's already there. Where their boule sits changes the shot: one in front blocks your line, one behind can stop yours, one to the side leaves the line open.
- setup:
  1. Put the jack at 7 m.
  2. Put a boule 30 cm from the jack: in front on your line, then behind it, then to one side, changing each round. The app tells you where.
  3. Point 3 boules each round. If you knock their boule, put it back before the next one.
- kit: 4 boules (3 to throw, 1 as theirs: a different-looking one helps) · A jack · A tape measure
- score: Tap where each boule finished. Within 30 cm, you're closer than theirs: that scores 3, or 5 within 10 cm.
- tip: A boule behind the jack is your friend: play a touch long and let it stop you. One in front means landing past it.
- rounds: `{ k: "point", d: 7, sit: "beat", n: 3, tech }` with tech in the order front, back, side, front, back, side, front, back, side, front

**On the target view**, a `beat` round draws their boule as a grey filled circle, about boule-sized (7.5 cm across at the view's cm scale), at 30 cm from the jack: `front` at (0, −30) (short, towards the circle), `back` at (0, +30), `side` at (+30, 0). It's a picture only: tapping on or near it logs a boule there as usual. Scoring is the usual rings (10, 30, 50 cm → 5, 3, 1, else 0), so "within 30 cm" and "closer than theirs" are the same thing.

`tech` holds where their boule is, for `beat` rounds only (saved as for any round).

### 3. `behind` · Placing behind

- line: Leave a boule behind the jack, ready for when it moves.
- trains: versatility · also: consistency · 30 boules · about 30 min · diagram `behind` (6–8)
- why: When the jack gets hit, it usually travels long. A boule 30 to 80 cm behind it (la boule de derrière) is already waiting there and can win the mène back.
- setup:
  1. Mark 6, 7 and 8 m from your circle.
  2. Put the jack on the 6 m mark. Aim to stop each boule 30 to 80 cm past it, on your line.
  3. Play 3 boules at each distance, going through 6, 7 and 8 m three times, then a last round at 7 m.
- kit: 3 boules · A jack · A tape measure · Chalk or markers for the distances
- score: Tap where each boule finished. Inside the shaded zone scores 5, near it 3, anywhere else 0.
- tip: Pick a landing spot a little further than usual and keep to the jack's line: a boule off to the side won't catch it.
- rounds: `{ k: "behind", d, sit: "behind", n: 3 }` for d = 6, 7, 8, 6, 7, 8, 6, 7, 8, 7

**On the target view**, `behind` rounds work like Placing in front, mirrored and a little bigger: a shaded zone from **30 to 80 cm long** of the jack and up to **20 cm either side** of the line. Inside the zone 5, within 20 cm of it 3, anywhere else 0. No rings. (The view already reaches 100 cm long.)

### 4. `promote` · Promote your boule

- line: Push your own boule from in front up to the jack.
- trains: versatility · also: consistency · 30 boules · about 30 min · diagram `promote` (6–8)
- why: When one of your boules stops short, the next one doesn't have to go past it: it can push it up to the jack (pousser). Done well, you end up with two boules close, but it takes just the right weight.
- setup:
  1. Mark 6, 7 and 8 m from your circle.
  2. Put the jack on the 6 m mark and one of your boules 50 cm in front of it, on your line.
  3. Point to hit your boule and push it up to the jack. Put it back 50 cm short after each boule.
  4. Play 3 boules at each distance, going through 6, 7 and 8 m three times, then a last round at 7 m.
- kit: 4 boules (3 to throw, 1 to promote) · A jack · A tape measure · Chalk or markers for the distances
- score: After each boule, tap where the boule you pushed finished. Within 10 cm of the jack scores 5, within 30 cm 3, within 50 cm 1, further 0. If you missed it, tap Further.
- tip: It needs the weight of a good pointed boule, not a shot. Too hard and both boules run past the jack, or the jack goes with them.
- rounds: `{ k: "point", d, sit: "promote", n: 3 }` for d = 6, 7, 8, 6, 7, 8, 6, 7, 8, 7

**On the target view**, a `promote` round draws the player's own boule, outlined in the accent colour (not grey, so it doesn't look like theirs), at (0, −50), with a small dotted arrow from it towards the jack. It's a picture only. What's tapped is where **the pushed boule** finished; scoring is the usual rings. The instruction line for these rounds is: "After each boule, tap where the one you pushed finished, then put it back."

### 5. Calls, summary rows and insights

| Round | Call | Summary row |
|---|---|---|
| point, beat, `front` | Beat their boule in front at {n} m | Beat · in front · {n} m |
| point, beat, `back` | Beat their boule behind the jack at {n} m | Beat · behind · {n} m |
| point, beat, `side` | Beat their boule to the side at {n} m | Beat · side · {n} m |
| behind | Place behind the jack at {n} m | Behind · {n} m |
| point, promote | Promote your boule to the jack at {n} m | Promote · {n} m |

Moving jack's rounds use the existing "Point at {n} m" and "{n} m".

Insights (the summary still shows at most three, in the logger's order). Moving jack gets "Best at {n} m, hardest at {n} m." from the existing Distance rule, and Promote your boule gets the existing Direction insight (pushed too long or left short). New, after Distance:

- **Beat their boule**, in a session with `beat` rounds: "Closer than theirs: {n} of {n}." (boules scoring 3 or 5), then, when one position is clearly worst (its average at least 1 point below the best), "Hardest: their boule {x}." with x = "in front", "behind" or "to the side".
- **Promote your boule**: "Pushed within 30 cm: {n} of {n}." (boules scoring 3 or 5).
- **Placing behind** uses the existing "In the zone: {n} of {n}." (counting `behind` boules scoring 5).

### 6. The player chart

In `prAreas` (specs/practice-chart.md, "How the numbers are worked out"):

- **Pointing:** `sit` open, blocker, technique **or beat**, `d` 6–8. (Not `promote`: what's tapped there is the pushed boule, not a boule pointed at the jack.)
- **Versatility:** add `beat`, `behind` and `promote` to its set-ups (each set-up still counts the same).
- Everything else as it is. Moving jack's boules are ordinary `open` pointing, so they count towards Pointing (6–8 m), Range (9–10 m), Consistency and the Pressure baseline with no change.

In the areas list:

- Versatility, **How it's worked out**, becomes: "Your average in awkward set-ups: past a blocker, beating their boule, different throws, placing in front or behind, promoting your boule, shooting the jack, the middle of three boules and precision workshops 2 to 5. Each set-up counts the same."
- **To work on it:**
  - Pointing: Pointing ladder, Moving jack, Three ways in
  - Range: Pointing ladder, Moving jack, Shooting ladder
  - Versatility: Past a blocker, Beat their boule, Three ways in, Placing in front, Placing behind, Promote your boule, Shoot the jack

(First items unchanged, so Next up's "Try {x}" suggestions stay as they are.)

### 7. Diagrams

| kind | Shows |
|---|---|
| `mix` | circle, tick marks 6–10 m, faint jacks on every mark, a solid jack on the 9 m mark and a dotted hop from the 6 m jack to it |
| `beat` | circle, tick at 7 m, the jack on it, a grey boule just short of it on the line, and faint grey boules just past it and just to one side |
| `behind` | circle, tick marks 6–8 m, the jack on 6 m with a shaded zone just past it (the mirror of `front`), faint jacks on 7 and 8 m |
| `promote` | circle, tick marks 6–8 m, the jack on 6 m, the player's boule (accent outline) just short of it on the line with a small dotted arrow up to the jack, faint jacks on 7 and 8 m |

Use the existing classes (`pr-dg-o` for their boule, `pr-dg-z` for the zone, `pr-dg-f` for faint); the accent outline is new (`pr-dg-mine`).

### 8. The hub

The Pointing group now has 8 cards; the hub 14.

## Not changing

- The other sessions, their guides and their rounds. The 30 especially: it must stay the same every time.
- The target's scale, rings, quick buttons and saved positions.
- What's saved and the rules: rounds are saved as now (`k`, `d`, `sit`, `tech`, `p`, `scene`, `b`). `k: "behind"` and `sit: "beat"`, `"behind"` and `"promote"` are new values, nothing more.

## Data and rules

None. The rules don't look inside `rounds`; each new session is 10 rounds with a max of 150, inside the limits (40 rounds, max 200).

## New text

Every string in sections 1–4 (names, lines, why, set-up steps, kit items, score, tip), plus:

- Beat their boule in front at {n} m
- Beat their boule behind the jack at {n} m
- Beat their boule to the side at {n} m
- Place behind the jack at {n} m
- Promote your boule to the jack at {n} m
- Beat · in front · {n} m
- Beat · behind · {n} m
- Beat · side · {n} m
- Behind · {n} m
- Promote · {n} m
- After each boule, tap where the one you pushed finished, then put it back.
- Closer than theirs: {n} of {n}.
- Hardest: their boule {x}.
- in front
- behind
- to the side
- Pushed within 30 cm: {n} of {n}.
- the new Versatility "How it's worked out" text

Keep the French terms in brackets as they are in every language: "(la boule de derrière)", "(pousser)". Use each country's word for promoting a boule in the name and line.

## Acceptance checks

**tests/app-practice-library.js:**

- `hub: groups Your check-up,Pointing,Shooting,Under pressure | cards 14`
- `pointing group: Pointing ladder,Past a blocker,Three ways in,Placing in front,Moving jack,Beat their boule,Placing behind,Promote your boule`
- `every session: diagram true | why true | tip true` (all 14)
- `sizes: 30 boules every session but Precision card 20, Sudden death 8 | true`
- `data: boules match true` (a `mix` entry counts as mix × n)

**tests/app-practice-logger.js:**

- `moving jack: rounds 10 | each distance twice true | twice in a row false | call Point at`
- `moving jack x50: twice in a row 0`
- `resume keeps the same distances: true`
- `beat order: front,back,side,front,back,side,front,back,side,front`
- `beat front: their boule at 0,-30 true | call Beat their boule in front at 7 m`
- `beat back: their boule at 0,30 true | beat side: their boule at 30,0 true`
- `beat: tap at 25 cm 3 | tap at 35 cm 1`
- `behind: zone 5 at y 50 | near 3 at y 90 | 0 at y 5 | 0 at x 45 y 50`
- `promote: own boule at 0,-50 true | call Promote your boule to the jack at 6 m | tap at 8 cm 5 | Further 0`
- `insight beat: Closer than theirs: 15 of 30. | Hardest: their boule in front.`
- `insight promote: Pushed within 30 cm: 12 of 30.`
- `insight behind: In the zone: 14 of 30.`
- `phone 390: target fits true` (with their boule drawn, with your boule drawn, and with the behind zone)

**tests/app-practice-chart.js:**

- `pointing counts beat: true | pointing counts promote: false | versatility set-ups include beat,behind,promote`
- `moving jack 9 m boules: in Range true | in Pointing false`
- `to work on it Versatility: Past a blocker,Beat their boule,Three ways in,Placing in front,Placing behind,Promote your boule,Shoot the jack`

Plus `errs []` in each.

## Notes for the builder

- Make `mix` and `pressure` share the code that turns entries into rounds at Let's go, so resuming, Undo and the summary treat them the same.
- Their boule (beat) and your boule (promote) are drawn under the player's markers, so a marker on top is still visible and tappable to remove.
- Look at the screenshots of the four guides, a Moving jack round, each beat round (their boule in three places), a Placing behind round and a promote round, at 390 px in light and dark.

## Open questions

None.
