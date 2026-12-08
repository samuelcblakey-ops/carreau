# My game: Drag the jack back, an advanced session with wider scoring

- **Status:** ready to build (Sam, 8 Dec 2026, 18:54: "add one that's a jack drag back to bring a boule in, this is a very advanced one which scoring needs to be weighted accordingly"; 18:58: your boule 1 m behind on the line, and wider scoring rings)
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `PR_SESSIONS` (one new session and a `level` field), the hub card and guide (an Advanced tag), `prDiagram` (one new kind), the logger (the target view for `drag` rounds, centred on the player's boule with wider rings, calls, short calls, insights), `prAreas` and the chart's Versatility text and "To work on it" list
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-chart.js, tests/run.js
- **Depends on:** specs/practice-spin.md merged first (all the practice specs change `PR_SESSIONS`, the logger and `prAreas`; this one goes last in the queue)

## Why

When your boule is behind the jack and theirs is closer in front, moving the jack back onto yours can turn a mène round with one throw. It's one of the hardest shots in the game: the jack has to be hit fairly full, with just enough weight to carry it a metre and no further. On the usual 10, 30 and 50 cm rings almost every boule would score 0 and the session would only pull a player's Versatility down, so it's scored on wider rings to match how hard it is.

## What changes

One new session in the **Pointing** group, after Spin past it (before Jack on the mark), marked **Advanced**.

### 1. `drag-back` · Drag the jack back

- line: Carry the jack back onto your boule behind it.
- level: `advanced`
- trains: versatility · also: consistency · 30 boules · about 35 min · diagram `drag` (6–8)
- why: When your boule is behind the jack and theirs is closer in front, moving the jack back onto yours (déplacer le but) can win the mène with one throw. It's one of the hardest shots in the game, so it's scored on wider rings than the other sessions.
- setup:
  1. Mark 6, 7 and 8 m from your circle, and chalk round the jack's spot so you can put it back.
  2. Put the jack on the 6 m mark and one of your boules 1 m behind it, on your line.
  3. Play into the jack and carry it back to your boule, pointing or with a gentle shot, whichever you prefer.
  4. Put the jack and your boule back after each boule. Play 3 boules at each distance, going through 6, 7 and 8 m three times, then a last round at 7 m.
- kit: 4 boules (3 to throw, 1 behind the jack) · A jack · A tape measure · Chalk or markers for the distances
- score: After each boule, tap where the jack finished, compared with your boule behind it. Within 20 cm of your boule scores 5, within 50 cm 3, within 80 cm 1, further 0. If you missed the jack, tap Further.
- tip: Hit the jack fairly full: a thin touch sends it off to the side. Judge your weight for a metre past the jack, not for the jack itself.
- rounds: `{ k: "point", d, sit: "drag", n: 3 }` for d = 6, 7, 8, 6, 7, 8, 6, 7, 8, 7

### 2. The Advanced tag

A new optional field on a session, `level: "advanced"`:

- **Hub card:** a small plain tag "Advanced" after the name (same style as a plain chip).
- **Guide:** the same tag next to the heading, and under "How to score" one line: "Scored on wider rings than the other sessions, because it's an advanced shot."
- Every other session has no `level` and shows nothing new.

### 3. Logging a drag-back boule

- **Instruction line:** "After each boule, tap where the jack finished, then put the jack and your boule back."
- **The target view** for a `drag` round is centred on **the player's boule behind the jack** (drawn in the middle, outlined in the accent colour as on the promote view, `pr-dg-mine`), not on the jack:
  - rings at **20, 50 and 80 cm** round it, with small labels
  - the jack's starting spot drawn as a faint jack at (0, −100): 1 m short of the player's boule, at the bottom edge of the view
  - "Long" and "Short" at the edges as now
  - quick buttons **20 cm**, **50 cm**, **80 cm**, **Further** (5, 3, 1, 0, no position)
- **Tap where the jack finished.** Score from the tap's distance to the player's boule: within 20 cm 5, within 50 cm 3, within 80 cm 1, further 0. A missed jack is still 1 m away, so it scores 0 wherever it's tapped.
- Positions are saved as for any round, in whole cm, but measured **from the player's boule** for `drag` rounds (x left/right, y long/short).
- **Call:** "Drag the jack back to your boule at {n} m". **Summary row:** "Drag back · {n} m".

### 4. Insights

- `drag` rounds are left out of the existing Direction insight ("Most of your boules finished short…"), since their positions are the jack's, not the boule's.
- New, after Distance, for a session with `drag` rounds:
  - "Jack within 50 cm of your boule: {n} of {n}." (scoring 3 or 5)
  - With at least 6 tapped jacks further than 20 cm from the player's boule: "Short of your boule {n} times, past it {n} times." (y < 0 short, y > 0 past), which tells the player whether to add or take off weight.

### 5. The player chart

In `prAreas`:

- **Versatility:** add `drag` to its set-ups. Its scores are already on the wider rings, so its average sits alongside the others without dragging Versatility down. Each set-up still counts the same.
- **Pointing:** not `drag` (what's tapped is the jack, not a boule pointed at it).
- **Consistency:** counts as any boule (a jack carried within 80 cm scores something).
- Pressure baseline: not `drag`.

In the areas list:

- Versatility, **How it's worked out**, becomes: "Your average in awkward set-ups: past a blocker, spinning past a boule, beating their boule, different throws, placing in front or behind, promoting your boule, dragging the jack back, different ways of shooting, shooting the jack, the middle of three boules and precision workshops 2 to 5. Each set-up counts the same."
- **To work on it**, Versatility: add Drag the jack back at the end of the list.

(If another spec has reworded these by the time this is built, keep its wording and add dragging the jack back and Drag the jack back in the same places.)

### 6. Diagram

| kind | Shows |
|---|---|
| `drag` | circle, tick marks 6–8 m, on 6 m the jack and, a little past it on the line, the player's boule (accent outline), with a small dotted arrow from the jack to that boule; faint pairs on 7 and 8 m |

### 7. The hub

The Pointing group now has 11 cards; the hub 21.

## Not changing

- The other sessions and their scoring: the wider rings are for `drag` rounds only.
- The target's scale and the quick buttons for every other round.
- What's saved and the rules: `sit: "drag"` is a new value; its `x`/`y` are measured from the player's boule.

## Data and rules

None. 10 rounds of 3, max 150, inside the rules' limits.

## New text

Every string in section 1 (name, line, why, set-up steps, kit items, score, tip), plus:

- Advanced
- Scored on wider rings than the other sessions, because it's an advanced shot.
- After each boule, tap where the jack finished, then put the jack and your boule back.
- 20 cm
- 80 cm
- Drag the jack back to your boule at {n} m
- Drag back · {n} m
- Jack within 50 cm of your boule: {n} of {n}.
- Short of your boule {n} times, past it {n} times.
- the new Versatility "How it's worked out" text

("50 cm" and "Further" already exist.) Keep "(déplacer le but)" in brackets in every language, and use each country's term for moving the jack.

## Acceptance checks

**tests/app-practice-library.js:**

- `hub: … | cards 21`
- `pointing group: …,Spin past it,Drag the jack back,Jack on the mark`
- `card drag-back: tag Advanced | meta 30 boules · about 35 min`
- `advanced tags: 1` (only Drag the jack back)
- `guide drag-back: wider rings line true`
- `every session: diagram true | why true | tip true` (all 21)
- `sizes: 30 boules every session but Precision card 20, Sudden death 8 | true`

**tests/app-practice-logger.js:**

- `drag view: centre your boule true | jack start at 0,-100 true | rings 20,50,80 | quick 20 cm,50 cm,80 cm,Further`
- `drag: tap at 15 cm 5 | tap at 45 cm 3 | tap at 70 cm 1 | tap at 90 cm 0`
- `drag: call Drag the jack back to your boule at 6 m | summary row Drag back · 6 m`
- `insight drag: Jack within 50 cm of your boule: 9 of 30. | Short of your boule 12 times, past it 5 times.`
- `direction insight ignores drag: true`
- `phone 390: target fits true` (the drag view)

**tests/app-practice-chart.js:**

- `versatility set-ups include drag: true | pointing counts drag: false`
- `drag scores on wider rings feed versatility: true` (a made-up session of drag boules scoring 3 on average gives that set-up 60)

Plus `errs []` in each.

## Notes for the builder

- The drag view is the pointing target with a different centre picture, ring sizes and quick-button labels. Keep the cm scale the same, so the 80 cm ring and the jack's start at 100 cm fit inside the view at 390 px.
- Look at the screenshots of the hub card (Advanced tag), the guide and a drag round at 390 px in light and dark.

## Open questions

None.
