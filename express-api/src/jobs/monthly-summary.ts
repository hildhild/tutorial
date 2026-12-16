import { prisma } from "../lib/prisma.js";
import { sendMail } from "../lib/mailer.js";
import { summaryQueue } from "../lib/queue.js";

const BATCH = 500;

export async function fanOutMonthlySummary(month: string) {
  let cursor = 0;
  let total = 0;

  while (true) {
    const users = await prisma.user.findMany({
      where: { id: { gt: cursor } },
      select: { id: true },
      orderBy: { id: "asc" },
      take: BATCH,
    });
    if (users.length === 0) break;

    await summaryQueue.addBulk(
      users.map((u) => ({
        name: "send",
        data: { userId: u.id, month },
        opts: { jobId: `summary-${month}-${u.id}` },
      })),
    );
    total += users.length;
    cursor = users[users.length - 1].id;
  }

  return `${month}: tạo ${total} job gửi email`;
}

export async function sendMonthlySummary(userId: number, month: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) return "user không còn tồn tại, bỏ qua";

  const start = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);

  const rows = await prisma.expense.groupBy({
    by: ["category"],
    where: { userId, date: { gte: start, lt: end } },
    _sum: { amount: true },
    _count: true,
    orderBy: { _sum: { amount: "desc" } },
  });
  if (rows.length === 0) return "tháng này không có khoản chi, không gửi";

  const money = (n: bigint | null) => `${Number(n ?? 0).toLocaleString("vi-VN")}đ`;
  const total = rows.reduce((sum, r) => sum + (r._sum.amount ?? 0n), 0n);
  const count = rows.reduce((sum, r) => sum + r._count, 0);
  const lines = rows.map((r) => `- ${r.category}: ${money(r._sum.amount)} (${r._count} khoản)`);

  await sendMail(
    user.email,
    `Tổng kết chi tiêu tháng ${month}`,
    `Tháng ${month} bạn chi ${money(total)} cho ${count} khoản:\n\n${lines.join("\n")}`,
  );
  return `đã gửi (${count} khoản)`;
}
