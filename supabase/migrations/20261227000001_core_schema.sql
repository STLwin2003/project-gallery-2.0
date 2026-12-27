-- ProjectHub Phase 2 — Migration 1: core schema, constraints, and indexes.
-- Authorization is enforced separately in the RLS and grants migrations.

-- Profiles: public-facing identity for each auth user. Email and password
-- hashes stay in auth.users and are never duplicated here.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  avatar_url text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (
    username = btrim(username)
    and char_length(username) between 3 and 30
    and username ~ '^[A-Za-z0-9_]+$'
  ),
  constraint profiles_avatar_url_safe check (
    avatar_url is null
    or (char_length(avatar_url) <= 2048 and avatar_url ~ '^https://[^[:space:]]+$')
  ),
  constraint profiles_bio_length check (bio is null or char_length(bio) <= 280)
);

create unique index profiles_username_lower_key on public.profiles (lower(username));

-- Authorization source of truth. One role per user; never writable by clients.
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  role text not null default 'user',
  created_at timestamptz not null default now(),
  constraint user_roles_role_check check (role in ('admin', 'user'))
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_name_format check (
    name = btrim(name) and char_length(name) between 2 and 50
  ),
  constraint categories_slug_format check (
    char_length(slug) between 2 and 60 and slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint categories_description_length check (
    description is null or char_length(description) <= 240
  )
);

create unique index categories_name_lower_key on public.categories (lower(name));

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  short_description text not null,
  description text not null,
  objectives text,
  category_id uuid references public.categories (id) on delete restrict,
  cover_image text,
  cover_storage_path text,
  technologies text[] not null default '{}',
  github_url text,
  demo_url text,
  status text not null default 'draft',
  is_featured boolean not null default false,
  likes_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint projects_title_format check (
    title = btrim(title) and char_length(title) between 2 and 120
  ),
  constraint projects_slug_format check (
    char_length(slug) between 2 and 80 and slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint projects_short_description_format check (
    short_description = btrim(short_description)
    and char_length(short_description) between 1 and 200
  ),
  constraint projects_description_not_blank check (char_length(btrim(description)) >= 1),
  constraint projects_cover_image_safe check (
    cover_image is null
    or (char_length(cover_image) <= 2048 and cover_image ~ '^https://[^[:space:]]+$')
  ),
  constraint projects_cover_storage_path_length check (
    cover_storage_path is null or char_length(cover_storage_path) between 1 and 512
  ),
  constraint projects_technologies_format check (
    cardinality(technologies) <= 20
    and not ('' = any (technologies))
    and array_position(technologies, null) is null
  ),
  constraint projects_github_url_safe check (
    github_url is null
    or (
      char_length(github_url) <= 2048
      and github_url ~ '^https?://[^[:space:]]+$'
    )
  ),
  constraint projects_demo_url_safe check (
    demo_url is null
    or (
      char_length(demo_url) <= 2048
      and demo_url ~ '^https?://[^[:space:]]+$'
    )
  ),
  constraint projects_status_check check (status in ('draft', 'published', 'archived')),
  constraint projects_likes_count_non_negative check (likes_count >= 0)
);

create index projects_status_idx on public.projects (status);
create index projects_category_id_idx on public.projects (category_id);
create index projects_status_published_at_idx
  on public.projects (status, published_at desc nulls last);
create index projects_status_likes_count_idx
  on public.projects (status, likes_count desc);
create index projects_featured_published_idx
  on public.projects (is_featured, published_at desc)
  where status = 'published';
create index projects_technologies_gin_idx
  on public.projects using gin (technologies);

create table public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  image_url text not null,
  storage_path text not null unique,
  alt_text text,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint project_images_image_url_safe check (
    char_length(image_url) <= 2048 and image_url ~ '^https://[^[:space:]]+$'
  ),
  constraint project_images_storage_path_length check (
    char_length(storage_path) between 1 and 512
  ),
  constraint project_images_alt_text_length check (
    alt_text is null or char_length(alt_text) <= 160
  ),
  constraint project_images_display_order_non_negative check (display_order >= 0)
);

create index project_images_project_order_idx
  on public.project_images (project_id, display_order, created_at);

create table public.likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint likes_user_project_unique unique (user_id, project_id)
);

create index likes_project_id_idx on public.likes (project_id);
create index likes_project_created_at_idx on public.likes (project_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  like_id uuid references public.likes (id) on delete set null,
  type text not null default 'project_like',
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint notifications_type_check check (type in ('project_like')),
  constraint notifications_message_not_blank check (char_length(btrim(message)) >= 1),
  constraint notifications_recipient_like_unique unique (recipient_id, like_id)
);

create index notifications_recipient_created_at_idx
  on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx
  on public.notifications (recipient_id)
  where is_read = false;
