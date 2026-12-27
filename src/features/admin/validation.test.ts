import { describe, expect, it } from 'vitest';

import {
  hasValidationErrors,
  normalizeCategoryInput,
  normalizeProjectInput,
  parseTechnologies,
  slugifyTitle,
  validateCategoryInput,
  validateProjectInput,
} from '@/features/admin/validation';
import type { AdminCategoryInput, AdminProjectInput } from '@/types/admin';

function makeProjectInput(overrides: Partial<AdminProjectInput> = {}): AdminProjectInput {
  return {
    title: 'Atlas Notes',
    slug: 'atlas-notes',
    shortDescription: 'A calm workspace for research notes.',
    description: 'Atlas Notes helps researchers capture and connect ideas.',
    objectives: 'Stay fast and focused.',
    categoryId: 'cat-web',
    coverImage: null,
    coverStoragePath: null,
    technologies: ['React', 'TypeScript'],
    githubUrl: 'https://github.com/example/atlas-notes',
    demoUrl: 'https://atlas.example.com',
    status: 'draft',
    isFeatured: false,
    ...overrides,
  };
}

describe('admin validation', () => {
  it('suggests clean kebab-case slugs from titles', () => {
    expect(slugifyTitle('  Café Notes & Ideas!  ')).toBe('cafe-notes-ideas');
    expect(slugifyTitle('---')).toBe('');
    expect(slugifyTitle('A Very Long Title '.repeat(10)).length).toBeLessThanOrEqual(80);
  });

  it('parses comma-separated technologies into unique trimmed tags', () => {
    expect(parseTechnologies(' React, TypeScript , react, Supabase, , ')).toEqual([
      'React',
      'TypeScript',
      'Supabase',
    ]);
  });

  it('accepts a complete valid project input', () => {
    expect(validateProjectInput(makeProjectInput())).toEqual({});
    expect(
      hasValidationErrors(
        validateProjectInput(
          makeProjectInput({
            coverImage: 'https://images.example.com/cover.webp',
            githubUrl: 'http://github.com/example/atlas',
            demoUrl: null,
            status: 'published',
          }),
        ),
      ),
    ).toBe(false);
  });

  it('reports invalid required fields, URLs, and technology limits', () => {
    const errors = validateProjectInput(
      makeProjectInput({
        title: 'A',
        slug: 'Not A Slug',
        shortDescription: ' ',
        description: ' ',
        coverImage: 'javascript:alert(1)',
        githubUrl: 'ftp://example.com/repo',
        demoUrl: 'not-a-url',
        technologies: Array.from({ length: 21 }, (_, index) => `Tech ${index}`),
        status: 'scheduled' as AdminProjectInput['status'],
      }),
    );

    expect(errors.title).toMatch(/title/i);
    expect(errors.slug).toMatch(/lowercase/i);
    expect(errors.shortDescription).toMatch(/short description/i);
    expect(errors.description).toMatch(/description is required/i);
    expect(errors.coverImage).toMatch(/https/i);
    expect(errors.githubUrl).toMatch(/http/i);
    expect(errors.demoUrl).toMatch(/http/i);
    expect(errors.technologies).toMatch(/at most 20/i);
    expect(errors.status).toMatch(/valid publication status/i);
  });

  it('rejects overlong technology names and non-https cover images', () => {
    const errors = validateProjectInput(
      makeProjectInput({
        coverImage: 'http://images.example.com/cover.webp',
        technologies: ['x'.repeat(61)],
      }),
    );
    expect(errors.coverImage).toMatch(/https/i);
    expect(errors.technologies).toMatch(/under 60/i);
  });

  it('validates category inputs and reports field errors', () => {
    const valid: AdminCategoryInput = {
      name: 'Tools',
      slug: 'tools',
      description: 'Small utilities.',
    };
    expect(validateCategoryInput(valid)).toEqual({});
    expect(
      hasValidationErrors(
        validateCategoryInput({ name: 'T', slug: 'Bad Slug', description: 'x'.repeat(241) }),
      ),
    ).toBe(true);
    expect(validateCategoryInput({ name: 'Tools', slug: 'tools', description: null })).toEqual({});
  });

  it('normalizes project and category input before submission', () => {
    const project = normalizeProjectInput({
      ...makeProjectInput(),
      title: '  Atlas Notes  ',
      slug: '  Atlas-Notes ',
      objectives: '   ',
      coverImage: '',
      githubUrl: ' https://github.com/example/atlas-notes ',
      tech: undefined,
      technologies: [' React ', '  ', 'TypeScript '],
    } as AdminProjectInput);

    expect(project.title).toBe('Atlas Notes');
    expect(project.slug).toBe('atlas-notes');
    expect(project.objectives).toBeNull();
    expect(project.coverImage).toBeNull();
    expect(project.githubUrl).toBe('https://github.com/example/atlas-notes');
    expect(project.technologies).toEqual(['React', 'TypeScript']);

    expect(normalizeCategoryInput({ name: ' Tools ', slug: ' Tools ', description: '  ' })).toEqual(
      { name: 'Tools', slug: 'tools', description: null },
    );
    expect(
      normalizeCategoryInput({ name: 'Tools', slug: 'tools', description: ' Helpful ' }),
    ).toEqual({ name: 'Tools', slug: 'tools', description: 'Helpful' });
  });
});
