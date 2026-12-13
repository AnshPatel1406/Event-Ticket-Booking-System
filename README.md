# Event Ticket Booking System

## Links

- [Live application](https://event-ticket-booking-system-m813.vercel.app/) — create a buyer account to try the booking flow.
- [Public AWS API](https://ansh-event-ticket-api.duckdns.org/api/events) — a signed-out request returns `401 Unauthorized`.
- [Assessment test report](TEST_REPORT.md) — all 52 test results, timings, and commands to reproduce the run.


## Deployment Summary

- **Frontend:** React, TypeScript and Tailwind CSS, built with Vite and hosted on <u>Vercel.</u>
- **Backend:** Node.js, TypeScript and Express on <u>Amazon EC2</u>. Duck DNS resolves the API hostname and Caddy serves it over HTTPS.
- **Database:** PostgreSQL on a private <u>Amazon RDS</u> instance in production, with Docker Compose for local development and tests.

## Project Overview

Buyers can search upcoming shows by name, venue, category, date or price, choose a ticket quantity, and see their receipts in **My Bookings**. A new reservation shows **Pending confirmation** for 30 seconds. Buyers can cancel before the event starts, returning their tickets to the available seats.

Admins can create, edit and archive shows or add seats from the dashboard. When two buyers request the last seat, PostgreSQL reserves it and records the purchase in one transaction. The other buyer sees **Seats unavailable** in their history with zero charged. Each receipt keeps the price paid even if an admin later changes the ticket price.

## Screenshots

These screens were captured from the application running locally with demo events.

### Sign in

![Box Office sign-in page with email and password fields](docs/screenshots/sign-in.png)

### Find and book a show

Buyers can filter upcoming shows, check prices and remaining seats, and choose a ticket quantity.

![Upcoming events dashboard with search filters, ticket prices, and booking controls](docs/screenshots/upcoming-events.png)

### My Bookings

The two-ticket jazz reservation is confirmed. The storytelling receipt stays in the buyer’s history after cancellation.

![My Bookings showing confirmed and cancelled ticket receipts](docs/screenshots/my-bookings.png)

### Edit an event as an admin

Opening **Manage event → Edit event** fills the form with the selected show’s current details.

![Admin dashboard with the Winter Jazz Sessions edit form open](docs/screenshots/admin-edit.png)

## Installation and Local Setup

### Run the API locally

Install Git and Node.js 24 or later, and start Docker with Compose v2. From a fresh checkout, run these commands in the repository root.

```sh
npm ci
npm run env:init
npm run db:up
npm run db:migrate
npm run admin:create
npm start
```

The terminal prints the API URL followed by the frontend URL. Open the frontend URL to use the app. Ctrl+C stops both servers. On later runs, start the database, apply pending migrations and run `npm start`.

### Run the React frontend

`npm start` runs Vite alongside Express. Vite normally uses `http://127.0.0.1:5173` and selects another port if needed. It forwards `/api` requests to Express. Use `npm run dev:web` to launch the frontend independently.

Use **Create account**, then sign in to open the upcoming-events dashboard. The current tab keeps its login token in session storage across reloads. Sign out to clear it. Event times use the browser's timezone and prices are displayed in INR. Run `npm run build:web` to produce the frontend bundle in `dist/client`.

### Sign in as the demo admin

After running `npm run admin:create`, sign in to the local frontend with `DEMO_ADMIN_EMAIL` and `DEMO_ADMIN_PASSWORD` from your local `.env`. The dashboard shows the event management controls. The deployed API uses its own credentials and database.

`env:init` generates a random signing secret and demo password on first use. Git ignores `.env`. Repeating `admin:create` with the same credentials preserves the account. If the email belongs to a different account, choose a free demo email in `.env` and rerun the command.

## Databases and tests

The local app uses port 55433 and a persistent Docker volume. Use `docker compose stop db` to stop PostgreSQL while retaining its data. Set `DATABASE_URL` in `.env` to use another PostgreSQL database. The server reads `PORT` and defaults to loopback for `HOST`.

The integration tests use a separate disposable PostgreSQL service on port 55432. Run them from a second terminal.

```sh
npm run db:test:up
npm test
npm run typecheck
npm run db:test:down
```

## Continuous integration

On pushes and pull requests, [CI](https://github.com/AnshPatel1406/Event-Ticket-Booking-System/actions/workflows/ci.yml) starts a fresh Ubuntu runner with Node.js 24 and PostgreSQL 17. After PostgreSQL is healthy, the job installs dependencies from the lockfile, runs the frontend and database integration tests, typechecks the API and client, and builds the frontend. The integration tests apply the SQL migrations inside isolated schemas on the service database.

## Production deployment

1. **Vercel serves the frontend.** It runs `npm run build:web` and publishes `dist/client`. React calls relative paths such as `/api/events`. Vercel forwards these to the AWS API and serves the React entry page for frontend routes such as `/my-bookings`. The API rewrite comes first in [vercel.json](vercel.json).
2. **Duck DNS resolves the API hostname.** The DNS record for `ansh-event-ticket-api.duckdns.org` points to the EC2 public IPv4 address. Vercel uses that address to connect to Caddy over HTTPS. If the instance gets a new public IP after a stop/start, update the DNS record.
3. **EC2 runs the backend.** Caddy manages the HTTPS certificate and forwards requests to Express at `127.0.0.1:3000`. A systemd service runs the API-only entry point, available as `npm run start:api`. Backend releases require updating the EC2 checkout, installing dependencies, applying pending migrations and restarting the service.
4. **RDS stores accounts, events and receipts.** Express connects to the private PostgreSQL endpoint over TLS. The database URL and JWT signing secret live on EC2. An event booking updates the available seats and inserts the receipt together; a failed insert rolls back the seat change.

### Check the AWS API with Postman

Send a **GET** request to [the public events endpoint](https://ansh-event-ticket-api.duckdns.org/api/events) with **No Auth**. The expected result is `401 Unauthorized` with `{"error":"Authentication required."}`. That response confirms the public HTTPS request reached the API's authentication check.

To retrieve events, sign in with an account registered on the live app:

1. Send `POST https://ansh-event-ticket-api.duckdns.org/api/auth/login`. Choose **Body → raw → JSON** and enter your account's `email` and `password` as JSON fields.
2. Copy the `token` from the response. On the events request, select **Authorization → Bearer Token**, paste the token and send again. Expect `200 OK` with the upcoming events.

## Code tour

A React screen sends an `/api` request to Express, which mounts the matching router and passes its query to PostgreSQL.

1. `server/start.ts` opens the database and starts the API. `server/app.ts` shows where each router is mounted.
2. `server/auth/router.ts`, `token.ts` and `require-auth.ts` trace one login from password check to verified buyer ID.
3. `server/migrations/` defines accounts, events and receipts. `server/scripts/migrate.ts` applies changes in order.
4. `server/events/router.ts` handles discovery and admin permissions. Follow a purchase into `server/bookings/reserve.ts` to see how the last seat is protected.
5. `server/bookings/router.ts` reads private history. `cancel.ts` shows how a cancelled receipt returns its seats once.
6. `client/src/main.tsx` opens the client. Follow `App.tsx` into `Dashboard.tsx` or `MyBookings.tsx` to see how each screen uses the API.
7. `server/test/events.test.ts` tests a last-seat race and a failed purchase. `client/src/App.test.tsx` follows the buyer through the screens.

For commands, see [Run the API locally](#run-the-api-locally) for startup, migrations and demo admin setup,
[Run the React frontend](#run-the-react-frontend) for the dashboard, and [Databases and tests](#databases-and-tests) for verification.

## My AI Usage

I used OpenAI Codex to plan the sprints, write failing tests and implement features in small commits. For the last-seat case, I asked for a test where two buyers attempt to book the same seat. The test checks all three outcomes together: one buyer succeeds, the other receives a conflict, and the database contains one booking with zero seats left.

Working test-first gave me a way to check the generated code against the booking rules. During deployment, I used the same approach to trace a request one step at a time. Seeing the expected `401` first from EC2 and then through Vercel helped distinguish a working API route from a successful user login. The [prompt index and shared Codex conversation](prompts/prompts.md) document that process.
