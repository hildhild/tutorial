import { Worker } from "bullmq";
import { connection, type EmailJob } from "./lib/queue.js";
import { logger } from "./lib/logger.js";

const worker = new Worker<EmailJob>(
  "email",
  async (job) => {
    if (job.name === "welcome") {
      logger.info({ jobId: job.id, userId: job.data.userId }, "Gửi email chào mừng (Bài 5 sẽ gửi thật)");
    }
  },
  { connection, concurrency: 5 },
);

worker.on("ready", () => logger.info("Worker sẵn sàng, đang chờ job"));
worker.on("completed", (job) => logger.info({ jobId: job.id, name: job.name }, "Job xong"));
worker.on("failed", (job, err) => logger.error({ jobId: job?.id, name: job?.name, err }, "Job lỗi"));

async function shutdown(signal: string) {
  logger.info(`${signal}: đang tắt worker, chờ các job đang chạy...`);
  await worker.close();
  logger.info("Đã tắt worker");
  process.exit(0);
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
