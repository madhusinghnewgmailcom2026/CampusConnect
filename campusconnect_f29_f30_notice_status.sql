-- CampusConnect F29/F30
begin;
create table if not exists public.announcement_reads(
 announcement_id uuid not null references public.announcements(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 read_at timestamptz not null default now(),
 primary key(announcement_id,user_id)
);
alter table public.announcement_reads enable row level security;
drop policy if exists "Users read own announcement receipts and admins read all" on public.announcement_reads;
create policy "Users read own announcement receipts and admins read all" on public.announcement_reads for select to authenticated using(user_id=auth.uid() or public.is_admin());
drop policy if exists "Users mark announcements as read" on public.announcement_reads;
create policy "Users mark announcements as read" on public.announcement_reads for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "Users update own announcement read receipt" on public.announcement_reads;
create policy "Users update own announcement read receipt" on public.announcement_reads for update to authenticated
using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,update(read_at) on public.announcement_reads to authenticated;
create table if not exists public.service_status(
 id uuid primary key default gen_random_uuid(),
 service_name text not null unique check(length(trim(service_name)) between 1 and 100),
 status text not null default 'Operational' check(status in ('Operational','Degraded','Outage','Maintenance')),
 details text,
 updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now()
);
alter table public.service_status enable row level security;
drop policy if exists "Service status is publicly readable" on public.service_status;
create policy "Service status is publicly readable" on public.service_status for select to anon,authenticated using(true);
drop policy if exists "Admins manage service status" on public.service_status;
create policy "Admins manage service status" on public.service_status for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant select on public.service_status to anon,authenticated;
grant insert,update,delete on public.service_status to authenticated;
commit;
