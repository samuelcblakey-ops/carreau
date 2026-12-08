# My game: a Game-like group (Point and shoot, Up and down, Up and down: shooting)

- **Status:** ready to build (Sam, 8 Dec 2026, 17:10: "let's build more practice scenarios"; 17:45: every session 30 boules, 10 ends; 17:47: Up and down moves the jack after each end)
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `PR_GROUPS` (a new group), `PR_SESSIONS` (three new sessions), `prBoules`, `prDiagram` (two new kinds), the logger (an `updown` entry whose rounds are made one at a time, its end-of-round bar, insights), the chart's "To work on it" lists
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-chart.js, tests/run.js
- **Depends on:** specs/practice-shooting-more.md merged first (all of them change `PR_SESSIONS` and the logger)

## Why

In practice every round is the same as the last; in a game the next mène depends on this one, and you swap between pointing and shooting. These three sessions bring that in: each end changes what comes next, or asks for a different throw from the one before. Each is 30 boules, 10 ends of 3.

## What changes

A new group, **Game-like**, on the hub between Shooting and Under pressure (`PR_GROUPS`: check, point, shoot, **game**, pressure), with three sessions in this order.

### 1. `point-shoot` · Point and shoot

- line: Swap between pointing and shooting, as a milieu does.
- trains: pointing, shooting · also: carreau, consistency · 30 boules · about 30 min · diagram `pointshoot` (6–8)
- why: In triples the middle player (le milieu) has to point and shoot in the same mène. Switching is hard: a different throw, a different stance, a different focus. This practises the switch itself.
- setup:
  1. Mark 6, 7 and 8 m from your circle.
  2. Put the jack on the 6 m mark and a target boule on the same mark, about 1 m to one side.
  3. Each round is 3 boules, one at a time: point, shoot, point, then shoot, point, shoot in the next round. The app tells you which. Pick up each boule once it's logged.
  4. Move both up a mark each round: 6, 7 and 8 m three times, then a last round at 7 m.
- kit: 4 boules (3 to throw, 1 as the target) · A jack · A tape measure · Chalk or markers for the distances
- score: Pointing: tap where your boule finished. Shooting: tap Carreau, Hit, Touched or Miss.
- tip: Reset fully between each one. A pointed boule thrown in a shooter's rhythm, or the other way round, is where the switch goes wrong.
- `out: "shoot"`
- rounds: 30 single-boule rounds in 10 ends of 3. End e (1–10) is at d = 6, 7, 8, 6, 7, 8, 6, 7, 8, 7; odd ends are point, shoot, point and even ends shoot, point, shoot. Each boule is its own round: `{ k: "point", d, sit: "open", n: 1 }` or `{ k: "shoot", d, sit: "lone", n: 1 }` (existing calls and inputs, the single-boule instruction). 15 pointed, 15 shot.

### 2. `up-down` · Up and down

- line: A good end and the jack goes back. A poor one and it comes in.
- trains: pointing, range · also: consistency · 30 boules · about 30 min · diagram `updown`
- why: Every end decides where the next one is, so none of them is a throwaway. How far back you get shows your range with a bit of pressure on.
- setup:
  1. Mark 6, 7, 8, 9 and 10 m from your circle.
  2. Start with the jack on the 6 m mark and point 3 boules.
  3. If 2 or more finish within 30 cm, move the jack back a metre. Otherwise bring it in a metre. The app tells you where next.
- kit: 3 boules · A jack · A tape measure · Chalk or markers for the distances
- score: Tap where each boule finished. Within 10 cm of the jack scores 5, within 30 cm 3, within 50 cm 1, further 0.
- tip: Don't chase the far marks. A good end at 7 m keeps you moving; a forced one at 9 m sends you back.
- rounds: `{ updown: 10, n: 3, k: "point", from: 6, min: 6, max: 10 }`

### 3. `up-down-shoot` · Up and down: shooting

- line: Hit 2 of 3 and the target goes back. Fewer and it comes in.
- trains: shooting · also: carreau, range, consistency · 30 boules · about 30 min · diagram `updown` (6–9)
- why: The shooting version: a good end earns the next metre and a poor one costs one, so every shot counts for something.
- setup:
  1. Mark 6, 7, 8 and 9 m and draw a small circle round each mark.
  2. Start with a boule on the 6 m mark and shoot it 3 times, putting it back after each shot.
  3. Two or more carreaux or hits move it back a metre. Fewer bring it in a metre. The app tells you where next.
