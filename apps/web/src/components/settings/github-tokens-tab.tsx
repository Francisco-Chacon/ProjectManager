"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Trash2, Key, ExternalLink } from "lucide-react";

interface TokenEntry {
  id: string;
  provider: string;
  label: string;
  hasKey: boolean;
  createdAt: string;
}

export function GitHubTokensTab() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");

  const { data: tokens, isLoading } = useQuery({
    queryKey: ["user-provider-keys"],
    queryFn: () => api.get<TokenEntry[]>("/user/provider-keys"),
  });

  const { data: user } = useQuery<{ permissions: string[] }>({
    queryKey: ["auth", "me"],
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const canManage = user?.permissions?.includes("admin_settings:ver") ?? false;

  const addMutation = useMutation({
    mutationFn: (data: { provider: string; apiKey: string; label: string }) =>
      api.post("/user/provider-keys", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-provider-keys"] });
      setOpen(false);
      setToken("");
      setLabel("");
      setError("");
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : String(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (provider: string) => api.delete(`/user/provider-keys/${provider}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-provider-keys"] });
    },
  });

  const githubToken = tokens?.find((t) => t.provider === "github");

  const handleAdd = () => {
    if (!token.startsWith("ghp_") && !token.startsWith("github_pat_")) {
      setError("El token debe empezar con ghp_ o github_pat_");
      return;
    }
    addMutation.mutate({ provider: "github", apiKey: token, label: label || "GitHub PAT" });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Token de GitHub por Usuario
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Cada desarrollador configura su propio Personal Access Token (PAT) de GitHub.
            Las operaciones (PRs, branches, commits) usarán <strong>tu</strong> token,
            respetando los permisos que ya tenés en GitHub.
          </p>

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Cargando...</p>
          ) : githubToken ? (
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <p className="font-medium">{githubToken.label || "GitHub PAT"}</p>
                <p className="text-xs text-muted-foreground">
                  Configurado el {new Date(githubToken.createdAt).toLocaleDateString("es-AR")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-green-600 border-green-600">
                  Activo
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteMutation.mutate("github")}
                  disabled={deleteMutation.isPending}
                  aria-label="Eliminar token de GitHub"
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed p-6 text-center">
              <Key className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground mb-2">
                No tenés un token de GitHub configurado
              </p>
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button>Agregar Token GitHub</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Configurar Token GitHub</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">
                        Generá un Personal Access Token en{" "}
                        <a
                          href="https://github.com/settings/tokens"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline inline-flex items-center gap-1"
                        >
                          github.com/settings/tokens
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Necesitás el scope <strong>repo</strong> para operaciones de código,
                        o <strong>public_repo</strong> si solo trabajás con repos públicos.
                      </p>
                    </div>
                    <div>
                      <label className="text-sm font-medium">Etiqueta (opcional)</label>
                      <Input
                        placeholder="Mi PAT de trabajo"
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Token</label>
                      <Input
                        type="password"
                        placeholder="ghp_xxxxxxxxxxxx"
                        value={token}
                        onChange={(e) => { setToken(e.target.value); setError(""); }}
                        className="mt-1"
                      />
                    </div>
                    {error && <p className="text-sm text-red-500">{error}</p>}
                    <Button
                      onClick={handleAdd}
                      disabled={!token || addMutation.isPending}
                      className="w-full"
                    >
                      {addMutation.isPending ? "Guardando..." : "Guardar Token"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
