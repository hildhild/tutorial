import { rateLimit, type Options } from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";
import { config } from "../config.js";
import { redis } from "../lib/redis.js";

function limiter(
  name: string,
  windowMinutes: number,
  limit: number,
  error: string,
  extra: Partial<Options> = {},
) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error },
    skip: () => config.NODE_ENV === "test" || config.RATE_LIMIT_DISABLED,
    store: new RedisStore({
      prefix: `rl:${name}:`,
      sendCommand: (command: string, ...args: string[]) =>
        redis.call(command, ...args) as Promise<RedisReply>,
    }),
    ...extra,
  });
}

export const globalLimiter = limiter("global", 15, 300, "Quá nhiều request, thử lại sau");

export const loginLimiter = limiter("login", 15, 5, "Đăng nhập sai quá nhiều lần, thử lại sau 15 phút", {
  skipSuccessfulRequests: true,
});

export const registerLimiter = limiter("register", 60, 10, "Đăng ký quá nhiều lần, thử lại sau 1 giờ");

export const tokenLimiter = limiter("token", 15, 30, "Quá nhiều request làm mới token, thử lại sau");
