create policy "Approved moderators can upload challenge assets"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'challenge-assets'
  and (select auth.jwt() ->> 'moderator') = 'true'
);

create policy "Approved moderators can delete challenge assets"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'challenge-assets'
  and (select auth.jwt() ->> 'moderator') = 'true'
);
