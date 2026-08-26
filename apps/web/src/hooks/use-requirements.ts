"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export interface Requirement {
  id: string;
  title: string;
  description: string;
  scope?: string;
  acceptanceCriteria: string[];
  priority: "low" | "medium" | "high" | "critical";
  impact?: string;
  dependencies?: string;
  status: "draft" | "in-review" | "approved" | "rejected" | "in-progress" | "done";
  conversationId?: string;
  conversation?: {
    id: string;
    messages: ConversationMessage[];
  };
  questions?: RequirementQuestion[];
  linkedIssue?: {
    issueNumber: number;
    repoFullPath: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  type: "text" | "audio" | "image" | "document";
  createdAt: string;
}

export interface RequirementQuestion {
  id: string;
  question: string;
  status: "pending" | "answered";
  answer?: string;
}

export function useRequirements() {
  return useQuery<Requirement[]>({
    queryKey: ["requirements"],
    queryFn: async () => {
      const res = await apiClient<{ data: Requirement[] }>("/requirements");
      return (res as { data: Requirement[] }).data ?? [];
    },
    // Autorefresh cada 30s para reflejar cambios de estado/aprobaciones.
    refetchInterval: 30_000,
  });
}

export function useRequirement(id: string) {
  return useQuery({
    queryKey: ["requirements", id],
    queryFn: () => apiClient<Requirement>(`/requirements/${id}`),
    enabled: !!id,
  });
}

export function useCreateRequirement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { title: string; description: string }) =>
      apiClient<Requirement>("/requirements", { method: "POST", body: data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requirements"] });
    },
  });
}

export function useUpdateRequirement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      ...data
    }: {
      id: string;
      title?: string;
      description?: string;
      scope?: string;
      acceptanceCriteria?: string[];
      priority?: string;
      impact?: string;
      dependencies?: string;
    }) => apiClient<Requirement>(`/requirements/${id}`, { method: "PATCH", body: data }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["requirements"] });
      queryClient.invalidateQueries({ queryKey: ["requirements", id] });
    },
  });
}

export function useApproveRequirement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: { id: string; repositoryId?: string }) =>
      apiClient<Requirement>(`/requirements/${params.id}/approve`, {
        method: "POST",
        body: params.repositoryId ? { repositoryId: params.repositoryId } : {},
      }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["requirements"] });
      queryClient.invalidateQueries({ queryKey: ["requirements", id] });
    },
  });
}

export function useRejectRequirement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiClient<Requirement>(`/requirements/${id}/reject`, {
        method: "POST",
        body: { reason },
      }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["requirements"] });
      queryClient.invalidateQueries({ queryKey: ["requirements", id] });
    },
  });
}

export function useLinkIssue() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      issueNumber,
      repoFullPath,
    }: {
      id: string;
      issueNumber: number;
      repoFullPath: string;
    }) =>
      apiClient<Requirement>(`/requirements/${id}/link-issue`, {
        method: "POST",
        body: { issueNumber, repoFullPath },
      }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["requirements"] });
      queryClient.invalidateQueries({ queryKey: ["requirements", id] });
    },
  });
}

export interface SearchableIssue {
  id: number;
  number: number;
  title: string;
  status: "open" | "closed";
  htmlUrl?: string;
}

export function useSearchIssues(requirementId: string, repo: string, query: string) {
  return useQuery({
    queryKey: ["requirements", requirementId, "issues", repo, query],
    queryFn: () => {
      const params = new URLSearchParams({ repo });
      if (query) params.set("q", query);
      return apiClient<SearchableIssue[]>(`/requirements/${requirementId}/issues/search?${params.toString()}`);
    },
    enabled: !!requirementId && !!repo,
    staleTime: 30_000,
  });
}

export function useRequestClarification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      question,
    }: {
      id: string;
      question: string;
    }) =>
      apiClient<Requirement>(`/requirements/${id}/questions`, {
        method: "POST",
        body: { question },
      }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["requirements", id] });
    },
  });
}

export function useAnswerQuestion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      requirementId,
      questionId,
      answer,
    }: {
      requirementId: string;
      questionId: string;
      answer: string;
    }) =>
      apiClient<Requirement>(
        `/requirements/${requirementId}/questions/${questionId}/answer`,
        { method: "POST", body: { answer } },
      ),
    onSuccess: (_, { requirementId }) => {
      queryClient.invalidateQueries({ queryKey: ["requirements", requirementId] });
    },
  });
}

export function useDeleteRequirement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiClient<Requirement>(`/requirements/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requirements"] });
    },
  });
}
