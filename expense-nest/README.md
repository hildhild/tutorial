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
| `prisma.config.ts` | Trỏ tới `../express-api/prisma/schema.prisma` và migration của `express-api` |

## Endpoint

| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/health` | `{ status, db }` |
