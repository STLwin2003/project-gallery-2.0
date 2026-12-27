import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';

import { AuthContext } from '@/contexts/auth-context';
import { getOptionalSupabaseClient } from '@/lib/supabase';
import { fetchUserRole } from '@/services/auth.service';
import type { Database } from '@/types/database';
import type { AuthContextValue, AuthState } from '@/types/auth';

interface AuthProviderProps {
  children: ReactNode;
  /**
   * Optional client injection for tests and isolated stories. In the app this
   * is omitted and the validated browser singleton is used when configured.
   */
  client?: SupabaseClient<Database> | null;
}

function getInitialState(configured: boolean): AuthState {
  return {
    status: configured ? 'loading' : 'unconfigured',
    user: null,
    role: null,
    roleStatus: 'idle',
    error: null,
  };
}

function getRoleErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unable to verify your role.';
}

export function AuthProvider({ children, client: clientOverride }: AuthProviderProps) {
  const [client] = useState<SupabaseClient<Database> | null>(() =>
    clientOverride === undefined ? getOptionalSupabaseClient() : clientOverride,
  );
  const [state, setState] = useState<AuthState>(() => getInitialState(client !== null));
  const generationRef = useRef(0);
  const queryClient = useQueryClient();
  const previousUserIdRef = useRef<string | null>(null);

  const applySession = useCallback(
    async (session: Session | null) => {
      const generation = generationRef.current + 1;
      generationRef.current = generation;

      const user = session?.user ?? null;
      const nextUserId = user?.id ?? null;
      const previousUserId = previousUserIdRef.current;

      // Never let one account's cached queries leak into another account's
      // session (or survive after signing out).
      if (previousUserId && previousUserId !== nextUserId) {
        queryClient.clear();
      }
      previousUserIdRef.current = nextUserId;

      if (!user) {
        setState({
          status: 'unauthenticated',
          user: null,
          role: null,
          roleStatus: 'idle',
          error: null,
        });
        return;
      }

      setState({
        status: 'authenticated',
        user,
        role: null,
        roleStatus: 'loading',
        error: null,
      });

      if (!client) return;

      try {
        const role = await fetchUserRole(client, user.id);
        if (generationRef.current !== generation) return;

        setState((previous) =>
          previous.status === 'authenticated' && previous.user?.id === user.id
            ? { ...previous, role, roleStatus: 'ready', error: null }
            : previous,
        );
      } catch (error) {
        if (generationRef.current !== generation) return;

        setState((previous) =>
          previous.status === 'authenticated' && previous.user?.id === user.id
            ? { ...previous, role: null, roleStatus: 'error', error: getRoleErrorMessage(error) }
            : previous,
        );
      }
    },
    [client, queryClient],
  );

  useEffect(() => {
    if (!client) return;

    let active = true;
    const pendingTimers = new Set<number>();

    const clearPendingTimers = () => {
      pendingTimers.forEach((timer) => window.clearTimeout(timer));
      pendingTimers.clear();
    };

    // Supabase auth callbacks run while the client holds an internal lock.
    // Deferring the async session handling avoids calling back into auth
    // synchronously from inside the callback.
    const scheduleSession = (session: Session | null) => {
      const timer = window.setTimeout(() => {
        pendingTimers.delete(timer);
        if (active) void applySession(session);
      }, 0);
      pendingTimers.add(timer);
    };

    const failSessionRestore = () => {
      if (!active) return;
      generationRef.current += 1;
      if (previousUserIdRef.current) {
        previousUserIdRef.current = null;
        queryClient.clear();
      }
      setState({
        status: 'unauthenticated',
        user: null,
        role: null,
        roleStatus: 'idle',
        error: 'Could not restore your session. Please sign in again.',
      });
    };

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (active) scheduleSession(session);
    });

    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          failSessionRestore();
          return;
        }
        scheduleSession(data.session);
      })
      .catch(() => {
        failSessionRestore();
      });

    return () => {
      active = false;
      generationRef.current += 1;
      clearPendingTimers();
      subscription.unsubscribe();
    };
  }, [applySession, client, queryClient]);

  const signOut = useCallback(async () => {
    if (!client) return;

    const { error } = await client.auth.signOut();
    if (error) throw new Error('We could not sign you out. Please try again.');

    generationRef.current += 1;
    previousUserIdRef.current = null;
    queryClient.clear();
    setState({
      status: 'unauthenticated',
      user: null,
      role: null,
      roleStatus: 'idle',
      error: null,
    });
  }, [client, queryClient]);

  const userId = state.status === 'authenticated' ? (state.user?.id ?? null) : null;

  const refreshRole = useCallback(async () => {
    if (!client || !userId) return;

    const generation = generationRef.current + 1;
    generationRef.current = generation;

    setState((previous) =>
      previous.status === 'authenticated' && previous.user?.id === userId
        ? { ...previous, role: null, roleStatus: 'loading', error: null }
        : previous,
    );

    try {
      const role = await fetchUserRole(client, userId);
      if (generationRef.current !== generation) return;

      setState((previous) =>
        previous.status === 'authenticated' && previous.user?.id === userId
          ? { ...previous, role, roleStatus: 'ready', error: null }
          : previous,
      );
    } catch (error) {
      if (generationRef.current !== generation) return;

      setState((previous) =>
        previous.status === 'authenticated' && previous.user?.id === userId
          ? { ...previous, role: null, roleStatus: 'error', error: getRoleErrorMessage(error) }
          : previous,
      );
    }
  }, [client, userId]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      isAdmin: state.roleStatus === 'ready' && state.role === 'admin',
      signOut,
      refreshRole,
    }),
    [refreshRole, signOut, state],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
