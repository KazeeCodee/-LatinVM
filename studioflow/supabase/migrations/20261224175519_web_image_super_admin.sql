-- The editor uploads using the signed-in account. No public edits or replacements.
create policy web_assets_insert_super_admin
on storage.objects for insert to authenticated
with check (
  bucket_id = 'web-assets'
  and name ~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp$'
  and (select private.current_profile_role()) = 'super_admin'
);
