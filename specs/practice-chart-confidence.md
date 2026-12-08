# My game: the chart shows how sure each area is (sketch, rough, solid)

- **Status:** ready to build (Sam, 8 Dec 2026, 17:58: "let's go with your suggestion", after asking how many sessions it takes to build a profile accurately)
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `prAreas` (per-area stage and counts), the radar drawing (spoke markers and labels), the areas list (rough tag, "to firm it up" line, changes), the hub's chart header (profile progress line), Next up (a firm-up step), the empty-chart text
  - tests/app-practice-chart.js, tests/run.js
- **Depends on:** specs/practice-pass-fail.md merged first (8 Dec, 21:45: the thresholds below are for pass/fail scoring, where every area is a pass rate).

## Why

Sam asked how many sessions it takes before a player's profile is accurate. The answer (worked out with standard sampling maths for a typical club player; notes below):

- The level lines are 10–15 points apart (60, 70, 85), so an area needs to be right to within about **±15** before it can say which level a player is at.
- **One The 30 is a sketch**: Pointing is about ±23 and Shooting about ±39.
- **About 3 hours of practice** (150–200 logged boules, a mix of The 30 and drills) gets every area except Pressure to about ±15. (With pass/fail, from 21:45, the solid thresholds are about 40 per area, so call it 3 to 4 hours.)
- **Pressure is slowest**: about 50 pressure boules for ±20, because it compares two noisy numbers.

The chart as specced shows an area once it has a fixed minimum (15 Pointing boules, 12 shots…). That has two problems:
1. After one The 30, only Consistency and Pressure appear, although the chart promises The 30 "fills in most of it in one go".
2. Once a number shows, it looks equally certain at ±30 and at ±10.

So each area gets three stages, and the player can see how sure each number is and what firms it up.

## What changes

### Three stages per area

Counted from the area's qualifying boules in the chart's 60-day window (the same boules `prAreas` already uses; plain counts, not weighted):

| Area | Shows, rough, from | Solid from |
|---|---|---|
| Pointing | 6 boules | 40 boules |
| Shooting | 6 shots | 40 shots |
| Carreau | 4 hits | 40 hits |
| Range | 6 boules | 40 boules |
| Versatility | 6 boules | 40 boules |
| Consistency | 6 rounds of 3 | 40 rounds of 3 |
| Pressure | 6 counted pressure boules | 50 counted pressure boules |
| Tactics | (quiz, later) | (quiz, later) |

- **None** (below "shows"): as now, "—", the area at the centre with a dotted spoke, "Needs {n} more boules." (Carreau: "hits"; Consistency: "rounds"). The old minimums are replaced by the "shows" column.
- **Rough**: the number shows with a tilde, e.g. "~58".
- **Solid**: the number as now, e.g. "72".

Keep the thresholds in one constant next to `PRACTICE_LEVELS`, e.g. `PRACTICE_STAGES = { pointing: [6, 40], shooting: [6, 40], carreau: [4, 40], range: [6, 40], versatility: [6, 40], consistency: [6, 40], pressure: [6, 50] }` (Consistency counts rounds, the others boules), so they can be tuned once real data comes in.

With these, one The 30 shows all seven areas (rough), as long as the player has at least 4 hits (it has 8 rounds of 3 for Consistency).

### On the chart

