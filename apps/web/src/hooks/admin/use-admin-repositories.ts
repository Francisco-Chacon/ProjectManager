"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { toast } from "@/hooks/use-toast";

export interface Repository {
  id: string;
  organizationId: string;
  projectId: string;
  githubId?: string;
  fullName: string;
  url?: string;
  defaultBranch: string;
  isAuthorized: boolean;
}

export interface RepositoryPermission {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: "read" | "write" | "admin";
  grantedAt: string;
}

export function useAdminRepositories(params?: { search?: string; projectId?: string; page?: number }) {
  return useQuery({
    queryKey: ["admin", "repositories", params],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params?.search) sp.set("search", params.search);
      if (params?.projectId) sp.set("projectId", params.projectId);
      if (params?.page) sp.set("page", String(params.page));
      const qs = sp.toString();
      return api.get<{ data: Repository[]; total: number; page: number; totalPages: number }>(
        `/repositories${qs ? `?${qs}` : ""}`
      );
    },
  });
}

export function useCreateRepository() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { fullName: string; projectId: string; defaultBranch?: string }) =>
      api.post<Repository>("/repositories", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "repositories"] });
      toast({ title: "Repositorio creado" });
    },
  });
}

export function useUpdateRepository() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; fullName?: string; defaultBranch?: string }) =>
      api.patch<Repository>(`/repositories/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "repositories"] });
      toast({ title: "Repositorio actualizado" });
    },
  });
}

export function useDeleteRepository() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/repositories/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "repositories"] });
      toast({ title: "Repositorio eliminado" });
    },
  });
}

export function useRepositoryPermissions(repoId: string) {
  return useQuery({
    queryKey: ["admin", "repositories", repoId, "permissions"],
    queryFn: () => api.get<RepositoryPermission[]>(`/repositories/${repoId}/permissions`),
    enabled: !!repoId,
  });
}

export function useGrantPermission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ repoId, userId, role }: { repoId: string; userId: string; role: string }) =>
      api.post(`/repositories/${repoId}/permissions`, { userId, role }),
    onSuccess: (_data, variables: { repoId: string; userId: string; role: string }) => {
      qc.invalidateQueries({ queryKey: ["admin", "repositories", variables.repoId, "permissions"] });
      qc.invalidateQueries({ queryKey: ["admin", "repositories"] });
      toast({ title: "Permiso otorgado" });
    },
  });
}

export function useRevokePermission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ repoId, permissionId }: { repoId: string; permissionId: string }) =>
      api.delete(`/repositories/${repoId}/permissions/${permissionId}`),
    onSuccess: (_data, variables: { repoId: string; permissionId: string }) => {
      qc.invalidateQueries({ queryKey: ["admin", "repositories", variables.repoId, "permissions"] });
      qc.invalidateQueries({ queryKey: ["admin", "repositories"] });
      toast({ title: "Permiso revocado" });
    },
  });
}
