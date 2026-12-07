-- Tạo bảng expenses (chi tiêu).
-- Chạy: psql "postgres://postgres:dev@localhost:5433/expenses" -f schema.sql
-- "if not exists": chạy lại nhiều lần cũng không lỗi, không mất dữ liệu.

create table if not exists expenses (
  -- id tự tăng 1, 2, 3...; "always" = không cho tự điền id bằng tay
  id        integer generated always as identity primary key,

  -- Tiền lưu số nguyên (đồng), không dùng số thực để tránh sai số kiểu 0.1 + 0.2.
  -- CHECK: database tự từ chối số tiền <= 0, kể cả khi code quên validate.
  amount    bigint  not null check (amount > 0),

  category  text    not null default 'other',

  -- Kiểu date chỉ lưu ngày (không giờ). Mặc định là hôm nay theo giờ Việt Nam.
  -- Không dùng current_date: nó theo múi giờ của database (Docker mặc định là UTC)
  -- → lặp lại đúng lỗi 4 trong code review (0h–7h sáng ra ngày hôm qua).
  date      date    not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date
);
