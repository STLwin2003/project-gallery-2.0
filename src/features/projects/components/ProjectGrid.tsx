import { ProjectCard } from '@/features/projects/components/ProjectCard';
import type { ProjectSummary } from '@/types/project';
import { cn } from '@/utils/cn';

interface ProjectGridProps {
  projects: readonly ProjectSummary[];
  className?: string;
}

export function ProjectGrid({ projects, className }: ProjectGridProps) {
  return (
    <div className={cn('grid gap-5 sm:grid-cols-2 lg:grid-cols-3', className)}>
      {projects.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))}
    </div>
  );
}
