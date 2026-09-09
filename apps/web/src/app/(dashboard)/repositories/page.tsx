"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BranchCombobox } from "@/components/shared/branch-combobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FolderGit2,
  GitBranch,
  RotateCw,
  CheckCircle2,
  Loader2,
  XCircle,
  Shield,
  Plus,
} from "lucide-react";
import { useRepositories, type Repository } from "@/hooks/use-repositories";
import { useCreateRepository } from "@/hooks/admin/use-admin-repositories";
import { useProjects } from "@/hooks/admin/use-projects";
import { useAuth } from "@/hooks/use-auth";
import { SearchInput } from "@/components/shared/search-input";
import { Pagination } from "@/components/shared/pagination";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const PAGE_SIZE = 12;

const statusConfig: Record<string, { icon: React.ElementType; color: string }> = {
  active: { icon: CheckCircle2, color: "text-green-500" },
  syncing: { icon: Loader2, color: "text-blue-500" },
  error: { icon: XCircle, color: "text-red-500" },
};

const repoSchema = z.object({
  fullName: z.string().min(1, "Requerido (ej: org/nombre-repo)"),
  projectId: z.string().min(1, "Seleccioná un proyecto"),
  defaultBranch: z.string().default("main"),
});
type RepoForm = z.infer<typeof repoSchema>;

export default function RepositoriesPage() {
  const { user, can } = useAuth();
  const { data: repositories, isLoading, isError, refetch } = useRepositories();
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);

  const isAdmin = can("admin_repositories:ver");
  const createRepo = useCreateRepository();
  const { data: projData } = useProjects();
  const projects_list = projData?.data ?? [];

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<RepoForm>({ resolver: zodResolver(repoSchema), defaultValues: { defaultBranch: "main" } });

  const onSubmit = async (values: RepoForm) => {
    await createRepo.mutateAsync(values);
    refetch();
    setShowCreate(false);
    reset();
  };

  const projects = repositories
    ? [...new Set(repositories.map((r) => r.projectName))]
    : [];

  const byProject = repositories?.filter(
    (r) => projectFilter === "all" || r.projectName === projectFilter
  );

  const filtered = (byProject ?? []).filter(
    (r) =>
      !search ||
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.fullPath.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Repositorios</h1>
          <p className="text-sm text-muted-foreground">Repositorios autorizados para el agente</p>
        </div>
        {isAdmin && (
          <Button onClick={() => setShowCreate(true)}>
            <FolderGit2 className="mr-2 h-4 w-4" />
            Nuevo repositorio
          </Button>
        )}
      </div>

      {/* Dialog: crear repositorio */}
      <Dialog open={showCreate} onOpenChange={(open) => { setShowCreate(open); if (!open) reset(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nuevo repositorio</DialogTitle>
            <DialogDescription>
              Agrega un repositorio de Forgejo o GitHub al agente.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="fullName">Ruta del repositorio</Label>
              <Input
                id="fullName"
                placeholder="org/nombre-repo"
                {...register("fullName")}
              />
              {errors.fullName && (
                <p className="text-xs text-destructive">{errors.fullName.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="projectId">Proyecto</Label>
              <Select onValueChange={(v) => setValue("projectId", v)}>
                <SelectTrigger id="projectId">
                  <SelectValue placeholder="Seleccioná un proyecto" />
                </SelectTrigger>
                <SelectContent>
                  {projects_list.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.projectId && (
                <p className="text-xs text-destructive">{errors.projectId.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="defaultBranch">Branch por defecto</Label>
              <Input
                id="defaultBranch"
                placeholder="main"
                {...register("defaultBranch")}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setShowCreate(false); reset(); }}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createRepo.isPending}>
                {createRepo.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Crear repositorio
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {repositories && projects.length > 0 && (
        <div className="flex items-center gap-4 flex-wrap">
          <span className="text-sm text-muted-foreground">Filtrar por proyecto:</span>
          <Select value={projectFilter} onValueChange={(v) => { setProjectFilter(v); setPage(1); }}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Todos los proyectos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los proyectos</SelectItem>
              {projects.map((project, i) => (
                <SelectItem key={i} value={project}>
                  {project}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="max-w-xs flex-1 min-w-[180px]">
            <SearchInput
              placeholder="Buscar repositorios..."
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
            />
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <FolderGit2 className="h-12 w-12 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Error al cargar repositorios</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RotateCw className="mr-2 h-4 w-4" />
            Reintentar
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <FolderGit2 className="h-12 w-12 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            {search
              ? "No se encontraron repositorios con ese criterio"
              : projectFilter !== "all"
                ? "No hay repositorios en este proyecto"
                : "No hay repositorios autorizados aún"}
          </p>
          {isAdmin && !search && projectFilter === "all" && (
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Agregar repositorio
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {paginated.map((repo) => (
              <RepositoryCard key={repo.id} repo={repo} />
            ))}
          </div>
          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

function RepositoryCard({ repo }: { repo: Repository }) {
  const StatusIcon = statusConfig[repo.status || "active"]?.icon ?? CheckCircle2;
  const statusColor = statusConfig[repo.status || "active"]?.color ?? "text-muted-foreground";
  const [selectedBranch, setSelectedBranch] = useState(repo.defaultBranch);

  const { data: branches, isLoading: branchesLoading } = useQuery({
    queryKey: ["github", "branches", repo.fullPath],
    queryFn: () => {
      const params = new URLSearchParams({ repo: repo.fullPath });
      if (repo.platform) params.set("platform", repo.platform);
      return api.get(`/github/branches?${params.toString()}`) as Promise<Array<{ name: string }>>;
    },
  });

  const branchNames = branches?.map((b) => b.name) ?? [];

  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <StatusIcon className={`h-5 w-5 ${statusColor}`} />
            <CardTitle className="text-base font-mono">{repo.name}</CardTitle>
          </div>
          <Badge
            variant={(!repo.status || repo.status === "active") ? "default" : repo.status === "error" ? "destructive" : "outline"}
            className="text-xs"
          >
            {repo.status === "active" || !repo.status ? "Activo" : repo.status === "syncing" ? "Sincronizando" : "Error"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <p className="text-sm font-mono text-muted-foreground">{repo.fullPath}</p>
        </div>

        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Shield className="h-3 w-3" />
            <span>{repo.projectName}</span>
          </div>
          <div className="flex items-center gap-1">
            <GitBranch className="h-3 w-3" />
            <span>{branchNames.length > 0 ? `${branchNames.length} ramas` : repo.defaultBranch}</span>
          </div>
        </div>

        {branchNames.length > 0 && (
          <div>
            <p className="text-[10px] text-muted-foreground mb-1 font-medium">Branch default</p>
            <BranchCombobox
              branches={branchNames}
              value={selectedBranch}
              onChange={setSelectedBranch}
              isLoading={branchesLoading}
            />
          </div>
        )}

        {repo.language && (
          <Badge variant="outline" className="text-xs">
            {repo.language}
          </Badge>
        )}

        {repo.description && (
          <p className="text-xs text-muted-foreground line-clamp-2">{repo.description}</p>
        )}
      </CardContent>
    </Card>
  );
}
