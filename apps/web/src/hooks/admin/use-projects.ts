"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { toast } from "@/hooks/use-toast";

export interface Project {
  id: string;
  name: string;
  slug: string;
  organizationId: string;
  description?: string;
  status: string;
}

export function useProjects(params?: { search?: string; organizationId?: string; page?: number }) {
  return useQuery({
    queryKey: ["admin", "projects", params],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params?.search) sp.set("search", params.search);
      if (params?.organizationId) sp.set("organizationId", params.organizationId);
      if (params?.page) sp.set("page", String(params.page));
      const qs = sp.toString();
      return api.get<{ data: Project[]; total: number; page: number; totalPages: number }>(
        `/projects${qs ? `?${qs}` : ""}`
      );
    },
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; slug: string; organizationId: string; description?: string }) =>
      api.post<Project>("/projects", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "projects"] });
      toast({ title: "Proyecto creado" });
    },
  });
}

export function useUpdateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; slug?: string; description?: string; status?: string }) =>
      api.patch<Project>(`/projects/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "projects"] });
      toast({ title: "Proyecto actualizado" });
    },
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/projects/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "projects"] });
      toast({ title: "Proyecto eliminado" });
    },
  });
}
