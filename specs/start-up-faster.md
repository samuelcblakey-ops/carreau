# The site opens faster on a phone

- **Status:** built
- **Size:** one pull request (start-up only).
- **Touches:** the website layer's start-up (`boot()`); `drawPage`, `renderWelcome` and `startWatching` in the page; the imports and reset style in scripts/build.py.
- **Depends on:** none

## Why

On a phone on slow 4G the first visit took 6 s or more (site-speed findings, 6 Nov 2026; bug sweep, 30 Dec 2026). It waited for Google's sign-in helper, which only the admin uses, then for the data, though the start screen needs none. The page also jumped as it filled in.

## What changes

- The start screen shows before any data; the lists fill in when they arrive. "Run a competition" tapped early carries on by itself once the site is ready.
- A device with competitions of its own still opens on its newest one, without the start screen first (`carreau-own` on the device).
- Google's sign-in helper loads only on #admin, or when the admin taps Sign in.
- A device that has never signed in does so after the first data is on screen (3 s at most).
- The main area is at least as tall as the screen, so the footer doesn't jump.

## Not changing

Roles, organiser login, organiser and team links, My game.

## Data and rules

None.

## New text

None.

## Acceptance checks

`tests/web-start-fast.js`; `web-early-load`, `web-admin` and `web-usage` still pass.

## Open questions

None.
