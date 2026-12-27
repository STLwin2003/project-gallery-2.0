-- ProjectHub Phase 2 — Migration 2: triggers and trusted functions.
-- Every function uses an empty search_path and fully qualified identifiers.
-- Execute privileges are revoked from PUBLIC and granted only where needed.

-- Shared updated_at maintenance.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- Maintains published_at across lifecycle transitions:
-- first publish sets it, returning to draft clears it, archiving preserves it.
create function public.handle_project_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' then
    if tg_op = 'INSERT' or new.published_at is null then
      new.published_at := pg_catalog.now();
    end if;
  elsif new.status = 'draft' then
    new.published_at := null;
  else
    -- archived: never invent a publication timestamp
    if tg_op = 'INSERT' then
      new.published_at := null;
    else
      new.published_at := old.published_at;
    end if;
  end if;

  return new;
end;
$$;

create trigger projects_set_published_at
  before insert or update on public.projects
  for each row execute function public.handle_project_published_at();

-- Keeps the denormalized public like count in sync with likes rows.
create function public.sync_project_likes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.projects
    set likes_count = likes_count + 1
    where id = new.project_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.projects
    set likes_count = greatest(likes_count - 1, 0)
    where id = old.project_id;
    return old;
  end if;

  return null;
end;
$$;

create trigger likes_sync_project_count
  after insert or delete on public.likes
  for each row execute function public.sync_project_likes_count();

-- Creates a profile and a hard-coded regular-user role for every new auth user.
-- Signup metadata is sanitized and is never trusted for authorization.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_candidate text;
  v_tail text;
  v_avatar text;
  v_attempt integer := 0;
begin
  v_base := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'user'
  );
  v_base := lower(regexp_replace(v_base, '[^A-Za-z0-9_]+', '_', 'g'));
  v_base := btrim(v_base, '_');

  if char_length(v_base) < 3 then
    v_base := 'user';
  end if;

  v_base := left(v_base, 30);
  v_candidate := v_base;

  if exists (
    select 1 from public.profiles p where lower(p.username) = lower(v_candidate)
  ) then
    v_base := left(v_base, 21);

    loop
      v_attempt := v_attempt + 1;
      v_tail := '_' || left(replace(new.id::text, '-', ''), 8)
        || case when v_attempt > 1 then v_attempt::text else '' end;
      v_candidate := left(v_base, 30 - char_length(v_tail)) || v_tail;

      exit when not exists (
        select 1 from public.profiles p where lower(p.username) = lower(v_candidate)
      );
    end loop;
  end if;

  v_avatar := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'avatar_url', '')), '');
  if v_avatar is not null and (
    char_length(v_avatar) > 2048
    or v_avatar !~ '^https://[^[:space:]]+$'
  ) then
    v_avatar := null;
  end if;

  insert into public.profiles (id, username, avatar_url)
  values (new.id, v_candidate, v_avatar)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Returns whether the current JWT user has an admin row in user_roles.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role = 'admin'
  );
$$;

-- Atomically creates a like and one notification per admin for a new like.
-- Duplicate/concurrent calls are idempotent and never duplicate notifications.
create function public.like_project(p_project_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_project_title text;
  v_actor_name text;
  v_like_id uuid;
  v_like_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication is required to like a project.'
      using errcode = '28000';
  end if;

  select p.title
  into v_project_title
  from public.projects p
  where p.id = p_project_id
    and p.status = 'published'
  -- KEY SHARE protects the selected row without blocking the likes_count
  -- update performed by the likes trigger on the same project row.
  for key share;

  if v_project_title is null then
    raise exception 'Project not found or not published.'
      using errcode = 'P0002';
  end if;

  insert into public.likes (user_id, project_id)
  values (v_user_id, p_project_id)
  on conflict (user_id, project_id) do nothing
  returning id into v_like_id;

  if v_like_id is not null then
    select coalesce(nullif(btrim(p.username), ''), 'Someone')
    into v_actor_name
    from public.profiles p
    where p.id = v_user_id;

    insert into public.notifications (
      recipient_id,
      actor_id,
      project_id,
      like_id,
      type,
      message
    )
    select
      ur.user_id,
      v_user_id,
      p_project_id,
      v_like_id,
      'project_like',
      format(
        '%s liked your project %s.',
        coalesce(v_actor_name, 'Someone'),
        v_project_title
      )
    from public.user_roles ur
    where ur.role = 'admin'
    on conflict (recipient_id, like_id) do nothing;
  end if;

  select p.likes_count
  into v_like_count
  from public.projects p
  where p.id = p_project_id;

  return jsonb_build_object(
    'liked', true,
    'created', v_like_id is not null,
    'like_count', coalesce(v_like_count, 0)
  );
end;
$$;

-- Removes only the caller's like. Notifications are intentionally untouched.
create function public.unlike_project(p_project_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_deleted integer := 0;
  v_like_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication is required to unlike a project.'
      using errcode = '28000';
  end if;

  delete from public.likes l
  where l.user_id = v_user_id
    and l.project_id = p_project_id;

  get diagnostics v_deleted = row_count;

  select p.likes_count
  into v_like_count
  from public.projects p
  where p.id = p_project_id;

  return jsonb_build_object(
    'liked', false,
    'removed', v_deleted > 0,
    'like_count', coalesce(v_like_count, 0)
  );
end;
$$;

-- Marks one notification read only when it belongs to the caller and the caller
-- is an admin. Returns whether the notification was matched.
create function public.mark_notification_read(p_notification_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = '28000';
  end if;

  update public.notifications n
  set is_read = true
  where n.id = p_notification_id
    and n.recipient_id = v_user_id
    and public.is_admin();

  return found;
end;
$$;

-- Marks all unread notifications read for the caller. Returns the number updated.
create function public.mark_all_notifications_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_updated integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = '28000';
  end if;

  update public.notifications n
  set is_read = true
  where n.recipient_id = v_user_id
    and n.is_read = false
    and public.is_admin();

  get diagnostics v_updated = row_count;

  return v_updated;
end;
$$;

-- Function execute privileges: default-deny, then grant only what clients need.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_project_published_at() from public, anon, authenticated;
revoke all on function public.sync_project_likes_count() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.like_project(uuid) from public, anon, authenticated;
grant execute on function public.like_project(uuid) to authenticated;

revoke all on function public.unlike_project(uuid) from public, anon, authenticated;
grant execute on function public.unlike_project(uuid) to authenticated;

revoke all on function public.mark_notification_read(uuid) from public, anon, authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;

revoke all on function public.mark_all_notifications_read() from public, anon, authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;
