import type { Response } from "express";
import { redis } from "./redis.js";
import { logger } from "./logger.js";

const CHANNEL = "events";

type AppEvent = { userId: number; type: string; data: unknown };

export async function publishEvent(userId: number, type: string, data: unknown) {
  await redis.publish(CHANNEL, JSON.stringify({ userId, type, data }));
}

const clients = new Map<number, Set<Response>>();
let subscriber: typeof redis | undefined;

async function ensureSubscriber() {
  if (subscriber) return;
  subscriber = redis.duplicate();
  subscriber.on("error", (err) => logger.error({ err }, "Lỗi kết nối Redis (subscriber)"));
  subscriber.on("message", (_channel, message) => {
    const event = JSON.parse(message) as AppEvent;
    for (const res of clients.get(event.userId) ?? []) {
      res.write(`event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
    }
  });
  await subscriber.subscribe(CHANNEL);
}

export async function addClient(userId: number, res: Response) {
  await ensureSubscriber();
  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId)!.add(res);

  res.on("close", () => {
    clients.get(userId)?.delete(res);
    if (clients.get(userId)?.size === 0) clients.delete(userId);
  });
}

export async function closeEvents() {
  for (const set of clients.values()) for (const res of set) res.end();
  clients.clear();
  await subscriber?.quit();
  subscriber = undefined;
}
