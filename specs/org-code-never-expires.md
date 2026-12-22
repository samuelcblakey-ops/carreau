# Organiser codes that never expire

- **Status:** ready to build
- **Size:** one pull request.
- **Touches:** `makeOrgCode`, `orgAdminPanel`, `loginView` and the `org-*` actions in src/web-boot.js; two login-page texts in src/carreau.html.
- **Depends on:** none

## Why

Codes stop after 3 days and their competitions lock for the organiser. Sam (admin) wants to give trusted organisers a code and login link that keep working.

## What changes

- **#admin → Organiser login:** a "Lasts 3 days / Never expires" choice beside Create a code. 3 days stays the default and comes back after each code.
- **Each code in the list:** a "Never expires" button beside "+3 days", also for codes that have already expired. A code that never expires shows a "Never expires" pill and an "End in 3 days" button. Revoke works as before.
- **#login:** "Your code doesn't expire." instead of the end date. "Codes last 3 days." is gone, as it isn't true of every code.

## Not changing

Codes still last 3 days unless the admin chooses otherwise. Existing codes keep their end dates.

## Data and rules

No rules change. `orgcodes/{code}.expiresAt` is 1 January 2999 for a code that never expires, so the rules and pages already open keep comparing dates.

## New text

In 7 languages: "Enter the organiser code you were given.", "Your code doesn't expire." The admin page is English only.

## Acceptance checks

`tests/web-organiser-login.js`: the lines from `never code row` to `admin phone`. `tests/app-translations-leftovers.js`: both texts translated.

## Open questions

None.
