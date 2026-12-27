import {
  ArrowLeft,
  BarChart3,
  Bell,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Tags,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';

import { Brand } from '@/components/common/Brand';
import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import { SetupBanner } from '@/components/layout/SetupBanner';
import { useSignOutAction } from '@/features/auth/hooks';
import {
  useNotificationRealtime,
  useUnreadNotificationCount,
} from '@/features/notifications/hooks';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/utils/cn';

const adminNavItems = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/projects', label: 'Projects', icon: FolderKanban, end: false },
  { to: '/admin/categories', label: 'Categories', icon: Tags, end: false },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell, end: false },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3, end: false },
] as const;

function navLinkClass(isActive: boolean, mobile = false) {
  return cn(
    'flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition',
    mobile ? 'text-base' : 'text-[0.82rem]',
    isActive ? 'bg-ink text-white' : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
  );
}

/** Administrator shell with sidebar (desktop) and collapsible menu (mobile). */
export function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const auth = useAuth();
  const signOutAction = useSignOutAction();
  const isAdmin = auth.status === 'authenticated' && auth.isAdmin;
  const userId = auth.user?.id ?? '';

  useNotificationRealtime(userId, isAdmin);
  const unreadQuery = useUnreadNotificationCount(userId, isAdmin);
  const unreadCount = unreadQuery.data ?? 0;

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="relative flex min-h-screen flex-col bg-canvas">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <SetupBanner />

      <div className="flex flex-1 flex-col lg:flex-row">
        <aside className="hidden w-64 shrink-0 border-r border-ink/10 bg-surface/70 lg:flex lg:flex-col">
          <div className="border-b border-ink/10 px-5 py-5">
            <Brand />
            <p className="mt-3 text-[0.62rem] font-extrabold tracking-[0.18em] text-ink-muted uppercase">
              Owner workspace
            </p>
          </div>

          <nav aria-label="Administrator" className="flex-1 space-y-1 p-4">
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => navLinkClass(isActive)}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {item.label}
                  {item.to === '/admin/notifications' && unreadCount > 0 && (
                    <span
                      className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[0.62rem] font-extrabold text-white tabular-nums"
                      aria-label={`${unreadCount} unread notifications`}
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="space-y-3 border-t border-ink/10 p-4">
            {auth.user?.email && (
              <p className="truncate px-2 text-xs font-medium text-ink-muted">{auth.user.email}</p>
            )}
            <Link
              to="/"
              className={buttonStyles({
                variant: 'ghost',
                size: 'sm',
                className: 'w-full justify-start',
              })}
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to site
            </Link>
            <button
              type="button"
              onClick={() => void signOutAction.signOut()}
              disabled={signOutAction.isPending}
              className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'w-full' })}
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              {signOutAction.isPending ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-ink/10 bg-canvas/90 px-4 backdrop-blur-xl sm:px-6 lg:hidden">
            <Brand onClick={closeMenu} />
            <div className="flex items-center gap-2">
              <Link
                to="/"
                onClick={closeMenu}
                className={buttonStyles({ variant: 'ghost', size: 'sm' })}
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Site
              </Link>
              <button
                type="button"
                aria-label={menuOpen ? 'Close administrator menu' : 'Open administrator menu'}
                aria-expanded={menuOpen}
                aria-controls="admin-mobile-navigation"
                onClick={() => setMenuOpen((open) => !open)}
                className="grid size-10 cursor-pointer place-items-center rounded-full border border-ink/10 bg-surface/70 text-ink transition hover:bg-surface"
              >
                {menuOpen ? (
                  <X className="size-5" aria-hidden="true" />
                ) : (
                  <Menu className="size-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </header>

          {menuOpen && (
            <div
              id="admin-mobile-navigation"
              className="border-b border-ink/10 bg-canvas px-4 py-4 lg:hidden"
            >
              <nav aria-label="Administrator mobile" className="flex flex-col gap-1">
                {adminNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={closeMenu}
                      className={({ isActive }) => navLinkClass(isActive, true)}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {item.label}
                      {item.to === '/admin/notifications' && unreadCount > 0 && (
                        <span
                          className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[0.65rem] font-extrabold text-white tabular-nums"
                          aria-label={`${unreadCount} unread notifications`}
                        >
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </nav>
              <div className="mt-3 space-y-2 border-t border-ink/10 pt-3">
                {auth.user?.email && (
                  <p className="truncate px-2 text-xs font-medium text-ink-muted">
                    {auth.user.email}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    void signOutAction.signOut();
                  }}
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
              </div>
            </div>
          )}

          <main id="admin-main" tabIndex={-1} className="flex-1 outline-none">
            <Container className="max-w-6xl py-8 sm:py-10">
              <Outlet />
            </Container>
          </main>
        </div>
      </div>

      {signOutAction.error && (
        <div
          role="alert"
          className="shadow-float fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-sm rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-ink"
        >
          {signOutAction.error}
        </div>
      )}
    </div>
  );
}
