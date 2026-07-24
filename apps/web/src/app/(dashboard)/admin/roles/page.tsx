"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, Shield, Save, Search } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface ModuleInfo {
  module: string;
  label: string;
  group?: string;
  icon: string;
  permissions: Record<string, string>;
}

interface Role {
  id: string;
  name: string;
  description?: string;
  isSystem: boolean;
  matrix?: ModulePermissionMatrix[];
}

interface ModulePermissionMatrix {
  module: string;
  label: string;
  group?: string;
  permissions: Array<{ permission: string; granted: boolean }>;
}

export default function RolesPage() {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [selectedModule, setSelectedModule] = useState<string>("");
  const [checkedPerms, setCheckedPerms] = useState<Record<string, boolean>>({});
  const [groupFilter, setGroupFilter] = useState("all");
  const [searchModule, setSearchModule] = useState("");

  const { data: modules } = useQuery({
    queryKey: ["admin", "roles", "modules"],
    queryFn: () => api.get<ModuleInfo[]>("/admin/roles/modules"),
  });

  const { data: roles, isLoading } = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => api.get<Role[]>("/admin/roles"),
  });

  const { data: roleDetail } = useQuery({
    queryKey: ["admin", "roles", selectedRoleId],
    queryFn: () => api.get<Role>(`/admin/roles/${selectedRoleId}`),
    enabled: !!selectedRoleId,
  });

  const saveRole = useMutation({
    mutationFn: (data: { name: string; description?: string; permissions: Array<{ module: string; permission: string; granted: boolean }> }) => {
      if (selectedRoleId) {
        return api.patch(`/admin/roles/${selectedRoleId}`, data);
      }
      return api.post("/admin/roles", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      toast({ title: "Rol guardado" });
      setEditOpen(false);
      setNewName("");
      setNewDesc("");
      setSelectedRoleId(null);
    },
  });

  const deleteRole = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/roles/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      toast({ title: "Rol eliminado" });
    },
  });

  const handleEditRole = (role: Role) => {
    setSelectedRoleId(role.id);
    setNewName(role.name);
    setNewDesc(role.description || "");
    setSelectedModule("");
    setEditOpen(true);
  };

  const handleNewRole = () => {
    setSelectedRoleId(null);
    setNewName("");
    setNewDesc("");
    setSelectedModule("");
    setCheckedPerms({});
    setEditOpen(true);
  };

  const togglePerm = (module: string, perm: string) => {
    const key = `${module}:${perm}`;
    setCheckedPerms((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    if (roleDetail?.matrix) {
      const perms: Record<string, boolean> = {};
      for (const m of roleDetail.matrix) {
        for (const p of m.permissions) {
          perms[`${m.module}:${p.permission}`] = p.granted;
        }
      }
      setCheckedPerms(perms);
    }
  }, [roleDetail]);

  const handleSave = () => {
    const permissions: Array<{ module: string; permission: string; granted: boolean }> = [];
    for (const [key, granted] of Object.entries(checkedPerms)) {
      const [mod, perm] = key.split(":");
      permissions.push({ module: mod!, permission: perm!, granted });
    }
    saveRole.mutate({ name: newName, description: newDesc, permissions });
  };

  const modulesList = modules || [];
  const filteredModules = modulesList.filter((m) => {
    if (searchModule && !m.label.toLowerCase().includes(searchModule.toLowerCase())) return false;
    if (groupFilter !== "all" && !m.module.startsWith(groupFilter)) return false;
    return true;
  });



  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Roles y Permisos</h1>
          <p className="text-muted-foreground">Gestiona roles y asigna permisos por módulo</p>
        </div>
        <Button onClick={handleNewRole}>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo rol
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      ) : (
        <div className="grid gap-4">
          {roles?.map((role) => (
            <Card key={role.id} className="hover:bg-muted/30 transition-colors">
              <CardHeader className="flex flex-row items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <Shield className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="text-base">{role.name}</CardTitle>
                    {role.description && <CardDescription>{role.description}</CardDescription>}
                  </div>
                  {role.isSystem && <Badge variant="secondary">Sistema</Badge>}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => handleEditRole(role)}>Editar</Button>
                  {!role.isSystem && (
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteRole.mutate(role.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedRoleId ? "Editar rol" : "Nuevo rol"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nombre del rol</Label>
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ej: Editor" />
              </div>
              <div className="space-y-2">
                <Label>Descripción</Label>
                <Input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Descripción del rol" />
              </div>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Buscar módulo..." className="pl-8 h-8 text-sm" value={searchModule} onChange={(e) => setSearchModule(e.target.value)} />
              </div>
              <Tabs value={groupFilter} onValueChange={setGroupFilter}>
                <TabsList className="h-8">
                  <TabsTrigger value="all" className="text-xs">Todos</TabsTrigger>
                  <TabsTrigger value="admin_" className="text-xs">Admin</TabsTrigger>
                  <TabsTrigger value="general" className="text-xs">General</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="border rounded-lg">
              {filteredModules.map((mod) => (
                <div key={mod.module} className="border-b last:border-0">
                  <div
                    className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted/50"
                    onClick={() => setSelectedModule(selectedModule === mod.module ? "" : mod.module)}
                  >
                    <span className="text-sm font-medium flex-1">{mod.label}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {Object.entries(checkedPerms).filter(([k, v]) => k.startsWith(mod.module + ":") && v).length}
                    </Badge>
                  </div>
                  {selectedModule === mod.module && (
                    <div className="px-4 pb-3 grid grid-cols-3 gap-2">
                      {Object.entries(mod.permissions).map(([perm, label]) => (
                        <div key={perm} className="flex items-center gap-2 py-1">
                          <Checkbox
                            id={`${mod.module}:${perm}`}
                            checked={!!checkedPerms[`${mod.module}:${perm}`]}
                            onCheckedChange={() => togglePerm(mod.module, perm)}
                          />
                          <Label htmlFor={`${mod.module}:${perm}`} className="text-xs cursor-pointer">
                            {label as string}
                          </Label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <Button onClick={handleSave} className="w-full" disabled={!newName || saveRole.isPending}>
              <Save className="mr-2 h-4 w-4" />
              {saveRole.isPending ? "Guardando..." : "Guardar rol"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
