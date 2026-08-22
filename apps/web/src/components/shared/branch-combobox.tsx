"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Check, ChevronsUpDown, Search, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";

interface BranchComboboxProps {
  branches: string[];
  value: string;
  onChange: (value: string) => void;
  isLoading?: boolean;
  placeholder?: string;
  allowCreate?: boolean;
  className?: string;
}

export function BranchCombobox({
  branches,
  value,
  onChange,
  isLoading,
  placeholder = "Seleccionar rama",
  allowCreate = true,
  className,
}: BranchComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(null);

  const handleSearch = useCallback((val: string) => {
    setSearch(val);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setDebouncedSearch(val), 200);
  }, []);

  useEffect(() => {
    if (open) {
      setSearch("");
      setDebouncedSearch("");
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const filtered = branches.filter((b) =>
    b.toLowerCase().includes(debouncedSearch.toLowerCase())
  );

  const showCreate = allowCreate && debouncedSearch && !branches.some((b) => b === debouncedSearch);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-between font-mono text-xs h-8", className)}
        >
          {isLoading ? (
            <Skeleton className="h-3 w-24" />
          ) : value ? (
            <span className="truncate">{value}</span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="ml-2 h-3 w-3 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <div className="flex items-center border-b px-3">
          <Search className="mr-2 h-3.5 w-3.5 shrink-0 opacity-50" />
          <input
            ref={inputRef}
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Buscar o escribir nueva rama..."
            className="flex h-8 w-full rounded-md bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="max-h-48 overflow-y-auto p-1" onWheel={(e) => e.stopPropagation()}>
          {filtered.length > 0 && (
            <div>
              {filtered.map((branch) => (
                <div
                  key={branch}
                  className={cn(
                    "relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-xs font-mono hover:bg-accent hover:text-accent-foreground",
                    value === branch && "bg-accent text-accent-foreground"
                  )}
                  onClick={() => { onChange(branch); setOpen(false); }}
                >
                  <Check className={cn("mr-2 h-3 w-3", value === branch ? "opacity-100" : "opacity-0")} />
                  {branch}
                </div>
              ))}
            </div>
          )}
          {showCreate && (
            <div
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-xs font-mono hover:bg-accent hover:text-accent-foreground text-primary"
              onClick={() => { onChange(debouncedSearch); setOpen(false); }}
            >
              <Plus className="mr-2 h-3 w-3" />
              Crear rama "{debouncedSearch}"
            </div>
          )}
          {!showCreate && filtered.length === 0 && (
            <p className="py-2 text-center text-xs text-muted-foreground">
              {branches.length === 0 ? "No hay ramas disponibles" : "Sin resultados"}
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
