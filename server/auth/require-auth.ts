// Protects the events and bookings routers before requests reach their handlers.
// Uses token.ts to verify the signature and expiry of the supplied bearer token.
import type { RequestHandler } from "express";
import { errors } from "jose";
import { verifyAccessToken } from "./token.ts";

// Pass only a verified account ID to downstream handlers; reject missing or invalid tokens with 401.
export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = /^Bearer +(\S+)$/i.exec(req.get("Authorization") ?? "")?.[1];
  if (token) {
    try {
      const { payload } = await verifyAccessToken(token);
      res.locals.userId = payload.sub;
    } catch (error) {
      // Unexpected server errors must remain distinguishable from invalid credentials.
      if (!(error instanceof errors.JOSEError)) throw error;
      rejectRequest();
      return;
    }
    next();
    return;
  }
  rejectRequest();

  function rejectRequest() {
    res.set("WWW-Authenticate", "Bearer").status(401).json({ error: "Authentication required." });
  }
};
