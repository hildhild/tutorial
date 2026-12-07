import pg from "pg";

// Pool = nhóm kết nối dùng chung: mở sẵn vài kết nối, request nào cần thì mượn, xong trả lại.
// Không mở kết nối mới cho mỗi request vì rất chậm.
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});