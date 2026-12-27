import { Container } from '@/components/common/Container';
import { AboutTeaser } from '@/features/home/components/AboutTeaser';
import { CategoriesSection } from '@/features/home/components/CategoriesSection';
import { FeaturedProjectsSection } from '@/features/home/components/FeaturedProjectsSection';
import { HomeHero } from '@/features/home/components/HomeHero';
import { LatestProjectsSection } from '@/features/home/components/LatestProjectsSection';
import { SetupState } from '@/features/projects/components/PortfolioStates';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { isSupabaseConfigured } from '@/lib/env';

function UnconfiguredPortfolioSection() {
  return (
    <section aria-label="Portfolio setup" className="py-14 sm:py-20">
      <Container>
        <SetupState />
      </Container>
    </section>
  );
}

export function HomePage() {
  useDocumentTitle(null);

  return (
    <>
      <HomeHero />
      {isSupabaseConfigured ? (
        <>
          <FeaturedProjectsSection />
          <LatestProjectsSection />
          <CategoriesSection />
        </>
      ) : (
        <UnconfiguredPortfolioSection />
      )}
      <AboutTeaser />
    </>
  );
}
