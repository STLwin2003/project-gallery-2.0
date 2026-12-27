import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import { GitHubIcon } from '@/components/common/GitHubIcon';
import { siteConfig } from '@/config/site';

export function AboutTeaser() {
  return (
    <section id="about" className="scroll-mt-24 py-14 sm:py-20">
      <Container>
        <div className="shadow-card relative overflow-hidden rounded-[2rem] border border-ink/10 bg-surface p-6 sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-accent/10 blur-3xl"
          />
          <div className="relative grid gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
            <div>
              <p className="flex items-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase">
                <span className="h-px w-7 bg-accent" aria-hidden="true" />
                About
              </p>
              <h2 className="mt-4 max-w-xl text-balance text-3xl font-semibold tracking-[-0.045em] text-ink sm:text-4xl">
                Built to share the work{' '}
                <span className="font-display font-normal tracking-[-0.02em] italic">
                  behind the code.
                </span>
              </h2>
              <p className="mt-4 max-w-xl text-pretty text-[0.95rem] leading-7 text-ink-soft">
                ProjectHub is a personal portfolio for the things I build — academic, personal, and
                professional. Every published project includes the story behind it: what it does,
                what it set out to solve, and the tools that made it.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link to="/about" className={buttonStyles({ size: 'md' })}>
                  More about ProjectHub
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link to="/projects" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                  Browse all projects
                </Link>
              </div>
            </div>

            <div className="rounded-[1.5rem] border border-ink/10 bg-canvas/70 p-5 sm:p-6">
              <h3 className="text-[0.64rem] font-extrabold tracking-[0.18em] text-ink-muted uppercase">
                Find me elsewhere
              </h3>
              <ul className="mt-4 space-y-3">
                <li>
                  <a
                    href={siteConfig.githubProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center gap-3 rounded-xl border border-ink/10 bg-surface px-4 py-3 text-sm font-semibold text-ink transition hover:border-ink/25"
                  >
                    <GitHubIcon className="size-4 shrink-0 text-ink-soft" />
                    <span className="min-w-0">
                      <span className="block truncate">GitHub profile</span>
                      <span className="block truncate text-xs font-medium text-ink-muted">
                        @{siteConfig.githubHandle}
                      </span>
                    </span>
                    <ArrowUpRight
                      className="ml-auto size-4 shrink-0 text-ink-muted transition group-hover:text-accent-strong"
                      aria-hidden="true"
                    />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
                <li>
                  <a
                    href={siteConfig.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center gap-3 rounded-xl border border-ink/10 bg-surface px-4 py-3 text-sm font-semibold text-ink transition hover:border-ink/25"
                  >
                    <GitHubIcon className="size-4 shrink-0 text-ink-soft" />
                    <span className="min-w-0">
                      <span className="block truncate">ProjectHub source</span>
                      <span className="block truncate text-xs font-medium text-ink-muted">
                        Built in the open
                      </span>
                    </span>
                    <ArrowUpRight
                      className="ml-auto size-4 shrink-0 text-ink-muted transition group-hover:text-accent-strong"
                      aria-hidden="true"
                    />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
