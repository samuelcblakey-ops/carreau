# My game: a landing page that explains how it works, with a sample chart

- **Status:** ready to build (Sam, 8 Dec 2026, 15:47: "let's make the practice tool its own landing page that explains how it works, provides sample graph overlay and drills into how you improve"; 16:18 and 16:54: the sample chart also shows the three level lines from specs/practice-chart.md: Top club player 60, Regional champion 70, National champion 85)
- **Size:** one pull request.
- **Touches:**
  - src/carreau.html: the not-linked view of #practice (`practiceBoxHtml`, `renderPracticePage`), a new `#practice.how` view, the guides from specs/practice-library.md (open to everyone; the Start button when not linked), new `prLandingHtml`, `prSampleChart`, `prLoopHtml`, `prFaqHtml`, their styles
  - scripts/build.py: a page at `dist/practice/index.html` with its own link preview (like the event pages)
  - public/practice-share.png (new, 1200 × 630) and the script that makes it, in tools/
  - tests/app-practice-landing.js (new), tests/run.js; tests/web-my-game.js only if its "entry screen" lines need the new layout
- **Depends on:** specs/practice-chart.md and specs/practice-chart-confidence.md merged first (reuses the radar drawing, the areas list, the area texts and the rough/solid stages; the sample player's areas are all solid)

## Why

Anyone opening My game without a code sees a code box and nothing else. Sam wants My game to have its own landing page that sells it and teaches it: how it works, what the player chart looks like (with a sample "now vs 4 weeks ago" overlay), what each area means, and how practice turns into improvement. It's also the page Sam shares on Facebook, so it needs its own link preview.

## What changes

### Where it shows

- **#practice on a device that isn't linked**: the landing page below, with the code box near the end (in place of today's lone code screen).
- **snpetanque.com/practice**: the same page with its own link preview (see "Link preview"). It opens #practice.
- **#practice.how** for a linked player: the same landing page, but with no code box; its buttons go back to the hub. The hub gets a small link under the greeting: **How My game works**.
- **The guides** (`#practice.<id>`) open for everyone. When the device isn't linked, the Start button reads **Enter your player code to log this** and takes them to the code box on the landing page (then back to the guide once linked).
- **My game switched off:** the landing page still shows, without the code box, with "My game opens soon." where the code box would be. (The page works as a preview while Sam tests.)

Phone first: one column, 390 px with no sideways scroll, controls 44 px or more, full-contrast text. Desktop: max width about 720 px, centred, generous spacing.

### The page, top to bottom

**1. Hero**
- eyebrow: "My game"
- heading: **Practise with purpose.**
- line: "Short practice sessions, one tap per boule, and a player chart that shows you exactly what to work on."
- two buttons: **Enter your player code** (primary; scrolls to and focuses the code box) and **See the sessions** (scrolls to section 5). For a linked player on #practice.how: **Back to My game** only.
- beside or under the text: the sample chart, small (the same drawing as section 3, no labels), as a picture of what's coming.

**2. How it works**: three steps, each with a number in a circle, a short title and one line:
1. **Pick a session.** "Ten sessions, from a 15-minute pointing ladder to The 30 check-up. Each one tells you what it trains, how to set it up and how to score it."
2. **Log every boule with one tap.** "Tap where your boule finished, or tap the result of your shot. It works without signal and keeps your place if your phone locks."
3. **Watch your chart grow.** "Eight areas of your game, worked out from your last 60 days. See what's improving and what to practise next."

**3. Your player chart (sample)**
- heading "Your player chart", line: "Here's an example: a player after a month of practice. Tap an area to see what it means."
- the radar from specs/practice-chart.md with this **example** data, every shape drawn: Now, 4 weeks ago, and the three level lines (**Top club player** 60 in red, **Regional champion** 70 in blue, **National champion** 85 in gold, from `PRACTICE_LEVELS`), with the same toggle legend, the line "The coloured lines are guides: about 60 in each area for a top club player, 70 for a regional champion and 85 for a national champion." and a small muted note under it: "Example data, not a real player."

  | Area | Now | 4 weeks ago |
  |---|---|---|
  | Pointing | 72 | 64 |
  | Shooting | 58 | 50 |
  | Carreau | 35 | 30 |
  | Range | 47 | 38 |
  | Versatility | 61 | 55 |
  | Consistency | 80 | 71 |
  | Pressure | 66 | 70 |
  | Tactics | — | — |

- the areas list under it, exactly as on the hub (bar with its three level ticks, number, change, chevron), opening in place with **What it measures**, **How it's worked out**, the example's numbers ("72 now, 64 4 weeks ago"), **Levels** ("Next: National champion, 13 to go.") and **To work on it** with buttons to the guides. Tactics shows "Coming soon".
- Open **Pressure** by default on desktop only, as an example of a drop ("66 now, 70 4 weeks ago"): it shows that the chart tells you what slipped, not just what grew.

**4. How you improve**
- heading "How you improve", line: "My game turns practice into a loop."
- four steps in a row on desktop, a column on phones, joined by arrows, with "↻ and round again" after the last:
  1. **Your chart shows your lowest area.** "For the player above, that's Carreau: 25 short of a top club player."
  2. **Next up suggests a session for it.** "Carreau hunt: 12 shots at 7 m where only a carreau counts."
  3. **You play it and log it.** "About 15 minutes. The guide tells you how to set it up."
  4. **Your chart updates.** "Next time you open My game, the shape has moved."
- under it, a callout: **Your check-up.** "Play The 30 about once a week. Because it never changes, its score out of 150 shows whether you're really improving."

**5. The sessions**
- heading "The sessions", line: "Every session explains what it trains, why it matters, how to set it up and how to score it."
- the library groups and cards from specs/practice-library.md, linking to the guides.

**6. Get started** (not linked, switched on)
- heading "Get started"
- the code box, as today (label, box, **Open my profile**, its messages, the "changed" notice)
- under it, muted: "Player codes are given out by SN Pétanque while My game is being tested."

**7. Questions**: short and open by default (no accordions):
- **Is it free?** Yes.
- **Do I need an account?** No. Your player code opens your profile on any phone. Enter it once on each phone you use.
- **Does it work without signal?** Yes. Sessions save on your phone and upload when you're back online.
- **Who can see my chart?** Only you, on the phones where you've entered your code.
- **What do I need?** Your boules, a jack, a tape measure and something to mark the distances. Each session lists exactly what it needs.
- **How long until my chart is accurate?** One The 30 gives you a first sketch of every area. After about three hours of practice, most areas are solid. Pressure takes longest, because it needs lots of one-chance boules.

### Link preview

`scripts/build.py` writes `dist/practice/index.html` the way it writes event pages: the normal page with `<base href="/">`, a canonical link, and its own tags:

- title: "My game · SN Pétanque"
- description: "Practise with purpose: short pétanque practice sessions, one tap per boule, and a player chart that shows what to work on."
- image: `https://snpetanque.com/practice-share.png` (1200 × 630), `og:url` `https://snpetanque.com/practice`, `twitter:card` summary_large_image
- a marker (e.g. `window.SN_PRACTICE = true`) so the page opens #practice when it has no hash of its own

`public/practice-share.png`: the sample chart (now, 4 weeks ago and the three level lines) on the left, "My game" and "Practise with purpose." on the right, in the site's colours and fonts, with the SN Pétanque logo. Make it with a small Playwright script in tools/ (e.g. `tools/practice-share.js`) that screenshots a 1200 × 630 frame, and commit both the script and the PNG.

## Not changing

- Linking, player codes, the rules, what's saved.
- The hub, the logger and the chart for linked players (apart from the "How My game works" link).
- The start screen, header and footer: still no public link to My game (Sam shares /practice himself).

## Data and rules

None.

## New text

Every sentence in "The page, top to bottom" and "Questions" above, plus:

- How My game works
- Enter your player code to log this
- My game opens soon.
- Example data, not a real player.
- ↻ and round again
- the link preview's title and description

Reuse the area texts, the session texts and the code-box texts that already exist.

## Acceptance checks

**tests/app-practice-landing.js** (from disk), with fake website layers for each case (not linked and on; not linked and off; linked):

- `landing: sections Practise with purpose.,How it works,Your player chart,How you improve,The sessions,Get started,Questions`
- `questions: 6 | How long until my chart is accurate? true`
- `sample chart: now true | 4 weeks ago true | levels 60,70,85 | note Example data, not a real player.`
- `sample legend: Now,4 weeks ago,Top club player,Regional champion,National champion | hide national: outline false`
- `sample areas: rows 8 | Pointing 72 | change +8 | Pressure change −4`
- `open Carreau: 35 now, 30 4 weeks ago | Next: Top club player, 25 to go. | buttons Carreau hunt,Shooting ladder`
- `enter your player code: scrolled true | focused pr-code`
- `see the sessions: scrolled true | cards 10`
- `guide not linked: Enter your player code to log this | goes to code box true`
- `link then back to guide: hash #practice.point-ladder | Start session true`
- `switched off: My game opens soon. | code box false | sessions 10`
- `linked: How My game works link true | #practice.how code box false | Back to My game true`
- `French: Entraînez-vous avec un objectif.` (or the French heading used; checks the page is translated)
- `phone 390: no sideways scroll true | buttons 44px true`
- `errs []`

**Build check** (extend the event-page build test or add a line to app-practice-landing.js reading dist/practice/index.html):
- `practice page: base true | og:title My game · SN Pétanque | og:image true | marker true`

Look at the screenshots of the whole landing page at 390 px (light and dark) and on desktop, and at public/practice-share.png.

## Notes for the builder

- Reuse, don't copy: the radar drawing, the areas list and the area texts come from specs/practice-chart.md; feed them the example data through the same function the hub uses.
- The landing page is the longest page on the site: keep the HTML light (no images apart from the inline SVGs) so it opens fast on a phone.
- Scrolling buttons: `scrollIntoView({ behavior: "smooth", block: "start" })`, then focus the code box without scrolling again (`focus({ preventScroll: true })`).
- The share image is static; it doesn't need updating with each build.

## Open questions

None.
