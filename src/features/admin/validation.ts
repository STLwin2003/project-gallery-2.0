import type { AdminCategoryInput, AdminProjectInput } from '@/types/admin';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_TECHNOLOGIES = 20;
export const MAX_IMAGE_URL_LENGTH = 2048;

export type ProjectField =
  | 'title'
  | 'slug'
  | 'shortDescription'
  | 'description'
  | 'objectives'
  | 'coverImage'
  | 'technologies'
  | 'githubUrl'
  | 'demoUrl'
  | 'status';

export type ProjectValidationErrors = Partial<Record<ProjectField, string>>;

export type CategoryField = 'name' | 'slug' | 'description';
export type CategoryValidationErrors = Partial<Record<CategoryField, string>>;

/** Suggests a lowercase kebab-case slug from a title. */
export function slugifyTitle(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

/** Parses a comma-separated technology list into unique trimmed tags. */
export function parseTechnologies(value: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of value.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }

  return result;
}

function isOptionalHttpUrl(value: string, allowHttpOnly = false): boolean {
  if (value.length > MAX_IMAGE_URL_LENGTH || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return allowHttpOnly
      ? url.protocol === 'http:' || url.protocol === 'https:'
      : url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateProjectInput(input: AdminProjectInput): ProjectValidationErrors {
  const errors: ProjectValidationErrors = {};
  const title = input.title.trim();
  const slug = input.slug.trim();
  const shortDescription = input.shortDescription.trim();
  const description = input.description.trim();

  if (title.length < 2 || title.length > 120) {
    errors.title = 'Title must be between 2 and 120 characters.';
  }

  if (slug.length < 2 || slug.length > 80 || !SLUG_PATTERN.test(slug)) {
    errors.slug =
      'Use 2–80 lowercase letters, numbers, and single hyphens (for example atlas-notes).';
  }

  if (shortDescription.length < 1 || shortDescription.length > 200) {
    errors.shortDescription = 'Short description must be between 1 and 200 characters.';
  }

  if (description.length < 1) {
    errors.description = 'Full description is required.';
  }

  const coverImage = input.coverImage?.trim() ?? '';
  if (coverImage && !isOptionalHttpUrl(coverImage)) {
    errors.coverImage = 'Cover image must be a valid https:// URL (or upload a file).';
  }

  const technologies = input.technologies.map((item) => item.trim()).filter(Boolean);
  if (technologies.length > MAX_TECHNOLOGIES) {
    errors.technologies = `Use at most ${MAX_TECHNOLOGIES} technologies.`;
  } else if (technologies.some((item) => item.length > 60)) {
    errors.technologies = 'Keep each technology tag under 60 characters.';
  }

  const githubUrl = input.githubUrl?.trim() ?? '';
  if (githubUrl && !isOptionalHttpUrl(githubUrl, true)) {
    errors.githubUrl = 'GitHub URL must be a valid http(s):// URL.';
  }

  const demoUrl = input.demoUrl?.trim() ?? '';
  if (demoUrl && !isOptionalHttpUrl(demoUrl, true)) {
    errors.demoUrl = 'Live demo URL must be a valid http(s):// URL.';
  }

  if (!['draft', 'published', 'archived'].includes(input.status)) {
    errors.status = 'Choose a valid publication status.';
  }

  return errors;
}

export function hasValidationErrors(
  errors: ProjectValidationErrors | CategoryValidationErrors,
): boolean {
  return Object.values(errors).some(Boolean);
}

export function validateCategoryInput(input: AdminCategoryInput): CategoryValidationErrors {
  const errors: CategoryValidationErrors = {};
  const name = input.name.trim();
  const slug = input.slug.trim();

  if (name.length < 2 || name.length > 50) {
    errors.name = 'Name must be between 2 and 50 characters.';
  }
  if (slug.length < 2 || slug.length > 60 || !SLUG_PATTERN.test(slug)) {
    errors.slug = 'Use 2–60 lowercase letters, numbers, and single hyphens.';
  }
  const description = input.description?.trim() ?? '';
  if (description.length > 240) {
    errors.description = 'Description must be 240 characters or fewer.';
  }

  return errors;
}

export function normalizeProjectInput(input: AdminProjectInput): AdminProjectInput {
  const optional = (value: string | null | undefined) => {
    const trimmed = value?.trim() ?? '';
    return trimmed.length > 0 ? trimmed : null;
  };

  return {
    ...input,
    title: input.title.trim(),
    slug: input.slug.trim().toLowerCase(),
    shortDescription: input.shortDescription.trim(),
    description: input.description.trim(),
    objectives: optional(input.objectives),
    coverImage: optional(input.coverImage),
    coverStoragePath: optional(input.coverStoragePath),
    technologies: input.technologies.map((item) => item.trim()).filter(Boolean),
    githubUrl: optional(input.githubUrl),
    demoUrl: optional(input.demoUrl),
    status: input.status,
  };
}

export function normalizeCategoryInput(input: AdminCategoryInput): AdminCategoryInput {
  const description = input.description?.trim() ?? '';
  return {
    name: input.name.trim(),
    slug: input.slug.trim().toLowerCase(),
    description: description.length > 0 ? description : null,
  };
}
