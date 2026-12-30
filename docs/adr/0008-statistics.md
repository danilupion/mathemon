# ADR-0008: Counting visits without saying whose they are

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

Whoever runs Mathemon wants to know how much it's used and which pages are. It's used by children, and the address of a
page says whose it is: a child, a round and a battle are in it by their id. The content security policy lets a page talk
to nobody but its own site.

## Decision

- **Plausible,** which uses no cookies and stores nothing on the device. A deployment gives its address and the site's
  script (`PLAUSIBLE_URL`, `PLAUSIBLE_SCRIPT`); without them, nothing is counted and nothing is loaded.
- **Pages talk only to their own site.** It serves Plausible's script (`/_relay/views.js`) and passes on what the script
  counts (`/_relay/views`), so the security policy stays as it was.
- **The server takes out whose page it is** (`apps/web/src/statistics/relay.ts`): ids become `:id`, whatever follows a
  `?` goes, and of the site that led here only its name is kept. It passes on fields it knows and drops the rest,
  whatever the page sends.
- **Only pages and how long they're read.** Plausible's script also counts forms, and each answer a child gives is one:
  it's told not to, and the server refuses anything else.
- **The visitor's IP address goes with it,** with the browser's name: Plausible uses them to tell visits apart within a
  day and to guess where they're from, and keeps neither. Never the cookies.
- **The privacy page says so** where visits are counted, and only there.

## Options considered

- **The installation snippet as it comes:** it sends each page's whole address, and an event for each answer. It would
  also need the security policy opened to another host.
- **Taking the ids out in the page:** the page is where a mistake or an extension could send something else.
- **Counting from the server alone:** no script at all, but it can't tell how long a page is read, nor people from
  robots.

## Consequences

- A new page whose address says something personal in another way than an id has to be taken care of in the relay.
- The site in Plausible has to be named after the host, or its events are refused.
- What each child does is in the family's page and nowhere else: the statistics can't answer that.
