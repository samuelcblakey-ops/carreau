# My game: every session 30 boules (10 rounds of 3)

- **Status:** ready to build (Sam, 8 Dec 2026, 17:45: "let's make every session 30 boules, that's 10 ends, apart from the under pressure exercises"; 17:47: keep the Precision card at 20)
- **Size:** one pull request: session data and text.
- **Touches:**
  - src/carreau.html: seven entries in `PR_SESSIONS` (rounds, boules, mins, line, setup), one new call for Three ways in's last round, the Technique insight, the landing page's step lines
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-landing.js, tests/run.js
- **Depends on:** specs/practice-landing.md merged first. Build this before specs/practice-pointing-more.md and the rest of the new sessions.

## Why

Sam wants every practice session to be 30 boules: 10 ends of 3, like The 30. A full session gives more boules to learn from in one go, and one length for every session makes them easier to compare and plan.

## What changes

**The rule:** every session is 10 rounds of 3 boules (30 boules), except:

- **Sudden death** stays 8 single pressure boules (Under pressure exercises are exempt).
- **Precision card** stays the official 20-shot card (5 workshops at 6, 7, 8 and 9 m, out of 100), so it still compares with competition precision shooting.
- **The 30** is already 30 and doesn't change in any way.

Where a session had three distances, the 10 rounds go through them three times and add a last round at the middle distance. The chart's areas average each distance separately, so the extra round doesn't tilt anything.

### The seven sessions that change

Only the fields listed change. Their why, kit, score text, tip, trains, diagram and guide layout stay as they are.

**`point-ladder` · Pointing ladder**
- line: Up the ladder from 6 to 10 m and back down.
- 30 boules · about 30 min
- setup:
  1. Mark 6, 7, 8, 9 and 10 m from your circle.
  2. Put the jack on the 6 m mark and point 3 boules.
  3. Log them, pick them up, then move the jack to the next mark.
  4. After 10 m, come back down: 10, 9, 8, 7 and 6 m.
- rounds: point open at 6, 7, 8, 9, 10, 10, 9, 8, 7, 6, ×3 each

**`blocker` · Past a blocker**
- 30 boules · about 30 min
- setup:
  1. Put the jack at 7 m and a boule 1 m in front of it, right on your line.
  2. Rounds 1 to 3: lob over the blocker (la portée).
  3. Rounds 4 to 6: go round it, picking a line to one side.
  4. Rounds 7 to 10: play it your way.
- rounds: point 7 blocker ×3, three rounds with tech `portee`, three with tech `round`, four with no tech

**`three-ways` · Three ways in**
- 30 boules · about 30 min
- setup:
  1. Put the jack at 7 m.
  2. Rounds 1 to 3: roll it (la roulette), landing early and letting it run.
  3. Rounds 4 to 6: half-lob (la demi-portée), landing about halfway.
  4. Rounds 7 to 9: high lob (la portée), landing close to the jack.
  5. Round 10: your best throw of the three.
- rounds: point 7 technique ×3: three rounds each of tech `roulette`, `demi`, `portee`, then one round with no tech
- **New call** for a technique round with no tech: "Your best throw to the jack at {n} m"; summary row "Your choice · {n} m".
- **Technique insight** ("Your best throw today: {x}.") compares only the rounds with a tech; round 10 still counts everywhere else (Versatility, Pointing, Consistency).

**`front` · Placing in front**
- 30 boules · about 30 min
- setup:
  1. Mark 6, 7 and 8 m from your circle.
  2. Put the jack on the 6 m mark. Aim to stop each boule 20 to 50 cm short of it, on your line.
  3. Play 3 boules at each distance, going through 6, 7 and 8 m three times, then a last round at 7 m.
- rounds: front at 6, 7, 8, 6, 7, 8, 6, 7, 8, 7, ×3 each

**`shoot-ladder` · Shooting ladder**
- line: Shoot a lone boule from 6 to 9 m, twice through.
- 30 boules · about 30 min
- setup:
  1. Mark 6, 7, 8 and 9 m. Draw a small circle round each mark so you can put the target back in the same place.
  2. Put a boule on the 6 m mark and shoot it 3 times, putting it back after each shot.
  3. Move up one mark each round, twice through 6 to 9 m, then a round at 7 m and one at 8 m.
- rounds: shoot lone at 6, 7, 8, 9, 6, 7, 8, 9, 7, 8, ×3 each

