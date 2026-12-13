-- CampusConnect F2: Structured ticket locations
-- Safe additive migration. Existing tickets.location text is retained and backfilled.
begin;

create table if not exists public.campus_locations (
  id uuid primary key default gen_random_uuid(),
  building text not null check(length(trim(building)) between 1 and 120),
  floor text,
  room text,
  label text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists campus_locations_active_idx on public.campus_locations(is_active);
create unique index if not exists campus_locations_identity_uq
  on public.campus_locations(lower(building), lower(coalesce(floor,'')), lower(coalesce(room,'')), lower(coalesce(label,'')));

alter table public.tickets add column if not exists location_id uuid;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='tickets_location_id_fkey' and conrelid='public.tickets'::regclass) then
    alter table public.tickets add constraint tickets_location_id_fkey
      foreign key (location_id) references public.campus_locations(id) on delete set null;
  end if;
end $$;
create index if not exists tickets_location_id_idx on public.tickets(location_id);

alter table public.campus_locations enable row level security;
drop policy if exists "Campus users read active locations" on public.campus_locations;
create policy "Campus users read active locations" on public.campus_locations
  for select to authenticated using (is_active or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "Admins manage campus locations" on public.campus_locations;
create policy "Admins manage campus locations" on public.campus_locations
  for all to authenticated
  using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'))
  with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
grant select, insert, update on public.campus_locations to authenticated;

-- Preserve old location labels in a structured record for historical tickets.
insert into public.campus_locations(building,label)
select distinct 'Existing location', trim(t.location)
from public.tickets t
where nullif(trim(t.location),'') is not null
on conflict do nothing;

create or replace function public.campusconnect_sync_ticket_location()
returns trigger language plpgsql security definer set search_path=public as $$
declare loc public.campus_locations%rowtype;
begin
  if new.location_id is not null then
    select * into loc from public.campus_locations where id=new.location_id and is_active=true;
    if loc.id is null then raise exception 'Selected campus location is unavailable'; end if;
    new.location := concat_ws(', ', loc.building, nullif(loc.floor,''), nullif(loc.room,''), nullif(loc.label,''));
  end if;
  return new;
end $$;
drop trigger if exists campusconnect_sync_ticket_location on public.tickets;
create trigger campusconnect_sync_ticket_location
before insert or update of location_id on public.tickets
for each row execute function public.campusconnect_sync_ticket_location();

update public.tickets t set location_id=l.id
from public.campus_locations l
where t.location_id is null and l.building='Existing location' and lower(coalesce(t.location,''))=lower(coalesce(l.label,''));

comment on table public.campus_locations is 'Admin-managed campus buildings, floors and rooms used by ticket forms.';
comment on column public.tickets.location_id is 'Structured campus location reference; legacy location text remains populated.';
commit;
