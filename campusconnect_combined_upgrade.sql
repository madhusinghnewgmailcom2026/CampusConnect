-- CampusConnect combined upgrade (Features 2-13)
-- Run once in Supabase SQL Editor. Feature 1 rating columns remain unchanged.
begin;

alter table public.tickets
  add column if not exists sla_deadline timestamptz,
  add column if not exists resolved_at timestamptz,
  add column if not exists reopened_count integer not null default 0,
  add column if not exists reopened_at timestamptz,
  add column if not exists escalated boolean not null default false,
  add column if not exists escalated_at timestamptz;

create or replace function public.campusconnect_ticket_lifecycle()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='INSERT' then
    new.sla_deadline := coalesce(new.sla_deadline, new.created_at + make_interval(hours =>
      case when new.priority in ('High','Critical') then 4
           when new.priority='Low' then 72 else 24 end));
  elsif new.priority is distinct from old.priority and old.status not in ('Resolved','Closed') then
    new.sla_deadline := coalesce(old.created_at,now()) + make_interval(hours =>
      case when new.priority in ('High','Critical') then 4
           when new.priority='Low' then 72 else 24 end);
  end if;
  if new.status in ('Resolved','Closed') and old.status is distinct from new.status then
    new.resolved_at := coalesce(new.resolved_at,now());
  elsif new.status not in ('Resolved','Closed') then
    new.resolved_at := null;
  end if;
  return new;
end $$;
drop trigger if exists campusconnect_ticket_lifecycle on public.tickets;
create trigger campusconnect_ticket_lifecycle before insert or update of status,priority on public.tickets
for each row execute function public.campusconnect_ticket_lifecycle();

update public.tickets set sla_deadline = created_at + make_interval(hours =>
  case when priority in ('High','Critical') then 4 when priority='Low' then 72 else 24 end)
where sla_deadline is null;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'info',
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications for select to authenticated using(user_id=auth.uid());
drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
revoke update on public.notifications from authenticated;
grant select,update(is_read) on public.notifications to authenticated;

create or replace function public.campusconnect_notify_ticket_change()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status is distinct from old.status then
    insert into public.notifications(user_id,title,message,type,link)
    values(old.created_by,'Ticket status updated', 'Your ticket '||coalesce(new.ticket_no,'')||' is now '||new.status,'status','tickets');
  end if;
  return new;
end $$;
drop trigger if exists campusconnect_notify_ticket_change on public.tickets;
create trigger campusconnect_notify_ticket_change after update of status on public.tickets
for each row when (old.status is distinct from new.status)
execute function public.campusconnect_notify_ticket_change();

create or replace function public.campusconnect_notify_comment()
returns trigger language plpgsql security definer set search_path=public as $$
declare owner_id uuid; assignee_id uuid;
begin
  select created_by,assigned_to into owner_id,assignee_id from public.tickets where id=new.ticket_id;
  if owner_id is not null and owner_id<>new.author_id then
    insert into public.notifications(user_id,title,message,type,link)
    values(owner_id,'New ticket reply',left(new.body,180),'reply','tickets');
  end if;
  if assignee_id is not null and assignee_id<>new.author_id and assignee_id<>owner_id then
    insert into public.notifications(user_id,title,message,type,link)
    values(assignee_id,'New ticket message',left(new.body,180),'reply','tickets');
  end if;
  return new;
end $$;
drop trigger if exists campusconnect_notify_comment on public.ticket_comments;
create trigger campusconnect_notify_comment after insert on public.ticket_comments
for each row execute function public.campusconnect_notify_comment();

create table if not exists public.ticket_notes(
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  note text not null check(length(note) between 1 and 3000),
  created_at timestamptz not null default now()
);
alter table public.ticket_notes enable row level security;
drop policy if exists "Staff read ticket notes" on public.ticket_notes;
create policy "Staff read ticket notes" on public.ticket_notes for select to authenticated
using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('staff','admin')));
drop policy if exists "Staff add ticket notes" on public.ticket_notes;
create policy "Staff add ticket notes" on public.ticket_notes for insert to authenticated
with check(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('staff','admin')));
grant select,insert on public.ticket_notes to authenticated;

