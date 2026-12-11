import { rateLimit } from "express-rate-limit";
import { config } from "../config.js";

const skip = () => config.NODE_ENV === "test";

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Quá nhiều request, thử lại sau" },
  skip,
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Thử đăng nhập quá nhiều lần, thử lại sau 15 phút" },
  skip,
});