- **Spoke markers**: a dot where the "Now" shape meets each spoke. Filled for solid, a hollow ring (same colour, white or page-coloured middle) for rough. The shape itself stays one filled shape.
- **Labels**: "Pointing 72" when solid, "Shooting ~58" when rough, "Range —" as now.
- **A line under the chart**, only while any area is rough: "~ means rough: a few more sessions will firm it up."
- **Profile progress**, under the "Your player chart" heading: "Your profile: {n} of 7 areas solid" with a small bar of 7 segments (filled = solid, half-filled = rough, empty = none; Tactics isn't counted). When all 7 are solid: "Your profile is solid in every area."
- **4 weeks ago**: drawn from the areas that were at least rough then (still only when 3 or more were).
- The level lines and their legend don't change.

### In the areas list

- A rough area's number shows as "~58", with a small "Rough" tag after it.
- **The change since 4 weeks ago** ("+6") shows only when the area is solid both now and then. Rough numbers move about too much for a change to mean anything.
- Opening a rough area, **Yours** reads: "~58 now. Rough: {n} more boules to firm it up." (Carreau: "{n} more hits to firm it up."; Consistency: "{n} more rounds to firm it up.") **Levels** and **To work on it** stay as they are.

### Next up

The order becomes:
1. No sessions: "Start with The 30. It gives a first sketch of every area." → The 30
2. An area that doesn't show yet (as now)
3. **New:** a rough area, in the order Pointing, Shooting, Range, Versatility, Carreau, Consistency (never Pressure, which firms up slowly through The 30 and Sudden death): "Your {x} is still rough. {n} more boules will firm it up. Try {x}." (Carreau: "{n} more hits"; Consistency: "{n} more rounds") → its first session not played in the last 7 days, or its first session
4. The lowest area (as now)
5. The check-up nudge under it (as now)

### Wording changes

- The empty chart's text: "Your chart fills in as you practise. One The 30 gives a first sketch of every area." (replaces "…The 30 fills in most of it in one go.")
- Next up step 1 as above (replaces "Start with The 30. It fills in most of your chart in one go.")

## Not changing

- The maths of each area's value, the 60-day window, the weighting, the level lines, the legend toggles.
- The logger, the library, what's saved, the rules.

## Data and rules

None.

## New text

- ~ means rough: a few more sessions will firm it up.
- Your profile: {n} of 7 areas solid
- Your profile is solid in every area.
- Rough
- {x} now. Rough: {n} more boules to firm it up.
- {x} now. Rough: {n} more hits to firm it up.
- {x} now. Rough: {n} more rounds to firm it up.
- Your {x} is still rough. {n} more boules will firm it up. Try {x}.
- Your {x} is still rough. {n} more hits will firm it up. Try {x}.
- Your {x} is still rough. {n} more rounds will firm it up. Try {x}.
- Your chart fills in as you practise. One The 30 gives a first sketch of every area.
- Start with The 30. It gives a first sketch of every area.

(The two replaced sentences can leave the tables if nothing else uses them.)

## Acceptance checks

Extend **tests/app-practice-chart.js** (call `prAreas` directly where it's easier):

- `one The 30 (hits 7): shown 7 | rough 7 | solid 0 | progress Your profile: 0 of 7 areas solid`
- `thresholds: pointing 6/40 | shooting 6/40 | carreau 4/40 | range 6/40 | versatility 6/40 | consistency 6/40 rounds | pressure 6/50`
- `pointing 5 boules: — | 6: rough | 39: rough | 40: solid`
- `rough label: Shooting ~58 | tag Rough | Rough: 18 more boules to firm it up.` (22 shots)
- `carreau rough: Rough: 30 more hits to firm it up.` (10 hits)
- `markers: filled 4 | hollow 3` (4 solid areas, 3 rough)
- `rough note: shown true` `| all solid: shown false`
- `progress all solid: Your profile is solid in every area.`
- `change: shown when solid both true | hidden while rough true`
- `next up rough: Your Shooting is still rough. 18 more boules will firm it up. Try Shooting ladder.`
- `next up skips rough Pressure: true` (everything solid but Pressure → lowest-area step)
- `empty: Your chart fills in as you practise. One The 30 gives a first sketch of every area. | next Start with The 30. It gives a first sketch of every area.`
- `errs []`

Update the existing lines whose minimums moved (e.g. "faded: Range — | Needs 4 more boules." now comes from 2 boules).

Look at screenshots of a chart with mixed rough and solid areas, at 390 px in light and dark.

## Notes for the builder

- `prAreas` returns, per area: `{ key, value | null, n, stage: "none" | "rough" | "solid", needShow, needSolid }`.
- Hollow markers must still be visible on the filled shape: draw them after the shape, with a 2 px ring in the "Now" colour.
- How the numbers were worked out, for the record (redone for pass/fail, 8 Dec 21:45): 95% margins for a typical club player. Every area is now a pass rate; a rate near 60% needs about 41 boules for ±15, so Pointing, Shooting, Range and Versatility firm up at 40. A carreau share near 35% needs about 39 hits. Consistency is the share of good rounds (2 or more passes of 3), near 50%, so about 43 rounds; 40 is close enough. Pressure (a ratio of two pass rates) needs about 50 pressure boules for ±20. Pass/fail carries less information per boule than 0/1/3/5, which is why Pointing, Range and Versatility need more boules than before (they were 22–25).

## Open questions

None.
