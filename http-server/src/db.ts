import pg from "pg";

if (!process.env.DATABASE_URL) {
  throw new Error("Thiếu biến môi trường DATABASE_URL (xem .env.example)");
}

// bigint: mặc định pg trả về chuỗi
pg.types.setTypeParser(20, (v) => Number(v));
// date: mặc định pg đổi thành Date theo múi giờ máy, dễ lệch ngày
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

// Kết nối đang rảnh bị database ngắt: không có listener thì cả tiến trình Node sập
pool.on("error", (err) => console.error("Lỗi kết nối database:", err.message));