create table if not exists public.canned_responses(
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  department_id uuid references public.departments(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.canned_responses enable row level security;
drop policy if exists "Authenticated read canned responses" on public.canned_responses;
create policy "Authenticated read canned responses" on public.canned_responses for select to authenticated using(true);
drop policy if exists "Staff manage canned responses" on public.canned_responses;
create policy "Staff manage canned responses" on public.canned_responses for all to authenticated
using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('staff','admin')))
with check(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('staff','admin')));
grant select,insert,update,delete on public.canned_responses to authenticated;
insert into public.canned_responses(title,body)
select x.title,x.body from (values
 ('Wi-Fi troubleshooting','Please forget the saved campus Wi-Fi network, reconnect using your campus credentials, and share your building and device type if the issue continues.'),
 ('Projector support','Please confirm the classroom number and whether the projector power and input source are active. Our team will investigate.'),
 ('Library access','Please share your library account/registration reference (do not share your password) and the exact error shown.'),
 ('ID card assistance','Please visit the administration office with your registration details. Do not post identity-document images in the ticket.')
) as x(title,body)
where not exists(select 1 from public.canned_responses c where c.title=x.title);

create or replace function public.campusconnect_reopen_ticket(target_ticket_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  update public.tickets set status='Open', reopened_count=reopened_count+1, reopened_at=now(), resolved_at=null
  where id=target_ticket_id and created_by=auth.uid() and status in ('Resolved','Closed');
  if not found then raise exception 'Only your resolved or closed ticket can be reopened'; end if;
end $$;
revoke all on function public.campusconnect_reopen_ticket(uuid) from public;
grant execute on function public.campusconnect_reopen_ticket(uuid) to authenticated;

create or replace function public.campusconnect_escalate_overdue()
returns integer language plpgsql security definer set search_path=public as $$
declare changed integer;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and role in ('staff','admin')) then
    raise exception 'Staff access required';
  end if;
  update public.tickets set escalated=true, escalated_at=now()
  where escalated=false and sla_deadline < now()-interval '12 hours'
    and status not in ('Resolved','Closed');
  get diagnostics changed = row_count;
  return changed;
end $$;
revoke all on function public.campusconnect_escalate_overdue() from public;
grant execute on function public.campusconnect_escalate_overdue() to authenticated;

create table if not exists public.lost_found(
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check(item_type in ('Lost','Found')),
  title text not null,
  description text not null,
  location text,
  image_path text,
  status text not null default 'Open' check(status in ('Open','Claimed','Returned','Closed')),
  created_at timestamptz not null default now()
);
alter table public.lost_found enable row level security;
drop policy if exists "Campus users read lost found" on public.lost_found;
create policy "Campus users read lost found" on public.lost_found for select to authenticated using(true);
drop policy if exists "Users create lost found" on public.lost_found;
create policy "Users create lost found" on public.lost_found for insert to authenticated with check(owner_id=auth.uid());
drop policy if exists "Owners update lost found" on public.lost_found;
create policy "Owners update lost found" on public.lost_found for update to authenticated
using(owner_id=auth.uid() or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'))
with check(owner_id=auth.uid() or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
grant select,insert,update on public.lost_found to authenticated;

create table if not exists public.announcements(
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  is_urgent boolean not null default false,
  expires_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
drop policy if exists "Campus users read active announcements" on public.announcements;
create policy "Campus users read active announcements" on public.announcements for select to authenticated
using(expires_at is null or expires_at>now());
drop policy if exists "Admins manage announcements" on public.announcements;
create policy "Admins manage announcements" on public.announcements for all to authenticated
using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'))
with check(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
grant select,insert,update,delete on public.announcements to authenticated;

-- Enable Realtime for in-app notifications when not already published.
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; when undefined_object then null; when insufficient_privilege then null;
end $$;

commit;
