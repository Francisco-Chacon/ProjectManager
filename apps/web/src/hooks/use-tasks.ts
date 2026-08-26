"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export interface AgentRun {
  id: string;
  taskId: string;
  status: string;
  model: string;
  provider: string;
  tokensIn: number;
  tokensOut: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  cost: number;
  durationMs: number;
  startedAt: string;
  completedAt?: string;
  toolCalls: ToolCall[];
  artifacts: Artifact[];
  errors: RunError[];
  error?: string;
  summary?: string;
  report?: string;
}

export interface ToolCall {
  id: string;
  toolName: string;
  status: string;
  durationMs: number;
  input?: unknown;
  output?: string;
}

export interface Artifact {
  id: string;
  name: string;
  type: string;
  sizeBytes: number;
  url: string;
}

export interface RunError {
  code: string;
  message: string;
  details?: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  type: "maintenance" | "scaffolding" | "audit";
  status: "queued" | "preparing" | "running" | "validating" | "delivering" | "success" | "failed" | "cancelled";
  requirementId?: string;
  requirementTitle?: string;
  repositoryId?: string;
  repositoryName?: string;
  branch?: string;
  prUrl?: string;
  progress: number;
  estimatedCost: number;
  actualCost: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export function useTasks(params?: { status?: string }) {
  return useQuery({
    queryKey: ["tasks", params],
    queryFn: () => {
      const searchParams = new URLSearchParams();
      if (params?.status) searchParams.set("status", params.status);
      const qs = searchParams.toString();
      return apiClient<Task[]>(`/tasks${qs ? `?${qs}` : ""}`);
    },
    // Autorefresh: refresca cada 5s si hay tareas en ejecución/cola, para que
    // el estado y progreso se actualicen en tiempo real sin recargar.
    refetchInterval: (query) => {
      const data = query.state.data as Task[] | undefined;
      if (!data) return 5000;
      const active = data.some((t) =>
        ["queued", "preparing", "running", "validating", "delivering"].includes(t.status)
      );
      return active ? 5000 : false;
    },
  });
}

export function useTask(id: string) {
  return useQuery({
    queryKey: ["tasks", id],
    queryFn: () => apiClient<Task>(`/tasks/${id}`),
    enabled: !!id,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (
        data &&
        ["queued", "preparing", "running", "validating", "delivering"].includes(data.status)
      ) {
        return 5000;
      }
      return false;
    },
  });
}

export function useTaskRuns(taskId: string) {
  return useQuery({
    queryKey: ["tasks", taskId, "runs"],
    queryFn: () => apiClient<AgentRun[]>(`/tasks/${taskId}/runs`),
    enabled: !!taskId,
  });
}

export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      requirementId: string;
      repositoryId: string;
  type: "maintenance" | "scaffolding" | "audit";
      modelPreference?: string;
      plan?: string;
    }) => apiClient<Task>("/tasks", { method: "POST", body: data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useCancelTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) =>
      apiClient<Task>(`/tasks/${taskId}/cancel`, { method: "POST" }),
    onSuccess: (_, taskId) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["tasks", taskId] });
    },
  });
}

export function useRetryTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) =>
      apiClient<Task>(`/tasks/${taskId}/retry`, { method: "POST" }),
    onSuccess: (_, taskId) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["tasks", taskId] });
    },
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) =>
      apiClient<Task>(`/tasks/${taskId}`, { method: "DELETE" }),
    onSuccess: (_, taskId) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["tasks", taskId] });
    },
  });
}
