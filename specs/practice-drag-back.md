# My game: Drag the jack back, an advanced session with a wider pass line

- **Status:** ready to build (Sam, 8 Dec 2026, 18:54: "add one that's a jack drag back to bring a boule in, this is a very advanced one which scoring needs to be weighted accordingly"; 18:58: your boule 1 m behind on the line, scored more generously; 21:45: rewritten for pass/fail scoring, where the weighting is a wider pass line)
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: `PR_SESSIONS` (one new session and a `level` field), the hub card and guide (an Advanced tag), `prDiagram` (one new kind), the logger's round rules (a `drag` row with its own pass line), calls, short calls, `prAreas` and the chart's Versatility text and "To work on it" list
  - tests/app-practice-library.js, tests/app-practice-logger.js, tests/app-practice-chart.js, tests/run.js
- **Depends on:** specs/practice-spin.md merged first (and so specs/practice-pass-fail.md; all the practice specs change `PR_SESSIONS`, the logger and `prAreas`; this one goes last)

## Why

When your boule is behind the jack and theirs is closer in front, moving the jack back onto yours can turn a mène round with one throw. It's one of the hardest shots in the game: the jack has to be hit fairly full, with just enough weight to carry it a metre and no further. With the usual 30 cm pass line almost every boule would fail and the session would only pull a player's Versatility down, so it gets a wider pass line, 50 cm, to match how hard it is.

## What changes

One new session in the **Pointing** group, after Spin past it (before Jack on the mark), marked **Advanced**.

### 1. `drag-back` · Drag the jack back

- line: Carry the jack back onto your boule behind it.
- level: `advanced`
- trains: versatility · also: consistency · 30 boules · about 35 min · diagram `drag` (6–8)
- why: When your boule is behind the jack and theirs is closer in front, moving the jack back onto yours (déplacer le but) can win the mène with one throw. It's one of the hardest shots in the game, so its pass line is wider than the other sessions'.
- setup:
  1. Mark 6, 7 and 8 m from your circle, and chalk round the jack's spot so you can put it back.
  2. Put the jack on the 6 m mark and one of your boules 1 m behind it, on your line.
  3. Play into the jack and carry it back to your boule, pointing or with a gentle shot, whichever you prefer.
  4. Put the jack and your boule back after each boule. Play 3 boules at each distance, going through 6, 7 and 8 m three times, then a last round at 7 m.
- kit: 4 boules (3 to throw, 1 behind the jack) · A jack · A tape measure · Chalk or markers for the distances
- score: After each boule, look at where the jack stopped. Within 50 cm of your boule is a pass. Short if it didn't get there (or you missed it), Long if it ran past your boule.
- tip: Hit the jack fairly full: a thin touch sends it off to the side. Judge your weight for a metre past the jack, not for the jack itself.
- rounds: `{ k: "point", d, sit: "drag", n: 3 }` for d = 6, 7, 8, 6, 7, 8, 6, 7, 8, 7

### 2. The Advanced tag

A new optional field on a session, `level: "advanced"`:

- **Hub card:** a small plain tag "Advanced" after the name (same style as a plain chip).
- **Guide:** the same tag next to the heading, and under "How to score" one line: "Its pass line is wider than the other sessions' (50 cm, not 30), because it's an advanced shot."
- Every other session has no `level` and shows nothing new.

### 3. Logging a drag-back boule

Add a `drag` row to the round rules from specs/practice-pass-fail.md:

| Round | Buttons | Pass means |
|---|---|---|
| `point` / `drag` | **Within 50 cm** ✓ (small: "of your boule") · **Short** · **Long** | the jack stopped within 50 cm of the player's boule behind it |

- **Instruction line:** "After each boule, look at where the jack stopped, then put the jack and your boule back."
- **Call:** "Drag the jack back to your boule at {n} m". **Summary row:** "Drag back · {n} m".
- The existing Direction insight covers it ("Most of your misses were short (…)."), telling the player whether to add or take off weight.

### 4. The player chart

In `prAreas`:

- **Versatility:** add `drag` to its set-ups. Its passes already use the wider line, so its pass rate sits alongside the others without dragging Versatility down. Each set-up still counts the same.
- **Pointing:** not `drag` (what's judged is the jack, not a boule pointed at it).
- **Consistency:** its rounds count like any round of 3.
- Pressure baseline: not `drag`.

In the areas list:

- Versatility, **How it's worked out**: add "dragging the jack back" to the list of set-ups, after "promoting your boule".
- **To work on it**, Versatility: add Drag the jack back at the end of the list.

(Keep whatever wording the earlier specs left; only add these.)

### 5. Diagram

| kind | Shows |
|---|---|
| `drag` | circle, tick marks 6–8 m, on 6 m the jack and, a little past it on the line, the player's boule (accent outline), with a small dotted arrow from the jack to that boule; faint pairs on 7 and 8 m |

### 6. The hub

The Pointing group now has 11 cards; the hub 21.

## Not changing

- The other sessions and their pass lines: 50 cm is for `drag` rounds only.
- What's saved and the rules: a `drag` boule is saved as `{ r }` like any pass/fail boule; `sit: "drag"` is a new value.

## Data and rules

None. 10 rounds of 3, max 30, inside the rules' limits.

## New text

Every string in section 1 (name, line, why, set-up steps, kit items, score, tip), plus:

- Advanced
- Its pass line is wider than the other sessions' (50 cm, not 30), because it's an advanced shot.
- Within 50 cm
- of your boule
- After each boule, look at where the jack stopped, then put the jack and your boule back.
- Drag the jack back to your boule at {n} m
- Drag back · {n} m
- the new Versatility "How it's worked out" text

Keep "(déplacer le but)" in brackets in every language, and use each country's term for moving the jack.

## Acceptance checks

**tests/app-practice-library.js:**

- `hub: … | cards 21`
- `pointing group: …,Spin past it,Drag the jack back,Jack on the mark`
- `card drag-back: tag Advanced | meta 30 boules · about 35 min`
- `advanced tags: 1` (only Drag the jack back)
- `guide drag-back: wider pass line true`
- `every session: diagram true | why true | tip true` (all 21)
- `sizes: 30 boules every session but Precision card 20, Sudden death 8 | true`

**tests/app-practice-logger.js:**

- `drag round: buttons Within 50 cm,Short,Long | small of your boule`
- `drag: call Drag the jack back to your boule at 6 m | summary row Drag back · 6 m · 1 of 3`
- `insight drag: Most of your misses were short (9 of 12).`

**tests/app-practice-chart.js:**

- `versatility set-ups include drag: true | pointing counts drag: false`
- `drag passes feed versatility: true` (a made-up session passing 12 of 30 drag boules gives that set-up 40)

Plus `errs []` in each.

## Notes for the builder

- The drag round is the pointing buttons with a different pass label; keep it as one more row in the shared round rules table.
- Look at the screenshots of the hub card (Advanced tag), the guide and a drag round at 390 px in light and dark.

## Open questions

None.
