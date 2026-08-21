"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { GitBranch, RotateCw } from "lucide-react";
import { PrReviewCard } from "@/components/tasks/pr-review-card";
import { usePullRequests } from "@/hooks/use-pull-requests";
import { SearchInput } from "@/components/shared/search-input";
import { Pagination } from "@/components/shared/pagination";

const PAGE_SIZE = 10;

const FILTER_TABS = [
  { value: "all", label: "Todos" },
  { value: "open", label: "Abiertos" },
  { value: "merged", label: "Mergeados" },
  { value: "closed", label: "Cerrados" },
];

export default function PullRequestsPage() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data: prs, isLoading, isError, refetch } = usePullRequests(statusFilter);

  const searched = (prs ?? []).filter(
    (pr) =>
      !search ||
      pr.title.toLowerCase().includes(search.toLowerCase()) ||
      pr.repository.toLowerCase().includes(search.toLowerCase()) ||
      pr.branch.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(searched.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = searched.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pull Requests</h1>
        <p className="text-sm text-muted-foreground">PRs generados por los agentes de IA</p>
      </div>

      <Tabs value={statusFilter} onValueChange={handleStatusChange}>
        <TabsList>
          {FILTER_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="max-w-sm">
        <SearchInput
          placeholder="Buscar pull requests..."
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
      </div>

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
      ) : searched.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <GitBranch className="h-12 w-12 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            {search
              ? "No se encontraron Pull Requests con ese criterio"
              : statusFilter !== "all"
                ? `No hay PRs en estado "${statusFilter === 'open' ? 'Abierto' : statusFilter === 'merged' ? 'Mergeado' : 'Cerrado'}"`
                : "No hay Pull Requests generados aún"}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {paginated.map((pr) => (
              <PrReviewCard
                key={pr.id}
                pr={pr}
                onRequestCorrections={undefined}
              />
            ))}
          </div>
          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={searched.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
