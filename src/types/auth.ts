import type { User } from '@supabase/supabase-js';

export type UserRole = 'admin' | 'user';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'unconfigured';

export type RoleStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface AuthState {
  status: AuthStatus;
  user: User | null;
  role: UserRole | null;
  roleStatus: RoleStatus;
  /** A safe, user-facing summary of the last auth or role error. */
  error: string | null;
}

export interface AuthContextValue extends AuthState {
  isAdmin: boolean;
  signOut: () => Promise<void>;
  refreshRole: () => Promise<void>;
}
