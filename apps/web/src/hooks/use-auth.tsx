'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, setToken, removeToken, getToken } from '@/lib/api-client';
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
  logout: () => Promise<void>;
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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data: user, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      // Si hay token en memoria lo usa como Bearer; si no, el backend
      // valida la cookie HttpOnly vía credentials: include (configurado
      // en api-client). Si ambos fallan, retorna null sin error.
      try {
        const token = getToken();
        const userData = await api.get<User>('/auth/me');
        if (token) {
          const payload = parseJwt(token);
          return {
            ...userData,
            organizationName: payload?.organizationName ?? undefined,
          };
        }
        return userData;
      } catch {
        removeToken();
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
      // Guardar token sólo en memoria — el backend ya emitió la cookie HttpOnly
      setToken(data.accessToken);
      const payload = parseJwt(data.accessToken);
      const enrichedUser: User = {
        ...data.user,
        permissions: data.user.permissions ?? [],
        mustChangePassword: data.mustChangePassword,
        organizationName: payload?.organizationName ?? undefined,
      };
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

  const logout = useCallback(async () => {
    // Limpiar token en memoria y pedir al backend que expire la cookie HttpOnly
    removeToken();
    queryClient.setQueryData(['auth', 'me'], null);
    queryClient.cancelQueries();
    queryClient.clear();

    try {
      await api.post('/auth/logout');
    } finally {
      router.replace('/login');
    }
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
