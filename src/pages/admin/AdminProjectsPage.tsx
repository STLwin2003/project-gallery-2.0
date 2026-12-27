import {
  ExternalLink,
  Eye,
  FolderSearch,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { FormAlert } from '@/components/common/FormAlert';
import {
  AdminErrorState,
  AdminLoadingPanel,
  AdminPageHeader,
  ConfirmDialog,
  StatusBadge,
} from '@/features/admin/components/AdminStates';
import {
  useAdminCategories,
  useAdminProjects,
  useDeleteAdminProject,
} from '@/features/admin/hooks';
import { EmptyState } from '@/features/projects/components/PortfolioStates';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { isAdminDataError } from '@/services/admin-error';
import type { AdminProject, AdminProjectStatusFilter } from '@/types/admin';
import { formatDate } from '@/utils/date';

const PAGE_SIZE = 8;

function parseStatus(value: string | null): AdminProjectStatusFilter {
  return value === 'draft' || value === 'published' || value === 'archived' ? value : 'all';
}

function parsePage(value: string | null): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? Math.min(parsed, 9999) : 1;
}

export function AdminProjectsPage() {
  useDocumentTitle('Manage projects');
  const [searchParams, setSearchParams] = useSearchParams();
  const search = (searchParams.get('q') ?? '').trim().slice(0, 80);
  const status = parseStatus(searchParams.get('status'));
  const categoryId = searchParams.get('category') || null;
  const page = parsePage(searchParams.get('page'));

  const [deleteTarget, setDeleteTarget] = useState<AdminProject | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const categoriesQuery = useAdminCategories();
  const projectsQuery = useAdminProjects({
    search,
    status,
    categoryId,
    page,
    pageSize: PAGE_SIZE,
  });
  const deleteMutation = useDeleteAdminProject();

  const updateParams = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in changes)) next.delete('page');
    setSearchParams(next);
  };

  const openDeleteDialog = (project: AdminProject) => {
    setDeleteError(null);
    setNotice(null);
    setDeleteTarget(project);
  };

  const closeDeleteDialog = () => {
    if (deleteMutation.isPending) return;
    setDeleteDialogClosed();
  };

  const setDeleteDialogClosed = () => {
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: (result) => {
        setNotice(
          result.storageCleanupFailed
            ? `“${deleteTarget.title}” was deleted, but one or more storage files could not be removed. They are now harmless orphan objects.`
            : `“${deleteTarget.title}” was deleted.`,
        );
        setDeleteDialogClosed();
      },
      onError: (error) => {
        setDeleteError(
          isAdminDataError(error)
            ? error.message
            : 'We couldn’t delete this project. Please try again.',
        );
      },
    });
  };

  const hasFilters = Boolean(search) || status !== 'all' || categoryId !== null;
  const resetFilters = () => setSearchParams(new URLSearchParams());

  return (
    <div className="space-y-7">
      <AdminPageHeader
        eyebrow="Portfolio management"
        title={
          <>
            All{' '}
            <span className="font-display font-normal tracking-[-0.02em] italic">projects.</span>
          </>
        }
        description="Search, filter, preview, edit, publish, feature, or delete any project. Drafts and archived work are visible only to administrators."
        actions={
          <Link to="/admin/projects/new" className={buttonStyles({ size: 'sm' })}>
            <Plus className="size-3.5" aria-hidden="true" />
            New project
          </Link>
        }
      />

      {notice && (
        <FormAlert tone="success" className="max-w-3xl">
          {notice}
        </FormAlert>
      )}

      <form
        role="search"
        aria-label="Filter administrator projects"
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get('q');
          updateParams({ q: typeof value === 'string' && value.trim() ? value.trim() : null });
        }}
        className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="admin-project-search" className="sr-only">
              Search projects by title
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              key={search}
              id="admin-project-search"
              name="q"
              type="search"
              defaultValue={search}
              maxLength={80}
              placeholder="Search all projects by title…"
              className="h-11 w-full rounded-full border border-ink/15 bg-canvas/60 pr-4 pl-10 text-sm font-medium text-ink transition placeholder:text-ink-muted/80 hover:border-ink/25 focus:border-accent"
            />
          </div>
          <button type="submit" className={buttonStyles({ size: 'md', className: 'sm:px-6' })}>
            Search
          </button>
        </div>

        <div className="mt-4 grid gap-3 border-t border-ink/10 pt-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
          <div>
            <label
              htmlFor="admin-project-status"
              className="mb-1.5 block text-[0.64rem] font-extrabold tracking-[0.16em] text-ink-muted uppercase"
            >
              Status
            </label>
            <select
              id="admin-project-status"
              value={status}
              onChange={(event) =>
                updateParams({
                  status: event.target.value === 'all' ? null : event.target.value,
                })
              }
              className="h-11 w-full rounded-2xl border border-ink/15 bg-canvas/60 px-3.5 text-sm font-semibold text-ink transition hover:border-ink/25 focus:border-accent"
            >
              <option value="all">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="admin-project-category"
              className="mb-1.5 block text-[0.64rem] font-extrabold tracking-[0.16em] text-ink-muted uppercase"
            >
              Category
            </label>
            <select
              id="admin-project-category"
              value={categoryId ?? ''}
              onChange={(event) => updateParams({ category: event.target.value || null })}
              className="h-11 w-full rounded-2xl border border-ink/15 bg-canvas/60 px-3.5 text-sm font-semibold text-ink transition hover:border-ink/25 focus:border-accent"
            >
              <option value="">All categories</option>
              {(categoriesQuery.data ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className={buttonStyles({ variant: 'ghost', size: 'sm' })}
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Reset filters
            </button>
          )}
        </div>
      </form>

      {projectsQuery.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, index) => (
            <AdminLoadingPanel key={index} label="Loading projects…" />
          ))}
        </div>
      ) : projectsQuery.isError ? (
        <AdminErrorState
          error={projectsQuery.error}
          onRetry={() => void projectsQuery.refetch()}
          title="We couldn’t load projects"
        />
      ) : projectsQuery.data.items.length === 0 ? (
        <EmptyState
          icon={FolderSearch}
          title={hasFilters ? 'No projects match these filters' : 'No projects yet'}
          description={
            hasFilters
              ? 'Try another search term, status, or category, or reset the filters.'
              : 'Create a draft to start building your portfolio. Published projects appear in the public gallery.'
          }
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              >
                Reset filters
              </button>
            ) : (
              <Link to="/admin/projects/new" className={buttonStyles({ size: 'sm' })}>
                <Plus className="size-3.5" aria-hidden="true" />
                New project
              </Link>
            )
          }
        />
      ) : (
        <>
          <p className="text-sm font-medium text-ink-soft" role="status">
            {projectsQuery.data.total} {projectsQuery.data.total === 1 ? 'project' : 'projects'}
            {projectsQuery.isFetching && !projectsQuery.isPlaceholderData ? ' · refreshing…' : ''}
          </p>

          <ul className="space-y-3">
            {projectsQuery.data.items.map((project) => (
              <li
                key={project.id}
                className="shadow-card rounded-[1.5rem] border border-ink/10 bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={project.status} />
                      {project.isFeatured && (
                        <span className="rounded-full bg-amber-soft px-2.5 py-1 text-[0.62rem] font-extrabold tracking-[0.1em] text-ink uppercase">
                          Featured
                        </span>
                      )}
                      {project.category && (
                        <span className="rounded-full bg-canvas px-2.5 py-1 text-[0.62rem] font-bold text-ink-soft">
                          {project.category.name}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 truncate text-lg font-bold tracking-[-0.03em] text-ink">
                      {project.title}
                    </h2>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      /projects/{project.slug}
                    </p>
                    <dl className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-muted">
                      <div>
                        <dt className="sr-only">Likes</dt>
                        <dd>{project.likesCount} likes</dd>
                      </div>
                      <div>
                        <dt className="sr-only">Last updated</dt>
                        <dd>Updated {formatDate(project.updatedAt) ?? 'date unavailable'}</dd>
                      </div>
                      {project.publishedAt && (
                        <div>
                          <dt className="sr-only">Published</dt>
                          <dd>Published {formatDate(project.publishedAt) ?? 'date unavailable'}</dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    <Link
                      to={`/projects/${project.slug}`}
                      className={buttonStyles({ variant: 'ghost', size: 'sm' })}
                    >
                      <Eye className="size-3.5" aria-hidden="true" />
                      Preview
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </Link>
                    <Link
                      to={`/admin/projects/${project.id}/edit`}
                      className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                    >
                      <PencilLine className="size-3.5" aria-hidden="true" />
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => openDeleteDialog(project)}
                      className={buttonStyles({
                        variant: 'ghost',
                        size: 'sm',
                        className: 'text-red-700 hover:bg-red-50',
                      })}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {projectsQuery.data.totalPages > 1 && (
            <nav
              aria-label="Administrator project pagination"
              className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-5"
            >
              <button
                type="button"
                onClick={() => updateParams({ page: String(page - 1) })}
                disabled={page <= 1}
                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              >
                Previous
              </button>
              <p className="text-sm font-semibold text-ink-soft">
                Page {projectsQuery.data.page} of {Math.max(1, projectsQuery.data.totalPages)}
              </p>
              <button
                type="button"
                onClick={() => updateParams({ page: String(page + 1) })}
                disabled={page >= projectsQuery.data.totalPages}
                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title={`Delete “${deleteTarget?.title ?? 'project'}”?`}
        description="This permanently removes the project, its screenshots, and its likes. Notification history is preserved with a message snapshot. Uploaded image files are removed afterward on a best-effort basis."
        confirmLabel="Delete project"
        isPending={deleteMutation.isPending}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={closeDeleteDialog}
      />
    </div>
  );
}
