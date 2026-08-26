"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export interface PullRequestData {
  id: string;
  prNumber: number;
  title: string;
  repository: string;
  branch: string;
  sourceBranch: string;
  status: "open" | "merged" | "closed";
  checksPassed: boolean;
  checksTotal: number;
  filesChanged: number;
  testsPassed: number;
  testsFailed: number;
  testsTotal: number;
  url: string;
  riskLevel: "low" | "medium" | "high";
  taskId: string;
  createdAt: string;
}

export function usePullRequests(statusFilter?: string) {
  return useQuery({
    queryKey: ["pullRequests", { status: statusFilter }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter && statusFilter !== "all") params.set("status", statusFilter);
      const qs = params.toString();
      return apiClient<PullRequestData[]>(`/pull-requests${qs ? `?${qs}` : ""}`);
    },
    // Autorefresh cada 30s para reflejar nuevos PRs/checks sin recargar.
    refetchInterval: 30_000,
  });
}

export function useDeletePullRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiClient(`/pull-requests/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pullRequests"] });
    },
  });
}
