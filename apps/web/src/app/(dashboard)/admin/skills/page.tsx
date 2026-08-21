"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, type Column } from "@/components/shared/data-table";
import { SearchInput } from "@/components/shared/search-input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  Plus, Trash2, Pencil, CheckCircle2, Archive, Ban, MoreHorizontal, Download,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useSkills, useCreateSkill, useUpdateSkill, useUpdateSkillStatus, useDeleteSkill, useImportSkills,
  type Skill,
} from "@/hooks/admin/use-skills";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const skillSchema = z.object({
  name: z.string().min(1, "Requerido"),
  version: z.string().min(1, "Requerido").regex(/^\d+\.\d+\.\d+$/, "Formato: x.y.z"),
  description: z.string().optional(),
});

type SkillForm = z.infer<typeof skillSchema>;

const STATUS_TABS = [
  { value: "all", label: "Todas" },
  { value: "draft", label: "Borrador" },
  { value: "review", label: "En revisión" },
  { value: "approved", label: "Aprobadas" },
  { value: "disabled", label: "Deshabilitadas" },
  { value: "archived", label: "Archivadas" },
];

export default function AdminSkillsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [showCreate, setShowCreate] = useState(false);
  const [editSkill, setEditSkill] = useState<Skill | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Skill | null>(null);
  const [repoUrl, setRepoUrl] = useState("");

  const { data, isLoading, isError, refetch } = useSkills({ search, status: statusFilter !== "all" ? statusFilter : undefined, page });
  const createSkill = useCreateSkill();
  const updateSkill = useUpdateSkill();
  const updateStatus = useUpdateSkillStatus();
  const deleteSkill = useDeleteSkill();
  const importSkills = useImportSkills();

  const form = useForm<SkillForm>({ resolver: zodResolver(skillSchema), defaultValues: { name: "", version: "0.1.0", description: "" } });
  const editForm = useForm<SkillForm>({ resolver: zodResolver(skillSchema) });

  const handleSort = (key: string) => {
    if (sortKey === key) { setSortDir(sortDir === "asc" ? "desc" : "asc"); } else { setSortKey(key); setSortDir("asc"); }
  };

  const columns: Column<Skill>[] = [
    {
      key: "name", header: "Skill", sortable: true,
      render: (s) => (
        <div>
          <p className="font-medium">{s.name}</p>
          {s.description && <p className="text-xs text-muted-foreground truncate max-w-[250px]">{s.description}</p>}
        </div>
      ),
    },
    {
      key: "version", header: "Versión",
      render: (s) => <span className="font-mono text-xs">{s.version}</span>,
    },
    {
      key: "status", header: "Estado", sortable: true,
      render: (s) => <StatusBadge status={s.status} />,
    },
    {
      key: "tools", header: "Herramientas",
      render: (s) => <span className="text-xs">{s.tools?.length ?? 0} tools</span>,
    },
    {
      key: "source", header: "Origen",
      render: (s) => <span className="text-xs text-muted-foreground">{s.source ?? "-"}</span>,
    },
    {
      key: "actions", header: "", className: "w-10",
      render: (s) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Acciones"><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {s.status === "draft" && (
              <DropdownMenuItem onClick={() => updateStatus.mutate({ id: s.id, status: "review" })}>
                <CheckCircle2 className="mr-2 h-4 w-4 text-blue-500" />Enviar a revisión
              </DropdownMenuItem>
            )}
            {s.status === "review" && (
              <DropdownMenuItem onClick={() => updateStatus.mutate({ id: s.id, status: "approved" })}>
                <CheckCircle2 className="mr-2 h-4 w-4 text-green-500" />Aprobar
              </DropdownMenuItem>
            )}
            {s.status === "approved" && (
              <DropdownMenuItem onClick={() => updateStatus.mutate({ id: s.id, status: "disabled" })}>
                <Ban className="mr-2 h-4 w-4" />Deshabilitar
              </DropdownMenuItem>
            )}
            {s.status === "disabled" && (
              <DropdownMenuItem onClick={() => updateStatus.mutate({ id: s.id, status: "approved" })}>
                <CheckCircle2 className="mr-2 h-4 w-4" />Reactivar
              </DropdownMenuItem>
            )}
            {s.status !== "archived" && (
              <DropdownMenuItem onClick={() => updateStatus.mutate({ id: s.id, status: "archived" })}>
                <Archive className="mr-2 h-4 w-4" />Archivar
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => { editForm.reset({ name: s.name, version: s.version, description: s.description }); setEditSkill(s); }}>
              <Pencil className="mr-2 h-4 w-4" />Editar
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(s)}>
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
          <h1 className="text-2xl font-bold tracking-tight">Skills</h1>
          <p className="text-sm text-muted-foreground">Catálogo de habilidades del agente</p>
        </div>
        <div className="flex gap-2">
          <div className="flex gap-2">
            <Input
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/org/repo.git"
              className="w-64 text-xs"
            />
            <Button variant="outline" onClick={() => importSkills.mutate(repoUrl || "https://github.com/addyosmani/agent-skills.git")} disabled={importSkills.isPending}>
              <Download className="mr-2 h-4 w-4" />
              {importSkills.isPending ? "Importando..." : "Importar"}
            </Button>
          </div>
          <Button onClick={() => { form.reset({ name: "", version: "0.1.0", description: "" }); setShowCreate(true); }}>
            <Plus className="mr-2 h-4 w-4" />Nueva skill
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput placeholder="Buscar skills..." value={search} onChange={setSearch} className="w-full sm:max-w-sm pl-9" />
      </div>

      <Tabs value={statusFilter} onValueChange={setStatusFilter}>
        <TabsList className="w-full overflow-x-auto">
          {STATUS_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="text-xs">{tab.label}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Card>
        <CardHeader><CardTitle>Skills {statusFilter !== "all" ? `- ${STATUS_TABS.find((t) => t.value === statusFilter)?.label}` : ""}</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            columns={columns} data={data?.data ?? []}
            isLoading={isLoading} isError={isError} onRetry={() => refetch()}
            emptyMessage={statusFilter !== "all" ? `No hay skills en estado "${statusFilter}"` : "No se encontraron skills"}
            sortKey={sortKey} sortDir={sortDir} onSort={handleSort}
            page={page} totalPages={data?.totalPages ?? 1} onPageChange={setPage}
            cardRenderer={(s) => (
              <Card className="hover:bg-accent/50 transition-colors">
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{s.name}</p>
                      <p className="text-xs text-muted-foreground">v{s.version}</p>
                    </div>
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="flex gap-3 text-xs text-muted-foreground">
                    <span>{s.source ?? "-"}</span>
                    <span>{s.tools?.length ?? 0} tools</span>
                  </div>
                </CardContent>
              </Card>
            )}
          />
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Crear skill</DialogTitle>
            <DialogDescription>Registrar una nueva habilidad del agente</DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(async (d) => { await createSkill.mutateAsync(d); setShowCreate(false); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="skill-name">Nombre</Label>
              <Input id="skill-name" {...form.register("name")} />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="skill-version">Versión</Label>
              <Input id="skill-version" {...form.register("version")} placeholder="0.1.0" />
              {form.formState.errors.version && <p className="text-xs text-destructive">{form.formState.errors.version.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="skill-desc">Descripción</Label>
              <Textarea id="skill-desc" {...form.register("description")} rows={3} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)} disabled={createSkill.isPending}>Cancelar</Button>
              <Button type="submit" disabled={createSkill.isPending}>{createSkill.isPending ? "Creando..." : "Crear"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editSkill} onOpenChange={(v) => { if (!v) setEditSkill(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar skill</DialogTitle>
            <DialogDescription>{editSkill?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(async (d) => { if (!editSkill) return; await updateSkill.mutateAsync({ id: editSkill.id, ...d }); setEditSkill(null); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-skill-name">Nombre</Label>
              <Input id="edit-skill-name" {...editForm.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-skill-version">Versión</Label>
              <Input id="edit-skill-version" {...editForm.register("version")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-skill-desc">Descripción</Label>
              <Textarea id="edit-skill-desc" {...editForm.register("description")} rows={3} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditSkill(null)} disabled={updateSkill.isPending}>Cancelar</Button>
              <Button type="submit" disabled={updateSkill.isPending}>{updateSkill.isPending ? "Guardando..." : "Guardar"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}
        title="Eliminar skill"
        description={`¿Eliminar ${deleteTarget?.name}? Esta acción es irreversible.`}
        variant="destructive" confirmLabel="Eliminar"
        onConfirm={async () => { if (!deleteTarget) return; await deleteSkill.mutateAsync(deleteTarget.id); setDeleteTarget(null); }}
        loading={deleteSkill.isPending}
      />
    </div>
  );
}
