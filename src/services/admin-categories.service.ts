import type { SupabaseClient } from '@supabase/supabase-js';

import { AdminDataError, isAdminDataError } from '@/services/admin-error';
import type { AdminCategory, AdminCategoryInput } from '@/types/admin';
import type { Database } from '@/types/database';

type AdminClient = SupabaseClient<Database>;

interface RawAdminCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  created_at: string;
}

function normalizeCategoryPayload(input: AdminCategoryInput) {
  const description = input.description?.trim() ?? '';
  return {
    name: input.name.trim(),
    slug: input.slug.trim().toLowerCase(),
    description: description.length > 0 ? description : null,
  };
}

function mapCategoryWriteError(error: { code?: string | null }): AdminDataError {
  if (error.code === '23505') {
    return new AdminDataError(
      'duplicate',
      'A category with that name or slug already exists. Choose another.',
    );
  }
  if (error.code === '23503') {
    return new AdminDataError(
      'category-in-use',
      'This category still has projects. Reassign them before deleting it.',
    );
  }
  if (error.code === '23514' || error.code === '22P02') {
    return new AdminDataError(
      'invalid-input',
      'Some category fields are invalid. Check the values and try again.',
    );
  }
  if (error.code === 'PGRST116') {
    return new AdminDataError('not-found', 'That category could not be found.');
  }
  return new AdminDataError('save-failed', 'We couldn’t save this category. Please try again.');
}

/** Lists categories with project counts computed from admin-visible projects. */
export async function fetchAdminCategories(client: AdminClient): Promise<AdminCategory[]> {
  const [categoriesResult, projectsResult] = await Promise.all([
    client
      .from('categories')
      .select('id, name, slug, description, created_at')
      .order('name', { ascending: true })
      .overrideTypes<RawAdminCategoryRow[], { merge: false }>(),
    client
      .from('projects')
      .select('category_id')
      .overrideTypes<{ category_id: string | null }[], { merge: false }>(),
  ]);

  if (categoriesResult.error || projectsResult.error) {
    throw new AdminDataError('load-failed', 'We couldn’t load categories. Please try again.');
  }

  const counts = new Map<string, number>();
  for (const row of projectsResult.data ?? []) {
    if (row.category_id) counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
  }

  return (categoriesResult.data ?? []).map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description ?? null,
    createdAt: category.created_at,
    projectCount: counts.get(category.id) ?? 0,
  }));
}

export async function createAdminCategory(
  client: AdminClient,
  input: AdminCategoryInput,
): Promise<AdminCategory> {
  const { data, error } = await client
    .from('categories')
    .insert(normalizeCategoryPayload(input))
    .select('id, name, slug, description, created_at')
    .single()
    .overrideTypes<RawAdminCategoryRow, { merge: false }>();

  if (error) throw mapCategoryWriteError(error);
  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    description: data.description ?? null,
    createdAt: data.created_at,
    projectCount: 0,
  };
}

export async function updateAdminCategory(
  client: AdminClient,
  categoryId: string,
  input: AdminCategoryInput,
): Promise<AdminCategory> {
  const { data, error } = await client
    .from('categories')
    .update(normalizeCategoryPayload(input))
    .eq('id', categoryId)
    .select('id, name, slug, description, created_at')
    .single()
    .overrideTypes<RawAdminCategoryRow, { merge: false }>();

  if (error) throw mapCategoryWriteError(error);
  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    description: data.description ?? null,
    createdAt: data.created_at,
    projectCount: 0,
  };
}

export async function deleteAdminCategory(client: AdminClient, categoryId: string): Promise<void> {
  const { error } = await client.from('categories').delete().eq('id', categoryId);
  if (error) throw mapCategoryWriteError(error);
}

function mapReassignRpcError(error: { code?: string | null }): AdminDataError {
  if (error.code === '28000' || error.code === 'PGRST301') {
    return new AdminDataError('action-failed', 'Your session has expired. Sign in again.');
  }
  if (error.code === '42501') {
    return new AdminDataError('action-failed', 'Administrator access is required.');
  }
  if (error.code === 'P0002') {
    return new AdminDataError('not-found', 'One of the selected categories could not be found.');
  }
  if (error.code === '22023') {
    return new AdminDataError(
      'invalid-input',
      'Choose a different category to reassign projects to.',
    );
  }
  return new AdminDataError(
    'action-failed',
    'We couldn’t reassign projects and delete this category. Please try again.',
  );
}

/** Atomically moves projects to another category, then deletes the source. */
export async function reassignAndDeleteCategory(
  client: AdminClient,
  categoryId: string,
  targetCategoryId: string,
): Promise<{ movedProjects: number }> {
  const { data, error } = await client.rpc('reassign_category_and_delete', {
    p_category_id: categoryId,
    p_reassign_to_category_id: targetCategoryId,
  });

  if (error) throw mapReassignRpcError(error);

  const payload = data as { moved_projects?: unknown } | null;
  const moved = payload?.moved_projects;
  if (typeof moved !== 'number' || !Number.isFinite(moved)) {
    throw new AdminDataError(
      'action-failed',
      'The category change completed, but the result could not be read. Refresh to verify.',
    );
  }

  return { movedProjects: Math.max(0, Math.floor(moved)) };
}

export function isCategoryInUseError(error: unknown): boolean {
  return isAdminDataError(error) && error.code === 'category-in-use';
}
