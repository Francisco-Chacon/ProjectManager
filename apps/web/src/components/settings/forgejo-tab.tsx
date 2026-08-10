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

const forgejoSchema = z.object({
  url: z.string().optional(),
  token: z.string().optional(),
});

type ForgejoForm = z.infer<typeof forgejoSchema>;

export function ForgejoTab() {
  const { data, isLoading } = useSettings("git_hosting");
  const updateSettings = useUpdateSettings();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ForgejoForm>({
    resolver: zodResolver(forgejoSchema),
    defaultValues: { url: "", token: "" },
  });

  const [showToken, setShowToken] = useState(false);
  const initialToken = useRef("");

  useEffect(() => {
    if (data?.values) {
      const v = data.values;
      initialToken.current = v["forgejo_token"] ?? "";
      reset({
        url: v["forgejo_url"] ?? "",
        token: v["forgejo_token"] ?? "",
      });
    }
  }, [data, reset]);

  const onSubmit = async (formValues: ForgejoForm) => {
    const payload: Record<string, string> = {};

    if (formValues.url !== undefined) {
      payload["forgejo_url"] = formValues.url.trim();
    }

    if (formValues.token !== undefined && formValues.token !== "" && !isMasked(formValues.token)) {
      payload["forgejo_token"] = formValues.token.trim();
    }

    if (Object.keys(payload).length === 0) {
      toast({ title: "Sin cambios", description: "No hay cambios para guardar." });
      return;
    }

    try {
      await updateSettings.mutateAsync({ group: "git_hosting", values: payload });
      toast({ title: "Configuración de Forgejo guardada" });
      if (payload["forgejo_token"]) {
        reset({ ...formValues, token: MASKED });
      }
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
          <CardTitle>Forgejo</CardTitle>
          <CardDescription>Servidor Git auto-hospedado</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-9 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-9 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Forgejo</CardTitle>
        <CardDescription>
          Configuración del servidor Git auto-hospedado. Usá esta opción si querés que los repositorios
          vivan en tu propia infraestructura sin depender de GitHub.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="forgejo-url">URL del servidor Forgejo</Label>
          <Input
            id="forgejo-url"
            type="text"
            {...register("url")}
            placeholder="https://git.tudominio.com"
          />
          {errors.url && (
            <p className="text-sm text-destructive">{errors.url.message}</p>
          )}
          <p className="text-xs text-muted-foreground">
            URL base de tu instancia Forgejo. Ej: https://git.miempresa.com
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="forgejo-token">Token de acceso</Label>
          <div className="relative">
            <Input
              id="forgejo-token"
              type={showToken ? "text" : "password"}
              {...register("token")}
              placeholder={
                isMasked(initialToken.current)
                  ? "Dejar vacío para mantener el token actual"
                  : "Personal Access Token de Forgejo"
              }
              className="pr-10"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-0 top-0 h-9 w-9"
              onClick={() => setShowToken(!showToken)}
              aria-label={showToken ? "Ocultar token" : "Mostrar token"}
            >
              {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
          {errors.token && (
            <p className="text-sm text-destructive">{errors.token.message}</p>
          )}
          <p className="text-xs text-muted-foreground">
            Generá un token en Settings &gt; Applications &gt; Access Tokens de tu instancia Forgejo.
            Necesitás scopes: <strong>repo</strong>, <strong>issue</strong>, <strong>pull_request</strong>.
          </p>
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
