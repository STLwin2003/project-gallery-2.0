import {
  ArrowUpRight,
  Heart,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router';

import { Brand } from '@/components/common/Brand';
import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import { GitHubIcon } from '@/components/common/GitHubIcon';
import { siteConfig } from '@/config/site';
import { useSignOutAction } from '@/features/auth/hooks';
import {
  useNotificationRealtime,
  useUnreadNotificationCount,
} from '@/features/notifications/hooks';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/utils/cn';

const navItems = [
  { to: '/', label: 'Home', end: true },
  { to: '/projects', label: 'Projects', end: false },
  { to: '/about', label: 'About', end: false },
] as const;

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const auth = useAuth();
  const signOutAction = useSignOutAction();

  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const closeMobile = () => setMobileOpen(false);
  const isAuthenticated = auth.status === 'authenticated';
  const isAdmin = isAuthenticated && auth.isAdmin;
  const userId = auth.user?.id ?? '';
  const unreadQuery = useUnreadNotificationCount(userId, isAdmin);
  const unreadCount = unreadQuery.data ?? 0;
  const showGuestActions = auth.status === 'unauthenticated' || auth.status === 'unconfigured';

  useNotificationRealtime(userId, isAdmin);

  const handleSignOut = () => {
    closeMobile();
    void signOutAction.signOut();
  };

  return (
    <header className="sticky top-0 z-50 border-b border-ink/10 bg-canvas/85 backdrop-blur-xl">
      <Container className="flex h-16 items-center justify-between gap-4 sm:h-[4.5rem]">
        <Brand onClick={closeMobile} />

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-4 py-2 text-sm font-semibold transition',
                  isActive ? 'bg-ink text-white' : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={siteConfig.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="hidden h-10 items-center gap-2 rounded-full border border-ink/10 bg-surface/70 px-4 text-sm font-semibold text-ink transition hover:border-ink/25 hover:bg-surface lg:inline-flex"
          >
            <GitHubIcon className="size-4" />
            GitHub
            <ArrowUpRight className="size-3.5 text-ink-muted" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>

          <div className="hidden items-center gap-1.5 md:flex">
            {auth.status === 'loading' ? (
              <span
                aria-hidden="true"
                className="h-9 w-24 animate-pulse rounded-full bg-ink/10 motion-reduce:animate-none"
              />
            ) : isAuthenticated ? (
              <>
                {auth.isAdmin && (
                  <NavLink
                    to="/admin"
                    className={({ isActive }) =>
                      cn(
                        'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition',
                        isActive
                          ? 'bg-ink text-white'
                          : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
                      )
                    }
                  >
                    <LayoutDashboard className="size-3.5" aria-hidden="true" />
                    Admin
                    {unreadCount > 0 && (
                      <span
                        className="rounded-full bg-accent px-1.5 py-0.5 text-[0.6rem] font-extrabold text-white tabular-nums"
                        aria-label={`${unreadCount} unread notifications`}
                      >
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </NavLink>
                )}
                <NavLink
                  to="/my-likes"
                  className={({ isActive }) =>
                    cn(
                      'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition',
                      isActive
                        ? 'bg-ink text-white'
                        : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
                    )
                  }
                >
                  <Heart className="size-3.5" aria-hidden="true" />
                  Liked
                </NavLink>
                <NavLink
                  to="/profile"
                  className={({ isActive }) =>
                    cn(
                      'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition',
                      isActive
                        ? 'bg-ink text-white'
                        : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
                    )
                  }
                >
                  <UserRound className="size-3.5" aria-hidden="true" />
                  Profile
                </NavLink>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signOutAction.isPending}
                  className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                >
                  <LogOut className="size-3.5" aria-hidden="true" />
                  {signOutAction.isPending ? 'Signing out…' : 'Sign out'}
                </button>
              </>
            ) : showGuestActions ? (
              <>
                <Link
                  to="/login"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-ink-soft transition hover:bg-ink/5 hover:text-ink"
                >
                  <LogIn className="size-3.5" aria-hidden="true" />
                  Log in
                </Link>
                <Link
                  to="/register"
                  className={buttonStyles({ size: 'sm', className: 'whitespace-nowrap' })}
                >
                  Create account
                </Link>
              </>
            ) : null}
          </div>

          <button
            type="button"
            className="grid size-10 cursor-pointer place-items-center rounded-full border border-ink/10 bg-surface/70 text-ink transition hover:bg-surface md:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </Container>

      {signOutAction.error && (
        <div
          role="alert"
          className="fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-sm rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-ink shadow-float"
        >
          {signOutAction.error}
        </div>
      )}

      {mobileOpen && (
        <div id="mobile-navigation" className="border-t border-ink/10 bg-canvas md:hidden">
          <Container className="py-4">
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    cn(
                      'rounded-xl px-3 py-3 text-base font-semibold transition',
                      isActive ? 'bg-ink text-white' : 'text-ink hover:bg-ink/5',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="mt-3 space-y-2 border-t border-ink/10 px-3 pt-4">
              {auth.status === 'loading' ? (
                <p className="text-sm font-medium text-ink-muted">Checking your session…</p>
              ) : isAuthenticated ? (
                <>
                  {auth.user?.email && (
                    <p className="truncate text-xs font-medium text-ink-muted">{auth.user.email}</p>
                  )}
                  <nav aria-label="Account" className="flex flex-col gap-1">
                    {auth.isAdmin && (
                      <NavLink
                        to="/admin"
                        onClick={closeMobile}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2 rounded-xl px-3 py-3 text-base font-semibold transition',
                            isActive ? 'bg-ink text-white' : 'text-ink hover:bg-ink/5',
                          )
                        }
                      >
                        <LayoutDashboard className="size-4" aria-hidden="true" />
                        Admin dashboard
                        {unreadCount > 0 && (
                          <span
                            className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[0.65rem] font-extrabold text-white tabular-nums"
                            aria-label={`${unreadCount} unread notifications`}
                          >
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                      </NavLink>
                    )}
                    <NavLink
                      to="/profile"
                      onClick={closeMobile}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2 rounded-xl px-3 py-3 text-base font-semibold transition',
                          isActive ? 'bg-ink text-white' : 'text-ink hover:bg-ink/5',
                        )
                      }
                    >
                      <UserRound className="size-4" aria-hidden="true" />
                      Your profile
                    </NavLink>
                    <NavLink
                      to="/my-likes"
                      onClick={closeMobile}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2 rounded-xl px-3 py-3 text-base font-semibold transition',
                          isActive ? 'bg-ink text-white' : 'text-ink hover:bg-ink/5',
                        )
                      }
                    >
                      <Heart className="size-4" aria-hidden="true" />
                      Liked projects
                    </NavLink>
                  </nav>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={signOutAction.isPending}
                    className={buttonStyles({
                      variant: 'secondary',
                      size: 'md',
                      className: 'w-full',
                    })}
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    {signOutAction.isPending ? 'Signing out…' : 'Sign out'}
                  </button>
                </>
              ) : showGuestActions ? (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={closeMobile}
                    className={buttonStyles({ variant: 'secondary', size: 'md' })}
                  >
                    <LogIn className="size-4" aria-hidden="true" />
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeMobile}
                    className={buttonStyles({ size: 'md' })}
                  >
                    Create account
                  </Link>
                </div>
              ) : null}
            </div>

            <a
              href={siteConfig.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-3 flex items-center gap-2.5 border-t border-ink/10 px-3 pt-4 pb-1 text-sm font-semibold text-ink-soft transition hover:text-accent-strong"
            >
              <GitHubIcon className="size-4" />
              View source on GitHub
              <ArrowUpRight className="ml-auto size-4" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </Container>
        </div>
      )}
    </header>
  );
}
