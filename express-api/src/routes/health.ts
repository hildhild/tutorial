import { Router } from "express";
import { setTimeout as sleep } from "node:timers/promises";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";

export const healthRouter = Router();

async function withTimeout(promise: Promise<unknown>, ms = 1000) {
  const timeout = sleep(ms, undefined, { ref: false }).then(() => {
    throw new Error(`Quá ${ms}ms không phản hồi`);
  });
  await Promise.race([promise, timeout]);
}

healthRouter.get("/live", (_req, res) => {
  res.json({ status: "ok" });
});

healthRouter.get("/", async (req, res) => {
  const [db, cache] = await Promise.allSettled([
    withTimeout(prisma.$queryRaw`select 1`),
    withTimeout(redis.ping()),
  ]);

  if (db.status === "rejected") req.log.error({ err: db.reason }, "Health check: database lỗi");
  if (cache.status === "rejected") req.log.error({ err: cache.reason }, "Health check: Redis lỗi");

  const ok = db.status === "fulfilled" && cache.status === "fulfilled";
  res.status(ok ? 200 : 503).json({
    status: ok ? "ok" : "error",
    db: db.status === "fulfilled" ? "ok" : "down",
    redis: cache.status === "fulfilled" ? "ok" : "down",
  });
});
