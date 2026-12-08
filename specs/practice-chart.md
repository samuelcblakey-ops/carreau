# My game: the player chart, with what each area means and what to practise next

- **Status:** ready to build (Sam, 8 Dec 2026: "it's important we provide that info for the user so they can work on it"; 16:18: add a "national player" overlay at about 85 in a different colour; 16:54: make it three levels: National champion 85, Regional champion 70, Top club player 60)
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: the My game hub (`practiceBoxHtml` linked view), new chart functions (`prAreas`, `prChartSvg`, `prNextUp`, `prRecentHtml`, …), a read-only summary view for a saved session (reusing the logger's summary), their `data-act` handlers and styles
  - src/web-boot.js: `S.practice.sessions()` (the linked player's sessions, live)
  - tests/app-practice-chart.js (new), tests/web-practice-chart.js (new), tests/run.js
- **Depends on:** specs/practice-logger.md merged first (sessions are saved in its shape)

## Why

The chart is why players will come back: it shows their game as a shape, what each part means, how it's changing, and which session to do next. Every area must explain itself in plain words, so a player can work on it without a coach. Plan: claude/practice-profile-plan.md in the project.

## What changes

The hub (#practice, linked) becomes, top to bottom:

1. "Hello, {x}"
2. The **Carry on** card, if a run is unfinished (specs/practice-logger.md)
3. **Your player chart**
4. **Next up**
5. **The 30** (only once one is saved)
6. The practice library (as now)
7. **Recent sessions**
8. "Not you? Use a different code"

Phone first, 390 px with no sideways scroll, controls 44 px or more, full-contrast text.

### 3. Your player chart

- An eight-sided radar (the octagon), one spoke per area, in this order clockwise from the top: **Pointing, Shooting, Carreau, Range, Versatility, Consistency, Pressure, Tactics**. Rings at 25, 50, 75 and 100.
- **Now:** a filled shape in the site's accent colour (about 25 % opacity fill, solid 2 px outline).
- **4 weeks ago:** a dashed grey outline, drawn only when there's enough data for at least 3 areas then.
- **Three level lines** (Sam, 8 Dec, 16:18 and 16:54): solid outlines, 1.5 px, no fill, drawn behind the player's two shapes, the same in every area, Tactics included:
  - **Top club player** at **60**, in red (e.g. `#E24B4A`, or the site's own red if it reads well in light and dark; Sam, 16:58)
  - **Regional champion** at **70**, in blue (e.g. `#378ADD`)
  - **National champion** at **85**, in gold (the site's amber)

  They're fixed guides to what each level looks like, not anyone's data. They live in one constant, so each level and each area can be tuned later without other changes:
  `PRACTICE_LEVELS = [{ key: "club", name: "Top club player", colour, v: { pointing: 60, shooting: 60, carreau: 60, range: 60, versatility: 60, consistency: 60, pressure: 60, tactics: 60 } }, { key: "regional", name: "Regional champion", … 70 … }, { key: "national", name: "National champion", … 85 … }]`
  They show even when the player has no sessions yet, as something to aim at.
- **Legend under the chart**, one item per shape with its swatch: "Now", "4 weeks ago" (only when it's drawn), "Top club player", "Regional champion" and "National champion" (it wraps onto two rows on a phone). Each item is a toggle button (44 px tall): tapping it hides or shows that shape, with the item dimmed while hidden. All start on; the choices are remembered on the device.
- Each spoke's label shows the area's name and its number, e.g. "Pointing 72".
- **An area without enough data** sits at the centre, with a dotted spoke and its label muted: "Range —".
- Under the chart, small: "From your last 60 days of practice. Tap an area to see what it means." and, under that, "The coloured lines are guides: about 60 in each area for a top club player, 70 for a regional champion and 85 for a national champion."
- **No sessions yet:** the empty octagon with labels, then "Your chart fills in as you practise. The 30 fills in most of it in one go." and a **Start The 30** button (to its guide).

**The areas list**, straight under the chart (this is also how screen readers get the chart): one row per area, with the name, a thin bar (0–100) with three small ticks in the levels' colours at 60, 70 and 85, the number (or "—"), the change since 4 weeks ago when both exist ("+6" in the accent colour, "−4" muted, nothing for 0), and a chevron. Tapping a row (or that area's label on the chart) opens it in place:

- **What it measures:** the area's line below
- **How it's worked out:** the area's line below
- **Yours:** "{n} now, {n} 4 weeks ago" (or just "{n} now"), or for a faded area "Needs {n} more boules." (Carreau: "Needs {n} more hits.")
- **Levels:** "Top club player 60 · Regional champion 70 · National champion 85" (each name in its colour's swatch), then, unless the area is faded or Tactics:
  - below 85: "Next: {x}, {n} to go." for the lowest level above the player's number (e.g. Shooting 58 → "Next: Top club player, 2 to go."; Pressure 66 → "Next: Regional champion, 4 to go."; Pointing 72 → "Next: National champion, 13 to go.")
  - 85 or more: "You're at national champion level here."
- **To work on it:** one button per session in its list, opening that session's guide
- Only one area is open at a time; tapping it again closes it.

| Area | What it measures | How it's worked out | To work on it |
|---|---|---|---|
| Pointing | How close your pointed boules finish to the jack, from 6 to 8 m. | Every pointed boule at 6–8 m scores 5 within 10 cm, 3 within 30 cm and 1 within 50 cm. This is your average as a percentage, with each distance counting the same. | Pointing ladder, Three ways in |
| Shooting | How often you hit the boule you shoot at, from 6 to 8 m. | The share of your shots at a lone boule that hit it, a hit or a carreau. Each distance counts the same. | Shooting ladder, Precision card |
| Carreau | When you hit, how often your boule stays on the spot. | Carreaux as a share of all your hits. | Carreau hunt, Shooting ladder |
| Range | How well you play at 9 and 10 m. | Your average score for every boule at 9 or 10 m, pointing and shooting, as a percentage. | Pointing ladder, Shooting ladder |
| Versatility | How you cope when the shot isn't simple. | Your average in awkward set-ups: past a blocker, different throws, placing in front, shooting the jack, the middle of three boules and precision workshops 2 to 5. Each set-up counts the same. | Past a blocker, Three ways in, Placing in front, Shoot the jack |
| Consistency | How rarely you throw a boule that's no use. | The share of your boules that score anything at all. Pressure boules aren't counted. | The 30 |
| Pressure | Whether your game holds up when one boule decides it. | Your pressure boules compared with your normal boules at the same distances. 100 means no drop at all. | Sudden death |
| Tactics | Your decisions in match situations. | From the tactics quiz, coming soon. | (none yet: "Coming soon") |

### 4. Next up

One card with a suggestion and a button that opens the session's guide:

1. No sessions: "Start with The 30. It fills in most of your chart in one go." → The 30
2. Otherwise, the first area without enough data, in the order Pointing, Shooting, Range, Versatility, Carreau, Consistency, Pressure (never Tactics): "Your {x} needs more boules. Try {x}." → that area's first session
3. Otherwise, the lowest area (ties in that same order): "Your lowest area is {x} ({n}). Try {x}." → the first session in its list not played in the last 7 days, or its first session
4. Under it, small, when The 30 has been played but not in the last 14 days: "Time for a check-up? Your last The 30 was {n} days ago."

### 5. The 30

Once at least one The 30 is saved: "Last time: {n} / 150", "Best: {n}", and, with 2 or more, a small line chart of the last 10 totals (oldest left, no axes, the last point marked).

### 7. Recent sessions

- The 10 newest: date (e.g. "Tue 8 Dec"), session name, "{n}/{n}". **Show more** adds 10 more.
- Tapping one opens its summary, read-only, at `#practice.s.<sid>`: the same layout as the logger's summary (total, rounds, insights) with "‹ Back to My game" and **Delete this session** (confirmed inline as in the logger). No save status, no Do it again.
- None yet: the section isn't shown.

## How the numbers are worked out

Every boule takes its round's `k`, `d`, `sit`, `tech` and `p` (specs/practice-logger.md). Sessions count when they were saved (`at`) within the 60 days before the date the chart is for (today, or 28 days ago for the outline). Each boule is weighted by its session's age: w = 0.5 ^ (age in days / 30).

| Area | Boules counted (never pressure, except Pressure) | Value (0–100, rounded) | Enough data |
|---|---|---|---|
| Pointing | `k` point, `sit` open, blocker or technique, `d` 6–8 | For each distance with boules: Σw·s ÷ Σw. Then the mean of those distances, ÷ 5 × 100. | 15 boules |
| Shooting | `k` shoot, `sit` lone or A1, `d` 6–8 | For each distance: Σw·[s ≥ 3] ÷ Σw. The mean over distances × 100. | 12 boules |
| Carreau | `k` shoot, `sit` lone, between or A1, s ≥ 3 | Σw·[s = 5] ÷ Σw × 100 | 8 hits |
| Range | `k` point or shoot, `d` 9 or 10 | Σw·s ÷ Σw ÷ 5 × 100 | 9 boules |
| Versatility | `sit` blocker, technique, front, jack, between, A2, A3, A4, A5 | For each `sit` with boules: Σw·s ÷ Σw. The mean over set-ups, ÷ 5 × 100. | 9 boules |
| Consistency | every boule | Σw·[s > 0] ÷ Σw × 100 | 15 boules |
| Pressure | pressure boules (`p` true) | For each, its baseline = the weighted average s of non-pressure boules of the same `k` at the same `d` (`sit` open for point, lone or A1 for shoot); if none, at d ± 1; if still none, the boule is skipped. Value = min(100, Σw·s ÷ Σw·baseline × 100). | 6 counted pressure boules |
| Tactics | none yet | — | never (shows "—") |

A faded area's "Needs {n} more" is its minimum minus what it has.

## Not changing

- The logger, the guides and the library.
- What's saved and the rules (sessions are already readable by their player).
- No sharing, no comparison with other players, no tactics quiz (later specs).

## Data and rules

None new. The website layer listens to `players/{pid}/sessions`, newest first, at most 200 documents, while #practice is open (and stops when it closes). The chart is worked out in the browser.

## New text

- Your player chart
- Now
- 4 weeks ago
- From your last 60 days of practice. Tap an area to see what it means.
- Your chart fills in as you practise. The 30 fills in most of it in one go.
- Start The 30
- What it measures
- How it's worked out
- Yours
- {n} now, {n} 4 weeks ago
- {n} now
- Needs {n} more boules.
- Needs {n} more hits.
- To work on it
- Coming soon
- every "What it measures" and "How it's worked out" line in the table above
- Top club player
- Regional champion
- National champion
- The coloured lines are guides: about 60 in each area for a top club player, 70 for a regional champion and 85 for a national champion.
- Levels
- Next: {x}, {n} to go.
- You're at national champion level here.
- Next up
- Start with The 30. It fills in most of your chart in one go.
- Your {x} needs more boules. Try {x}.
- Your lowest area is {x} ({n}). Try {x}.
- Time for a check-up? Your last The 30 was {n} days ago.
- Last time: {n} / 150
- Best: {n}
- Recent sessions
- Show more
- ‹ Back to My game

## Acceptance checks

**tests/app-practice-chart.js** (from disk) with a fake linked device whose `sessions()` returns made-up saved sessions (the logger's shape, with `at` as a date) for each case:

- `empty: chart grid true | shape false | Start The 30 true | next The 30`
- `pointing: 6 m avg 5, 8 m avg 1 → 60` (equal weight per distance: 15 boules at 6 m scoring 5 and 3 at 8 m scoring 1 give 60, not 87)
- `weighting: 30-day-old session counts half true`
- `outside 60 days: ignored true`
- `shooting: 9 of 12 hit → 75`
- `carreau: 3 of 8 hits → 38`
- `range: true | pressure boules excluded true`
- `versatility: blocker 4.0, jack 2.0 → 60`
- `consistency: 13 of 15 → 87`
- `pressure: capped 100 | skipped without baseline true`
- `faded: Range — | Needs 4 more boules.`
- `4 weeks ago: outline true` (enough old data) `| outline false` (too little)
- `levels: club 60 true | regional 70 true | national 85 true | colours 3 | empty chart outlines 3`
- `legend: Now,4 weeks ago,Top club player,Regional champion,National champion | hide regional: outline false | after reload: outline false`
- `bar ticks: 8 rows × 60,70,85`
- `area open: What it measures,How it's worked out,Yours,Levels,To work on it | buttons Pointing ladder,Three ways in`
- `next level: Next: Top club player, 2 to go.` (Shooting 58) `| Next: Regional champion, 4 to go.` (Pressure 66) `| Next: National champion, 13 to go.` (Pointing 72) `| You're at national champion level here.` (Consistency 88)
- `change: +6`
- `next up faded: Your Range needs more boules. Try Pointing ladder.`
- `next up lowest: Your lowest area is Carreau (38). Try Carreau hunt.`
- `check-up nudge: 16 days true`
- `the30: Last time: 112 / 150 | Best: 118 | sparkline points 4`
- `recent: rows 10 | show more 13`
- `saved summary: hash #practice.s.<sid> | read only true | delete true`
- `screen reader: areas list 8 rows | chart aria-label true`
- `phone 390: no sideways scroll true | rows 44px true`
- `errs []`

**tests/web-practice-chart.js** (emulators): a linked device saves a session through the logger's `S.practice.save`, then:

- `chart after save: Pointing value true | recent 1`
- `after reload: recent 1`
- `delete from summary: recent 0`
- `errs []`

Look at the screenshots of the hub with a full chart, with a half-faded chart, with no sessions, and with an area open, at 390 px in light and dark, and once on desktop.

## Notes for the builder

- Put the maths in one pure function, `prAreas(sessions, at)`, returning `{ key, value | null, n, need }` per area, so the tests can call it directly. Call it twice: for now and for 28 days ago.
- Draw the radar as an inline SVG with `role="img"` and an `aria-label` listing every area and its number.
- Labels must not collide at 390 px: shorten to the name above the number on two lines if needed.
- Use the site's accent colour for "Now" so it follows the theme in light and dark.
- Stop listening to sessions when the player leaves #practice.

## Open questions

None.
