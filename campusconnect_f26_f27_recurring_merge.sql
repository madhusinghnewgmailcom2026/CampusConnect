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
