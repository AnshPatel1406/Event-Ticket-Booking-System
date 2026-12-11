import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { createTestDatabase } from "./database.js";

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

async function loginAs(role: "user" | "admin") {
  const credentials = { email: `${role}@example.test`, password: "event-test-password" };
  const user = await request(app).post("/api/auth/register").send(credentials).expect(201);
  if (role === "admin") {
    await db.pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [user.body.id]);
  }
  const login = await request(app).post("/api/auth/login").send(credentials).expect(200);
  return `Bearer ${login.body.token}`;
}

function createEvent(authorization: string, body: typeof event) {
  return request(app).post("/api/events").set("Authorization", authorization).send(body);
}

it("forbids a regular user from creating an event", async () => {
  const body = { ...event, code: "DENIED-01" };
  await createEvent(await loginAs("user"), body).expect(403);
  const saved = await db.pool.query("SELECT id FROM events WHERE code = $1", [body.code]);
  expect(saved.rows).toHaveLength(0);
});

it("creates and persists the event for an admin", async () => {
  const response = await createEvent(await loginAs("admin"), event).expect(201);
  expect(response.body.id).toEqual(expect.any(String));
  const saved = await db.pool.query("SELECT * FROM events WHERE id = $1", [response.body.id]);
  expect(saved.rows).toHaveLength(1);
  expect(saved.rows[0]).toMatchObject({
    code: event.code, name: event.name, venue: event.venue, category: event.category,
    starts_at: new Date(event.startsAt), price_minor: event.priceMinor, seats_available: event.seatsAvailable,
  });
});

it("rejects a duplicate event code and preserves the first event", async () => {
  const admin = await loginAs("admin");
  const first = { ...event, code: "DUP-01" };
  const second = { ...first, name: "Replacement concert", seatsAvailable: 10 };
  const created = await createEvent(admin, first).expect(201);
  await createEvent(admin, second).expect(409, { error: "Event code already exists." });

  const saved = await db.pool.query("SELECT id, name, seats_available FROM events WHERE code = $1", [first.code]);
  expect(saved.rows).toEqual([{ id: created.body.id, name: first.name, seats_available: first.seatsAvailable }]);
});

it("lists only upcoming events for a signed-in user", async () => {
  const admin = await loginAs("admin");
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const past = { ...event, code: "PAST", startsAt: new Date(now - day).toISOString() };
  const future = { ...event, code: "FUTURE", startsAt: new Date(now + day).toISOString() };
  await createEvent(admin, past).expect(201);
  const created = await createEvent(admin, future).expect(201);

  const user = await loginAs("user");
  const list = await request(app).get("/api/events").set("Authorization", user).expect(200);
  expect(list.body).toEqual([{ id: created.body.id, ...future }]);
});

it("reserves two seats and saves a confirmed booking at the event price", async () => {
  const admin = await loginAs("admin");
  const created = await createEvent(admin, {
    ...event,
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    priceMinor: 12_500,
    seatsAvailable: 5,
  }).expect(201);
  const eventId = created.body.id;
  const buyer = await loginAs("user");
  const response = await request(app).post(`/api/events/${eventId}/book`)
    .set("Authorization", buyer)
    .send({ tickets: 2 })
    .expect(201);

  expect(response.body.id).toEqual(expect.any(String));
  const inventory = await db.pool.query("SELECT seats_available FROM events WHERE id = $1", [eventId]);
  expect(inventory.rows).toEqual([{ seats_available: 3 }]);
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

async function attemptBooking(body: object, seatsAvailable = 5, past = false) {
  const admin = await loginAs("admin");
  const day = 24 * 60 * 60 * 1000;
  const created = await createEvent(admin, {
    ...event,
    seatsAvailable,
    startsAt: new Date(Date.now() + (past ? -day : day)).toISOString(),
  }).expect(201);
  const eventId = created.body.id;
  const buyer = await loginAs("user");
  const response = await request(app).post(`/api/events/${eventId}/book`)
    .set("Authorization", buyer)
    .send(body);

  const inventory = await db.pool.query("SELECT seats_available FROM events WHERE id = $1", [eventId]);
  expect(inventory.rows).toEqual([{ seats_available: seatsAvailable }]);
  const bookings = await db.pool.query("SELECT id FROM bookings");
  expect(bookings.rows).toHaveLength(0);
  return response;
}

it.each([
  ["missing", {}],
  ["zero", { tickets: 0 }],
  ["negative", { tickets: -1 }],
  ["fractional", { tickets: 1.5 }],
  ["numeric string", { tickets: "2" }],
  ["null", { tickets: null }],
  ["boolean", { tickets: true }],
  ["out-of-range", { tickets: 2_147_483_648 }],
] as const)("rejects a %s ticket quantity without changing inventory", async (_, body) => {
  const response = await attemptBooking(body);
  expect(response.status).toBe(400);
  expect(response.body.error).toMatch(/positive whole number/i);
});

it.each([5, 0])("rejects requests exceeding the %i available seats", async seats => {
  const response = await attemptBooking({ tickets: seats + 1 }, seats);
  expect(response.status).toBe(409);
  expect(response.body).toEqual({ error: "Not enough seats available." });
});

it("rejects a past event even when enough seats remain", async () => {
  const response = await attemptBooking({ tickets: 2 }, 5, true);
  expect(response.status).toBe(409);
  expect(response.body).toEqual({ error: "This event has already started." });
});
