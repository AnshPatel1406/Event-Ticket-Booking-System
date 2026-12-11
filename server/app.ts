import express from "express";
import { createEventsRouter } from "./events/router.ts";
import type { Pool } from "pg";
import { createAuthRouter } from "./auth/router.ts";
import { createBookingsRouter } from "./bookings/router.ts";

export function createApp(pool: Pool) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", createAuthRouter(pool));
  app.use("/api/events", createEventsRouter(pool));
  app.use("/api/bookings", createBookingsRouter(pool));
  return app;
}
