import { emailQueue, exportQueue, summaryQueue } from "../lib/queue.js";
import { previousMonthVN } from "../lib/date.js";

const month = process.argv[2] ?? previousMonthVN();
await summaryQueue.add("fanout", { month });
console.log(`Đã thêm job fanout cho tháng ${month}`);
await Promise.all([emailQueue.close(), exportQueue.close(), summaryQueue.close()]);
