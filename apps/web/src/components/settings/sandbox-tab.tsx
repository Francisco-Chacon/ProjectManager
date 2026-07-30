"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { useSettings, useUpdateSettings } from "@/hooks/use-settings";

const sandboxSchema = z.object({
  cpuLimit: z.string().optional(),
  memoryLimitMb: z.string().optional(),
  diskLimitMb: z.string().optional(),
  processLimit: z.string().optional(),
  timeoutSeconds: z.string().optional(),
  maxFiles: z.string().optional(),
  maxLines: z.string().optional(),
  networkAllowlist: z.string().optional(),
});

type SandboxForm = z.infer<typeof sandboxSchema>;

const FIELD_MAP: Record<keyof SandboxForm, string> = {
  cpuLimit: "cpu_limit",
  memoryLimitMb: "memory_limit_mb",
  diskLimitMb: "disk_limit_mb",
  processLimit: "process_limit",
  timeoutSeconds: "timeout_seconds",
  maxFiles: "max_files",
  maxLines: "max_lines",
  networkAllowlist: "network_allowlist",
};

const DEFAULTS: SandboxForm = {
  cpuLimit: "2",
  memoryLimitMb: "2048",
  diskLimitMb: "4096",
  processLimit: "50",
  timeoutSeconds: "600",
  maxFiles: "1000",
  maxLines: "50000",
  networkAllowlist: "npmjs.org,registry.npmjs.org,github.com,api.github.com",
};

export function SandboxTab() {
  const { data, isLoading } = useSettings("sandbox");
  const updateSettings = useUpdateSettings();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SandboxForm>({
    resolver: zodResolver(sandboxSchema),
    defaultValues: DEFAULTS,
  });

  useEffect(() => {
    if (data?.values) {
      const v = data.values;
      reset({
        cpuLimit: v["cpu_limit"] ?? DEFAULTS.cpuLimit,
        memoryLimitMb: v["memory_limit_mb"] ?? DEFAULTS.memoryLimitMb,
        diskLimitMb: v["disk_limit_mb"] ?? DEFAULTS.diskLimitMb,
        processLimit: v["process_limit"] ?? DEFAULTS.processLimit,
        timeoutSeconds: v["timeout_seconds"] ?? DEFAULTS.timeoutSeconds,
        maxFiles: v["max_files"] ?? DEFAULTS.maxFiles,
        maxLines: v["max_lines"] ?? DEFAULTS.maxLines,
        networkAllowlist: v["network_allowlist"] ?? DEFAULTS.networkAllowlist,
      });
    }
  }, [data, reset]);

  const onSubmit = async (formValues: SandboxForm) => {
    const payload: Record<string, string> = {};
    for (const [field, envKey] of Object.entries(FIELD_MAP) as [string, string][]) {
      const val = formValues[field as keyof SandboxForm];
      if (val !== undefined) payload[envKey] = val;
    }

    try {
      await updateSettings.mutateAsync({ group: "sandbox", values: payload });
      toast({ title: "Configuración del sandbox guardada" });
      reset(formValues);
    } catch (err) {
      toast({
        title: "Error al guardar",
        description: err instanceof Error ? err.message : "No se pudo guardar.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Sandbox</CardTitle>
          <CardDescription>Límites de ejecución para agentes</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sandbox</CardTitle>
        <CardDescription>
          Límites de recursos para los agentes de ejecución. Estos valores controlan cuánto puede
          consumir una tarea antes de ser detenida automáticamente.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="cpu-limit">CPU cores máximos</Label>
            <Input id="cpu-limit" type="number" step="0.5" {...register("cpuLimit")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="process-limit">Procesos máximos</Label>
            <Input id="process-limit" type="number" {...register("processLimit")} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="memory-limit">Memoria máxima (MB)</Label>
            <Input id="memory-limit" type="number" {...register("memoryLimitMb")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="disk-limit">Disco máximo (MB)</Label>
            <Input id="disk-limit" type="number" {...register("diskLimitMb")} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="timeout">Timeout máximo (segundos)</Label>
            <Input id="timeout" type="number" {...register("timeoutSeconds")} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="max-files">Archivos máximos modificados</Label>
            <Input id="max-files" type="number" {...register("maxFiles")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="max-lines">Líneas máximas modificadas</Label>
            <Input id="max-lines" type="number" {...register("maxLines")} />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="network-allowlist">Destinos de red permitidos</Label>
          <Input
            id="network-allowlist"
            type="text"
            {...register("networkAllowlist")}
            placeholder="npmjs.org,registry.npmjs.org,github.com,api.github.com"
          />
          <p className="text-xs text-muted-foreground">
            Dominios separados por coma. El sandbox solo podrá conectarse a estos destinos.
          </p>
        </div>

        <Button
          onClick={handleSubmit(onSubmit)}
          disabled={updateSettings.isPending || isSubmitting}
          className="w-full"
        >
          {updateSettings.isPending || isSubmitting ? "Guardando..." : "Guardar configuración"}
        </Button>
      </CardContent>
    </Card>
  );
}
