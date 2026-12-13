-- CampusConnect final repair migration
-- Run AFTER schema.sql, security_hardening.sql, campusconnect_45_features_master_migration.sql
-- and campusconnect_combined_upgrade.sql. Safe to re-run; preserves existing records.
begin;

-- Missing fields used by the current frontend and account-request workflow.
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists requested_role text;
alter table public.profiles add column if not exists avatar_path text;
do $$
begin
 if not exists(select 1 from pg_constraint where conname='profiles_requested_role_check' and conrelid='public.profiles'::regclass) then
  alter table public.profiles add constraint profiles_requested_role_check
   check(requested_role in ('staff','admin') or requested_role is null);
 end if;
end $$;
alter table public.ticket_comments add column if not exists attachments jsonb not null default '[]'::jsonb;
alter table public.tickets
  add column if not exists category_id uuid,
  add column if not exists location_id uuid,
  add column if not exists is_emergency boolean not null default false,
  add column if not exists merged_into uuid;

-- Restore a missing profile row for any pre-existing Auth account without changing existing roles.
insert into public.profiles(id,full_name,email,role,requested_role)
select u.id,
       coalesce(nullif(u.raw_user_meta_data->>'full_name',''),'Campus User'),
       u.email,
       'student',
       case when u.raw_user_meta_data->>'requested_role' in ('staff','admin')
            then u.raw_user_meta_data->>'requested_role' else null end
from auth.users u
where not exists(select 1 from public.profiles p where p.id=u.id)
on conflict(id) do nothing;

