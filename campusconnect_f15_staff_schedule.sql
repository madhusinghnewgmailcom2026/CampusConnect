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
