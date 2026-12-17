import { redis } from "./redis.js";
import { config } from "../config.js";

const key = (userId: number, year: number) => `report:monthly:${userId}:${year}`;

export async function cachedReport<T>(userId: number, year: number, load: () => Promise<T>) {
  if (config.REPORT_CACHE_TTL === 0) return load();

  const cached = await redis.get(key(userId, year));
  if (cached) return JSON.parse(cached) as T;

  const report = await load();
  await redis.set(key(userId, year), JSON.stringify(report), "EX", config.REPORT_CACHE_TTL);
  return report;
}

export async function clearReportCache(userId: number, ...years: number[]) {
  await redis.del(...years.map((year) => key(userId, year)));
}
