-- CampusConnect F1: Ticket categories and subcategories
-- Safe additive migration. Existing tickets.category text is preserved and backfilled.
begin;

create table if not exists public.ticket_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  parent_id uuid references public.ticket_categories(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ticket_categories_parent_idx on public.ticket_categories(parent_id);
create index if not exists ticket_categories_department_idx on public.ticket_categories(department_id);
create unique index if not exists ticket_categories_name_parent_uq
  on public.ticket_categories (lower(name), coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid));

alter table public.tickets add column if not exists category_id uuid;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='tickets_category_id_fkey' and conrelid='public.tickets'::regclass) then
    alter table public.tickets add constraint tickets_category_id_fkey
      foreign key (category_id) references public.ticket_categories(id) on delete set null;
  end if;
end $$;
create index if not exists tickets_category_id_idx on public.tickets(category_id);

alter table public.ticket_categories enable row level security;
drop policy if exists "Campus users read active ticket categories" on public.ticket_categories;
create policy "Campus users read active ticket categories" on public.ticket_categories
  for select to authenticated using (is_active or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "Admins manage ticket categories" on public.ticket_categories;
create policy "Admins manage ticket categories" on public.ticket_categories
  for all to authenticated
  using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'))
  with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
grant select, insert, update on public.ticket_categories to authenticated;

-- Seed existing free-text categories without changing existing ticket rows.
insert into public.ticket_categories(name, department_id)
select distinct trim(t.category), min(t.department_id::text)::uuid
from public.tickets t
where nullif(trim(t.category),'') is not null
group by trim(t.category)
on conflict do nothing;

-- Keep the legacy category text and department routing compatible with older UI/reports.
create or replace function public.campusconnect_sync_ticket_category()
returns trigger language plpgsql security definer set search_path=public as $$
declare category_name text; category_department uuid;
begin
  if new.category_id is not null then
    select name, department_id into category_name, category_department
    from public.ticket_categories where id=new.category_id and is_active=true;
    if category_name is null then raise exception 'Selected ticket category is unavailable'; end if;
    new.category := category_name;
    if category_department is not null then new.department_id := category_department; end if;
  end if;
  return new;
end $$;
drop trigger if exists campusconnect_sync_ticket_category on public.tickets;
create trigger campusconnect_sync_ticket_category
before insert or update of category_id on public.tickets
for each row execute function public.campusconnect_sync_ticket_category();

update public.tickets t set category_id=c.id
from public.ticket_categories c
where t.category_id is null and lower(trim(t.category))=lower(c.name) and c.parent_id is null;

comment on table public.ticket_categories is 'Admin-managed ticket categories; parent_id links subcategories.';
comment on column public.tickets.category_id is 'Normalized category reference; legacy category text remains populated for compatibility.';
commit;
