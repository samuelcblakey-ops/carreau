# My game: Jack on the mark, a jack-throwing session

- **Status:** ready to build (Sam, 8 Dec 2026, 17:10: "let's build more practice scenarios"; 17:45: every session 30, 10 ends of 3)
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `PR_SESSIONS` (one new session), `prDiagram` (one new kind), the hub card and guide (a session that isn't on the chart), the logger (`throw` rounds on the target view, calls, short calls, insights), `prAreas` (leaves `throw` boules out)
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-chart.js, tests/run.js
- **Depends on:** specs/practice-game-like.md merged first (uses the `mix` entry from specs/practice-pointing-more.md; all of them change `PR_SESSIONS` and the logger)

## Why

The team that wins a mène throws the jack, and putting it at a distance that suits you, or doesn't suit them, is an easy advantage. Most players never practise it. This session does, with the target the player already knows, centred on a mark instead of the jack.

## What changes

### 1. `jack-mark` · Jack on the mark

In the **Pointing** group, last.

- line: Throw the jack to the distance the app calls.
- trains: none on the chart (see below) · 30 throws · about 20 min · diagram `throw`
- why: The team that wins the mène throws the jack. Putting it at the length that suits you, or that the other team doesn't like, is an easy advantage, and hardly anyone practises it.
- setup:
  1. Mark 6, 7, 8, 9 and 10 m from your circle.
  2. The app calls a distance for each round of 3 throws.
  3. Throw the jack from the circle, then walk up and tap where it stopped, compared with the mark. With 3 jacks you can throw all three, then walk up.
- kit: 1 to 3 jacks · A tape measure · Chalk or markers for the distances
- score: Tap where the jack stopped. Within 10 cm of the mark scores 5, within 30 cm 3, within 50 cm 1, further 0.
- tip: Throw the jack the way you point: same stance, same swing. Only the weight changes. In a game it has to stop between 6 and 10 m, so don't aim for the very edges.
- rounds: `{ mix: 10, n: 3, k: "throw", ds: [6, 7, 8, 9, 10] }` (each distance twice, shuffled, never the same twice in a row; the `mix` entry from specs/practice-pointing-more.md, with `sit: "mark"` for `throw`)

### 2. A session that isn't on the chart

Jack throwing isn't one of the eight areas, so this session has `trains: []`, `also: []` and a new field `side: "Jack throwing"`.

- **Hub card:** one chip, "Jack throwing", in the plain (not accent) style; meta "30 throws · about 20 min".
- **Guide, What it trains:** the same chip, then "Jack throwing isn't on your player chart. Your summary shows how you did." No "Also counts towards".
- **Guide meta line:** "30 throws · about 20 min".
- Any other session's meta stays "{n} boules · about {n} min".

### 3. Logging a throw

- **Call:** "Throw the jack to {n} m". **Summary row:** "Jack · {n} m".
- **Instruction line:** "Throw the jack, then walk up and tap where it stopped, around the mark."
- **The target view** for a `throw` round is the pointing view with the **mark** in the middle instead of the jack: a small chalk cross (✕), the same rings at 10, 30 and 50 cm, "Long" and "Short" at the edges as now, and the same quick buttons (10 cm, 30 cm, 50 cm, Further). Scoring and saved positions are exactly as for a pointed boule, measured from the mark.
- **Insights** (at most three, in this order, each only when its data is there):
  1. Direction, with the logger's usual thresholds, worded for the jack: "Most of your jacks finished short ({n} of {n})." (or long, left, right)
  2. Distance: the existing "Best at {n} m, hardest at {n} m."
  3. "Within 30 cm of the mark: {n} of {n}."

### 4. The player chart

- `prAreas` leaves out every boule with `k: "throw"`, from every area, Consistency included, and from the Pressure baseline. Range ("`k` point or shoot") already does.
- **Recent sessions** list it like any other session ("Jack on the mark", "{n}/150"), and its saved summary opens as usual.
- **Next up** never suggests it (it's in no area's "To work on it" list).

### 5. Diagram

| kind | Shows |
|---|---|
| `throw` | circle, tick marks 6–10 m, a small chalk cross on the 8 m mark with a jack just short of it, and a dotted arc from the circle to the jack |

### 6. The hub

The Pointing group now has 9 cards; the hub 19.

## Not changing

- The other sessions and areas. Jack throwing isn't added to the radar.
- The target's scale, rings and quick buttons.
- What's saved and the rules: rounds are saved as now; `k: "throw"` and `sit: "mark"` are new values.

## Data and rules

None. Saved as any other session (`sc: "jack-mark"`, 10 rounds of 3 throws, max 150).

## New text

Every string in section 1 (name, line, why, set-up steps, kit items, score, tip), plus:

- Jack throwing
- Jack throwing isn't on your player chart. Your summary shows how you did.
- {n} throws · about {n} min
- Throw the jack to {n} m
- Jack · {n} m
- Throw the jack, then walk up and tap where it stopped, around the mark.
- Most of your jacks finished short ({n} of {n}).
- Most of your jacks finished long ({n} of {n}).
- Most of your jacks finished left ({n} of {n}).
- Most of your jacks finished right ({n} of {n}).
- Within 30 cm of the mark: {n} of {n}.

## Acceptance checks

**tests/app-practice-library.js:**

- `hub: … | cards 19`
- `card jack-mark: chips Jack throwing | plain true | meta 30 throws · about 20 min`
- `guide jack-mark: Jack throwing isn't on your player chart. | also false`
- `every session: diagram true | why true | tip true` (all 19)
- `sizes: 30 boules every session but Precision card 20, Sudden death 8 | true` (Jack on the mark's 30 throws count as 30)

**tests/app-practice-logger.js:**

- `jack-mark: rounds 10 | each distance twice true | twice in a row false | call Throw the jack to`
- `throw view: mark true | jack false | rings 3`
- `throw: tap at 8 cm long: score 5 | y 8`
- `insight jack-mark: Most of your jacks finished long (15 of 22). | Within 30 cm of the mark: 18 of 30.`

**tests/app-practice-chart.js:**

- `throw boules counted: 0` (a made-up Jack on the mark session changes no area, Consistency included)
- `recent: Jack on the mark | 96/150`
- `next up never jack-mark: true`

Plus `errs []` in each.

## Notes for the builder

- Draw the mark where the jack would be; everything else on the target view is shared with pointing, so a `throw` round only swaps the centre picture and the wording.
- Look at the screenshots of the hub card (plain chip), the guide, a throw round and the summary at 390 px in light and dark.

## Open questions

None.
