# My game: the practice library, with a guide to every session

- **Status:** ready to build (Sam, 8 Dec 2026, 15:40: "let's go for it… it's important we provide that info for the user so they can work on it, this needs to be super slick and user friendly")
- **Size:** one pull request. Logging a session comes next (specs/practice-logger.md), then the player chart (specs/practice-chart.md).
- **Touches:**
  - src/carreau.html: `parseLiveHash` (`#practice.<id>`), `practiceBoxHtml` (the linked view), `renderPracticePage`, new `PRACTICE` data (the sessions), new `prLibraryHtml`, `prDetailHtml`, `prDiagram`, their styles next to `.pr-page`
  - tests/app-practice-library.js (new), tests/run.js
- **Depends on:** specs/my-game-page.md (merged, #217)

## Why

A linked player sees "Hello, name" and nothing to do. My game's job is to help players improve, so the first thing they need is a set of practice sessions, each explained clearly enough to work on alone: what it trains on their player chart, why it matters, how to set it up, what to bring, how to score it and one coaching tip. Plan: claude/practice-profile-plan.md in the project.

## What changes

Only for a device linked to a player (`S.practice.state().name`). Everything else on #practice stays as it is. Phone first: one column, 44 px controls, no sideways scroll at 390 px. Outdoor use: keep text at full contrast (no light grey on white for anything a player needs to read).

### 1. The hub (#practice, linked)

- Heading "Hello, {x}" as now. Under it, replacing "Your player profile starts here…": **"Pick a session. Each one shows what it trains, how to set it up and how to score it."**
- Four groups, in this order, each with a small heading: **Your check-up**, **Pointing**, **Shooting**, **Under pressure**.
- A card per session (the whole card is one link to `#practice.<id>`):
  - the name, bold
  - its one-line purpose
  - its **Trains** areas as small accent chips (e.g. `Pointing` `Range`)
  - a muted meta line: "{n} boules · about {n} min"
  - a chevron › at the right
- "Not you? Use a different code" stays at the bottom.

### 2. A session's guide (#practice.<id>)

A page of its own, so the phone's back button works and a link can be shared. If `<id>` isn't a session, show the hub. If the device isn't linked, show the code screen as now (after linking, stay on the guide).

Top to bottom:

1. "‹ All sessions" (to `#practice`), then the name as the heading and the one-line purpose under it.
2. **What it trains**: the Trains chips (accent), then "Also counts towards:" and the Also chips (plain), if any.
3. **Why it matters**: the `why` paragraph.
4. **Set-up**: a small top-down diagram (see "Diagrams"), then the `setup` steps as a numbered list.
5. **You'll need**: the `kit` list.
6. **How to score**: the `score` text. For sessions with shooting, add the four outcomes as a small list: **Carreau 5**: your boule stayed on the spot. **Hit 3**: you knocked it away and your boule ran on. **Touched 1**: you clipped it but it barely moved. **Miss 0**: no contact. (Shoot the jack lists Hit 5, Touched 1, Miss 0 instead. The precision card lists nothing extra.)
7. **Tip**: the `tip`, in a callout with a light accent background.
8. A muted line: "{n} boules · about {n} min".

No Start button yet: specs/practice-logger.md adds it.

### Diagrams

One small SVG per session (about 320 × 140, scales to the card), drawn from its `diagram` kind. Flat, two colours plus grey, matching the site's style. The throwing circle is always at the bottom-left, the play runs to the right, distances are short labels on tick marks.

| kind | Shows |
|---|---|
| `ladder` | circle, tick marks at the session's distances, a jack on the first one, faint jacks on the others |
| `blocker` | circle, jack at 7 m, a boule 1 m in front of it on the line, a dotted lob arc over it and a dotted curve round it |
| `ways` | circle, jack at 7 m, three dotted paths: low (roll), medium arc (half-lob), high arc (high lob) |
| `front` | circle, jack at the first distance, a shaded zone 20–50 cm short of it on the line |
| `shoot` | circle, tick marks, a target boule in a small chalk circle on the first mark |
| `card` | five small panels in a row, numbered 1–5: lone boule, boule behind the jack, boule between two, boule behind an obstacle, the jack |
| `jack` | circle, tick marks, a jack in a small chalk circle on the first mark |
| `pressure` | circle, tick marks 6–10 m, a question mark where the target goes |
| `the30` | circle, tick marks 6–10 m, a jack and a target boule, plus "10 rounds" |

Diagrams carry no words except distances and "10 rounds" (both `data-notr` where they're numbers).

## The sessions (data)

Add one constant, `PRACTICE`, in src/carreau.html next to the My game code. Everything a player reads goes through the translation tables (all 8 languages, each country's pétanque terms; keep the French terms in brackets, e.g. "(la donnée)", as they are in every language). The `rounds` are for specs/practice-logger.md and aren't shown yet.

Fields: `id`, `group` (`check`, `point`, `shoot`, `pressure`), `name`, `line`, `trains` and `also` (area keys: `pointing`, `shooting`, `carreau`, `range`, `versatility`, `consistency`, `pressure`, `tactics`), `boules`, `mins`, `why`, `setup` (list of strings), `kit` (list of strings), `score`, `tip`, `diagram`, `rounds`.

A round is `{ k, d, sit, n, tech?, label? }`:
- `k`: `point`, `shoot` or `front`
- `d`: distance in metres
- `sit`: `open`, `blocker`, `technique`, `front`, `lone`, `between`, `jack`, or a precision workshop `A1`–`A5`
- `n`: boules in the round
- `tech`: `roulette`, `demi`, `portee` or `round` (go round), when the round asks for one
- `{ pressure: n }` instead: n single pressure boules, made when the session starts (specs/practice-logger.md)

Area names as shown on chips: Pointing, Shooting, Carreau, Range, Versatility, Consistency, Pressure, Tactics.

### Your check-up

**`the30` · The 30**
- line: Your regular check-up: the same 30 boules every time.
- trains: pointing, shooting, carreau, range, versatility, consistency, pressure · also: none · 30 boules · about 30 min · diagram `the30`
- why: Because it never changes, The 30 shows whether you're really improving. Do it about once a week, on the same kind of ground if you can, and compare your score out of 150.
- setup:
  1. Mark 6, 7, 8, 9 and 10 m from your circle.
  2. Rounds 1 to 3: point at a jack on the 6, 8 and then 10 m mark.
  3. Round 4: point at a jack at 7 m with a boule placed 1 m in front of it, on your line.
  4. Rounds 5 to 7: shoot a lone boule on the 6, 8 and then 9 m mark.
  5. Round 8: shoot the middle one of three boules side by side at 7 m, a hand's width apart.
  6. Rounds 9 and 10: six single boules. The app tells you what to play and where.
- kit: 6 boules (3 to throw, up to 3 to set up; borrow a second set if you need to) · A jack · A tape measure · Chalk or markers for the distances
- score: Pointing: tap where each boule finished, around the jack. Shooting: tap Carreau, Hit, Touched or Miss after each shot.
- tip: Warm up for 5 minutes first and don't log it. Then treat every boule like a real one: same routine, every time.
- rounds: point 6 open ×3 · point 8 open ×3 · point 10 open ×3 · point 7 blocker ×3 · shoot 6 lone ×3 · shoot 8 lone ×3 · shoot 9 lone ×3 · shoot 7 between ×3 · pressure 6

### Pointing

**`point-ladder` · Pointing ladder**
- line: Point at every distance from 6 to 10 m.
- trains: pointing, range · also: consistency · 15 boules · about 15 min · diagram `ladder` (6–10)
- why: Most players have a favourite distance and struggle away from it. The ladder shows where your pointing drops off, so you know which distance to work on.
- setup:
  1. Mark 6, 7, 8, 9 and 10 m from your circle.
  2. Put the jack on the 6 m mark and point 3 boules.
  3. Log them, pick them up, then move the jack to the next mark.
- kit: 3 boules · A jack · A tape measure · Chalk or markers for the distances
- score: Tap where each boule finished. Within 10 cm of the jack scores 5, within 30 cm 3, within 50 cm 1, further 0.
- tip: Pick your landing spot (la donnée) before each throw and watch that spot, not the jack.
- rounds: point open at 6, 7, 8, 9, 10 ×3 each

**`blocker` · Past a blocker**
- line: Get to the jack when a boule is in the way.
- trains: versatility · also: pointing, consistency · 9 boules · about 12 min · diagram `blocker`
- why: In a game the jack is often guarded. Lobbing over a boule or going round it wins points that a straight roll can't.
- setup:
  1. Put the jack at 7 m and a boule 1 m in front of it, right on your line.
  2. Round 1: lob over the blocker (la portée).
  3. Round 2: go round it, picking a line to one side.
  4. Round 3: play it your way.
- kit: 4 boules (3 to throw, 1 as the blocker) · A jack · A tape measure
- score: Tap where each boule finished. If you hit the blocker, tap where your boule ended up.
- tip: Decide your shot before you step into the circle. Changing your mind mid-swing is what sends boules astray.
- rounds: point 7 blocker ×3 tech portee · point 7 blocker ×3 tech round · point 7 blocker ×3

**`three-ways` · Three ways in**
- line: Roll, half-lob and high lob to the same jack.
- trains: versatility · also: pointing, consistency · 9 boules · about 12 min · diagram `ways`
- why: Different ground needs a different throw. Knowing which one you can trust helps you choose well on a terrain you don't know.
- setup:
  1. Put the jack at 7 m.
  2. Round 1: roll it (la roulette), landing early and letting it run.
  3. Round 2: half-lob (la demi-portée), landing about halfway.
  4. Round 3: high lob (la portée), landing close to the jack.
- kit: 3 boules · A jack · A tape measure
- score: Tap where each boule finished. Your summary shows which throw worked best.
- tip: Keep the same rhythm for all three. Only the height and the landing spot change.
- rounds: point 7 technique ×3 tech roulette · ×3 tech demi · ×3 tech portee

**`front` · Placing in front**
- line: Stop your boule just short of the jack, as a block.
- trains: versatility · also: consistency · 9 boules · about 12 min · diagram `front` (6–8)
- why: A boule just in front of the jack (le devant de boule) is hard to get past and protects your point. Good teams place it on purpose.
- setup:
  1. Mark 6, 7 and 8 m from your circle.
  2. Put the jack on the 6 m mark. Aim to stop each boule 20 to 50 cm short of it, on your line.
  3. Play 3 boules at each distance.
- kit: 3 boules · A jack · A tape measure · Chalk or markers for the distances
- score: Tap where each boule finished. Inside the shaded zone scores 5, near it 3, anywhere else 0.
- tip: Aim at the zone, not the jack: pick a landing spot a little shorter than usual.
- rounds: front 6, 7, 8 ×3 each (k `front`, sit `front`)

### Shooting

**`shoot-ladder` · Shooting ladder**
- line: Shoot a lone boule from 6 to 9 m.
- trains: shooting, carreau · also: range, consistency · 12 boules · about 15 min · diagram `shoot` (6–9)
- why: Shows how your shooting holds up as the distance grows, and how often a hit turns into a carreau.
- setup:
  1. Mark 6, 7, 8 and 9 m. Draw a small circle round each mark so you can put the target back in the same place.
  2. Put a boule on the 6 m mark and shoot it 3 times, putting it back after each shot.
  3. Move up one mark each round.
- kit: 4 boules (3 to throw, 1 as the target) · A tape measure · Chalk or markers for the distances
- score: After each shot tap Carreau, Hit, Touched or Miss.
- tip: Look at the target boule, not the ground, and keep your follow-through the same at every distance.
- rounds: shoot lone at 6, 7, 8, 9 ×3 each

**`precision-card` · Precision card**
- line: The 20-shot precision shooting card, as in competition.
- trains: shooting, carreau, versatility · also: range, consistency · 20 boules · about 25 min · diagram `card`
- why: The same 5 workshops used in precision shooting competitions, scored out of 100. A good all-round test of your shooting.
- setup:
  1. Set up each workshop in turn: 1 a lone boule, 2 a boule behind the jack, 3 a boule between two boules, 4 a boule behind an obstacle, 5 the jack.
  2. Shoot each workshop once from 6, 7, 8 and 9 m.
  3. The app tells you which workshop and distance is next.
- kit: 6 boules (3 to throw, up to 3 to set up) · A jack · Something to use as the obstacle · A tape measure · Chalk or markers for the distances
- score: Score each shot 0, 1, 3 or 5, as on a precision shooting scorecard.
- tip: Aim to hit the target directly (au fer), without touching the ground first.
- rounds: 20 single-shot rounds: A1 at 6, 7, 8, 9; then A2, A3, A4, A5 the same (sit `A1`…`A5`)

**`carreau-hunt` · Carreau hunt**
- line: Only a carreau counts. 12 shots at 7 m.
- trains: carreau · also: shooting, consistency · 12 boules · about 15 min · diagram `shoot` (7)
- why: A carreau leaves your boule where the target was, often taking the point. Practising for it sharpens the quality of your hits, not just how often you hit.
- setup:
  1. Put a boule at 7 m and draw a small circle round it.
  2. Shoot 12 times, putting the target back in its circle after each shot.
- kit: 4 boules (3 to throw, 1 as the target) · A tape measure · Chalk
- score: Tap Carreau, Hit, Touched or Miss after each shot. Your summary counts the carreaux.
- tip: A carreau comes from hitting the target full on (plein fer). A glancing hit sends your boule on.
- rounds: shoot 7 lone ×3, four times

**`shoot-jack` · Shoot the jack**
- line: Hit the jack at 6, 7 and 8 m.
- trains: versatility · also: consistency · 9 boules · about 12 min · diagram `jack` (6–8)
- why: Shooting the jack away can save a mène when the other team is holding several points. It's a small target, so it needs its own practice.
- setup:
  1. Mark 6, 7 and 8 m and draw a small circle round each mark.
  2. Put the jack on the 6 m mark and shoot 3 times, putting it back after each shot.
  3. Move up one mark each round.
- kit: 3 boules · A jack · A tape measure · Chalk
- score: Tap Hit, Touched or Miss after each shot.
- tip: Stay smooth. Forcing the shot at a small target only makes it harder.
- rounds: shoot jack at 6, 7, 8 ×3 each

### Under pressure

**`sudden-death` · Sudden death**
- line: 8 single boules. The app calls each one.
- trains: pressure · also: none · 8 boules · about 12 min · diagram `pressure`
- why: In a game you don't get three tries at the same shot. One go, a different shot each time and a match situation make every boule feel like it matters.
- setup:
  1. Mark 6, 7, 8, 9 and 10 m from your circle.
  2. For each boule the app gives you the situation, what to play (point or shoot) and the distance.
  3. Set it up, take a breath and play it once.
- kit: 4 boules (3 to throw, 1 as the target) · A jack · A tape measure · Chalk or markers for the distances
- score: Pointing: tap where your boule finished. Shooting: tap Carreau, Hit, Touched or Miss.
- tip: Use your normal routine for every boule. Pressure shows up as rushing, so take your time.
- rounds: pressure 8

## Not changing

- The code screen, linking, "Not you? Use a different code", the switched-off and local messages.
- #admin, the rules, what's saved. Nothing is saved by this spec.
- The start screen, header and footer (no My game link yet).

## Data and rules

None.

## New text

Every string in "The sessions (data)" above (names, lines, why, setup steps, kit items, score, tip), plus:

- Pick a session. Each one shows what it trains, how to set it up and how to score it.
- Your check-up
- Pointing
- Shooting
- Under pressure
- {n} boules · about {n} min
- ‹ All sessions
- What it trains
- Also counts towards:
- Why it matters
- Set-up
- You'll need
- How to score
- Tip
- Carreau 5: your boule stayed on the spot.
- Hit 3: you knocked it away and your boule ran on.
- Touched 1: you clipped it but it barely moved.
- Miss 0: no contact.
- Hit 5: you moved the jack away.
- Pointing, Shooting, Carreau, Range, Versatility, Consistency, Pressure, Tactics (area names)

Reuse "Pointing" and "Shooting" if they're already in the tables with the right meaning.

## Acceptance checks

New **tests/app-practice-library.js** (from disk). The local build has no website layer, so give the test a fake linked device: set `S.practice = { state: () => ({ name: "Test Player", on: true }), link() {}, unlink() {} }` before opening `#practice`.

- `hub: groups Your check-up,Pointing,Shooting,Under pressure | cards 10`
- `card the30: The 30 | chips 7 | meta 30 boules · about 30 min`
- `open point-ladder: hash #practice.point-ladder | heading Pointing ladder`
- `guide sections: What it trains,Why it matters,Set-up,You'll need,How to score,Tip`
- `guide point-ladder: steps 3 | kit 4 | diagram true`
- `guide shoot-ladder: outcomes Carreau 5,Hit 3,Touched 1,Miss 0`
- `guide shoot-jack: outcomes Hit 5,Touched 1,Miss 0`
- `every session: diagram true | why true | tip true` (all 10)
- `unknown id: hub true`
- `back: hash #practice | cards 10`
- `French: Choisissez une séance` (or the French line used; checks the page is translated)
- `phone 390: no sideways scroll true | cards 44px true`
- `data: rounds the30 9 | boules match true` (each session's `boules` equals the boules in its `rounds`, pressure included)
- `errs []`

Look at the screenshots of the hub and of three guides (The 30, Past a blocker, Precision card) at 390 px and on desktop, in light and dark.

## Notes for the builder

- Keep the page fast: the data and the guide only render on #practice; nothing new runs on competition pages.
- Chips: reuse the site's pill style. Trains chips use the accent colour; Also chips are plain.
- The diagrams are decoration with meaning: give each SVG `role="img"` and an `aria-label` from the session's name (e.g. "Set-up for Pointing ladder").
- Keep `prPage()` and `practicePaint()` as they are; the hub and the guide are new HTML inside `#pr-box`.

## Open questions

None.
