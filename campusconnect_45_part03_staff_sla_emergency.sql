-- CampusConnect 45-feature migration - Part 03 of 05
-- Run parts in numerical order. Safe to re-run; do not skip a failed part.
BEGIN;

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

COMMIT;
