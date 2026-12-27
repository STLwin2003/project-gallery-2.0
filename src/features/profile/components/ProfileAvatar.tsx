import { UserRound } from 'lucide-react';
import { useState } from 'react';

import { getSafeHttpsUrl } from '@/utils/url';
import { cn } from '@/utils/cn';

interface ProfileAvatarProps {
  username: string;
  avatarUrl: string | null;
  className?: string;
}

function getInitials(username: string): string {
  const cleaned = username.trim();
  if (!cleaned) return 'U';
  return cleaned.slice(0, 2).toUpperCase();
}

/** Renders an https avatar with a safe initials fallback. */
export function ProfileAvatar({ username, avatarUrl, className }: ProfileAvatarProps) {
  const safeAvatar = getSafeHttpsUrl(avatarUrl);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (safeAvatar && failedSrc !== safeAvatar) {
    return (
      <img
        src={safeAvatar}
        alt={`${username}’s avatar`}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(safeAvatar)}
        className={cn(
          'shadow-card size-20 shrink-0 rounded-[1.6rem] border border-ink/10 bg-canvas object-cover sm:size-24',
          className,
        )}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`${username}’s avatar placeholder`}
      className={cn(
        'shadow-card grid size-20 shrink-0 place-items-center rounded-[1.6rem] border border-ink/10 bg-gradient-to-br from-accent-soft via-surface to-amber-soft text-ink',
        className,
      )}
    >
      {username ? (
        <span
          aria-hidden="true"
          className="text-2xl font-extrabold tracking-[-0.04em] sm:text-[1.7rem]"
        >
          {getInitials(username)}
        </span>
      ) : (
        <UserRound className="size-8" aria-hidden="true" />
      )}
    </div>
  );
}
