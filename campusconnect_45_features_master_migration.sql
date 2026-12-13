-- CampusConnect 45-feature roadmap: new additive Supabase migrations
-- IMPORTANT:
-- 1. Export/backup your database before running.
-- 2. This master file contains only the NEW migrations from the current roadmap.
-- 3. It assumes the existing base schema, student_rating_feedback.sql,
--    campusconnect_combined_upgrade.sql and campusconnect_final_completion.sql
--    have already been applied (the project owner previously confirmed these).
-- 4. Run this entire file once in Supabase SQL Editor.
-- 5. Individual migration files remain in the repository for reference.


-- =====================================================================
-- campusconnect_f1_ticket_categories.sql
-- =====================================================================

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



-- =====================================================================
-- campusconnect_f2_ticket_locations.sql
-- =====================================================================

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



-- =====================================================================
-- campusconnect_f3_ticket_activity.sql
-- =====================================================================

-- CampusConnect F3: Ticket timeline / activity log
-- Additive migration. Existing audit_logs remain untouched and continue to be used.
begin;

create table if not exists public.ticket_activity (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  action text not null check(length(trim(action)) between 1 and 80),
  details text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ticket_activity_ticket_created_idx
  on public.ticket_activity(ticket_id, created_at asc);
create index if not exists ticket_activity_user_idx on public.ticket_activity(user_id);

alter table public.ticket_activity enable row level security;
drop policy if exists "Ticket participants read activity" on public.ticket_activity;
create policy "Ticket participants read activity" on public.ticket_activity
for select to authenticated
using(exists(
  select 1 from public.tickets t
  where t.id=ticket_activity.ticket_id
    and (t.created_by=auth.uid() or public.is_staff_or_admin())
));
revoke all on public.ticket_activity from anon, authenticated;
grant select on public.ticket_activity to authenticated;

create or replace function public.campusconnect_log_ticket_activity()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='INSERT' then
    insert into public.ticket_activity(ticket_id,user_id,action,details,metadata)
    values(new.id,coalesce(auth.uid(),new.created_by),'created','Ticket submitted',jsonb_build_object('status',new.status,'priority',new.priority));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.ticket_activity(ticket_id,user_id,action,details,metadata)
    values(new.id,auth.uid(),'status_changed','Status changed from '||old.status||' to '||new.status,
      jsonb_build_object('old_status',old.status,'new_status',new.status));
  end if;

  if new.assigned_to is distinct from old.assigned_to then
    insert into public.ticket_activity(ticket_id,user_id,action,details,metadata)
    values(new.id,auth.uid(),'assigned',case when new.assigned_to is null then 'Ticket unassigned' else 'Ticket assigned to a staff member' end,
      jsonb_build_object('old_assigned_to',old.assigned_to,'new_assigned_to',new.assigned_to));
  end if;

  if new.priority is distinct from old.priority then
    insert into public.ticket_activity(ticket_id,user_id,action,details,metadata)
    values(new.id,auth.uid(),'priority_changed','Priority changed from '||old.priority||' to '||new.priority,
      jsonb_build_object('old_priority',old.priority,'new_priority',new.priority));
  end if;
  return new;
end $$;

drop trigger if exists campusconnect_ticket_activity on public.tickets;
create trigger campusconnect_ticket_activity
after insert or update of status,assigned_to,priority on public.tickets
for each row execute function public.campusconnect_log_ticket_activity();

create or replace function public.campusconnect_log_ticket_reply()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.ticket_activity(ticket_id,user_id,action,details,metadata)
  values(new.ticket_id,new.author_id,'reply_posted',
    case when nullif(trim(new.body),'') is null then 'Attachment or message added' else left(new.body,240) end,
    jsonb_build_object('comment_id',new.id,'has_attachments',coalesce(jsonb_array_length(to_jsonb(new)->'attachments')>0,false)));
  return new;
end $$;

drop trigger if exists campusconnect_ticket_reply_activity on public.ticket_comments;
create trigger campusconnect_ticket_reply_activity
after insert on public.ticket_comments
for each row execute function public.campusconnect_log_ticket_reply();

comment on table public.ticket_activity is 'Append-only timeline of ticket creation, status, assignment, priority and replies.';
commit;



-- =====================================================================
-- campusconnect_f6_ticket_assignment.sql
-- =====================================================================

-- CampusConnect F6: automatic and manual ticket assignment
-- Additive migration; preserves current assignments and tickets.
begin;
alter table public.profiles add column if not exists department_id uuid references public.departments(id) on delete set null;
create index if not exists profiles_department_role_idx on public.profiles(department_id,role);
create index if not exists tickets_assigned_active_idx on public.tickets(assigned_to,status);

-- Automatically choose the least-loaded staff member, preferring matching department.
create or replace function public.campusconnect_auto_assign_ticket()
returns trigger language plpgsql security definer set search_path=public as $$
declare chosen_staff uuid;
begin
 if new.assigned_to is not null then return new; end if;
 select p.id into chosen_staff
 from public.profiles p
 left join lateral (
   select count(*) as workload from public.tickets t
   where t.assigned_to=p.id and t.status not in ('Resolved','Closed')
 ) w on true
 where p.role='staff'
   and (p.department_id is null or new.department_id is null or p.department_id=new.department_id)
 order by case when p.department_id=new.department_id and new.department_id is not null then 0 else 1 end,
          coalesce(w.workload,0),p.created_at,p.id
 limit 1;
 if chosen_staff is null then
   select p.id into chosen_staff from public.profiles p
   left join lateral (select count(*) as workload from public.tickets t where t.assigned_to=p.id and t.status not in ('Resolved','Closed')) w on true
   where p.role='staff' order by coalesce(w.workload,0),p.created_at,p.id limit 1;
 end if;
 if chosen_staff is not null then
   update public.tickets set assigned_to=chosen_staff where id=new.id and assigned_to is null;
 end if;
 return new;
end $$;
drop trigger if exists campusconnect_auto_assign_new_ticket on public.tickets;
create trigger campusconnect_auto_assign_new_ticket
after insert on public.tickets for each row execute function public.campusconnect_auto_assign_ticket();

-- Notify the new assignee after either automatic or manual assignment.
create or replace function public.campusconnect_notify_assignment()
returns trigger language plpgsql security definer set search_path=public as $$
declare assignee_name text;
begin
 if new.assigned_to is not null and new.assigned_to is distinct from old.assigned_to then
   select full_name into assignee_name from public.profiles where id=new.assigned_to;
   insert into public.notifications(user_id,title,message,type,link)
   values(new.assigned_to,'Ticket assigned to you',
     'Ticket '||coalesce(new.ticket_no,'')||' · '||left(new.title,120)||' has been assigned to you.','assignment','tickets');
 end if;
 return new;
end $$;
drop trigger if exists campusconnect_notify_assignment on public.tickets;
create trigger campusconnect_notify_assignment
after update of assigned_to on public.tickets
for each row when (new.assigned_to is distinct from old.assigned_to)
execute function public.campusconnect_notify_assignment();

comment on column public.profiles.department_id is 'Optional staff department used to prefer department-matched automatic ticket assignment.';
commit;



-- =====================================================================
-- campusconnect_f11_bulk_actions.sql
-- =====================================================================

-- F11 Bulk ticket actions: existing ticket columns and staff RLS are reused.
-- This grant is idempotent; the schema already restricts updates to staff/admin via RLS.
grant update(status,priority,assigned_to) on public.tickets to authenticated;



-- =====================================================================
-- campusconnect_f13_saved_filters.sql
-- =====================================================================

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



-- =====================================================================
-- campusconnect_f14_staff_availability.sql
-- =====================================================================

-- CampusConnect F14: staff availability and assignment integration
begin;
create table if not exists public.staff_status(
 user_id uuid primary key references public.profiles(id) on delete cascade,
 status text not null default 'available' check(status in ('available','busy','on_leave')),
 updated_at timestamptz not null default now()
);
alter table public.staff_status enable row level security;
drop policy if exists "Staff read own status and admins read all" on public.staff_status;
create policy "Staff read own status and admins read all" on public.staff_status for select to authenticated
using(user_id=auth.uid() or public.is_admin());
drop policy if exists "Staff update own availability" on public.staff_status;
create policy "Staff update own availability" on public.staff_status for all to authenticated
using(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='staff'))
with check(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='staff'));
grant select,insert,update on public.staff_status to authenticated;

