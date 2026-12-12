// Checks that rejected purchases leave inventory and booking history intact.
// Vitest drives the Express booking route against an isolated PostgreSQL schema.
import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { createTestDatabase } from "./database.js";
import { loginAs } from "./login-as.js";

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let app: ReturnType<typeof createApp>;
let admin: string;
let buyer: string;

beforeAll(async () => {
  db = await createTestDatabase();
  app = createApp(db.pool);
  vi.stubEnv("JWT_SECRET", randomBytes(32).toString("hex"));
  admin = await loginAs(app, db.pool, "admin");
  buyer = await loginAs(app, db.pool, "user");
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await db?.close();
});

async function attemptBooking(body: object, { seatsAvailable = 5, past = false } = {}) {
  const day = 24 * 60 * 60 * 1000;
  const created = await request(app).post("/api/events").set("Authorization", admin).send({
    code: randomUUID(),
    name: "Evening concert",
    venue: "City Hall",
    category: "concert",
    priceMinor: 12_500,
    seatsAvailable,
    startsAt: new Date(Date.now() + (past ? -day : day)).toISOString(),
  }).expect(201);
  const eventId = created.body.id;
  const response = await request(app).post(`/api/events/${eventId}/book`)
    .set("Authorization", buyer)
    .send(body);

  // Read inventory directly to catch a deduction hidden by an HTTP error.
  const inventory = await db.pool.query("SELECT seats_available FROM events WHERE id = $1", [eventId]);
  expect(inventory.rows).toEqual([{ seats_available: seatsAvailable }]);
  // Look for a receipt independently of the returned status.
  const bookings = await db.pool.query("SELECT id FROM bookings WHERE event_id = $1", [eventId]);
  expect(bookings.rows).toHaveLength(0);
  return response;
}

// Invalid input must fail before either inventory or receipt data changes.
it.each([
  ["missing", {}],
  ["zero", { tickets: 0 }],
  ["negative", { tickets: -1 }],
  ["fractional", { tickets: 1.5 }],
  ["numeric string", { tickets: "2" }],
  ["null", { tickets: null }],
  ["boolean", { tickets: true }],
  ["out-of-range", { tickets: 2_147_483_648 }],
] as const)("rejects invalid ticket quantities (%s) without changing inventory", async (_, body) => {
  const response = await attemptBooking(body);
  expect(response.status).toBe(400);
  expect(response.body.error).toMatch(/positive whole number/i);
});

// Capacity applies even when the event is already sold out.
it.each([5, 0])("rejects requests exceeding the %i available seats", async seats => {
  const response = await attemptBooking({ tickets: seats + 1 }, { seatsAvailable: seats });
  expect(response.status).toBe(409);
  expect(response.body).toEqual({ error: "Not enough seats available." });
});

// Remaining inventory cannot reopen an event after its start time.
it("rejects a past event even when enough seats remain", async () => {
  const response = await attemptBooking({ tickets: 2 }, { past: true });
  expect(response.status).toBe(409);
  expect(response.body).toEqual({ error: "This event has already started." });
});
