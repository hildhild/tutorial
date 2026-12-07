import { createApp } from "./app.js";
import { pool } from "./db.js";

const server = createApp();
const PORT = Number(process.env.PORT ?? 3000);
server.listen(PORT, () => console.log(`Chạy tại http://localhost:${PORT}`));

// Graceful shutdown: ngừng nhận kết nối mới, chờ request đang chạy xong
function shutdown(signal: string) {
  console.log(`\n${signal}: đang tắt server...`);
  // Đợi request đang chạy xong, rồi đóng các kết nối database, rồi mới thoát
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  server.closeIdleConnections();
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
