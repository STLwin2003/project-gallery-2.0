import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ExternalLink,
  Eye,
  FolderKanban,
  Heart,
} from 'lucide-react';
import { Link, useParams } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import { GitHubIcon } from '@/components/common/GitHubIcon';
import { RouteLoading } from '@/components/common/RouteLoading';
import { LikeButton } from '@/features/likes/components/LikeButton';
import { useProjectBySlug, useRelatedProjects } from '@/features/projects/hooks';
import { ProjectCover } from '@/features/projects/components/ProjectCover';
import {
  ProjectGridSkeleton,
  QueryErrorState,
} from '@/features/projects/components/PortfolioStates';
import { ProjectGrid } from '@/features/projects/components/ProjectGrid';
import { TechnologyList } from '@/features/projects/components/TechnologyList';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { NotFoundPage } from '@/pages/errors/NotFoundPage';
import type { ProjectDetail, ProjectStatus } from '@/types/project';
import { formatDate } from '@/utils/date';
import { getSafeHttpUrl } from '@/utils/url';

const statusLabels: Record<ProjectStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
};

function ProjectDetailSkeleton() {
  return (
    <section className="py-10 sm:py-14" role="status" aria-live="polite">
      <span className="sr-only">Loading project…</span>
      <Container>
        <div aria-hidden="true" className="animate-pulse space-y-4 motion-reduce:animate-none">
          <div className="h-3 w-48 rounded-full bg-ink/10" />
          <div className="h-12 w-3/4 max-w-2xl rounded-2xl bg-ink/10" />
          <div className="h-4 w-full max-w-xl rounded-full bg-ink/5" />
          <div className="h-4 w-2/3 max-w-lg rounded-full bg-ink/5" />
          <div className="mt-8 aspect-[16/9] w-full rounded-[2rem] bg-ink/5" />
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-3">
              <div className="h-4 w-full rounded-full bg-ink/5" />
              <div className="h-4 w-11/12 rounded-full bg-ink/5" />
              <div className="h-4 w-4/5 rounded-full bg-ink/5" />
            </div>
            <div className="h-56 rounded-[1.75rem] bg-ink/5" />
          </div>
        </div>
      </Container>
    </section>
  );
}

interface RelatedProjectsProps {
  project: ProjectDetail;
}

function RelatedProjects({ project }: RelatedProjectsProps) {
  const query = useRelatedProjects({ id: project.id, categoryId: project.categoryId });

  return (
    <section
      aria-labelledby="related-projects-heading"
      className="mt-14 border-t border-ink/10 pt-10 sm:mt-16 sm:pt-12"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase">
            <span className="h-px w-7 bg-accent" aria-hidden="true" />
            Keep exploring
          </p>
          <h2
            id="related-projects-heading"
            className="mt-3 text-balance text-2xl font-semibold tracking-[-0.04em] text-ink sm:text-3xl"
          >
            Related{' '}
            <span className="font-display font-normal tracking-[-0.02em] italic">projects.</span>
          </h2>
        </div>
        <Link to="/projects" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
          View all projects
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-7">
        {query.isPending && <ProjectGridSkeleton count={3} />}

        {query.isError && (
          <QueryErrorState
            error={query.error}
            onRetry={() => void query.refetch()}
            title="We couldn’t load related projects"
          />
        )}

        {query.isSuccess && query.data.length === 0 && (
          <p className="text-sm leading-6 text-ink-soft">
            No related projects to show yet.{' '}
            <Link
              to="/projects"
              className="font-semibold text-accent-strong underline underline-offset-4 hover:decoration-2"
            >
              Browse the full gallery
            </Link>
            .
          </p>
        )}

        {query.isSuccess && query.data.length > 0 && <ProjectGrid projects={query.data} />}
      </div>
    </section>
  );
}

interface ProjectDetailContentProps {
  project: ProjectDetail;
  isAdminPreview: boolean;
}

