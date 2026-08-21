"use client";

import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const safePage = Math.min(page, totalPages);
  const from = (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, totalItems);

  const pages: number[] = [];
  const window = 5;
  const start = Math.max(1, safePage - Math.floor(window / 2));
  const end = Math.min(totalPages, start + window - 1);
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <div className="flex items-center justify-between pt-4">
      <p className="text-xs text-muted-foreground">
        Mostrando {from}-{to} de {totalItems}
      </p>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        {start > 1 && (
          <Button variant="outline" size="icon" className="h-8 w-8 text-xs" onClick={() => onPageChange(1)}>
            1
          </Button>
        )}
        {start > 2 && <span className="px-1 text-xs text-muted-foreground">...</span>}
        {pages.map((p) => (
          <Button
            key={p}
            variant={p === safePage ? "default" : "outline"}
            size="icon"
            className="h-8 w-8 text-xs"
            onClick={() => onPageChange(p)}
          >
            {p}
          </Button>
        ))}
        {end < totalPages - 1 && <span className="px-1 text-xs text-muted-foreground">...</span>}
        {end < totalPages && (
          <Button variant="outline" size="icon" className="h-8 w-8 text-xs" onClick={() => onPageChange(totalPages)}>
            {totalPages}
          </Button>
        )}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
