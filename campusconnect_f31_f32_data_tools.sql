-- CampusConnect F31/F32: admin data export/import
begin;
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
commit;
