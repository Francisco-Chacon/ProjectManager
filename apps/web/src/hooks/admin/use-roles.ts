"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface Role {
  id: string;
  name: string;
  description?: string;
  permissions: Array<{ module: string; permission: string }>;
}

export function useRoles() {
  return useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => api.get<Role[]>("/admin/roles"),
  });
}
