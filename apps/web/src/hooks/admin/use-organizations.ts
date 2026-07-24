"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { toast } from "@/hooks/use-toast";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan: string;
  settings?: Record<string, unknown>;
}

export function useOrganizations(params?: { search?: string; page?: number }) {
  return useQuery({
    queryKey: ["admin", "organizations", params],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params?.search) sp.set("search", params.search);
      if (params?.page) sp.set("page", String(params.page));
      const qs = sp.toString();
      return api.get<{ data: Organization[]; total: number; page: number; totalPages: number }>(
        `/organizations${qs ? `?${qs}` : ""}`
      );
    },
  });
}

export function useCreateOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; slug: string; plan?: string; ownerEmail: string }) =>
      api.post<Organization>("/organizations", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "organizations"] });
      toast({ title: "Organización creada" });
    },
  });
}

export function useUpdateOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; slug?: string; plan?: string }) =>
      api.patch<Organization>(`/organizations/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "organizations"] });
      toast({ title: "Organización actualizada" });
    },
  });
}

export function useDeleteOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/organizations/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "organizations"] });
      toast({ title: "Organización eliminada" });
    },
  });
}
