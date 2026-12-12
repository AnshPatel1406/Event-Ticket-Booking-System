// Checks account creation and duplicate email handling.
// Vitest verifies the public response against persisted account data.
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createTestDatabase } from "./database.js";

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  db = await createTestDatabase();
  app = createApp(db.pool);
});

afterAll(async () => {
  await db?.close();
});

function register(email: string, password: string) {
  return request(app).post("/api/auth/register").send({ email, password });
}

// Registration must produce an ordinary account with a verifiable password hash.
it("registers a customer and persists a verifiable password hash", async () => {
  const email = "attendee@example.test";
  const password = "sample-registration-password";
  const response = await register(email, password);

  expect(response.status).toBe(201);
  expect(response.body).toEqual({ id: expect.any(String), email, role: "user" });

  // Inspect the stored credentials separately from the sanitized public response.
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

// Reusing an email cannot replace the original account.
it("rejects a duplicate email and preserves the original account", async () => {
  const email = "returning@example.test";
  const first = await register(email, "first-password");
  expect(first.status).toBe(201);

  const second = await register(email, "second-password");
  // Verify the conflicting request did not create a second row.
  const saved = await db.pool.query("SELECT id FROM users WHERE email = $1", [email]);
  expect(saved.rows).toEqual([{ id: first.body.id }]);
  expect(second.status).toBe(409);
  expect(second.body).toEqual({ error: "Email already registered." });
});
