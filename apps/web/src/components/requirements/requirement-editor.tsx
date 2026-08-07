"use client";

import { useForm, useFieldArray, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichTextEditor } from "@/components/shared/rich-text-editor";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, GripVertical } from "lucide-react";
import type { Requirement } from "@/hooks/use-requirements";

const requirementSchema = z.object({
  title: z.string().min(3, "El título debe tener al menos 3 caracteres"),
  description: z.string().min(10, "La descripción debe tener al menos 10 caracteres"),
  scope: z.string().optional(),
  acceptanceCriteria: z.array(z.object({ value: z.string().min(1, "Requerido") })),
  priority: z.enum(["low", "medium", "high", "critical"]),
  impact: z.string().optional(),
  dependencies: z.string().optional(),
});

export type RequirementFormData = z.infer<typeof requirementSchema>;

const priorityLabels: Record<string, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  critical: "Crítica",
};

interface RequirementEditorProps {
  requirement: Requirement;
  onSave: (data: RequirementFormData) => void;
  onSaveAndApprove: (data: RequirementFormData) => void;
  onCancel: () => void;
  isSaving: boolean;
  isApproving: boolean;
}

export function RequirementEditor({
  requirement,
  onSave,
  onSaveAndApprove,
  onCancel,
  isSaving,
  isApproving,
}: RequirementEditorProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<RequirementFormData>({
    resolver: zodResolver(requirementSchema),
    defaultValues: {
      title: requirement.title ?? "",
      description: requirement.description ?? "",
      scope: requirement.scope ?? "",
      acceptanceCriteria:
        requirement.acceptanceCriteria && requirement.acceptanceCriteria.length > 0
          ? requirement.acceptanceCriteria.map((ac) => ({ value: ac }))
          : [{ value: "" }],
      priority: requirement.priority ?? "medium",
      impact: requirement.impact ?? "",
      dependencies: requirement.dependencies ?? "",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "acceptanceCriteria",
  });

  return (
    <form className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="title">Título</Label>
        <Input id="title" {...register("title")} />
        {errors.title && (
          <p className="text-sm text-destructive">{errors.title.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Descripción</Label>
        <Controller
          control={control}
          name="description"
          render={({ field }) => (
            <RichTextEditor
              content={field.value}
              onChange={field.onChange}
              placeholder="Describí el requerimiento en detalle..."
            />
          )}
        />
        {errors.description && (
          <p className="text-sm text-destructive">{errors.description.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="scope">Alcance</Label>
        <Controller
          control={control}
          name="scope"
          render={({ field }) => (
            <RichTextEditor
              content={field.value || ""}
              onChange={field.onChange}
              placeholder="Alcance incluido y excluido..."
            />
          )}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Prioridad</Label>
          <Controller
            control={control}
            name="priority"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(priorityLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.priority && (
            <p className="text-sm text-destructive">{errors.priority.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="impact">Impacto</Label>
          <Input id="impact" {...register("impact")} placeholder="Alto / Medio / Bajo" />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="dependencies">Dependencias</Label>
        <Input
          id="dependencies"
          {...register("dependencies")}
          placeholder="REQ-001, Servicio X, API Y"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-medium">Criterios de aceptación</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => append({ value: "" })}
          >
            <Plus className="h-4 w-4" />
            Agregar
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {fields.map((field, index) => (
            <div key={field.id} className="flex items-center gap-2">
              <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="flex-1">
                <Input
                  {...register(`acceptanceCriteria.${index}.value`)}
                  placeholder={`Criterio ${index + 1}`}
                />
                {errors.acceptanceCriteria?.[index]?.value && (
                  <p className="text-xs text-destructive mt-1">
                    {errors.acceptanceCriteria[index].value?.message}
                  </p>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => (fields.length > 1 ? remove(index) : null)}
                disabled={fields.length <= 1}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          type="button"
          onClick={handleSubmit(onSave)}
          disabled={isSaving || isApproving || !isDirty}
        >
          {isSaving ? "Guardando..." : "Guardar"}
        </Button>
        <Button
          type="button"
          onClick={handleSubmit(onSaveAndApprove)}
          disabled={isSaving || isApproving}
        >
          {isApproving ? "Aprobando..." : "Guardar y aprobar"}
        </Button>
      </div>
    </form>
  );
}
