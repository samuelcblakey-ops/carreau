# Web tests set the site settings they need, and put them back

- **Status:** built in the pull request that adds this file (bug sweep 8 Dec 2026, #6; Sam: "the rest can be fixed")
- **Size:** one pull request.
- **Touches:** tests/web-feed.js, tests/web-team-scoring.js, tests/web-live.js, tests/web-theme.js; one line in CLAUDE.md.
- **Depends on:** none

## Why

The web tests share one set of emulators, so a site setting one test leaves behind is what the next test starts with.

- web-feed.js switched open testing off and never put it back.
- web-team-scoring.js then *tapped* the open-testing switch, expecting to turn it off. It turned it on instead, so Sharing had no organiser link, and the test timed out waiting for `#share-edit`.
- The automatic retry then failed "admin switch shows off", because the first attempt had left team scoring on.

It passed alone and in CI only because CI's three shards happened to put the two tests in different jobs (`k % 3`). Adding or removing a web test can move them into the same job and fail every pull request. It was the "local flake" in the 8 Dec status note.

## What changes

- web-feed.js puts open testing back on at the end.
- web-team-scoring.js starts by setting team scoring off and open testing on. It then sets open testing off (it no longer taps the switch) and back on at the end.
- web-live.js and web-theme.js set open testing (off, then on) instead of tapping the switch.
- CLAUDE.md gets the rule: web tests set site settings with `__testSetSite`, never by tapping a switch, and put them back.

## Not changing

web-open-testing.js, whose job is to test the switch itself. The site.

## Data and rules

None.

## New text

None.

## Acceptance checks

- `node tests/run.js web feed team-scoring --retries 0`: both pass, in that order (failed before).
- The four changed tests pass on their own.

## Notes for the builder

None.

## Open questions

None.
