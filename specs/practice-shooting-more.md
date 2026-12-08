# My game: two more shooting sessions (Three ways to shoot, Boule on the jack)

- **Status:** ready to build (Sam, 8 Dec 2026, 17:10: "let's build more practice scenarios")
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `PR_SESSIONS` (two new sessions), `prDiagram` (two new kinds), the guide's outcomes list, the logger (calls, short calls, a fifth shot button for `onjack` rounds, insights), `prAreas` and the chart's area texts and "To work on it" lists
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-chart.js, tests/run.js
- **Depends on:** specs/practice-pointing-more.md merged first (both change `PR_SESSIONS`, the logger and `prAreas`)

## Why

Every shooting session so far is at a lone boule, thrown however the player likes. In a game the ground decides how you can shoot, and the boule you most often have to shoot is the one sitting on the jack. These two sessions cover both.

## What changes

Two new sessions in the **Shooting** group, after Shoot the jack, in this order.

### 1. `shoot-ways` · Three ways to shoot

- line: Direct, landing short and along the ground, at one boule.
- trains: versatility · also: consistency · 9 boules · about 12 min · diagram `shootways`
- why: Shooting direct (au fer) gives the most carreaux, but on stony or uneven ground a shot that lands short can be the safer choice. Knowing which one you can rely on lets you pick the right one on the day.
- setup:
  1. Put a boule at 7 m and draw a small circle round it.
  2. Round 1: shoot it direct (au fer), hitting it before your boule touches the ground.
  3. Round 2: land just short of it (le tir devant), 20 to 30 cm in front, so your boule runs into it.
  4. Round 3: along the ground (la rafle): land a metre or two short and run in low.
  5. Put the target back in its circle after each shot.
- kit: 4 boules (3 to throw, 1 as the target) · A tape measure · Chalk
- score: After each shot tap Carreau, Hit, Touched or Miss. Your summary shows which shot worked best.
- tip: Change only where you land. Keep the same stance, swing and follow-through for all three.
- `out: "shoot"` (the guide lists Carreau 5, Hit 3, Touched 1, Miss 0)
- rounds: `{ k: "shoot", d: 7, sit: "shotway", n: 3, tech }` for tech = `fer`, `devant`, `rafle`

### 2. `on-jack` · Boule on the jack

- line: Take their boule off the jack and leave the jack where it is.
- trains: versatility, carreau · also: consistency · 9 boules · about 12 min · diagram `onjack` (6–8)
- why: A boule touching the jack is the hardest one to beat by pointing, so it usually gets shot. Move the jack as well and the mène can turn against you, so it's a shot of its own.
- setup:
  1. Mark 6, 7 and 8 m and draw a small circle round each mark.
  2. Put the jack on the 6 m mark and a boule touching it, on your side.
  3. Shoot 3 times, putting both back after each shot.
  4. Move up one mark each round.
- kit: 4 boules (3 to throw, 1 as the target) · A jack · A tape measure · Chalk
- score: After each shot tap Carreau, Hit, Touched or Miss. If the jack moved, tap Jack moved instead.
- tip: Hit it full on (plein fer). A shot that lands short pushes the boule into the jack and takes both.
- `out: "onjack"`: the guide lists the four shooting outcomes, then **Jack moved 0**: the jack moved, whatever else happened.
- rounds: `{ k: "shoot", d, sit: "onjack", n: 3 }` for d = 6, 7, 8

### 3. Logging

- **Calls and summary rows:**

| Round | Call | Summary row |
|---|---|---|
| shoot, shotway, `fer` | Shoot it direct (au fer) at {n} m | Au fer · {n} m |
| shoot, shotway, `devant` | Shoot it landing short (le tir devant) at {n} m | Devant · {n} m |
| shoot, shotway, `rafle` | Shoot along the ground (la rafle) at {n} m | Rafle · {n} m |
| shoot, onjack | Shoot their boule off the jack at {n} m | Off the jack · {n} m |

- **`onjack` rounds** have a fifth button under the usual 2 × 2 grid, full width, same height: **Jack moved** 0, "the jack moved". It logs `{ s: 0, x: null, y: null, j: true }`; every other boule has no `j`. Undo, the dots and the round score work as for any shot.
- **Insights**, new, after the existing Technique insight ("Your best throw today"):
  - Three ways to shoot: "Your best shot today: {x}." with x = "direct", "landing short" or "along the ground" (the highest average; on a tie, the first in that order).
  - Boule on the jack: "You moved the jack {n} of {n} times." when it happened at least once, or "You never moved the jack." when it didn't.
  - The existing "Carreaux: {n} of your {n} hits." now also counts `onjack` hits (it already counts any shot scoring 3 or 5).

