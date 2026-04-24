
-- Fix: set search_path on update_updated_at
create or replace function public.update_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin new.updated_at = now(); return new; end;
$$;

-- Make covers bucket private at listing level but allow public per-object access via signed/public URLs
update storage.buckets set public = false where id = 'covers';

drop policy if exists "Anyone view covers" on storage.objects;

create policy "Owners view their covers"
  on storage.objects for select
  using (bucket_id = 'covers' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Owners delete their covers"
  on storage.objects for delete
  using (bucket_id = 'covers' and auth.uid()::text = (storage.foldername(name))[1]);
