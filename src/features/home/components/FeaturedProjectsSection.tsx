import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import { SectionHeading } from '@/components/common/SectionHeading';
import { useFeaturedProjects } from '@/features/projects/hooks';
import {
  EmptyState,
  ProjectGridSkeleton,
  QueryErrorState,
} from '@/features/projects/components/PortfolioStates';
import { ProjectGrid } from '@/features/projects/components/ProjectGrid';

export function FeaturedProjectsSection() {
  const query = useFeaturedProjects();

  return (
    <section id="featured" className="scroll-mt-24 py-14 sm:py-20">
      <Container>
        <SectionHeading
          eyebrow="Selected work"
          title={
            <>
              Featured{' '}
              <span className="font-display font-normal tracking-[-0.02em] italic">projects.</span>
            </>
          }
          description="A few highlighted pieces that show the range of what I build — shipped products, experiments, and useful tools."
          action={
            <Link to="/projects" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
              View all projects
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          }
        />

        <div className="mt-10">
          {query.isPending && <ProjectGridSkeleton count={3} />}

          {query.isError && (
            <QueryErrorState
              error={query.error}
              onRetry={() => void query.refetch()}
              title="We couldn’t load featured projects"
            />
          )}

          {query.isSuccess && query.data.length === 0 && (
            <EmptyState
              title="No featured projects yet"
              description="Highlighted work will appear here once projects are published and marked as featured."
              action={
                <Link to="/projects" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                  Browse the gallery
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              }
            />
          )}

          {query.isSuccess && query.data.length > 0 && <ProjectGrid projects={query.data} />}
        </div>
      </Container>
    </section>
  );
}
