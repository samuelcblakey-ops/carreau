# My game: pass or fail for every boule

- **Status:** ready to build (Sam, 8 Dec 2026, 21:35: "the scoring is really complicated, can we just do a pass/fail"; 21:40: a pointed boule passes within 30 cm, logged as Pass / Short / Long; shooting keeps Carreau / Hit / Miss; the Precision card keeps its official scoring)
- **Size:** one pull request (it's one change to how every boule is scored; splitting it would leave the app half on each system).
- **Touches:**
  - src/carreau.html: the logger's input (`prInputHtml`, `prTargetSvg`, `prTap`, `prLog`, the quick buttons), round and session totals (`prTotal`, `prMax`, `prDoc`), the summary and end-of-round bar, `prInsights`, `PR_SHOOT_OUT` / `PR_JACK_OUT` and every session's `score` text in `PR_SESSIONS`, The 30's `why`, `prAreas` and `PR_AREA_INFO`, the hub's recent sessions and The 30 trend, the landing page's step 2 and check-up line
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-chart.js, tests/app-practice-landing.js, tests/web-my-game.js (what's saved), tests/run.js
- **Depends on:** specs/practice-jack-mark.md merged (#238). Build this **before** specs/practice-chart-confidence.md, specs/practice-spin.md and specs/practice-drag-back.md, which are written for pass/fail.

## Why

Sam: the 0/1/3/5 scoring is too complicated. Players had to tap a spot on a target, learn four rings, and read a score out of 150 and areas built from averages of points. With pass or fail:

- logging a boule is one tap on a big button, with no target to aim at on a small screen;
- a session's score reads as "21 of 30 passed";
- every area on the chart is simply "how often you pass", as a percentage.

The 30 cm line isn't new: it's today's 3-point ring, so every session already saved converts exactly.

## What changes

### 1. What passes, and the buttons

Every round shows two or three big buttons instead of the target or the four shot buttons. The pass buttons come first, with a tick and the pass rule in small text under them; the fail buttons are plain.

| Round (`k` / `sit`) | Buttons | Pass means |
|---|---|---|
| Pointing at the jack: `point` with `open`, `blocker`, `technique`, `beat`, and pressure pointing | **Within 30 cm** ✓ · **Short** · **Long** | stopped within 30 cm of the jack |
| Beat their boule: `point` / `beat` | **Closer than theirs** ✓ (small: "within 30 cm") · Short · Long | closer than their boule, which sits 30 cm away |
| Promote your boule: `point` / `promote` | **Pushed within 30 cm** ✓ · Short · Long | the boule you pushed stopped within 30 cm of the jack. Short: you missed it or it didn't get there. Long: it went past |
| Placing in front: `front` | **In the zone** ✓ (small: "20–50 cm short") · Short · Long | stopped in the zone, on your line. Off to one side: tap Short or Long by where it stopped |
| Placing behind: `behind` | **In the zone** ✓ (small: "30–80 cm past") · Short · Long | as above, past the jack |
| Jack on the mark: `throw` | **Within 30 cm** ✓ (small: "of the mark") · Short · Long | the jack stopped within 30 cm of the mark |
| Shooting a boule: `shoot` with `lone`, `between`, `shotway`, and pressure shooting | **Carreau** ✓ · **Hit** ✓ · **Miss** | a carreau or a hit. Just touching it is a miss |
| Carreau hunt's rounds (`need: "carreau"`, below) | **Carreau** ✓ · **Hit** · **Miss** | a carreau only |
| Shoot the jack: `shoot` / `jack` | **Hit** ✓ · **Miss** | the jack moved away |
| Precision card: `A1`–`A5` | unchanged: the 5 / 3 / 1 / 0 pad | unchanged (the official card, out of 100) |

- Buttons are at least 64 px tall, side by side on a phone at 390 px (three across, or two), with the round's dots above them as now.
- The instruction line for pointing-type rounds: "Tap each boule as it stops. 30 cm is about four boules' width." For shooting rounds as now.
- **Carreau hunt**: its rounds get `need: "carreau"` in `PR_SESSIONS`, so a hit there is logged as a hit (it still counts as a hit on the chart) but only a carreau passes. Its line "Only a carreau counts. 30 shots at 7 m." now says exactly what the score does.
- **Undo**, the round dots, auto-save and carrying on after leaving work as now.
- **The target view goes**: `prTargetSvg`, the tap handling, the quick buttons and their drawings (their boule on Beat their boule, your boule on Promote, the zones) are no longer used. Remove them; the guides' diagrams stay.

### 2. What's saved

A pass/fail session is saved with `v: 2` (the rules already allow any whole number). Each boule is `{ r }`, one of `"pass"`, `"short"`, `"long"`, `"carreau"`, `"hit"`, `"miss"`; no `s`, `x` or `y`. The round keeps `need` when it has one.

- `total` = the number of passes; `max` = the number of boules (30 for a 30-boule session).
- The Precision card is saved as now (`v: 1`, `{ s }` per shot, `total` out of `max` 100).
- Sessions saved before this change (`v: 1`) are never rewritten. One function, `prResult(round, b)`, turns any saved boule into `{ r, pass }` for everything that reads sessions (summary, recent sessions, The 30 trend, the chart):
  - `b.r` present: use it, with pass from the round's rule above.
  - Precision sits `A1`–`A5`: keep `b.s`; for the chart, pass = `s >= 3`, and an `A1` 5 is a carreau (as now).
  - Old shooting: `s` 5 → `carreau`, 3 → `hit`, 1 or 0 → `miss` (Shoot the jack: 5 → `hit`, else `miss`).
  - Old pointing (`point`, `throw`), any sit: `s >= 3` → `pass`; otherwise `short` if `y < 0`, `long` if `y > 0`, plain fail (`r: "fail"`) when there's no position.
  - Old zones (`front`, `behind`): `s === 5` → `pass`; otherwise `short` / `long` from `y` against the zone, `fail` with no position.

### 3. Scores and summaries

- **Summary headline:** "{n} of {n} passed" with the share under it ("{n}%"). The Precision card keeps "{n} / 100".
- **Round rows:** the short call, then "{n} of {n}" (e.g. "8 m · 2 of 3").
- **End-of-round bar:** "This round: {n} of {n} passed".
- **Recent sessions** on the hub: "21/30" (Precision card "64/100"); old sessions show their converted passes.
- **The 30 trend:** passes out of 30, old The 30s converted, so the line carries on.
- **Up and down:** a good end is still 2 or more passes (it was "scored 3 or 5", which is the same thing).

### 4. Insights

`prInsights` works on passes (at most three, in this order):

1. **Direction**: with at least 4 short-or-long misses and at least 60% of them one way: "Most of your misses were short ({n} of {n})." or "…long…". In a Jack on the mark session: "Most of your jacks stopped short ({n} of {n})." (or long). Left and right go (they came from the target).
2. **Distance**: "Best at {n} m, hardest at {n} m." by pass rate, when the best and worst distances are at least 25 points apart.
3. **Technique**: "Your best throw today: {x}." by pass rate (unchanged wording).
4. **Three ways to shoot**: "Your best shot today: {x}." by pass rate.
5. **Beat their boule**: "Hardest: their boule {x}." when that position's pass rate is at least 25 points below the best.
6. **Carreaux**: "Carreaux: {n} of your {n} hits." (unchanged).
7. **Point and shoot**: "Pointing: {n} of {n} passed. Shooting: {n} of {n} passed."
8. **Up and down**: "Furthest you reached: {n} m." (unchanged).
9. **Pressure**: "Under pressure: {n}% passed, against {n}% normally."

These go, because the score now says the same thing: "In the zone: {n} of {n}.", "Closer than theirs: {n} of {n}.", "Pushed within 30 cm: {n} of {n}.", "Within 30 cm of the mark: {n} of {n}.", "Pointing: {n} per boule. Shooting: {n} per boule.", "Under pressure: {n} per boule, against {n} normally.", and the left/right direction lines.

### 5. The guides' "How to score" text

Replace each session's `score`:

| Session(s) | New text |
|---|---|
| The 30, Sudden death | Pointing: tap Within 30 cm, Short or Long for each boule. Shooting: tap Carreau, Hit or Miss. Your score is how many passed. |
| Pointing ladder, Moving jack, Three ways in | Tap each boule as it stops: Within 30 cm is a pass, otherwise Short or Long. (Three ways in adds: Your summary shows which throw worked best.) |
| Past a blocker | Tap each boule as it stops: Within 30 cm is a pass, otherwise Short or Long. If you hit the blocker, it counts where your boule ended up. |
| Placing in front | Tap each boule: In the zone (20 to 50 cm short of the jack, on your line) is a pass, otherwise Short or Long. |
| Beat their boule | Tap each boule: Closer than theirs (within 30 cm) is a pass, otherwise Short or Long. |
| Placing behind | Tap each boule: In the zone (30 to 80 cm past the jack, on your line) is a pass, otherwise Short or Long. |
| Promote your boule | After each boule, tap Pushed within 30 cm if the boule you pushed stopped within 30 cm of the jack. Short if you missed it or it didn't get there, Long if it went past. |
| Jack on the mark | Tap where the jack stopped: Within 30 cm of the mark is a pass, otherwise Short or Long. |
| Shooting ladder, Three ways to shoot, Up and down: shooting | After each shot tap Carreau, Hit or Miss. A carreau or a hit is a pass; just touching it is a miss. (Three ways to shoot adds: Your summary shows which shot worked best.) |
| Carreau hunt | After each shot tap Carreau, Hit or Miss. Only a carreau is a pass; your summary also counts your hits. |
| Shoot the jack | After each shot tap Hit or Miss. Moving the jack away is a pass. |
| Point and shoot | Pointing: tap Within 30 cm, Short or Long. Shooting: tap Carreau, Hit or Miss. |
| Up and down | Tap each boule: Within 30 cm is a pass, otherwise Short or Long. Two or more passes in a round move the jack back. |
| Precision card | unchanged |

- **The guide's outcomes list** (`PR_SHOOT_OUT`, `PR_JACK_OUT`): "Carreau: your boule stayed on the spot. Pass." · "Hit: you knocked it away. Pass." · "Miss: you missed it or only touched it." and, for the jack, "Hit: you moved the jack away. Pass." · "Miss: you missed it or only touched it."
- **The 30's why** ends "…and compare your score out of 30." (was 150).

### 6. The chart: every area is a pass rate

`prAreas` uses `prResult` for every boule. Same 60-day window and age weighting, same "each distance / each set-up counts the same", same set-up lists as now. New wording in `PR_AREA_INFO`:

| Area | Worked out as | What it measures / How it's worked out (new text) |
|---|---|---|
| Pointing | pass rate of pointed boules at 6–8 m (`open`, `blocker`, `technique`, `beat`), each distance the same | "How often your pointed boules finish within 30 cm of the jack, from 6 to 8 m." / "The share of your pointed boules at 6–8 m that stopped within 30 cm, with each distance counting the same." |
| Shooting | as now (hits share) | unchanged |
| Carreau | as now (carreaux share of hits) | unchanged |
| Range | pass rate of every boule at 9–10 m | "How often you pass at 9 and 10 m." / "The share of your boules at 9 or 10 m that passed, pointing and shooting." |
| Versatility | pass rate per set-up, each set-up the same | what unchanged / "Your pass rate in awkward set-ups: …(same list)… Each set-up counts the same." |
| **Consistency** | **share of rounds of 3 with at least 2 passes** (pressure and single-boule rounds left out; Carreau hunt rounds counted by hits) | "How often you play a good round: 2 or more of your 3 boules pass." / "The share of your rounds of 3 where at least 2 boules passed. Pressure boules and single-boule rounds aren't counted." |
| Pressure | pressure pass rate against the normal pass rate at the same distance (or one either side); 100 = no drop, capped at 100 | what unchanged / "How often your pressure boules pass, compared with your normal boules at the same distances. 100 means no drop at all." |

- **Minimums** until specs/practice-chart-confidence.md is built: as now, except Consistency counts rounds: `min: 5` rounds, and "Needs {n} more rounds." for it.
- **The level lines** (60 / 70 / 85) stay as they are; they now read as "passes 60%, 70%, 85% of the time".
- **Next up** and **To work on it**: unchanged.

### 7. The landing page

- Step 2, "Log every boule with one tap.": body becomes "Tap whether it passed, or which way it missed. It works without signal and keeps your place if your phone locks."
- The check-up tip: "Play The 30 about once a week. Because it never changes, its score out of 30 shows whether you're really improving."
- The sample chart and its example numbers stay.

## Not changing

- The sessions, their rounds, distances, sizes and set-ups; the Precision card's pad and scoring.
- The 60-day window, weighting, level lines, legend, Next up, the pressure scenes.
- The rules: `v` is already any whole number, `total <= max <= 200` holds, `rounds` is unchanged in shape.

## Data and rules

No rules change. New sessions are saved as `v: 2` with `{ r }` boules; old `v: 1` sessions are read through `prResult` and never rewritten.

## New text

- Within 30 cm
- Short
- Long
- Closer than theirs
- within 30 cm
- Pushed within 30 cm
- In the zone (already exists)
- 20–50 cm short
- 30–80 cm past
- of the mark
- Tap each boule as it stops. 30 cm is about four boules' width.
- {n} of {n} passed
- {n}%
- This round: {n} of {n} passed
- {n} of {n}
- Most of your misses were short ({n} of {n}).
- Most of your misses were long ({n} of {n}).
- Most of your jacks stopped short ({n} of {n}).
- Most of your jacks stopped long ({n} of {n}).
- Pointing: {n} of {n} passed. Shooting: {n} of {n} passed.
- Under pressure: {n}% passed, against {n}% normally.
- Needs {n} more rounds.
- Every `score` text in section 5, the outcome lines, The 30's why, the area texts in section 6, the two landing lines in section 7

Drop the replaced strings (the four rings' quick buttons, "Near the zone", "Touched", the old insights, the old score texts, "out of 150") from the translation tables where nothing else uses them. "Touched" is still used by the competition's precision shooting, so keep it if it's shared.

## Acceptance checks

**tests/app-practice-logger.js:**

- `point round: buttons Within 30 cm,Short,Long | target false`
- `beat round: buttons Closer than theirs,Short,Long`
- `front round: buttons In the zone,Short,Long | small 20–50 cm short`
- `throw round: buttons Within 30 cm,Short,Long | small of the mark`
- `shoot round: buttons Carreau,Hit,Miss | jack round: buttons Hit,Miss`
- `carreau hunt: Hit logs hit | pass false | Carreau pass true`
- `precision card: pad 5,3,1,0 | out of 100`
- `round done: This round: 2 of 3 passed`
- `summary: 21 of 30 passed | 70% | rows 10 | row 8 m · 2 of 3`
- `saved: v 2 | boule keys r | total 21 | max 30 | arrays in arrays false`
- `up-down: 2 passes moves back true | 1 pass comes in true`
- `insights: Most of your misses were short (5 of 7). | Best at 6 m, hardest at 10 m. | Carreaux: 3 of your 9 hits.`
- `phone 390: buttons fit true | 64px true`

**tests/app-practice-chart.js:**

- `old session converts: point 5,3 pass | 1,0 fail | shoot 5 carreau | 3 hit | 1 miss | front 5 pass`
- `pointing = pass rate: 60` (6 of 10 within 30 cm at each distance)
- `consistency = good rounds: 50` (4 of 8 rounds with 2+ passes) `| needs Needs 3 more rounds.`
- `pressure: 50% under pressure vs 75% normally → 67`
- `area texts: How often your pointed boules finish within 30 cm of the jack, from 6 to 8 m.`
- `recent: The 30 | 21/30 | old The 30 converted 18/30`

**tests/app-practice-library.js:**

- `guide point-ladder score: Tap each boule as it stops: Within 30 cm is a pass, otherwise Short or Long.`
- `guide the30 why ends: compare your score out of 30.`
- `outcomes: Carreau,Hit,Miss`

**tests/app-practice-landing.js:**

- `step 2: Tap whether it passed, or which way it missed.`
- `check-up: its score out of 30`

**tests/web-my-game.js:** a pass/fail session saves (`v 2`, `max 30`) and an old `v 1` session still reads.

Plus `errs []` in each.

## Notes for the builder

- Keep one table of round rules (buttons, pass rule, small text) keyed by `k`/`sit`/`need`, used by the input, `prResult`, totals and insights, so the rules live in one place.
- Look at the screenshots of a pointing round, a zone round, a shooting round, a jack round, the summary and the hub's recent sessions at 390 px in light and dark.

## Open questions

None.
