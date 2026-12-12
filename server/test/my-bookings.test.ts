// Checks that receipt history belongs only to the signed-in buyer.
// Vitest books through the events API and reads the private bookings endpoint.
import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { createTestDatabase } from "./database.js";
import { loginAs } from "./login-as.js";

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  db = await createTestDatabase();
  app = createApp(db.pool);
  vi.stubEnv("JWT_SECRET", randomBytes(32).toString("hex"));
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await db?.close();
});

// Receipt history must require a session, even for an empty result.
it("requires authentication to view booking history", async () => {
  await request(app).get("/api/bookings/me").expect(401);
});

// Sharing an event must never let one buyer read another buyer's purchase.
it("shows only the signed-in buyer's bookings when two buyers book the same event", async () => {
  const admin = await loginAs(app, db.pool, "admin");
  const event = { code: "LIVE", name: "Concert", venue: "Town Hall", category: "concert",
    startsAt: new Date(Date.now() + 86_400_000).toISOString(), priceMinor: 12500, seatsAvailable: 5 };
  const created = await request(app).post("/api/events").set("Authorization", admin).send(event).expect(201);
  const eventId = created.body.id;
  const buyers = await Promise.all(["first@example.test", "second@example.test"].map(
    email => loginAs(app, db.pool, "user", email),
  ));
  const receipts = [];
  for (const [index, buyer] of buyers.entries()) {
    const tickets = index + 1;
    const booked = await request(app).post(`/api/events/${eventId}/book`)
      .set("Authorization", buyer).send({ tickets }).expect(201);
    receipts.push({ id: booked.body.id, tickets });
  }
  for (const [index, buyer] of buyers.entries()) {
    const history = await request(app).get("/api/bookings/me").set("Authorization", buyer).expect(200);
    expect(history.body).toEqual([expect.objectContaining({
      ...receipts[index], eventId, eventName: event.name, startsAt: event.startsAt,
      status: "confirmed", bookedAt: expect.any(String), unitPriceMinor: event.priceMinor,
      totalMinor: String(receipts[index].tickets * event.priceMinor),
    })]);
  }
  await request(app).get("/api/bookings/me").set("Authorization", admin).expect(200, []);
});
