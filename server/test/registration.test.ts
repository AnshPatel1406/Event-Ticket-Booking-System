import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createTestDatabase } from "./database.js";

let db: Awaited<ReturnType<typeof createTestDatabase>>;

beforeAll(async () => {
  db = await createTestDatabase();
});

afterAll(async () => {
  await db?.close();
});

it("registers a customer and persists a verifiable password hash", async () => {
  const email = "attendee@example.test";
  const password = "sample-registration-password";
  const response = await request(createApp(db.pool))
    .post("/api/auth/register")
    .send({ email, password });

  expect(response.status).toBe(201);
  expect(response.body).toEqual({ id: expect.any(String), email, role: "user" });

  const result = await db.pool.query(
    "SELECT id, email, role, password_hash FROM users WHERE email = $1",
    [email],
  );
  expect(result.rows).toHaveLength(1);
  const { password_hash, ...publicUser } = result.rows[0];
  expect(publicUser).toEqual(response.body);
  expect(password_hash).not.toBe(password);
  expect(await bcrypt.compare(password, password_hash)).toBe(true);
});
