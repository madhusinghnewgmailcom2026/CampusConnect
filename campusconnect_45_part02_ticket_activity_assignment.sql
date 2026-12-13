-- CampusConnect 45-feature migration - Part 02 of 05
-- Run parts in numerical order. Safe to re-run; do not skip a failed part.
BEGIN;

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
alter table public.profiles add column if not exists department_id uuid references public.departments(id) on delete set null;
create index if not exists profiles_department_role_idx on public.profiles(department_id,role);
create index if not exists tickets_assigned_active_idx on public.tickets(assigned_to,status);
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
grant update(status,priority,assigned_to) on public.tickets to authenticated;

COMMIT;
