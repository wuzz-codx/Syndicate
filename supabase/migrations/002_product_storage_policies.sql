-- ============================================================
-- Product image storage bucket and policies
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'products',
  'products',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "product_images_select_public"
on storage.objects
for select
using (bucket_id = 'products');

create policy "product_images_insert_staff"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'products'
  and public.get_my_role() in ('admin', 'staff')
);

create policy "product_images_update_staff"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'products'
  and public.get_my_role() in ('admin', 'staff')
)
with check (
  bucket_id = 'products'
  and public.get_my_role() in ('admin', 'staff')
);

create policy "product_images_delete_staff"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'products'
  and public.get_my_role() in ('admin', 'staff')
);
