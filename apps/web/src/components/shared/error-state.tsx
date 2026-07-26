"use client";

import { Button } from "@/components/ui/button";
import { RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ElementType } from "react";

interface ErrorStateProps {
  icon?: ElementType;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  icon: Icon,
  message = "Error al cargar los datos",
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div role="alert" className={cn("flex flex-col items-center gap-3 py-12 text-center", className)}>
      {Icon ? (
        <Icon className="h-12 w-12 text-muted-foreground/50" />
      ) : (
        <RotateCw className="h-12 w-12 text-muted-foreground/50" />
      )}
      <p className="text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCw className="mr-2 h-4 w-4" />
          Reintentar
        </Button>
      )}
    </div>
  );
}
