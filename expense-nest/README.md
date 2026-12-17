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

Các route `/expenses` và `/auth/me` cần header `Authorization: Bearer <accessToken>`.
