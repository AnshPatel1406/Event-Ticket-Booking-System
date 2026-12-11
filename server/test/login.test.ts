import { randomBytes } from "node:crypto";
import { jwtVerify } from "jose";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { createTestDatabase } from "./database.js";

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
