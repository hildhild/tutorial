import express from "express";
import helmet from "helmet";
import cors from "cors";
import { pinoHttp } from "pino-http";
import { logger } from "./lib/logger.js";
import { config } from "./config.js";
import { globalLimiter } from "./middleware/rate-limit.js";
import { healthRouter } from "./routes/health.js";
import { authRouter } from "./routes/auth.js";
import { expensesRouter } from "./modules/expenses/expenses.routes.js";
import { reportsRouter } from "./routes/reports.js";
import { exportsRouter } from "./modules/exports/exports.routes.js";
import { eventsRouter } from "./routes/events.js";
import { requireAuth } from "./middleware/auth.js";
import { errorHandler, notFound } from "./middleware/error.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", config.TRUST_PROXY);
  app.use(pinoHttp({ logger }));
  app.use(helmet());

  app.use("/health", healthRouter);

  app.use(cors({ origin: config.CORS_ORIGIN }));
  app.use(globalLimiter);
  app.use(express.json({ limit: "1mb" }));

  app.use("/auth", authRouter);
  app.use("/expenses", requireAuth, expensesRouter);
  app.use("/reports", requireAuth, reportsRouter);
  app.use("/exports", requireAuth, exportsRouter);
  app.use("/events", requireAuth, eventsRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
