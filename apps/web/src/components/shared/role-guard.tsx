"use client";

import { useAuth } from "@/hooks/use-auth";
import type { ReactNode } from "react";

interface RoleGuardProps {
  permission: string;
  children: ReactNode;
  fallback?: ReactNode;
}

export function RoleGuard({ permission, children, fallback = null }: RoleGuardProps) {
  const { user, can } = useAuth();

  if (!user) return null;

  if (!can(permission)) return <div role="status">{fallback}</div>;

  return <div role="region" aria-label={`Contenido restringido: ${permission}`}>{children}</div>;
}
