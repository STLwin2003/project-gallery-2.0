import type { RouteObject } from 'react-router';
import { Navigate } from 'react-router';

import { AdminLayout } from '@/components/layout/AdminLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { NotFoundPage } from '@/pages/errors/NotFoundPage';
import { RouteErrorPage } from '@/pages/errors/RouteErrorPage';
import { AuthCallbackPage } from '@/pages/auth/AuthCallbackPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { AdminAnalyticsPage } from '@/pages/admin/AdminAnalyticsPage';
import { AdminCategoriesPage } from '@/pages/admin/AdminCategoriesPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminNotificationsPage } from '@/pages/admin/AdminNotificationsPage';
import { AdminProjectFormPage } from '@/pages/admin/AdminProjectFormPage';
import { AdminProjectsPage } from '@/pages/admin/AdminProjectsPage';
import { AboutPage } from '@/pages/public/AboutPage';
import { HomePage } from '@/pages/public/HomePage';
import { ProjectDetailPage } from '@/pages/public/ProjectDetailPage';
import { ProjectsPage } from '@/pages/public/ProjectsPage';
import { MyLikesPage } from '@/pages/user/MyLikesPage';
import { ProfilePage } from '@/pages/user/ProfilePage';
import { RequireAdmin, RequireAuth, RequireGuest } from '@/routes/guards';

/**
 * Central route table. Public, auth, user, and admin routes are added here in
 * their respective phases. Guards from `./guards` wrap protected branches.
 */
export const appRoutes: RouteObject[] = [
  {
    path: '/',
    element: <PublicLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'projects', element: <ProjectsPage /> },
      { path: 'projects/:slug', element: <ProjectDetailPage /> },
      { path: 'about', element: <AboutPage /> },
      {
        element: <RequireGuest />,
        children: [
          { path: 'login', element: <LoginPage /> },
          { path: 'register', element: <RegisterPage /> },
          { path: 'forgot-password', element: <ForgotPasswordPage /> },
        ],
      },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      { path: 'auth/callback', element: <AuthCallbackPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: 'profile', element: <ProfilePage /> },
          { path: 'my-likes', element: <MyLikesPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/admin',
    element: <RequireAdmin />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <AdminDashboardPage /> },
          { path: 'projects', element: <AdminProjectsPage /> },
          { path: 'projects/new', element: <AdminProjectFormPage /> },
          { path: 'projects/:id/edit', element: <AdminProjectFormPage /> },
          { path: 'categories', element: <AdminCategoriesPage /> },
          { path: 'notifications', element: <AdminNotificationsPage /> },
          { path: 'analytics', element: <AdminAnalyticsPage /> },
          { path: '*', element: <Navigate to="/admin" replace /> },
        ],
      },
    ],
  },
];
