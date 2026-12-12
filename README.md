# Event Ticket Booking System

Buyers can search upcoming events, book tickets and cancel before an event starts. Admins can create, edit and archive events or add seats. A booking saves the price paid and reserves seats in one PostgreSQL transaction, so two buyers cannot both claim the last seat.

**[Open the live app on Vercel](https://event-ticket-booking-system-m813.vercel.app/)** · **[Try the public API](https://ansh-event-ticket-api.duckdns.org/api/events)** (returns `401` when signed out)

The React and Tailwind frontend runs on Vercel. The Express API runs on Amazon EC2 and stores bookings in a private Amazon RDS for PostgreSQL database. Duck DNS gives the API its public hostname, and Caddy serves HTTPS on EC2.

To try the buyer flow, create an account, sign in and select an upcoming event with seats available. Book tickets, then open **My Bookings** to see the purchase total or cancel an eligible booking.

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

## My AI Usage

I used OpenAI Codex to plan the sprints, write failing tests and implement features in small commits. For the last-seat case, I asked for a test where two buyers attempt to book the same seat. The test checks all three outcomes together: one buyer succeeds, the other receives a conflict, and the database contains one booking with zero seats left.

Working test-first gave me a way to check the generated code against the booking rules. During deployment, I used the same approach to trace a request one step at a time. Seeing the expected `401` first from EC2 and then through Vercel helped distinguish a working API route from a successful user login. The [prompt index and shared Codex conversation](prompts/prompts.md) document that process.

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
