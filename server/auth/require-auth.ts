import type { RequestHandler } from "express";
import { errors } from "jose";
import { verifyAccessToken } from "./token.js";

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = /^Bearer +(\S+)$/i.exec(req.get("Authorization") ?? "")?.[1];
  if (token) {
    try {
      const { payload } = await verifyAccessToken(token);
      res.locals.userId = payload.sub;
    } catch (error) {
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
