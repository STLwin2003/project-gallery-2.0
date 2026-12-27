import type { SupabaseClient } from '@supabase/supabase-js';

import { AdminDataError } from '@/services/admin-error';
import {
  PROJECT_DETAIL_SELECT,
  escapeLikePattern,
  mapProjectDetailRow,
  type RawProjectDetailRow,
} from '@/services/projects.service';
import { deleteProjectImageObjects } from '@/services/storage.service';
import type {
  AdminProject,
  AdminProjectImageInput,
  AdminProjectInput,
  AdminProjectListParams,
  PaginatedAdminProjects,
} from '@/types/admin';
import type { Database } from '@/types/database';
import type { ProjectImage, ProjectStatus } from '@/types/project';

const ADMIN_PROJECT_SELECT = `${PROJECT_DETAIL_SELECT}, updated_at`;
const DEFAULT_PAGE_SIZE = 8;
const MAX_PAGE_SIZE = 50;

type AdminClient = SupabaseClient<Database>;

interface RawAdminProjectRow extends RawProjectDetailRow {
  updated_at: string;
}

interface RawProjectImageRow {
  id: string;
  image_url: string;
  storage_path: string;
  alt_text: string | null;
  display_order: number | null;
}

function mapAdminProject(row: RawAdminProjectRow): AdminProject {
  return {
    ...mapProjectDetailRow(row),
    updatedAt: row.updated_at,
  };
}

function mapProjectImage(row: RawProjectImageRow): ProjectImage {
  return {
    id: row.id,
    imageUrl: row.image_url,
    storagePath: row.storage_path,
    altText: row.alt_text?.trim() || null,
    displayOrder:
      typeof row.display_order === 'number' && Number.isFinite(row.display_order)
        ? Math.max(0, Math.floor(row.display_order))
        : 0,
  };
}

