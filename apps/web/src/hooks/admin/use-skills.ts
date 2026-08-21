"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { toast } from "@/hooks/use-toast";

export interface Skill {
  id: string;
  organizationId: string;
  name: string;
  version: string;
  description?: string;
  status: string;
  source?: string;
  sourceUrl?: string;
  sourceCommit?: string;
  tools?: string[];
  permissions?: string[];
}

export function useSkills(params?: { search?: string; status?: string; page?: number }) {
  return useQuery({
    queryKey: ["admin", "skills", params],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params?.search) sp.set("search", params.search);
      if (params?.status) sp.set("status", params.status);
      if (params?.page) sp.set("page", String(params.page));
      const qs = sp.toString();
      return api.get<{ data: Skill[]; total: number; page: number; totalPages: number }>(
        `/skills${qs ? `?${qs}` : ""}`
      );
    },
  });
}

export function useCreateSkill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; version: string; description?: string; tools?: string[] }) =>
      api.post<Skill>("/skills", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "skills"] });
      toast({ title: "Skill creada" });
    },
  });
}

export function useUpdateSkill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; version?: string; description?: string }) =>
      api.patch<Skill>(`/skills/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "skills"] });
      toast({ title: "Skill actualizada" });
    },
  });
}

export function useUpdateSkillStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch<Skill>(`/skills/${id}/status`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "skills"] });
      toast({ title: "Estado de skill actualizado" });
    },
  });
}

export function useDeleteSkill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/skills/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "skills"] });
      toast({ title: "Skill eliminada" });
    },
  });
}

export function useImportSkills() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (repoUrl: string) =>
      api.post<{ imported: number; skipped: number; errors: string[] }>("/skills/import", { repoUrl }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin", "skills"] });
      toast({
        title: `Importadas ${res.imported} skills`,
        description: `${res.skipped} saltadas (ya existían)${res.errors.length ? ` · ${res.errors.length} errores` : ""}`,
        variant: res.errors.length ? "destructive" : "default",
      });
    },
    onError: () => {
      toast({ title: "Error al importar skills", variant: "destructive" });
    },
  });
}
