import argon2 from "argon2";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";
import { clearReportCache } from "../lib/report-cache.js";

const EMAIL = "loadtest@mail.com";
const PASSWORD = "matkhau123";
const TOTAL = Number(process.argv[2] ?? 200_000);
const BATCH = 10_000;
const CATEGORIES = ["food", "transport", "shopping", "bills", "health", "entertainment", "other"];

const user =
  (await prisma.user.findUnique({ where: { email: EMAIL } })) ??
  (await prisma.user.create({ data: { email: EMAIL, passwordHash: await argon2.hash(PASSWORD) } }));

await prisma.expense.deleteMany({ where: { userId: user.id } });

const start = Date.UTC(2026, 0, 1);
const DAY = 24 * 60 * 60 * 1000;
const randomInt = (max: number) => Math.floor(Math.random() * max);

console.time("seed");
for (let done = 0; done < TOTAL; done += BATCH) {
  const data = Array.from({ length: Math.min(BATCH, TOTAL - done) }, () => ({
    userId: user.id,
    amount: BigInt((randomInt(500) + 1) * 1000),
    category: CATEGORIES[randomInt(CATEGORIES.length)],
    date: new Date(start + randomInt(365) * DAY),
  }));
  await prisma.expense.createMany({ data });
  console.log(`${done + data.length}/${TOTAL}`);
}
console.timeEnd("seed");

await clearReportCache(user.id, 2026);
console.log(`Xong: user ${EMAIL} / ${PASSWORD} (id ${user.id})`);

await prisma.$disconnect();
await redis.quit();
