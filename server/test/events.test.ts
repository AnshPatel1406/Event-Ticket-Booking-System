// Exercises the event lifecycle from admin setup through purchase and rollback.
// Vitest sends HTTP requests and checks PostgreSQL for the resulting inventory and receipts.
import { randomBytes } from "node:crypto";
import type { ErrorRequestHandler } from "express";
import request from "supertest";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { createTestDatabase } from "./database.js";
import { loginAs } from "./login-as.js";

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let app: ReturnType<typeof createApp>;
const event = {
  code: "LIVE-01", name: "Evening concert", venue: "City Hall", category: "concert",
  startsAt: "2030-08-01T14:30:00.000Z", priceMinor: 12500, seatsAvailable: 80,
};

beforeEach(async () => {
  db = await createTestDatabase();
  app = createApp(db.pool);
  vi.stubEnv("JWT_SECRET", randomBytes(32).toString("hex"));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await db?.close();
});

function createEvent(authorization: string, body: typeof event) {
  return request(app).post("/api/events").set("Authorization", authorization).send(body);
}

// Dashboard write permissions must reflect the user's current database role.
it("advertises event creation on the dashboard only for an admin", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const user = await loginAs(app, db.pool, "user");
  await request(app).get("/api/events").set("Authorization", admin).expect(200).expect("Allow", /\bPOST\b/);
  await request(app).get("/api/events").set("Authorization", user).expect(200).expect("Allow", "GET, HEAD");
});

const editedDetails = {
  code: "MATINEE", name: "Afternoon concert", venue: "Studio", category: "music",
  startsAt: "2031-08-01T10:00:00.000Z", priceMinor: 18_000,
};

// --- Search: vary one field at a time to prove that every active filter applies. ---
it("combines event search filters and enforces date and price boundaries", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const buyer = await loginAs(app, db.pool, "user");
  const from = "2032-03-04T00:00:00.000Z";
  const until = "2032-03-06T00:00:00.000Z";
  const base = { ...event, startsAt: from, priceMinor: 100 };
  const cases = [
    { code: "LOW" }, { code: "HIGH", startsAt: "2032-03-05T23:59:59.999Z", priceMinor: 200 },
    { code: "EARLY", startsAt: "2032-03-03T23:59:59.999Z" }, { code: "LATE", startsAt: until },
    { code: "CHEAP", priceMinor: 99 }, { code: "COSTLY", priceMinor: 201 },
    { code: "NAME", name: "Other" }, { code: "VENUE", venue: "Park" }, { code: "CATEGORY", category: "Film" },
    { code: "ARCHIVED" }, { code: "PAST", startsAt: "2000-01-01T00:00:00Z" },
  ];
  for (const item of cases) {
    const created = await createEvent(admin, { ...base, ...item }).expect(201);
    if (item.code === "ARCHIVED") await request(app).delete("/api/events/" + created.body.id).set("Authorization", admin).expect(204);
  }
  const search = () => request(app).get("/api/events/search").set("Authorization", buyer);
  const text = { name: "EVEN", venue: "hall", category: "CONCERT" };
  const results = await search().query({ ...text, from, until, minPriceMinor: 100, maxPriceMinor: 200 }).expect(200);
  expect(results.body.map((item: typeof event) => item.code)).toEqual(["LOW", "HIGH"]);
  const exact = await search().query({ ...text, minPriceMinor: 100, maxPriceMinor: 100 }).expect(200);
  expect(exact.body.map((item: typeof event) => item.code)).toEqual(["EARLY", "LOW", "LATE"]);
  for (const invalid of [{ from: until, until: from }, { minPriceMinor: 201, maxPriceMinor: 200 },
    { from: "invalid" }, { minPriceMinor: "-1" }]) {
    await search().query(invalid).expect(400);
  }
});

// Restocking must preserve capacity for cancellations and allow a sold-out event to reopen.
it("allows only an admin to add seats and reopens a sold-out event for booking", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const buyer = await loginAs(app, db.pool, "user");
  const created = await createEvent(admin, { ...event, seatsAvailable: 1 }).expect(201);
  const path = `/api/events/${created.body.id}`;
  const book = () => request(app).post(path + "/book").set("Authorization", buyer).send({ tickets: 1 });
  const add = () => request(app).post(path + "/add-seats");
  await book().expect(201);
  await book().expect(409);
  await add().send({ seats: 2 }).expect(401);
  await add().set("Authorization", buyer).send({ seats: 2 }).expect(403);
  for (const seats of [undefined, null, 0, -1, 1.5, "2", 2147483648]) {
    await add().set("Authorization", admin).send({ seats }).expect(400);
  }
  await add().set("Authorization", admin).send({ seats: 2147483647 }).expect(409);
  await book().expect(409);
  await add().set("Authorization", admin).send({ seats: 2 }).expect(200, { seatsAvailable: 2 });
  await book().expect(201);
  await add().set("Authorization", admin).send({ seats: 3 }).expect(200, { seatsAvailable: 4 });
  const list = await request(app).get("/api/events").set("Authorization", buyer).expect(200);
  expect(list.body[0].seatsAvailable).toBe(4);
});

