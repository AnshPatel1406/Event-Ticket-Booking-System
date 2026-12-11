# Event Ticket Booking System

**Submission deadline:** Sunday, 13 December 2026 at 10:00 PM IST. **Target:** submit by 8:00 PM IST. All times below are IST. This is the initial plan. Record changes and the reason as work proceeds.

## Engineering decisions

Use a single repository with a React, Vite and TypeScript SPA using HTML5, CSS3 and Tailwind, an Express REST API in TypeScript, and PostgreSQL with versioned SQL migrations. Use PostgreSQL locally and in integration tests so constraints and concurrent updates behave like the deployed app. Use Vitest for fast tests, Supertest for HTTP tests, React Testing Library for forms and buttons, and a browser smoke test for the complete journey.

| Decision | Reason and consequence |
| --- | --- |
| PostgreSQL | Each booking belongs to one user and one event. Foreign keys preserve those relationships, a unique constraint protects the event code on create and update, and a transaction can reserve seats and create the booking together. MongoDB can support transactions too. SQL directly expresses the relationships and constraints we need here. |
| One booking transaction | Validate a positive integer quantity, then conditionally decrement the seats of a future event with sufficient inventory. Use the event price returned by that update to write the confirmed booking. Commit both writes together. On failure, roll back. Test with two independent database connections racing for the final seat. |
| One cancellation transaction | Check ownership, confirmed status and the event start time, transition the booking once, and restore its seats in the same transaction. Two simultaneous cancellations must restore seats exactly once. Serialize booking and cancellation operations on the event in a consistent order. |
| Money and time | Store prices in integer minor currency units. Save the unit price and total at booking time so a later price change preserves the receipt. Store timezone-aware timestamps, compare against a controlled clock in tests, and display local time with the timezone in the UI. Treat the event start instant as closed for booking and cancellation. |
| Authentication and administration | Hash passwords, issue signed expiring tokens on login, authenticate every event and booking route, and enforce roles and ownership in the API. Public registration always creates an ordinary user. Provide a documented way to provision a demo admin. |
| Deployment | Build the SPA and serve its assets and API from one Express service on Render Free, with persistent PostgreSQL on Neon Free. One origin simplifies requests and the demo URL. Test a direct visit to a client route and a cold start. Render sleeps after 15 idle minutes and documents a wake-up of about a minute. [Render limits](https://render.com/docs/free) · [Neon plans](https://neon.com/pricing) |

## Sprint backlog

Use short solo sprints with a goal, a working increment and a review. At the end of each sprint, run the suite, demo its increment, record one thing learned or changed, and reprioritize any unfinished work. Use test-first development within each feature.

| Sprint and target | Work in order | Review demonstration |
| --- | --- | --- |
| 1 · Fri 11 Dec · Identity and event discovery | Create the fresh repo, configure the test runner and isolated PostgreSQL test database, then deliver registration, login, protected routes and admin event creation. Add upcoming-event listing, the login/registration views and a minimal dashboard. Connect CI to a real PostgreSQL service. | From a clean database, register and log in. An admin creates a future event and a user sees it. A duplicate email or event code receives a clear error. An ordinary user cannot create an event. |
| 2 · Sat 12 Dec · Booking and cancellation | Deliver booking, My Bookings and cancellation end to end first. Add price snapshots, ownership, clock-boundary, rollback and concurrency tests. Complete admin update, delete and add-seats operations and forms. Add search by name, venue, category, date range and price range. Run an early deployment smoke test once the booking journey is green. | Two customers compete for the last seat. Exactly one gets a confirmed booking. The owner cancels before the event and the seat returns once. Demonstrate filters and admin operations, including duplicate-code rejection on edit. |
| 3 · Sun 13 Dec · Release | By 2 PM finish outstanding required UI states and tests. By 5 PM verify the clean local setup, mobile layout and deployed app. By 7 PM finish screenshots, test report, README and AI history. By 8 PM check the public link as a signed-out reviewer and submit through the placement team's channel. | A reviewer can clone, configure, migrate, seed, test and run both parts using the README. The live link, screenshots, test results and conversation exports match the submitted revision. |

If time gets tight, reserve the final two hours for submission problems. Protect the required workflows, tests and evidence first. Scale back visual polish and the optional live deployment before cutting a required deliverable.

## Acceptance checklist

| Area | Contract | Examples to test |
| --- | --- | --- |
| Identity | `POST /api/auth/register`, `POST /api/auth/login` | Valid registration persists a password hash. Duplicate email, wrong password and missing or invalid tokens receive clear errors. A submitted role cannot grant admin privileges. |
| Events | `POST /api/events`, `GET /api/events`, `GET /api/events/search`, `PUT /api/events/:id`, `DELETE /api/events/:id` | Persist ID, unique code, name, venue, category, start time, price and available seats. List upcoming events. Exercise all five search filters and range boundaries. Check admin-only writes, duplicate code on create and edit, and successful edit/delete. Proposed deletion rule: preserve booking history by archiving booked events and hiding them from listings. Verify existing owners can still cancel before start. |
| Booking | `POST /api/events/:id/book` with `{ "tickets": 2 }` | Reject missing, zero, negative, fractional, excessive or past-event requests without changing inventory or adding a booking. A success stores user, event, count, booking time, price at purchase, total and confirmed status. Check concurrent buyers and rollback on a failed booking insert. |
| Booking history and cancellation | `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` | Show only the signed-in user's records. Only the owner can cancel a confirmed booking before the start. Reject repeat and late cancellations. Check status, returned seats and original total after an event price edit. |
| Extra seats | `POST /api/events/:id/add-seats` with `{ "seats": 50 }` | An admin can add a positive whole number. Check invalid input, insufficient permissions and the new count after adding seats to a sold-out event. |
| SPA | Registration, login, dashboard with all filters, ticket quantity and Book control, My Bookings with eligible Cancel control, admin create/edit/delete/add-seats forms | Exercise loading, empty, success and error states. Disable booking when sold out or started and handle a seat claimed after the page loaded. Check desktop and narrow-screen layouts. |

## Commit and AI workflow

1. Start a fresh Git history. Create the GitHub remote empty so its initial history matches the local repository. Push small commits in order and retain them when merging.
2. For each behavior, write a test, run it, and inspect the failure. A broken test environment is a setup issue. Example first red commit: `test(auth): specify successful registration of a new user`. Verify failure because the API cannot yet register a user.
3. Add the smallest working implementation. Run the targeted test and the suite, then commit green, e.g. `feat(auth): register users with hashed passwords`.
4. Look for a concrete readability or design improvement. When one exists, make it with the suite green and commit it separately, e.g. `refactor(auth): share email normalization across registration and login` once both paths exist. Preserve the red and green commits. Run CI on the green tip before merging.
5. On every AI-assisted commit, describe the tool's actual contribution and put two empty lines before the trailer `Co-authored-by: OpenAI Codex <AI@users.noreply.github.com>`. Check the stored message with `git log -1 --format=%B`.
6. Preserve each complete AI session, beginning with this planning chat, following the instructions in [the session index](prompts/prompts.md). Log clarifications and failed attempts as part of the same history. At sprint review, choose one engineering decision, trace it through the request, database and UI, and explain the test that verifies it.

## Submission evidence

- Fresh public GitHub repository with intact commit history. The PDF also accepts a verified Git bundle.
- README with project purpose, architecture, prerequisites, environment variable names, migration and seed steps, local backend and frontend commands, tests, screenshots, and the live URL if available.
- README section titled exactly **My AI Usage**. Identify tools, give specific examples, and write a personal reflection grounded in an actual suggestion accepted, changed or rejected.
- Test report from the submitted code with commands, date, revision and results. Include coverage and identify what the integration and browser checks exercise.
- Complete assessment chats in the root `prompts/` folder or public share links as allowed by the brief. Verify each referenced export or link opens.
