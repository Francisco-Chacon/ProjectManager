"use client";

import { CheckCircle, XCircle, Loader2, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  { key: "queued", label: "En cola" },
  { key: "preparing", label: "Preparando" },
  { key: "running", label: "Ejecutando" },
  { key: "validating", label: "Validando" },
  { key: "delivering", label: "Entregando" },
  { key: "success", label: "Completado" },
] as const;

interface TaskProgressProps {
  status: string;
  durationPerStep?: Record<string, number>;
}

export function TaskProgress({ status, durationPerStep }: TaskProgressProps) {
  const inProgressSteps = ["queued", "preparing", "running", "validating", "delivering"];
  const isInProgress = inProgressSteps.includes(status);
  const isFailed = status === "failed";
  const isSuccess = status === "success";
  const isCancelled = status === "cancelled";

  const stepIndex = STEPS.findIndex((s) => s.key === status);
  const activeStepIndex = isSuccess
    ? STEPS.length - 1
    : isFailed
      ? STEPS.length - 1
      : isCancelled
        ? 0
        : Math.max(stepIndex, 0);
  const completedSteps = isSuccess
    ? STEPS.length
    : isFailed
      ? STEPS.length - 1
      : isCancelled
        ? 0
        : Math.max(stepIndex, 0);
  const ariaValueNow = isFailed || isCancelled ? 0 : completedSteps;

  const formatDuration = (ms?: number) => {
    if (ms === undefined) return null;
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
  };

  return (
    <div className="relative" role="progressbar" aria-label="Progreso de la tarea" aria-valuenow={ariaValueNow} aria-valuemin={0} aria-valuemax={STEPS.length}>
      <div className="absolute left-[15px] top-2 bottom-2 w-px bg-border" aria-hidden="true" />

      <div className="space-y-4">
        {STEPS.map((step, index) => {
          const isCompleted = index < completedSteps;
          const isCurrent = isInProgress && index === activeStepIndex;
          const isError = isFailed && !isCancelled && index === activeStepIndex;
          const isPending = !isCompleted && !isCurrent && !isError;

          return (
            <div key={step.key} className="relative flex items-start gap-4 pl-2">
              <div
                className={cn(
                  "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2",
                  isCompleted && "border-green-500 bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400",
                  isCurrent && !isError && "border-primary bg-primary/10 text-primary",
                  isError && "border-red-500 bg-red-50 text-red-500 dark:bg-red-950 dark:text-red-400",
                  isPending && !isError && "border-muted-foreground/30 text-muted-foreground/50"
                )}
              >
                {isCompleted && <CheckCircle className="h-5 w-5" />}
                {isCurrent && !isError && (
                  <Loader2 className="h-5 w-5 animate-spin" />
                )}
                {isError && <XCircle className="h-5 w-5" />}
                {isPending && !isError && <Circle className="h-4 w-4" />}
              </div>

              <div className="flex-1 pt-1">
                <p
                  className={cn(
                    "text-sm font-medium",
                    isCompleted && "text-green-700 dark:text-green-300",
                    isCurrent && "text-primary",
                    isError && "text-red-600 dark:text-red-400",
                    isPending && "text-muted-foreground/50"
                  )}
                >
                  {step.label}
                  {isError && " — Falló"}
                </p>
                {durationPerStep?.[step.key] !== undefined && (
                  <p className="text-xs text-muted-foreground">
                    {formatDuration(durationPerStep[step.key])}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {isCancelled && (
          <div className="relative flex items-start gap-4 pl-2">
            <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-yellow-500 bg-yellow-50 text-yellow-600 dark:bg-yellow-950 dark:text-yellow-400">
              <XCircle className="h-5 w-5" />
            </div>
            <div className="flex-1 pt-1">
              <p className="text-sm font-medium text-yellow-600 dark:text-yellow-400">
                Cancelado
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
