// Checks ownership, deadlines and seat restoration during cancellation.
// Vitest exercises the bookings API and reads back PostgreSQL state.
import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { createTestDatabase } from "./database.js";
import { loginAs } from "./login-as.js";

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let app: ReturnType<typeof createApp>;
let admin: string;
let owner: string;
let other: string;

beforeAll(async () => {
  db = await createTestDatabase();
  app = createApp(db.pool);
  vi.stubEnv("JWT_SECRET", randomBytes(32).toString("hex"));
  [admin, owner, other] = await Promise.all([
    loginAs(app, db.pool, "admin"), loginAs(app, db.pool, "user"),
    loginAs(app, db.pool, "user", "other@example.test"),
  ]);
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await db?.close();
});

async function bookTwo() {
  const event = await request(app).post("/api/events").set("Authorization", admin).send({
    code: randomUUID(), name: "Concert", venue: "City Hall", category: "concert",
    startsAt: new Date(Date.now() + 86_400_000).toISOString(), seatsAvailable: 5, priceMinor: 12500,
  }).expect(201);
  const booking = await request(app).post(`/api/events/${event.body.id}/book`)
    .set("Authorization", owner).send({ tickets: 2 }).expect(201);
  return { eventId: event.body.id, bookingId: booking.body.id };
}

function cancel(id: string, token: string) {
  return request(app).post(`/api/bookings/${id}/cancel`).set("Authorization", token);
}

async function expectState(id: string, status: string, seats: number) {
  // Read the receipt and event together to check status, inventory and purchase total.
  const result = await db.pool.query(
    `SELECT b.status, e.seats_available, b.total_minor FROM bookings b
     JOIN events e ON e.id = b.event_id WHERE b.id = $1`, [id],
  );
  expect(result.rows).toEqual([{ status, seats_available: seats, total_minor: "25000" }]);
}

// Repeating a successful cancellation must never increase inventory a second time.
it("restores the owner's two seats once and keeps the cancelled receipt", async () => {
  const { bookingId } = await bookTwo();
  await cancel(bookingId, owner).expect(200, { id: bookingId, status: "cancelled" });
  await expectState(bookingId, "cancelled", 5);
  await cancel(bookingId, owner).expect(409);
  await expectState(bookingId, "cancelled", 5);
});

// A buyer cannot discover or change another buyer's receipt through cancellation.
it("rejects anonymous and non-owner requests without changing the booking", async () => {
  const { bookingId } = await bookTwo();
  await request(app).post(`/api/bookings/${bookingId}/cancel`).expect(401);
  await cancel(bookingId, other).expect(404, { error: "Booking not found." });
  await expectState(bookingId, "confirmed", 3);
});

// The start instant itself is already too late to cancel.
it("closes cancellation when the event starts", async () => {
  const { eventId, bookingId } = await bookTwo();
  // Move the event to the database's current time so the test needs no wall-clock delay.
  await db.pool.query("UPDATE events SET starts_at = CURRENT_TIMESTAMP WHERE id = $1", [eventId]);
  await cancel(bookingId, owner).expect(409);
  await expectState(bookingId, "confirmed", 3);
});

// Two overlapping requests may release the seats only once.
it("returns seats once when two cancellation requests arrive together", async () => {
  const { bookingId } = await bookTwo();
  const responses = await Promise.all([cancel(bookingId, owner), cancel(bookingId, owner)]);
  expect(responses.map(response => response.status).sort()).toEqual([200, 409]);
  await expectState(bookingId, "cancelled", 5);
});
