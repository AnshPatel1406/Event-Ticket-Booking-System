// Assembles the HTTP API without opening a network port.
// Used by start.ts and by tests that send requests directly to Express.
import express from "express";
import { createEventsRouter } from "./events/router.ts";
import type { Pool } from "pg";
import { createAuthRouter } from "./auth/router.ts";
import { createBookingsRouter } from "./bookings/router.ts";

// Accept a pool from the caller so tests can use their own database schema.
export function createApp(pool: Pool) {
  const app = express();
  // Parse JSON once before dispatching to the three API routers.
  app.use(express.json());
  app.use("/api/auth", createAuthRouter(pool));
  app.use("/api/events", createEventsRouter(pool));
  app.use("/api/bookings", createBookingsRouter(pool));
  return app;
}
