"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import type { ReactNode } from "react";

export interface Column<T> {
  key: string;
  header: string;
  sortable?: boolean;
  className?: string;
  headerClassName?: string;
  render: (item: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  emptyMessage?: string;
  emptyAction?: { label: string; onClick: () => void };
  sortKey?: string;
  sortDir?: "asc" | "desc";
  onSort?: (key: string) => void;
  className?: string;
  cardRenderer?: (item: T) => ReactNode;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  idKey?: string;
}

export function DataTable<T>({
  columns,
  data,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  emptyMessage = "No hay datos disponibles",
  emptyAction,
  sortKey,
  sortDir,
  onSort,
  className,
  cardRenderer,
  page,
  totalPages = 1,
  onPageChange,
  idKey = "id",
}: DataTableProps<T>) {
  if (isLoading) {
    return (
      <div className={cn("space-y-3", className)}>
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={errorMessage}
        onRetry={onRetry}
        className={className}
      />
    );
  }

  if (!data || data.length === 0) {
    return <EmptyState title={emptyMessage} action={emptyAction} className={className} />;
  }

  return (
    <div className={className}>
      <div className="overflow-x-auto hidden md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "pb-3 font-medium text-muted-foreground whitespace-nowrap",
                    col.sortable && "cursor-pointer select-none hover:text-foreground transition-colors",
                    col.headerClassName,
                  )}
                  onClick={() => col.sortable && onSort?.(col.key)}
                  aria-label={col.sortable ? `Ordenar por ${col.header}` : undefined}
                  role={col.sortable ? "button" : undefined}
                >
                  <div className="flex items-center gap-1">
                    {col.header}
                    {col.sortable && (
                      <ChevronsUpDown
                        className={cn(
                          "h-3 w-3",
                          sortKey === col.key ? "text-foreground" : "text-muted-foreground/50",
                        )}
                      />
                    )}
                    {sortKey === col.key && (
                      <span className="text-[10px] text-muted-foreground">
                        {sortDir === "asc" ? "\u2191" : "\u2193"}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((item, idx) => (
              <tr
                key={(item as Record<string, unknown>)[idKey] as string ?? idx}
                className="border-b last:border-0 hover:bg-muted/50 transition-colors"
              >
                {columns.map((col) => (
                  <td key={col.key} className={cn("py-3", col.className)}>
                    {col.render(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {cardRenderer && (
        <div className="space-y-3 md:hidden">
          {data.map((item, idx) => (
            <div key={(item as Record<string, unknown>)[idKey] as string ?? idx}>
              {cardRenderer(item)}
            </div>
          ))}
        </div>
      )}

      {page !== undefined && totalPages > 1 && (
        <div className="flex items-center justify-between pt-4">
          <p className="text-xs text-muted-foreground">
            Página {page} de {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange?.(page - 1)}
              aria-label="Página anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => onPageChange?.(page + 1)}
              aria-label="Página siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
