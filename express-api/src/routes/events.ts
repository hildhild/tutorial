import { Router } from "express";
import { addClient } from "../lib/events.js";

export const eventsRouter = Router();

eventsRouter.get("/", async (_req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  await addClient(res.locals.userId, res);
  res.write(": connected\n\n");

  const ping = setInterval(() => res.write(": ping\n\n"), 25_000);
  res.on("close", () => clearInterval(ping));
});
