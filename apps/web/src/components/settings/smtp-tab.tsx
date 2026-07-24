"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useSettings, useUpdateSettings, useTestEmail } from "@/hooks/use-settings";

const MASKED_PREFIX = "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";

function isMasked(value: string | null | undefined): boolean {
  return !!(value && value.startsWith(MASKED_PREFIX));
}

const smtpSchema = z.object({
  host: z.string().optional(),
  port: z.string().optional(),
  username: z.string().optional(),
  password: z.string().optional(),
  fromName: z.string().optional(),
  fromEmail: z.string().email("Email inválido").optional().or(z.literal("")),
  ssl: z.boolean(),
  tls: z.boolean(),
  auth: z.boolean(),
});

type SmtpForm = z.infer<typeof smtpSchema>;

const FIELD_MAPPING: Record<keyof SmtpForm, string> = {
  host: "host",
  port: "port",
  username: "username",
  password: "password",
  fromName: "from_name",
  fromEmail: "from_email",
  ssl: "ssl",
  tls: "tls",
  auth: "auth",
};

export function SmtpTab() {
  const { data, isLoading } = useSettings("email");
  const updateSettings = useUpdateSettings();
  const testEmail = useTestEmail();

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<SmtpForm>({
    resolver: zodResolver(smtpSchema),
    defaultValues: {
      host: "",
      port: "587",
      username: "",
      password: "",
      fromName: "",
      fromEmail: "",
      ssl: false,
      tls: true,
      auth: true,
    },
  });

  const [showPassword, setShowPassword] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const [testRecipient, setTestRecipient] = useState("");

  const initialPassword = useRef("");

  useEffect(() => {
    if (data?.values) {
      const v = data.values;
      const loaded: SmtpForm = {
        host: v["host"] ?? "",
        port: v["port"] ?? "587",
        username: v["username"] ?? "",
        password: v["password"] ?? "",
        fromName: v["from_name"] ?? "",
        fromEmail: v["from_email"] ?? "",
        ssl: v["ssl"] === "true",
        tls: v["tls"] !== "false",
        auth: v["auth"] !== "false",
      };
      initialPassword.current = loaded.password ?? "";
      reset(loaded);
    }
  }, [data, reset]);

  const onSubmit = async (formValues: SmtpForm) => {
    const changedKeys = Object.keys(dirtyFields) as (keyof SmtpForm)[];

    if (changedKeys.length === 0) {
      toast({ title: "Sin cambios", description: "No hay cambios para guardar." });
      return;
    }

    const payload: Record<string, string> = {};

    for (const field of changedKeys) {
      const envKey = FIELD_MAPPING[field];
      const current = formValues[field];

      if (field === "password" && isMasked(initialPassword.current) && !dirtyFields.password) {
        continue;
      }

      payload[envKey] = typeof current === "boolean" ? String(current) : (current as string);
    }

    if (Object.keys(payload).length === 0) {
      toast({ title: "Sin cambios", description: "No hay cambios para guardar." });
      return;
    }

    try {
      await updateSettings.mutateAsync({ group: "email", values: payload });
      toast({ title: "Configuración SMTP guardada" });
      initialPassword.current = formValues.password ?? "";
      reset(formValues);
    } catch (err) {
      toast({
        title: "Error al guardar",
        description: err instanceof Error ? err.message : "No se pudo guardar la configuración.",
        variant: "destructive",
      });
    }
  };

  const handleTestEmail = async () => {
    if (!testRecipient.trim()) {
      toast({ title: "Ingresá un email", description: "Es necesario un destinatario para la prueba.", variant: "destructive" });
      return;
    }

    try {
      await testEmail.mutateAsync(testRecipient.trim());
      toast({ title: "Email de prueba enviado", description: `Se envió a ${testRecipient.trim()}` });
      setTestOpen(false);
      setTestRecipient("");
    } catch (err) {
      toast({
        title: "Error al enviar",
        description: err instanceof Error ? err.message : "No se pudo enviar el email de prueba.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>SMTP / Email</CardTitle>
          <CardDescription>Configuración del servidor de correo</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-28" />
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
        <CardTitle>SMTP / Email</CardTitle>
        <CardDescription>Configuración del servidor de correo saliente</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="smtp-host">Servidor SMTP</Label>
            <Input
              id="smtp-host"
              type="text"
              {...register("host")}
              placeholder="smtp.gmail.com"
            />
            {errors.host && (
              <p className="text-sm text-destructive">{errors.host.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="smtp-port">Puerto</Label>
            <Input
              id="smtp-port"
              type="number"
              {...register("port")}
              placeholder="587"
            />
            {errors.port && (
              <p className="text-sm text-destructive">{errors.port.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="smtp-user">Usuario</Label>
            <Input
              id="smtp-user"
              type="text"
              {...register("username")}
              placeholder="usuario@dominio.com"
            />
            {errors.username && (
              <p className="text-sm text-destructive">{errors.username.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="smtp-pass">Contraseña</Label>
            <div className="relative">
              <Input
                id="smtp-pass"
                type={showPassword ? "text" : "password"}
                {...register("password")}
                placeholder={isMasked(initialPassword.current) ? "Dejar vacío para mantener la actual" : "..."}
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-9 w-9"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Ocultar" : "Mostrar"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="smtp-from-name">Nombre remitente</Label>
            <Input
              id="smtp-from-name"
              type="text"
              {...register("fromName")}
              placeholder="InverAI"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="smtp-from-email">Email remitente</Label>
            <Input
              id="smtp-from-email"
              type="email"
              {...register("fromEmail")}
              placeholder="no-reply@inverai.com"
            />
            {errors.fromEmail && (
              <p className="text-sm text-destructive">{errors.fromEmail.message}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-6">
          <Controller
            control={control}
            name="ssl"
            render={({ field }) => (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="smtp-ssl"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
                <Label htmlFor="smtp-ssl" className="cursor-pointer">
                  SSL
                </Label>
              </div>
            )}
          />

          <Controller
            control={control}
            name="tls"
            render={({ field }) => (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="smtp-tls"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
                <Label htmlFor="smtp-tls" className="cursor-pointer">
                  TLS
                </Label>
              </div>
            )}
          />

          <Controller
            control={control}
            name="auth"
            render={({ field }) => (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="smtp-auth"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
                <Label htmlFor="smtp-auth" className="cursor-pointer">
                  Autenticación
                </Label>
              </div>
            )}
          />
        </div>

        <div className="flex gap-3 pt-2">
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={updateSettings.isPending || isSubmitting}
            className="flex-1"
          >
            {updateSettings.isPending || isSubmitting ? "Guardando..." : "Guardar"}
          </Button>
          <Button
            variant="outline"
            onClick={() => setTestOpen(true)}
            disabled={testEmail.isPending}
          >
            Probar envío
          </Button>
        </div>
      </CardContent>

      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Probar envío de email</DialogTitle>
            <DialogDescription>
              Se enviará un email de prueba a la dirección indicada usando la configuración SMTP actual.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="test-recipient">Email destinatario</Label>
            <Input
              id="test-recipient"
              type="email"
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              placeholder="usuario@dominio.com"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => { setTestOpen(false); setTestRecipient(""); }}
              disabled={testEmail.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" onClick={handleTestEmail} disabled={testEmail.isPending}>
              {testEmail.isPending ? "Enviando..." : "Enviar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
