-- CampusConnect security hardening migration
-- Apply this to an EXISTING Supabase database after the original schema is installed.
-- Safe to re-run. Run from Supabase Dashboard > SQL Editor.
begin;

-- 1. Remove the self-referential profile update policy and replace it with
--    an owner-only policy. Column grants below ensure users can update only full_name.
drop policy if exists "Users can update own name" on public.profiles;
create policy "Users can update own name" on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

-- 2. Students may create their own tickets in the initial Open state only.
--    status defaults to Open; assigned_to remains null until staff assignment.
drop policy if exists "Signed-in users create own tickets" on public.tickets;
drop policy if exists "Students create own open tickets" on public.tickets;
create policy "Students create own open tickets" on public.tickets
for insert to authenticated
with check (
  created_by = auth.uid()
  and status = 'Open'
  and assigned_to is null
);

-- Restrict inserts to user-supplied business fields. Generated/system fields
-- such as id, ticket_no, status, assigned_to and timestamps are not client-writable.
revoke insert on public.tickets from authenticated;
grant insert (title, description, category, priority, location, department_id, created_by)
on public.tickets to authenticated;

-- 3. Restrict ticket updates to workflow fields. Ownership, ticket number,
--    creator and creation timestamp cannot be overwritten through the client API.
revoke update on public.tickets from authenticated;
grant update (status, priority, department_id, assigned_to)
on public.tickets to authenticated;

-- 4. Validate any staff assignment against the current profile role.
create or replace function public.validate_ticket_assignee()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.assigned_to is not null and not exists (
    select 1
    from public.profiles p
    where p.id = new.assigned_to
      and p.role in ('staff', 'admin')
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

-- 5. Keep the role-management RPC unavailable to anon/public callers.
revoke all on function public.admin_set_user_role(text,text) from public;
revoke all on function public.admin_set_user_role(text,text) from anon;
grant execute on function public.admin_set_user_role(text,text) to authenticated;

commit;

-- After running: sign out/in, then test with separate student, staff and admin
-- accounts. Verify a student cannot update roles or another user's tickets.
