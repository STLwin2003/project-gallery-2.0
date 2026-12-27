import { ArrowRight, Heart } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import { FormAlert } from '@/components/common/FormAlert';
import { RouteLoading } from '@/components/common/RouteLoading';
import { useUnlikeProject } from '@/features/likes/hooks';
import { ProfileQueryError } from '@/features/profile/components/ProfileQueryError';
import { useMyLikedProjects } from '@/features/profile/hooks';
import { EmptyState, ProjectGridSkeleton } from '@/features/projects/components/PortfolioStates';
import { ProjectCard } from '@/features/projects/components/ProjectCard';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { isLikeActionError } from '@/services/likes.service';
import { cn } from '@/utils/cn';

/** Lists and manages the signed-in user's liked published projects. */
export function MyLikesPage() {
  useDocumentTitle('My liked projects');

  const auth = useAuth();
  const user = auth.user;
  const userId = user?.id ?? '';
  const likesQuery = useMyLikedProjects(userId);
  const unlikeMutation = useUnlikeProject();
  const [actionError, setActionError] = useState<string | null>(null);

  if (!user) {
    return <RouteLoading label="Checking your session…" />;
  }

  const likedProjects = likesQuery.data ?? [];
  const projectCount = likedProjects.length;
  const pendingProjectId = unlikeMutation.isPending
    ? (unlikeMutation.variables?.projectId ?? null)
    : null;

  const handleRemoveLike = (projectId: string) => {
    setActionError(null);
    unlikeMutation.mutate(
      { projectId, userId: user.id },
      {
        onError: (error) => {
          setActionError(
            isLikeActionError(error)
              ? error.message
              : 'We couldn’t remove your like. Please try again.',
          );
        },
      },
    );
  };

  return (
    <div className="py-10 sm:py-14 lg:py-16">
      <Container>
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="flex items-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase">
              <span className="h-px w-7 bg-accent" aria-hidden="true" />
              Your collection
            </p>
            <h1 className="mt-4 text-4xl font-semibold tracking-[-0.045em] text-ink sm:text-5xl">
              Projects you{' '}
              <span className="font-display font-normal tracking-[-0.02em] italic">like.</span>
            </h1>
            <p className="mt-4 text-sm leading-7 text-ink-soft sm:text-[0.95rem]">
              A private list of the published projects you’ve liked. Only you can see this page.
            </p>
          </div>
          <Link
            to="/profile"
            className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'self-start' })}
          >
            Back to profile
          </Link>
        </header>

        <div className="mt-8 sm:mt-10">
          {likesQuery.isPending ? (
            <ProjectGridSkeleton count={3} />
          ) : likesQuery.isError ? (
            <ProfileQueryError
              error={likesQuery.error}
              onRetry={() => void likesQuery.refetch()}
              title="We couldn’t load your liked projects"
              description="Something went wrong while loading the projects you liked. Check your connection and try again."
            />
          ) : projectCount === 0 ? (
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
            <>
              <p className="mb-5 text-sm font-medium text-ink-soft" role="status">
                {projectCount} liked {projectCount === 1 ? 'project' : 'projects'}
              </p>
              {actionError && (
                <FormAlert tone="error" className="mb-5 max-w-xl">
                  {actionError}
                </FormAlert>
              )}
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {likedProjects.map((liked) => {
                  const isRemoving = pendingProjectId === liked.project.id;
                  return (
                    <div key={liked.likeId} className="flex h-full flex-col gap-3">
                      <div className="min-h-0 flex-1">
                        <ProjectCard project={liked.project} />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveLike(liked.project.id)}
                        disabled={isRemoving}
                        aria-label={`Remove like from ${liked.project.title}`}
                        className={buttonStyles({
                          variant: 'secondary',
                          size: 'sm',
                          className: cn('w-full', isRemoving && 'opacity-70'),
                        })}
                      >
                        <Heart
                          className="size-3.5 fill-rose-500 text-rose-500"
                          aria-hidden="true"
                        />
                        {isRemoving ? 'Removing…' : 'Remove like'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Container>
    </div>
  );
}
