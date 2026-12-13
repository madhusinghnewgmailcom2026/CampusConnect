-- CampusConnect media uploads: run once in Supabase SQL Editor.
begin;

alter table public.profiles add column if not exists avatar_path text;
alter table public.ticket_comments add column if not exists attachments jsonb not null default '[]'::jsonb;

-- The existing security hardening allows only full_name updates. Add avatar_path
-- as the sole additional profile field users may update on their own account.
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_path) on public.profiles to authenticated;

-- Private bucket: uploads are available only through authenticated, short-lived signed URLs.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('campusconnect-uploads','campusconnect-uploads',false,52428800,
array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','audio/mpeg','audio/mp4','audio/wav','audio/webm','audio/ogg'])
on conflict (id) do update
set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "CampusConnect upload own profile photo" on storage.objects;
create policy "CampusConnect upload own profile photo"
on storage.objects for insert to authenticated
with check (bucket_id='campusconnect-uploads' and split_part(name,'/',1)='profiles' and split_part(name,'/',2)=auth.uid()::text);

drop policy if exists "CampusConnect update own profile photo" on storage.objects;
create policy "CampusConnect update own profile photo"
on storage.objects for update to authenticated
using (bucket_id='campusconnect-uploads' and split_part(name,'/',1)='profiles' and split_part(name,'/',2)=auth.uid()::text)
with check (bucket_id='campusconnect-uploads' and split_part(name,'/',1)='profiles' and split_part(name,'/',2)=auth.uid()::text);

drop policy if exists "CampusConnect read own profile photo" on storage.objects;
create policy "CampusConnect read own profile photo"
on storage.objects for select to authenticated
using (bucket_id='campusconnect-uploads' and split_part(name,'/',1)='profiles' and split_part(name,'/',2)=auth.uid()::text);

drop policy if exists "CampusConnect upload ticket media" on storage.objects;
create policy "CampusConnect upload ticket media"
on storage.objects for insert to authenticated
with check (
  bucket_id='campusconnect-uploads'
  and split_part(name,'/',1)='tickets'
  and split_part(name,'/',3)=auth.uid()::text
  and exists (
    select 1 from public.tickets t
    where t.id::text=split_part(name,'/',2)
      and (t.created_by=auth.uid() or public.is_staff_or_admin())
  )
);

drop policy if exists "CampusConnect read ticket media" on storage.objects;
create policy "CampusConnect read ticket media"
on storage.objects for select to authenticated
using (
  bucket_id='campusconnect-uploads'
  and split_part(name,'/',1)='tickets'
  and exists (
    select 1 from public.tickets t
    where t.id::text=split_part(name,'/',2)
      and (t.created_by=auth.uid() or public.is_staff_or_admin())
  )
);

commit;
