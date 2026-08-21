"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  Plus,
  CheckSquare,
  RotateCw,
  Clock,
  Loader2,
  CheckCircle2,
  XCircle,
  Trash2,
} from "lucide-react";
import { useTasks, useCreateTask, useDeleteTask } from "@/hooks/use-tasks";
import { useAuth } from "@/hooks/use-auth";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { SearchInput } from "@/components/shared/search-input";
import { Pagination } from "@/components/shared/pagination";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

const PAGE_SIZE = 15;

const statusVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  queued: "outline",
  preparing: "outline",
  running: "default",
  validating: "default",
  delivering: "default",
  success: "secondary",
  failed: "destructive",
  cancelled: "outline",
};

const statusLabel: Record<string, string> = {
  queued: "En cola",
  preparing: "Preparando",
  running: "Ejecutando",
  validating: "Validando",
  delivering: "Entregando",
  success: "Éxito",
  failed: "Fallido",
  cancelled: "Cancelado",
};

const typeLabel: Record<string, string> = {
  maintenance: "Modificación",
  scaffolding: "Nuevo proyecto",
};

const FILTER_TABS = [
  { value: "all", label: "Todos" },
  { value: "queued", label: "En cola" },
  { value: "running", label: "Ejecutando" },
  { value: "validating", label: "Validando" },
  { value: "success", label: "Éxito" },
  { value: "failed", label: "Fallido" },
];