// Archiving closes new sales while leaving the original owner's cancellation right intact.
it("lets only an admin delete an event while preserving receipts and owner cancellation", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const buyer = await loginAs(app, db.pool, "user");
  const created = await createEvent(admin, event).expect(201);
  const path = `/api/events/${created.body.id}`;
  const booking = await request(app).post(path + "/book").set("Authorization", buyer).send({ tickets: 2 }).expect(201);
  const history = () => request(app).get("/api/bookings/me").set("Authorization", buyer).expect(200);
  const before = (await history()).body;
  await request(app).delete(path).expect(401);
  await request(app).delete(path).set("Authorization", buyer).expect(403);
  await request(app).delete(path).set("Authorization", admin).expect(204);
  await request(app).get("/api/events").set("Authorization", buyer).expect(200, []);
  await request(app).post(path + "/book").set("Authorization", buyer).send({ tickets: 1 }).expect(409);
  await request(app).put(path).set("Authorization", admin).send(editedDetails).expect(404);
  const afterArchive = (await history()).body;
  expect(afterArchive[0].confirmationRemainingMs).toBeLessThanOrEqual(before[0].confirmationRemainingMs);
  expect(afterArchive).toEqual([{ ...before[0], confirmationRemainingMs: expect.any(Number) }]);
  await request(app).post(`/api/bookings/${booking.body.id}/cancel`).set("Authorization", buyer).expect(200);
  expect((await history()).body).toEqual([{ ...before[0], status: "cancelled", confirmationRemainingMs: 0 }]);
  await request(app).get("/api/events").set("Authorization", buyer).expect(200, []);
});

// Both anonymous and ordinary buyer edits must leave the stored details unchanged.
it("forbids an anonymous or regular buyer from editing event details", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const buyer = await loginAs(app, db.pool, "user");
  const created = await createEvent(admin, event).expect(201);
  const path = `/api/events/${created.body.id}`;
  await request(app).put(path).send(editedDetails).expect(401);
  await request(app).put(path).set("Authorization", buyer).send(editedDetails).expect(403);
  await request(app).get("/api/events").set("Authorization", buyer)
    .expect(200, [{ id: created.body.id, ...event }]);
});

// Conflicting codes must leave both event records intact.
it("rejects an edit to a duplicate code and leaves both events intact", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const first = await createEvent(admin, event).expect(201);
  const secondEvent = { ...event, code: "SECOND" };
  const second = await createEvent(admin, secondEvent).expect(201);
  await request(app).put(`/api/events/${second.body.id}`).set("Authorization", admin)
    .send({ ...editedDetails, code: event.code }).expect(409, { error: "Event code already exists." });
  const list = await request(app).get("/api/events").set("Authorization", admin).expect(200);
  expect(list.body).toHaveLength(2);
  expect(list.body).toEqual(expect.arrayContaining([
    { ...event, id: first.body.id }, { ...secondEvent, id: second.body.id },
  ]));
});

// A later price change applies only to new purchases.
it("allows an admin edit and preserves receipts purchased before the price change", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const buyer = await loginAs(app, db.pool, "user");
  const created = await createEvent(admin, event).expect(201);
  const path = `/api/events/${created.body.id}`;
  const bookTwo = () => request(app).post(path + "/book").set("Authorization", buyer).send({ tickets: 2 }).expect(201);
  const first = await bookTwo();
  await request(app).put(path).set("Authorization", admin).send(editedDetails).expect(200);
  await request(app).get("/api/events").set("Authorization", buyer)
    .expect(200, [{ id: created.body.id, ...editedDetails, seatsAvailable: event.seatsAvailable - 2 }]);
  const second = await bookTwo();
  const history = await request(app).get("/api/bookings/me").set("Authorization", buyer).expect(200);
  expect(history.body).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: first.body.id, unitPriceMinor: 12500, totalMinor: "25000" }),
    expect.objectContaining({ id: second.body.id, unitPriceMinor: 18000, totalMinor: "36000" }),
  ]));
});

