import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';

import { Brand } from '@/components/common/Brand';
import { Container } from '@/components/common/Container';
import { GitHubIcon } from '@/components/common/GitHubIcon';
import { siteConfig } from '@/config/site';

const footerLinkStyles =
  'text-sm font-medium text-ink-soft underline-offset-4 transition hover:text-accent-strong hover:underline';

const exploreLinks = [
  { to: '/', label: 'Home' },
  { to: '/projects', label: 'Projects' },
  { to: '/about', label: 'About' },
] as const;

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-ink/10 bg-canvas">
      <Container className="py-10 sm:py-12">
        <div className="grid gap-10 md:grid-cols-[1.5fr_0.7fr_0.9fr] md:gap-8">
          <div>
            <Brand />
            <p className="mt-4 max-w-sm text-sm leading-6 text-ink-soft">
              A personal project portfolio and gallery — published projects, clear write-ups, and
              the story behind the code.
            </p>
          </div>

          <div>
            <h2 className="text-[0.68rem] font-extrabold tracking-[0.2em] text-ink-muted uppercase">
              Explore
            </h2>
            <ul className="mt-4 space-y-3">
              {exploreLinks.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className={footerLinkStyles}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-[0.68rem] font-extrabold tracking-[0.2em] text-ink-muted uppercase">
              Project
            </h2>
            <ul className="mt-4 space-y-3">
              <li>
                <a
                  href={siteConfig.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`${footerLinkStyles} inline-flex items-center gap-1.5`}
                >
                  <GitHubIcon className="size-3.5" />
                  Source on GitHub
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
              <li>
                <a
                  href={`${siteConfig.githubUrl}/blob/main/IMPLEMENTATION_STATUS.md`}
                  target="_blank"
                  rel="noreferrer"
                  className={`${footerLinkStyles} inline-flex items-center gap-1.5`}
                >
                  Implementation status
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
              <li>
                <a
                  href={siteConfig.githubProfileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`${footerLinkStyles} inline-flex items-center gap-1.5`}
                >
                  @{siteConfig.githubHandle} on GitHub
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-ink/10 pt-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} ProjectHub. Built one phase at a time.</p>
          <p className="inline-flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Phase {siteConfig.currentPhase} of {siteConfig.totalPhases} ·{' '}
            {siteConfig.currentPhaseLabel}
          </p>
        </div>
      </Container>
    </footer>
  );
}