function clampInteger(value: number | undefined, fallback: number, min: number, max: number) {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeProjectPayload(input: AdminProjectInput) {
  const technologies: string[] = [];
  for (const technology of input.technologies) {
    const trimmed = technology.trim();
    if (trimmed && !technologies.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      technologies.push(trimmed);
    }
  }

  return {
    title: input.title.trim(),
    slug: input.slug.trim().toLowerCase(),
    short_description: input.shortDescription.trim(),
    description: input.description.trim(),
    objectives: normalizeOptionalText(input.objectives),
    category_id: input.categoryId,
    cover_image: normalizeOptionalText(input.coverImage),
    cover_storage_path: normalizeOptionalText(input.coverStoragePath),
    technologies: technologies.slice(0, 20),
    github_url: normalizeOptionalText(input.githubUrl),
    demo_url: normalizeOptionalText(input.demoUrl),
    status: input.status,
    is_featured: input.isFeatured,
  };
}

function mapWriteError(error: { code?: string | null }): AdminDataError {
  if (error.code === '23505') {
    return new AdminDataError('duplicate', 'A project with that slug already exists.');
  }
  if (error.code === '23514' || error.code === '22P02' || error.code === '23503') {
    return new AdminDataError(
      'invalid-input',
      'Some project fields are invalid. Check the values and try again.',
    );
  }
  if (error.code === 'PGRST116') {
    return new AdminDataError('not-found', 'That project could not be found.');
  }
  return new AdminDataError('save-failed', 'We couldn’t save this project. Please try again.');
}

function throwLoadError(): never {
  throw new AdminDataError('load-failed', 'We couldn’t load project data. Please try again.');
}

/** Fetches all projects (all statuses) with search/filter/pagination for admins. */
export async function fetchAdminProjects(
  client: AdminClient,
  params: AdminProjectListParams = {},
): Promise<PaginatedAdminProjects> {
  const pageSize = clampInteger(params.pageSize, DEFAULT_PAGE_SIZE, 1, MAX_PAGE_SIZE);
  const page = clampInteger(params.page, 1, 1, Number.MAX_SAFE_INTEGER);
  const search = params.search?.trim().slice(0, 80) ?? '';
  const status = params.status ?? 'all';

  let query = client.from('projects').select(ADMIN_PROJECT_SELECT, { count: 'exact' });

  if (status !== 'all') query = query.eq('status', status);
  if (params.categoryId) query = query.eq('category_id', params.categoryId);
  if (search) query = query.ilike('title', `%${escapeLikePattern(search)}%`);

  const from = (page - 1) * pageSize;
  const { data, error, count } = await query
    .order('updated_at', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1)
    .overrideTypes<RawAdminProjectRow[], { merge: false }>();

  if (error) throwLoadError();

  const items = (data ?? []).map(mapAdminProject);
  const total =
    typeof count === 'number' && Number.isFinite(count)
      ? Math.max(0, Math.floor(count))
      : items.length;

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function fetchAdminProject(
  client: AdminClient,
  projectId: string,
): Promise<AdminProject | null> {
  const id = projectId.trim();
  if (!id) return null;

  const { data, error } = await client
    .from('projects')
    .select(ADMIN_PROJECT_SELECT)
    .eq('id', id)
    .maybeSingle()
    .overrideTypes<RawAdminProjectRow, { merge: false }>();

  if (error) throwLoadError();
  return data ? mapAdminProject(data) : null;
}

export async function createAdminProject(
  client: AdminClient,
  input: AdminProjectInput,
): Promise<AdminProject> {
  const { data, error } = await client
    .from('projects')
    .insert(normalizeProjectPayload(input))
    .select(ADMIN_PROJECT_SELECT)
    .single()
    .overrideTypes<RawAdminProjectRow, { merge: false }>();

  if (error) throw mapWriteError(error);
  return mapAdminProject(data);
}

export async function updateAdminProject(
  client: AdminClient,
  projectId: string,
  input: AdminProjectInput,
): Promise<AdminProject> {
  const { data, error } = await client
    .from('projects')
    .update(normalizeProjectPayload(input))
    .eq('id', projectId)
    .select(ADMIN_PROJECT_SELECT)
    .single()
    .overrideTypes<RawAdminProjectRow, { merge: false }>();

  if (error) throw mapWriteError(error);
  return mapAdminProject(data);
}

export interface DeleteAdminProjectResult {
  storageCleanupFailed: boolean;
}

/**
 * Deletes a project row first (cascading images/likes, preserving notification
 * snapshots), then best-effort removes its storage objects.
 */
export async function deleteAdminProject(
  client: AdminClient,
  projectId: string,
): Promise<DeleteAdminProjectResult> {
  const { data: existing, error: fetchError } = await client
    .from('projects')
    .select('id, cover_storage_path, images:project_images(storage_path)')
    .eq('id', projectId)
    .maybeSingle()
    .overrideTypes<
      {
        id: string;
        cover_storage_path: string | null;
        images: { storage_path: string }[] | null;
      },
      { merge: false }
    >();

  if (fetchError) {
    throw new AdminDataError('delete-failed', 'We couldn’t delete this project. Please try again.');
  }
  if (!existing) {
    throw new AdminDataError('not-found', 'That project could not be found.');
  }

  const { error: deleteError } = await client.from('projects').delete().eq('id', projectId);
  if (deleteError) {
    throw new AdminDataError('delete-failed', 'We couldn’t delete this project. Please try again.');
  }

  const storagePaths = [
    existing.cover_storage_path ?? '',
    ...(existing.images ?? []).map((image) => image.storage_path),
  ].filter(Boolean);

  const storageCleanupFailed = !(await deleteProjectImageObjects(client, storagePaths));
  return { storageCleanupFailed };
}

export async function createAdminProjectImage(
  client: AdminClient,
  input: AdminProjectImageInput,
): Promise<ProjectImage> {
  const { data, error } = await client
    .from('project_images')
    .insert({
      project_id: input.projectId,
      image_url: input.imageUrl,
      storage_path: input.storagePath,
      alt_text: normalizeOptionalText(input.altText),
      display_order: Math.max(0, Math.floor(input.displayOrder)),
    })
    .select('id, image_url, storage_path, alt_text, display_order')
    .single()
    .overrideTypes<RawProjectImageRow, { merge: false }>();

  if (error) {
    if (error.code === '23505') {
      throw new AdminDataError('duplicate', 'That image has already been added.');
    }
    throw new AdminDataError(
      'save-failed',
      'The project was saved, but the screenshot could not be added.',
    );
  }
  return mapProjectImage(data);
}

export async function updateAdminProjectImage(
  client: AdminClient,
  imageId: string,
  input: { altText: string | null; displayOrder: number },
): Promise<ProjectImage> {
  const { data, error } = await client
    .from('project_images')
    .update({
      alt_text: normalizeOptionalText(input.altText),
      display_order: Math.max(0, Math.floor(input.displayOrder)),
    })
    .eq('id', imageId)
    .select('id, image_url, storage_path, alt_text, display_order')
    .single()
    .overrideTypes<RawProjectImageRow, { merge: false }>();

  if (error) {
    throw new AdminDataError(
      'save-failed',
      'We couldn’t update that screenshot. Please try again.',
    );
  }
  return mapProjectImage(data);
}

/** Deletes an image row, then best-effort removes its storage object. */
export async function deleteAdminProjectImage(
  client: AdminClient,
  imageId: string,
): Promise<{ storageCleanupFailed: boolean }> {
  const { data: existing, error: fetchError } = await client
    .from('project_images')
    .select('id, storage_path')
    .eq('id', imageId)
    .maybeSingle()
    .overrideTypes<{ id: string; storage_path: string }, { merge: false }>();

  if (fetchError) {
    throw new AdminDataError('delete-failed', 'We couldn’t remove that screenshot. Try again.');
  }
  if (!existing) {
    throw new AdminDataError('not-found', 'That screenshot could not be found.');
  }

  const { error: deleteError } = await client.from('project_images').delete().eq('id', imageId);

  if (deleteError) {
    throw new AdminDataError('delete-failed', 'We couldn’t remove that screenshot. Try again.');
  }

  const storageCleanupFailed = !(await deleteProjectImageObjects(client, [existing.storage_path]));
  return { storageCleanupFailed };
}

export const ADMIN_PROJECT_STATUSES: readonly ProjectStatus[] = ['draft', 'published', 'archived'];
