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
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/shared/data-table";
import { SearchInput } from "@/components/shared/search-input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RoleGuard } from "@/components/shared/role-guard";
import {
  UserPlus,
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
  useUsers,
  useInviteUser,
  useUpdateUser,
  useDeleteUser,
  type User,
} from "@/hooks/admin/use-users";
import { useRoles } from "@/hooks/admin/use-roles";
import { useOrganizations } from "@/hooks/admin/use-organizations";
import { useAuth } from "@/hooks/use-auth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const inviteSchema = z.object({
  email: z.string().email("Email inválido"),
  name: z.string().min(1, "Requerido"),
  role: z.string().min(1, "Seleccioná un rol"),
  organizationId: z.string().optional(),
});

const editSchema = z.object({
  name: z.string().min(1, "Requerido"),
  roles: z.string().min(1, "Seleccioná un rol"),
});

type InviteForm = z.infer<typeof inviteSchema>;
type EditForm = z.infer<typeof editSchema>;

export default function UsersPage() {
  const { can } = useAuth();
  const hasAllAccess = can("*:*");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(1);

  const { data: rolesData } = useRoles();
  const { data: orgsData } = useOrganizations();
  const availableRoles = (rolesData ?? []).map((r: any) => r.name ?? r);
  const ROLES = availableRoles.length > 0 ? availableRoles : [];
  const [showInvite, setShowInvite] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const { data, isLoading, isError, refetch } = useUsers({ search, role: roleFilter !== "all" ? roleFilter : undefined, page });
  const inviteUser = useInviteUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();

  const inviteForm = useForm<InviteForm>({ resolver: zodResolver(inviteSchema), defaultValues: { email: "", name: "", role: "" } });
  const editForm = useForm<EditForm>({ resolver: zodResolver(editSchema) });

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const roleVariant = (role: string) => {
    if (role) return "default" as const;
    return "outline" as const;
  };

  const columns: Column<User>[] = [
    {
      key: "name",
      header: "Usuario",
      sortable: true,
      render: (u) => (
        <div>
          <p className="font-medium">{u.name}</p>
          <p className="text-xs text-muted-foreground">{u.email}</p>
        </div>
      ),
    },
    {
      key: "roles",
      header: "Roles",
      render: (u) => (
        <div className="flex flex-wrap gap-1">
          {u.roles.map((r) => (
            <Badge key={r} variant={roleVariant(r)} className="text-[10px]">{r}</Badge>
          ))}
        </div>
      ),
    },
    {
      key: "organizationId",
      header: "Organización",
      render: (u) => <span className="text-xs font-mono">{u.organizationId?.slice(0, 8) ?? "-"}</span>,
    },
    {
      key: "actions",
      header: "",
      className: "w-10",
      render: (u) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Acciones">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => {
                editForm.reset({
                  name: u.name,
                  roles: u.roles[0] ?? "",
                });
                setEditUser(u);
              }}
            >
              <Pencil className="mr-2 h-4 w-4" />
              Editar
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => setDeleteTarget(u)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Eliminar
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
          <h1 className="text-2xl font-bold tracking-tight">Usuarios</h1>
          <p className="text-sm text-muted-foreground">Gestión de usuarios de la plataforma</p>
        </div>
        <RoleGuard permission="admin_users:invitar">
          <Button onClick={() => setShowInvite(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Invitar usuario
          </Button>
        </RoleGuard>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput placeholder="Buscar usuarios..." value={search} onChange={setSearch} className="w-full sm:max-w-sm pl-9" />
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-[160px]" aria-label="Filtrar por rol">
            <SelectValue placeholder="Filtrar por rol" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los roles</SelectItem>
            {ROLES.map((r) => (
              <SelectItem key={r} value={r}>{r}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Todos los usuarios</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={data?.data ?? []}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => refetch()}
            emptyMessage="No se encontraron usuarios"
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={handleSort}
            page={page}
            totalPages={data?.totalPages ?? 1}
            onPageChange={setPage}
            cardRenderer={(u) => (
              <Card className="hover:bg-accent/50 transition-colors">
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{u.name}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {u.roles.map((r) => (
                      <Badge key={r} variant={roleVariant(r)} className="text-[10px]">{r}</Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          />
        </CardContent>
      </Card>

      <Dialog open={showInvite} onOpenChange={setShowInvite}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invitar usuario</DialogTitle>
            <DialogDescription>Enviar invitación por email</DialogDescription>
          </DialogHeader>
          <form onSubmit={inviteForm.handleSubmit(async (d) => { await inviteUser.mutateAsync(d); setShowInvite(false); inviteForm.reset(); })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="inv-email">Email</Label>
              <Input id="inv-email" {...inviteForm.register("email")} placeholder="usuario@email.com" />
              {inviteForm.formState.errors.email && <p className="text-xs text-destructive">{inviteForm.formState.errors.email.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="inv-name">Nombre</Label>
              <Input id="inv-name" {...inviteForm.register("name")} placeholder="Nombre completo" />
              {inviteForm.formState.errors.name && <p className="text-xs text-destructive">{inviteForm.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="inv-role">Rol</Label>
              <Select onValueChange={(v) => inviteForm.setValue("role", v)}>
                <SelectTrigger id="inv-role" aria-label="Rol">
                  <SelectValue placeholder="Seleccionar rol" />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {inviteForm.formState.errors.role && <p className="text-xs text-destructive">{inviteForm.formState.errors.role.message}</p>}
            </div>
            {hasAllAccess && (
            <div className="space-y-2">
              <Label htmlFor="inv-org">Organización</Label>
              <Select onValueChange={(v) => inviteForm.setValue("organizationId", v)}>
                <SelectTrigger id="inv-org" aria-label="Organización">
                  <SelectValue placeholder="Misma del usuario actual" />
                </SelectTrigger>
                <SelectContent>
                  {(orgsData?.data ?? []).map((org: any) => (
                    <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowInvite(false)} disabled={inviteUser.isPending}>Cancelar</Button>
              <Button type="submit" disabled={inviteUser.isPending}>
                {inviteUser.isPending ? "Enviando..." : "Enviar invitación"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editUser} onOpenChange={(v) => { if (!v) setEditUser(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar usuario</DialogTitle>
            <DialogDescription>{editUser?.email}</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(async (d) => {
            if (!editUser) return;
            await updateUser.mutateAsync({ id: editUser.id, name: d.name, roles: [d.roles] });
            setEditUser(null);
          })} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nombre</Label>
              <Input id="edit-name" {...editForm.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-role">Rol</Label>
              <Select onValueChange={(v) => editForm.setValue("roles", v)} value={editForm.watch("roles")}>
                <SelectTrigger id="edit-role" aria-label="Rol">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditUser(null)} disabled={updateUser.isPending}>Cancelar</Button>
              <Button type="submit" disabled={updateUser.isPending}>
                {updateUser.isPending ? "Guardando..." : "Guardar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}
        title="Eliminar usuario"
        description={`¿Estás seguro de eliminar a ${deleteTarget?.name}? Esta acción no se puede deshacer.`}
        variant="destructive"
        confirmLabel="Eliminar"
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteUser.mutateAsync(deleteTarget.id);
          setDeleteTarget(null);
        }}
        loading={deleteUser.isPending}
      />
    </div>
  );
}