-- Auto-assignment now prefers available staff, avoids staff marked on leave,
-- and retains workload balancing and department preference from F6.
create or replace function public.campusconnect_auto_assign_ticket()
returns trigger language plpgsql security definer set search_path=public as $$
declare chosen_staff uuid;
begin
 if new.assigned_to is not null then return new; end if;
 select p.id into chosen_staff
 from public.profiles p
 left join public.staff_status ss on ss.user_id=p.id
 left join lateral (select count(*) as workload from public.tickets t where t.assigned_to=p.id and t.status not in ('Resolved','Closed')) w on true
 where p.role='staff' and coalesce(ss.status,'available')<>'on_leave'
   and (p.department_id is null or new.department_id is null or p.department_id=new.department_id)
 order by case when coalesce(ss.status,'available')='available' then 0 else 1 end,
          case when p.department_id=new.department_id and new.department_id is not null then 0 else 1 end,
          coalesce(w.workload,0),p.created_at,p.id limit 1;
 if chosen_staff is null then
   select p.id into chosen_staff from public.profiles p
   left join public.staff_status ss on ss.user_id=p.id
   left join lateral (select count(*) as workload from public.tickets t where t.assigned_to=p.id and t.status not in ('Resolved','Closed')) w on true
   where p.role='staff' and coalesce(ss.status,'available')<>'on_leave'
   order by case when coalesce(ss.status,'available')='available' then 0 else 1 end,coalesce(w.workload,0),p.created_at,p.id limit 1;
 end if;
 if chosen_staff is not null then update public.tickets set assigned_to=chosen_staff where id=new.id and assigned_to is null; end if;
 return new;
