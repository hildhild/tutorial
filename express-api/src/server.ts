import { createApp } from "./app.js";
import { config } from "./config.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";
import { closeEvents } from "./lib/events.js";
import { emailQueue, exportQueue, summaryQueue } from "./lib/queue.js";

const server = createApp().listen(config.PORT, () => {
  logger.info(`Chạy tại http://localhost:${config.PORT}`);
});

function shutdown(signal: string) {
  logger.info(`${signal}: đang tắt server...`);
  server.close(async () => {
    await prisma.$disconnect();
    await redis.quit();
    await emailQueue.close();
    await exportQueue.close();
    await summaryQueue.close();
    logger.info("Đã tắt xong");
    process.exit(0);
  });
  server.closeIdleConnections();
  void closeEvents();
  setTimeout(() => {
    logger.error("Quá 10 giây vẫn chưa tắt xong, buộc thoát");
    process.exit(1);
  }, 10_000).unref();
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
