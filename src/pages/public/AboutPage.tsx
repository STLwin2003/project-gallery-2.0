import {
  ArrowUpRight,
  Compass,
  HeartHandshake,
  Layers3,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import { GitHubIcon } from '@/components/common/GitHubIcon';
import { siteConfig } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const highlights = [
  {
    title: 'Published work, clearly told',
    description:
      'Each project page covers what it does, the objectives behind it, the technologies used, and screenshots that show it in context.',
    icon: Layers3,
  },
  {
    title: 'Easy to explore',
    description:
      'Search by title, filter by category, and sort by newest or most liked. Every view has a shareable link you can come back to.',
    icon: Search,
  },
  {
    title: 'Built in the open',
    description:
      'ProjectHub is an evolving open-source portfolio. The code, database migrations, and security rules live in the repository.',
    icon: Sparkles,
  },
] as const;

const principles = [
  {
    title: 'Public by default',
    description:
      'Anyone can browse published projects, categories, and project details without an account.',
    icon: Compass,
  },
  {
    title: 'Secure foundations',
    description:
      'Access rules are enforced in PostgreSQL with row-level security, and only public keys ever reach the browser.',
    icon: ShieldCheck,
  },
  {
    title: 'Thoughtful interface',
    description:
      'Warm typography, clear hierarchy, responsive layouts, and reduced-motion support are part of the build, not an afterthought.',
    icon: HeartHandshake,
  },
] as const;

const stack = [
  'React 19',
  'TypeScript',
  'Vite',
  'Tailwind CSS 4',
  'React Router',
  'TanStack Query',
  'Supabase',
] as const;

export function AboutPage() {
  useDocumentTitle('About');

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-ink/10 bg-surface/35">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="bg-dot-grid absolute inset-0 opacity-45 [mask-image:linear-gradient(to_bottom,black,transparent_92%)]" />
          <div className="absolute -top-24 right-[-6rem] size-96 rounded-full bg-accent/15 blur-3xl" />
          <div className="absolute -bottom-24 left-[-6rem] size-72 rounded-full bg-amber/25 blur-3xl" />
        </div>

        <Container className="py-14 sm:py-20 lg:py-24">
          <div className="max-w-3xl">
            <p className="flex items-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase">
              <span className="h-px w-7 bg-accent" aria-hidden="true" />
              About ProjectHub
            </p>
            <h1 className="mt-4 text-balance text-4xl leading-[1.02] font-semibold tracking-[-0.05em] text-ink sm:text-5xl lg:text-[3.8rem]">
              A considered home for the work{' '}
              <span className="font-display font-normal tracking-[-0.025em] italic">
                behind the code.
              </span>
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-base leading-8 text-ink-soft sm:text-lg">
              ProjectHub is my personal project portfolio and gallery. It brings together the
              academic, personal, and professional things I build, and gives each one room to
              explain what it is, how it works, and why it was worth making.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/projects" className={buttonStyles({ size: 'lg' })}>
                Explore the gallery
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
              <a
                href={siteConfig.githubProfileUrl}
                target="_blank"
                rel="noreferrer"
                className={buttonStyles({ variant: 'secondary', size: 'lg' })}
              >
                <GitHubIcon className="size-4" />
                GitHub profile
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </div>
          </div>
        </Container>
      </section>

      <section aria-labelledby="about-highlights-heading" className="py-14 sm:py-20">
        <Container>
          <div className="max-w-2xl">
            <p className="flex items-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase">
              <span className="h-px w-7 bg-accent" aria-hidden="true" />
              What you’ll find
            </p>
            <h2
              id="about-highlights-heading"
              className="mt-4 text-balance text-3xl font-semibold tracking-[-0.045em] text-ink sm:text-4xl"
            >
              More than a list of{' '}
              <span className="font-display font-normal tracking-[-0.02em] italic">links.</span>
            </h2>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {highlights.map(({ title, description, icon: Icon }, index) => (
              <article
                key={title}
                className="shadow-card flex h-full flex-col rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-7"
              >
                <span
                  className={
                    index === 1
                      ? 'grid size-11 place-items-center rounded-2xl bg-amber-soft text-ink'
                      : 'grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent-strong'
                  }
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-xl font-bold tracking-[-0.03em] text-ink">{title}</h3>
                <p className="mt-2.5 text-sm leading-6 text-ink-soft sm:text-[0.95rem] sm:leading-7">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section
        aria-labelledby="about-principles-heading"
        className="border-y border-ink/10 bg-surface/45 py-14 sm:py-20"
      >
        <Container>
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14">
            <div>
              <p className="flex items-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase">
                <span className="h-px w-7 bg-accent" aria-hidden="true" />
                How it’s built
              </p>
              <h2
                id="about-principles-heading"
                className="mt-4 text-balance text-3xl font-semibold tracking-[-0.045em] text-ink sm:text-4xl"
              >
                Small, deliberate, and{' '}
                <span className="font-display font-normal tracking-[-0.02em] italic">
                  dependable.
                </span>
              </h2>
              <p className="mt-4 max-w-xl text-pretty text-[0.95rem] leading-7 text-ink-soft">
                ProjectHub is built in clear phases, with a focus on strong foundations: typed
                React, a relational database with strict policies, and a public experience that
                stays fast and accessible on every screen size.
              </p>

              <ul className="mt-7 flex flex-wrap gap-2" aria-label="Technology stack">
                {stack.map((item) => (
                  <li
                    key={item}
                    className="rounded-full border border-ink/10 bg-surface px-3 py-1.5 text-xs font-bold text-ink-soft"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <ul className="space-y-3">
              {principles.map(({ title, description, icon: Icon }) => (
                <li
                  key={title}
                  className="shadow-card flex items-start gap-4 rounded-[1.5rem] border border-ink/10 bg-surface p-5 sm:p-6"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink text-white">
                    <Icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold tracking-[-0.02em] text-ink sm:text-lg">
                      {title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-6 text-ink-soft">{description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <section id="setup" className="scroll-mt-24 py-14 sm:py-20">
        <Container>
          <div className="grid gap-6 lg:grid-cols-2">
            <article className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8">
              <span className="grid size-11 place-items-center rounded-2xl bg-amber-soft text-ink">
                <Rocket className="size-5" aria-hidden="true" />
              </span>
              <h2 className="mt-5 text-2xl font-bold tracking-[-0.03em] text-ink">
                Run ProjectHub locally
              </h2>
              <p className="mt-3 text-sm leading-6 text-ink-soft sm:text-[0.95rem] sm:leading-7">
                The public portfolio reads from Supabase. Apply the migrations in{' '}
                <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[0.8em] text-ink">
                  supabase/migrations
                </code>{' '}
                to your project, then create a local environment file with your project URL and
                public anon or publishable key.
              </p>
              <pre className="mt-5 overflow-x-auto rounded-2xl bg-ink px-4 py-4 font-mono text-[0.7rem] leading-6 text-white/85">
                <code>
                  {
                    'VITE_SUPABASE_URL=https://<project-ref>.supabase.co\nVITE_SUPABASE_ANON_KEY=<public-anon-or-publishable-key>'
                  }
                </code>
              </pre>
              <p className="mt-4 text-xs leading-5 text-ink-muted">
                Never put a service-role or secret key in a browser environment variable. Without a
                valid public configuration, public pages explain what’s missing instead of showing
                stale or broken content.
              </p>
            </article>

            <article className="shadow-card flex flex-col rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8">
              <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent-strong">
                <GitHubIcon className="size-5" />
              </span>
              <h2 className="mt-5 text-2xl font-bold tracking-[-0.03em] text-ink">Get in touch</h2>
              <p className="mt-3 text-sm leading-6 text-ink-soft sm:text-[0.95rem] sm:leading-7">
                Questions, feedback, or a shared interest in something I’ve built? GitHub is the
                best place to find me. You can also browse the source behind this site.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <a
                  href={siteConfig.githubProfileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonStyles({ size: 'md' })}
                >
                  <GitHubIcon className="size-4" />@{siteConfig.githubHandle}
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
                <a
                  href={siteConfig.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonStyles({ variant: 'secondary', size: 'md' })}
                >
                  <GitHubIcon className="size-4" />
                  ProjectHub source
                  <ArrowUpRight className="size-4 text-ink-muted" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </div>
            </article>
          </div>
        </Container>
      </section>
    </>
  );
}
