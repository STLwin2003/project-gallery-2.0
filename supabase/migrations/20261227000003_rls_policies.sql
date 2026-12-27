-- ProjectHub Phase 2 — Migration 3: Row Level Security policies.
-- RLS is enabled on every application table. Missing policies deny access.
-- Policies for anon never call is_admin(), because anon has no execute grant.

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.projects enable row level security;
alter table public.project_images enable row level security;
alter table public.likes enable row level security;
alter table public.notifications enable row level security;

-- profiles: owners read/update their own row; admins may read all rows.
create policy "Profiles are readable by their owner"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Profiles are readable by admins"
  on public.profiles for select
  to authenticated
  using (public.is_admin());

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- user_roles: read-only for clients. Only the SQL editor/service role changes roles.
create policy "Users can read their own role"
  on public.user_roles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Admins can read all roles"
  on public.user_roles for select
  to authenticated
  using (public.is_admin());

-- categories: public read, admin writes.
create policy "Categories are publicly readable"
  on public.categories for select
  to anon, authenticated
  using (true);

create policy "Admins can insert categories"
  on public.categories for insert
  to authenticated
  with check (public.is_admin());

create policy "Admins can update categories"
  on public.categories for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete categories"
  on public.categories for delete
  to authenticated
  using (public.is_admin());

-- projects: guests and users see published rows only; admins see and manage all.
create policy "Published projects are publicly readable"
  on public.projects for select
  to anon, authenticated
  using (status = 'published');

create policy "Admins can read all projects"
  on public.projects for select
  to authenticated
  using (public.is_admin());

create policy "Admins can insert projects"
  on public.projects for insert
  to authenticated
  with check (public.is_admin());

create policy "Admins can update projects"
  on public.projects for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete projects"
  on public.projects for delete
  to authenticated
  using (public.is_admin());

-- project_images: public rows follow their parent project's published status.
create policy "Published project images are publicly readable"
  on public.project_images for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_images.project_id
        and p.status = 'published'
    )
  );

create policy "Admins can read all project images"
  on public.project_images for select
  to authenticated
  using (public.is_admin());

create policy "Admins can insert project images"
  on public.project_images for insert
  to authenticated
  with check (public.is_admin());

create policy "Admins can update project images"
  on public.project_images for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete project images"
  on public.project_images for delete
  to authenticated
  using (public.is_admin());

-- likes: users read their own likes; admins read all. Writes happen via RPCs only.
create policy "Users can read their own likes"
  on public.likes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Admins can read all likes"
  on public.likes for select
  to authenticated
  using (public.is_admin());

-- notifications: each admin reads only their own inbox. Writes happen via RPCs only.
create policy "Admins can read their own notifications"
  on public.notifications for select
  to authenticated
  using ((select auth.uid()) = recipient_id and public.is_admin());