end $$;
commit;



-- =====================================================================
-- campusconnect_f15_staff_schedule.sql
-- =====================================================================

-- CampusConnect F15: staff working schedules and next-shift SLA start
begin;
create table if not exists public.staff_schedule(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 day_of_week smallint not null check(day_of_week between 0 and 6),
 start_time time not null,
 end_time time not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(start_time<end_time),
 unique(user_id,day_of_week)
);
create index if not exists staff_schedule_user_day_idx on public.staff_schedule(user_id,day_of_week);
alter table public.staff_schedule enable row level security;
drop policy if exists "Staff read own schedule and admins read all" on public.staff_schedule;
create policy "Staff read own schedule and admins read all" on public.staff_schedule for select to authenticated
using(user_id=auth.uid() or public.is_admin());
drop policy if exists "Admins manage staff schedules" on public.staff_schedule;
create policy "Admins manage staff schedules" on public.staff_schedule for all to authenticated
using(public.is_admin()) with check(public.is_admin());
grant select,insert,update,delete on public.staff_schedule to authenticated;

-- Resolve the next shift start for the assigned staff member. Times are interpreted
-- in Asia/Kolkata (campus local time); if no schedule exists, preserve current SLA behavior.
create or replace function public.campusconnect_sla_start_for_staff(staff_id uuid, ticket_created timestamptz)
returns timestamptz language plpgsql stable security definer set search_path=public as $$
declare local_created timestamp; day_offset integer; shift record; candidate timestamptz;
begin
 if staff_id is null or not exists(select 1 from public.staff_schedule where user_id=staff_id) then return ticket_created; end if;
 local_created:=ticket_created at time zone 'Asia/Kolkata';
 for day_offset in 0..7 loop
   for shift in
     select day_of_week,start_time,end_time from public.staff_schedule
     where user_id=staff_id
       and day_of_week=extract(dow from (local_created::date+day_offset))::integer
     order by start_time
   loop
     candidate:=((local_created::date+day_offset)+shift.start_time) at time zone 'Asia/Kolkata';
     if day_offset=0 and local_created::time>=shift.start_time and local_created::time<shift.end_time then
       return ticket_created;
     elsif candidate>=ticket_created then
       return candidate;
     end if;
   end loop;
 end loop;
 return ticket_created;
end $$;

create or replace function public.campusconnect_ticket_lifecycle()
returns trigger language plpgsql security definer set search_path=public as $$
declare sla_start timestamptz;
begin
 if tg_op='INSERT' then
   sla_start:=public.campusconnect_sla_start_for_staff(new.assigned_to,new.created_at);
   new.sla_deadline:=coalesce(new.sla_deadline,sla_start+make_interval(hours=>
     case when new.priority in ('High','Critical') then 4 when new.priority='Low' then 72 else 24 end));
 else
   if new.priority is distinct from old.priority or new.assigned_to is distinct from old.assigned_to then
     sla_start:=public.campusconnect_sla_start_for_staff(new.assigned_to,coalesce(old.created_at,now()));
     new.sla_deadline:=sla_start+make_interval(hours=>
       case when new.priority in ('High','Critical') then 4 when new.priority='Low' then 72 else 24 end);
   end if;
   if new.status in ('Resolved','Closed') and old.status is distinct from new.status then
     new.resolved_at:=coalesce(new.resolved_at,now());
   elsif new.status not in ('Resolved','Closed') then
     new.resolved_at:=null;
   end if;
 end if;
 return new;
