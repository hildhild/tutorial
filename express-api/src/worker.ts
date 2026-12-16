import { Worker, type Job } from "bullmq";
import {
  connection,
  summaryQueue,
  type EmailJob,
  type ExportJob,
  type SummaryJob,
} from "./lib/queue.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";
import { ensureBucket } from "./lib/storage.js";
import { sendWelcomeEmail } from "./jobs/welcome-email.js";
import { exportCsv, markExportFailed } from "./jobs/export-csv.js";
import { fanOutMonthlySummary, sendMonthlySummary } from "./jobs/monthly-summary.js";
import { previousMonthVN } from "./lib/date.js";

const emailWorker = new Worker<EmailJob>(
  "email",
  async (job) => {
    if (job.name === "welcome") return sendWelcomeEmail(job.data.userId);
    throw new Error(`Không biết xử lý job "${job.name}"`);
  },
  { connection, concurrency: 5 },
);

await ensureBucket();

const exportWorker = new Worker<ExportJob>("export", (job) => exportCsv(job.data.exportId), {
  connection,
  concurrency: 2,
});

exportWorker.on("failed", async (job, err) => {
  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    await markExportFailed(job.data.exportId, err.message);
  }
});

const summaryWorker = new Worker<SummaryJob>(
  "summary",
  async (job) => {
    if (job.name === "fanout") return fanOutMonthlySummary(job.data.month ?? previousMonthVN());
    if (job.name === "send") return sendMonthlySummary(job.data.userId!, job.data.month!);
    throw new Error(`Không biết xử lý job "${job.name}"`);
  },
  { connection, concurrency: 5, limiter: { max: 10, duration: 1000 } },
);

await summaryQueue.upsertJobScheduler(
  "monthly-summary",
  { pattern: "0 8 1 * *", tz: "Asia/Ho_Chi_Minh" },
  { name: "fanout", data: {} },
);
const [scheduler] = await summaryQueue.getJobSchedulers();
logger.info(
  { next: scheduler?.next ? new Date(scheduler.next).toISOString() : null },
  "Lịch tổng kết tháng: 8h sáng ngày 1 (giờ VN)",
);

for (const worker of [emailWorker, exportWorker, summaryWorker]) {
  worker.on("ready", () => logger.info(`Worker "${worker.name}" sẵn sàng`));
  worker.on("completed", (job: Job, result) =>
    logger.info({ queue: worker.name, jobId: job.id, result }, "Job xong"),
  );
  worker.on("failed", (job, err) =>
    logger.error(
      { queue: worker.name, jobId: job?.id, attempt: job?.attemptsMade, err: err.message },
      "Job lỗi",
    ),
  );
}

async function shutdown(signal: string) {
  logger.info(`${signal}: đang tắt worker, chờ các job đang chạy...`);
  await Promise.all([emailWorker.close(), exportWorker.close(), summaryWorker.close()]);
  await summaryQueue.close();
  await prisma.$disconnect();
  await redis.quit();
  logger.info("Đã tắt worker");
  process.exit(0);
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
