"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { DataTable, type Column } from "@/components/shared/data-table";
import { SearchInput } from "@/components/shared/search-input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  Plus, Trash2, Pencil, MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useBudgets, useCreateBudget, useUpdateBudget, useDeleteBudget,
  type Budget,
} from "@/hooks/admin/use-budgets";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const budgetSchema = z.object({
  name: z.string().min(1, "Requerido"),
  amount: z.coerce.number().min(0.01, "Debe ser mayor a 0"),
  period: z.string().default("monthly"),
});

type BudgetForm = z.infer<typeof budgetSchema>;

const PERIODS = ["daily", "weekly", "monthly", "quarterly", "yearly"];

export default function BudgetsPage() {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [showCreate, setShowCreate] = useState(false);
  const [editBudget, setEditBudget] = useState<Budget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Budget | null>(null);

  const { data, isLoading, isError, refetch } = useBudgets({ search });
  const createBudget = useCreateBudget();
  const updateBudget = useUpdateBudget();
  const deleteBudget = useDeleteBudget();

  const budgets = data ?? [];

  const form = useForm<BudgetForm>({ resolver: zodResolver(budgetSchema), defaultValues: { name: "", amount: 100, period: "monthly" } });
  const editForm = useForm<BudgetForm>({ resolver: zodResolver(budgetSchema) });

  const handleSort = (key: string) => {
    if (sortKey === key) { setSortDir(sortDir === "asc" ? "desc" : "asc"); } else { setSortKey(key); setSortDir("asc"); }
  };

  const getProgressColor = (used: number, amount: number) => {
    const pct = Math.min((used / amount) * 100, 100);
    if (pct >= 90) return "bg-red-500";
    if (pct >= 75) return "bg-yellow-500";
    return "bg-green-500";
  };

  const columns: Column<Budget>[] = [
    {
      key: "name", header: "Presupuesto", sortable: true,
      render: (b) => (
        <div>
          <p className="font-medium">{b.name}</p>
          <p className="text-xs text-muted-foreground capitalize">{b.period}</p>
        </div>
      ),
    },
    {
      key: "amount", header: "Límite / Usado",
      render: (b) => (
        <div className="min-w-[160px] space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono">{Number(b.used || 0).toFixed(2)}</span>
            <span className="text-muted-foreground">de {Number(b.amount || 0).toFixed(2)}</span>
          </div>
          <Progress
            value={Math.min((Number(b.used || 0) / Number(b.amount || 1)) * 100, 100)}
            className={`h-1.5 [&>div]:${getProgressColor(b.used, b.amount)}`}
          />
          <p className="text-[10px] text-muted-foreground">
            {Math.min(((Number(b.used || 0) / Number(b.amount || 1)) * 100), 100).toFixed(0)}% usado &middot; {b.period}
          </p>
        </div>
      ),
    },
    {
      key: "status", header: "Estado", sortable: true,
      render: (b) => <StatusBadge status={b.status} />,
    },
    {
      key: "actions", header: "", className: "w-10",
      render: (b) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Acciones"><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => {
              editForm.reset({ name: b.name, amount: b.amount, period: b.period });
              setEditBudget(b);
            }}>
              <Pencil className="mr-2 h-4 w-4" />Editar
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(b)}>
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
          <h1 className="text-2xl font-bold tracking-tight">Presupuestos</h1>
          <p className="text-sm text-muted-foreground">Límites de gasto por organización</p>
        </div>
        <Button onClick={() => { form.reset({ name: "", amount: 100, period: "monthly" }); setShowCreate(true); }}>
          <Plus className="mr-2 h-4 w-4" />Nuevo presupuesto
        </Button>
      </div>

      <SearchInput placeholder="Buscar presupuestos..." value={search} onChange={setSearch} className="w-full sm:max-w-sm pl-9" />

      {budgets.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total límites</CardTitle></CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{Number(budgets.reduce((acc, b) => acc + Number(b.amount || 0), 0)).toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total usado</CardTitle></CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{Number(budgets.reduce((acc, b) => acc + Number(b.used || 0), 0)).toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Excedidos</CardTitle></CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-destructive">{budgets.filter((b) => b.status === "exceeded").length}</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader><CardTitle>Todos los presupuestos ({budgets.length})</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            columns={columns} data={budgets}
            isLoading={isLoading} isError={isError} onRetry={() => refetch()}
            emptyMessage="No se encontraron presupuestos"
            sortKey={sortKey} sortDir={sortDir} onSort={handleSort}
            cardRenderer={(b) => {
              const pct = Math.min((Number(b.used || 0) / Number(b.amount || 1)) * 100, 100);
              return (
                <Card className="hover:bg-accent/50 transition-colors">
                  <CardContent className="pt-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{b.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{b.period}</p>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span>{Number(b.used || 0).toFixed(2)}</span>
                        <span className="text-muted-foreground">{Number(b.amount || 0).toFixed(2)}</span>
                      </div>
                      <Progress
                        value={pct}
                        className={`h-1.5 [&>div]:${getProgressColor(b.used, b.amount)}`}
                      />
                      <p className="text-[10px] text-muted-foreground">{pct.toFixed(0)}% &middot; {b.period}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            }}
          />
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Crear presupuesto</DialogTitle>
            <DialogDescription>Definir un límite de gasto</DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(async (d) => { await createBudget.mutateAsync(d); setShowCreate(false); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="bud-name">Nombre</Label>
              <Input id="bud-name" {...form.register("name")} />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="bud-amount">Límite</Label>
              <Input id="bud-amount" type="number" step="0.01" {...form.register("amount")} />
              {form.formState.errors.amount && <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="bud-period">Período</Label>
              <Select onValueChange={(v) => form.setValue("period", v)} value={form.watch("period")}>
                <SelectTrigger id="bud-period" aria-label="Período"><SelectValue /></SelectTrigger>
                <SelectContent>{PERIODS.map((p) => (<SelectItem key={p} value={p}>{p}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)} disabled={createBudget.isPending}>Cancelar</Button>
              <Button type="submit" disabled={createBudget.isPending}>{createBudget.isPending ? "Creando..." : "Crear"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editBudget} onOpenChange={(v) => { if (!v) setEditBudget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar presupuesto</DialogTitle>
            <DialogDescription>{editBudget?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(async (d) => { if (!editBudget) return; await updateBudget.mutateAsync({ id: editBudget.id, ...d }); setEditBudget(null); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-bud-name">Nombre</Label>
              <Input id="edit-bud-name" {...editForm.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-bud-amount">Límite</Label>
              <Input id="edit-bud-amount" type="number" step="0.01" {...editForm.register("amount")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-bud-period">Período</Label>
              <Select onValueChange={(v) => editForm.setValue("period", v)} value={editForm.watch("period")}>
                <SelectTrigger id="edit-bud-period" aria-label="Período"><SelectValue /></SelectTrigger>
                <SelectContent>{PERIODS.map((p) => (<SelectItem key={p} value={p}>{p}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditBudget(null)} disabled={updateBudget.isPending}>Cancelar</Button>
              <Button type="submit" disabled={updateBudget.isPending}>{updateBudget.isPending ? "Guardando..." : "Guardar"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}
        title="Eliminar presupuesto"
        description={`¿Eliminar ${deleteTarget?.name}? Esta acción es irreversible.`}
        variant="destructive" confirmLabel="Eliminar"
        onConfirm={async () => { if (!deleteTarget) return; await deleteBudget.mutateAsync(deleteTarget.id); setDeleteTarget(null); }}
        loading={deleteBudget.isPending}
      />
    </div>
  );
}