-- Ensure the reference tables exist even if an earlier feature migration was incomplete.
create table if not exists public.ticket_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(trim(name)) between 1 and 100),
  parent_id uuid references public.ticket_categories(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ticket_categories add column if not exists parent_id uuid references public.ticket_categories(id) on delete set null;
alter table public.ticket_categories add column if not exists department_id uuid references public.departments(id) on delete set null;
alter table public.ticket_categories add column if not exists is_active boolean not null default true;

create table if not exists public.campus_locations (
  id uuid primary key default gen_random_uuid(),
  building text not null,
  floor text,
  room text,
  label text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.campus_locations add column if not exists floor text;
alter table public.campus_locations add column if not exists room text;
alter table public.campus_locations add column if not exists label text;
alter table public.campus_locations add column if not exists is_active boolean not null default true;

create table if not exists public.ticket_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category_id uuid references public.ticket_categories(id) on delete set null,
  prefill_json jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.ticket_templates add column if not exists category_id uuid references public.ticket_categories(id) on delete set null;
alter table public.ticket_templates add column if not exists prefill_json jsonb not null default '{}'::jsonb;
alter table public.ticket_templates add column if not exists created_by uuid references public.profiles(id) on delete set null;
alter table public.ticket_templates add column if not exists is_active boolean not null default true;

-- Add missing foreign keys only when absent.
do $$
begin
  if not exists(select 1 from pg_constraint where conname='tickets_category_id_fkey' and conrelid='public.tickets'::regclass) then
    alter table public.tickets add constraint tickets_category_id_fkey foreign key(category_id) references public.ticket_categories(id) on delete set null;
  end if;
  if not exists(select 1 from pg_constraint where conname='tickets_location_id_fkey' and conrelid='public.tickets'::regclass) then
    alter table public.tickets add constraint tickets_location_id_fkey foreign key(location_id) references public.campus_locations(id) on delete set null;
  end if;
  if not exists(select 1 from pg_constraint where conname='tickets_merged_into_fkey' and conrelid='public.tickets'::regclass) then
    alter table public.tickets add constraint tickets_merged_into_fkey foreign key(merged_into) references public.tickets(id) on delete set null;
  end if;
end $$;

create unique index if not exists ticket_categories_name_parent_uq
  on public.ticket_categories(lower(name),coalesce(parent_id,'00000000-0000-0000-0000-000000000000'::uuid));
create unique index if not exists campus_locations_identity_uq
  on public.campus_locations(lower(building),lower(coalesce(floor,'')),lower(coalesce(room,'')),lower(coalesce(label,'')));
create index if not exists tickets_category_id_idx on public.tickets(category_id);
create index if not exists tickets_location_id_idx on public.tickets(location_id);

-- Role-safe access to reference data.
alter table public.ticket_categories enable row level security;
drop policy if exists "Campus users read active ticket categories" on public.ticket_categories;
create policy "Campus users read active ticket categories" on public.ticket_categories
  for select to authenticated using(is_active or public.is_admin());
drop policy if exists "Admins manage ticket categories" on public.ticket_categories;
create policy "Admins manage ticket categories" on public.ticket_categories
  for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant select,insert,update,delete on public.ticket_categories to authenticated;

alter table public.campus_locations enable row level security;
drop policy if exists "Campus users read active locations" on public.campus_locations;
create policy "Campus users read active locations" on public.campus_locations
  for select to authenticated using(is_active or public.is_admin());
drop policy if exists "Admins manage campus locations" on public.campus_locations;
create policy "Admins manage campus locations" on public.campus_locations
  for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant select,insert,update,delete on public.campus_locations to authenticated;

alter table public.ticket_templates enable row level security;
drop policy if exists "Campus users read active ticket templates" on public.ticket_templates;
create policy "Campus users read active ticket templates" on public.ticket_templates
  for select to authenticated using(is_active or public.is_admin());
drop policy if exists "Admins manage ticket templates" on public.ticket_templates;
create policy "Admins manage ticket templates" on public.ticket_templates
  for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant select,insert,update,delete on public.ticket_templates to authenticated;

-- Default departments and six parent categories. Existing names/records are retained.
insert into public.departments(name,code) values
 ('IT & Network','IT'),('Infrastructure','INFRA'),('Electrical','ELEC'),
 ('Housekeeping','HOUSE'),('Library','LIB'),('Academic Administration','ACADEMIC')
on conflict do nothing;

insert into public.ticket_categories(name,department_id)
select v.category,d.id
from (values
 ('IT & Network','IT & Network'),
 ('Infrastructure','Infrastructure'),
 ('Electrical','Electrical'),
 ('Housekeeping','Housekeeping'),
 ('Library','Library'),
 ('Academic Administration','Academic Administration')
) as v(category,department_name)
join public.departments d on d.name=v.department_name
where not exists(
 select 1 from public.ticket_categories c
 where c.parent_id is null and lower(c.name)=lower(v.category)
);

update public.ticket_categories c
set department_id=d.id
from public.departments d
where c.parent_id is null and c.department_id is null
  and lower(c.name)=lower(d.name);

-- Four standard subcategories under every active main category.
insert into public.ticket_categories(name,parent_id,department_id)
select s.name,p.id,p.department_id
from public.ticket_categories p
cross join (values
 ('Not Working'),('Access / Login'),('Repair / Maintenance'),('Other')
) as s(name)
where p.parent_id is null and p.is_active
on conflict do nothing;

-- Student complaint templates; don't overwrite or duplicate existing templates.
insert into public.ticket_templates(title,category_id,prefill_json,is_active)
select v.title,c.id,
 jsonb_build_object('title',v.prefill_title,'description',v.description,'category_id',c.id,'department_id',c.department_id),
 true
from (values
 ('Wi-Fi / Network issue','Wi-Fi or network is not working','Please describe the network name, building, device and the issue you are experiencing.','IT & Network'),
 ('Classroom Projector issue','Classroom projector issue','Please mention the classroom number, projector condition and the error or symptom.','Infrastructure'),
 ('Library Access issue','Library account or access issue','Please describe the library service, account access issue and any error message.','Library'),
 ('ID Card issue','ID card or student access issue','Please describe whether the ID card is lost, damaged or not providing access.','Academic Administration')
) as v(title,prefill_title,description,category_name)
join public.ticket_categories c on c.parent_id is null and lower(c.name)=lower(v.category_name)
where not exists(select 1 from public.ticket_templates t where lower(t.title)=lower(v.title) and t.is_active);

-- Repair restricted column grants from the older security-hardening script.
-- Students may insert only their own Open tickets; assignment is performed by the database trigger.
drop policy if exists "Signed-in users create own tickets" on public.tickets;
drop policy if exists "Students create own open tickets" on public.tickets;
create policy "Students create own open tickets" on public.tickets
for insert to authenticated with check(
 created_by=auth.uid()
 and status='Open'
 and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='student')
);
revoke insert on public.tickets from authenticated;
grant insert(title,description,category,category_id,priority,is_emergency,location,location_id,department_id,created_by)
on public.tickets to authenticated;

revoke update on public.tickets from authenticated;
grant update(status,priority,department_id,assigned_to) on public.tickets to authenticated;

-- Profile photo upload requires this one additional user-owned column.
revoke update on public.profiles from authenticated;
grant update(full_name,avatar_path) on public.profiles to authenticated;

-- Ticket conversations can store attachment metadata as JSON.
grant select,insert on public.ticket_comments to authenticated;

-- Private storage bucket for profile photos, ticket attachments and Lost & Found images.
insert into storage.buckets(id,name,public,file_size_limit)
values('campusconnect-uploads','campusconnect-uploads',false,52428800)
on conflict(id) do update set public=false,file_size_limit=52428800;

drop policy if exists "CampusConnect uploads read" on storage.objects;
create policy "CampusConnect uploads read" on storage.objects
for select to authenticated using(
 bucket_id='campusconnect-uploads' and (
  ((storage.foldername(name))[1]='profiles' and (storage.foldername(name))[2]=auth.uid()::text)
  or ((storage.foldername(name))[1]='lost-found')
  or ((storage.foldername(name))[1]='tickets' and exists(
    select 1 from public.tickets t
    where t.id::text=(storage.foldername(name))[2]
      and (t.created_by=auth.uid() or public.is_staff_or_admin())
  ))
 )
);

drop policy if exists "CampusConnect uploads insert" on storage.objects;
create policy "CampusConnect uploads insert" on storage.objects
for insert to authenticated with check(
 bucket_id='campusconnect-uploads' and (
  ((storage.foldername(name))[1]='profiles' and (storage.foldername(name))[2]=auth.uid()::text)
  or ((storage.foldername(name))[1]='lost-found' and (storage.foldername(name))[2]=auth.uid()::text)
  or ((storage.foldername(name))[1]='tickets' and (storage.foldername(name))[3]=auth.uid()::text
    and exists(select 1 from public.tickets t where t.id::text=(storage.foldername(name))[2]
      and (t.created_by=auth.uid() or public.is_staff_or_admin())))
 )
);

drop policy if exists "CampusConnect uploads update" on storage.objects;
create policy "CampusConnect uploads update" on storage.objects
for update to authenticated using(
 bucket_id='campusconnect-uploads' and
 ( ((storage.foldername(name))[1]='profiles' and (storage.foldername(name))[2]=auth.uid()::text)
   or ((storage.foldername(name))[1]='lost-found' and (storage.foldername(name))[2]=auth.uid()::text) )
) with check(
 bucket_id='campusconnect-uploads' and
 ( ((storage.foldername(name))[1]='profiles' and (storage.foldername(name))[2]=auth.uid()::text)
   or ((storage.foldername(name))[1]='lost-found' and (storage.foldername(name))[2]=auth.uid()::text) )
);

drop policy if exists "CampusConnect uploads delete" on storage.objects;
create policy "CampusConnect uploads delete" on storage.objects
for delete to authenticated using(
 bucket_id='campusconnect-uploads' and
 ( ((storage.foldername(name))[1]='profiles' and (storage.foldername(name))[2]=auth.uid()::text)
   or ((storage.foldername(name))[1]='lost-found' and (storage.foldername(name))[2]=auth.uid()::text) )
);

commit;

-- Verification summary: at least 6 main categories, 24 standard subcategories and 4 active templates; existing custom categories are retained.
select
 (select count(*) from public.ticket_categories where parent_id is null and is_active) as active_main_categories,
 (select count(*) from public.ticket_categories where parent_id is not null and is_active
   and name in ('Not Working','Access / Login','Repair / Maintenance','Other')) as active_standard_subcategories,
 (select count(*) from public.ticket_templates where is_active) as active_ticket_templates,
 exists(select 1 from storage.buckets where id='campusconnect-uploads' and public=false) as private_upload_bucket_ready;

-- After this migration: sign out and back in, then test each role with separate accounts.
