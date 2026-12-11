import express from "express";
import helmet from "helmet";
import cors from "cors";
import { pinoHttp } from "pino-http";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { config } from "./config.js";
import { globalLimiter } from "./middleware/rate-limit.js";
import { authRouter } from "./routes/auth.js";
import { expensesRouter } from "./modules/expenses/expenses.routes.js";
import { reportsRouter } from "./routes/reports.js";
import { requireAuth } from "./middleware/auth.js";
import { errorHandler, notFound } from "./middleware/error.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", config.TRUST_PROXY);
  app.use(pinoHttp({ logger }));
  app.use(helmet());

  app.get("/health", async (req, res) => {
    try {
      await prisma.$queryRaw`select 1`;
      res.json({ status: "ok", db: "ok" });
    } catch (err) {
      req.log.error({ err }, "Health check: không kết nối được database");
      res.status(503).json({ status: "error", db: "down" });
    }
  });

  app.use(cors({ origin: config.CORS_ORIGIN }));
  app.use(globalLimiter);
  app.use(express.json({ limit: "1mb" }));

  app.use("/auth", authRouter);
  app.use("/expenses", requireAuth, expensesRouter);
  app.use("/reports", requireAuth, reportsRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
