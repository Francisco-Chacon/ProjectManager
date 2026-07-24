"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface SettingsResponse {
  values: Record<string, string | null>;
}

export function useSettings(group: string) {
  return useQuery({
    queryKey: ["settings", group],
    queryFn: async () => {
      const data = await api.get<Array<{ group: string; key: string; value: string }>>(
        `/admin/settings?group=${group}`,
      );
      const values: Record<string, string> = {};
      if (Array.isArray(data)) {
        for (const item of data) {
          values[item.key] = item.value;
        }
      }
      return { values };
    },
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ group, values }: { group: string; values: Record<string, string> }) =>
      api.post<{ message: string }>("/admin/settings", { group, values }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["settings", variables.group] });
    },
  });
}

export function useTestEmail() {
  return useMutation({
    mutationFn: (to: string) =>
      api.post<{ message: string }>("/admin/settings/test-email", { to }),
  });
}
