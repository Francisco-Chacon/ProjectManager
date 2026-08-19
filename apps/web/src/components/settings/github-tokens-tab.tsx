"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Trash2, Key, ExternalLink, Eye, EyeOff, Shield } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useSettings, useUpdateSettings } from "@/hooks/use-settings";
import { useAuth } from "@/hooks/use-auth";

const MASKED = "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";

function isMasked(value: string | null | undefined): boolean {
  return !!(value && value.startsWith(MASKED));
}

const orgPatSchema = z.object({
  pat: z.string().optional(),
});

type OrgPatForm = z.infer<typeof orgPatSchema>;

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

  const { can } = useAuth();
  const canManage = can("admin_settings:editar_api_keys");

  const { data: orgSettings, isLoading: orgLoading } = useSettings("api_keys");
  const updateSettings = useUpdateSettings();

  const {
    register: registerOrg,
    handleSubmit: handleSubmitOrg,
    reset: resetOrg,
    formState: { errors: orgErrors, isSubmitting: orgSubmitting },
  } = useForm<OrgPatForm>({
    resolver: zodResolver(orgPatSchema),
    defaultValues: { pat: "" },
  });

  const [showOrgPat, setShowOrgPat] = useState(false);
  const initialOrgPat = useRef("");

  useEffect(() => {
    if (orgSettings?.values) {
      const raw = orgSettings.values["github_org_pat"] ?? "";
      initialOrgPat.current = raw;
      resetOrg({ pat: isMasked(raw) ? "" : raw });
    }
  }, [orgSettings, resetOrg]);

  const onSubmitOrg = async (formValues: OrgPatForm) => {
    if (!formValues.pat || isMasked(formValues.pat)) {
      toast({ title: "Sin cambios", description: "No hay cambios para guardar." });
      return;
    }
    try {
      await updateSettings.mutateAsync({
        group: "api_keys",
        values: { github_org_pat: formValues.pat.trim() },
      });
      toast({ title: "GitHub PAT de la org guardado" });
      initialOrgPat.current = MASKED;
      resetOrg({ pat: "" });
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "No se pudo guardar.",
        variant: "destructive",
      });
    }
  };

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
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              GitHub PAT de la Organización
            </CardTitle>
            <CardDescription>
              Token org-level que se usa cuando un usuario no tiene PAT propio.
              Si configurás un token personal, tiene prioridad sobre este.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {orgLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="org-pat">Personal Access Token</Label>
                  <div className="relative">
                    <Input
                      id="org-pat"
                      type={showOrgPat ? "text" : "password"}
                      {...registerOrg("pat")}
                      placeholder={
                        isMasked(initialOrgPat.current)
                          ? "Dejar vacío para mantener el actual"
                          : "ghp_xxxxxxxxxxxx"
                      }
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-9 w-9"
                      onClick={() => setShowOrgPat(!showOrgPat)}
                      aria-label={showOrgPat ? "Ocultar token" : "Mostrar token"}
                    >
                      {showOrgPat ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                  {orgErrors.pat && (
                    <p className="text-sm text-destructive">{orgErrors.pat.message}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Generá un PAT en{" "}
                    <a
                      href="https://github.com/settings/tokens"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline inline-flex items-center gap-1"
                    >
                      github.com/settings/tokens
                      <ExternalLink className="h-3 w-3" />
                    </a>{" "}
                    con scope <strong>repo</strong>.
                  </p>
                </div>
                <Button
                  onClick={handleSubmitOrg(onSubmitOrg)}
                  disabled={updateSettings.isPending || orgSubmitting}
                  className="w-full"
                >
                  {updateSettings.isPending || orgSubmitting ? "Guardando..." : "Guardar configuración"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            GitHub Token Personal
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Configurá tu propio PAT de GitHub para que los commits y PRs se firmen con tu identidad.
            Si no configurás uno, se usará el token de la organización.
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
