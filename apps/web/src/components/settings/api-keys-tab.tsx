"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Eye, EyeOff, Plus, Trash2, Key } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface ProviderKey {
  id: string;
  key: string;
  label: string;
  provider: string;
  hasValue: boolean;
  isSensitive: boolean;
}

const PRESETS = [
  { provider: "openrouter", label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1" },
  { provider: "openai", label: "OpenAI", baseUrl: "https://api.openai.com/v1" },
  { provider: "deepseek", label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1" },
  { provider: "anthropic", label: "Anthropic Claude", baseUrl: "https://api.anthropic.com/v1" },
  { provider: "google", label: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta" },
  { provider: "groq", label: "Groq", baseUrl: "https://api.groq.com/openai/v1" },
  { provider: "together", label: "Together AI", baseUrl: "https://api.together.xyz/v1" },
  { provider: "nvidia", label: "NVIDIA NIM", baseUrl: "https://integrate.api.nvidia.com/v1" },
];

export function ApiKeysTab() {
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [newProvider, setNewProvider] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newKey, setNewKey] = useState("");
  const [customProvider, setCustomProvider] = useState("");
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});

  const { data: keys, isLoading } = useQuery({
    queryKey: ["provider-keys"],
    queryFn: () => api.get<ProviderKey[]>("/providers/keys"),
  });

  const addKey = useMutation({
    mutationFn: (data: { provider: string; label: string; key: string }) =>
      api.post("/providers/keys", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["provider-keys"] });
      setAddOpen(false);
      setNewProvider("");
      setNewLabel("");
      setNewKey("");
      setCustomProvider("");
      toast({ title: "Proveedor agregado" });
    },
  });

  const deleteKey = useMutation({
    mutationFn: (key: string) => api.delete(`/providers/keys/${key}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["provider-keys"] });
      toast({ title: "Proveedor eliminado" });
    },
  });

  const handleAdd = () => {
    const provider = newProvider === "custom" ? customProvider : newProvider;
    const label = newLabel || provider;
    if (!provider || !newKey) return;
    addKey.mutate({ provider, label, key: newKey });
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>API Keys</CardTitle>
          <CardDescription>Credenciales de proveedores externos</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>API Keys</CardTitle>
          <CardDescription>Credenciales de proveedores externos</CardDescription>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1 h-4 w-4" />
              Agregar
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Agregar proveedor</DialogTitle>
              <DialogDescription>Configurar la API key de un proveedor externo</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Proveedor</Label>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map((p) => (
                    <Badge
                      key={p.provider}
                      variant={newProvider === p.provider ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => { setNewProvider(p.provider); setNewLabel(p.label); setCustomProvider(""); }}
                    >
                      {p.label}
                    </Badge>
                  ))}
                  <Badge
                    variant={newProvider === "custom" ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => { setNewProvider("custom"); setNewLabel(""); }}
                  >
                    Otro...
                  </Badge>
                </div>
              </div>
              {newProvider === "custom" && (
                <div className="space-y-2">
                  <Label>ID del proveedor</Label>
                  <Input value={customProvider} onChange={(e) => setCustomProvider(e.target.value)} placeholder="mistral" />
                </div>
              )}
              <div className="space-y-2">
                <Label>API Key</Label>
                <Input type="password" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="sk-..." />
              </div>
              <Button onClick={handleAdd} disabled={!newProvider || !newKey || addKey.isPending} className="w-full">
                {addKey.isPending ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="space-y-4">
        {keys?.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Key className="h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">No hay proveedores configurados</p>
            <Button variant="outline" size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="mr-1 h-4 w-4" />
              Agregar proveedor
            </Button>
          </div>
        ) : (
          keys?.map((k) => (
            <div key={k.id} className="flex items-center gap-3 rounded-lg border p-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{k.label}</span>
                  <Badge variant="secondary" className="text-[10px]">{k.provider}</Badge>
                  {k.hasValue && <Badge variant="outline" className="text-[10px] text-green-600">configurado</Badge>}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <Input
                    type={showKeys[k.key] ? "text" : "password"}
                    value={k.hasValue ? "••••••••" : ""}
                    readOnly
                    className="h-7 text-xs font-mono"
                    disabled
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    onClick={() => setShowKeys((p) => ({ ...p, [k.key]: !p[k.key] }))}
                    aria-label={showKeys[k.key] ? "Ocultar API key" : "Mostrar API key"}
                  >
                    {showKeys[k.key] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </Button>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-destructive"
                onClick={() => deleteKey.mutate(k.key)}
                aria-label={`Eliminar proveedor ${k.label}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
