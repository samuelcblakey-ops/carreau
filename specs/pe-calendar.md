# Petanque England calendar page

- **Status:** built in the pull request that adds this file (Sam asked on 8 Dec 2026 from the project session)
- **Size:** one pull request
- **Touches:** new `tools/pe-calendar.js`, new `.github/workflows/pe-calendar.yml`, the deploy job in `.github/workflows/ci-cd.yml`, `public/sw.js` (one fetch rule), and in src/carreau.html a new block before `calFind` (`renderPePage` and its helpers), `parseLiveHash`, `liveWatch`, `liveRewatch`, `renderLiveRoute`, `renderCalPage` / `calPaint` (the `#cal-pe` link), the click and input handlers (`pe-retry`, `pe-clear`, `pe-q`)
- **Depends on:** none

## Why

Sam wants SN Pétanque's visitors to see Petanque England's playing calendar (https://www.petanque-england.uk/playing-calendar), with its national titles, qualifiers, regional days and internationals, without leaving the site.

## What changes

- **The copy.** Their page is one HTML table (Day, Date, Event, Venue). It has no feed and no CORS headers, so browsers can't read it from snpetanque.com. The site publishes a copy instead, `snpetanque.com/pe-calendar.json`:
  - `tools/pe-calendar.js` reads their page and writes `{ source, copied, events: [{ from, to, name, venue }] }`. Dates are `YYYY-MM-DD`, ranges become `from`/`to`, and two-digit years are read as 20xx. Their Day column isn't kept, because the page works the weekday out in the visitor's language.
  - It writes nothing and exits 1 if the page has no table, the headings changed, there are fewer than 5 events, or more than a fifth of the rows have no readable date.
  - **Every deploy** (CI/CD → deploy) writes `dist/pe-calendar.json`. If their page can't be read, the live copy goes out again. The deploy never fails because of this step.
  - **Twice a day** (06:23 and 18:23 UTC), `pe-calendar.yml` compares their events with the live copy. If they differ, it starts CI/CD on main (tests, then deploy), which publishes the new copy. To run it by hand: Actions → Petanque England calendar → Run workflow.
  - `sw.js` fetches the file network-first, falling back to the last copy seen when offline.
- **The page** `#petanque-england`, open to everyone, on phone and desktop:
  - Heading "Petanque England calendar", with "National titles, qualifiers, regional days and internationals." under it and "‹ Back" to the Season Calendar.
  - A search box ("Event or venue") that ignores accents and case.
  - Events that haven't finished, soonest first, grouped like the Season Calendar: This week, Next week, then the month. Each row shows the start date, the name and the venue. A multi-day event adds "Until Sat 18 Apr", and one that's happening today gets an "On now" pill. Names and venues stay in English (`data-notr`).
  - At the bottom: "Copied from Petanque England's playing calendar and checked for changes twice a day. Last copied {date}." Then two buttons: "Open Petanque England's calendar ↗" (opens their page in a new tab) and "Season Calendar".
  - The other states: loading, "couldn't be loaded" (with Try again and the link to their page), "Nothing coming up…" and "Nothing matches your search." (with Clear the search). The Claude artifact version has no copy beside it, so it shows the couldn't-be-loaded state.
- **The way in:** on the Season Calendar, when the country is England or All countries, a card "Petanque England calendar ›" sits above the listings.

## Not changing

The Season Calendar's listings, filters and data. The start screen, header and footer. No Firebase reads or writes.

## Data and rules

None (a static file on the site).

## New text

Petanque England calendar · National titles, qualifiers, regional days and internationals. · Event or venue · Search Petanque England's calendar · Loading Petanque England's calendar… · Petanque England's calendar couldn't be loaded. Check your connection and try again. · Nothing coming up on Petanque England's calendar at the moment. · Clear the search · On now · Until {x} · Copied from Petanque England's playing calendar and checked for changes twice a day. · Last copied {x} · Open Petanque England's calendar

## Acceptance checks

`tests/app-pe-calendar.js` (the reader on `tests/fixtures/pe-playing-calendar.html`, plus the page fed through `S.peFetch`) prints the lines listed for it in `tests/run.js`. Screenshots: `test-results/pe-calendar-390.png` and `pe-calendar-desktop.png`.

## Notes for the builder

- If Petanque England change their page's layout, the twice-daily run fails and the site keeps its last copy. Fix `parse()` in tools/pe-calendar.js and update the fixture.
- Their page was being reviewed over the winter of 2026–27 (their note says competition rules and formats by the end of January 2027).

## Open questions

None.
