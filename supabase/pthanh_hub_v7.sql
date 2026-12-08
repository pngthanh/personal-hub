-- PThanh Hub v7: bảng lưu dữ liệu đồng bộ giữa laptop và điện thoại.
-- Chạy 1 lần trong Supabase → SQL Editor → New query → dán toàn bộ → Run.
-- Không đụng tới bảng personal_hub_state của app web cũ.

create table if not exists public.pthanh_hub_v7 (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.pthanh_hub_v7 enable row level security;

drop policy if exists "pthanh_hub_v7 select own" on public.pthanh_hub_v7;
drop policy if exists "pthanh_hub_v7 insert own" on public.pthanh_hub_v7;
drop policy if exists "pthanh_hub_v7 update own" on public.pthanh_hub_v7;
create policy "pthanh_hub_v7 select own" on public.pthanh_hub_v7 for select to authenticated using (auth.uid() = user_id);
create policy "pthanh_hub_v7 insert own" on public.pthanh_hub_v7 for insert to authenticated with check (auth.uid() = user_id);
create policy "pthanh_hub_v7 update own" on public.pthanh_hub_v7 for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Gộp dữ liệu theo từng phần (học tập, chi tiêu, nhà trọ, xe, thiết bị):
-- phần nào có thời điểm sửa mới hơn thì lấy phần đó, để laptop và điện thoại không ghi đè lên nhau.
create or replace function public.pthanh_hub_v7_merge(p_data jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cur jsonb;
  out_data jsonb;
  s text;
  lt text;
  rt text;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  select data into cur from public.pthanh_hub_v7 where user_id = uid for update;
  if cur is null then
    insert into public.pthanh_hub_v7 (user_id, data) values (uid, p_data)
    on conflict (user_id) do nothing;
    if found then
      return p_data;
    end if;
    select data into cur from public.pthanh_hub_v7 where user_id = uid for update;
  end if;
  out_data := cur;
  if jsonb_typeof(out_data -> 'meta') is distinct from 'object' then
    out_data := jsonb_set(out_data, '{meta}', '{}'::jsonb, true);
  end if;
  if jsonb_typeof(out_data -> 'meta' -> 'updatedAt') is distinct from 'object' then
    out_data := jsonb_set(out_data, '{meta,updatedAt}', '{}'::jsonb, true);
  end if;
  foreach s in array array['study', 'money', 'rent', 'vehicle', 'devices'] loop
    lt := coalesce(p_data -> 'meta' -> 'updatedAt' ->> s, '');
    rt := coalesce(out_data -> 'meta' -> 'updatedAt' ->> s, '');
    if (p_data ? s) and lt > rt then
      out_data := jsonb_set(out_data, array[s], p_data -> s, true);
      out_data := jsonb_set(out_data, array['meta', 'updatedAt', s], to_jsonb(lt), true);
    end if;
  end loop;
  if p_data ? 'version' then
    out_data := jsonb_set(out_data, '{version}', p_data -> 'version', true);
  end if;
  update public.pthanh_hub_v7 set data = out_data, updated_at = now() where user_id = uid;
  return out_data;
end;
$$;

grant execute on function public.pthanh_hub_v7_merge(jsonb) to authenticated;

-- Báo thay đổi tức thì cho thiết bị còn lại (realtime).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pthanh_hub_v7'
  ) then
    alter publication supabase_realtime add table public.pthanh_hub_v7;
  end if;
end $$;
