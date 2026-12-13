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
