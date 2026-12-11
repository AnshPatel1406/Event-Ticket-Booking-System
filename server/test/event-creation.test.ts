import { randomBytes, randomUUID } from "node:crypto";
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
  const credentials = { email: `${role}-${randomUUID()}@example.test`, password: "event-creation-password" };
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
