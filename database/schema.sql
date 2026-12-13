-- CampusConnect database schema for Supabase (PostgreSQL)
-- Run the complete file in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Campus User',
  role text not null default 'student' check (role in ('student','staff','admin')),
  email text,
  requested_role text check (requested_role in ('staff','admin') or requested_role is null),
  created_at timestamptz not null default now()
);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_no text unique,
  title varchar(120) not null,
  description varchar(3000) not null,
  category text not null,
  priority text not null default 'Medium' check (priority in ('Low','Medium','High','Critical')),
  status text not null default 'Open' check (status in ('Open','Assigned','In Progress','Resolved','Closed')),
  location varchar(120),
  department_id uuid references public.departments(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  assigned_to uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tickets_created_by_idx on public.tickets(created_by);
create index if not exists tickets_status_idx on public.tickets(status);
create index if not exists tickets_department_idx on public.tickets(department_id);
create index if not exists tickets_created_at_idx on public.tickets(created_at desc);

create table if not exists public.ticket_comments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  body varchar(2000) not null,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid references public.tickets(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  action text not null,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

-- Automatically create a student profile when a user registers.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  requested text;
begin
  requested := new.raw_user_meta_data->>'requested_role';
  insert into public.profiles(id, full_name, email, role, requested_role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name',''), 'Campus User'),
    new.email,
    'student',
    case when requested in ('staff','admin') then requested else null end
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.set_ticket_number()
returns trigger language plpgsql
as $$
begin
  if new.ticket_no is null then
    new.ticket_no := 'CC-' || to_char(now(),'YYMM') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists tickets_number_trigger on public.tickets;
create trigger tickets_number_trigger before insert or update on public.tickets
for each row execute procedure public.set_ticket_number();

create or replace function public.log_ticket_change()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_logs(ticket_id,actor_id,action,new_values)
    values(new.id,auth.uid(),'TICKET_CREATED',to_jsonb(new));
    return new;
  else
    insert into public.audit_logs(ticket_id,actor_id,action,old_values,new_values)
    values(new.id,auth.uid(),'TICKET_UPDATED',to_jsonb(old),to_jsonb(new));
    return new;
  end if;
end;
$$;
drop trigger if exists ticket_audit_trigger on public.tickets;
create trigger ticket_audit_trigger after insert or update on public.tickets
for each row execute procedure public.log_ticket_change();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;
create or replace function public.is_staff_or_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role in ('staff','admin')); $$;

-- Role promotion is only possible for an administrator.
create or replace function public.admin_set_user_role(target_email text, new_role text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if new_role not in ('student','staff','admin') then raise exception 'Invalid role'; end if;
  update public.profiles p set role = new_role
  from auth.users u where p.id = u.id and lower(u.email) = lower(target_email);
  if not found then raise exception 'No registered user found with that email'; end if;
end;
$$;

create or replace function public.admin_review_role_request(target_user_id uuid, approved boolean)
returns void language plpgsql security definer set search_path = public
as $$
declare
  requested text;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  select requested_role into requested
  from public.profiles
  where id = target_user_id and role = 'student'
  for update;
  if requested is null then raise exception 'No pending Staff/Admin request found'; end if;
  update public.profiles
  set role = case when approved then requested else 'student' end,
      requested_role = null
  where id = target_user_id;
end;
$$;
revoke all on function public.admin_review_role_request(uuid, boolean) from public, anon;
grant execute on function public.admin_review_role_request(uuid, boolean) to authenticated;

alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_comments enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "Users can read own profile; staff can read all" on public.profiles;
drop policy if exists "Users can update own name" on public.profiles;
drop policy if exists "Departments readable by signed-in users" on public.departments;
drop policy if exists "Admins manage departments" on public.departments;
drop policy if exists "Students see own tickets; staff see all" on public.tickets;
drop policy if exists "Signed-in users create own tickets" on public.tickets;
drop policy if exists "Staff update tickets" on public.tickets;
drop policy if exists "Ticket participants read comments" on public.ticket_comments;
drop policy if exists "Ticket participants add comments" on public.ticket_comments;
drop policy if exists "Ticket participants read audit" on public.audit_logs;

create policy "Users can read own profile; staff can read all" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_staff_or_admin());
create policy "Users can update own name" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles p where p.id = auth.uid()));
create policy "Departments readable by signed-in users" on public.departments
for select to authenticated using (true);
create policy "Admins manage departments" on public.departments
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Students see own tickets; staff see all" on public.tickets
for select to authenticated using (created_by = auth.uid() or public.is_staff_or_admin());
create policy "Signed-in users create own tickets" on public.tickets
for insert to authenticated with check (created_by = auth.uid());
create policy "Staff update tickets" on public.tickets
for update to authenticated using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());

