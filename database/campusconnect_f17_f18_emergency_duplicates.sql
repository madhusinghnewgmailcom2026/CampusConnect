-- CampusConnect F17 Emergency flag + F18 duplicate detection
begin;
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
commit;
