import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { HttpError } from "../lib/http-error.js";

declare global {
  namespace Express {
    interface Locals {
      userId: number;
    }
  }
}

export const requireAuth: RequestHandler = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new HttpError(401, "Thiếu access token");
  }

  try {
    const payload = jwt.verify(header.slice(7), config.JWT_SECRET, {
      algorithms: ["HS256"],
    }) as jwt.JwtPayload;
    res.locals.userId = Number(payload.sub);
  } catch {
    throw new HttpError(401, "Access token không hợp lệ hoặc đã hết hạn");
  }
  next();
};