create policy "Ticket participants read comments" on public.ticket_comments
for select to authenticated using (
  exists(select 1 from public.tickets t where t.id=ticket_id and (t.created_by=auth.uid() or public.is_staff_or_admin()))
);
create policy "Ticket participants add comments" on public.ticket_comments
for insert to authenticated with check (
  author_id=auth.uid() and exists(select 1 from public.tickets t where t.id=ticket_id and (t.created_by=auth.uid() or public.is_staff_or_admin()))
);
create policy "Ticket participants read audit" on public.audit_logs
for select to authenticated using (
  exists(select 1 from public.tickets t where t.id=ticket_id and (t.created_by=auth.uid() or public.is_staff_or_admin()))
);

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.departments to authenticated;
grant select, insert, update on public.tickets to authenticated;
grant select, insert on public.ticket_comments to authenticated;
grant select on public.audit_logs to authenticated;
grant execute on function public.admin_set_user_role(text,text) to authenticated;

insert into public.departments(name,code) values
('IT & Network','IT'),('Infrastructure','INFRA'),('Electrical','ELEC'),('Housekeeping','HOUSE'),('Library','LIB'),('Academic Administration','ACADEMIC')
on conflict do nothing;

-- FIRST ADMIN SETUP:
-- 1) Register your account in CampusConnect.
-- 2) In Supabase SQL Editor, run this statement with your account email:
-- update public.profiles p set role='admin'
-- from auth.users u where p.id=u.id and lower(u.email)=lower('YOUR_EMAIL_HERE');


-- Security hardening (safe to re-run after the base schema).
-- Restrict profile updates to the display name. Role changes remain available
-- only through the administrator-only SECURITY DEFINER function above.
drop policy if exists "Users can update own name" on public.profiles;
create policy "Users can update own name" on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

-- Students may create their own tickets only in the initial Open state.
-- The browser cannot supply a privileged assignment or override generated fields.
drop policy if exists "Signed-in users create own tickets" on public.tickets;
create policy "Students create own open tickets" on public.tickets
for insert to authenticated
with check (
  created_by = auth.uid()
  and status = 'Open'
  and assigned_to is null
);

revoke insert on public.tickets from authenticated;
grant insert (title, description, category, priority, location, department_id, created_by)
on public.tickets to authenticated;

-- Keep ticket identity, ownership and creation timestamps immutable through
-- the client API. The existing trigger maintains updated_at on every update.
revoke update on public.tickets from authenticated;
grant update (status, priority, department_id, assigned_to)
on public.tickets to authenticated;

-- A ticket may only be assigned to an account whose current role is staff/admin.
create or replace function public.validate_ticket_assignee()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.assigned_to is not null and not exists (
    select 1 from public.profiles p
    where p.id = new.assigned_to and p.role in ('staff', 'admin')
  ) then
    raise exception 'Tickets can only be assigned to staff or administrators';
  end if;
  return new;
end;
$$;

drop trigger if exists tickets_validate_assignee on public.tickets;
create trigger tickets_validate_assignee
before insert or update of assigned_to on public.tickets
for each row execute procedure public.validate_ticket_assignee();

-- Avoid exposing the privileged role-management RPC to unauthenticated roles.
revoke all on function public.admin_set_user_role(text,text) from public;
revoke all on function public.admin_set_user_role(text,text) from anon;
grant execute on function public.admin_set_user_role(text,text) to authenticated;
