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
import {
  Plus, Trash2, Pencil, MoreHorizontal, ExternalLink,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useComponents, useCreateComponent, useUpdateComponent, useDeleteComponent,
  type ComponentItem,
} from "@/hooks/admin/use-components";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const componentSchema = z.object({
  name: z.string().min(1, "Requerido"),
  repositoryUrl: z.string().min(1, "Requerido"),
  versionOrCommit: z.string().min(1, "Requerido"),
  license: z.string().optional(),
});

type ComponentForm = z.infer<typeof componentSchema>;

export default function ComponentsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [showCreate, setShowCreate] = useState(false);
  const [editComp, setEditComp] = useState<ComponentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ComponentItem | null>(null);

  const { data, isLoading, isError, refetch } = useComponents({ search, page });
  const createComponent = useCreateComponent();
  const updateComponent = useUpdateComponent();
  const deleteComponent = useDeleteComponent();

  const form = useForm<ComponentForm>({ resolver: zodResolver(componentSchema), defaultValues: { name: "", repositoryUrl: "", versionOrCommit: "0.1.0", license: "" } });
  const editForm = useForm<ComponentForm>({ resolver: zodResolver(componentSchema) });

  const handleSort = (key: string) => {
    if (sortKey === key) { setSortDir(sortDir === "asc" ? "desc" : "asc"); } else { setSortKey(key); setSortDir("asc"); }
  };

  const columns: Column<ComponentItem>[] = [
    {
      key: "name", header: "Componente", sortable: true,
      render: (c) => (
        <div>
          <p className="font-medium font-mono text-sm">{c.name}</p>
        </div>
      ),
    },
    {
      key: "repositoryUrl", header: "Repositorio",
      render: (c) => (
        <a
          href={c.repositoryUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-primary hover:underline inline-flex items-center gap-1"
        >
          {c.repositoryUrl.replace(/^https?:\/\//, "").substring(0, 30)}...
          <ExternalLink className="h-3 w-3" />
        </a>
      ),
    },
    {
      key: "versionOrCommit", header: "Versión / Commit",
      render: (c) => <span className="font-mono text-xs">{c.versionOrCommit}</span>,
    },
    {
      key: "license", header: "Licencia",
      render: (c) => <span className="text-xs">{c.license || "-"}</span>,
    },
    {
      key: "actions", header: "", className: "w-10",
      render: (c) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Acciones"><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => { editForm.reset({ name: c.name, repositoryUrl: c.repositoryUrl, versionOrCommit: c.versionOrCommit, license: c.license }); setEditComp(c); }}>
              <Pencil className="mr-2 h-4 w-4" />Editar
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(c)}>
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
          <h1 className="text-2xl font-bold tracking-tight">Componentes</h1>
          <p className="text-sm text-muted-foreground">Registro de componentes del sistema</p>
        </div>
        <Button onClick={() => { form.reset({ name: "", repositoryUrl: "", versionOrCommit: "0.1.0", license: "" }); setShowCreate(true); }}>
          <Plus className="mr-2 h-4 w-4" />Nuevo componente
        </Button>
      </div>

      <SearchInput placeholder="Buscar componentes..." value={search} onChange={setSearch} className="w-full sm:max-w-sm pl-9" />

      <Card>
        <CardHeader><CardTitle>Todos los componentes</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            columns={columns} data={data?.data ?? []}
            isLoading={isLoading} isError={isError} onRetry={() => refetch()}
            emptyMessage="No se encontraron componentes"
            sortKey={sortKey} sortDir={sortDir} onSort={handleSort}
            page={page} totalPages={data?.totalPages ?? 1} onPageChange={setPage}
            cardRenderer={(c) => (
              <Card className="hover:bg-accent/50 transition-colors">
                <CardContent className="pt-4 space-y-2">
                  <div>
                    <p className="font-medium font-mono text-sm">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.versionOrCommit}</p>
                  </div>
                  <a
                    href={c.repositoryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                  >
                    <ExternalLink className="h-3 w-3" />
                    {c.repositoryUrl.replace(/^https?:\/\//, "").substring(0, 40)}...
                  </a>
                  <p className="text-xs text-muted-foreground">
                    Licencia: {c.license || "-"}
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
            <DialogTitle>Crear componente</DialogTitle>
            <DialogDescription>Registrar un nuevo componente en el sistema</DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(async (d) => { await createComponent.mutateAsync(d); setShowCreate(false); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="comp-name">Nombre</Label>
              <Input id="comp-name" {...form.register("name")} />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="comp-repo">URL del repositorio</Label>
              <Input id="comp-repo" {...form.register("repositoryUrl")} placeholder="https://github.com/org/repo" />
              {form.formState.errors.repositoryUrl && <p className="text-xs text-destructive">{form.formState.errors.repositoryUrl.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="comp-version">Versión o commit</Label>
              <Input id="comp-version" {...form.register("versionOrCommit")} placeholder="0.1.0 o abc1234" />
              {form.formState.errors.versionOrCommit && <p className="text-xs text-destructive">{form.formState.errors.versionOrCommit.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="comp-license">Licencia</Label>
              <Input id="comp-license" {...form.register("license")} placeholder="MIT, Apache-2.0, etc." />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)} disabled={createComponent.isPending}>Cancelar</Button>
              <Button type="submit" disabled={createComponent.isPending}>{createComponent.isPending ? "Creando..." : "Crear"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editComp} onOpenChange={(v) => { if (!v) setEditComp(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar componente</DialogTitle>
            <DialogDescription>{editComp?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(async (d) => { if (!editComp) return; await updateComponent.mutateAsync({ id: editComp.id, ...d }); setEditComp(null); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-comp-name">Nombre</Label>
              <Input id="edit-comp-name" {...editForm.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-comp-repo">URL del repositorio</Label>
              <Input id="edit-comp-repo" {...editForm.register("repositoryUrl")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-comp-version">Versión o commit</Label>
              <Input id="edit-comp-version" {...editForm.register("versionOrCommit")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-comp-license">Licencia</Label>
              <Input id="edit-comp-license" {...editForm.register("license")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditComp(null)} disabled={updateComponent.isPending}>Cancelar</Button>
              <Button type="submit" disabled={updateComponent.isPending}>{updateComponent.isPending ? "Guardando..." : "Guardar"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}
        title="Eliminar componente"
        description={`¿Eliminar ${deleteTarget?.name}? Esta acción es irreversible.`}
        variant="destructive" confirmLabel="Eliminar"
        onConfirm={async () => { if (!deleteTarget) return; await deleteComponent.mutateAsync(deleteTarget.id); setDeleteTarget(null); }}
        loading={deleteComponent.isPending}
      />
    </div>
  );
}
