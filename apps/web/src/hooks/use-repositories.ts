"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export interface Repository {
  id: string;
  name: string;
  fullPath: string;
  projectId: string;
  projectName: string;
  defaultBranch: string;
  status: "active" | "syncing" | "error";
  platform?: string;
  description?: string;
  language?: string;
  updatedAt: string;
}

export function useRepositories(projectId?: string) {
  return useQuery({
    queryKey: ["repositories", { projectId }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (projectId) params.set("projectId", projectId);
      const qs = params.toString();
      const res = await apiClient<{ data: any[] }>(`/repositories${qs ? `?${qs}` : ""}`);
      const items = (res as { data: any[] })?.data ?? [];
      return items.map((r: any) => ({
        id: r.id,
        name: r.fullName?.split("/")[1] || r.name || r.fullName,
        fullPath: r.fullName || r.fullPath,
        projectId: r.projectId,
        projectName: r.projectName || "Piloto",
        defaultBranch: r.defaultBranch || "main",
        status: r.status || "active",
        platform: r.platform,
        description: r.description,
        language: r.language,
        updatedAt: r.updatedAt,
      })) as Repository[];
    },
  });
}
