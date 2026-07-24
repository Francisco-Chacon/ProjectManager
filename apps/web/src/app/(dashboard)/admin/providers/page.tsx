"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable, type Column } from "@/components/shared/data-table";
import { SearchInput } from "@/components/shared/search-input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  Plus, Trash2, Pencil, Eye, EyeOff, Key, MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useProviders, useCreateProvider, useUpdateProvider, useDeleteProvider,
  type Provider,
} from "@/hooks/admin/use-providers";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const providerSchema = z.object({
  name: z.string().min(1, "Requerido"),
  apiKey: z.string().optional(),
  baseUrl: z.string().optional(),
});

type ProviderForm = z.infer<typeof providerSchema>;

export default function AdminProvidersPage() {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [showCreate, setShowCreate] = useState(false);
  const [editProvider, setEditProvider] = useState<Provider | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Provider | null>(null);
  const [showApiKey, setShowApiKey] = useState<Record<string, boolean>>({});

  const { data, isLoading, isError, refetch } = useProviders({ search });
  const createProvider = useCreateProvider();
  const updateProvider = useUpdateProvider();
  const deleteProvider = useDeleteProvider();

  const form = useForm<ProviderForm>({ resolver: zodResolver(providerSchema), defaultValues: { name: "", apiKey: "", baseUrl: "" } });
  const editForm = useForm<ProviderForm>({ resolver: zodResolver(providerSchema) });

  const providers = data ?? [];

  const handleSort = (key: string) => {
    if (sortKey === key) { setSortDir(sortDir === "asc" ? "desc" : "asc"); } else { setSortKey(key); setSortDir("asc"); }
  };

  const maskKey = (key: string) => "••••••••" + key.slice(-4);

  const columns: Column<Provider>[] = [
    {
      key: "name", header: "Proveedor", sortable: true,
      render: (p) => (
        <div>
          <p className="font-medium">{p.name}</p>
          <p className="text-xs text-muted-foreground font-mono">{p.baseUrl || "-"}</p>
        </div>
      ),
    },
    {
      key: "apiKey", header: "API Key",
      render: (p) => (
        <div className="flex items-center gap-1">
          <Key className="h-3 w-3" />
          <span className="text-xs font-mono">
            {p.apiKey ? maskKey(p.apiKey.slice(-16) || p.apiKey) : "No configurada"}
          </span>
        </div>
      ),
    },
    {
      key: "status", header: "Estado", sortable: true,
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: "actions", header: "", className: "w-10",
      render: (p) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Acciones"><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => { editForm.reset({ name: p.name, baseUrl: p.baseUrl, apiKey: "" }); setEditProvider(p); }}>
              <Pencil className="mr-2 h-4 w-4" />Editar
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(p)}>
              <Trash2 className="mr-2 h-4 w-4" />Eliminar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Proveedores</h1>
          <p className="text-sm text-muted-foreground">Gestionar proveedores de servicios externos</p>
        </div>
        <Button onClick={() => { form.reset({ name: "", apiKey: "", baseUrl: "" }); setShowCreate(true); }}>
          <Plus className="mr-2 h-4 w-4" />Agregar proveedor
        </Button>
      </div>

      <SearchInput placeholder="Buscar proveedores..." value={search} onChange={setSearch} className="w-full sm:max-w-sm pl-9" />

      <Card>
        <CardHeader><CardTitle>Todos los proveedores ({providers.length})</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            columns={columns} data={providers}
            isLoading={isLoading} isError={isError} onRetry={() => refetch()}
            emptyMessage="No se encontraron proveedores"
            sortKey={sortKey} sortDir={sortDir} onSort={handleSort}
            cardRenderer={(p) => (
              <Card className="hover:bg-accent/50 transition-colors">
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{p.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{p.baseUrl || "-"}</p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <Key className="inline h-3 w-3 mr-1" />
                    {p.apiKey ? "API key configurada" : "Sin API key"}
                  </p>
                </CardContent>
              </Card>
            )}
          />
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Agregar proveedor</DialogTitle>
            <DialogDescription>Configurar un nuevo proveedor externo</DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(async (d) => { await createProvider.mutateAsync(d); setShowCreate(false); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prov-name">Nombre</Label>
              <Input id="prov-name" {...form.register("name")} placeholder="OpenRouter" />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-baseurl">Base URL</Label>
              <Input id="prov-baseurl" {...form.register("baseUrl")} placeholder="https://api.openrouter.ai/v1" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-key">API Key</Label>
              <div className="relative">
                <Input
                  id="prov-key"
                  type={showApiKey["create"] ? "text" : "password"}
                  {...form.register("apiKey")}
                  placeholder="sk-..."
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-9 w-9"
                  onClick={() => setShowApiKey((prev) => ({ ...prev, create: !prev["create"] }))}
                  aria-label={showApiKey["create"] ? "Ocultar API key" : "Mostrar API key"}
                >
                  {showApiKey["create"] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)} disabled={createProvider.isPending}>Cancelar</Button>
              <Button type="submit" disabled={createProvider.isPending}>{createProvider.isPending ? "Creando..." : "Crear"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editProvider} onOpenChange={(v) => { if (!v) setEditProvider(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar proveedor</DialogTitle>
            <DialogDescription>{editProvider?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(async (d) => { if (!editProvider) return; await updateProvider.mutateAsync({ id: editProvider.id, ...d }); setEditProvider(null); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-prov-name">Nombre</Label>
              <Input id="edit-prov-name" {...editForm.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-prov-baseurl">Base URL</Label>
              <Input id="edit-prov-baseurl" {...editForm.register("baseUrl")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-prov-key">API Key (dejar vacío para no cambiar)</Label>
              <div className="relative">
                <Input
                  id="edit-prov-key"
                  type={showApiKey["edit"] ? "text" : "password"}
                  {...editForm.register("apiKey")}
                  placeholder="Dejar vacío para mantener la actual"
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-9 w-9"
                  onClick={() => setShowApiKey((prev) => ({ ...prev, edit: !prev["edit"] }))}
                  aria-label={showApiKey["edit"] ? "Ocultar API key" : "Mostrar API key"}
                >
                  {showApiKey["edit"] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditProvider(null)} disabled={updateProvider.isPending}>Cancelar</Button>
              <Button type="submit" disabled={updateProvider.isPending}>{updateProvider.isPending ? "Guardando..." : "Guardar"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}
        title="Eliminar proveedor"
        description={`¿Eliminar ${deleteTarget?.name}? Los modelos asociados también se eliminarán.`}
        variant="destructive" confirmLabel="Eliminar"
        onConfirm={async () => { if (!deleteTarget) return; await deleteProvider.mutateAsync(deleteTarget.id); setDeleteTarget(null); }}
        loading={deleteProvider.isPending}
      />
    </div>
  );
}
