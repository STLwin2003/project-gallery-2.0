-- ProjectHub Phase 2 — Migration 4: least-privilege table grants, storage bucket
-- and policies, and Realtime publication for notifications.

-- Remove Supabase's broad default table grants, then grant only needed columns.
revoke all on table public.profiles from public, anon, authenticated;
revoke all on table public.user_roles from public, anon, authenticated;
revoke all on table public.categories from public, anon, authenticated;
revoke all on table public.projects from public, anon, authenticated;
revoke all on table public.project_images from public, anon, authenticated;
revoke all on table public.likes from public, anon, authenticated;
revoke all on table public.notifications from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

-- Public portfolio content: SELECT for guests and authenticated users.
-- Admin writes are authorized by RLS; column-level grants protect trigger-owned
-- fields (likes_count, published_at) and immutable fields (id, created_at, updated_at).
grant select on table public.categories to anon, authenticated;
grant insert (name, slug, description) on table public.categories to authenticated;
grant update (name, slug, description) on table public.categories to authenticated;
grant delete on table public.categories to authenticated;

grant select on table public.projects to anon, authenticated;
grant insert (
  title,
  slug,
  short_description,
  description,
  objectives,
  category_id,
  cover_image,
  cover_storage_path,
  technologies,
  github_url,
  demo_url,
  status,
  is_featured
) on table public.projects to authenticated;
grant update (
  title,
  slug,
  short_description,
  description,
  objectives,
  category_id,
  cover_image,
  cover_storage_path,
  technologies,
  github_url,
  demo_url,
  status,
  is_featured
) on table public.projects to authenticated;
grant delete on table public.projects to authenticated;

grant select on table public.project_images to anon, authenticated;
grant insert (
  project_id,
  image_url,
  storage_path,
  alt_text,
  display_order
) on table public.project_images to authenticated;
grant update (
  image_url,
  storage_path,
  alt_text,
  display_order
) on table public.project_images to authenticated;
grant delete on table public.project_images to authenticated;

-- Profiles: authenticated only; users update only permitted columns on their own row.
grant select on table public.profiles to authenticated;
grant update (username, avatar_url, bio) on table public.profiles to authenticated;

-- Roles: read-only for authenticated users; never client-writable.
grant select on table public.user_roles to authenticated;

-- Likes: read-only for authenticated users; mutated only through RPCs.
grant select on table public.likes to authenticated;

-- Notifications: read-only for admins (RLS restricts to own inbox);
-- read state changes only through RPCs.
grant select on table public.notifications to authenticated;

-- Storage: public-read bucket with 5 MB limit and image MIME allowlist (no SVG).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-images',
  'project-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Project images are publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'project-images');

create policy "Admins can upload project images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'project-images' and public.is_admin());

create policy "Admins can update project images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'project-images' and public.is_admin())
  with check (bucket_id = 'project-images' and public.is_admin());

create policy "Admins can delete project images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'project-images' and public.is_admin());

-- Add notifications to Supabase Realtime when the publication exists.
-- RLS still filters events to the authenticated recipient.
do $$
begin
  if exists (
    select 1
    from pg_catalog.pg_publication p
    where p.pubname = 'supabase_realtime'
      and not p.puballtables
  ) and not exists (
    select 1
    from pg_catalog.pg_publication_tables pt
    where pt.pubname = 'supabase_realtime'
      and pt.schemaname = 'public'
      and pt.tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end
$$;
