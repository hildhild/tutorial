create table if not exists expenses (
  id        integer generated always as identity primary key,
  amount    bigint  not null check (amount > 0),
  category  text    not null default 'other',
  -- không dùng current_date vì nó theo múi giờ của database (Docker mặc định UTC)
  date      date    not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date
);

create index if not exists expenses_date_idx on expenses (date);
