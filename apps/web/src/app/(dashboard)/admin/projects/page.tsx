"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { DataTable, type Column } from "@/components/shared/data-table";
import { SearchInput } from "@/components/shared/search-input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  Plus, Trash2, Pencil, MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useProjects, useCreateProject, useUpdateProject, useDeleteProject, type Project,
} from "@/hooks/admin/use-projects";
import { useOrganizations } from "@/hooks/admin/use-organizations";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const projectSchema = z.object({
  name: z.string().min(1, "Requerido"),
  slug: z.string().min(1, "Requerido").regex(/^[a-z0-9-]+$/, "Solo minúsculas, números y guiones"),
  organizationId: z.string().min(1, "Seleccioná una organización"),
  description: z.string().optional(),
});

type ProjectForm = z.infer<typeof projectSchema>;

export default function ProjectsPage() {
  const [search, setSearch] = useState("");
  const [orgFilter, setOrgFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [showCreate, setShowCreate] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  const { data, isLoading, isError, refetch } = useProjects({ search, organizationId: orgFilter !== "all" ? orgFilter : undefined, page });
  const { data: orgData } = useOrganizations();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();

  const form = useForm<ProjectForm>({ resolver: zodResolver(projectSchema), defaultValues: { name: "", slug: "", organizationId: "", description: "" } });
  const editForm = useForm<ProjectForm>({ resolver: zodResolver(projectSchema) });

  const orgs = orgData?.data ?? [];

  const handleSort = (key: string) => {
    if (sortKey === key) { setSortDir(sortDir === "asc" ? "desc" : "asc"); } else { setSortKey(key); setSortDir("asc"); }
  };

  const columns: Column<Project>[] = [
    {
      key: "name", header: "Proyecto", sortable: true,
      render: (p) => (
        <div>
          <p className="font-medium">{p.name}</p>
          <p className="text-xs text-muted-foreground">{p.slug}</p>
        </div>
      ),
    },
    {
      key: "description", header: "Descripción",
      render: (p) => <span className="text-xs text-muted-foreground truncate max-w-[200px]">{p.description ?? "-"}</span>,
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
            <DropdownMenuItem onClick={() => { editForm.reset({ name: p.name, slug: p.slug, organizationId: p.organizationId, description: p.description }); setEditProject(p); }}>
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
          <h1 className="text-2xl font-bold tracking-tight">Proyectos</h1>
          <p className="text-sm text-muted-foreground">Gestión de proyectos</p>
        </div>
        <Button onClick={() => { form.reset({ name: "", slug: "", organizationId: "", description: "" }); setShowCreate(true); }}>
          <Plus className="mr-2 h-4 w-4" />Nuevo proyecto
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput placeholder="Buscar proyectos..." value={search} onChange={setSearch} className="w-full sm:max-w-sm pl-9" />
        <Select value={orgFilter} onValueChange={setOrgFilter}>
          <SelectTrigger className="w-[200px]" aria-label="Filtrar por organización"><SelectValue placeholder="Todas las organizaciones" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las organizaciones</SelectItem>
            {orgs.map((o) => (<SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader><CardTitle>Todos los proyectos</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            columns={columns} data={data?.data ?? []}
            isLoading={isLoading} isError={isError} onRetry={() => refetch()}
            emptyMessage="No se encontraron proyectos"
            sortKey={sortKey} sortDir={sortDir} onSort={handleSort}
            page={page} totalPages={data?.totalPages ?? 1} onPageChange={setPage}
            cardRenderer={(p) => (
              <Card className="hover:bg-accent/50 transition-colors">
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.slug}</p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  {p.description && (
                    <p className="text-xs text-muted-foreground truncate">{p.description}</p>
                  )}
                </CardContent>
              </Card>
            )}
          />
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Crear proyecto</DialogTitle>
            <DialogDescription>Registrar un nuevo proyecto</DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(async (d) => { await createProject.mutateAsync(d); setShowCreate(false); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="proj-name">Nombre</Label>
              <Input id="proj-name" {...form.register("name")} />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="proj-slug">Slug</Label>
              <Input id="proj-slug" {...form.register("slug")} placeholder="mi-proyecto" />
              {form.formState.errors.slug && <p className="text-xs text-destructive">{form.formState.errors.slug.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="proj-org">Organización</Label>
              <Select onValueChange={(v) => form.setValue("organizationId", v)} value={form.watch("organizationId")}>
                <SelectTrigger id="proj-org" aria-label="Organización"><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                <SelectContent>{orgs.map((o) => (<SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>))}</SelectContent>
              </Select>
              {form.formState.errors.organizationId && <p className="text-xs text-destructive">{form.formState.errors.organizationId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="proj-desc">Descripción</Label>
              <Textarea id="proj-desc" {...form.register("description")} rows={3} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)} disabled={createProject.isPending}>Cancelar</Button>
              <Button type="submit" disabled={createProject.isPending}>{createProject.isPending ? "Creando..." : "Crear"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editProject} onOpenChange={(v) => { if (!v) setEditProject(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar proyecto</DialogTitle>
            <DialogDescription>{editProject?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(async (d) => { if (!editProject) return; await updateProject.mutateAsync({ id: editProject.id, ...d }); setEditProject(null); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-proj-name">Nombre</Label>
              <Input id="edit-proj-name" {...editForm.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-proj-slug">Slug</Label>
              <Input id="edit-proj-slug" {...editForm.register("slug")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-proj-desc">Descripción</Label>
              <Textarea id="edit-proj-desc" {...editForm.register("description")} rows={3} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditProject(null)} disabled={updateProject.isPending}>Cancelar</Button>
              <Button type="submit" disabled={updateProject.isPending}>{updateProject.isPending ? "Guardando..." : "Guardar"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}
        title="Eliminar proyecto"
        description={`¿Eliminar ${deleteTarget?.name}? Esta acción es irreversible.`}
        variant="destructive" confirmLabel="Eliminar"
        onConfirm={async () => { if (!deleteTarget) return; await deleteProject.mutateAsync(deleteTarget.id); setDeleteTarget(null); }}
        loading={deleteProject.isPending}
      />
    </div>
  );
}