function ProjectDetailContent({ project, isAdminPreview }: ProjectDetailContentProps) {
  const displayDate = formatDate(project.publishedAt ?? project.createdAt);
  const dateTime = project.publishedAt ?? project.createdAt;
  const githubUrl = getSafeHttpUrl(project.githubUrl);
  const demoUrl = getSafeHttpUrl(project.demoUrl);
  const hasExternalLinks = githubUrl !== null || demoUrl !== null;
  const likeLabel = `${project.likesCount} ${project.likesCount === 1 ? 'like' : 'likes'}`;

  return (
    <article className="py-8 sm:py-12">
      <Container>
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-ink-muted">
            <li>
              <Link to="/projects" className="transition hover:text-accent-strong">
                Projects
              </Link>
            </li>
            {project.category && (
              <>
                <li aria-hidden="true">/</li>
                <li>
                  <Link
                    to={`/projects?category=${encodeURIComponent(project.category.slug)}`}
                    className="transition hover:text-accent-strong"
                  >
                    {project.category.name}
                  </Link>
                </li>
              </>
            )}
            <li aria-hidden="true">/</li>
            <li className="min-w-0">
              <span
                aria-current="page"
                className="block max-w-[16rem] truncate text-ink sm:max-w-xs"
              >
                {project.title}
              </span>
            </li>
          </ol>
        </nav>

        {isAdminPreview && (
          <div
            role="status"
            className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-amber/60 bg-amber-soft/70 px-4 py-3 text-sm font-semibold text-ink"
          >
            <span className="inline-flex items-center gap-2">
              <Eye className="size-4 shrink-0 text-ink" aria-hidden="true" />
              Admin preview · {statusLabels[project.status]}
            </span>
            <span className="text-xs font-medium text-ink-soft sm:text-sm">
              This project isn’t visible to visitors until it’s published.
            </span>
          </div>
        )}

        <header className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            {project.category ? (
              <Link
                to={`/projects?category=${encodeURIComponent(project.category.slug)}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-surface px-3 py-1 text-[0.66rem] font-extrabold tracking-[0.12em] text-accent-strong uppercase transition hover:border-accent/40 hover:bg-accent-soft"
              >
                <FolderKanban className="size-3.5" aria-hidden="true" />
                {project.category.name}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-surface px-3 py-1 text-[0.66rem] font-extrabold tracking-[0.12em] text-ink-muted uppercase">
                <FolderKanban className="size-3.5" aria-hidden="true" />
                Uncategorized
              </span>
            )}
            {isAdminPreview && (
              <span className="rounded-full bg-ink px-3 py-1 text-[0.66rem] font-extrabold tracking-[0.12em] text-white uppercase">
                {statusLabels[project.status]}
              </span>
            )}
          </div>

          <h1 className="mt-4 text-balance text-4xl leading-[1.05] font-semibold tracking-[-0.05em] text-ink sm:text-5xl lg:text-[3.5rem]">
            {project.title}
          </h1>
          <p className="mt-4 text-pretty text-base leading-7 text-ink-soft sm:text-lg sm:leading-8">
            {project.shortDescription}
          </p>

          <LikeButton project={project} />

          <dl className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-ink-muted">
            <div className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-4 text-accent" aria-hidden="true" />
              <dt className="sr-only">{project.publishedAt ? 'Published' : 'Created'}</dt>
              <dd>
                {displayDate ? <time dateTime={dateTime}>{displayDate}</time> : 'Date unavailable'}
              </dd>
            </div>
          </dl>
        </header>

        <div className="shadow-card mt-8 overflow-hidden rounded-[2rem] border border-ink/10 bg-canvas">
          <div className="aspect-[16/9] w-full">
            <ProjectCover
              src={project.coverImage}
              alt={`${project.title} cover image`}
              fallbackLabel={`${project.title} cover placeholder`}
              fallbackTitle={project.title}
              loading="eager"
            />
          </div>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
          <div className="min-w-0 space-y-8">
            <section aria-labelledby="project-about-heading">
              <h2
                id="project-about-heading"
                className="text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase"
              >
                About this project
              </h2>
              <p className="mt-4 whitespace-pre-line text-pretty text-base leading-8 text-ink-soft">
                {project.description}
              </p>
            </section>

            {project.objectives && (
              <section
                aria-labelledby="project-objectives-heading"
                className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-7"
              >
                <h2
                  id="project-objectives-heading"
                  className="flex items-center gap-2 text-lg font-bold tracking-[-0.03em] text-ink"
                >
                  <span className="grid size-8 place-items-center rounded-xl bg-amber-soft text-ink">
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </span>
                  Objectives
                </h2>
                <p className="mt-3 whitespace-pre-line text-pretty text-[0.95rem] leading-7 text-ink-soft">
                  {project.objectives}
                </p>
              </section>
            )}

            {project.technologies.length > 0 && (
              <section aria-labelledby="project-technologies-heading">
                <h2
                  id="project-technologies-heading"
                  className="text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase"
                >
                  Technologies
                </h2>
                <TechnologyList technologies={project.technologies} className="mt-4" />
              </section>
            )}

            {project.images.length > 0 && (
              <section aria-labelledby="project-screenshots-heading">
                <h2
                  id="project-screenshots-heading"
                  className="text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase"
                >
                  Screenshots
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {project.images.map((image, index) => {
                    const alt = image.altText ?? `${project.title} screenshot ${index + 1}`;
                    return (
                      <figure
                        key={image.id}
                        className="shadow-card overflow-hidden rounded-[1.4rem] border border-ink/10 bg-surface"
                      >
                        <div className="aspect-[16/10] overflow-hidden bg-canvas">
                          <ProjectCover
                            src={image.imageUrl}
                            alt={alt}
                            fallbackLabel={`${project.title} screenshot placeholder`}
                            loading="lazy"
                          />
                        </div>
                        {image.altText && (
                          <figcaption className="px-4 py-3 text-xs leading-5 text-ink-muted">
                            {image.altText}
                          </figcaption>
                        )}
                      </figure>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          <aside
            aria-label="Project details"
            className="space-y-5 lg:sticky lg:top-24 lg:self-start"
          >
            <div className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6">
              <h2 className="text-[0.68rem] font-extrabold tracking-[0.2em] text-ink-muted uppercase">
                Project details
              </h2>
              <dl className="mt-5 space-y-4 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-ink-muted">
                    {project.publishedAt ? 'Published' : 'Created'}
                  </dt>
                  <dd className="text-right font-semibold text-ink">
                    {displayDate ? <time dateTime={dateTime}>{displayDate}</time> : 'Unavailable'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-t border-ink/10 pt-4">
                  <dt className="text-ink-muted">Category</dt>
                  <dd className="text-right font-semibold text-ink">
                    {project.category ? (
                      <Link
                        to={`/projects?category=${encodeURIComponent(project.category.slug)}`}
                        className="underline-offset-4 transition hover:text-accent-strong hover:underline"
                      >
                        {project.category.name}
                      </Link>
                    ) : (
                      'Uncategorized'
                    )}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-t border-ink/10 pt-4">
                  <dt className="text-ink-muted">Likes</dt>
                  <dd className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <Heart className="size-3.5 fill-rose-500 text-rose-500" aria-hidden="true" />
                    <span aria-label={likeLabel}>{project.likesCount}</span>
                  </dd>
                </div>
              </dl>
            </div>

            {hasExternalLinks && (
              <div className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6">
                <h2 className="text-[0.68rem] font-extrabold tracking-[0.2em] text-ink-muted uppercase">
                  Links
                </h2>
                <div className="mt-4 flex flex-col gap-2.5">
                  {githubUrl && (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonStyles({ variant: 'secondary', size: 'md' })}
                    >
                      <GitHubIcon className="size-4" />
                      View source
                      <ArrowUpRight className="ml-auto size-4 text-ink-muted" aria-hidden="true" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  )}
                  {demoUrl && (
                    <a
                      href={demoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonStyles({ size: 'md' })}
                    >
                      <ExternalLink className="size-4" aria-hidden="true" />
                      Live demo
                      <ArrowUpRight className="ml-auto size-4 opacity-70" aria-hidden="true" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            <Link
              to="/projects"
              className={buttonStyles({
                variant: 'ghost',
                size: 'sm',
                className: 'w-full justify-start px-2',
              })}
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to all projects
            </Link>
          </aside>
        </div>

        <RelatedProjects project={project} />
      </Container>
    </article>
  );
}

export function ProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const query = useProjectBySlug(slug?.trim() ?? '');
  const auth = useAuth();
  const project = query.data ?? null;

  const isNonPublished = project !== null && project.status !== 'published';
  const authResolving =
    auth.status === 'loading' ||
    (auth.status === 'authenticated' &&
      (auth.roleStatus === 'loading' || auth.roleStatus === 'idle'));
  const waitingForRole = isNonPublished && authResolving;
  const isAdminPreview = isNonPublished && auth.isAdmin;
  const isHidden = isNonPublished && !authResolving && !auth.isAdmin;

  useDocumentTitle(
    query.isPending || waitingForRole
      ? 'Project'
      : !project || isHidden
        ? 'Project not found'
        : project.title,
  );

  if (query.isPending) return <ProjectDetailSkeleton />;

  if (query.isError) {
    return (
      <section className="py-10 sm:py-14">
        <Container>
          <QueryErrorState
            error={query.error}
            onRetry={() => void query.refetch()}
            title="We couldn’t load this project"
          />
        </Container>
      </section>
    );
  }

  if (!project) return <NotFoundPage />;

  if (waitingForRole) {
    return <RouteLoading label="Checking preview access…" />;
  }

  if (isHidden) return <NotFoundPage />;

  return <ProjectDetailContent project={project} isAdminPreview={isAdminPreview} />;
}
