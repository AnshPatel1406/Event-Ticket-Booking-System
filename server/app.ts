import express from "express";
import { errors } from "jose";
import { verifyAccessToken } from "./auth/token.js";
import type { Pool } from "pg";
import { createAuthRouter } from "./auth/router.js";

export function createApp(pool: Pool) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", createAuthRouter(pool));
  app.get("/api/events", async (req, res) => {
    const token = /^Bearer +([^\s]+)$/i.exec(req.get("Authorization") ?? "")?.[1];
    if (token) {
      try {
        await verifyAccessToken(token);
        res.json([]);
        return;
      } catch (error) {
        if (!(error instanceof errors.JOSEError)) throw error;
      }
    }
    res.set("WWW-Authenticate", "Bearer").status(401).json({ error: "Authentication required." });
  });
  return app;
}
