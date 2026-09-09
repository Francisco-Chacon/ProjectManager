"use client";

import React from "react";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, Clock, User, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";

interface ActivityEvent {
  type: "task" | "audit";
  id: string;
  action: string;
  description: string;
  userId?: string;
  createdAt: string;
}

interface ActiveTask {
  id: string;
  repositoryId: string;
  status: string;
  createdBy?: string;
  updatedAt: string;
}

export default function ActivityPage() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [activeTasks, setActiveTasks] = useState<ActiveTask[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const json = await api.get<any>("/activity");
      const data = json.data ?? json;
      setEvents(data.events ?? []);
      setActiveTasks(data.activeTasks ?? []);
    } finally {
      setLoading(false);
    }
  }

  const statusIcon = (status: string) => {
    switch (status) {
      case "success": return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "failed": return <XCircle className="h-4 w-4 text-red-500" />;
      case "running": case "preparing": return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
      default: return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Activity className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Actividad</h1>
        {activeTasks.length > 0 && (
          <Badge variant="default">{activeTasks.length} tareas activas</Badge>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Tareas activas</CardTitle>
            </CardHeader>
            <CardContent>
              {activeTasks.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay tareas en ejecución</p>
              ) : (
                <div className="space-y-2">
                  {activeTasks.map((t) => (
                    <div key={t.id} className="flex items-center gap-3 text-sm">
                      {statusIcon(t.status)}
                      <span className="flex-1 truncate">{t.id.slice(0, 8)}...</span>
                      <Badge variant="outline">{t.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Historial</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {events.map((e) => (
                  <div key={`${e.type}-${e.id}`} className="flex items-start gap-3 text-sm border-b pb-3 last:border-0">
                    {e.type === "task" ? statusIcon(e.action.replace("task.", "")) : <Activity className="h-4 w-4 text-muted-foreground mt-0.5" />}
                    <div className="flex-1 min-w-0">
                      <p>{e.description}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(e.createdAt).toLocaleString("es-AR")}
                      </p>
                    </div>
                    {e.userId && (
                      <Badge variant="secondary" className="shrink-0">
                        <User className="mr-1 h-3 w-3" />
                        {e.userId.slice(0, 6)}
                      </Badge>
                    )}
                  </div>
                ))}
                {events.length === 0 && (
                  <p className="text-sm text-muted-foreground">No hay actividad reciente</p>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