export default function TasksPage() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const { can } = useAuth();
  const deleteTask = useDeleteTask();
  const canDelete = can("tasks:eliminar");

  const { data: tasks, isLoading, isError, refetch } = useTasks(
    statusFilter !== "all" ? { status: statusFilter } : undefined
  );
  const createTask = useCreateTask();

  const DELETABLE = ["pending_approval", "success", "failed", "cancelled"];

  const searched = (tasks ?? []).filter(
    (t) =>
      !search ||
      t.id.toLowerCase().includes(search.toLowerCase()) ||
      (t.requirementTitle ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (t.repositoryName ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(searched.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = searched.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    setPage(1);
  };

  const StatusIcon = ({ status }: { status: string }) => {
    switch (status) {
      case "queued":
        return <Clock className="h-4 w-4" />;
      case "preparing":
      case "running":
      case "validating":
      case "delivering":
        return <Loader2 className="h-4 w-4 animate-spin" />;
      case "success":
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "failed":
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tareas</h1>
          <p className="text-sm text-muted-foreground">Seguimiento de tareas de desarrollo</p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Nueva tarea
        </Button>
      </div>

      <Tabs value={statusFilter} onValueChange={handleStatusChange}>
        <TabsList className="w-full overflow-x-auto">
          {FILTER_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="text-xs">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="max-w-sm">
        <SearchInput
          placeholder="Buscar tareas..."
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {statusFilter === "all" ? "Todas las tareas" : statusLabel[statusFilter] ?? `Filtro: ${statusFilter}`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <CheckSquare className="h-12 w-12 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">Error al cargar tareas</p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                <RotateCw className="mr-2 h-4 w-4" />
                Reintentar
              </Button>
            </div>
          ) : searched.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <CheckSquare className="h-12 w-12 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                No se encontraron tareas con ese criterio
              </p>
              <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                Limpiar búsqueda
              </Button>
            </div>
          ) : !tasks || tasks.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <CheckSquare className="h-12 w-12 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {statusFilter !== "all"
                  ? `No hay tareas en estado "${statusLabel[statusFilter] ?? statusFilter}"`
                  : "No hay tareas aún"}
              </p>              <Button variant="outline" size="sm" onClick={() => setShowCreateDialog(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Crear primera tarea
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              {/* Desktop table */}
              <table className="w-full text-sm hidden md:table">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-3 font-medium text-muted-foreground">ID</th>
                    <th className="pb-3 font-medium text-muted-foreground">Tipo</th>
                    <th className="pb-3 font-medium text-muted-foreground">Requerimiento</th>
                    <th className="pb-3 font-medium text-muted-foreground">Repositorio</th>
                    <th className="pb-3 font-medium text-muted-foreground">Estado</th>
                    <th className="pb-3 font-medium text-muted-foreground">Progreso</th>
                    <th className="pb-3 font-medium text-muted-foreground">Fecha</th>
                    {canDelete && <th className="pb-3 font-medium text-muted-foreground w-24">Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((task) => (
                    <tr key={task.id} className="border-b last:border-0">
                      <td className="py-3">
                        <Link
                          href={`/tasks/${task.id}`}
                          className="font-mono text-primary hover:underline"
                        >
                          {task.id}
                        </Link>
                      </td>
                      <td className="py-3">
                        <Badge variant="outline" className="text-xs">
                          {typeLabel[task.type] ?? task.type}
                        </Badge>
                      </td>
                      <td className="py-3 max-w-[200px] truncate">
                        {task.requirementTitle || "-"}
                      </td>
                      <td className="py-3">
                        <span className="font-mono text-xs">
                          {task.repositoryName || "-"}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-1.5">
                          <StatusIcon status={task.status} />
                          <Badge variant={statusVariant[task.status] ?? "outline"}>
                            {statusLabel[task.status] ?? task.status}
                          </Badge>
                        </div>
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-2 max-w-[120px]">
                          <Progress value={task.progress} className="h-1.5" />
                          <span className="text-xs text-muted-foreground">
                            {task.progress}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-muted-foreground text-xs">
                        {new Date(task.createdAt).toLocaleDateString("es-AR")}
                      </td>
                      {canDelete && (
                        <td className="py-3">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            disabled={!DELETABLE.includes(task.status)}
                            onClick={() => setDeleteTarget(task.id)}
                            aria-label={`Eliminar tarea ${task.id}`}
                            title={DELETABLE.includes(task.status) ? "Eliminar tarea" : "Solo tareas sin ejecución activa"}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Mobile cards */}
              <div className="space-y-3 md:hidden">
                {paginated.map((task) => (
                  <Link key={task.id} href={`/tasks/${task.id}`}>
                    <Card className="hover:bg-accent/50 transition-colors">
                      <CardContent className="pt-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-sm text-primary">
                            {task.id}
                          </span>
                          <Badge variant={statusVariant[task.status] ?? "outline"}>
                            {statusLabel[task.status] ?? task.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={task.status} />
                          <Badge variant="outline" className="text-xs">
                            {typeLabel[task.type] ?? task.type}
                          </Badge>
                        </div>
                        {task.requirementTitle && (
                          <p className="text-sm truncate">{task.requirementTitle}</p>
                        )}
                        <div className="flex items-center gap-2">
                          <Progress value={task.progress} className="h-1.5 flex-1" />
                          <span className="text-xs text-muted-foreground">
                            {task.progress}%
                          </span>
                        </div>
                        {canDelete && DELETABLE.includes(task.status) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={(e) => { e.preventDefault(); setDeleteTarget(task.id); }}
                          >
                            <Trash2 className="mr-1 h-4 w-4" />
                            Eliminar
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {totalPages > 1 && !isLoading && !isError && (
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={searched.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          )}
        </CardContent>
      </Card>

      <CreateTaskDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSubmit={async (data) => {
          await createTask.mutateAsync({
            projectId: data.projectId,
            repositoryId: data.repositoryId,
            type: data.type,
            requirementId: data.requirementId,
            sourceBranch: data.sourceBranch,
            targetBranch: data.targetBranch,
            config: data.config,
          } as any);
          setShowCreateDialog(false);
        }}
        isSubmitting={createTask.isPending}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Eliminar tarea"
        description="¿Estás seguro de eliminar esta tarea? Esta acción no se puede deshacer."
        variant="destructive"
        confirmLabel="Eliminar"
        loading={deleteTask.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteTask.mutateAsync(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
