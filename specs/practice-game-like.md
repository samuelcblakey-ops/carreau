# My game: a Game-like group (Point and shoot, Up and down, Up and down: shooting)

- **Status:** ready to build (Sam, 8 Dec 2026, 17:10: "let's build more practice scenarios")
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `PR_GROUPS` (a new group), `PR_SESSIONS` (three new sessions), `prBoules`, `prDiagram` (two new kinds), the logger (an `updown` entry whose rounds are made one at a time, its end-of-round bar, insights), the chart's "To work on it" lists
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-chart.js, tests/run.js
- **Depends on:** specs/practice-shooting-more.md merged first (all of them change `PR_SESSIONS` and the logger)

## Why

In practice every boule is the same as the last; in a game the next boule depends on this one, and you swap between pointing and shooting. These three sessions bring that in: each boule changes what comes next, or asks for a different throw from the one before.

## What changes

A new group, **Game-like**, on the hub between Shooting and Under pressure (`PR_GROUPS`: check, point, shoot, **game**, pressure), with three sessions in this order.

### 1. `point-shoot` · Point and shoot

- line: Swap between pointing and shooting, as a milieu does.
- trains: pointing, shooting · also: carreau, consistency · 12 boules · about 15 min · diagram `pointshoot` (6–8)
- why: In triples the middle player (le milieu) has to point and shoot in the same mène. Switching is hard: a different throw, a different stance, a different focus. This practises the switch itself.
- setup:
  1. Mark 6, 7 and 8 m from your circle.
  2. Put the jack on the 6 m mark and a target boule on the same mark, about 1 m to one side.
  3. The app alternates: point at the jack, then shoot the target.
  4. After each pair, move both up a mark. Go up the marks twice.
- kit: 4 boules (3 to throw, 1 as the target) · A jack · A tape measure · Chalk or markers for the distances
- score: Pointing: tap where your boule finished. Shooting: tap Carreau, Hit, Touched or Miss.
- tip: Reset fully between each one. A pointed boule thrown in a shooter's rhythm, or the other way round, is where the switch goes wrong.
- `out: "shoot"`
- rounds: for d = 6, 7, 8, 6, 7, 8: `{ k: "point", d, sit: "open", n: 1 }` then `{ k: "shoot", d, sit: "lone", n: 1 }` (12 single-boule rounds; existing calls and inputs)

### 2. `up-down` · Up and down

- line: Point well and the jack goes back. Miss and it comes in.
- trains: pointing, range · also: consistency · 15 boules · about 15 min · diagram `updown`
- why: Every boule decides where the next one is, so none of them is a throwaway. How far back you get shows your range with a bit of pressure on.
- setup:
  1. Mark 6, 7, 8, 9 and 10 m from your circle.
  2. Start with the jack on the 6 m mark and point one boule.
  3. Within 30 cm, move the jack back a metre. Further away, bring it in a metre. The app tells you where next.
- kit: 3 boules · A jack · A tape measure · Chalk or markers for the distances
- score: Tap where each boule finished. Within 10 cm of the jack scores 5, within 30 cm 3, within 50 cm 1, further 0.
- tip: Don't chase the far marks. A good boule at 7 m keeps you moving; a forced one at 9 m sends you back.
- rounds: `{ updown: 15, k: "point", from: 6, min: 6, max: 10 }`

### 3. `up-down-shoot` · Up and down: shooting

- line: Hit and the target goes back. Miss and it comes in.
- trains: shooting · also: carreau, range, consistency · 15 boules · about 15 min · diagram `updown` (6–9)
- why: The shooting version: a hit earns the next metre and a miss costs one, so every shot counts for something.
- setup:
  1. Mark 6, 7, 8 and 9 m and draw a small circle round each mark.
  2. Start with a boule on the 6 m mark and shoot it.
  3. A carreau or a hit moves it back a metre. Touched or missed brings it in a metre. The app tells you where next.
- kit: 4 boules (3 to throw, 1 as the target) · A tape measure · Chalk
- score: After each shot tap Carreau, Hit, Touched or Miss.
- tip: Keep the same routine at every distance. When the target moves back, it's your eyes that need to adjust, not your swing.
- `out: "shoot"`
- rounds: `{ updown: 15, k: "shoot", from: 6, min: 6, max: 9 }`

### 4. The `updown` entry (logger)

A new entry alongside `{ pressure: n }` and `{ mix: n }`: n single-boule rounds whose distance depends on the boule before.

- At Let's go it makes **only the first round**: `{ k, d: from, sit: "open" (point) or "lone" (shoot), n: 1 }`.
- Each time a boule is logged, it makes the next round (until there are n): **good** (scored 3 or 5) → d + 1, up to `max`; otherwise → d − 1, down to `min`.
- The rounds made so far are saved with the run, so a resumed session carries on at the right distance.
- **Undo** removes the last boule and the round made after it, so the next distance is worked out again from the new last boule.
- The top bar's "Round {n} of {n}" and the progress bar use n (15) from the start.
- `prBoules` counts an `updown` entry as its n.

