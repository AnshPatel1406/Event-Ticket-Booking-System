# Event Ticket Booking System

The TypeScript API supports registration, JWT login, admin event creation and upcoming-event listing. It uses Express and PostgreSQL.

## Run the API locally

Install Node.js 24 or later and start Docker with Compose v2. From the repository root, run these commands in order.

```sh
npm ci
npm run env:init
npm run db:up
npm run db:migrate
npm run admin:create
npm start
```

The terminal prints the API URL followed by the frontend URL. Open the frontend URL to use the app. Ctrl+C stops both servers. On later runs, start the database, apply pending migrations and run `npm start`.

## Run the React frontend

`npm start` runs Vite alongside Express. Vite normally uses `http://127.0.0.1:5173` and selects another port if needed. It forwards `/api` requests to Express. Use `npm run dev:web` to launch the frontend independently.

Use **Create account**, then sign in to open the upcoming-events dashboard. The current tab keeps its login token in session storage across reloads. Sign out to clear it. Event times use the browser's timezone and prices are displayed in INR. Run `npm run build:web` to produce the frontend bundle in `dist/client`.

## Sign in as the demo admin

Open the local `.env` file and use `DEMO_ADMIN_EMAIL` and `DEMO_ADMIN_PASSWORD` as the `email` and `password` fields of a JSON request to `POST /api/auth/login`. A successful response contains a `token`. Set the HTTP header `Authorization: Bearer <token>` on `GET /api/events` or the admin-only `POST /api/events`.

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
