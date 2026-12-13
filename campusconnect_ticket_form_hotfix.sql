-- CampusConnect student ticket form hotfix; safe to rerun.
begin;
-- Add four useful subcategories beneath each active top-level category.
insert into public.ticket_categories(name,parent_id,department_id)
select v.name,p.id,p.department_id
from public.ticket_categories p
cross join (values ('Not working'),('Access / login'),('Repair / maintenance'),('Other')) v(name)
where p.parent_id is null and p.is_active
and not exists(select 1 from public.ticket_categories x where x.parent_id=p.id and lower(x.name)=lower(v.name));
-- Add starter templates; category is linked when a matching category exists.
insert into public.ticket_templates(title,category_id,prefill_json,is_active)
select v.title,c.id,jsonb_build_object('title',v.issue,'description',v.description,'category_id',c.id),true
from (values
 ('Wi-Fi / Network issue','Wi-Fi or network not working','Mention building, floor, device and when the connection problem started.'),
 ('Classroom projector issue','Projector / display not working','Mention classroom number, equipment and any error shown.'),
 ('Library access issue','Library account or access problem','Mention your library account issue without sharing passwords.'),
 ('ID card issue','ID card / campus access issue','Mention whether the card is lost, damaged or not granting access.')
) v(title,issue,description)
left join lateral (select id from public.ticket_categories where parent_id is null and is_active and
 case when v.title like 'Wi-Fi%' then name ilike '%network%' or name ilike '%wifi%'
      when v.title like 'Classroom%' then name ilike '%classroom%' or name ilike '%projector%'
      when v.title like 'Library%' then name ilike '%library%'
      else name ilike '%id card%' or name ilike '%access%' end
 order by name limit 1) c on true
where not exists(select 1 from public.ticket_templates t where lower(t.title)=lower(v.title));
commit;