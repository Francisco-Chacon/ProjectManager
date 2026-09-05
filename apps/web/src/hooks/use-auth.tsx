'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { createContext, useCallback, useContext, useMemo } from 'react';
import { useRouter } from 'next/navigation';

interface User {
  id: string;
  email: string;
  name: string;
  roles: string[];
  permissions: string[];
  organizationId: string;
  organizationName?: string;
  mustChangePassword?: boolean;
  avatarUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  permissions: string[];
  can: (permission: string) => boolean;
  login: (email: string, password: string) => Promise<{ mustChangePassword: boolean }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface LoginResponse {
  accessToken: string;
  mustChangePassword: boolean;
  user: User;
}

interface JwtPayload {
  sub: string;
  email: string;
  roles: string[];
  organizationId: string;
  organizationName?: string;
  exp: number;
  iat: number;
}

function parseJwt(token: string): JwtPayload | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    return JSON.parse(atob(payload)) as JwtPayload;
  } catch {
    return null;
  }
}

function storeToken(token: string) {
  localStorage.setItem('inverai_token', token);
  const payload = parseJwt(token);
  const maxAge = payload?.exp ? payload.exp - Math.floor(Date.now() / 1000) : 86400;
  document.cookie = `inverai_token=${token}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function clearToken() {
  localStorage.removeItem('inverai_token');
  localStorage.removeItem('inverai_user');
  document.cookie = 'inverai_token=; path=/; max-age=0; SameSite=Lax';
}

function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('inverai_token');
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data: user, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const token = getStoredToken();
      if (!token) return null;

      try {
        const userData = await api.get<User>('/auth/me');
        const payload = parseJwt(token);
        return {
          ...userData,
          organizationName: payload?.organizationName ?? undefined,
        };
      } catch {
        clearToken();
        return null;
      }
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const data = await api.post<LoginResponse>('/auth/login', { email, password });
      return data;
    },
    onSuccess: (data) => {
      storeToken(data.accessToken);
      const payload = parseJwt(data.accessToken);
      const enrichedUser: User = {
        ...data.user,
        permissions: data.user.permissions ?? [],
        mustChangePassword: data.mustChangePassword,
        organizationName: payload?.organizationName ?? undefined,
      };
      localStorage.setItem('inverai_user', JSON.stringify(enrichedUser));
      queryClient.setQueryData(['auth', 'me'], enrichedUser);
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await loginMutation.mutateAsync({ email, password });
      return { mustChangePassword: result.mustChangePassword };
    },
    [loginMutation],
  );

  const logout = useCallback(() => {
    clearToken();
    queryClient.setQueryData(['auth', 'me'], null);
    // Cancelar queries activos (ej. polling de tareas) para que no se
    // re-ejecuten con el token ya borrado y disparen 401 en consola.
    queryClient.cancelQueries();
    queryClient.clear();
    router.push('/login');
  }, [queryClient, router]);

  const permissions = useMemo(() => user?.permissions ?? [], [user?.permissions]);

  const can = useCallback(
    (permission: string): boolean => {
      if (!permissions || permissions.length === 0) return false;
      if (permissions.includes('*:*') || permissions.includes(permission)) return true;

      const [reqModule, reqAction] = permission.split(':');
      return permissions.some((perm) => {
        const [grantModule, grantAction] = perm.split(':');
        if (!grantModule || !grantAction) return false;
        if (grantModule === '*') return true;
        if (grantModule === reqModule && grantAction === '*') return true;
        return false;
      });
    },
    [permissions],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: user ?? null,
      isLoading,
      isAuthenticated: !!user,
      permissions,
      can,
      login,
      logout,
    }),
    [user, isLoading, permissions, can, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
