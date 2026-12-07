# http-server

REST API quản lý chi tiêu, viết bằng `node:http` + TypeScript (không framework), lưu dữ liệu bằng PostgreSQL.

## Yêu cầu

- Node.js 20+
- Docker
- `psql` (macOS: `brew install libpq && brew link --force libpq`)

## Cài đặt

```bash
# 1. Chạy PostgreSQL (cổng 5433)
docker run -d --name expenses-db -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=expenses -p 5433:5432 postgres:16

# 2. Tạo bảng
psql "postgres://postgres:dev@localhost:5433/expenses" -f schema.sql

# 3. Tạo database cho test
psql "postgres://postgres:dev@localhost:5433/expenses" -c "create database expenses_test;"

# 4. Biến môi trường
cp .env.example .env
echo 'DATABASE_URL=postgres://postgres:dev@localhost:5433/expenses_test' > .env.test

# 5. Cài thư viện
npm install
```

## Chạy

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy server ở http://localhost:3000, tự restart khi sửa code |
| `npm test` | Chạy test (dùng database `expenses_test`) |
| `npm run typecheck` | Kiểm tra lỗi kiểu TypeScript |
| `npm run build && npm start` | Build ra `dist/` rồi chạy |

## API

| Method | Path | Mô tả |
|---|---|---|
| GET | `/expenses` | Danh sách. Query: `month=2026-11`, `category=food`, `sort=-amount` (`id`, `amount`, `date`; dấu `-` = giảm dần), `limit` (1–100, mặc định 20), `offset` (0–1.000.000) |
| POST | `/expenses` | Tạo mới: `{ "amount": 50000, "category": "food", "date": "2026-11-02" }`. `amount` là số nguyên dương (đồng), `category` và `date` không bắt buộc |
| GET | `/expenses/:id` | Lấy một khoản chi |
| PUT | `/expenses/:id` | Thay toàn bộ một khoản chi |
| DELETE | `/expenses/:id` | Xoá |
| GET | `/reports/monthly?year=2026` | Tổng chi và số khoản chi theo từng tháng trong năm (`year` 1900–2100, mặc định năm nay) |

Ví dụ:

```bash
curl -X POST localhost:3000/expenses -H 'Content-Type: application/json' -d '{"amount":50000,"category":"food"}'
curl "localhost:3000/expenses?month=2026-12&sort=-amount"
curl "localhost:3000/reports/monthly?year=2026"
```

Lỗi luôn trả về dạng `{ "error": "..." }` với status 400, 404, 405, 413, 415, 422 hoặc 500.

## Cấu trúc

```
schema.sql          Tạo bảng expenses và index
src/server.ts       Khởi động server, graceful shutdown
src/app.ts          Routes, validate, truy vấn SQL
src/router.ts       Router tự viết (hỗ trợ /expenses/:id)
src/http-utils.ts   Đọc JSON body, gửi JSON response
src/db.ts           Kết nối PostgreSQL (pg Pool)
test/               Test bằng node:test
```
