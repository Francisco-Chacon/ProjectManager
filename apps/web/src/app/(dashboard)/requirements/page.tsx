"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  FileText,
  RotateCw,
  Trash2,
} from "lucide-react";
import { useRequirements } from "@/hooks/use-requirements";
import { useDeleteRequirement } from "@/hooks/use-requirements";
import { useAuth } from "@/hooks/use-auth";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SearchInput } from "@/components/shared/search-input";
import { Pagination } from "@/components/shared/pagination";

const PAGE_SIZE = 20;

type StatusFilter = "all" | "draft" | "in-review" | "approved" | "rejected";

const statusVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "secondary",
  "in-review": "outline",
  approved: "default",
  rejected: "destructive",
  "in-progress": "default",
  done: "secondary",
};

const statusLabel: Record<string, string> = {
  draft: "Borrador",
  "in-review": "En revisión",
  approved: "Aprobado",
  rejected: "Rechazado",
  "in-progress": "En progreso",
  done: "Completado",
};

const priorityLabel: Record<string, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  critical: "Crítica",
};

const filterTabs: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "draft", label: "Borrador" },
  { value: "in-review", label: "En revisión" },
  { value: "approved", label: "Aprobados" },
  { value: "rejected", label: "Rechazados" },
];

export default function RequirementsPage() {
  const { data: requirements, isLoading, isError, refetch } = useRequirements();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const { can } = useAuth();
  const deleteReq = useDeleteRequirement();
  const canDelete = can("requirements:eliminar");

  const allFiltered =
    requirements?.filter(
      (r) =>
        !search ||
        r.title.toLowerCase().includes(search.toLowerCase()) ||
        r.id.toLowerCase().includes(search.toLowerCase()),
    ) ?? [];

  const statusFiltered =
    statusFilter === "all"
      ? allFiltered
      : allFiltered.filter((r) => r.status === statusFilter);

  const totalPages = Math.max(1, Math.ceil(statusFiltered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = statusFiltered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleStatusChange = (value: string) => {
    setStatusFilter(value as StatusFilter);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Requerimientos</h1>
          <p className="text-sm text-muted-foreground">Gestiona los requerimientos formales</p>
        </div>
        <Link href="/chat">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Nuevo requerimiento
          </Button>
        </Link>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex-1 max-w-sm">
          <SearchInput
            placeholder="Buscar requerimientos..."
            value={search}
            onChange={handleSearchChange}
            className="w-full"
          />
        </div>
      </div>

      <Tabs value={statusFilter} onValueChange={handleStatusChange}>
        <TabsList>
          {filterTabs.map((tab) => {
            const count =
              tab.value === "all"
                ? allFiltered.length
                : allFiltered.filter((r) => r.status === tab.value).length;
            return (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
                {count > 0 && (
                  <span className="ml-1.5 rounded-full bg-muted-foreground/15 px-1.5 py-0.5 text-xs">
                    {count}
                  </span>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      <Card>
        <CardHeader>
          <CardTitle>
            {statusFilter === "all" ? "Todos los requerimientos" : statusLabel[statusFilter] ?? statusFilter}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <FileText className="h-12 w-12 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">Error al cargar requerimientos</p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                <RotateCw className="mr-2 h-4 w-4" />
                Reintentar
              </Button>
            </div>
          ) : paginated.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <FileText className="h-12 w-12 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {search || statusFilter !== "all"
                  ? "No se encontraron requerimientos con ese criterio"
                  : "No hay requerimientos aún"}
              </p>
              {!search && statusFilter === "all" && (
                <Link href="/chat">
                  <Button variant="outline" size="sm">
                    Iniciar nueva conversación de requerimiento
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="pb-3 font-medium text-muted-foreground w-24">ID</th>
                      <th className="pb-3 font-medium text-muted-foreground">Título</th>
                      <th className="pb-3 font-medium text-muted-foreground w-28">Estado</th>
                      <th className="pb-3 font-medium text-muted-foreground w-24">Prioridad</th>
                      <th className="pb-3 font-medium text-muted-foreground w-28">Fecha</th>
                      {canDelete && <th className="pb-3 font-medium text-muted-foreground w-24">Acciones</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.map((req) => (
                      <tr key={req.id} className="border-b last:border-0 hover:bg-muted/50">
                        <td className="py-3">
                          <Link
                            href={`/requirements/${req.id}`}
                            className="font-mono text-primary hover:underline"
                          >
                            {req.id}
                          </Link>
                        </td>
                        <td className="py-3">
                          <Link
                            href={`/requirements/${req.id}`}
                            className="hover:underline"
                          >
                            {req.title}
                          </Link>
                        </td>
                        <td className="py-3">
                          <Badge variant={statusVariant[req.status] ?? "outline"}>
                            {statusLabel[req.status] ?? req.status}
                          </Badge>
                        </td>
                        <td className="py-3">
                          <Badge
                            variant="outline"
                            className={
                              req.priority === "critical"
                                ? "border-red-500 text-red-500"
                                : req.priority === "high"
                                  ? "border-orange-500 text-orange-500"
                                  : ""
                            }
                          >
                            {priorityLabel[req.priority] ?? req.priority}
                          </Badge>
                        </td>
                        <td className="py-3 text-muted-foreground">
                          {new Date(req.createdAt).toLocaleDateString("es-AR")}
                        </td>
                        {canDelete && (
                          <td className="py-3">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => setDeleteTarget(req.id)}
                              aria-label={`Eliminar ${req.title}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <Pagination
                  page={safePage}
                  totalPages={totalPages}
                  totalItems={statusFiltered.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPage}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Eliminar requerimiento"
        description="¿Estás seguro de eliminar este requerimiento? Esta acción no se puede deshacer."
        variant="destructive"
        confirmLabel="Eliminar"
        loading={deleteReq.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteReq.mutateAsync(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
