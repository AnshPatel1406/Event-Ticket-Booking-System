// Creates signed-in test users with buyer or admin permissions.
// Called by event and booking integration tests to get a real authorization header.
import type { Express } from "express";
import type { Pool } from "pg";
import request from "supertest";

// Use registration and login so requests exercise normal password and token handling.
export async function loginAs(app: Express, pool: Pool, role: "user" | "admin", email = `${role}@example.test`) {
  const credentials = { email, password: "event-test-password" };
  const user = await request(app).post("/api/auth/register").send(credentials).expect(201);
  if (role === "admin") {
    // Grant the role in the fixture because public registration must never create an admin.
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [user.body.id]);
  }
  const login = await request(app).post("/api/auth/login").send(credentials).expect(200);
  return `Bearer ${login.body.token}`;
}
