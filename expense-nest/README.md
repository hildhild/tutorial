# expense-nest

Viết lại `express-api` bằng NestJS 12 (ESM). Dùng chung database, `schema.prisma` và migration với `express-api`.

## Chạy

```bash
cp ../express-api/.env .env        # dùng chung DATABASE_URL, JWT_SECRET
npm install
npm run db:generate                # sinh Prisma Client vào src/generated
npm run start:dev                  # http://localhost:3000
```

Database và migration do `express-api` quản lý (`cd ../express-api && npm run db:migrate`).

## Cấu trúc

| Đường dẫn | Vai trò |
|---|---|
| `src/main.ts` | Khởi động app, bật CORS và shutdown hooks |
| `src/app.module.ts` | Module gốc |
| `src/config.ts` | Schema Zod cho biến môi trường, dùng trong `ConfigModule.forRoot({ validationSchema })` |
| `src/prisma/` | `PrismaModule` (global) và `PrismaService` |
| `src/common/` | `AllExceptionsFilter` (lỗi dạng `{ error }`), `ValidationPipe` (body 422, query 400, param 404) |
| `src/auth/` | `AuthModule`: register, login, refresh, logout, me; `AuthGuard` và `@CurrentUser()` |
| `src/expenses/` | `ExpensesModule`: CRUD khoản chi, validate bằng `@Body/@Query/@Param({ schema })` |
| `src/reports/` | `ReportsModule`: báo cáo theo tháng (không cache) |
| `src/setup-app.ts` | Gắn filter, pipe, CORS; dùng chung cho `main.ts` và test |
| `test/` | Integration test chép từ `express-api` (`auth`, `expenses`), chạy bằng Vitest |
| `prisma.config.ts` | Trỏ tới `../express-api/prisma/schema.prisma` và migration của `express-api` |

## Endpoint

| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/health` | `{ status, db }` |
| POST | `/auth/register` | Đăng ký (201) |
| POST | `/auth/login` | Đăng nhập, trả access + refresh token |
| POST | `/auth/refresh` | Đổi refresh token lấy cặp token mới |
| POST | `/auth/logout` | Thu hồi refresh token (204) |
| GET | `/auth/me` | Thông tin user (cần token) |
| GET | `/expenses` | Danh sách: `page`, `limit`, `month`, `category`, `sort` |
| POST | `/expenses` | Tạo khoản chi (201) |
| GET/PUT/DELETE | `/expenses/:id` | Xem, sửa, xóa (204) |
| GET | `/reports/monthly?year=2026` | Số khoản chi và tổng tiền theo tháng |

Các route `/expenses`, `/reports` và `/auth/me` cần header `Authorization: Bearer <accessToken>`.

## Test

```bash
cp ../express-api/.env.test .env.test   # database expense_api_test (đã migrate từ express-api)
npm run test:e2e
```

`test/auth.test.ts` và `test/expenses.test.ts` giữ nguyên các kiểm tra của `express-api`, chỉ đổi import `node:test` → `vitest`. Các test cần Redis, BullMQ, S3 (`health`, `events`, `exports`, `receipts`) chưa chuyển vì `expense-nest` chưa có các phần đó.
