"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDebounce } from "@/hooks/use-debounce";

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
}

function modelDisplay(m: ModelInfo) {
  const parts = m.id.split("/");
  const prov = parts.length > 1 ? parts[0] : null;
  const name = parts.length > 1 ? parts.slice(1).join("/") : m.id;
  return { prov, name };
}

export function ModelSelector({ value, onChange, provider = "openrouter" }: ModelSelectorProps) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  const { data: models, isLoading, isError, refetch } = useQuery({
    queryKey: ["models", "discover", provider],
    queryFn: async () => {
      const data = await api.get<ModelInfo[]>(`/providers/discover-models?provider=${provider}`);
      return Array.isArray(data) ? data : [];
    },
    enabled: !!provider,
    staleTime: 0,
    retry: 1,
  });

  const filteredModels = useMemo(() => {
    if (!Array.isArray(models)) return [];
    if (!debouncedSearch) return models;
    const q = debouncedSearch.toLowerCase();
    return models.filter(
      (m) => m.id.toLowerCase().includes(q) || (m.name && m.name.toLowerCase().includes(q)),
    );
  }, [models, debouncedSearch]);

  if (isError) {
    return (
      <div className="space-y-2">
        <Label>Modelo</Label>
        <div className="flex items-center gap-2 text-sm text-destructive">
          Error al cargar modelos. ¿API key configurada?
          <Button variant="ghost" size="icon" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Modelo de IA</Label>
        {models && (
          <Badge variant="outline">{filteredModels.length}/{models.length}</Badge>
        )}
      </div>
      {isLoading ? (
        <Skeleton className="h-10 w-full" />
      ) : (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger>
            <SelectValue placeholder="Seleccionar modelo..." />
          </SelectTrigger>
          <SelectContent className="max-h-[300px]">
            <div className="sticky top-0 z-10 bg-popover px-2 pb-2 pt-1" onKeyDown={(e) => e.stopPropagation()}>
              <div className="relative">
                <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar modelo..."
                  className="h-8 pl-8 text-sm"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            {filteredModels.length === 0 ? (
              <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                {debouncedSearch ? "Sin resultados" : "Cargando..."}
              </div>
            ) : (
              filteredModels.map((m: ModelInfo) => {
                const d = modelDisplay(m);
                return (
                  <SelectItem key={m.id} value={m.id}>
                    <div className="flex items-center gap-2 w-full">
                      <span className="truncate">{d.name}</span>
                      {d.prov && (
                        <Badge variant="outline" className="text-[10px] shrink-0 ml-auto">{d.prov}</Badge>
                      )}
                      {m.contextLength && (
                        <Badge variant="secondary" className="text-[10px] shrink-0">
                          {Math.round(m.contextLength / 1000)}k
                        </Badge>
                      )}
                    </div>
                  </SelectItem>
                );
              })
            )}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
