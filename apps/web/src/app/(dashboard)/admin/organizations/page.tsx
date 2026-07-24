"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, type Column } from "@/components/shared/data-table";
import { SearchInput } from "@/components/shared/search-input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  Plus,
  Trash2,
  Pencil,
  MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useOrganizations,
  useCreateOrganization,
  useUpdateOrganization,
  useDeleteOrganization,
  type Organization,
} from "@/hooks/admin/use-organizations";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const orgSchema = z.object({
  name: z.string().min(1, "Requerido"),
  slug: z.string().min(1, "Requerido").regex(/^[a-z0-9-]+$/, "Solo minúsculas, números y guiones"),
  plan: z.string(),
});

type OrgForm = z.infer<typeof orgSchema>;

const PLANS = ["free", "starter", "pro", "enterprise"];

export default function OrganizationsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [showCreate, setShowCreate] = useState(false);
  const [editOrg, setEditOrg] = useState<Organization | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Organization | null>(null);

  const { data, isLoading, isError, refetch } = useOrganizations({ search, page });
  const createOrg = useCreateOrganization();
  const updateOrg = useUpdateOrganization();
  const deleteOrg = useDeleteOrganization();

  const form = useForm<OrgForm>({ resolver: zodResolver(orgSchema), defaultValues: { name: "", slug: "", plan: "free" } });
  const editForm = useForm<OrgForm>({ resolver: zodResolver(orgSchema) });

  const handleSort = (key: string) => {
    if (sortKey === key) { setSortDir(sortDir === "asc" ? "desc" : "asc"); } else { setSortKey(key); setSortDir("asc"); }
  };

  const columns: Column<Organization>[] = [
    {
      key: "name",
      header: "Organización",
      sortable: true,
      render: (o) => (
        <div>
          <p className="font-medium">{o.name}</p>
          <p className="text-xs text-muted-foreground">{o.slug}</p>
        </div>
      ),
    },
    {
      key: "plan",
      header: "Plan",
      render: (o) => <StatusBadge status={o.plan} />,
    },
    {
      key: "actions",
      header: "",
      className: "w-10",
      render: (o) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Acciones">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => { editForm.reset({ name: o.name, slug: o.slug, plan: o.plan }); setEditOrg(o); }}>
              <Pencil className="mr-2 h-4 w-4" />Editar
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(o)}>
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
          <h1 className="text-2xl font-bold tracking-tight">Organizaciones</h1>
          <p className="text-sm text-muted-foreground">Gestión de organizaciones</p>
        </div>
        <Button onClick={() => { form.reset({ name: "", slug: "", plan: "free" }); setShowCreate(true); }}>
          <Plus className="mr-2 h-4 w-4" />Nueva organización
        </Button>
      </div>

      <SearchInput placeholder="Buscar organizaciones..." value={search} onChange={setSearch} className="w-full sm:max-w-sm pl-9" />

      <Card>
        <CardHeader><CardTitle>Todas las organizaciones</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={data?.data ?? []}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => refetch()}
            emptyMessage="No se encontraron organizaciones"
            sortKey={sortKey} sortDir={sortDir} onSort={handleSort}
            page={page} totalPages={data?.totalPages ?? 1} onPageChange={setPage}
            cardRenderer={(o) => (
              <Card className="hover:bg-accent/50 transition-colors">
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{o.name}</p>
                      <p className="text-xs text-muted-foreground">{o.slug}</p>
                    </div>
                    <StatusBadge status={o.plan} />
                  </div>
                </CardContent>
              </Card>
            )}
          />
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Crear organización</DialogTitle>
            <DialogDescription>Registrar una nueva organización en la plataforma</DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(async (d) => { await createOrg.mutateAsync({ ...d, ownerEmail: "" }); setShowCreate(false); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="org-name">Nombre</Label>
              <Input id="org-name" {...form.register("name")} />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="org-slug">Slug</Label>
              <Input id="org-slug" {...form.register("slug")} placeholder="mi-empresa" />
              {form.formState.errors.slug && <p className="text-xs text-destructive">{form.formState.errors.slug.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="org-plan">Plan</Label>
              <Select onValueChange={(v) => form.setValue("plan", v)} defaultValue="free">
                <SelectTrigger id="org-plan" aria-label="Plan">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLANS.map((p) => (<SelectItem key={p} value={p}>{p}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)} disabled={createOrg.isPending}>Cancelar</Button>
              <Button type="submit" disabled={createOrg.isPending}>{createOrg.isPending ? "Creando..." : "Crear"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editOrg} onOpenChange={(v) => { if (!v) setEditOrg(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar organización</DialogTitle>
            <DialogDescription>{editOrg?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(async (d) => { if (!editOrg) return; await updateOrg.mutateAsync({ id: editOrg.id, ...d }); setEditOrg(null); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-org-name">Nombre</Label>
              <Input id="edit-org-name" {...editForm.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-org-slug">Slug</Label>
              <Input id="edit-org-slug" {...editForm.register("slug")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-org-plan">Plan</Label>
              <Select onValueChange={(v) => editForm.setValue("plan", v)} value={editForm.watch("plan")}>
                <SelectTrigger id="edit-org-plan" aria-label="Plan"><SelectValue /></SelectTrigger>
                <SelectContent>{PLANS.map((p) => (<SelectItem key={p} value={p}>{p}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOrg(null)} disabled={updateOrg.isPending}>Cancelar</Button>
              <Button type="submit" disabled={updateOrg.isPending}>{updateOrg.isPending ? "Guardando..." : "Guardar"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}
        title="Eliminar organización"
        description={`¿Eliminar ${deleteTarget?.name}? Esta acción es irreversible.`}
        variant="destructive"
        confirmLabel="Eliminar"
        onConfirm={async () => { if (!deleteTarget) return; await deleteOrg.mutateAsync(deleteTarget.id); setDeleteTarget(null); }}
        loading={deleteOrg.isPending}
      />
    </div>
  );
}
