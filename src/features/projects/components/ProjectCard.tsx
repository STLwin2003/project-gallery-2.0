import { ArrowUpRight, Heart } from 'lucide-react';
import { Link } from 'react-router';

import { ProjectCover } from '@/features/projects/components/ProjectCover';
import { TechnologyList } from '@/features/projects/components/TechnologyList';
import type { ProjectSummary } from '@/types/project';
import { formatDate } from '@/utils/date';

interface ProjectCardProps {
  project: ProjectSummary;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const displayDate = formatDate(project.publishedAt ?? project.createdAt);
  const likeLabel = `${project.likesCount} ${project.likesCount === 1 ? 'like' : 'likes'}`;

  return (
    <article className="h-full">
      <Link
        to={`/projects/${project.slug}`}
        className="shadow-card group flex h-full flex-col overflow-hidden rounded-[1.6rem] border border-ink/10 bg-surface transition duration-300 hover:-translate-y-1 hover:border-ink/20 hover:shadow-float focus-visible:outline-offset-4"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-canvas">
          <ProjectCover
            src={project.coverImage}
            alt={`${project.title} cover image`}
            fallbackLabel={`${project.title} cover placeholder`}
            fallbackTitle={project.title}
            loading="lazy"
            imageClassName="transition duration-500 group-hover:scale-[1.04]"
          />
          <span className="absolute top-4 left-4 rounded-full border border-white/20 bg-ink/80 px-3 py-1 text-[0.62rem] font-extrabold tracking-[0.12em] text-white uppercase backdrop-blur">
            {project.category?.name ?? 'Uncategorized'}
          </span>
        </div>

        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 text-xs font-semibold text-ink-muted">
            {displayDate ? (
              <time dateTime={project.publishedAt ?? project.createdAt}>{displayDate}</time>
            ) : (
              <span>Date unavailable</span>
            )}
            <span className="inline-flex items-center gap-1.5" aria-label={likeLabel}>
              <Heart className="size-3.5 text-rose-500" aria-hidden="true" />
              {project.likesCount}
            </span>
          </div>

          <h3 className="mt-3 text-xl font-bold tracking-[-0.035em] text-ink transition-colors group-hover:text-accent-strong">
            {project.title}
          </h3>
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-ink-soft">
            {project.shortDescription}
          </p>

          <div className="mt-auto flex items-end justify-between gap-3 pt-5">
            <TechnologyList technologies={project.technologies} limit={4} />
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-full border border-ink/10 bg-canvas/70 text-ink-muted transition group-hover:border-accent/30 group-hover:bg-accent-soft group-hover:text-accent-strong"
            >
              <ArrowUpRight className="size-3.5" />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
