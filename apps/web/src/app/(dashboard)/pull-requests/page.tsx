"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { GitBranch, RotateCw, Trash2 } from "lucide-react";
import { PrReviewCard } from "@/components/tasks/pr-review-card";
import { usePullRequests, useDeletePullRequest } from "@/hooks/use-pull-requests";
import { useAuth } from "@/hooks/use-auth";
import { SearchInput } from "@/components/shared/search-input";
import { Pagination } from "@/components/shared/pagination";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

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
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const { can } = useAuth();
  const deletePr = useDeletePullRequest();
  const canDelete = can("pull_requests:eliminar");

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
              <div key={pr.id} className="flex items-start gap-2">
                <div className="flex-1">
                  <PrReviewCard
                    pr={pr}
                    onRequestCorrections={undefined}
                  />
                </div>
                {canDelete && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 mt-2 text-muted-foreground hover:text-destructive"
                    onClick={() => setDeleteTarget(pr.id)}
                    aria-label={`Eliminar PR ${pr.prNumber}`}
                    title="Eliminar registro del PR (el PR en Forgejo no se modifica)"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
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

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Eliminar pull request"
        description="¿Estás seguro de eliminar este registro de pull request? El PR real en Forgejo/GitHub no se modifica."
        variant="destructive"
        confirmLabel="Eliminar"
        loading={deletePr.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deletePr.mutateAsync(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
