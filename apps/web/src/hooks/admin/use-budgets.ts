"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { toast } from "@/hooks/use-toast";

export interface Budget {
  id: string;
  organizationId: string;
  name: string;
  amount: number;
  period: string;
  used: number;
  status: string;
}

export function useBudgets(params?: { search?: string; page?: number }) {
  return useQuery({
    queryKey: ["admin", "budgets", params],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params?.search) sp.set("search", params.search);
      if (params?.page) sp.set("page", String(params.page));
      const qs = sp.toString();
      return api.get<Budget[]>(
        `/budgets${qs ? `?${qs}` : ""}`
      );
    },
  });
}

export function useCreateBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      name: string;
      amount: number;
      period?: string;
      organizationId?: string;
    }) => api.post<Budget>("/budgets", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "budgets"] });
      toast({ title: "Presupuesto creado" });
    },
  });
}

export function useUpdateBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; amount?: number; period?: string; status?: string }) =>
      api.patch<Budget>(`/budgets/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "budgets"] });
      toast({ title: "Presupuesto actualizado" });
    },
  });
}

export function useDeleteBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/budgets/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "budgets"] });
      toast({ title: "Presupuesto eliminado" });
    },
  });
}
