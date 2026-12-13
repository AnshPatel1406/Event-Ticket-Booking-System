# Event Ticket Booking System — assessment test report

**52 passed · 0 failed · 0 skipped · 8 test files.** The full suite completed in 16.58 seconds.

- **Run started** 13 December 2026, 20:16:36 IST.
- **Tested revision** [`541f44b`](https://github.com/AnshPatel1406/Event-Ticket-Booking-System/tree/541f44b757f55c5d992497d0d7551533a466da7b).
- **Local environment** Windows, Node.js 24.14.1, npm 11.11.0, Vitest 5.1.2 and PostgreSQL 17 (Docker Compose).
- **Additional checks** TypeScript checks for the API and frontend passed. The Vite production build passed.

## What the suite exercises

The 38 API tests send requests to Express with Supertest. Each backend suite applies the project migrations in an isolated PostgreSQL schema. The last-seat race checks both buyers’ histories and the final inventory. The rollback test forces a receipt insert to fail and checks that the seat deduction is undone.

The 14 frontend tests render React in jsdom and supply controlled API responses. They exercise sign-in, search, admin controls, receipts, and cancellation. A simulated clock checks the pending badge immediately before and at the 30-second confirmation boundary. Production smoke testing and code coverage percentages are outside this run.

## Individual results

Test names come from the Vitest JSON reporter. Durations are rounded to the nearest millisecond.

### [client/src/App.test.tsx](client/src/App.test.tsx) — 14 passed

| # | Test | Result | Time (ms) |
|---:|---|---|---:|
| 1 | registers and signs in from a protected dashboard, lists events, and signs out | Passed | 1,223 |
| 2 | clears an expired session when the API returns 401 | Passed | 33 |
| 3 | applies combined dashboard search filters and clears them | Passed | 188 |
| 4 | books the selected quantity for the chosen event and reloads its available seats | Passed | 182 |
| 5 | closes booking at the start instant on an open dashboard | Passed | 24 |
| 6 | shows the conflict and sold-out state when another buyer takes the last seat | Passed | 64 |
| 7 | lets an admin create and edit an event on the dashboard | Passed | 570 |
| 8 | hides event management controls from a regular user | Passed | 26 |
| 9 | lets an admin add seats to a sold-out event and restores its booking control | Passed | 402 |
| 10 | lets an admin delete the selected event after confirmation | Passed | 216 |
| 11 | opens the signed-in buyer's receipts from the dashboard | Passed | 77 |
| 12 | shows the remaining confirmation window and keeps unsuccessful requests distinct | Passed | 10 |
| 13 | removes Cancel at the start instant while the receipt stays open | Passed | 9 |
| 14 | cancels only an upcoming confirmed receipt and shows the restored seats on return | Passed | 185 |

### [server/test/booking-rejections.test.ts](server/test/booking-rejections.test.ts) — 11 passed

| # | Test | Result | Time (ms) |
|---:|---|---|---:|
| 15 | rejects invalid ticket quantities (missing) without changing inventory | Passed | 34 |
| 16 | rejects invalid ticket quantities (zero) without changing inventory | Passed | 25 |
| 17 | rejects invalid ticket quantities (negative) without changing inventory | Passed | 24 |
| 18 | rejects invalid ticket quantities (fractional) without changing inventory | Passed | 19 |
| 19 | rejects invalid ticket quantities (numeric string) without changing inventory | Passed | 23 |
| 20 | rejects invalid ticket quantities (null) without changing inventory | Passed | 18 |
| 21 | rejects invalid ticket quantities (boolean) without changing inventory | Passed | 22 |
| 22 | rejects invalid ticket quantities (out-of-range) without changing inventory | Passed | 25 |
| 23 | rejects requests exceeding the 5 available seats | Passed | 30 |
| 24 | rejects requests exceeding the 0 available seats | Passed | 24 |
| 25 | rejects a past event even when enough seats remain | Passed | 23 |

### [server/test/cancellation.test.ts](server/test/cancellation.test.ts) — 4 passed

| # | Test | Result | Time (ms) |
|---:|---|---|---:|
| 26 | restores the owner's two seats once and keeps the cancelled receipt | Passed | 31 |
| 27 | rejects anonymous and non-owner requests without changing the booking | Passed | 19 |
| 28 | closes cancellation when the event starts | Passed | 22 |
| 29 | returns seats once when two cancellation requests arrive together | Passed | 29 |

### [server/test/event-access.test.ts](server/test/event-access.test.ts) — 3 passed

| # | Test | Result | Time (ms) |
|---:|---|---|---:|
| 30 | rejects an events request without a bearer token | Passed | 5 |
| 31 | rejects a JWT with an invalid signature | Passed | 4 |
| 32 | allows the events request with the token issued at login | Passed | 9 |

### [server/test/events.test.ts](server/test/events.test.ts) — 14 passed

| # | Test | Result | Time (ms) |
|---:|---|---|---:|
| 33 | advertises event creation on the dashboard only for an admin | Passed | 1,161 |
| 34 | combines event search filters and enforces date and price boundaries | Passed | 1,193 |
| 35 | allows only an admin to add seats and reopens a sold-out event for booking | Passed | 1,169 |
| 36 | lets only an admin delete an event while preserving receipts and owner cancellation | Passed | 1,139 |
| 37 | forbids an anonymous or regular buyer from editing event details | Passed | 1,118 |
| 38 | rejects an edit to a duplicate code and leaves both events intact | Passed | 636 |
| 39 | allows an admin edit and preserves receipts purchased before the price change | Passed | 1,024 |
| 40 | forbids a regular user from creating an event | Passed | 583 |
| 41 | creates and persists the event for an admin | Passed | 571 |
| 42 | rejects a duplicate event code and preserves the first event | Passed | 532 |
| 43 | lists only upcoming events for a signed-in user | Passed | 1,027 |
| 44 | reserves two seats and saves a confirmed booking at the event price | Passed | 1,030 |
| 45 | awards the last seat to exactly one of two concurrent buyers | Passed | 1,699 |
| 46 | rolls back the seat deduction when the booking insert fails | Passed | 1,057 |

### [server/test/login.test.ts](server/test/login.test.ts) — 2 passed

| # | Test | Result | Time (ms) |
|---:|---|---|---:|
| 47 | logs in a registered user and signs an expiring JWT for their account | Passed | 610 |
| 48 | returns the same 401 error without a token for a wrong password and an unknown email | Passed | 541 |

### [server/test/my-bookings.test.ts](server/test/my-bookings.test.ts) — 2 passed

| # | Test | Result | Time (ms) |
|---:|---|---|---:|
| 49 | requires authentication to view booking history | Passed | 19 |
| 50 | shows only the signed-in buyer's bookings when two buyers book the same event | Passed | 1,475 |

### [server/test/registration.test.ts](server/test/registration.test.ts) — 2 passed

| # | Test | Result | Time (ms) |
|---:|---|---|---:|
| 51 | registers a customer and persists a verifiable password hash | Passed | 595 |
| 52 | rejects a duplicate email and preserves the original account | Passed | 467 |

## Reproduce this run

With Node.js 24 and Docker running, execute these commands from the repository root.

```sh
npm ci
npm run db:test:up
npm test -- --maxWorkers=2 --reporter=default --reporter=json --outputFile.json=node_modules/.assessment-results.json
npm run typecheck
npm run build:web
```

The JSON output contains the original case names, statuses and timings. When finished with the disposable test database, run `npm run db:test:down`.
