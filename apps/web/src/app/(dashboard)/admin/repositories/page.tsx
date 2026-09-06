"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { DataTable, type Column } from "@/components/shared/data-table";
import { SearchInput } from "@/components/shared/search-input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { BranchCombobox } from "@/components/shared/branch-combobox";
import {
  Plus, Trash2, Pencil, Shield, UserPlus, X, MoreHorizontal, Github, GitFork, Download,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useAdminRepositories, useCreateRepository, useUpdateRepository, useDeleteRepository,
  useRepositoryPermissions, useGrantPermission, useRevokePermission,
  type Repository,
} from "@/hooks/admin/use-admin-repositories";
import { api } from "@/lib/api-client";
import { useProjects } from "@/hooks/admin/use-projects";
import { useUsers } from "@/hooks/admin/use-users";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const repoSchema = z.object({
  fullName: z.string().min(1, "Requerido"),
  projectId: z.string().min(1, "Seleccioná un proyecto"),
  defaultBranch: z.string().default("main"),
});

const permSchema = z.object({
  userId: z.string().min(1, "Seleccioná un usuario"),
  role: z.string().min(1, "Seleccioná un rol"),
});

type RepoForm = z.infer<typeof repoSchema>;
type PermForm = z.infer<typeof permSchema>;

