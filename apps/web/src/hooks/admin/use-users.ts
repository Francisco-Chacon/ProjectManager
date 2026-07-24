"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { toast } from "@/hooks/use-toast";

export interface User {
  id: string;
  email: string;
  name: string;
  roles: string[];
  organizationId: string;
  avatarUrl?: string;
  settings?: Record<string, unknown>;
}

export function useUsers(params?: { search?: string; role?: string; page?: number }) {
  return useQuery({
    queryKey: ["admin", "users", params],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params?.search) sp.set("search", params.search);
      if (params?.role) sp.set("role", params.role);
      if (params?.page) sp.set("page", String(params.page));
      const qs = sp.toString();
      return api.get<{ data: User[]; total: number; page: number; totalPages: number }>(
        `/users${qs ? `?${qs}` : ""}`
      );
    },
  });
}

export function useInviteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { email: string; name?: string; role: string; organizationId?: string }) =>
      api.post<User>("/users/invite", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      toast({ title: "Invitación enviada", description: "El usuario recibirá un email" });
    },
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; roles?: string[] }) =>
      api.patch<User>(`/users/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      toast({ title: "Usuario actualizado" });
    },
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      toast({ title: "Usuario eliminado" });
    },
  });
}