end $$;
drop trigger if exists campusconnect_ticket_lifecycle on public.tickets;
create trigger campusconnect_ticket_lifecycle before insert or update of status,priority,assigned_to on public.tickets
for each row execute function public.campusconnect_ticket_lifecycle();
commit;



-- =====================================================================
-- campusconnect_f17_f18_emergency_duplicates.sql
-- =====================================================================

-- CampusConnect F17 Emergency flag + F18 duplicate detection
begin;
set local search_path=public,extensions;
alter table public.tickets add column if not exists is_emergency boolean not null default false;
grant insert(is_emergency) on public.tickets to authenticated;
create index if not exists tickets_emergency_active_idx on public.tickets(is_emergency,status) where is_emergency=true;

create or replace function public.campusconnect_notify_emergency()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.is_emergency then
   insert into public.notifications(user_id,title,message,type,link)
   select p.id,'Emergency ticket raised',coalesce(new.ticket_no,'')||' · '||left(new.title,140),'emergency','emergency'
   from public.profiles p where p.role in ('staff','admin');
 end if;
 return new;
end $$;
drop trigger if exists campusconnect_notify_emergency on public.tickets;
create trigger campusconnect_notify_emergency after insert on public.tickets
for each row when (new.is_emergency=true) execute function public.campusconnect_notify_emergency();

create extension if not exists pg_trgm with schema public;
create index if not exists tickets_title_trgm_idx on public.tickets using gin(title gin_trgm_ops);
create or replace function public.campusconnect_find_similar_tickets(search_title text, search_description text)
returns table(id uuid,ticket_no text,title text,score real)
language sql stable security definer set search_path=public,extensions as $$
 select t.id,t.ticket_no,t.title,
   greatest(similarity(lower(t.title),lower(coalesce(search_title,''))),
            similarity(lower(t.description),lower(coalesce(search_description,''))))::real as score
 from public.tickets t
 where t.created_by=auth.uid()
   and t.status not in ('Resolved','Closed')
   and (similarity(lower(t.title),lower(coalesce(search_title,'')))>=0.28
     or similarity(lower(t.description),lower(coalesce(search_description,'')))>=0.32)
 order by score desc,t.created_at desc limit 5;
$$;
revoke all on function public.campusconnect_find_similar_tickets(text,text) from public,anon;
grant execute on function public.campusconnect_find_similar_tickets(text,text) to authenticated;
commit;



-- =====================================================================
-- campusconnect_f19_ticket_templates.sql
-- =====================================================================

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



-- =====================================================================
-- campusconnect_f26_f27_recurring_merge.sql
-- =====================================================================

-- CampusConnect F26/F27: recurring issue view and safe ticket merging
begin;
create or replace view public.campusconnect_recurring_issues
with (security_invoker=true) as
select coalesce(c.name,t.category) as category,
       t.location,
       d.name as department,
       count(*)::integer as ticket_count,
       min(t.created_at) as first_reported,
       max(t.created_at) as last_reported
from public.tickets t
left join public.ticket_categories c on c.id=t.category_id
left join public.departments d on d.id=t.department_id
where t.created_at>=now()-interval '30 days'
group by coalesce(c.name,t.category),t.location,d.name
having count(*)>=3;
grant select on public.campusconnect_recurring_issues to authenticated;

alter table public.tickets add column if not exists merged_into uuid references public.tickets(id) on delete set null;
create index if not exists tickets_merged_into_idx on public.tickets(merged_into);

