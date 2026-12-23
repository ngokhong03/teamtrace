-- 005_google_auth.sql
-- Liên kết tài khoản Google (Supabase Auth) với thành viên trong dự án.
-- Giữ nguyên tương thích 100% với các thành viên cũ dùng Mã SV/NV + PIN.

alter table members add column if not exists user_id uuid;
alter table members add column if not exists email text not null default '';
alter table members add column if not exists avatar_url text not null default '';

-- Mỗi tài khoản Google tối đa 1 thành viên trong cùng 1 dự án.
create unique index if not exists members_project_user_uidx
  on members(project_id, user_id)
  where user_id is not null;

-- Tăng tốc truy vấn danh sách dự án đã tham gia trên mọi thiết bị.
create index if not exists members_user_id_idx
  on members(user_id)
  where user_id is not null;