// --- Creation: ordinary buyers must never be able to publish listings. ---
it("forbids a regular user from creating an event", async () => {
  const body = { ...event, code: "DENIED-01" };
  await createEvent(await loginAs(app, db.pool, "user"), body).expect(403);
  // Check storage directly for a write that might have happened before the error response.
  const saved = await db.pool.query("SELECT id FROM events WHERE code = $1", [body.code]);
  expect(saved.rows).toHaveLength(0);
});

// Admin creation must persist every field used to list and book the event.
it("creates and persists the event for an admin", async () => {
  const response = await createEvent(await loginAs(app, db.pool, "admin"), event).expect(201);
  expect(response.body.id).toEqual(expect.any(String));
  // Compare the database record rather than trusting only the response ID.
  const saved = await db.pool.query("SELECT * FROM events WHERE id = $1", [response.body.id]);
  expect(saved.rows).toHaveLength(1);
  expect(saved.rows[0]).toMatchObject({
    code: event.code, name: event.name, venue: event.venue, category: event.category,
    starts_at: new Date(event.startsAt), price_minor: event.priceMinor, seats_available: event.seatsAvailable,
  });
});

// Reusing a code must preserve the first event's identity and inventory.
it("rejects a duplicate event code and preserves the first event", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const first = { ...event, code: "DUP-01" };
  const second = { ...first, name: "Replacement concert", seatsAvailable: 10 };
  const created = await createEvent(admin, first).expect(201);
  await createEvent(admin, second).expect(409, { error: "Event code already exists." });

  // Read back the contested code to verify which event survived.
  const saved = await db.pool.query("SELECT id, name, seats_available FROM events WHERE code = $1", [first.code]);
  expect(saved.rows).toEqual([{ id: created.body.id, name: first.name, seats_available: first.seatsAvailable }]);
});

// Discovery must exclude events that have already started.
it("lists only upcoming events for a signed-in user", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const past = { ...event, code: "PAST", startsAt: new Date(now - day).toISOString() };
  const future = { ...event, code: "FUTURE", startsAt: new Date(now + day).toISOString() };
  await createEvent(admin, past).expect(201);
  const created = await createEvent(admin, future).expect(201);

  const user = await loginAs(app, db.pool, "user");
  const list = await request(app).get("/api/events").set("Authorization", user).expect(200);
  expect(list.body).toEqual([{ id: created.body.id, ...future }]);
});

// --- Purchases: inventory and the saved receipt must agree after a successful sale. ---
it("reserves two seats and saves a confirmed booking at the event price", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const created = await createEvent(admin, {
    ...event,
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    priceMinor: 12_500,
    seatsAvailable: 5,
  }).expect(201);
  const eventId = created.body.id;
  const buyer = await loginAs(app, db.pool, "user");
  const response = await request(app).post(`/api/events/${eventId}/book`)
    .set("Authorization", buyer)
    .send({ tickets: 2 })
    .expect(201);

  expect(response.body.id).toEqual(expect.any(String));
  // Inspect the remaining seats independently of the purchase response.
  const inventory = await db.pool.query("SELECT seats_available FROM events WHERE id = $1", [eventId]);
  expect(inventory.rows).toEqual([{ seats_available: 3 }]);
  // Join the owner to the receipt to verify who paid the captured unit price.
  const saved = await db.pool.query(
    `SELECT b.*, u.email FROM bookings b JOIN users u ON u.id = b.user_id`,
  );
  expect(saved.rows).toHaveLength(1);
  expect(saved.rows[0]).toMatchObject({
    id: response.body.id,
    email: "user@example.test",
    event_id: eventId,
    tickets: 2,
    unit_price_minor: 12_500,
    total_minor: "25000",
    booked_at: expect.any(Date),
    status: "confirmed",
  });
});

