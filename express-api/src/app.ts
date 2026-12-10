import express from "express";
import helmet from "helmet";
import cors from "cors";
import { config } from "./config.js";
import { globalLimiter } from "./middleware/rate-limit.js";
import { authRouter } from "./routes/auth.js";
import { expensesRouter } from "./routes/expenses.js";
import { reportsRouter } from "./routes/reports.js";
import { requireAuth } from "./middleware/auth.js";
import { errorHandler, notFound } from "./middleware/error.js";

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.CORS_ORIGIN }));
  app.use(globalLimiter);
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/auth", authRouter);
  app.use("/expenses", requireAuth, expensesRouter);
  app.use("/reports", requireAuth, reportsRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
