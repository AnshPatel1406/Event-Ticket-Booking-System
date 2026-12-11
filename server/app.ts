import express from "express";
import type { Pool } from "pg";

export function createApp(_pool: Pool) {
  const app = express();
  app.use(express.json());
  return app;
}
