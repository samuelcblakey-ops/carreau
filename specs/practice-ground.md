# My game: "Ground" (Easy, Medium, Hard) instead of "Surface", and harder ground counts a little more

- **Status:** ready to build (Sam, 9 Dec 2026, 13:49: after a Shooting ladder, change Hard / Gravel / Loose to how the ground plays: "flat (can drop short), Tough (boule to boule only)"; 13:52: "lets rename it with 1, also make the answer count, so the harder option provide slightly more weighting on the score. maybe 3 options, hard medium easy with the context of the two i provided")
- **Size:** one pull request (the rules change, the question and the weighting go together).
- **Touches:**
  - src/carreau.html: `prBeforeHtml` (the question), the run and `prDoc` (what's saved), `prSummaryHtml`, `prRecentHtml`, `prAreas` and the area details (`prAreasListHtml`), `prInsights` (Three ways to shoot), a new `PRACTICE_GROUND` constant, translations
  - firestore.rules: the `players/{pid}/sessions/{sid}` create rule (**deployed on merge**)
  - tests/app-practice-logger.js, tests/app-practice-chart.js, tests/web-practice-sessions.js (or tests/web-my-game.js, wherever sessions are saved), tests/run.js
- **Depends on:** nothing queued (specs/start-my-game.md is separate).

## Why

Before every session the app asks "Surface: Hard / Gravel / Loose", remembers the answer and saves it, but nothing ever uses it, and the options say what the ground is made of rather than how it plays. What matters to a player is whether they can roll the boule or drop a shot short. Sam wants the question to say that, and to count: a harder ground should give slightly more weight on the chart, so practising on a tough piste isn't punished.

## What changes

### 1. The question: "Ground"

On **Before you start**, the "Surface" section becomes **Ground**, with three options stacked full width (each at least 56 px tall: the name in bold, the line under it). The line depends on the session:

| | Shooting sessions | Pointing sessions | Mixed sessions |
|---|---|---|---|
| **Easy** | Flat: you can drop short | Flat: you can roll it | Flat: roll it or drop short |
| **Medium** | Some stones: dropping short is a gamble | Some stones: rolling is a gamble | Some stones: rolling or dropping short is a gamble |
| **Hard** | Tough: boule to boule only | Tough: you have to lob | Tough: lob it, or hit boule to boule |

- **Shooting sessions:** every round shoots (`k: "shoot"` or the precision card): Shooting ladder, Precision card, Carreau hunt, Shoot the jack, Three ways to shoot, Up and down: shooting.
- **Pointing sessions:** no round shoots: every Pointing-group session (Jack on the mark included), Up and down.
- **Mixed:** everything else: The 30, Point and shoot, Sudden death.
- The last choice is remembered on the device (a new key, `carreau-pr-ground`) and ticked next time. The old `carreau-pr-surface` key is ignored.
- **A choice is needed:** with nothing ticked (the first time), Let's go shows "Pick the ground first." under the options and does nothing else.

### 2. What's saved

- The session doc gets a new field **`ground`**: `"easy"`, `"medium"` or `"hard"`. New docs still write `surface: ""`, so the old rule on `surface` keeps passing.
- Sessions saved before this have no `ground`: they count as Easy for the weighting (×1.00) and are left out of the ground split (section 4).
- An unfinished run started before this change (with only `surface`) asks for the ground when it's carried on.

### 3. Harder ground counts a little more on the chart

One constant, so it can be tuned later:

```js
const PRACTICE_GROUND = { easy: 1.00, medium: 1.05, hard: 1.10 };
```

In `prAreas`, a **pass** counts as the session's ground factor instead of 1, and every area value is **capped at 100**:

- **Pointing, Shooting, Range, Versatility:** each passing boule counts ×factor. (60% of boules passed on Hard ground shows as 66.)
- **Carreau:** each carreau counts ×factor (out of the hits, as now).
- **Consistency:** each good round counts ×factor.
- **Pressure:** unchanged. It compares pressure boules with normal boules, which are mostly on the same ground, so a factor would cancel out.
- Fails count 0 on any ground. The minimums, "rough" / "solid" stages, level lines and 60-day weighting are unchanged and still count boules, not weighted passes.

The **session score stays a plain count** ("21 of 30 passed"), so The 30's trend and the summary headline stay like for like.

### 4. Where the ground shows

- **Summary:** under the headline, "Easy ground", "Medium ground: your passes count 5% more on your chart." or "Hard ground: your passes count 10% more on your chart." (the percentages from `PRACTICE_GROUND`).
- **Recent sessions** on the hub: a small plain tag after the score: Easy, Medium or Hard (nothing for older sessions).
- **Area details** (an open area on the chart): once there's data on at least two grounds, with at least 6 boules each, one line: "By ground: Easy 72% · Medium 65% · Hard 58%" (raw pass rates, no factor, only the grounds with data). Not for Pressure or Tactics.
- **Three ways to shoot:** its insight names the ground: "On hard ground, your best shot today: direct." (and "On easy ground…", "On medium ground…").

### 5. The rules (firestore.rules, sessions create)

- `keys().hasOnly([... , 'ground'])`: add `'ground'` to the list.
- `request.resource.data.get('ground', '') in ['', 'easy', 'medium', 'hard']`.
- The `surface` line stays as it is.

## Not changing

- The sessions, their rounds and pass rules; the Precision card's official scoring (its score stays out of 100; its passes on the chart get the factor like any other).
- Pressure, the level lines, the stages, Next up.
- Old sessions: never rewritten.

## Data and rules

- New field `ground` on `players/{pid}/sessions/{sid}`.
- Rules change as in section 5, live on merge. Cover it in the web test: a session with `ground: "hard"` saves; with `ground: "swamp"` it's refused; without `ground` (an old client) it still saves.

## New text

- Ground
- Easy
- Medium
- Hard
- The nine lines in the table in section 1
- Pick the ground first.
- Easy ground
- Medium ground: your passes count {n}% more on your chart.
- Hard ground: your passes count {n}% more on your chart.
- By ground: {x}
- On easy ground, your best shot today: {x}.
- On medium ground, your best shot today: {x}.
- On hard ground, your best shot today: {x}.

Drop "Surface", "Hard" as a surface, "Gravel" and "Loose" if nothing else uses them (check first: "Hard" is now reused as the ground name). Use each country's pétanque words for flat, stony and tough ground (French: terrain roulant / terrain caillouteux / terrain difficile, "tirer au fer").

## Acceptance checks

**tests/app-practice-logger.js:**

- `before shoot-ladder: Ground | Easy Flat: you can drop short | Medium Some stones: dropping short is a gamble | Hard Tough: boule to boule only`
- `before point-ladder: Hard Tough: you have to lob | before the30: Hard Tough: lob it, or hit boule to boule`
- `no ground: let's go blocked true | Pick the ground first.`
- `remembered: hard ticked after reload true`
- `saved doc: ground hard | surface "" | keys sc,v,start,at,surface,ground,total,max,rounds`
- `summary hard: Hard ground: your passes count 10% more on your chart. | headline 21 of 30 passed`
- `insight shoot-ways hard: On hard ground, your best shot today: direct.`
- `phone 390: ground options fit true`, screenshot `practice-ground-light.png`, `practice-ground-dark.png`

**tests/app-practice-chart.js:**

- `ground factor: easy 60 | medium 63 | hard 66` (the same 60% passes on each ground)
- `cap: hard 95% passes → 100`
- `old session (no ground): factor 1 | in split false`
- `pressure unchanged by ground: true`
- `split: By ground: Easy 72% · Hard 58%` (two grounds with data) `| one ground: no split line`
- `recent: tag Hard | old session no tag`

**tests/web-practice-sessions.js** (rules): `ground hard: saved | ground swamp: denied | no ground: saved`

Plus `errs []` in each.

## Notes for the builder

- Work out a session's kind (shooting / pointing / mixed) from its rounds once, next to `prMakeRounds`, so the question and any later use agree.
- Keep `PRACTICE_GROUND` next to `PRACTICE_LEVELS` and `PRACTICE_STAGES`.
- Look at Before you start for a shooting, a pointing and a mixed session, the summary and an open area with the split, at 390 px in light and dark.

## Open questions

None.
