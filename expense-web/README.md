# web

Frontend nhỏ (Vite + React + TS) để thử các API của `express-api` trên trình duyệt.

```bash
npm i
npm run dev      # http://localhost:5173
```

API mặc định ở `http://localhost:3000` (chạy `npm run dev` trong `express-api`). Đổi bằng `VITE_API_URL` trong `.env.local`, ví dụ `VITE_API_URL=http://localhost:8081` khi chạy API bằng Docker Compose.
