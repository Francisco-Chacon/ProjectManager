"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { DataTable, type Column } from "@/components/shared/data-table";
import { SearchInput } from "@/components/shared/search-input";
import {
  ScrollText, Download, RotateCw,
} from "lucide-react";
import {
  useAuditEvents,
  type AuditEvent,
} from "@/hooks/admin/use-audit";
import { api } from "@/lib/api-client";

const ACTION_OPTIONS = ["all", "login", "logout", "create_requirement", "approve_requirement", "run_task", "create_pr", "access_denied", "invite_user", "update_role"];
const RESOURCE_TYPES = ["all", "auth", "requirement", "task", "repository", "project", "organization", "user", "skill"];

export default function AdminAuditPage() {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [resourceTypeFilter, setResourceTypeFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState("timestamp");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [exporting, setExporting] = useState(false);

  const { data, isLoading, isError, refetch } = useAuditEvents({
    search,
    action: actionFilter !== "all" ? actionFilter : undefined,
    resourceType: resourceTypeFilter !== "all" ? resourceTypeFilter : undefined,
    page,
    limit: 25,
  });

  const handleSort = (key: string) => {
    if (sortKey === key) { setSortDir(sortDir === "asc" ? "desc" : "asc"); } else { setSortKey(key); setSortDir("asc"); }
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const blob = await api.get<Blob>("/audit/events/export?format=csv");
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `audit-export-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      // toast handled by api client
    } finally {
      setExporting(false);
    }
  };

  const columns: Column<AuditEvent>[] = [
    {
      key: "timestamp", header: "Timestamp", sortable: true,
      render: (e) => (
        <div>
          <p className="font-mono text-xs">{new Date(e.timestamp).toLocaleString("es-AR")}</p>
        </div>
      ),
    },
    {
      key: "action", header: "Acción",
      render: (e) => <span className="font-mono text-xs">{e.action}</span>,
    },
    {
      key: "userId", header: "Usuario",
      render: (e) => <span className="text-xs font-mono">{e.userId?.slice(0, 12) ?? "-"}</span>,
    },
    {
      key: "resource", header: "Recurso",
      render: (e) => (
        <div>
          <p className="text-xs font-mono">{e.resource}</p>
          <p className="text-[10px] text-muted-foreground">{e.resourceType}</p>
        </div>
      ),
    },
    {
      key: "metadata", header: "Detalles",
      render: (e) => (
        <div className="max-w-[200px] truncate text-xs text-muted-foreground">
          {e.metadata ? JSON.stringify(e.metadata) : "-"}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Auditoría</h1>
          <p className="text-sm text-muted-foreground">Registro completo de acciones del sistema</p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={exporting}>
          <Download className="mr-2 h-4 w-4" />
          {exporting ? "Exportando..." : "Exportar CSV"}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput placeholder="Buscar en auditoría..." value={search} onChange={setSearch} className="w-full sm:max-w-sm pl-9" />
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-[160px]" aria-label="Filtrar por acción"><SelectValue placeholder="Acción" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las acciones</SelectItem>
            {ACTION_OPTIONS.filter((a) => a !== "all").map((a) => (<SelectItem key={a} value={a}>{a}</SelectItem>))}
          </SelectContent>
        </Select>
        <Select value={resourceTypeFilter} onValueChange={setResourceTypeFilter}>
          <SelectTrigger className="w-[160px]" aria-label="Filtrar por tipo de recurso"><SelectValue placeholder="Tipo recurso" /></SelectTrigger>
          <SelectContent>
            {RESOURCE_TYPES.map((rt) => (<SelectItem key={rt} value={rt}>{rt === "all" ? "Todos los tipos" : rt}</SelectItem>))}
          </SelectContent>
        </Select>
        <Button variant="ghost" size="icon" onClick={() => refetch()} aria-label="Refrescar">
          <RotateCw className="h-4 w-4" />
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScrollText className="h-5 w-5" />
            Registros de auditoría
            {data?.total !== undefined && (
              <span className="text-sm font-normal text-muted-foreground ml-auto">
                {data.total} eventos
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={data?.data ?? []}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => refetch()}
            errorMessage="Error al cargar eventos de auditoría"
            emptyMessage="No se encontraron eventos de auditoría"
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={handleSort}
            page={page}
            totalPages={data?.totalPages ?? 1}
            onPageChange={setPage}
            cardRenderer={(e) => (
              <Card className="hover:bg-accent/50 transition-colors">
                <CardContent className="pt-4 space-y-2">
                  <div className="font-mono text-xs text-muted-foreground">
                    {new Date(e.timestamp).toLocaleString("es-AR")}
                  </div>
                  <div>
                    <p className="font-medium text-sm font-mono">{e.action}</p>
                    <p className="text-xs text-muted-foreground">User: {e.userId?.slice(0, 12) ?? "-"}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {e.resource} &middot; {e.resourceType}
                  </p>
                </CardContent>
              </Card>
            )}
          />
        </CardContent>
      </Card>
    </div>
  );
}
