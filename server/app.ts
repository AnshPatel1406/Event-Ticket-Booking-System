import express from "express";
import { requireAuth } from "./auth/require-auth.js";
import type { Pool } from "pg";
import { createAuthRouter } from "./auth/router.js";

export function createApp(pool: Pool) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", createAuthRouter(pool));
  app.get("/api/events", requireAuth, (_req, res) => {
    res.json([]);
  });
  return app;
}