create or replace function public.campusconnect_merge_ticket(source_ticket_id uuid,target_ticket_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Administrator access required'; end if;
 if source_ticket_id=target_ticket_id then raise exception 'A ticket cannot be merged into itself'; end if;
 if not exists(select 1 from public.tickets where id=target_ticket_id and merged_into is null) then raise exception 'Destination ticket not found or already merged'; end if;
 update public.tickets set merged_into=target_ticket_id,status='Closed'
 where id=source_ticket_id and merged_into is null and status not in ('Resolved','Closed');
 if not found then raise exception 'Source ticket cannot be merged'; end if;
 insert into public.ticket_activity(ticket_id,user_id,action,details,metadata)
 values(source_ticket_id,auth.uid(),'merged','Ticket merged into another ticket',jsonb_build_object('merged_into',target_ticket_id));
end $$;
revoke all on function public.campusconnect_merge_ticket(uuid,uuid) from public,anon;
grant execute on function public.campusconnect_merge_ticket(uuid,uuid) to authenticated;
commit;



-- =====================================================================
-- campusconnect_f29_f30_notice_status.sql
-- =====================================================================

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



-- =====================================================================
-- campusconnect_f31_f32_data_tools.sql
-- =====================================================================

-- CampusConnect F31/F32: admin data export/import
begin;
create or replace function public.campusconnect_admin_import_tickets(import_rows jsonb)
returns integer language plpgsql security definer set search_path=public as $$
declare item jsonb; owner_id uuid; inserted integer:=0; ticket_status text; ticket_priority text;
begin
 if not public.is_admin() then raise exception 'Administrator access required'; end if;
 if jsonb_typeof(import_rows)<>'array' then raise exception 'Import data must be a JSON array'; end if;
 if jsonb_array_length(import_rows)>1000 then raise exception 'Import is limited to 1000 tickets per batch'; end if;
 for item in select value from jsonb_array_elements(import_rows)
 loop
   if nullif(trim(item->>'title'),'') is null or nullif(trim(item->>'description'),'') is null or nullif(trim(item->>'category'),'') is null then
     raise exception 'Every row must include title, description and category';
   end if;
   owner_id:=auth.uid();
   if nullif(trim(item->>'student_email'),'') is not null then
     select id into owner_id from public.profiles where lower(email)=lower(trim(item->>'student_email')) limit 1;
     if owner_id is null then raise exception 'Student email not found: %',item->>'student_email'; end if;
   end if;
   ticket_status:=coalesce(nullif(item->>'status',''),'Open');
   ticket_priority:=coalesce(nullif(item->>'priority',''),'Medium');
   if ticket_status not in ('Open','Assigned','In Progress','Resolved','Closed') then raise exception 'Invalid ticket status: %',ticket_status; end if;
   if ticket_priority not in ('Low','Medium','High','Critical') then raise exception 'Invalid priority: %',ticket_priority; end if;
   insert into public.tickets(title,description,category,priority,status,location,department_id,created_by)
   values(left(trim(item->>'title'),120),left(trim(item->>'description'),3000),left(trim(item->>'category'),100),ticket_priority,ticket_status,
     nullif(trim(item->>'location'),''),nullif(item->>'department_id','')::uuid,owner_id);
   inserted:=inserted+1;
 end loop;
 return inserted;
end $$;
revoke all on function public.campusconnect_admin_import_tickets(jsonb) from public,anon;
grant execute on function public.campusconnect_admin_import_tickets(jsonb) to authenticated;
commit;



-- =====================================================================
-- campusconnect_f33_f34_f35_security_ops.sql
-- =====================================================================

-- CampusConnect F33 Audit Log, F34 Error Logs, F35 Daily Ticket Limit
begin;
create table if not exists public.audit_log(
 id uuid primary key default gen_random_uuid(),
 user_id uuid references public.profiles(id) on delete set null,
 action text not null,
 table_name text not null,
 record_id text,
 old_data jsonb,
 new_data jsonb,
 created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log(created_at desc);
create index if not exists audit_log_table_record_idx on public.audit_log(table_name,record_id);
alter table public.audit_log enable row level security;
drop policy if exists "Admins read audit log" on public.audit_log;
create policy "Admins read audit log" on public.audit_log for select to authenticated using(public.is_admin());
revoke all on public.audit_log from anon,authenticated;
grant select on public.audit_log to authenticated;
create or replace function public.campusconnect_write_audit_log()
returns trigger language plpgsql security definer set search_path=public as $$
declare old_json jsonb;new_json jsonb;record_key text;action_name text;
begin
 if tg_op='INSERT' then old_json:=null;new_json:=to_jsonb(new);action_name:='INSERT';
 elsif tg_op='UPDATE' then old_json:=to_jsonb(old);new_json:=to_jsonb(new);action_name:='UPDATE';
 else old_json:=to_jsonb(old);new_json:=null;action_name:='DELETE';end if;
 record_key:=coalesce(new_json->>'id',old_json->>'id',new_json->>'ticket_no',old_json->>'ticket_no');
 insert into public.audit_log(user_id,action,table_name,record_id,old_data,new_data)
 values(auth.uid(),action_name,tg_table_name,record_key,old_json,new_json);
 if tg_op='DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists campusconnect_audit_tickets on public.tickets;
create trigger campusconnect_audit_tickets after insert or update or delete on public.tickets for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_departments on public.departments;
create trigger campusconnect_audit_departments after insert or update or delete on public.departments for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_profiles on public.profiles;
create trigger campusconnect_audit_profiles after insert or update or delete on public.profiles for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_categories on public.ticket_categories;
create trigger campusconnect_audit_categories after insert or update or delete on public.ticket_categories for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_locations on public.campus_locations;
create trigger campusconnect_audit_locations after insert or update or delete on public.campus_locations for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_announcements on public.announcements;
create trigger campusconnect_audit_announcements after insert or update or delete on public.announcements for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_service_status on public.service_status;
create trigger campusconnect_audit_service_status after insert or update or delete on public.service_status for each row execute function public.campusconnect_write_audit_log();
create table if not exists public.error_logs(
 id uuid primary key default gen_random_uuid(),
 user_id uuid references public.profiles(id) on delete set null,
 error text not null,
 stack text,
 url text,
 created_at timestamptz not null default now()
);
create index if not exists error_logs_created_idx on public.error_logs(created_at desc);
alter table public.error_logs enable row level security;
drop policy if exists "Users submit own client errors" on public.error_logs;
create policy "Users submit own client errors" on public.error_logs for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "Admins read client errors" on public.error_logs;
create policy "Admins read client errors" on public.error_logs for select to authenticated using(public.is_admin());
grant insert(user_id,error,stack,url) on public.error_logs to authenticated;
grant select on public.error_logs to authenticated;
create or replace function public.campusconnect_enforce_daily_ticket_limit()
returns trigger language plpgsql security definer set search_path=public as $$
declare daily_count integer;
begin
 if public.is_staff_or_admin() then return new; end if;
 select count(*) into daily_count from public.tickets where created_by=new.created_by and created_at>=date_trunc('day',now());
 if daily_count>=10 then raise exception 'Daily ticket limit reached (10 tickets per day). Please contact the campus desk for urgent assistance.'; end if;
 return new;
end $$;
drop trigger if exists campusconnect_daily_ticket_limit on public.tickets;
create trigger campusconnect_daily_ticket_limit before insert on public.tickets for each row execute function public.campusconnect_enforce_daily_ticket_limit();
commit;



-- =====================================================================
-- campusconnect_f45_detailed_csat.sql
-- =====================================================================

-- CampusConnect F45: detailed CSAT survey
begin;
create table if not exists public.feedback_details(
 id uuid primary key default gen_random_uuid(),
 ticket_id uuid not null unique references public.tickets(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 speed_rating integer not null check(speed_rating between 1 and 5),
 behavior_rating integer not null check(behavior_rating between 1 and 5),
 quality_rating integer not null check(quality_rating between 1 and 5),
 comments text,
 created_at timestamptz not null default now()
);
alter table public.feedback_details enable row level security;
drop policy if exists "Ticket owner and staff read CSAT" on public.feedback_details;
create policy "Ticket owner and staff read CSAT" on public.feedback_details for select to authenticated
using(user_id=auth.uid() or public.is_staff_or_admin());
revoke all on public.feedback_details from anon,authenticated;
grant select on public.feedback_details to authenticated;

create or replace function public.campusconnect_submit_ticket_feedback(
 target_ticket_id uuid,overall_rating integer,overall_feedback text,
 speed_rating integer,behavior_rating integer,quality_rating integer,detail_comments text
) returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and role='student') then raise exception 'Student access required'; end if;
 if overall_rating not between 1 and 5 or speed_rating not between 1 and 5 or behavior_rating not between 1 and 5 or quality_rating not between 1 and 5 then raise exception 'All ratings must be between 1 and 5'; end if;
 if not exists(select 1 from public.tickets where id=target_ticket_id and created_by=auth.uid() and status='Resolved' and rating is null) then raise exception 'Only your unrated resolved ticket can be rated'; end if;
 update public.tickets set rating=overall_rating,feedback=overall_feedback where id=target_ticket_id;
 insert into public.feedback_details(ticket_id,user_id,speed_rating,behavior_rating,quality_rating,comments)
 values(target_ticket_id,auth.uid(),speed_rating,behavior_rating,quality_rating,detail_comments);
end $$;
revoke all on function public.campusconnect_submit_ticket_feedback(uuid,integer,text,integer,integer,integer,text) from public,anon;
grant execute on function public.campusconnect_submit_ticket_feedback(uuid,integer,text,integer,integer,integer,text) to authenticated;
commit;

