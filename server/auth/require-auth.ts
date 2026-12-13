// Protects the events and bookings routers before requests reach their handlers.
// Uses token.ts to verify the signature and expiry of the supplied bearer token.
import type { RequestHandler, Response } from "express";
import { errors } from "jose";
import { verifyAccessToken } from "./token.ts";

function rejectRequest(res: Response) {
  res.set("WWW-Authenticate", "Bearer").status(401).json({ error: "Authentication required." });
}

// Pass only a verified account ID to downstream handlers.
export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = /^Bearer +(\S+)$/i.exec(req.get("Authorization") ?? "")?.[1];
  if (!token) {
    rejectRequest(res);
    return;
  }
  try {
    const { payload } = await verifyAccessToken(token);
    res.locals.userId = payload.sub;
  } catch (error) {
    // A bad signature or expired token is a client error. Other failures go to Express.
    if (!(error instanceof errors.JOSEError)) throw error;
    rejectRequest(res);
    return;
  }
  next();
};
