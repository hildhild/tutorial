import { prisma } from "../lib/prisma.js";
import { sendMail } from "../lib/mailer.js";

export async function sendWelcomeEmail(userId: number) {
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
