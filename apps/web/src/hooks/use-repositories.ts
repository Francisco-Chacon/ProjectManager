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
      const res = await apiClient<{ data: Repository[] }>(`/repositories${qs ? `?${qs}` : ""}`);
      return (res as { data: Repository[] })?.data ?? [];
    },
  });
}
