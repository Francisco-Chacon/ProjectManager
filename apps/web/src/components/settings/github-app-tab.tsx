"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useSettings, useUpdateSettings } from "@/hooks/use-settings";

const MASKED = "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";

function isMasked(value: string | null | undefined): boolean {
  return !!(value && value.startsWith(MASKED));
}

const githubAppSchema = z.object({
  appId: z.string().optional(),
  privateKey: z.string().optional(),
  clientId: z.string().optional(),
  clientSecret: z.string().optional(),
  webhookSecret: z.string().optional(),
});

type GithubAppForm = z.infer<typeof githubAppSchema>;

const FIELD_MAP: Record<keyof GithubAppForm, string> = {
  appId: "github_app_id",
  privateKey: "github_private_key",
  clientId: "github_app_client_id",
  clientSecret: "github_app_client_secret",
  webhookSecret: "github_webhook_secret",
};

export function GithubAppTab() {
  const { data, isLoading } = useSettings("api_keys");
  const updateSettings = useUpdateSettings();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GithubAppForm>({
    resolver: zodResolver(githubAppSchema),
    defaultValues: { appId: "", privateKey: "", clientId: "", clientSecret: "", webhookSecret: "" },
  });

  const [showPrivateKey, setShowPrivateKey] = useState(false);
  const initialSensitive = useRef({ privateKey: "", clientSecret: "", webhookSecret: "" });

  useEffect(() => {
    if (data?.values) {
      const v = data.values;
      initialSensitive.current = {
        privateKey: v["github_private_key"] ?? "",
        clientSecret: v["github_app_client_secret"] ?? "",
        webhookSecret: v["github_webhook_secret"] ?? "",
      };
      reset({
        appId: v["github_app_id"] ?? "",
        privateKey: v["github_private_key"] ?? "",
        clientId: v["github_app_client_id"] ?? "",
        clientSecret: v["github_app_client_secret"] ?? "",
        webhookSecret: v["github_webhook_secret"] ?? "",
      });
    }
  }, [data, reset]);

  const onSubmit = async (formValues: GithubAppForm) => {
    const payload: Record<string, string> = {};

    for (const [field, dbKey] of Object.entries(FIELD_MAP) as [string, string][]) {
      const val = formValues[field as keyof GithubAppForm];
      if (val === undefined) continue;

      if (["privateKey", "clientSecret", "webhookSecret"].includes(field)) {
        const initial = initialSensitive.current[field as keyof typeof initialSensitive.current];
        if (isMasked(initial) && (val === MASKED || val === "")) continue;
      }

      payload[dbKey] = val;
    }

    if (Object.keys(payload).length === 0) {
      toast({ title: "Sin cambios", description: "No hay cambios para guardar." });
      return;
    }

    try {
      await updateSettings.mutateAsync({ group: "api_keys", values: payload });
      toast({ title: "Configuración de GitHub App guardada" });
      const masked = { ...formValues };
      if (payload["github_private_key"]) masked.privateKey = MASKED;
      if (payload["github_app_client_secret"]) masked.clientSecret = MASKED;
      if (payload["github_webhook_secret"]) masked.webhookSecret = MASKED;
      reset(masked);
    } catch (err) {
      toast({
        title: "Error al guardar",
        description: err instanceof Error ? err.message : "No se pudo guardar.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>GitHub App</CardTitle>
          <CardDescription>Credenciales de la aplicación GitHub</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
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
      <CardHeader>
        <CardTitle>GitHub App</CardTitle>
        <CardDescription>
          Credenciales de la GitHub App a nivel organización. Estas se usan para crear ramas,
          commits y pull requests en los repositorios autorizados.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="app-id">GitHub App ID</Label>
            <Input id="app-id" type="number" {...register("appId")} placeholder="000000" />
            {errors.appId && <p className="text-sm text-destructive">{errors.appId.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="client-id">Client ID</Label>
            <Input id="client-id" type="text" {...register("clientId")} placeholder="Iv1.xxxxxxxx" />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="private-key">Private Key (RSA)</Label>
          <div className="relative">
            <Input
              id="private-key"
              type={showPrivateKey ? "text" : "password"}
              {...register("privateKey")}
              placeholder={
                isMasked(initialSensitive.current.privateKey)
                  ? "Dejar vacío para mantener la actual"
                  : "-----BEGIN RSA PRIVATE KEY-----"
              }
              className="pr-10"
            />
            <Button
              type="button" variant="ghost" size="icon"
              className="absolute right-0 top-0 h-9 w-9"
              onClick={() => setShowPrivateKey(!showPrivateKey)}
              aria-label={showPrivateKey ? "Ocultar" : "Mostrar"}
            >
              {showPrivateKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="client-secret">Client Secret</Label>
            <Input
              id="client-secret"
              type="password"
              {...register("clientSecret")}
              placeholder={isMasked(initialSensitive.current.clientSecret) ? "••••••••" : ""}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="webhook-secret">Webhook Secret</Label>
            <Input
              id="webhook-secret"
              type="password"
              {...register("webhookSecret")}
              placeholder={isMasked(initialSensitive.current.webhookSecret) ? "••••••••" : ""}
            />
          </div>
        </div>

        <Button
          onClick={handleSubmit(onSubmit)}
          disabled={updateSettings.isPending || isSubmitting}
          className="w-full"
        >
          {updateSettings.isPending || isSubmitting ? "Guardando..." : "Guardar configuración"}
        </Button>
      </CardContent>
    </Card>
  );
}