**The end-of-round bar** for an updown round says where the next one is, in place of "This round: {n} of {n}":

- good and moving back: "Good. Back a metre: next at {n} m."
- good at the max: "Good. Stay at {n} m."
- not good and coming in: "In a metre: next at {n} m."
- not good at the min: "Stay at {n} m."
- the last boule: "This round: {n} of {n}" as usual, with **See my summary**.

The call is the usual "Point at {n} m" or "Shoot the lone boule at {n} m".

### 5. Insights

New, after the existing Distance insight:

- Up and down (both): "Furthest you reached: {n} m." always, for an updown session.
- Point and shoot: "Pointing: {n} per boule. Shooting: {n} per boule." (averages to one decimal), when the session has both.

### 6. The player chart

No change to `prAreas`: these sessions are ordinary `open` pointing and `lone` shooting at known distances, so they count towards Pointing, Shooting, Carreau, Range, Consistency and the Pressure baseline as they are.

**To work on it** (the first items stay first):

- Pointing: Pointing ladder, Moving jack, Up and down, Three ways in
- Shooting: Shooting ladder, Up and down: shooting, Precision card
- Range: Pointing ladder, Moving jack, Up and down, Shooting ladder
- Consistency: The 30, Point and shoot

### 7. Diagrams

| kind | Shows |
|---|---|
| `pointshoot` | circle, tick marks 6–8 m, on 6 m the jack and, a little above it (to the side), a target boule in a chalk circle; faint pairs on 7 and 8 m |
| `updown` | circle, tick marks for the session's distances (6–10, or 6–9 for shooting), a jack (pointing) or a target boule (shooting) on 7 m, with a small dotted arrow to 8 m and another back to 6 m |

### 8. The hub

Five groups: Your check-up, Pointing, Shooting, **Game-like**, Under pressure. 18 cards.

## Not changing

- The other sessions, The 30 included.
- The inputs: these sessions use the existing target and shot pad.
- What's saved and the rules: rounds are saved as played, like pressure and mix rounds.

## Data and rules

None. Up and down saves 15 rounds of one boule each, inside the rules' limit of 40 rounds.

## New text

Every string in sections 1–3 (names, lines, why, set-up steps, kit items, score, tip), plus:

- Game-like
- Good. Back a metre: next at {n} m.
- Good. Stay at {n} m.
- In a metre: next at {n} m.
- Stay at {n} m.
- Furthest you reached: {n} m.
- Pointing: {n} per boule. Shooting: {n} per boule.

Keep "(le milieu)" in brackets in every language.

## Acceptance checks

**tests/app-practice-library.js:**

- `hub: groups Your check-up,Pointing,Shooting,Game-like,Under pressure | cards 18`
- `game-like group: Point and shoot,Up and down,Up and down: shooting`
- `every session: diagram true | why true | tip true` (all 18)
- `data: boules match true` (an `updown` entry counts as its n)

**tests/app-practice-logger.js:**

- `point-shoot: rounds 12 | kinds point,shoot,point,shoot… true | d 6,6,7,7,8,8,6,6,7,7,8,8`
- `up-down start: rounds made 1 | call Point at 6 m | Round 1 of 15`
- `up-down 5 at 6 m: next at 7 m | bar Good. Back a metre: next at 7 m.`
- `up-down 0 at 7 m: next at 6 m | 0 at 6 m: Stay at 6 m.`
- `up-down 3 at 10 m: Good. Stay at 10 m.`
- `up-down undo: rounds made back to 2 | next distance recalculated true`
- `up-down reload: carry on at 8 m true`
- `up-down-shoot: Hit at 9 m: Good. Stay at 9 m. | Touched at 6 m: Stay at 6 m.`
- `insight up-down: Furthest you reached: 9 m.`
- `insight point-shoot: Pointing: 2.8 per boule. Shooting: 3.2 per boule.`
- `saved up-down: rounds 15 | each n 1 true | arrays in arrays false`

**tests/app-practice-chart.js:**

- `up-down 9 and 10 m boules: in Range true | point-shoot shots: in Shooting true`
- `to work on it Pointing: Pointing ladder,Moving jack,Up and down,Three ways in`

Plus `errs []` in each.

## Notes for the builder

- `pressure`, `mix` and `updown` all turn into single-boule rounds; keep one function that expands them, with `updown` growing the list as boules are logged rather than all at once.
- Up and down's max total is 75; `total <= max` holds as for any session.
- Look at the screenshots of the hub (five groups), the three guides, an up-down end bar ("Good. Back a metre…") and its summary at 390 px in light and dark.

## Open questions

None.
