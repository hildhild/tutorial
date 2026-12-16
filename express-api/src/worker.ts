import { Worker, type Job } from "bullmq";
import { connection, type EmailJob, type ExportJob } from "./lib/queue.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { ensureBucket } from "./lib/storage.js";
import { sendWelcomeEmail } from "./jobs/welcome-email.js";
import { exportCsv, markExportFailed } from "./jobs/export-csv.js";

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

for (const worker of [emailWorker, exportWorker]) {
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
  await Promise.all([emailWorker.close(), exportWorker.close()]);
  await prisma.$disconnect();
  logger.info("Đã tắt worker");
  process.exit(0);
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
