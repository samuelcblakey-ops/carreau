# My game: Spin past it, a pointing session round a boule in front of the jack

- **Status:** ready to build (Sam, 8 Dec 2026, 18:45: "add a pointing one where you spin past a boule in front of the jack from the left and right"; updated for pass/fail scoring, 21:45)
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `PR_SESSIONS` (one new session), `prDiagram` (one new kind), the logger (the round rule for `spin`, calls, short calls, an insight), `prAreas` and the chart's Versatility text and "To work on it" lists
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-chart.js, tests/run.js
- **Depends on:** specs/practice-chart-confidence.md merged first, and so specs/practice-pass-fail.md (all the practice specs change `PR_SESSIONS`, the logger and `prAreas`; this one goes after them)

## Why

When a boule sits right in front of the jack, a straight roll hits it and a lob can be hard to land on the ground you're given. Spin (l'effet) lets a player start the boule on one side of it and bend it back in to the jack. Most players have a side they trust and a side they avoid; this session practises both, so they can take whichever line the ground gives them. Past a blocker has a "go round it" round, but not with spin, not from a set side and not with the boule this close.

## What changes

One new session in the **Pointing** group, after Promote your boule (before Jack on the mark).

### 1. `spin` · Spin past it

- line: Curl round a boule in front of the jack, from the left and the right.
- trains: versatility · also: pointing, consistency · 30 boules · about 30 min · diagram `spin` (6–8)
- why: When a boule sits right in front of the jack, a straight roll hits it and a lob can be hard to land. Spin (l'effet) lets you start your boule to one side of it and bend it back in to the jack. Practising both sides means you can take whichever line the ground gives you.
- setup:
  1. Mark 6, 7 and 8 m from your circle.
  2. Put the jack on the 6 m mark and a boule 50 cm in front of it, right on your line.
  3. Left rounds: start your boule to the left of the blocker and spin it back in to the jack. Right rounds: the same from the right. The app tells you which side.
  4. Play a left and a right round at each distance, going through 6, 7 and 8 m, then 6 and 7 m again.
- kit: 4 boules (3 to throw, 1 as the blocker) · A jack · A tape measure · Chalk or markers for the distances
- score: Tap each boule as it stops: Within 30 cm is a pass, otherwise Short or Long. If you hit the blocker, it counts where your boule ended up.
- tip: Aim at the spot where your boule should start to turn, not at the jack. The spin comes from turning your hand as you let go, so keep the rest of your throw the same.
- rounds: `{ k: "point", d, sit: "spin", n: 3, tech }` for (d, tech) = (6, left), (6, right), (7, left), (7, right), (8, left), (8, right), (6, left), (6, right), (7, left), (7, right). 15 boules from each side.

**Logging:** a `spin` round is a pointing round under specs/practice-pass-fail.md: the buttons **Within 30 cm** ✓ · **Short** · **Long**, and a pass is a boule within 30 cm of the jack. Add `spin` to the pointing rows of the round rules table.

`tech` holds the side, `left` or `right`, for `spin` rounds only (saved as for any round).

### 2. Calls, summary rows and insight

| Round | Call | Summary row |
|---|---|---|
| point, spin, `left` | Spin past it from the left at {n} m | Spin · left · {n} m |
| point, spin, `right` | Spin past it from the right at {n} m | Spin · right · {n} m |

Insight, new, after Distance (the summary still shows at most three, in the logger's order): "From the left: {n} of {n} passed. From the right: {n} of {n} passed.", for a session with `spin` rounds from both sides.

### 3. The player chart

In `prAreas`:

- **Pointing:** `sit` open, blocker, technique, beat **or spin**, `d` 6–8. (Like Past a blocker, these are boules pointed at the jack.)
- **Versatility:** add `spin` to its set-ups (each set-up still counts the same).

In the areas list:

- Versatility, **How it's worked out**, becomes: "Your average in awkward set-ups: past a blocker, spinning past a boule, beating their boule, different throws, placing in front or behind, promoting your boule, different ways of shooting, shooting the jack, the middle of three boules and precision workshops 2 to 5. Each set-up counts the same."
- **To work on it**, Versatility: Past a blocker, Spin past it, Beat their boule, Three ways in, Three ways to shoot, Placing in front, Placing behind, Promote your boule, Shoot the jack

(If specs/practice-chart-confidence.md or another spec has reworded these by the time this is built, keep its wording and add spinning past a boule and Spin past it in the same places.)

### 4. Diagram

| kind | Shows |
|---|---|
| `spin` | circle, tick marks 6–8 m, the jack on 6 m with a grey boule just short of it on the line, and two dotted curves from the circle: one bowing out above the line (to the left) and one below it (to the right), each curling back in to the jack; faint jacks on 7 and 8 m |

### 5. The hub

The Pointing group now has 10 cards; the hub 20.

## Not changing

- The other sessions, Past a blocker included: its "go round it" rounds stay as they are.
- The pass/fail buttons and what's saved for other rounds.
- What's saved and the rules: `sit: "spin"` with `tech` `left` or `right` are new values, nothing more.

## Data and rules

None. 10 rounds of 3, max 150, inside the rules' limits.

## New text

Every string in section 1 (name, line, why, set-up steps, kit items, score, tip), plus:

- Spin past it from the left at {n} m
- Spin past it from the right at {n} m
- Spin · left · {n} m
- Spin · right · {n} m
- From the left: {n} of {n} passed. From the right: {n} of {n} passed.
- the new Versatility "How it's worked out" text

Keep "(l'effet)" in brackets in every language, and use each country's word for spin.

## Acceptance checks

**tests/app-practice-library.js:**

- `hub: … | cards 20`
- `pointing group: …,Promote your boule,Spin past it,Jack on the mark`
- `every session: diagram true | why true | tip true` (all 20)
- `sizes: 30 boules every session but Precision card 20, Sudden death 8 | true`

**tests/app-practice-logger.js:**

- `spin: rounds 10 | order left,right,left,right… true | d 6,6,7,7,8,8,6,6,7,7 | left 15 right 15`
- `spin round: buttons Within 30 cm,Short,Long | call Spin past it from the left at 6 m`
- `insight spin: From the left: 8 of 15 passed. From the right: 11 of 15 passed.`

**tests/app-practice-chart.js:**

- `pointing counts spin: true | versatility set-ups include spin: true`

Plus `errs []` in each.

## Notes for the builder

- Look at the screenshots of the guide and a left and a right round at 390 px in light and dark.

## Open questions

None.
