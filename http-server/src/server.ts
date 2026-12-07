import { createApp } from "./app.js";
import { pool } from "./db.js";

const server = createApp();
const PORT = Number(process.env.PORT ?? 3000);
server.listen(PORT, () => console.log(`Chạy tại http://localhost:${PORT}`));

// Graceful shutdown
function shutdown(signal: string) {
  console.log(`\n${signal}: đang tắt server...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  server.closeIdleConnections();
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
