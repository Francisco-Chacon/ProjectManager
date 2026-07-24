"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface AuditEvent {
  id: string;
  action: string;
  userId: string;
  resource: string;
  resourceType: string;
  organizationId?: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export function useAuditEvents(params?: {
  search?: string;
  action?: string;
  userId?: string;
  resourceType?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}) {
  return useQuery({
    queryKey: ["admin", "audit", params],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params?.search) sp.set("search", params.search);
      if (params?.action) sp.set("action", params.action);
      if (params?.userId) sp.set("userId", params.userId);
      if (params?.resourceType) sp.set("resourceType", params.resourceType);
      if (params?.from) sp.set("from", params.from);
      if (params?.to) sp.set("to", params.to);
      if (params?.page) sp.set("page", String(params.page));
      if (params?.limit) sp.set("limit", String(params.limit));
      const qs = sp.toString();
      return api.get<{ data: AuditEvent[]; total: number; page: number; totalPages: number }>(
        `/audit/events${qs ? `?${qs}` : ""}`
      );
    },
  });
}
