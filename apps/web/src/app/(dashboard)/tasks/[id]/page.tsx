"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft,
  GitBranch,
  ExternalLink,
  RotateCw,
  XCircle,
  AlertTriangle,
  DollarSign,
  BarChart3,
  Zap,
} from "lucide-react";
import { useTask, useTaskRuns, useCancelTask, useRetryTask } from "@/hooks/use-tasks";
import { useTaskSSE, type AgentStepLog } from "@/hooks/use-task-sse";
import { TaskProgress } from "@/components/tasks/task-progress";
import { RunDetails } from "@/components/tasks/run-details";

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
  scaffolding: "Proyecto nuevo",
};

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { data: task, isLoading, isError, refetch } = useTask(params.id);
  const { data: runs } = useTaskRuns(params.id);
  const cancelTask = useCancelTask();
  const retryTask = useRetryTask();
  const [liveSteps, setLiveSteps] = useState<AgentStepLog[]>([]);

  useTaskSSE(params.id, (event) => {
    refetch();
    if (event?.data && typeof event.data.totalTokens === "number") {
      queryClient.invalidateQueries({ queryKey: ["tasks", params.id, "runs"] });
    }
    if (event?.data?.steps?.length) {
      setLiveSteps((prev) => [...prev, ...(event.data?.steps ?? [])]);
    }
  });

  const liveStatus = task?.status ?? "queued";

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton className="h-60 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !task) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <AlertTriangle className="h-12 w-12 text-muted-foreground/50" />
        <p className="text-sm text-muted-foreground">
          {isError ? "Error al cargar la tarea" : "Tarea no encontrada"}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RotateCw className="mr-2 h-4 w-4" />
            Reintentar
          </Button>
          <Link href="/tasks">
            <Button variant="outline" size="sm">
              Volver
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const isRunning = ["queued", "preparing", "running", "validating", "delivering"].includes(
    liveStatus ?? ""
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tasks">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">Tarea {task.id}</h1>
          <p className="text-sm text-muted-foreground">
            {task.requirementTitle || "Sin requerimiento asociado"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isRunning && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => cancelTask.mutate(task.id)}
              disabled={cancelTask.isPending}
            >
              <XCircle className="mr-2 h-4 w-4" />
              {cancelTask.isPending ? "Cancelando..." : "Cancelar tarea"}
            </Button>
          )}
          {liveStatus === "failed" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => retryTask.mutate(task.id)}
              disabled={retryTask.isPending}
            >
              <RotateCw className="mr-2 h-4 w-4" />
              {retryTask.isPending ? "Reintentando..." : "Reintentar"}
            </Button>
          )}
          <Badge
            variant={
              liveStatus === "success"
                ? "secondary"
                : liveStatus === "failed"
                  ? "destructive"
                  : liveStatus === "cancelled"
                    ? "outline"
                    : "default"
            }
          >
            {statusLabel[liveStatus ?? ""] ?? liveStatus}
          </Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Progreso</CardTitle>
            </CardHeader>
            <CardContent>
              <TaskProgress status={liveStatus ?? task.status} />
              {task.progress !== undefined && (
                <div className="mt-6 flex items-center gap-4">
                  <div className="flex-1 h-2 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-700"
                      style={{ width: `${task.progress}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">{task.progress}%</span>
                </div>
              )}
            </CardContent>
          </Card>

          {liveSteps.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Actividad del agente (en vivo)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="max-h-72 overflow-y-auto rounded-md border bg-muted/20 p-3 font-mono text-xs space-y-1.5">
                  {liveSteps.map((s, i) => (
                    <div key={i} className={stepClassName(s.type)}>
                      <span className="text-muted-foreground mr-1">
                        {new Date(s.t).toLocaleTimeString()}
                      </span>
                      {s.content}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {runs && runs.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Ejecuciones del agente</CardTitle>
              </CardHeader>
              <CardContent>
                <RunDetails runs={runs} />
              </CardContent>
            </Card>
          )}

          {!runs || runs.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-12">
                <Zap className="h-12 w-12 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">
                  No hay ejecuciones registradas aún.
                </p>
              </CardContent>
            </Card>
          ) : null}

          {liveStatus === "failed" && (
            <Card className="border-red-200 dark:border-red-800">
              <CardHeader>
                <CardTitle className="text-red-600 dark:text-red-400 flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5" />
                  La tarea falló
                </CardTitle>
              </CardHeader>
              <CardContent>
                {runs?.find((r) => r.error)?.error ? (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      Motivo del fallo:
                    </p>
                    <pre className="whitespace-pre-wrap rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
                      {runs.find((r) => r.error)!.error}
                    </pre>
                    <p className="text-sm text-muted-foreground">
                      Podés reintentar la tarea o crear una nueva.
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Revisá los detalles de las ejecuciones para ver los errores
                    específicos. Podés reintentar la tarea o crear una nueva.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Información</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div>
                  <span className="text-xs text-muted-foreground">Tipo</span>
                  <Badge variant="outline" className="ml-2">
                    {typeLabel[task.type] ?? task.type}
                  </Badge>
                </div>

                {task.requirementTitle && (
                  <>
                    <Separator />
                    <div>
                      <span className="text-xs text-muted-foreground">Requerimiento</span>
                      <p className="text-sm">{task.requirementTitle}</p>
                    </div>
                  </>
                )}

                {task.repositoryName && (
                  <>
                    <Separator />
                    <div>
                      <span className="text-xs text-muted-foreground">Repositorio</span>
                      <p className="text-sm font-mono text-xs">{task.repositoryName}</p>
                    </div>
                  </>
                )}

                {task.branch && (
                  <>
                    <Separator />
                    <div>
                      <span className="text-xs text-muted-foreground">Rama</span>
                      <p className="text-sm font-mono flex items-center gap-1">
                        <GitBranch className="h-3 w-3" />
                        {task.branch}
                      </p>
                    </div>
                  </>
                )}

                {task.prUrl && (
                  <>
                    <Separator />
                    <div>
                      <span className="text-xs text-muted-foreground">Pull Request</span>
                      <a
                        href={task.prUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary hover:underline flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Abrir PR
                      </a>
                    </div>
                  </>
                )}

                <Separator />
                <div>
                  <span className="text-xs text-muted-foreground">Creada</span>
                  <p className="text-sm">
                    {new Date(task.createdAt).toLocaleDateString("es-AR")}
                  </p>
                </div>

                {task.completedAt && (
                  <>
                    <Separator />
                    <div>
                      <span className="text-xs text-muted-foreground">Completada</span>
                      <p className="text-sm">
                        {new Date(task.completedAt).toLocaleDateString("es-AR")}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Costos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                  <span>Estimado</span>
                </div>
                <span className="text-sm font-medium">
                  ${formatCost(task.estimatedCost)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  <span>Actual</span>
                </div>
                <span className="text-sm font-medium">
                  ${formatCost(task.actualCost)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function formatCost(value: number | undefined | null): string {
  if (value === undefined || value === null) return "0.0000";
  const n = Number(value);
  if (Number.isNaN(n)) return "0.0000";
  return n.toFixed(4);
}

function stepClassName(type: string): string {
  switch (type) {
    case "text":
      return "text-foreground whitespace-pre-wrap";
    case "tool-call":
      return "text-blue-600 dark:text-blue-400";
    case "tool-execution":
      return "text-green-600 dark:text-green-400";
    case "step-start":
      return "text-amber-600 dark:text-amber-400 font-medium";
    case "error":
      return "text-red-600 dark:text-red-400";
    default:
      return "text-muted-foreground";
  }
}
