"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ConversationMessage, Requirement } from "@/hooks/use-requirements";
import { cn } from "@/lib/utils";

interface CompareViewProps {
  requirement: Requirement;
  messages: ConversationMessage[];
}

const messageTypeLabels: Record<string, string> = {
  text: "Texto",
  audio: "Audio",
  image: "Imagen",
  document: "Documento",
};

export function CompareView({ requirement, messages }: CompareViewProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm font-medium">
            Conversación original
            <Badge variant="secondary" className="text-xs">
              {messages.length} mensajes
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="max-h-[60vh] overflow-y-auto space-y-4">
          {messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay mensajes en la conversación original.
            </p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "rounded-lg border p-3 text-sm",
                  msg.role === "user"
                    ? "bg-primary/5 border-primary/20"
                    : "bg-muted/50"
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={cn(
                      "text-xs font-medium",
                      msg.role === "user" ? "text-primary" : "text-muted-foreground"
                    )}
                  >
                    {msg.role === "user" ? "Cliente" : "Asistente"}
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {messageTypeLabels[msg.type] ?? msg.type}
                  </Badge>
                </div>
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm font-medium">
            Requerimiento formal
            <Badge
              variant={
                requirement.status === "approved"
                  ? "default"
                  : requirement.status === "rejected"
                    ? "destructive"
                    : "secondary"
              }
              className="text-xs"
            >
              {requirement.status === "approved"
                ? "Aprobado"
                : requirement.status === "rejected"
                  ? "Rechazado"
                  : requirement.status === "draft"
                    ? "Borrador"
                    : "En revisión"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="max-h-[60vh] overflow-y-auto space-y-4">
          <div>
            <span className="text-xs text-muted-foreground">Título</span>
            <p className="text-sm font-medium">{requirement.title}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Descripción</span>
            <p className="text-sm whitespace-pre-wrap">{requirement.description}</p>
          </div>
          {requirement.scope && (
            <div>
              <span className="text-xs text-muted-foreground">Alcance</span>
              <p className="text-sm whitespace-pre-wrap">{requirement.scope}</p>
            </div>
          )}
          <div>
            <span className="text-xs text-muted-foreground">Criterios de aceptación</span>
            <ul className="list-inside list-disc space-y-1 pt-1">
              {requirement.acceptanceCriteria && requirement.acceptanceCriteria.length > 0 ? (
                requirement.acceptanceCriteria.map((ac, i) => (
                  <li key={i} className="text-sm">
                    {ac}
                  </li>
                ))
              ) : (
                <li className="text-sm text-muted-foreground">Sin criterios definidos</li>
              )}
            </ul>
          </div>
          <div className="flex gap-4">
            <div>
              <span className="text-xs text-muted-foreground">Prioridad</span>
              <Badge
                variant="outline"
                className={cn(
                  "ml-1",
                  requirement.priority === "critical" && "border-red-500 text-red-500",
                  requirement.priority === "high" && "border-orange-500 text-orange-500"
                )}
              >
                {requirement.priority === "low"
                  ? "Baja"
                  : requirement.priority === "medium"
                    ? "Media"
                    : requirement.priority === "high"
                      ? "Alta"
                      : "Crítica"}
              </Badge>
            </div>
            {requirement.impact && (
              <div>
                <span className="text-xs text-muted-foreground">Impacto</span>
                <p className="text-sm">{requirement.impact}</p>
              </div>
            )}
          </div>
          {requirement.dependencies && (
            <div>
              <span className="text-xs text-muted-foreground">Dependencias</span>
              <p className="text-sm">{requirement.dependencies}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