**`carreau-hunt` · Carreau hunt**
- line: Only a carreau counts. 30 shots at 7 m.
- 30 boules · about 30 min
- setup:
  1. Put a boule at 7 m and draw a small circle round it.
  2. Shoot 30 times, in 10 rounds of 3, putting the target back in its circle after each shot.
- rounds: shoot 7 lone ×3, ten times

**`shoot-jack` · Shoot the jack**
- 30 boules · about 30 min
- setup:
  1. Mark 6, 7 and 8 m and draw a small circle round each mark.
  2. Put the jack on the 6 m mark and shoot 3 times, putting it back after each shot.
  3. Move up one mark each round: 6, 7 and 8 m three times, then a last round at 7 m.
- rounds: shoot jack at 6, 7, 8, 6, 7, 8, 6, 7, 8, 7, ×3 each

### The landing page

- Step 1 ("Pick a session."): "{n} sessions, most of them 30 boules, from a pointing ladder to The 30 check-up. Each one tells you what it trains, how to set it up and how to score it." with n the number of sessions in `PR_SESSIONS` (a number, `data-notr`), so later sessions don't need it changed.
- "How you improve", step 2: "Carreau hunt: 30 shots at 7 m where only a carreau counts."
- "How you improve", step 3: "About 30 minutes. The guide tells you how to set it up."

## Not changing

- The 30, Precision card and Sudden death.
- The logger, the target, the shot pad, saving, the chart's maths and thresholds.
- Sessions saved before this change: they keep their own rounds and totals and count on the chart as before.
- What's saved and the rules: a 30-boule session is 10 rounds, max 150, inside the rules' limits (40 rounds, max 200).

## Data and rules

None.

## New text

The changed lines and set-up steps above, plus:

- Up the ladder from 6 to 10 m and back down.
- Shoot a lone boule from 6 to 9 m, twice through.
- Only a carreau counts. 30 shots at 7 m.
- After 10 m, come back down: 10, 9, 8, 7 and 6 m.
- Rounds 1 to 3: lob over the blocker (la portée).
- Rounds 4 to 6: go round it, picking a line to one side.
- Rounds 7 to 10: play it your way.
- Rounds 1 to 3: roll it (la roulette), landing early and letting it run.
- Rounds 4 to 6: half-lob (la demi-portée), landing about halfway.
- Rounds 7 to 9: high lob (la portée), landing close to the jack.
- Round 10: your best throw of the three.
- Play 3 boules at each distance, going through 6, 7 and 8 m three times, then a last round at 7 m.
- Move up one mark each round, twice through 6 to 9 m, then a round at 7 m and one at 8 m.
- Shoot 30 times, in 10 rounds of 3, putting the target back in its circle after each shot.
- Move up one mark each round: 6, 7 and 8 m three times, then a last round at 7 m.
- Your best throw to the jack at {n} m
- Your choice · {n} m
- {n} sessions, most of them 30 boules, from a pointing ladder to The 30 check-up. Each one tells you what it trains, how to set it up and how to score it.
- Carreau hunt: 30 shots at 7 m where only a carreau counts.
- About 30 minutes. The guide tells you how to set it up.

Drop the old strings these replace from the translation tables if nothing else uses them.

## Acceptance checks

**tests/app-practice-library.js:** replace the fixed 10 with the number of sessions in the data, and print it:

- `sizes: 30 boules every session but Precision card 20, Sudden death 8 | true`
- `card point-ladder: meta 30 boules · about 30 min`
- `guide point-ladder: steps 4 | kit 4 | diagram true`
- `data: rounds the30 9 | rounds point-ladder 10 | boules match true`
- `hub: … | cards 10` (the count from the data)

**tests/app-practice-logger.js:**

- `round 1: Round 1 of 10 | call Point at 6 m`
- `round done: This round: {n} of 30 | next true`
- `ladder order: 6,7,8,9,10,10,9,8,7,6`
- `three-ways round 10: Your best throw to the jack at 7 m | technique insight ignores it true`
- `summary: … | out of 150 | rows 10`

**tests/app-practice-landing.js:**

- `step 1: 10 sessions, most of them 30 boules` (the count from the data) `| cards 10`

Plus `errs []` in each.

## Notes for the builder

- `prR` already takes a list of distances; pass the repeated lists (e.g. `[6, 7, 8, 6, 7, 8, 6, 7, 8, 7]`).
- The guides' diagrams don't change: they show the distances, not the number of rounds.
- Look at the hub (every card now "30 boules · about 30 min" bar two) and the Pointing ladder and Three ways in guides at 390 px.

## Open questions

None.
