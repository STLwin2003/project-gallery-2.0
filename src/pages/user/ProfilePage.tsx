import {
  ArrowRight,
  CalendarDays,
  Heart,
  LogOut,
  Mail,
  PencilLine,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import { FormAlert } from '@/components/common/FormAlert';
import { RouteLoading } from '@/components/common/RouteLoading';
import { useSignOutAction } from '@/features/auth/hooks';
import { EmailChangeForm } from '@/features/profile/components/EmailChangeForm';
import { ProfileAvatar } from '@/features/profile/components/ProfileAvatar';
import { ProfileEditForm } from '@/features/profile/components/ProfileEditForm';
import { ProfileQueryError } from '@/features/profile/components/ProfileQueryError';
import { useMyLikedProjects, useProfile } from '@/features/profile/hooks';
import { EmptyState, ProjectGridSkeleton } from '@/features/projects/components/PortfolioStates';
import { ProjectGrid } from '@/features/projects/components/ProjectGrid';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { formatDate } from '@/utils/date';

function ProfileLoadingCard() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8"
    >
      <span className="sr-only">Loading your profile…</span>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="size-20 animate-pulse rounded-[1.6rem] bg-ink/5 motion-reduce:animate-none sm:size-24" />
        <div className="w-full space-y-3">
          <div className="h-3 w-24 animate-pulse rounded-full bg-ink/10 motion-reduce:animate-none" />
          <div className="h-6 w-48 animate-pulse rounded-full bg-ink/10 motion-reduce:animate-none" />
          <div className="h-3 w-full max-w-md animate-pulse rounded-full bg-ink/5 motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

export function ProfilePage() {
  useDocumentTitle('Your profile');

  const auth = useAuth();
  const userId = auth.user?.id ?? '';
  const profileQuery = useProfile(userId);
  const likesQuery = useMyLikedProjects(userId);
  const signOutAction = useSignOutAction();

  if (!auth.user) {
    return <RouteLoading label="Checking your session…" />;
  }

  const profile = profileQuery.data ?? null;
  const memberSince = profile ? formatDate(profile.createdAt) : null;
  const likedProjects = likesQuery.data ?? [];

  return (
    <div className="py-10 sm:py-14 lg:py-16">
      <Container>
        <header className="max-w-2xl">
          <p className="flex items-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase">
            <span className="h-px w-7 bg-accent" aria-hidden="true" />
            Your account
          </p>
          <h1 className="mt-4 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
            Your{' '}
            <span className="font-display font-normal tracking-[-0.02em] italic">profile.</span>
          </h1>
          <p className="mt-4 text-sm leading-7 text-ink-soft sm:text-[0.95rem]">
            Manage how you appear on ProjectHub, review your sign-in details, and revisit the
            projects you’ve liked.
          </p>
        </header>

        <div className="mt-8 space-y-6 sm:mt-10">
          {profileQuery.isPending ? (
            <ProfileLoadingCard />
          ) : profileQuery.isError ? (
            <ProfileQueryError
              error={profileQuery.error}
              onRetry={() => void profileQuery.refetch()}
              title="We couldn’t load your profile"
            />
          ) : !profile ? (
            <EmptyState
              title="Profile not available"
              description="Your account is signed in, but no profile record was found. If you just set up Supabase, apply the database migrations and try again."
              icon={PencilLine}
              action={
                <button
                  type="button"
                  onClick={() => void profileQuery.refetch()}
                  className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                >
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  Try again
                </button>
              }
            />
          ) : (
            <>
              <section
                aria-labelledby="profile-identity-heading"
                className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <ProfileAvatar username={profile.username} avatarUrl={profile.avatarUrl} />
                  <div className="min-w-0">
                    <p className="text-[0.64rem] font-extrabold tracking-[0.18em] text-ink-muted uppercase">
                      Member
                    </p>
                    <h2
                      id="profile-identity-heading"
                      className="mt-1 text-2xl font-bold tracking-[-0.035em] text-ink sm:text-3xl"
                    >
                      @{profile.username}
                    </h2>
                    <p className="mt-2 max-w-xl text-pretty text-sm leading-6 text-ink-soft">
                      {profile.bio ?? 'No bio yet. Add a short note about what you build.'}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-ink-muted">
                      {memberSince && (
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="size-3.5" aria-hidden="true" />
                          Member since <time dateTime={profile.createdAt}>{memberSince}</time>
                        </span>
                      )}
                      {auth.isAdmin && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-accent-strong">
                          <ShieldCheck className="size-3.5" aria-hidden="true" />
                          Administrator
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
                <section
                  aria-labelledby="profile-edit-heading"
                  className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8"
                >
                  <ProfileEditForm key={profile.id} profile={profile} />
                </section>

                <section
                  aria-labelledby="account-settings-heading"
                  className="shadow-card space-y-6 rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8"
                >
                  <div>
                    <h2
                      id="account-settings-heading"
                      className="flex items-center gap-2 text-xl font-bold tracking-[-0.03em] text-ink sm:text-2xl"
                    >
                      Account
                      <span className="rounded-full bg-canvas px-2.5 py-1 text-[0.6rem] font-extrabold tracking-[0.12em] text-ink-muted uppercase">
                        Private to you
                      </span>
                    </h2>
                    <p className="mt-1.5 text-sm leading-6 text-ink-soft">
                      Your email address is stored by Supabase Auth and is never shown on public
                      pages.
                    </p>
                  </div>

                  <dl className="space-y-4">
                    <div className="flex items-start gap-3 rounded-2xl border border-ink/10 bg-canvas/50 px-4 py-3">
                      <Mail className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                      <div className="min-w-0">
                        <dt className="text-[0.64rem] font-extrabold tracking-[0.16em] text-ink-muted uppercase">
                          Email
                        </dt>
                        <dd className="mt-1 truncate text-sm font-semibold text-ink">
                          {auth.user.email ?? 'No email on file'}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 rounded-2xl border border-ink/10 bg-canvas/50 px-4 py-3">
                      <CalendarDays
                        className="mt-0.5 size-4 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <div>
                        <dt className="text-[0.64rem] font-extrabold tracking-[0.16em] text-ink-muted uppercase">
                          Registration date
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-ink">
                          {memberSince ?? 'Date unavailable'}
                        </dd>
                      </div>
                    </div>
                  </dl>

                  <div className="border-t border-ink/10 pt-6">
                    <EmailChangeForm currentEmail={auth.user.email ?? null} />
                  </div>

                  <div className="border-t border-ink/10 pt-6">
                    {signOutAction.error && (
                      <FormAlert tone="error" className="mb-4">
                        {signOutAction.error}
                      </FormAlert>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-ink">Sign out</h3>
                        <p className="mt-0.5 text-xs leading-5 text-ink-muted">
                          End this session on this device.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void signOutAction.signOut()}
                        disabled={signOutAction.isPending}
                        className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                      >
                        <LogOut className="size-3.5" aria-hidden="true" />
                        {signOutAction.isPending ? 'Signing out…' : 'Sign out'}
                      </button>
                    </div>
                  </div>
                </section>
              </div>

              <section aria-labelledby="profile-likes-heading" className="pt-2">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-[0.64rem] font-extrabold tracking-[0.18em] text-ink-muted uppercase">
                      Your collection
                    </p>
                    <h2
                      id="profile-likes-heading"
                      className="mt-1.5 flex items-center gap-2 text-2xl font-bold tracking-[-0.035em] text-ink"
                    >
                      <Heart className="size-5 text-rose-500" aria-hidden="true" />
                      Liked projects
                    </h2>
                  </div>
                  <Link
                    to="/my-likes"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-strong underline underline-offset-4 transition hover:decoration-2"
                  >
                    View all liked projects
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>

                <div className="mt-5">
                  {likesQuery.isPending ? (
                    <ProjectGridSkeleton count={3} />
                  ) : likesQuery.isError ? (
                    <ProfileQueryError
                      error={likesQuery.error}
                      onRetry={() => void likesQuery.refetch()}
                      title="We couldn’t load your liked projects"
                      description="Something went wrong while loading the projects you liked. Check your connection and try again."
                    />
                  ) : likedProjects.length === 0 ? (
                    <EmptyState
                      title="No liked projects yet"
                      description="Projects you like will appear here so you can find them again quickly."
                      icon={Heart}
                      action={
                        <Link to="/projects" className={buttonStyles({ size: 'sm' })}>
                          Browse projects
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      }
                    />
                  ) : (
                    <ProjectGrid
                      projects={likedProjects.slice(0, 3).map((liked) => liked.project)}
                    />
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </Container>
    </div>
  );
}
