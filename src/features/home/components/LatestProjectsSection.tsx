import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import { SectionHeading } from '@/components/common/SectionHeading';
import { useLatestProjects } from '@/features/projects/hooks';
import {
  EmptyState,
  ProjectGridSkeleton,
  QueryErrorState,
} from '@/features/projects/components/PortfolioStates';
import { ProjectGrid } from '@/features/projects/components/ProjectGrid';

export function LatestProjectsSection() {
  const query = useLatestProjects();

  return (
    <section
      id="latest"
      className="scroll-mt-24 border-y border-ink/10 bg-surface/45 py-14 sm:py-20"
    >
      <Container>
        <SectionHeading
          eyebrow="Recently published"
          title={
            <>
              Latest{' '}
              <span className="font-display font-normal tracking-[-0.02em] italic">projects.</span>
            </>
          }
          description="The newest additions to the portfolio, in the order they went live."
          action={
            <Link
              to="/projects?sort=newest"
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
            >
              Open the gallery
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
              title="We couldn’t load the latest projects"
            />
          )}

          {query.isSuccess && query.data.length === 0 && (
            <EmptyState
              title="Nothing published yet"
              description="New projects will appear here as soon as they’re published to the gallery."
              action={
                <Link to="/about" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                  Learn about ProjectHub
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
