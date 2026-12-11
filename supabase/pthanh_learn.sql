-- PThanh Learn: tiến độ của các app học (Pre TOEIC, Anh văn căn bản 2, Bơi Không Phao).
-- Mỗi dòng là 1 "tài liệu" của 1 app (giống db của Claude): app + path → data (JSON).
-- Chạy được nhiều lần, không đụng bảng của PThanh Hub.

create table if not exists public.pthanh_learn_docs (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  app        text        not null check (app ~ '^[a-z0-9_-]{1,32}$'),
  path       text        not null check (char_length(path) between 1 and 300),
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, app, path)
);

alter table public.pthanh_learn_docs enable row level security;

drop policy if exists "learn: đọc của mình" on public.pthanh_learn_docs;
drop policy if exists "learn: thêm của mình" on public.pthanh_learn_docs;
drop policy if exists "learn: sửa của mình" on public.pthanh_learn_docs;
drop policy if exists "learn: xóa của mình" on public.pthanh_learn_docs;
create policy "learn: đọc của mình" on public.pthanh_learn_docs for select to authenticated using (user_id = (select auth.uid()));
create policy "learn: thêm của mình" on public.pthanh_learn_docs for insert to authenticated with check (user_id = (select auth.uid()));
create policy "learn: sửa của mình" on public.pthanh_learn_docs for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "learn: xóa của mình" on public.pthanh_learn_docs for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.pthanh_learn_docs to authenticated;

-- Realtime: máy kia sửa thì máy này nhận ngay.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pthanh_learn_docs') then
    alter publication supabase_realtime add table public.pthanh_learn_docs;
  end if;
end $$;

-- Hàm "gõ cửa" cho tác vụ GitHub chạy mỗi 3 ngày, để project miễn phí không bị tạm dừng vì ít hoạt động.
-- Chỉ trả về giờ hiện tại, không đọc dữ liệu của ai.
create or replace function public.pthanh_keepalive()
returns timestamptz
language sql
stable
as $$ select now() $$;
grant execute on function public.pthanh_keepalive() to anon, authenticated;
