import { Worker } from "bullmq";
import { connection, type EmailJob } from "./lib/queue.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { sendMail } from "./lib/mailer.js";

async function sendWelcomeEmail(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, welcomeEmailSentAt: true },
  });
  if (!user) return "user không còn tồn tại, bỏ qua";
  if (user.welcomeEmailSentAt) return "đã gửi trước đó, bỏ qua";

  await sendMail(
    user.email,
    "Chào mừng bạn đến với Expense API",
    `Xin chào ${user.email},\n\nTài khoản của bạn đã được tạo. Chúc bạn quản lý chi tiêu thật tốt!`,
  );
  await prisma.user.update({ where: { id: userId }, data: { welcomeEmailSentAt: new Date() } });
  return "đã gửi";
}

const worker = new Worker<EmailJob>(
  "email",
  async (job) => {
    if (job.name === "welcome") return sendWelcomeEmail(job.data.userId);
    throw new Error(`Không biết xử lý job "${job.name}"`);
  },
  { connection, concurrency: 5 },
);

worker.on("ready", () => logger.info("Worker sẵn sàng, đang chờ job"));
worker.on("completed", (job, result) =>
  logger.info({ jobId: job.id, name: job.name, result }, "Job xong"),
);
worker.on("failed", (job, err) =>
  logger.error(
    { jobId: job?.id, name: job?.name, attempt: job?.attemptsMade, err: err.message },
    "Job lỗi",
  ),
);

async function shutdown(signal: string) {
  logger.info(`${signal}: đang tắt worker, chờ các job đang chạy...`);
  await worker.close();
  await prisma.$disconnect();
  logger.info("Đã tắt worker");
  process.exit(0);
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
