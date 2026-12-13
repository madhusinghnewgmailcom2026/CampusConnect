-- CampusConnect 45-feature migration - Part 04 of 05
-- Run parts in numerical order. Safe to re-run; do not skip a failed part.
BEGIN;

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

COMMIT;
