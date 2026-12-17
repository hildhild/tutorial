# express-api

[![express-api CI](https://github.com/hildhild/tutorial/actions/workflows/express-api.yml/badge.svg)](https://github.com/hildhild/tutorial/actions/workflows/express-api.yml)

REST API quản lý chi tiêu cá nhân: đăng ký/đăng nhập bằng JWT, mỗi người chỉ thấy khoản chi của mình.

Demo: https://express-api-1kpl.onrender.com/health (server free ngủ sau 15 phút, lần gọi đầu chờ khoảng 30–60 giây)

Express 5 · TypeScript · Zod · Prisma 7 · PostgreSQL · Argon2 · Pino · node:test · Docker

## Chạy nhanh bằng Docker

```bash
cp .env.example .env      # sửa JWT_SECRET: openssl rand -hex 32
docker compose up --build -d
curl localhost:8081/health
```

Compose chạy `db` (Postgres), `redis`, `migrate` (áp dụng migration rồi thoát), `api`, `worker` (xử lý job trong hàng đợi) và `nginx` (cổng 8081, chia request cho các bản `api`).

## Deploy (Render)

File [`render.yaml`](../render.yaml) ở gốc repo khai báo web service (Docker, thư mục `express-api`) và Postgres, region Singapore, gói free. Render tự deploy mỗi khi push thay đổi trong `express-api/`.

Gói free không chạy được lệnh trước khi deploy, nên migration chạy từ máy local bằng **External Database URL** (trang database trên Render):

```bash
read -s "DBURL?External Database URL: "; echo
DATABASE_URL="${DBURL}?sslmode=require" npx prisma migrate deploy
```

### Thứ tự khi có migration mới

Render deploy ngay khi push, còn migration chạy bằng tay. Vì vậy:

1. Tạo migration ở local (`npm run db:migrate`), chạy `npm test`.
2. **Chạy migration lên database production trước** (lệnh ở trên). Lúc này code cũ vẫn đang chạy trên schema mới.
3. Push code mới. Render build và chuyển sang code mới.

Giữa bước 2 và 3, code cũ chạy trên schema mới, nên mỗi migration phải **tương thích ngược** (expand → contract):

| Thay đổi | Làm sao cho an toàn |
|---|---|
| Thêm cột | Cho phép `null` hoặc có `@default`, vì code cũ insert không biết cột này |
| Xóa cột | Lần 1: deploy code không còn dùng cột. Lần 2: migration xóa cột |
| Đổi tên cột | Thêm cột mới → code ghi cả hai, đọc cột mới → copy dữ liệu → bỏ cột cũ (nhiều lần deploy) |
| Thêm `NOT NULL` | Lần 1: thêm cột cho phép `null`, code luôn ghi giá trị. Lần 2: điền dữ liệu cũ rồi mới thêm `NOT NULL` |

## Chạy khi phát triển

Yêu cầu: Node.js 24, Docker.

```bash
# 1. PostgreSQL ở cổng 5433, tạo 2 database: dev và test
docker run -d --name expenses-db -e POSTGRES_PASSWORD=dev -p 5433:5432 postgres:16
docker exec expenses-db psql -U postgres -c "create database expense_api;" -c "create database expense_api_test;"

# 2. Biến môi trường
cp .env.example .env                 # đặt JWT_SECRET
cp .env.example .env.test            # đổi DATABASE_URL sang .../expense_api_test, NODE_ENV=test, LOG_LEVEL=silent

# 3. Cài thư viện, tạo bảng
npm install
npm run db:migrate
npx dotenv run -f .env.test -- npx prisma migrate deploy
```

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy ở http://localhost:3000, tự restart khi sửa code |
| `npm run worker:dev` | Chạy worker xử lý hàng đợi (cần Redis), tự restart khi sửa code |
| `npm run summary:run [YYYY-MM]` | Gửi email tổng kết tháng ngay (mặc định tháng trước), cần worker đang chạy |
| `npm run seed:expenses [số dòng]` | Tạo user `loadtest@mail.com` / `matkhau123` với 200.000 khoản chi năm 2026 (chạy lại sẽ xóa và tạo lại) |
| `npm test` | Integration test (database `expense_api_test`) |
| `npm run typecheck` | Kiểm tra kiểu TypeScript |
| `npm run lint` | Kiểm tra code bằng ESLint |
| `npm run db:migrate` | Tạo và áp dụng migration sau khi sửa `prisma/schema.prisma` |
| `npm run db:generate` | Tạo lại Prisma client |
| `npm run build && npm start` | Build ra `dist/` rồi chạy |

## Biến môi trường

| Biến | Bắt buộc | Mặc định | Mô tả |
|---|---|---|---|
| `DATABASE_URL` | ✅ | | Chuỗi kết nối PostgreSQL |
| `JWT_SECRET` | ✅ | | Khóa ký access token, ít nhất 32 ký tự |
| `JWT_EXPIRES_IN` | | `900` | Thời gian sống của access token (giây) |
| `PORT` | | `3000` | |
| `CORS_ORIGIN` | | `http://localhost:5173` | Origin của frontend được phép gọi API |
| `TRUST_PROXY` | | `0` | Số proxy đứng trước app (Render: `1`) để lấy đúng IP người dùng |
| `NODE_ENV` | | `development` | `development` \| `test` \| `production` |
| `LOG_LEVEL` | | `info` | `fatal` … `trace`, `silent` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | | | Bật tracing, gửi trace tới địa chỉ này (Jaeger: `http://localhost:4318`). Bỏ trống = tắt |
| `RATE_LIMIT_DISABLED` | | `false` | `true` = tắt rate limit (chỉ dùng khi đo tải ở máy) |
| `REPORT_CACHE_TTL` | | `300` | Thời gian cache báo cáo (giây), `0` = tắt cache |

## Tracing (OpenTelemetry + Jaeger)

```bash
docker compose up -d jaeger
echo 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318' >> .env
npm run dev
```

Mở http://localhost:16686, chọn service `expense-api`. Với `GET /reports/monthly`:
- Cache miss: `redis get` → `prisma` → `pg.query SELECT` → `redis set`.
- Cache hit: chỉ có `redis get`, không chạm tới Postgres.

## Đo tải (k6)

Kịch bản [load/report.js](load/report.js): 20 người dùng ảo gọi liên tục `GET /reports/monthly?year=2026` trong 30 giây. Ngưỡng: lỗi < 1%, p95 < 200ms.

```bash
brew install k6
npm run seed:expenses
npm run build

# Trước: tắt cache
RATE_LIMIT_DISABLED=true REPORT_CACHE_TTL=0 OTEL_EXPORTER_OTLP_ENDPOINT= LOG_LEVEL=warn npm start
k6 run load/report.js

# Sau: bật cache (mặc định 5 phút)
RATE_LIMIT_DISABLED=true OTEL_EXPORTER_OTLP_ENDPOINT= LOG_LEVEL=warn npm start
k6 run load/report.js
```

Kết quả trên máy dev (MacBook, Postgres và Redis chạy trong Docker, 200.000 khoản chi):

| | p95 | Trung bình | Request/giây | Ngưỡng p95 < 200ms |
|---|---|---|---|---|
| Không cache | 261.66ms | 198.43ms | ~100 | ✗ |
| Có cache Redis | 2.59ms | 1.94ms | ~9.989 | ✓ |

Cache giảm p95 khoảng 100 lần và tăng thông lượng khoảng 100 lần. Request chậm nhất khi có cache (~267ms) là các request đầu tiên, lúc cache còn trống phải query Postgres.

## API

Các route có 🔒 cần header `Authorization: Bearer <accessToken>`.

### Auth

| Method | Path | Body | Mô tả |
|---|---|---|---|
| POST | `/auth/register` | `{ email, password }` | Tạo tài khoản → 201. Email trùng → 409 |
| POST | `/auth/login` | `{ email, password }` | → `{ accessToken, refreshToken, tokenType, expiresIn }` |
| POST | `/auth/refresh` | `{ refreshToken }` | Đổi lấy cặp token mới. Token cũ bị thu hồi; dùng lại token đã thu hồi → thu hồi mọi token của user |
| POST | `/auth/logout` | `{ refreshToken }` | Thu hồi refresh token → 204 |
| GET | `/auth/me` 🔒 | | Thông tin người đang đăng nhập |

`password` 8–128 ký tự. Access token sống 15 phút, refresh token 7 ngày. Rate limit theo IP: `/login` 5 lần sai / 15 phút (đăng nhập đúng không bị tính), `/register` 10 lần / giờ, `/refresh` và `/logout` 30 lần / 15 phút, toàn app 300 request / 15 phút.

### Expenses 🔒

| Method | Path | Mô tả |
|---|---|---|
| GET | `/expenses` | Danh sách → `{ data, meta: { page, limit, total, totalPages } }`. Query: `page`, `limit` (1–100, mặc định 20), `month=2026-12`, `category=food`, `sort` (`id`, `amount`, `date`; thêm `-` để giảm dần) |
| POST | `/expenses` | `{ amount, category?, date? }` → 201. `amount` số nguyên dương; `category` mặc định `other`; `date` dạng `YYYY-MM-DD`, mặc định hôm nay (giờ VN) |
| GET | `/expenses/:id` | Một khoản chi |
| PUT | `/expenses/:id` | Thay toàn bộ khoản chi |
| DELETE | `/expenses/:id` | Xóa → 204 |
| GET | `/reports/monthly?year=2026` | Số khoản và tổng chi theo từng tháng |

Khoản chi của người khác luôn trả 404.

### Khác

| Method | Path | Mô tả |
|---|---|---|
| GET | `/health` | Readiness: `{ status, db, redis }`. Database hoặc Redis lỗi → 503 |
| GET | `/health/live` | Liveness: process còn chạy → `{ status: "ok" }` |

Lỗi luôn có dạng `{ "error": "..." }`: 400 (query/JSON sai), 401, 404, 409, 413, 422 (body sai), 429, 500.

### Ví dụ

```bash
curl -X POST localhost:3000/auth/register -H 'Content-Type: application/json' -d '{"email":"an@mail.com","password":"matkhau123"}'
TOKEN=$(curl -s -X POST localhost:3000/auth/login -H 'Content-Type: application/json' -d '{"email":"an@mail.com","password":"matkhau123"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).accessToken')

curl -X POST localhost:3000/expenses -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"amount":50000,"category":"food"}'
curl "localhost:3000/expenses?month=2026-12&sort=-amount" -H "Authorization: Bearer $TOKEN"
curl "localhost:3000/reports/monthly?year=2026" -H "Authorization: Bearer $TOKEN"
```

## Cấu trúc

```
prisma/schema.prisma      Model User, Expense, RefreshToken
prisma/migrations/        Migration SQL do Prisma tạo
src/server.ts             Khởi động, graceful shutdown
src/app.ts                Ghép middleware và router
src/config.ts             Đọc và kiểm tra biến môi trường bằng Zod
src/routes/               auth, reports (route gọi thẳng Prisma)
src/modules/expenses/     Chia lớp: routes → controller → service → repository, schema Zod
src/middleware/           requireAuth, xử lý lỗi, rate limit
src/lib/                  prisma, logger, HttpError, parseQuery, todayVN
test/                     Integration test (node:test + fetch)
Dockerfile                Multi-stage: base → deps / build → runtime
compose.yaml              db + migrate + api
```
