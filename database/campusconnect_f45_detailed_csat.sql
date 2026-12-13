-- CampusConnect F45: detailed CSAT survey
begin;
create table if not exists public.feedback_details(
 id uuid primary key default gen_random_uuid(),
 ticket_id uuid not null unique references public.tickets(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 speed_rating integer not null check(speed_rating between 1 and 5),
 behavior_rating integer not null check(behavior_rating between 1 and 5),
 quality_rating integer not null check(quality_rating between 1 and 5),
 comments text,
 created_at timestamptz not null default now()
);
alter table public.feedback_details enable row level security;
drop policy if exists "Ticket owner and staff read CSAT" on public.feedback_details;
create policy "Ticket owner and staff read CSAT" on public.feedback_details for select to authenticated
using(user_id=auth.uid() or public.is_staff_or_admin());
revoke all on public.feedback_details from anon,authenticated;
grant select on public.feedback_details to authenticated;

create or replace function public.campusconnect_submit_ticket_feedback(
 target_ticket_id uuid,overall_rating integer,overall_feedback text,
 speed_rating integer,behavior_rating integer,quality_rating integer,detail_comments text
) returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and role='student') then raise exception 'Student access required'; end if;
 if overall_rating not between 1 and 5 or speed_rating not between 1 and 5 or behavior_rating not between 1 and 5 or quality_rating not between 1 and 5 then raise exception 'All ratings must be between 1 and 5'; end if;
 if not exists(select 1 from public.tickets where id=target_ticket_id and created_by=auth.uid() and status='Resolved' and rating is null) then raise exception 'Only your unrated resolved ticket can be rated'; end if;
 update public.tickets set rating=overall_rating,feedback=overall_feedback where id=target_ticket_id;
 insert into public.feedback_details(ticket_id,user_id,speed_rating,behavior_rating,quality_rating,comments)
 values(target_ticket_id,auth.uid(),speed_rating,behavior_rating,quality_rating,detail_comments);
end $$;
revoke all on function public.campusconnect_submit_ticket_feedback(uuid,integer,text,integer,integer,integer,text) from public,anon;
grant execute on function public.campusconnect_submit_ticket_feedback(uuid,integer,text,integer,integer,integer,text) to authenticated;
commit;
