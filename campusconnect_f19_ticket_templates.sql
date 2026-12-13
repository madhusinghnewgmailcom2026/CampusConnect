-- CampusConnect F19: Student ticket templates
begin;
create table if not exists public.ticket_templates(
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 1 and 100),
 category_id uuid references public.ticket_categories(id) on delete set null,
 prefill_json jsonb not null default '{}'::jsonb,
 created_by uuid references public.profiles(id) on delete set null,
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.ticket_templates enable row level security;
drop policy if exists "Campus users read active ticket templates" on public.ticket_templates;
create policy "Campus users read active ticket templates" on public.ticket_templates for select to authenticated
using(is_active or public.is_admin());
drop policy if exists "Admins manage ticket templates" on public.ticket_templates;
create policy "Admins manage ticket templates" on public.ticket_templates for all to authenticated
using(public.is_admin()) with check(public.is_admin());
grant select,insert,update,delete on public.ticket_templates to authenticated;
commit;
