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
