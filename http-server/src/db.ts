import pg from "pg";

// bigint: mặc định pg trả về chuỗi
pg.types.setTypeParser(20, (v) => Number(v));
// date: mặc định pg đổi thành Date theo múi giờ máy, dễ lệch ngày
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});
