# The event page's "Start a competition" button keeps its padding

- **Status:** built in the pull request that adds this file (bug sweep 8 Dec 2026, #10; Sam: "the rest can be fixed")
- **Size:** one pull request.
- **Touches:** the `.pk-cta a` CSS rule in src/carreau.html; tests/web-event-page.js.
- **Depends on:** none

## Why

On snpetanque.com/worlds2026, the "Start a competition" button's text runs to its edges: it has no side padding. The rule `.pk-cta a{padding:10px 0}`, meant for the "How it works" link under Pick the Winner's invitation, also hits the event page's button, which is a link (`a.btn`).

## What changes

The rule applies only to plain links (`.pk-cta a:not(.btn)`), so the button keeps the usual button padding.

## Not changing

Where the button goes. With organiser login on, it leads to the Organiser login page, which now says how to get a code (specs/login-need-a-code.md).

## Data and rules

None.

## New text

None.

## Acceptance checks

Extend `tests/web-event-page.js`:
- `start button padding: left true | right true | text inside true | height true`
- `errs []`

## Notes for the builder

None.

## Open questions

None.
