import { Heart, Settings2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { FormAlert } from '@/components/common/FormAlert';
import { useLikeProject, useProjectLikeState, useUnlikeProject } from '@/features/likes/hooks';
import { useAuth } from '@/hooks/useAuth';
import { isLikeActionError } from '@/services/likes.service';
import type { ProjectDetail } from '@/types/project';
import { cn } from '@/utils/cn';
import { appendNextParam, getSafeInternalPath } from '@/utils/redirect';

interface LikeButtonProps {
  project: ProjectDetail;
}

/**
 * Interactive like/unlike control for a published project. Guests get a
 * sign-in/create-account prompt that returns them to this project; writes go
 * through the transactional like_project/unlike_project RPCs.
 */
export function LikeButton({ project }: LikeButtonProps) {
  const auth = useAuth();
  const location = useLocation();
  const promptId = useId();
  const promptRef = useRef<HTMLDivElement>(null);
  const [promptOpen, setPromptOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isPublished = project.status === 'published';
  const user = auth.status === 'authenticated' ? auth.user : null;
  const hasUser = user !== null;
  const userId = user?.id ?? null;
  const isAuthLoading = auth.status === 'loading';
  const isUnconfigured = auth.status === 'unconfigured';

  const likeStateQuery = useProjectLikeState(project.id, userId, isPublished);
  const likeMutation = useLikeProject();
  const unlikeMutation = useUnlikeProject();

  const liked = hasUser && likeStateQuery.data === true;
  const isChecking = isAuthLoading || (hasUser && likeStateQuery.isPending);
  const isMutating = likeMutation.isPending || unlikeMutation.isPending;
  const isPending = isChecking || isMutating;

  const showPrompt = promptOpen && !hasUser && !isAuthLoading;

  useEffect(() => {
    if (showPrompt) promptRef.current?.focus();
  }, [showPrompt]);

  if (!isPublished) {
    const likeLabel = `${project.likesCount} ${project.likesCount === 1 ? 'like' : 'likes'}`;
    return (
      <div className="mt-5 inline-flex flex-wrap items-center gap-2 rounded-full border border-ink/10 bg-surface/70 px-4 py-2 text-sm font-semibold text-ink">
        <Heart className="size-4 text-rose-500" aria-hidden="true" />
        <span aria-label={likeLabel}>{project.likesCount}</span>
        <span className="text-xs font-medium text-ink-muted">Likes open once published</span>
      </div>
    );
  }

  const returnTo = getSafeInternalPath(
    `${location.pathname}${location.search}${location.hash}`,
    '/',
  );
  const loginHref = appendNextParam('/login', returnTo);
  const registerHref = appendNextParam('/register', returnTo);

  const handleToggle = () => {
    if (isPending) return;

    if (!hasUser) {
      setActionError(null);
      setPromptOpen((current) => !current);
      return;
    }

    setPromptOpen(false);
    setActionError(null);

    if (!user) return;
    const variables = { projectId: project.id, userId: user.id };
    const onError = (error: unknown) => {
      setActionError(
        isLikeActionError(error)
          ? error.message
          : liked
            ? 'We couldn’t remove your like. Please try again.'
            : 'We couldn’t like this project. Please try again.',
      );
    };

    if (liked) {
      unlikeMutation.mutate(variables, { onError });
    } else {
      likeMutation.mutate(variables, { onError });
    }
  };

  const label = isPending
    ? isMutating
      ? liked
        ? 'Removing…'
        : 'Liking…'
      : 'Checking…'
    : liked
      ? 'Liked'
      : 'Like';

  return (
    <div className="mt-5">
      <button
        type="button"
        onClick={handleToggle}
        disabled={isPending}
        aria-pressed={hasUser ? liked : undefined}
        aria-haspopup={hasUser ? undefined : 'dialog'}
        aria-expanded={hasUser ? undefined : showPrompt}
        className={buttonStyles({
          variant: liked ? 'primary' : 'secondary',
          size: 'md',
          className: 'gap-2.5',
        })}
      >
        <Heart
          className={cn(
            'size-4 transition',
            liked ? 'fill-white text-white' : 'text-rose-500',
            isMutating && 'animate-pulse motion-reduce:animate-none',
          )}
          aria-hidden="true"
        />
        <span>{label}</span>{' '}
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-bold',
            liked ? 'bg-white/15 text-white' : 'bg-ink/5 text-ink',
          )}
        >
          {project.likesCount}
        </span>{' '}
        <span className="sr-only">
          {hasUser
            ? liked
              ? '— remove your like from this project'
              : 'this project'
            : 'this project'}
        </span>
      </button>

      {actionError && (
        <FormAlert tone="error" className="mt-3 max-w-md">
          {actionError}
        </FormAlert>
      )}

      {showPrompt && (
        <div
          ref={promptRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby={promptId}
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setPromptOpen(false);
          }}
          className="shadow-card mt-3 max-w-md rounded-2xl border border-ink/10 bg-surface p-4 outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id={promptId} className="text-sm font-bold tracking-[-0.02em] text-ink">
                {isUnconfigured ? 'Accounts aren’t connected yet' : 'Sign in to like this project'}
              </h2>
              <p className="mt-1.5 text-xs leading-5 text-ink-soft">
                {isUnconfigured
                  ? 'Likes need an account, and accounts aren’t connected in this environment yet. Public pages stay browsable.'
                  : 'Log in or create an account to like this project. You’ll come right back here afterward.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPromptOpen(false)}
              aria-label="Close like prompt"
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-ink-muted transition hover:bg-ink/5 hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {isUnconfigured ? (
              <Link
                to="/about#setup"
                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              >
                <Settings2 className="size-3.5" aria-hidden="true" />
                View setup details
              </Link>
            ) : (
              <>
                <Link to={loginHref} className={buttonStyles({ size: 'sm' })}>
                  Log in
                </Link>
                <Link
                  to={registerHref}
                  className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                >
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
