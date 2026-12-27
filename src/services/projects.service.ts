import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';
import type {
  Category,
  PaginatedProjects,
  ProjectDetail,
  ProjectImage,
  ProjectListParams,
  ProjectStatus,
  ProjectSummary,
} from '@/types/project';

export type PortfolioDataErrorCode = 'not-configured' | 'load-failed';

/**
 * User-safe error surfaced by portfolio data access. Raw database/network
 * errors are never copied into the message rendered to visitors.
 */
export class PortfolioDataError extends Error {
  readonly code: PortfolioDataErrorCode;

  constructor(code: PortfolioDataErrorCode, message: string) {
    super(message);
    this.name = 'PortfolioDataError';
    this.code = code;
  }
}

export function isNotConfiguredError(error: unknown): boolean {
  return error instanceof PortfolioDataError && error.code === 'not-configured';
}

export const DEFAULT_PROJECT_PAGE_SIZE = 6;
export const MAX_PROJECT_PAGE_SIZE = 24;
const MAX_SEARCH_LENGTH = 80;
const DEFAULT_RELATED_LIMIT = 3;
const MAX_RELATED_LIMIT = 6;

export const PROJECT_SUMMARY_SELECT =
  'id, slug, title, short_description, category_id, cover_image, technologies, status, is_featured, likes_count, published_at, created_at, category:categories(id,name,slug,description)';
export const PROJECT_DETAIL_SELECT = `${PROJECT_SUMMARY_SELECT}, description, objectives, cover_storage_path, github_url, demo_url, images:project_images(id,image_url,storage_path,alt_text,display_order)`;

interface RawCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

interface RawProjectImage {
  id: string;
  image_url: string;
  storage_path: string;
  alt_text: string | null;
  display_order: number | null;
}

export interface RawProjectSummaryRow {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  category_id: string | null;
  cover_image: string | null;
  technologies: string[] | null;
  status: string | null;
  is_featured: boolean | null;
  likes_count: number | null;
  published_at: string | null;
  created_at: string;
  category: RawCategory | RawCategory[] | null;
}

export interface RawProjectDetailRow extends RawProjectSummaryRow {
  description: string;
  objectives: string | null;
  cover_storage_path: string | null;
  github_url: string | null;
  demo_url: string | null;
  images: RawProjectImage[] | null;
}

type ProjectClient = SupabaseClient<Database>;

function throwLoadError(): never {
  throw new PortfolioDataError(
    'load-failed',
    'Portfolio data could not be loaded. Please try again.',
  );
}

function clampInteger(value: number | undefined, fallback: number, min: number, max: number) {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function normalizeStatus(value: string | null | undefined): ProjectStatus {
  if (value === 'published' || value === 'archived') return value;
  return 'draft';
}

function normalizeCount(value: number | null | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

function mapCategory(raw: RawCategory | RawCategory[] | null | undefined): Category | null {
  const category = Array.isArray(raw) ? raw[0] : raw;
  if (!category) return null;

  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description ?? null,
  };
}

export function mapProjectSummaryRow(row: RawProjectSummaryRow): ProjectSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    shortDescription: row.short_description,
    categoryId: row.category_id ?? null,
    category: mapCategory(row.category),
    coverImage: row.cover_image ?? null,
    technologies: Array.isArray(row.technologies) ? row.technologies : [],
    status: normalizeStatus(row.status),
    isFeatured: row.is_featured === true,
    likesCount: normalizeCount(row.likes_count),
    publishedAt: row.published_at ?? null,
    createdAt: row.created_at,
  };
}

function mapImage(row: RawProjectImage): ProjectImage {
  return {
    id: row.id,
    imageUrl: row.image_url,
    storagePath: row.storage_path,
    altText: row.alt_text?.trim() || null,
    displayOrder: normalizeCount(row.display_order),
  };
}

export function mapProjectDetailRow(row: RawProjectDetailRow): ProjectDetail {
  const images = (Array.isArray(row.images) ? row.images : [])
    .map(mapImage)
    .sort((left, right) => left.displayOrder - right.displayOrder);

  return {
    ...mapProjectSummaryRow(row),
    description: row.description,
    objectives: row.objectives?.trim() ? row.objectives.trim() : null,
    coverStoragePath: row.cover_storage_path ?? null,
    githubUrl: row.github_url ?? null,
    demoUrl: row.demo_url ?? null,
    images,
  };
}

/** Escapes LIKE wildcards so a visitor's search only matches the literal text. */
export function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_*]/g, (character) => `\\${character}`);
}

