// Checks the public login contract and the resulting token's claims.
// Vitest calls Express and independently verifies the token with the test secret.
import { randomBytes } from "node:crypto";
import { jwtVerify } from "jose";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { createTestDatabase } from "./database.js";

// A signed response must identify the registered buyer and have a future expiry.
it("logs in a registered user and signs an expiring JWT for their account", async () => {
  const db = await createTestDatabase();
  const secret = randomBytes(32).toString("hex");
  vi.stubEnv("JWT_SECRET", secret);
  try {
    const api = request(createApp(db.pool));
    const credentials = { email: "login@example.test", password: "test-login-password" };
    const user = await api.post("/api/auth/register").send(credentials).expect(201);
    const login = await api.post("/api/auth/login").send(credentials).expect(200);

    const { payload } = await jwtVerify(login.body.token, new TextEncoder().encode(secret), {
      algorithms: ["HS256"],
      subject: user.body.id,
      requiredClaims: ["exp"],
    });
    expect(payload.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  } finally {
    vi.unstubAllEnvs();
    await db.close();
  }
});

// Both failure paths use the same public response to avoid disclosing registered emails.
it("returns the same 401 error without a token for a wrong password and an unknown email", async () => {
  const db = await createTestDatabase();
  try {
    const api = request(createApp(db.pool));
    const credentials = { email: "registered@example.test", password: "registered-password" };
    await api.post("/api/auth/register").send(credentials).expect(201);

    const wrongPassword = await api.post("/api/auth/login")
      .send({ ...credentials, password: "wrong-password" });
    const unknownEmail = await api.post("/api/auth/login")
      .send({ ...credentials, email: "unknown@example.test" });

    for (const response of [wrongPassword, unknownEmail]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: "Invalid email or password." });
    }
  } finally {
    await db.close();
  }
});