- kit: 4 boules (3 to throw, 1 as the target) · A tape measure · Chalk
- score: After each shot tap Carreau, Hit, Touched or Miss.
- tip: Keep the same routine at every distance. When the target moves back, it's your eyes that need to adjust, not your swing.
- `out: "shoot"`
- rounds: `{ updown: 10, n: 3, k: "shoot", from: 6, min: 6, max: 9 }`

### 4. The `updown` entry (logger)

A new entry alongside `{ pressure: n }` and `{ mix: n }`: `updown` rounds of `n` boules whose distance depends on the round before.

- At Let's go it makes **only the first round**: `{ k, d: from, sit: "open" (point) or "lone" (shoot), n }`.
- When a round's last boule is logged, it makes the next round (until there are `updown` rounds): a **good end** (2 or more of its 3 boules scored 3 or 5) → d + 1, up to `max`; otherwise → d − 1, down to `min`.
- The rounds made so far are saved with the run, so a resumed session carries on at the right distance.
- **Undo** removes the last boule logged. If that leaves a finished round short of its 3 boules, the empty round made after it goes too, and the next distance is worked out again once the round is finished.
- The top bar's "Round {n} of {n}" and the progress bar use `updown` (10) from the start.
- `prBoules` counts an `updown` entry as updown × n.

**The end-of-round bar** for an updown round shows "This round: {n} of {n}" as usual and, under it, where the next round is:

- good end, moving back: "Good end. Back a metre: next at {n} m."
- good end at the max: "Good end. Stay at {n} m."
- not good, coming in: "In a metre: next at {n} m."
- not good at the min: "Stay at {n} m."
- the last round: nothing under it, and **See my summary** as usual.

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

None. Point and shoot saves 30 rounds of one boule each and Up and down 10 rounds of 3, inside the rules' limit of 40 rounds (max 150, under 200).

## New text

Every string in sections 1–3 (names, lines, why, set-up steps, kit items, score, tip), plus:

- Game-like
- Good end. Back a metre: next at {n} m.
- Good end. Stay at {n} m.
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
- `sizes: 30 boules every session but Precision card 20, Sudden death 8 | true`
- `data: boules match true` (an `updown` entry counts as updown × n)

**tests/app-practice-logger.js:**

- `point-shoot: rounds 30 | first end point,shoot,point | second end shoot,point,shoot | end d 6,7,8,6,7,8,6,7,8,7 | points 15 shoots 15`
- `up-down start: rounds made 1 | call Point at 6 m | Round 1 of 10`
- `up-down 5,3,0 at 6 m: next at 7 m | bar Good end. Back a metre: next at 7 m.`
- `up-down 3,1,0 at 7 m: next at 6 m | at 6 m 0,0,1: Stay at 6 m.`
- `up-down 5,5,3 at 10 m: Good end. Stay at 10 m.`
- `up-down undo after a finished round: rounds made back to 1 | next distance recalculated true`
- `up-down reload: carry on at 8 m true`
- `up-down-shoot: Hit,Carreau,Miss at 9 m: Good end. Stay at 9 m. | Touched,Miss,Hit at 6 m: Stay at 6 m.`
- `insight up-down: Furthest you reached: 9 m.`
- `insight point-shoot: Pointing: 2.8 per boule. Shooting: 3.2 per boule.`
- `saved up-down: rounds 10 | each n 3 true | arrays in arrays false`

**tests/app-practice-chart.js:**

- `up-down 9 and 10 m boules: in Range true | point-shoot shots: in Shooting true`
- `to work on it Pointing: Pointing ladder,Moving jack,Up and down,Three ways in`

Plus `errs []` in each.

## Notes for the builder

- `pressure`, `mix` and `updown` all turn into rounds; keep one function that expands them, with `updown` growing the list as rounds finish rather than all at once.
- Point and shoot's summary has one row per boule (30 rows), as Sudden death has one per pressure boule.
- Look at the screenshots of the hub (five groups), the three guides, an up-down end bar ("Good end. Back a metre…") and its summary at 390 px in light and dark.

## Open questions

None.