async function raceForLastSeat(eventId: string, buyers: string[]) {
  const gate = await db.pool.connect();
  let requests: Promise<request.Response>[] = [];
  try {
    // Hold an event lock while both buyers reach the competing update.
    await gate.query("BEGIN");
    // Use the event row as a gate so the race does not depend on request timing.
    await gate.query("SELECT id FROM events WHERE id = $1 FOR UPDATE", [eventId]);
    requests = buyers.map(async token => request(app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", token)
      .send({ tickets: 1 }));

    // Wait for separate database sessions to contend for this schema's event row.
    await vi.waitFor(async () => {
      const waiting = await gate.query(
        `SELECT DISTINCT pid FROM pg_locks
         WHERE relation = 'events'::regclass AND mode = 'RowExclusiveLock'
           AND granted AND cardinality(pg_blocking_pids(pid)) > 0`,
      );
      expect(waiting.rows).toHaveLength(buyers.length);
    }, { timeout: 3000 });
    // Release the gate without modifying inventory so the buyers can finish.
    await gate.query("ROLLBACK");
    return Promise.all(requests);
  } catch (error) {
    // On fixture failure, release waiting buyers before returning the connection.
    await gate.query("ROLLBACK");
    await Promise.allSettled(requests);
    throw error;
  } finally {
    gate.release();
  }
}

// Exactly one buyer may claim the final seat, even when both requests overlap.
it("awards the last seat to exactly one of two concurrent buyers", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const created = await createEvent(admin, {
    ...event,
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    seatsAvailable: 1,
  }).expect(201);
  const eventId = created.body.id;
  const emails = ["first@example.test", "second@example.test"];
  const buyers = await Promise.all(emails.map(email => loginAs(app, db.pool, "user", email)));

  const responses = await raceForLastSeat(eventId, buyers);
  expect(responses.map(response => response.status).sort()).toEqual([201, 409]);
  const winner = responses.findIndex(response => response.status === 201);
  for (const [index, buyer] of buyers.entries()) {
    const history = await request(app).get("/api/bookings/me").set("Authorization", buyer).expect(200);
    expect(history.body).toHaveLength(1);
    const item = history.body[0];
    expect(item.status).toBe(index === winner ? "confirmed" : "rejected");
    if (index === winner) {
      expect(item.confirmationRemainingMs).toBeGreaterThan(0);
      expect(item.confirmationRemainingMs).toBeLessThanOrEqual(30_000);
    } else {
      expect(item.totalMinor).toBe("0");
      await request(app).post(`/api/bookings/${item.id}/cancel`).set("Authorization", buyer).expect(404);
    }
  }
  // Verify the winner exhausted inventory and the losing attempt did not oversell.
  const inventory = await db.pool.query("SELECT seats_available FROM events WHERE id = $1", [eventId]);
  expect(inventory.rows).toEqual([{ seats_available: 0 }]);
  // Check the persisted receipt belongs to the buyer whose request succeeded.
  const saved = await db.pool.query(
    `SELECT b.id, b.event_id, b.tickets, b.status, u.email
     FROM bookings b JOIN users u ON u.id = b.user_id`,
  );
  expect(saved.rows).toEqual([{
    id: responses[winner].body.id,
    event_id: eventId,
    tickets: 1,
    status: "confirmed",
    email: emails[winner],
  }]);
}, 15_000);

async function rejectBookingInsert() {
  // Report the uncommitted seat count before PostgreSQL rolls back the statement.
  // Run a trigger before receipt insertion to inspect the deduction and force a rollback.
  await db.pool.query(`
    CREATE FUNCTION fail_booking_insert() RETURNS trigger LANGUAGE plpgsql AS $$
    DECLARE remaining integer;
    BEGIN
      SELECT seats_available INTO STRICT remaining FROM events WHERE id = NEW.event_id;
      RAISE EXCEPTION 'Forced booking failure with % seats remaining', remaining;
    END;
    $$;
    CREATE TRIGGER reject_booking BEFORE INSERT ON bookings
      FOR EACH ROW EXECUTE FUNCTION fail_booking_insert();
  `);
  let insertError: unknown;
  // Capture the injected database failure so the test can verify which operation failed.
  const captureError: ErrorRequestHandler = (error, _req, res, _next) => {
    insertError = error;
    res.sendStatus(500);
  };
  app.use(captureError);
  return () => insertError;
}

// A failed insert must undo the preceding seat deduction in the same statement.
it("rolls back the seat deduction when the booking insert fails", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const created = await createEvent(admin, {
    ...event,
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    seatsAvailable: 5,
  }).expect(201);
  const eventId = created.body.id;
  const buyer = await loginAs(app, db.pool, "user");
  const getInsertError = await rejectBookingInsert();

  await request(app).post(`/api/events/${eventId}/book`)
    .set("Authorization", buyer)
    .send({ tickets: 2 })
    .expect(500);
  expect(getInsertError()).toMatchObject({
    code: "P0001",
    message: "Forced booking failure with 3 seats remaining",
  });
  // Read inventory after the failure to verify the database restored the original count.
  const inventory = await db.pool.query("SELECT seats_available FROM events WHERE id = $1", [eventId]);
  expect(inventory.rows).toEqual([{ seats_available: 5 }]);
  // Look for a partial receipt even though the request returned an error.
  const saved = await db.pool.query("SELECT id FROM bookings");
  expect(saved.rows).toHaveLength(0);
});