/** Fetches public categories ordered by display name. */
export async function fetchCategories(client: ProjectClient): Promise<Category[]> {
  const { data, error } = await client
    .from('categories')
    .select('id, name, slug, description')
    .order('name', { ascending: true })
    .overrideTypes<RawCategory[], { merge: false }>();

  if (error) throwLoadError();
  return (data ?? []).map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description ?? null,
  }));
}

/**
 * Fetches published projects for the public gallery. Filtering by status is
 * explicit in addition to RLS so administrators browsing the public gallery
 * also see only published work.
 */
export async function fetchPublishedProjects(
  client: ProjectClient,
  params: ProjectListParams = {},
): Promise<PaginatedProjects> {
  const pageSize = clampInteger(
    params.pageSize,
    DEFAULT_PROJECT_PAGE_SIZE,
    1,
    MAX_PROJECT_PAGE_SIZE,
  );
  const page = clampInteger(params.page, 1, 1, Number.MAX_SAFE_INTEGER);
  const search = params.search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? '';

  let query = client
    .from('projects')
    .select(PROJECT_SUMMARY_SELECT, { count: 'exact' })
    .eq('status', 'published');

  if (params.featuredOnly) {
    query = query.eq('is_featured', true);
  }
  if (params.categoryId) {
    query = query.eq('category_id', params.categoryId);
  }
  if (search) {
    query = query.ilike('title', `%${escapeLikePattern(search)}%`);
  }

  if (params.sort === 'most-liked') {
    query = query
      .order('likes_count', { ascending: false })
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });
  } else {
    query = query
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });
  }

  const from = (page - 1) * pageSize;
  const { data, error, count } = await query
    .range(from, from + pageSize - 1)
    .overrideTypes<RawProjectSummaryRow[], { merge: false }>();

  if (error) throwLoadError();

  const items = (data ?? []).map(mapProjectSummaryRow);
  const total = normalizeCount(count ?? items.length);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

/**
 * Fetches one project by slug. Status is intentionally not filtered here:
 * RLS hides drafts/archived rows from guests and regular users, while
 * administrators may load them for a preview. Callers must still fail closed
 * in the UI for non-published rows.
 */
export async function fetchProjectBySlug(
  client: ProjectClient,
  slug: string,
): Promise<ProjectDetail | null> {
  const normalizedSlug = slug.trim();
  if (!normalizedSlug) return null;

  const { data, error } = await client
    .from('projects')
    .select(PROJECT_DETAIL_SELECT)
    .eq('slug', normalizedSlug)
    .maybeSingle()
    .overrideTypes<RawProjectDetailRow, { merge: false }>();

  if (error) throwLoadError();
  return data ? mapProjectDetailRow(data) : null;
}

async function fetchRelatedBatch(
  client: ProjectClient,
  projectId: string,
  categoryId: string | null,
  limit: number,
): Promise<ProjectSummary[]> {
  let query = client
    .from('projects')
    .select(PROJECT_SUMMARY_SELECT)
    .eq('status', 'published')
    .neq('id', projectId);

  if (categoryId) {
    query = query.eq('category_id', categoryId);
  }

  const { data, error } = await query
    .order('is_featured', { ascending: false })
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(limit)
    .overrideTypes<RawProjectSummaryRow[], { merge: false }>();

  if (error) throwLoadError();
  return (data ?? []).map(mapProjectSummaryRow);
}

/**
 * Finds published related projects. Prefers the same category, then fills any
 * remaining slots with other recent published projects.
 */
export async function fetchRelatedProjects(
  client: ProjectClient,
  project: { id: string; categoryId: string | null },
  limit = DEFAULT_RELATED_LIMIT,
): Promise<ProjectSummary[]> {
  const safeLimit = clampInteger(limit, DEFAULT_RELATED_LIMIT, 1, MAX_RELATED_LIMIT);
  const excludedIds = new Set<string>([project.id]);
  const selected: ProjectSummary[] = [];

  const collect = (candidates: ProjectSummary[]) => {
    for (const candidate of candidates) {
      if (selected.length >= safeLimit) break;
      if (excludedIds.has(candidate.id)) continue;
      excludedIds.add(candidate.id);
      selected.push(candidate);
    }
  };

  if (project.categoryId) {
    const sameCategory = await fetchRelatedBatch(
      client,
      project.id,
      project.categoryId,
      safeLimit + 1,
    );
    collect(sameCategory);
  }

  if (selected.length < safeLimit) {
    const fallback = await fetchRelatedBatch(
      client,
      project.id,
      null,
      safeLimit + excludedIds.size + 1,
    );
    collect(fallback);
  }

  return selected.slice(0, safeLimit);
}
