"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, RefreshCw, Cpu, Zap } from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface ModelInfo {
  id: string;
  name: string;
  contextLength?: number;
  pricing?: { prompt: string; completion: string };
}

interface ModelSelectorProps {
  value: string;
  onChange: (model: string) => void;
  provider?: string;
  label?: string;
  className?: string;
}

function modelDisplay(m: ModelInfo) {
  const parts = m.id.split("/");
  const prov = parts.length > 1 ? parts[0] : null;
  const name = parts.length > 1 ? parts.slice(1).join("/") : m.id;
  return { prov, name };
}

function parseContext(m: ModelInfo): number | null {
  if (m.contextLength) return m.contextLength;
  return null;
}

function ModelBadge({ m }: { m: ModelInfo }) {
  const d = modelDisplay(m);

  return (
    <span className="flex items-center gap-1.5 overflow-hidden">
      <Cpu className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{d.name}</span>
      {d.prov && (
        <Badge variant="outline" className="text-[10px] shrink-0 px-1 py-0 leading-tight">
          {d.prov}
        </Badge>
      )}
    </span>
  );
}

export function ModelSelector({
  value,
  onChange,
  provider = "openrouter",
  label,
  className,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);

  const { data: models, isLoading, isError, refetch } = useQuery({
    queryKey: ["models", "discover", provider],
    queryFn: async () => {
      const data = await api.get<ModelInfo[]>("/providers/discover-models?provider=" + provider);
      return Array.isArray(data) ? data : [];
    },
    enabled: !!provider,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  const selectedModel = useMemo(
    () => (Array.isArray(models) ? models.find((m) => m.id === value) : undefined),
    [models, value],
  );

  const grouped = useMemo(() => {
    if (!Array.isArray(models)) return [];
    const map = new Map<string, ModelInfo[]>();
    for (const m of models) {
      const d = modelDisplay(m);
      const group = d.prov ?? "unknown";
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(m);
    }
    return [...map.entries()];
  }, [models]);

  return (
    <div className={cn("space-y-2", className)}>
      {label && <Label>{label}</Label>}

      {isLoading ? (
        <Skeleton className="h-9 w-full" />
      ) : isError ? (
        <div className="flex items-center gap-2 text-sm text-destructive">
          <span className="truncate text-xs">Error al cargar modelos</span>
          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="h-9 w-full justify-between px-3 font-normal"
            >
              {selectedModel ? (
                <ModelBadge m={selectedModel} />
              ) : (
                <span className="text-muted-foreground">Seleccionar modelo...</span>
              )}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[340px] p-0" align="start">
            <Command>
              <CommandInput placeholder="Buscar modelo..." />
              <CommandList>
                <CommandEmpty>Sin resultados</CommandEmpty>
                {grouped.map(([groupName, groupModels]) => (
                  <CommandGroup key={groupName} heading={groupName}>
                    {groupModels.map((m) => {
                      const d = modelDisplay(m);
                      const ctx = parseContext(m);
                      const selected = m.id === value;

                      return (
                        <CommandItem
                          key={m.id}
                          value={m.id}
                          onSelect={(currentValue) => {
                            onChange(currentValue);
                            setOpen(false);
                          }}
                        >
                          <div className="flex flex-1 items-center justify-between gap-2 min-w-0">
                            <span className="truncate text-sm">{d.name}</span>
                            <span className="flex items-center gap-1 shrink-0">
                              {ctx && (
                                <span className="text-[10px] text-muted-foreground tabular-nums">
                                  {ctx >= 1000 ? Math.round(ctx / 1000) + "k" : ctx}
                                </span>
                              )}
                              {m.pricing && (
                                <Zap className="h-3 w-3 text-amber-500" />
                              )}
                            </span>
                          </div>
                          {selected && (
                            <Check className="h-4 w-4 shrink-0 text-primary" />
                          )}
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                ))}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
