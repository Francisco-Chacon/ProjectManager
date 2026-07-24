"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { toast } from "@/hooks/use-toast";

export interface ComponentItem {
  id: string;
  name: string;
  repositoryUrl: string;
  license?: string;
  versionOrCommit: string;
}

export function useComponents(params?: { search?: string; type?: string; page?: number }) {
  return useQuery({
    queryKey: ["admin", "components", params],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params?.search) sp.set("search", params.search);
      if (params?.page) sp.set("page", String(params.page));
      const qs = sp.toString();
      return api.get<{ data: ComponentItem[]; total: number; page: number; totalPages: number }>(
        `/components${qs ? `?${qs}` : ""}`
      );
    },
  });
}

export function useCreateComponent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; repositoryUrl: string; versionOrCommit: string; license?: string }) =>
      api.post<ComponentItem>("/components", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "components"] });
      toast({ title: "Componente creado" });
    },
  });
}

export function useUpdateComponent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; repositoryUrl?: string; versionOrCommit?: string; license?: string }) =>
      api.patch<ComponentItem>(`/components/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "components"] });
      toast({ title: "Componente actualizado" });
    },
  });
}

export function useDeleteComponent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/components/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "components"] });
      toast({ title: "Componente eliminado" });
    },
  });
}
