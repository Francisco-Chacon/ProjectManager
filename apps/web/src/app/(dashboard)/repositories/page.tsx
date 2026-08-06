"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FolderGit2,
  GitBranch,
  RotateCw,
  CheckCircle2,
  Loader2,
  XCircle,
  Shield,
} from "lucide-react";
import { useRepositories, type Repository } from "@/hooks/use-repositories";
import { useAuth } from "@/hooks/use-auth";

const statusConfig: Record<string, { icon: React.ElementType; color: string }> = {
  active: { icon: CheckCircle2, color: "text-green-500" },
  syncing: { icon: Loader2, color: "text-blue-500" },
  error: { icon: XCircle, color: "text-red-500" },
};

export default function RepositoriesPage() {
  const { user } = useAuth();
  const { data: repositories, isLoading, isError, refetch } = useRepositories();
  const [projectFilter, setProjectFilter] = useState<string>("all");

  const isAdmin = user?.roles?.some((r) => r === "Administrador");

  const projects = repositories
    ? [...new Set(repositories.map((r) => r.projectName))]
    : [];

  const filtered = repositories?.filter(
    (r) => projectFilter === "all" || r.projectName === projectFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Repositorios</h1>
          <p className="text-sm text-muted-foreground">Repositorios autorizados para el agente</p>
        </div>
        {isAdmin && (
          <Button>
            <FolderGit2 className="mr-2 h-4 w-4" />
            Nuevo repositorio
          </Button>
        )}
      </div>

      {repositories && projects.length > 0 && (
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">Filtrar por proyecto:</span>
          <Select value={projectFilter} onValueChange={setProjectFilter}>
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
      ) : !filtered || filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <FolderGit2 className="h-12 w-12 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            {projectFilter !== "all"
              ? "No hay repositorios en este proyecto"
              : "No hay repositorios autorizados aún"}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((repo) => (
            <RepositoryCard key={repo.id} repo={repo} />
          ))}
        </div>
      )}
    </div>
  );
}

function RepositoryCard({ repo }: { repo: Repository }) {
  const StatusIcon = statusConfig[repo.status || "active"]?.icon ?? CheckCircle2;
  const statusColor = statusConfig[repo.status || "active"]?.color ?? "text-muted-foreground";
  const [expanded, setExpanded] = useState(false);

  const { data: branches, isLoading: branchesLoading } = useQuery({
    queryKey: ["github", "branches", (repo as any).fullName],
    queryFn: () => {
      const params = new URLSearchParams({ repo: (repo as any).fullName });
      if ((repo as any).platform) params.set("platform", (repo as any).platform);
      return api.get(`/github/branches?${params.toString()}`) as Promise<Array<{ name: string }>>;
    },
    enabled: expanded,
  });

  return (
    <Card className="transition-shadow hover:shadow-md cursor-pointer" onClick={() => setExpanded(!expanded)}>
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
            <span>{repo.defaultBranch} {branches ? `(+${branches.length - 1})` : ""}</span>
          </div>
        </div>

        {expanded && (
          <div className="border-t pt-2 mt-2">
            <p className="text-xs text-muted-foreground mb-2 font-medium">Ramas ({branches?.length || 0})</p>
            {branchesLoading ? (
              <Skeleton className="h-6 w-full" />
            ) : branches && branches.length > 0 ? (
              <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                {branches.map((b: any) => (
                  <Badge key={b.name} variant="secondary" className="text-[10px] font-mono">
                    {b.name}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No se pudieron cargar las ramas</p>
            )}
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
