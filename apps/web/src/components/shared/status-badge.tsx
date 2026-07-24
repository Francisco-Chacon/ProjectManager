"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const variantMap: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default",
  approved: "default",
  success: "default",
  enabled: "default",

  draft: "outline",
  review: "secondary",
  pending: "secondary",
  queued: "outline",
  syncing: "secondary",

  disabled: "destructive",
  archived: "secondary",
  error: "destructive",
  failed: "destructive",
  denied: "destructive",
  revoked: "destructive",
  suspended: "destructive",
  exceeded: "destructive",
  trial: "outline",

  running: "default",
  preparing: "secondary",
  validating: "secondary",
  delivering: "secondary",
  cancelled: "outline",
  completed: "secondary",
};

const labelMap: Record<string, string> = {
  active: "Activo",
  approved: "Aprobado",
  success: "Éxito",
  enabled: "Habilitado",
  draft: "Borrador",
  review: "En revisión",
  pending: "Pendiente",
  queued: "En cola",
  syncing: "Sincronizando",
  disabled: "Deshabilitado",
  archived: "Archivado",
  error: "Error",
  failed: "Fallido",
  denied: "Denegado",
  revoked: "Revocado",
  suspended: "Suspendido",
  exceeded: "Excedido",
  trial: "Prueba",
  running: "Ejecutando",
  preparing: "Preparando",
  validating: "Validando",
  delivering: "Entregando",
  cancelled: "Cancelado",
  completed: "Completado",
};

export function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  return variantMap[status] ?? "outline";
}

export function statusLabel(status: string): string {
  return labelMap[status] ?? status;
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge variant={statusVariant(status)} className={cn("text-xs", className)}>
      {statusLabel(status)}
    </Badge>
  );
}