### 4. The player chart

In `prAreas`:

- **Carreau:** `sit` lone, between, A1 **or onjack**, s ≥ 3. (A carreau on a boule touching the jack is the shot players most want.)
- **Versatility:** add `shotway` and `onjack` to its set-ups.
- **Shooting** stays lone and A1 only: these shots ask for a particular way of shooting or a harder target, so they'd pull the plain hit rate down.
- **Pressure baseline** stays lone and A1 for shots.

In the areas list:

- Versatility, **How it's worked out**, becomes: "Your average in awkward set-ups: past a blocker, beating their boule, different throws, placing in front or behind, shooting the jack, different shots, a boule on the jack, the middle of three boules and precision workshops 2 to 5. Each set-up counts the same."
- Carreau, **How it's worked out**, becomes: "Carreaux as a share of all your hits, including hits on a boule touching the jack."
- **To work on it:**
  - Carreau: Carreau hunt, Boule on the jack, Shooting ladder
  - Versatility: Past a blocker, Beat their boule, Three ways in, Three ways to shoot, Boule on the jack, Placing in front, Placing behind, Shoot the jack

### 5. Diagrams

| kind | Shows |
|---|---|
| `shootways` | circle, tick at 7 m, a target boule in a small chalk circle on it, and three dotted paths to it: a high arc landing on the boule, a lower arc landing just short of it, and a low line touching down well short and running in |
| `onjack` | circle, tick marks 6–8 m, on 6 m a chalk circle with the jack and a boule touching it on the circle's side; faint pairs on 7 and 8 m |

### 6. The hub

The Shooting group now has 6 cards; the hub 15.

## Not changing

- The other sessions, The 30 included.
- The four shot buttons, their points and the precision card pad.
- What's saved and the rules, apart from the optional `j: true` on a boule.

## Data and rules

`b[]` gains an optional `j: true` (the jack moved) on `onjack` boules. The rules don't look inside `rounds`, so nothing changes there. Still lists of objects only.

## New text

Every string in sections 1 and 2 (names, lines, why, set-up steps, kit items, score, tip), plus:

- Jack moved 0: the jack moved, whatever else happened.
- Jack moved
- the jack moved
- Shoot it direct (au fer) at {n} m
- Shoot it landing short (le tir devant) at {n} m
- Shoot along the ground (la rafle) at {n} m
- Shoot their boule off the jack at {n} m
- Au fer · {n} m
- Devant · {n} m
- Rafle · {n} m
- Off the jack · {n} m
- Your best shot today: {x}.
- direct
- landing short
- along the ground
- You moved the jack {n} of {n} times.
- You never moved the jack.
- the new Versatility and Carreau "How it's worked out" texts

Keep the French terms in brackets as they are in every language: "(au fer)", "(le tir devant)", "(la rafle)", "(plein fer)". "Au fer", "Devant" and "Rafle" in the summary rows stay in French in every language (`data-notr`), as players use them.

## Acceptance checks

**tests/app-practice-library.js:**

- `hub: … | cards 15`
- `shooting group: Shooting ladder,Precision card,Carreau hunt,Shoot the jack,Three ways to shoot,Boule on the jack`
- `guide on-jack: outcomes Carreau 5,Hit 3,Touched 1,Miss 0,Jack moved 0`
- `every session: diagram true | why true | tip true` (all 15)

**tests/app-practice-logger.js:**

- `shoot-ways: calls Shoot it direct (au fer) at 7 m,Shoot it landing short (le tir devant) at 7 m,Shoot along the ground (la rafle) at 7 m`
- `on-jack: buttons Carreau,Hit,Touched,Miss,Jack moved | jack moved logs s 0 j true`
- `insight shoot-ways: Your best shot today: landing short.` (made-up taps where devant scores best)
- `insight on-jack: You moved the jack 2 of 9 times. | none: You never moved the jack.`
- `saved doc: arrays in arrays false | j only on onjack true`
- `phone 390: input buttons 48px true | five buttons fit true`

**tests/app-practice-chart.js:**

- `carreau counts onjack: true | shooting counts onjack: false | shooting counts shotway: false`
- `versatility set-ups include shotway,onjack: true`

Plus `errs []` in each.

## Notes for the builder

- The shot pad is the same component for every shooting round; add the fifth button only when the round's `sit` is `onjack`.
- `out` on a session decides the guide's outcomes list: keep `PR_SHOOT_OUT` and `PR_JACK_OUT`, and add the onjack list as the shoot list plus the Jack moved line.
- Look at the screenshots of both guides, a shoot-ways round and an on-jack round (five buttons) at 390 px in light and dark.

## Open questions

None.
