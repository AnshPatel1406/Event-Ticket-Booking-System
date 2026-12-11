import express from "express";
import type { Pool } from "pg";
import { createAuthRouter } from "./auth/router.js";

export function createApp(pool: Pool) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", createAuthRouter(pool));
  return app;
}
