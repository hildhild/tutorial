import pg from "pg";

// Mặc định pg đổi một số kiểu của Postgres sang JavaScript theo cách dễ gây lỗi, nên ta tự chỉnh:
// - bigint (mã 20): pg trả về chuỗi "50000" vì sợ số quá lớn. Tiền của ta nằm trong giới hạn an toàn → đổi sang number.
pg.types.setTypeParser(20, (v) => Number(v));
// - date (mã 1082): pg đổi "2026-11-02" thành Date lúc 0h theo múi giờ máy → dễ lệch ngày. Giữ nguyên chuỗi.
pg.types.setTypeParser(1082, (v) => v);

// Pool = nhóm kết nối dùng chung: mở sẵn vài kết nối, request nào cần thì mượn, xong trả lại.
// Không mở kết nối mới cho mỗi request vì rất chậm.
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});
