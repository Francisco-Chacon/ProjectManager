"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ChevronDown, ChevronRight, Cpu, Clock, DollarSign, Wrench, Zap, Download } from "lucide-react";
import type { AgentRun } from "@/hooks/use-tasks";

function downloadReport(report: string): void {
  const blob = new Blob([report], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "reporte-auditoria.md";
  a.click();
  URL.revokeObjectURL(url);
}

interface RunDetailsProps {
  runs: AgentRun[];
}

export function RunDetails({ runs }: RunDetailsProps) {
  return (
    <div className="space-y-4">
      {runs.map((run) => (
        <RunCard key={run.id} run={run} />
      ))}
    </div>
  );
}

function RunCard({ run }: { run: AgentRun }) {
  const [expanded, setExpanded] = useState(false);
  const [showToolCalls, setShowToolCalls] = useState(false);

  const formatDuration = (ms: number) => {
    if (ms === undefined || ms === null || Number.isNaN(ms)) return "-";
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
  };

  const formatCost = (cost: number) => {
    if (cost === undefined || cost === null || Number.isNaN(Number(cost))) return "$0.00";
    if (cost === 0) return "$0.00";
    if (cost < 0.01) return "< $0.01";
    return `$${cost.toFixed(4)}`;
  };

  const runStatusVariant = (status: string): "default" | "destructive" | "secondary" | "outline" => {
    if (status === "completed") return "default";
    if (status === "failed" || status === "error") return "destructive";
    if (status === "running") return "default";
    return "secondary";
  };

  const runStatusLabel: Record<string, string> = {
    completed: "Completado",
    running: "Ejecutando",
    failed: "Fallido",
    error: "Error",
    queued: "En cola",
    cancelled: "Cancelado",
  };

  return (
    <Card>
      <CardHeader
        className="cursor-pointer hover:bg-muted/50 transition-colors"
        onClick={() => setExpanded(!expanded)}
        role="button"
        aria-expanded={expanded}
        aria-controls={`run-content-${run.id}`}
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setExpanded(!expanded); } }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {expanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            <CardTitle className="text-sm font-medium">
              Run {run.id.slice(0, 8)}
            </CardTitle>
            <Badge variant={runStatusVariant(run.status)} className="text-xs">
              {runStatusLabel[run.status] ?? run.status}
            </Badge>
          </div>
          <span className="text-xs text-muted-foreground">
            {formatDuration(run.durationMs)}
          </span>
        </div>
      </CardHeader>

      {expanded && (
        <CardContent id={`run-content-${run.id}`} className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Modelo</p>
                <p className="text-sm font-medium">{run.model}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Tokens</p>
                <p className="text-sm font-medium">
                  {(run.totalTokens ?? (run.promptTokens ?? 0) + (run.completionTokens ?? 0)).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Costo</p>
                <p className="text-sm font-medium">{formatCost(run.cost)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Inicio</p>
                <p className="text-sm font-medium">
                  {new Date(run.startedAt).toLocaleTimeString()}
                </p>
              </div>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-3 gap-2 text-sm">
            <div>
              <span className="text-muted-foreground">Tokens entrada:</span>{" "}
              <span>{(run.promptTokens ?? 0).toLocaleString()}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Tokens salida:</span>{" "}
              <span>{(run.completionTokens ?? 0).toLocaleString()}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Proveedor:</span>{" "}
              <span>{run.provider}</span>
            </div>
          </div>

          {run.toolCalls && run.toolCalls.length > 0 && (
            <div>
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowToolCalls(!showToolCalls);
                }}
              >
                <Wrench className="mr-2 h-4 w-4" />
                {showToolCalls ? "Ocultar" : "Mostrar"} llamadas a herramientas (
                {run.toolCalls.length})
              </Button>

              {showToolCalls && (
                <div className="mt-3 space-y-2">
                  {run.toolCalls.map((tc) => (
                    <div
                      key={tc.id}
                      className="rounded-md border bg-muted/30 p-3 text-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium font-mono">{tc.toolName}</span>
                        <Badge
                          variant={
                            tc.status === "success"
                              ? "default"
                              : tc.status === "error"
                                ? "destructive"
                                : "secondary"
                          }
                          className="text-xs"
                        >
                          {tc.status}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDuration(tc.durationMs)}
                      </span>
                      {tc.output && (
                        <pre className="mt-2 max-h-32 overflow-y-auto rounded bg-background p-2 text-xs">
                          {typeof tc.output === "string"
                            ? tc.output.slice(0, 500)
                            : JSON.stringify(tc.output, null, 2).slice(0, 500)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {run.errors && run.errors.length > 0 && (
            <div>
              <p className="text-sm font-medium text-destructive mb-2">Errores</p>
              <div className="space-y-2">
                {run.errors.map((err, i) => (
                  <div
                    key={i}
                    className="rounded-md border border-red-200 bg-red-50 p-3 text-sm dark:border-red-800 dark:bg-red-950"
                  >
                    <p className="font-medium text-red-700 dark:text-red-300">
                      {err.code}
                    </p>
                    <p className="text-red-600 dark:text-red-400">{err.message}</p>
                    {err.details && (
                      <pre className="mt-1 max-h-24 overflow-y-auto text-xs text-red-500">
                        {err.details.slice(0, 300)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {run.report && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium">Reporte de auditoría</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadReport(run.report!)}
                >
                  <Download className="mr-1 h-3.5 w-3.5" />
                  Descargar (.md)
                </Button>
              </div>
              <div className="max-h-64 overflow-y-auto rounded-md border bg-muted/30 p-3">
                <pre className="whitespace-pre-wrap text-xs">{run.report}</pre>
              </div>
            </div>
          )}

          {run.artifacts && run.artifacts.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-2">Artefactos</p>
              <div className="space-y-1">
                {run.artifacts.map((artifact) => (
                  <div
                    key={artifact.id}
                    className="flex items-center justify-between rounded-md bg-muted/30 p-2 text-sm"
                  >
                    <span className="font-mono text-xs">{artifact.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {(artifact.sizeBytes / 1024).toFixed(1)} KB
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {artifact.type}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