export default function AdminRepositoriesPage() {
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState("fullName");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [showCreate, setShowCreate] = useState(false);
  const [editRepo, setEditRepo] = useState<Repository | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Repository | null>(null);
  const [permRepo, setPermRepo] = useState<Repository | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showForgejo, setShowForgejo] = useState(false);

  const { data, isLoading, isError, refetch } = useAdminRepositories({ search, projectId: projectFilter !== "all" ? projectFilter : undefined, page });
  const { data: projData } = useProjects();
  const { data: usersData } = useUsers();
  const { data: permissions } = useRepositoryPermissions(permRepo?.id ?? "");
  const createRepo = useCreateRepository();
  const updateRepo = useUpdateRepository();
  const deleteRepo = useDeleteRepository();
  const grantPerm = useGrantPermission();
  const revokePerm = useRevokePermission();

  const { data: ghRepos, isLoading: ghLoading, refetch: ghRefetch } = useQuery({
    queryKey: ["github-repos"],
    queryFn: () => api.get<{ id: number; full_name: string; private: boolean; default_branch: string }[]>("/github/repos"),
    enabled: showImport,
  });

  const importRepo = useMutation({
    mutationFn: (fullName: string) => api.post("/github/import-repo", { fullName }),
    onSuccess: () => { refetch(); ghRefetch(); },
  });

  const { data: fjRepos, isLoading: fjLoading, error: fjError, refetch: fjRefetch } = useQuery({
    queryKey: ["forgejo-repos"],
    queryFn: () => api.get<{ id: number; full_name: string; private: boolean; default_branch: string; html_url: string }[]>("/github/forgejo/repos"),
    enabled: showForgejo,
  });

  const importForgejo = useMutation({
    mutationFn: (repo: { fullName: string; htmlUrl?: string; defaultBranch?: string }) =>
      api.post("/github/forgejo/import-repo", { fullName: repo.fullName, htmlUrl: repo.htmlUrl, defaultBranch: repo.defaultBranch }),
    onSuccess: () => { refetch(); },
  });

  const form = useForm<RepoForm>({ resolver: zodResolver(repoSchema), defaultValues: { fullName: "", projectId: "", defaultBranch: "main" } });
  const editForm = useForm<RepoForm>({ resolver: zodResolver(repoSchema) });
  const permForm = useForm<PermForm>({ resolver: zodResolver(permSchema), defaultValues: { userId: "", role: "read" } });

  const { data: editBranches } = useQuery({
    queryKey: ["github", "branches", editRepo?.fullName],
    queryFn: () => {
      const params = new URLSearchParams({ repo: editRepo!.fullName });
      if ((editRepo as any)?.platform) params.set("platform", (editRepo as any).platform);
      return api.get(`/github/branches?${params.toString()}`) as Promise<Array<{ name: string }>>;
    },
    enabled: !!editRepo?.fullName,
  });

  const projects = projData?.data ?? [];
  const users = usersData?.data ?? [];

  const handleSort = (key: string) => {
    if (sortKey === key) { setSortDir(sortDir === "asc" ? "desc" : "asc"); } else { setSortKey(key); setSortDir("asc"); }
  };

  const columns: Column<Repository>[] = [
    {
      key: "fullName", header: "Repositorio", sortable: true,
      render: (r) => (
        <div>
          <p className="font-medium font-mono text-sm">{r.fullName}</p>
          {r.url && <p className="text-[10px] text-muted-foreground truncate max-w-[200px]">{r.url}</p>}
        </div>
      ),
    },
    {
      key: "defaultBranch", header: "Branch",
      render: (r) => <span className="text-xs font-mono">{r.defaultBranch}</span>,
    },
    {
      key: "isAuthorized", header: "Autorizado", sortable: true,
      render: (r) => (
        <Badge variant={r.isAuthorized ? "default" : "destructive"} className="text-[10px]">
          {r.isAuthorized ? "Autorizado" : "No autorizado"}
        </Badge>
      ),
    },
    {
      key: "actions", header: "", className: "w-10",
      render: (r) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Acciones"><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => { setPermRepo(r); }}>
              <Shield className="mr-2 h-4 w-4" />Permisos
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { editForm.reset({ fullName: r.fullName, projectId: r.projectId, defaultBranch: r.defaultBranch }); setEditRepo(r); }}>
              <Pencil className="mr-2 h-4 w-4" />Editar
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(r)}>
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
          <h1 className="text-2xl font-bold tracking-tight">Repositorios (Admin)</h1>
          <p className="text-sm text-muted-foreground">Gestión completa de repositorios y permisos</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowImport(true)}>
            <Github className="mr-2 h-4 w-4" />Importar desde GitHub
          </Button>
          <Button variant="outline" onClick={() => setShowForgejo(true)}>
            <GitFork className="mr-2 h-4 w-4" />Migrar desde Forgejo
          </Button>
          <Button onClick={() => { form.reset({ fullName: "", projectId: "", defaultBranch: "main" }); setShowCreate(true); }}>
            <Plus className="mr-2 h-4 w-4" />Nuevo repositorio
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput placeholder="Buscar repositorios..." value={search} onChange={setSearch} className="w-full sm:max-w-sm pl-9" />
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="w-[200px]" aria-label="Filtrar por proyecto"><SelectValue placeholder="Todos los proyectos" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los proyectos</SelectItem>
            {projects.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader><CardTitle>Todos los repositorios</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            columns={columns} data={data?.data ?? []}
            isLoading={isLoading} isError={isError} onRetry={() => refetch()}
            emptyMessage="No se encontraron repositorios"
            sortKey={sortKey} sortDir={sortDir} onSort={handleSort}
            page={page} totalPages={data?.totalPages ?? 1} onPageChange={setPage}
            cardRenderer={(r) => (
              <Card className="hover:bg-accent/50 transition-colors">
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium font-mono text-sm">{r.fullName}</p>
                      {r.url && <p className="text-[10px] text-muted-foreground truncate max-w-[200px]">{r.url}</p>}
                    </div>
                    <Badge variant={r.isAuthorized ? "default" : "destructive"} className="text-[10px]">
                      {r.isAuthorized ? "Autorizado" : "No autorizado"}
                    </Badge>
                  </div>
                  <div className="flex gap-3 text-xs text-muted-foreground">
                    <span className="font-mono">{r.defaultBranch}</span>
                    <span>{r.githubId ?? "-"}</span>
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
            <DialogTitle>Crear repositorio</DialogTitle>
            <DialogDescription>Registrar un nuevo repositorio</DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(async (d) => { await createRepo.mutateAsync(d); setShowCreate(false); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="repo-fullname">Nombre completo (org/repo)</Label>
              <Input id="repo-fullname" {...form.register("fullName")} placeholder="org/repo" />
              {form.formState.errors.fullName && <p className="text-xs text-destructive">{form.formState.errors.fullName.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="repo-proj">Proyecto</Label>
              <Select onValueChange={(v) => form.setValue("projectId", v)} value={form.watch("projectId")}>
                <SelectTrigger id="repo-proj" aria-label="Proyecto"><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                <SelectContent>{projects.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}</SelectContent>
              </Select>
              {form.formState.errors.projectId && <p className="text-xs text-destructive">{form.formState.errors.projectId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="repo-branch">Branch default</Label>
              <Input id="repo-branch" {...form.register("defaultBranch")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)} disabled={createRepo.isPending}>Cancelar</Button>
              <Button type="submit" disabled={createRepo.isPending}>{createRepo.isPending ? "Creando..." : "Crear"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editRepo} onOpenChange={(v) => { if (!v) setEditRepo(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar repositorio</DialogTitle>
            <DialogDescription>{editRepo?.fullName}</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(async (d) => { if (!editRepo) return; await updateRepo.mutateAsync({ id: editRepo.id, ...d }); setEditRepo(null); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-repo-fullname">Nombre completo</Label>
              <Input id="edit-repo-fullname" {...editForm.register("fullName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-repo-branch">Branch default</Label>
              {editBranches && editBranches.length > 0 && (
                <BranchCombobox
                  branches={editBranches.map((b) => b.name)}
                  value={editForm.watch("defaultBranch")}
                  onChange={(v) => editForm.setValue("defaultBranch", v)}
                  placeholder="Seleccionar branch..."
                />
              )}
              <div className="flex items-center gap-2">
                <Input id="edit-repo-branch" {...editForm.register("defaultBranch")} placeholder="O escribí el nombre..." className="flex-1" />
                {editForm.watch("defaultBranch") && editBranches && (
                  editBranches.some((b) => b.name === editForm.watch("defaultBranch")) ? (
                    <Badge variant="secondary" className="text-xs shrink-0">Existe</Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs shrink-0 text-orange-500 border-orange-500">Nueva</Badge>
                  )
                )}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditRepo(null)} disabled={updateRepo.isPending}>Cancelar</Button>
              <Button type="submit" disabled={updateRepo.isPending}>{updateRepo.isPending ? "Guardando..." : "Guardar"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}
        title="Eliminar repositorio"
        description={`¿Eliminar ${deleteTarget?.fullName}? Esta acción es irreversible.`}
        variant="destructive" confirmLabel="Eliminar"
        onConfirm={async () => { if (!deleteTarget) return; await deleteRepo.mutateAsync(deleteTarget.id); setDeleteTarget(null); }}
        loading={deleteRepo.isPending}
      />

      <Dialog open={!!permRepo} onOpenChange={(v) => { if (!v) setPermRepo(null); }}>
        <DialogContent className="max-w-2xl w-[calc(100%-2rem)]">
          <DialogHeader>
            <DialogTitle>Permisos: {permRepo?.fullName}</DialogTitle>
            <DialogDescription>Gestionar accesos al repositorio</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {permissions && permissions.length > 0 && (
              <div className="space-y-2">
                <Label>Permisos actuales ({permissions.length})</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {permissions.map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{p.userName}</p>
                        <p className="text-xs text-muted-foreground truncate">{p.userEmail} &mdash; {p.role}</p>
                      </div>
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 ml-2" onClick={() => revokePerm.mutate({ repoId: permRepo!.id, permissionId: p.id })} disabled={revokePerm.isPending} aria-label="Revocar permiso">
                        <X className="h-3 w-3 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t pt-4">
              <Label className="mb-2 block">Otorgar permiso</Label>
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <Select onValueChange={(v) => permForm.setValue("userId", v)} value={permForm.watch("userId")}>
                    <SelectTrigger aria-label="Usuario"><SelectValue placeholder="Usuario" /></SelectTrigger>
                    <SelectContent>
                      {users.map((u) => (<SelectItem key={u.id} value={u.id}>{u.name} ({u.email})</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="w-24 space-y-1">
                  <Select onValueChange={(v) => permForm.setValue("role", v)} value={permForm.watch("role")}>
                    <SelectTrigger aria-label="Rol"><SelectValue placeholder="Rol" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="read">Read</SelectItem>
                      <SelectItem value="write">Write</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  size="sm"
                  disabled={!permForm.watch("userId") || grantPerm.isPending}
                  onClick={async () => {
                    const d = permForm.getValues();
                    await grantPerm.mutateAsync({ repoId: permRepo!.id, userId: d.userId, role: d.role });
                    permForm.reset({ userId: "", role: "read" });
                  }}
                  aria-label="Otorgar permiso"
                >
                  <UserPlus className="mr-1 h-4 w-4" />
                  Otorgar
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showImport} onOpenChange={setShowImport}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Importar repositorios desde GitHub</DialogTitle>
            <DialogDescription>
              Seleccioná los repositorios que querés importar. Necesitás un token de GitHub configurado en Ajustes.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {ghLoading ? (
              <p className="text-sm text-muted-foreground">Cargando repositorios...</p>
            ) : ghRepos && ghRepos.length > 0 ? (
              ghRepos.slice(0, 50).map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="font-mono text-sm">{r.full_name}</p>
                    <div className="flex gap-2 mt-1">
                      <Badge variant="outline" className="text-[10px]">{r.private ? "Privado" : "Público"}</Badge>
                      <span className="text-xs text-muted-foreground">{r.default_branch}</span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => importRepo.mutate(r.full_name)}
                    disabled={importRepo.isPending}
                  >
                    <Download className="mr-1 h-3 w-3" />
                    Importar
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No se encontraron repositorios. Verificá tu token en Ajustes {'>'} Tokens GitHub.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showForgejo} onOpenChange={setShowForgejo}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Migrar repositorios desde Forgejo</DialogTitle>
            <DialogDescription>
              Seleccioná los repositorios que querés importar a la plataforma.
              Configurá la URL y el token en Ajustes {'>'} Forgejo.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {fjLoading ? (
              <p className="text-sm text-muted-foreground">Cargando repositorios...</p>
            ) : fjError ? (
              <p className="text-sm text-destructive">
                {(fjError as Error).message}
              </p>
            ) : fjRepos && fjRepos.length > 0 ? (
              fjRepos.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="font-mono text-sm">{r.full_name}</p>
                    <div className="flex gap-2 mt-1">
                      <Badge variant="outline" className="text-[10px]">{r.private ? "Privado" : "Público"}</Badge>
                      <span className="text-xs text-muted-foreground">{r.default_branch}</span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => importForgejo.mutate({ fullName: r.full_name, htmlUrl: r.html_url, defaultBranch: r.default_branch })}
                    disabled={importForgejo.isPending}
                  >
                    <Download className="mr-1 h-3 w-3" />
                    Importar
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No se encontraron repositorios en el usuario autenticado de Forgejo.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
