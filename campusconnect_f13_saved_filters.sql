-- CampusConnect F13: per-user saved ticket filters
begin;
create table if not exists public.saved_filters(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 80),
 filter_json jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(user_id, name)
);
create index if not exists saved_filters_user_idx on public.saved_filters(user_id);
alter table public.saved_filters enable row level security;
drop policy if exists "Users manage own saved filters" on public.saved_filters;
create policy "Users manage own saved filters" on public.saved_filters for all to authenticated
using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,update,delete on public.saved_filters to authenticated;
comment on table public.saved_filters is 'Saved ticket queue filter presets owned by each signed-in user.';
commit;
