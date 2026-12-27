import { ArrowLeft, FileQuestion } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import {
  AdminErrorState,
  AdminLoadingPanel,
  AdminPageHeader,
} from '@/features/admin/components/AdminStates';
import { AdminProjectForm } from '@/features/admin/components/AdminProjectForm';
import { useAdminCategories, useAdminProject } from '@/features/admin/hooks';
import { EmptyState } from '@/features/projects/components/PortfolioStates';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function AdminProjectFormPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const isEdit = Boolean(id);
  useDocumentTitle(isEdit ? 'Edit project' : 'New project');

  const state = location.state as { notice?: unknown } | null;
  const initialNotice = typeof state?.notice === 'string' ? state.notice : null;

  const categoriesQuery = useAdminCategories();
  const projectQuery = useAdminProject(id ?? '');

  return (
    <div className="space-y-7">
      <AdminPageHeader
        eyebrow={isEdit ? 'Project editor' : 'New project'}
        title={
          isEdit ? (
            <>
              Edit{' '}
              <span className="font-display font-normal tracking-[-0.02em] italic">project.</span>
            </>
          ) : (
            <>
              Create a{' '}
              <span className="font-display font-normal tracking-[-0.02em] italic">project.</span>
            </>
          )
        }
        description={
          isEdit
            ? 'Update the write-up, media, links, category, and publication state. Save changes before adding screenshots to a brand-new project.'
            : 'Start with a draft or publish right away. Screenshots can be added after the project is created.'
        }
        actions={
          <Link to="/admin/projects" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            All projects
          </Link>
        }
      />

      {categoriesQuery.isError ? (
        <AdminErrorState
          error={categoriesQuery.error}
          onRetry={() => void categoriesQuery.refetch()}
          title="We couldn’t load categories"
        />
      ) : isEdit && projectQuery.isPending ? (
        <AdminLoadingPanel label="Loading project…" />
      ) : isEdit && projectQuery.isError ? (
        <AdminErrorState
          error={projectQuery.error}
          onRetry={() => void projectQuery.refetch()}
          title="We couldn’t load this project"
        />
      ) : isEdit && !projectQuery.data ? (
        <EmptyState
          icon={FileQuestion}
          title="Project not found"
          description="That project may have been deleted, or the link is incorrect. Return to the project list to choose another."
          action={
            <Link to="/admin/projects" className={buttonStyles({ size: 'sm' })}>
              Back to projects
            </Link>
          }
        />
      ) : (
        <AdminProjectForm
          key={isEdit ? projectQuery.data?.id : 'new-project'}
          project={isEdit ? (projectQuery.data ?? undefined) : undefined}
          categories={categoriesQuery.data ?? []}
          initialNotice={initialNotice}
        />
      )}
    </div>
  );
}
