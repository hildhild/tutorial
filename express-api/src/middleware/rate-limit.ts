import { rateLimit, type Options } from "express-rate-limit";
import { config } from "../config.js";

function limiter(windowMinutes: number, limit: number, error: string, extra: Partial<Options> = {}) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error },
    skip: () => config.NODE_ENV === "test",
    ...extra,
  });
}

export const globalLimiter = limiter(15, 300, "Quá nhiều request, thử lại sau");

export const loginLimiter = limiter(15, 5, "Đăng nhập sai quá nhiều lần, thử lại sau 15 phút", {
  skipSuccessfulRequests: true,
});

export const registerLimiter = limiter(60, 10, "Đăng ký quá nhiều lần, thử lại sau 1 giờ");

export const tokenLimiter = limiter(15, 30, "Quá nhiều request làm mới token, thử lại sau");
