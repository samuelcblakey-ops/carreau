# My game: one more shooting session (Three ways to shoot)

- **Status:** ready to build (Sam, 8 Dec 2026, 17:10: "let's build more practice scenarios"; 17:45: remove Boule on the jack, every session 30 boules)
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `PR_SESSIONS` (one new session), `prDiagram` (one new kind), the logger (calls, short calls, an insight), `prAreas` and the chart's Versatility text and "To work on it" list
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-chart.js, tests/run.js
- **Depends on:** specs/practice-pointing-more.md merged first (both change `PR_SESSIONS`, the logger and `prAreas`)

## Why

Every shooting session so far is at a lone boule, thrown however the player likes. In a game the ground decides how you can shoot: direct where it's clean, landing short or along the ground where it isn't. This session practises all three, so the player knows which one they can rely on.

(A "Boule on the jack" session was planned here too; Sam took it out on 8 Dec, 17:45.)

## What changes

One new session in the **Shooting** group, after Shoot the jack.

### 1. `shoot-ways` · Three ways to shoot

- line: Direct, landing short and along the ground, at one boule.
- trains: versatility · also: consistency · 30 boules · about 30 min · diagram `shootways`
- why: Shooting direct (au fer) gives the most carreaux, but on stony or uneven ground a shot that lands short can be the safer choice. Knowing which one you can rely on lets you pick the right one on the day.
- setup:
  1. Put a boule at 7 m and draw a small circle round it.
  2. Rounds 1 to 3: shoot it direct (au fer), hitting it before your boule touches the ground.
  3. Rounds 4 to 6: land just short of it (le tir devant), 20 to 30 cm in front, so your boule runs into it.
  4. Rounds 7 to 9: along the ground (la rafle): land a metre or two short and run in low.
  5. Round 10: your best shot of the three.
  6. Put the target back in its circle after each shot.
- kit: 4 boules (3 to throw, 1 as the target) · A tape measure · Chalk
- score: After each shot tap Carreau, Hit, Touched or Miss. Your summary shows which shot worked best.
- tip: Change only where you land. Keep the same stance, swing and follow-through for all three.
- `out: "shoot"` (the guide lists Carreau 5, Hit 3, Touched 1, Miss 0)
- rounds: `{ k: "shoot", d: 7, sit: "shotway", n: 3, tech }`: three rounds each with tech `fer`, `devant`, `rafle`, then one round with no tech

### 2. Logging

- **Calls and summary rows:**

| Round | Call | Summary row |
|---|---|---|
| shoot, shotway, `fer` | Shoot it direct (au fer) at {n} m | Au fer · {n} m |
| shoot, shotway, `devant` | Shoot it landing short (le tir devant) at {n} m | Devant · {n} m |
| shoot, shotway, `rafle` | Shoot along the ground (la rafle) at {n} m | Rafle · {n} m |
| shoot, shotway, no tech | Your best shot at the boule at {n} m | Your choice · {n} m |

- **Insight**, new, after the existing Technique insight ("Your best throw today"): "Your best shot today: {x}." with x = "direct", "landing short" or "along the ground" (the highest average over the rounds with a tech; round 10 isn't compared; on a tie, the first in that order).
- The existing "Carreaux: {n} of your {n} hits." works as it is.

### 3. The player chart

In `prAreas`:

- **Versatility:** add `shotway` to its set-ups.
- **Shooting**, **Carreau** and the **Pressure baseline** stay lone and A1 (and between, for Carreau) only: these shots ask for a particular way of shooting, so they'd pull the plain hit rate down.

In the areas list:

- Versatility, **How it's worked out**, becomes: "Your average in awkward set-ups: past a blocker, beating their boule, different throws, placing in front or behind, promoting your boule, different ways of shooting, shooting the jack, the middle of three boules and precision workshops 2 to 5. Each set-up counts the same."
- **To work on it**, Versatility: Past a blocker, Beat their boule, Three ways in, Three ways to shoot, Placing in front, Placing behind, Promote your boule, Shoot the jack

### 4. Diagram

| kind | Shows |
|---|---|
| `shootways` | circle, tick at 7 m, a target boule in a small chalk circle on it, and three dotted paths to it: a high arc landing on the boule, a lower arc landing just short of it, and a low line touching down well short and running in |

### 5. The hub

The Shooting group now has 5 cards; the hub 15.

## Not changing

- The other sessions, The 30 included.
- The four shot buttons, their points and the precision card pad.
- What's saved and the rules.

## Data and rules

None. `sit: "shotway"` and its techs are new values; 10 rounds, max 150.

## New text

Every string in section 1 (name, line, why, set-up steps, kit items, score, tip), plus:

- Shoot it direct (au fer) at {n} m
- Shoot it landing short (le tir devant) at {n} m
- Shoot along the ground (la rafle) at {n} m
- Your best shot at the boule at {n} m
- Au fer · {n} m
- Devant · {n} m
- Rafle · {n} m
- Your best shot today: {x}.
- direct
- landing short
- along the ground
- the new Versatility "How it's worked out" text

("Your choice · {n} m" comes from specs/practice-30-boules.md.) Keep the French terms in brackets as they are in every language: "(au fer)", "(le tir devant)", "(la rafle)". "Au fer", "Devant" and "Rafle" in the summary rows stay in French in every language (`data-notr`), as players use them.

## Acceptance checks

**tests/app-practice-library.js:**

- `hub: … | cards 15`
- `shooting group: Shooting ladder,Precision card,Carreau hunt,Shoot the jack,Three ways to shoot`
- `every session: diagram true | why true | tip true` (all 15)
- `sizes: 30 boules every session but Precision card 20, Sudden death 8 | true`

**tests/app-practice-logger.js:**

- `shoot-ways: rounds 10 | calls Shoot it direct (au fer) at 7 m,Shoot it landing short (le tir devant) at 7 m,Shoot along the ground (la rafle) at 7 m,Your best shot at the boule at 7 m`
- `insight shoot-ways: Your best shot today: landing short.` (made-up taps where devant scores best; round 10 ignored)

**tests/app-practice-chart.js:**

- `shooting counts shotway: false | carreau counts shotway: false | versatility set-ups include shotway: true`

Plus `errs []` in each.

## Notes for the builder

- Look at the screenshots of the guide and a shoot-ways round at 390 px in light and dark.

## Open questions

None.
