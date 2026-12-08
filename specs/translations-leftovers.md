# Translations: the organiser login page and the bug sweep's leftovers

- **Status:** built in the pull request that adds this file (bug sweep 8 Dec 2026, #12; Sam: "the rest can be fixed")
- **Size:** one pull request (translations only, plus three sentences on the login page rebuilt so they can be translated).
- **Touches:** one `Object.assign` line per language after the organiser login lines in src/carreau.html; `until`, `dayTime` and the code-state sentence in `loginView` (src/web-boot.js). New tests/app-translations-leftovers.js.
- **Depends on:** none

## Why

Checked on the live site in all 7 other languages on 8 Dec:
- **Organiser login page (live since this morning):** only the title and buttons were translated. Every sentence was English in every language, including the errors, toasts and how long a code has left.
- Setup's "Only organisers and scorers enter scores."
- EuroCup Registration's two notes ("Only checked-in clubs go into the draw…", "The draw has been made…").
- The event page's "Nations Cup" tab (/worlds2026).
- "Plate" in Portuguese and Thai, which showed "Plate".
- "Empty" (the login page's competition status) and "Checking…" in 6 languages.

## What changes

All of the above in fr, es, it, de, nl, pt and th:
- On the login page, "You're logged in with code X. It works until … (… left).", "Code X has been switched off by the admin." and "Code X expired on …" are built with `trAround`/`trAround2`, so they translate with the code and date kept as they are.
- The time left uses the browser's own words for days and hours (`Intl.NumberFormat`, unit "day"/"hour").
- The date is in the chosen language.

## Not changing

The English wording, including the expired-code message (Sam: the code expiry stays as it is). The admin's pages.

## Data and rules

None.

## New text

None in English; translations only.

## Acceptance checks

New `tests/app-translations-leftovers.js`:
- `fr: untranslated none | names and numbers kept true` (and the same for es, it, de, nl, pt, th)
- `pt Plate: true`, `th Plate: true`
- `fr eurocup registration: translated`
- `errs []`

## Notes for the builder

The new lines go after the organiser login lines, so they stay apart from the "Need a code?" lines (specs/login-need-a-code.md), which go before them.

## Open questions

None.
