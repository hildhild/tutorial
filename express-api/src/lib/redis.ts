import { Redis } from "ioredis";
import { config } from "../config.js";
import { logger } from "./logger.js";

export const redis = new Redis(config.REDIS_URL);

redis.on("error", (err) => logger.error({ err }, "Lỗi kết nối Redis"));
