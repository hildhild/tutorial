import { redis } from "./redis.js";

const TTL_SECONDS = 5 * 60;

const key = (userId: number, year: number) => `report:monthly:${userId}:${year}`;

export async function cachedReport<T>(userId: number, year: number, load: () => Promise<T>) {
  const cached = await redis.get(key(userId, year));
  if (cached) return JSON.parse(cached) as T;

  const report = await load();
  await redis.set(key(userId, year), JSON.stringify(report), "EX", TTL_SECONDS);
  return report;
}

export async function clearReportCache(userId: number, ...years: number[]) {
  await redis.del(...years.map((year) => key(userId, year)));
}
