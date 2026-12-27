-- ProjectHub Phase 6 — Migration 6: atomic category reassignment + delete.
-- Moves every project from one category to another and deletes the source
-- category in a single transaction. Admin-only; clients have no direct
-- permission to run this logic for other users.

create function public.reassign_category_and_delete(
  p_category_id uuid,
  p_reassign_to_category_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_moved integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication is required.'
      using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  if p_category_id is null or p_reassign_to_category_id is null then
    raise exception 'Both categories are required.'
      using errcode = '22023';
  end if;

  if p_category_id = p_reassign_to_category_id then
    raise exception 'Choose a different category for the reassigned projects.'
      using errcode = '22023';
  end if;

  -- Lock the source category to keep concurrent deletion/reassignment atomic.
  perform 1
  from public.categories c
  where c.id = p_category_id
  for update;

  if not found then
    raise exception 'Category not found.'
      using errcode = 'P0002';
  end if;

  perform 1
  from public.categories c
  where c.id = p_reassign_to_category_id;

  if not found then
    raise exception 'Replacement category not found.'
      using errcode = 'P0002';
  end if;

  update public.projects p
  set category_id = p_reassign_to_category_id
  where p.category_id = p_category_id;

  get diagnostics v_moved = row_count;

  delete from public.categories c
  where c.id = p_category_id;

  return jsonb_build_object(
    'moved_projects', v_moved,
    'deleted_category_id', p_category_id,
    'reassigned_to_category_id', p_reassign_to_category_id
  );
end;
$$;

revoke all on function public.reassign_category_and_delete(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.reassign_category_and_delete(uuid, uuid)
  to authenticated;
