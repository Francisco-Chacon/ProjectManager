"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { toast } from "@/hooks/use-toast";

export interface Provider {
  id: string;
  organizationId: string;
  name: string;
  baseUrl: string;
  apiKey?: string;
  config?: Record<string, unknown>;
  status: string;
}

export function useProviders(params?: { search?: string; page?: number }) {
  return useQuery({
    queryKey: ["admin", "providers", params],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params?.search) sp.set("search", params.search);
      if (params?.page) sp.set("page", String(params.page));
      const qs = sp.toString();
      return api.get<Provider[]>(
        `/providers${qs ? `?${qs}` : ""}`
      );
    },
  });
}

export function useCreateProvider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; baseUrl?: string; apiKey?: string; config?: Record<string, unknown> }) =>
      api.post<Provider>("/providers", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "providers"] });
      toast({ title: "Proveedor creado" });
    },
  });
}

export function useUpdateProvider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; apiKey?: string; baseUrl?: string; status?: string }) =>
      api.patch<Provider>(`/providers/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "providers"] });
      toast({ title: "Proveedor actualizado" });
    },
  });
}

export function useDeleteProvider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/providers/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "providers"] });
      toast({ title: "Proveedor eliminado" });
    },
  });
}
