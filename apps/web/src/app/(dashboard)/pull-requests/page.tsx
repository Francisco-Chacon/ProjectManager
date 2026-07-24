"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { GitBranch, RotateCw } from "lucide-react";
import { PrReviewCard } from "@/components/tasks/pr-review-card";
import { usePullRequests } from "@/hooks/use-pull-requests";

const FILTER_TABS = [
  { value: "all", label: "Todos" },
  { value: "open", label: "Abiertos" },
  { value: "merged", label: "Mergeados" },
  { value: "closed", label: "Cerrados" },
];

export default function PullRequestsPage() {
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: prs, isLoading, isError, refetch } = usePullRequests(statusFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pull Requests</h1>
        <p className="text-sm text-muted-foreground">PRs generados por los agentes de IA</p>
      </div>

      <Tabs value={statusFilter} onValueChange={setStatusFilter}>
        <TabsList>
          {FILTER_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <GitBranch className="h-12 w-12 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Error al cargar Pull Requests</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RotateCw className="mr-2 h-4 w-4" />
            Reintentar
          </Button>
        </div>
      ) : !prs || prs.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <GitBranch className="h-12 w-12 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            {statusFilter !== "all"
              ? `No hay PRs en estado "${statusFilter === 'open' ? 'Abierto' : statusFilter === 'merged' ? 'Mergeado' : 'Cerrado'}"`
              : "No hay Pull Requests generados aún"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {prs.map((pr) => (
            <PrReviewCard
              key={pr.id}
              pr={pr}
              onRequestCorrections={undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
