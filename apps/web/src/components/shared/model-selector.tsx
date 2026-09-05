'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronsUpDown, RefreshCw, Cpu, Zap, Server } from 'lucide-react';
import { api } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface ModelInfo {
  id: string;
  name: string;
  contextLength?: number;
  pricing?: { prompt: string; completion: string };
}

interface ProviderKey {
  id: string;
  key: string;
  label: string;
  provider: string;
  hasValue: boolean;
}

interface ModelSelectorProps {
  value: string;
  onChange: (model: string) => void;
  provider?: string;
  onProviderChange?: (provider: string) => void;
  label?: string;
  className?: string;
}

const PROVIDER_LABELS: Record<string, string> = {
  openrouter: 'OpenRouter',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google',
  mistral: 'Mistral',
  groq: 'Groq',
  deepseek: 'DeepSeek',
};

function modelDisplay(m: ModelInfo) {
  const parts = m.id.split('/');
  const prov = parts.length > 1 ? parts[0] : null;
  const name = parts.length > 1 ? parts.slice(1).join('/') : m.id;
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
  provider,
  onProviderChange,
  label,
  className,
}: ModelSelectorProps) {
  const [modelOpen, setModelOpen] = useState(false);
  const [providerOpen, setProviderOpen] = useState(false);

  const { data: keys } = useQuery({
    queryKey: ['providers', 'keys'],
    queryFn: () => api.get<ProviderKey[]>('/providers/keys'),
    staleTime: 1000 * 60 * 5,
  });

  const availableProviders = useMemo(() => {
    if (!keys) return [];
    const withKey = keys.filter((k) => k.hasValue);
    const unique = [...new Set(withKey.map((k) => k.provider))];
    return unique.map((p) => ({ id: p, label: PROVIDER_LABELS[p] ?? p }));
  }, [keys]);

  const effectiveProvider =
    provider || (availableProviders.length === 1 ? (availableProviders[0]?.id ?? '') : '');

  // Si hay un solo proveedor configurado, propagarlo al padre UNA sola vez
  // para que quede guardado en la tarea (sin depender del prefijo del modelo).
  const reportedProviderRef = useRef<string>('');
  useEffect(() => {
    if (availableProviders.length === 1 && onProviderChange) {
      const pid = availableProviders[0]?.id;
      if (!pid) return;
      if (reportedProviderRef.current !== pid) {
        reportedProviderRef.current = pid;
        onProviderChange(pid);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableProviders, onProviderChange]);

  const {
    data: models,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['models', 'discover', effectiveProvider],
    queryFn: async () => {
      const data = await api.get<ModelInfo[]>(
        '/providers/discover-models?provider=' + effectiveProvider,
      );
      return Array.isArray(data) ? data : [];
    },
    enabled: !!effectiveProvider,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  const selectedModel = useMemo(
    () => (Array.isArray(models) ? models.find((m) => m.id === value) : undefined),
    [models, value],
  );

  const selectedProvider = availableProviders.find((p) => p.id === provider);

  const grouped = useMemo(() => {
    if (!Array.isArray(models)) return [];
    const map = new Map<string, ModelInfo[]>();
    for (const m of models) {
      const d = modelDisplay(m);
      const group = d.prov ?? 'unknown';
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(m);
    }
    return [...map.entries()];
  }, [models]);

  return (
    <div className={cn('space-y-3', className)}>
      {label && <Label>{label}</Label>}

      {availableProviders.length > 1 && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Proveedor</Label>
          <Popover open={providerOpen} onOpenChange={setProviderOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={providerOpen}
                className="h-9 w-full justify-between px-3 font-normal"
              >
                <span className="flex items-center gap-2">
                  <Server className="h-3.5 w-3.5 text-muted-foreground" />
                  {effectiveProvider ? (
                    <span>
                      {availableProviders.find((p) => p.id === effectiveProvider)?.label ??
                        effectiveProvider}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Seleccionar proveedor...</span>
                  )}
                </span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-[--radix-popover-trigger-width] p-0"
              align="start"
              onWheel={(e) => e.stopPropagation()}
            >
              <Command>
                <CommandList>
                  {availableProviders.map((p) => (
                    <CommandItem
                      key={p.id}
                      value={p.id}
                      onSelect={() => {
                        onProviderChange?.(p.id);
                        setProviderOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          'mr-2 h-4 w-4',
                          effectiveProvider === p.id ? 'opacity-100' : 'opacity-0',
                        )}
                      />
                      {p.label}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Modelo</Label>
        {!effectiveProvider && availableProviders.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">
            No hay proveedores configurados. Agregá una API key en Ajustes.
          </p>
        ) : !effectiveProvider ? (
          <p className="text-xs text-muted-foreground py-2">Seleccioná un proveedor primero.</p>
        ) : isLoading ? (
          <Skeleton className="h-9 w-full" />
        ) : isError ? (
          <div className="flex items-center gap-2 text-sm text-destructive">
            <span className="truncate text-xs">Error al cargar modelos</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              onClick={() => refetch()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <Popover open={modelOpen} onOpenChange={setModelOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={modelOpen}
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
            <PopoverContent
              className="w-[340px] p-0"
              align="start"
              onWheel={(e) => e.stopPropagation()}
            >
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
                              setModelOpen(false);
                            }}
                          >
                            <div className="flex flex-1 items-center justify-between gap-2 min-w-0">
                              <span className="truncate text-sm">{d.name}</span>
                              <span className="flex items-center gap-1 shrink-0">
                                {ctx && (
                                  <span className="text-[10px] text-muted-foreground tabular-nums">
                                    {ctx >= 1000 ? Math.round(ctx / 1000) + 'k' : ctx}
                                  </span>
                                )}
                                {m.pricing && <Zap className="h-3 w-3 text-amber-500" />}
                              </span>
                            </div>
                            {selected && <Check className="h-4 w-4 shrink-0 text-primary" />}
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
    </div>
  );
}
