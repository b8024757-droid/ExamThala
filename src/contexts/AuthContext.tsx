import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ChangePasswordRequest,
  CurrentUserResponse,
  LoginRequest,
} from '@/types/api';
import { authSessionManager } from '@/services/authApi';
import type { AuthSessionSnapshot } from '@/services/authSession';
import { clearPrivilegedAdminCaches } from '@/services/contentCache';
import {
  canAccessAdminRoute,
  canManageRolePermissions,
  hasAnyPermission,
  hasPermission,
  hasRole,
  type PermissionCode,
  type RoleCode,
} from '@/utils/rbac';

export interface AuthContextValue extends AuthSessionSnapshot {
  isAuthenticated: boolean;
  isInitializing: boolean;
  restoreSession: () => Promise<void>;
  login: (request: LoginRequest) => Promise<CurrentUserResponse>;
  logout: () => Promise<void>;
  changePassword: (request: ChangePasswordRequest) => Promise<void>;
  refreshCurrentUser: () => Promise<CurrentUserResponse>;
  clearSessionMessage: () => void;
  hasPermission: (permission: PermissionCode | string) => boolean;
  hasAnyPermission: (permissions: readonly (PermissionCode | string)[]) => boolean;
  hasRole: (roleCode: RoleCode | string) => boolean;
  canAccessRoute: (pathname: string) => boolean;
  canManageRolePermissions: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getIdentitySignature(snapshot: AuthSessionSnapshot): string {
  if (snapshot.status !== 'authenticated' || !snapshot.user) {
    return `${snapshot.status}:anon`;
  }
  const perms = Array.isArray(snapshot.user.permissions)
    ? [...snapshot.user.permissions].sort().join(',')
    : '';
  const roles = Array.isArray(snapshot.user.roles)
    ? [...snapshot.user.roles].sort().join(',')
    : snapshot.user.roleCode ?? '';
  return `auth:${snapshot.user.id}:${roles}:${perms}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<AuthSessionSnapshot>(() =>
    authSessionManager.getSnapshot()
  );
  const lastSignatureRef = useRef<string>(getIdentitySignature(snapshot));

  useEffect(() => {
    const unsubscribe = authSessionManager.subscribe((next) => {
      const nextSignature = getIdentitySignature(next);
      if (nextSignature !== lastSignatureRef.current) {
        lastSignatureRef.current = nextSignature;
        clearPrivilegedAdminCaches();
      }
      setSnapshot(next);
    });
    return unsubscribe;
  }, []);

  const restoreSession = useCallback(async () => {
    await authSessionManager.restoreSession();
  }, []);

  const login = useCallback(async (request: LoginRequest) => {
    return authSessionManager.login(request);
  }, []);

  const logout = useCallback(async () => {
    await authSessionManager.logout();
  }, []);

  const changePassword = useCallback(async (request: ChangePasswordRequest) => {
    await authSessionManager.changePassword(request);
  }, []);

  const refreshCurrentUser = useCallback(async () => {
    return authSessionManager.fetchCurrentUser();
  }, []);

  const clearSessionMessage = useCallback(() => {
    authSessionManager.clearSessionMessage();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...snapshot,
      isAuthenticated: snapshot.status === 'authenticated' && snapshot.user !== null,
      isInitializing: snapshot.status === 'initializing',
      restoreSession,
      login,
      logout,
      changePassword,
      refreshCurrentUser,
      clearSessionMessage,
      hasPermission: (permission) => hasPermission(snapshot.user, permission),
      hasAnyPermission: (permissions) => hasAnyPermission(snapshot.user, permissions),
      hasRole: (roleCode) => hasRole(snapshot.user, roleCode),
      canAccessRoute: (pathname) => canAccessAdminRoute(snapshot.user, pathname),
      canManageRolePermissions: canManageRolePermissions(snapshot.user),
    }),
    [
      snapshot,
      restoreSession,
      login,
      logout,
      changePassword,
      refreshCurrentUser,
      clearSessionMessage,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
