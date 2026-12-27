import { FolderKanban, PencilLine, Plus, Tags, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { FormAlert } from '@/components/common/FormAlert';
import { AdminCategoryForm } from '@/features/admin/components/AdminCategoryForm';
import {
  AdminErrorState,
  AdminLoadingPanel,
  AdminPageHeader,
  ConfirmDialog,
} from '@/features/admin/components/AdminStates';
import {
  useAdminCategories,
  useDeleteAdminCategory,
  useReassignAndDeleteCategory,
} from '@/features/admin/hooks';
import { EmptyState } from '@/features/projects/components/PortfolioStates';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { isAdminDataError } from '@/services/admin-error';
import type { AdminCategory } from '@/types/admin';

function deleteErrorMessage(error: unknown): string {
  return isAdminDataError(error)
    ? error.message
    : 'We couldn’t delete this category. Please try again.';
}

export function AdminCategoriesPage() {
  useDocumentTitle('Manage categories');
  const categoriesQuery = useAdminCategories();
  const deleteMutation = useDeleteAdminCategory();
  const reassignMutation = useReassignAndDeleteCategory();

  const [createOpen, setCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategory | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const categories = categoriesQuery.data ?? [];
  const isDeleting = deleteMutation.isPending || reassignMutation.isPending;
  const needsReassign = (deleteTarget?.projectCount ?? 0) > 0;
  const reassignOptions = categories.filter((category) => category.id !== deleteTarget?.id);

  const closeDeleteDialog = () => {
    if (isDeleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
    setReassignTargetId('');
  };

  const openDeleteDialog = (category: AdminCategory) => {
    setNotice(null);
    setDeleteError(null);
    setReassignTargetId('');
    setDeleteTarget(category);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    setDeleteError(null);

    if (needsReassign) {
      if (!reassignTargetId) {
        setDeleteError('Choose another category to move these projects to.');
        return;
      }
      reassignMutation.mutate(
        { categoryId: deleteTarget.id, targetCategoryId: reassignTargetId },
        {
          onSuccess: (result) => {
            setNotice(
              `“${deleteTarget.name}” was deleted and ${result.movedProjects} ${
                result.movedProjects === 1 ? 'project was' : 'projects were'
              } reassigned.`,
            );
            setDeleteTarget(null);
            setDeleteError(null);
            setReassignTargetId('');
          },
          onError: (error) => {
            setDeleteError(deleteErrorMessage(error));
            void categoriesQuery.refetch();
          },
        },
      );
      return;
    }

    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        setNotice(`“${deleteTarget.name}” was deleted.`);
        setDeleteTarget(null);
        setDeleteError(null);
      },
      onError: (error) => {
        setDeleteError(deleteErrorMessage(error));
        void categoriesQuery.refetch();
      },
    });
  };

  return (
    <div className="space-y-7">
      <AdminPageHeader
        eyebrow="Taxonomy"
        title={
          <>
            Manage{' '}
            <span className="font-display font-normal tracking-[-0.02em] italic">categories.</span>
          </>
        }
        description="Categories power gallery filters and homepage groupings. A category with projects can only be deleted after its projects are atomically reassigned to another category."
        actions={
          <button
            type="button"
            onClick={() => {
              setCreateOpen(true);
              setEditingId(null);
            }}
            disabled={createOpen}
            className={buttonStyles({ size: 'sm' })}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            New category
          </button>
        }
      />

      {notice && (
        <FormAlert tone="success" className="max-w-3xl">
          {notice}
        </FormAlert>
      )}

      {createOpen && (
        <section
          aria-labelledby="new-category-heading"
          className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-5 sm:p-6"
        >
          <h2
            id="new-category-heading"
            className="mb-4 text-lg font-bold tracking-[-0.03em] text-ink"
          >
            New category
          </h2>
          <AdminCategoryForm
            onCancel={() => setCreateOpen(false)}
            onSaved={(message) => {
              setCreateOpen(false);
              setNotice(message);
            }}
          />
        </section>
      )}

      {categoriesQuery.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, index) => (
            <AdminLoadingPanel key={index} label="Loading categories…" />
          ))}
        </div>
      ) : categoriesQuery.isError ? (
        <AdminErrorState
          error={categoriesQuery.error}
          onRetry={() => void categoriesQuery.refetch()}
          title="We couldn’t load categories"
        />
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories yet"
          description="Create a category such as Web Apps, Tools, or Experiments to organize projects and power gallery filters."
          action={
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className={buttonStyles({ size: 'sm' })}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              New category
            </button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {categories.map((category) => (
            <li
              key={category.id}
              className="shadow-card rounded-[1.5rem] border border-ink/10 bg-surface p-4 sm:p-5"
            >
              {editingId === category.id ? (
                <AdminCategoryForm
                  key={category.id}
                  category={category}
                  onCancel={() => setEditingId(null)}
                  onSaved={(message) => {
                    setEditingId(null);
                    setNotice(message);
                  }}
                />
              ) : (
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold tracking-[-0.03em] text-ink">
                        {category.name}
                      </h2>
                      <code className="rounded-full bg-canvas px-2.5 py-1 font-mono text-[0.68rem] font-semibold text-ink-muted">
                        {category.slug}
                      </code>
                    </div>
                    <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-soft">
                      {category.description ?? 'No description yet.'}
                    </p>
                    <Link
                      to={`/admin/projects?category=${encodeURIComponent(category.id)}`}
                      className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-accent-strong underline underline-offset-4"
                    >
                      <FolderKanban className="size-3.5" aria-hidden="true" />
                      {category.projectCount} {category.projectCount === 1 ? 'project' : 'projects'}{' '}
                      — view in projects
                    </Link>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(category.id);
                        setCreateOpen(false);
                      }}
                      disabled={editingId === category.id}
                      className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                      aria-label={`Edit ${category.name}`}
                    >
                      <PencilLine className="size-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeleteDialog(category)}
                      className={buttonStyles({
                        variant: 'ghost',
                        size: 'sm',
                        className: 'text-red-700 hover:bg-red-50',
                      })}
                      aria-label={`Delete ${category.name}`}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title={
          needsReassign
            ? `Delete “${deleteTarget?.name}” and reassign its projects?`
            : `Delete “${deleteTarget?.name}”?`
        }
        description={
          needsReassign
            ? `${deleteTarget?.projectCount} ${
                deleteTarget?.projectCount === 1 ? 'project uses' : 'projects use'
              } this category. Choose where to move them. Projects are reassigned and the category is deleted in one atomic database transaction.`
            : 'This category has no projects and will be permanently deleted. This cannot be undone.'
        }
        confirmLabel={needsReassign ? 'Reassign and delete' : 'Delete category'}
        isPending={isDeleting}
        error={deleteError}
        confirmDisabled={needsReassign && (reassignOptions.length === 0 || !reassignTargetId)}
        onConfirm={confirmDelete}
        onCancel={closeDeleteDialog}
      >
        {needsReassign && (
          <div>
            {reassignOptions.length === 0 ? (
              <FormAlert tone="info">
                This is the only category. Create another category first, then return to reassign
                and delete this one.
              </FormAlert>
            ) : (
              <>
                <label
                  htmlFor="category-reassign-target"
                  className="mb-1.5 block text-[0.64rem] font-extrabold tracking-[0.16em] text-ink-muted uppercase"
                >
                  Move projects to
                </label>
                <select
                  id="category-reassign-target"
                  value={reassignTargetId}
                  onChange={(event) => {
                    setReassignTargetId(event.target.value);
                    setDeleteError(null);
                  }}
                  disabled={isDeleting}
                  className="h-11 w-full rounded-2xl border border-ink/15 bg-surface px-3.5 text-sm font-semibold text-ink transition hover:border-ink/25 focus:border-accent disabled:opacity-60"
                >
                  <option value="">Choose a category…</option>
                  {reassignOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name} ({category.projectCount}{' '}
                      {category.projectCount === 1 ? 'project' : 'projects'})
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
