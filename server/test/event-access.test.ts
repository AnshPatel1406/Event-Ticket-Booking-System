// Checks that the events API accepts only a verified session.
// Vitest obtains a real login token and calls the protected event list.
import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, it, vi } from "vitest";
import { createApp } from "../app.js";
import { createTestDatabase } from "./database.js";

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let app: ReturnType<typeof createApp>;
let token: string;

beforeAll(async () => {
  db = await createTestDatabase();
  vi.stubEnv("JWT_SECRET", randomBytes(32).toString("hex"));
  app = createApp(db.pool);
  const credentials = { email: "visitor@example.test", password: "event-access-password" };
  await request(app).post("/api/auth/register").send(credentials).expect(201);
  const login = await request(app).post("/api/auth/login").send(credentials).expect(200);
  token = login.body.token;
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await db?.close();
});

// A direct request without a session must stop at authentication.
it("rejects an events request without a bearer token", async () => {
  await request(app).get("/api/events").expect(401);
});

// Changing even one signature character must invalidate the token.
it("rejects a JWT with an invalid signature", async () => {
  const [header, payload, signature] = token.split(".");
  const changedSignature = (signature.startsWith("A") ? "B" : "A") + signature.slice(1);
  await request(app).get("/api/events")
    .set("Authorization", `Bearer ${header}.${payload}.${changedSignature}`).expect(401);
});

// A token from the public login endpoint must work on the protected list.
it("allows the events request with the token issued at login", async () => {
  await request(app).get("/api/events").set("Authorization", `Bearer ${token}`).expect(200);
});
