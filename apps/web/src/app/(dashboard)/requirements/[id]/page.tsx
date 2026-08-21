"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Edit3,
  CheckCircle,
  XCircle,
  Link2,
  Eye,
  MessageSquare,
  AlertTriangle,
  RotateCw,
  Play,
  CircleDot,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import {
  useRequirement,
  useUpdateRequirement,
  useApproveRequirement,
  useRejectRequirement,
  useLinkIssue,
  useRequestClarification,
} from "@/hooks/use-requirements";
import { RequirementEditor } from "@/components/requirements/requirement-editor";
import { CompareView } from "@/components/requirements/compare-view";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRepositories } from "@/hooks/use-repositories";
import { SearchInput } from "@/components/shared/search-input";
import { useSearchIssues } from "@/hooks/use-requirements";
import { useDebounce } from "@/hooks/use-debounce";

const statusVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "secondary",
  "in-review": "outline",
  approved: "default",
  rejected: "destructive",
  "in-progress": "default",
  done: "secondary",
};

const statusLabel: Record<string, string> = {
  draft: "Borrador",
  "in-review": "En revisión",
  approved: "Aprobado",
  rejected: "Rechazado",
  "in-progress": "En progreso",
  done: "Completado",
};

const priorityLabel: Record<string, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  critical: "Crítica",
};

export default function RequirementDetailPage() {
  const params = useParams<{ id: string }>();
  const { user, can } = useAuth();
  const { data: requirement, isLoading, isError, refetch } = useRequirement(params.id);
  const updateReq = useUpdateRequirement();
  const approveReq = useApproveRequirement();
  const rejectReq = useRejectRequirement();
  const linkIssue = useLinkIssue();
  const requestClarif = useRequestClarification();
  const { data: repositories } = useRepositories();

  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState("detail");
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showLinkIssueDialog, setShowLinkIssueDialog] = useState(false);
  const [showClarifDialog, setShowClarifDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [issueRepoId, setIssueRepoId] = useState("");
  const [issueSearch, setIssueSearch] = useState("");
  const [selectedIssue, setSelectedIssue] = useState<number | null>(null);
  const [clarifQuestion, setClarifQuestion] = useState("");
  const [approveRepoId, setApproveRepoId] = useState("");

  const debouncedIssueSearch = useDebounce(issueSearch, 350);
  const selectedRepo = (repositories ?? []).find((r) => r.id === issueRepoId);
  const selectedRepoPath = selectedRepo?.fullPath ?? "";
  const { data: searchResults, isLoading: issuesLoading } = useSearchIssues(
    requirement?.id ?? "",
    selectedRepoPath,
    debouncedIssueSearch,
  );

  const canEdit =
    requirement &&
    (requirement.status === "draft" || requirement.status === "in-review") &&
    can("requirements:editar");

  const canApprove = can("requirements:aprobar");

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
          <Skeleton className="h-60 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !requirement) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <AlertTriangle className="h-12 w-12 text-muted-foreground/50" />
        <p className="text-sm text-muted-foreground">
          {isError ? "Error al cargar el requerimiento" : "Requerimiento no encontrado"}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RotateCw className="mr-2 h-4 w-4" />
            Reintentar
          </Button>
          <Link href="/requirements">
            <Button variant="outline" size="sm">
              Volver
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/requirements">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">
            {isEditing ? `Editando ${requirement.id}` : `Requerimiento ${requirement.id}`}
          </h1>
          <p className="text-sm text-muted-foreground">{requirement.title}</p>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && (
            <Button
              variant={isEditing ? "default" : "outline"}
              size="sm"
              onClick={() => setIsEditing(!isEditing)}
            >
              {isEditing ? (
                <>
                  <Eye className="mr-2 h-4 w-4" />
                  Ver
                </>
              ) : (
                <>
                  <Edit3 className="mr-2 h-4 w-4" />
                  Editar
                </>
              )}
            </Button>
          )}

          {requirement.status === "approved" && (
            <Link href={`/tasks?create=true&requirementId=${requirement.id}`}>
              <Button variant="default" size="sm">
                <Play className="mr-2 h-4 w-4" />
                Crear tarea
              </Button>
            </Link>
          )}

          {canApprove && !isEditing && requirement.status !== "approved" && (
            <Button
              variant="default"
              size="sm"
              onClick={() => setShowApproveDialog(true)}
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              Aprobar
            </Button>
          )}

          {canApprove && !isEditing && requirement.status !== "rejected" && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setShowRejectDialog(true)}
            >
              <XCircle className="mr-2 h-4 w-4" />
              Rechazar
            </Button>
          )}
        </div>
      </div>

      {isEditing ? (
        <Card>
          <CardContent className="pt-6">
            <RequirementEditor
              requirement={requirement}
              onSave={async (data) => {
                await updateReq.mutateAsync({
                  id: requirement.id,
                  title: data.title,
                  description: data.description,
                  scope: data.scope || undefined,
                  acceptanceCriteria: data.acceptanceCriteria.map((ac) => ac.value),
                  priority: data.priority,
                  impact: data.impact || undefined,
                  dependencies: data.dependencies || undefined,
                });
                setIsEditing(false);
              }}
              onSaveAndApprove={async (data) => {
                await updateReq.mutateAsync({
                  id: requirement.id,
                  title: data.title,
                  description: data.description,
                  scope: data.scope || undefined,
                  acceptanceCriteria: data.acceptanceCriteria.map((ac) => ac.value),
                  priority: data.priority,
                  impact: data.impact || undefined,
                  dependencies: data.dependencies || undefined,
                });
                await approveReq.mutateAsync({ id: requirement.id });
                setIsEditing(false);
              }}
              onCancel={() => setIsEditing(false)}
              isSaving={updateReq.isPending}
              isApproving={approveReq.isPending}
            />
          </CardContent>
        </Card>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="detail">Detalle</TabsTrigger>
            <TabsTrigger value="compare">
              <Eye className="mr-2 h-4 w-4" />
              Comparar
            </TabsTrigger>
          </TabsList>

          <TabsContent value="detail" className="mt-4">
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Descripción</CardTitle>
                  </CardHeader>
                  <CardContent className="prose prose-sm max-w-none text-sm">
                    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]}>
                      {requirement.description || "Sin descripción"}
                    </ReactMarkdown>
                  </CardContent>
                </Card>

                {requirement.scope && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Alcance</CardTitle>
                    </CardHeader>
                  <CardContent className="prose prose-sm max-w-none text-sm">
                    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]}>
                      {requirement.scope}
                    </ReactMarkdown>
                  </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle>Criterios de aceptación</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {requirement.acceptanceCriteria &&
                    requirement.acceptanceCriteria.length > 0 ? (
                      <ul className="list-inside list-disc space-y-2 text-sm">
                        {requirement.acceptanceCriteria.map((ac, i) => (
                          <li key={i}>{ac}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Sin criterios de aceptación definidos.
                      </p>
                    )}
                  </CardContent>
                </Card>

                {requirement.questions && requirement.questions.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4" />
                        Preguntas
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {requirement.questions.map((q) => (
                        <div
                          key={q.id}
                          className="rounded-lg border p-3 text-sm"
                        >
                          <div className="flex items-center justify-between">
                            <p className="font-medium">{q.question}</p>
                            <Badge
                              variant={
                                q.status === "pending" ? "outline" : "secondary"
                              }
                            >
                              {q.status === "pending"
                                ? "Pendiente"
                                : "Respondida"}
                            </Badge>
                          </div>
                          {q.answer && (
                            <p className="mt-2 text-muted-foreground">
                              {q.answer}
                            </p>
                          )}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}

                {requirement.linkedIssue && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Link2 className="h-4 w-4" />
                        Issue vinculada
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm">
                        Issue #
                        {requirement.linkedIssue.issueNumber} en{" "}
                        <span className="font-mono">
                          {requirement.linkedIssue.repoFullPath}
                        </span>
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>

              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm font-medium">Información</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div>
                        <span className="text-xs text-muted-foreground">Estado</span>
                        <Badge
                          variant={statusVariant[requirement.status] ?? "outline"}
                          className="ml-2"
                        >
                          {statusLabel[requirement.status] ?? requirement.status}
                        </Badge>
                      </div>
                      <Separator />
                      <div>
                        <span className="text-xs text-muted-foreground">Prioridad</span>
                        <Badge
                          variant="outline"
                          className={`ml-2 ${
                            requirement.priority === "critical"
                              ? "border-red-500 text-red-500"
                              : requirement.priority === "high"
                                ? "border-orange-500 text-orange-500"
                                : ""
                          }`}
                        >
                          {priorityLabel[requirement.priority] ?? requirement.priority}
                        </Badge>
                      </div>
                      {requirement.impact && (
                        <>
                          <Separator />
                          <div>
                            <span className="text-xs text-muted-foreground">Impacto</span>
                            <p className="text-sm">{requirement.impact}</p>
                          </div>
                        </>
                      )}
                      {requirement.dependencies && (
                        <>
                          <Separator />
                          <div>
                            <span className="text-xs text-muted-foreground">Dependencias</span>
                            <p className="text-sm font-mono text-xs">
                              {requirement.dependencies}
                            </p>
                          </div>
                        </>
                      )}
                      <Separator />
                      <div>
                        <span className="text-xs text-muted-foreground">Creado</span>
                        <p className="text-sm">
                          {new Date(requirement.createdAt).toLocaleDateString("es-AR")}
                        </p>
                      </div>
                      <Separator />
                      <div>
                        <span className="text-xs text-muted-foreground">Actualizado</span>
                        <p className="text-sm">
                          {new Date(requirement.updatedAt).toLocaleDateString("es-AR")}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm font-medium">Acciones</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-start"
                      onClick={() => setShowLinkIssueDialog(true)}
                    >
                      <Link2 className="mr-2 h-4 w-4" />
                      Vincular Issue
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-start"
                      onClick={() => setShowClarifDialog(true)}
                    >
                      <MessageSquare className="mr-2 h-4 w-4" />
                      Solicitar aclaración
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm font-medium">
                      Tareas vinculadas
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      No hay tareas vinculadas aún.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="compare" className="mt-4">
            {requirement.conversation?.messages ? (
              <CompareView
                requirement={requirement}
                messages={requirement.conversation.messages}
              />
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center gap-3 py-12">
                  <Eye className="h-12 w-12 text-muted-foreground/50" />
                  <p className="text-sm text-muted-foreground">
                    No hay conversación original asociada a este requerimiento.
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* Approve Dialog */}
      <Dialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aprobar requerimiento</DialogTitle>
            <DialogDescription>
              ¿Confirmas la aprobación de {requirement.title || requirement.id}?
              Esto permitirá crear tareas basadas en este requerimiento.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="approve-repo">Repositorio destino</Label>
            <Select value={approveRepoId} onValueChange={setApproveRepoId}>
              <SelectTrigger id="approve-repo">
                <SelectValue placeholder="Seleccioná un repositorio" />
              </SelectTrigger>
              <SelectContent>
                {(repositories ?? []).map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Se creará un issue automáticamente en este repositorio al aprobar.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowApproveDialog(false)}
            >
              Cancelar
            </Button>
            <Button
              onClick={async () => {
                await approveReq.mutateAsync({
                  id: requirement.id,
                  repositoryId: approveRepoId || undefined,
                });
                setShowApproveDialog(false);
              }}
              disabled={approveReq.isPending}
            >
              {approveReq.isPending ? "Aprobando..." : "Confirmar aprobación"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rechazar requerimiento</DialogTitle>
            <DialogDescription>
              Indicá el motivo del rechazo para {requirement.title || requirement.id}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reject-reason">Motivo</Label>
            <Textarea
              id="reject-reason"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explicá por qué se rechaza..."
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowRejectDialog(false);
                setRejectReason("");
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                await rejectReq.mutateAsync({
                  id: requirement.id,
                  reason: rejectReason,
                });
                setShowRejectDialog(false);
                setRejectReason("");
              }}
              disabled={rejectReq.isPending || !rejectReason.trim()}
            >
              {rejectReq.isPending ? "Rechazando..." : "Confirmar rechazo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Link Issue Dialog */}
      <Dialog open={showLinkIssueDialog} onOpenChange={(open) => { setShowLinkIssueDialog(open); if (!open) { setSelectedIssue(null); setIssueSearch(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Vincular Issue</DialogTitle>
            <DialogDescription>
              Buscá y elegí un issue existente para asociarlo a este requerimiento.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="issue-repo-select">Repositorio</Label>
              <Select value={issueRepoId} onValueChange={(v) => { setIssueRepoId(v); setSelectedIssue(null); setIssueSearch(""); }}>
                <SelectTrigger id="issue-repo-select">
                  <SelectValue placeholder="Seleccioná un repositorio" />
                </SelectTrigger>
                <SelectContent>
                  {(repositories ?? []).map((r) => (
                    <SelectItem key={r.id} value={r.id}>{r.fullPath}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {issueRepoId && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="issue-search">Buscar issue</Label>
                  <SearchInput
                    id="issue-search"
                    placeholder="Buscá por título o número..."
                    value={issueSearch}
                    onChange={setIssueSearch}
                  />
                </div>

                <div className="max-h-64 overflow-y-auto rounded-md border">
                  {issuesLoading ? (
                    <div className="p-4 space-y-2">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-10 w-full" />
                      ))}
                    </div>
                  ) : (searchResults?.length ?? 0) === 0 ? (
                    <div className="p-4 text-sm text-muted-foreground text-center">
                      No se encontraron issues abiertos en este repositorio.
                    </div>
                  ) : (
                    searchResults?.map((issue) => (
                      <button
                        key={issue.number}
                        type="button"
                        className={`flex w-full items-center gap-3 border-b px-3 py-2.5 text-left text-sm hover:bg-accent/50 last:border-0 ${selectedIssue === issue.number ? "bg-accent" : ""}`}
                        onClick={() => setSelectedIssue(issue.number)}
                      >
                        <CircleDot className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="flex-1 truncate">{issue.title}</span>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">#{issue.number}</span>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowLinkIssueDialog(false);
                setSelectedIssue(null);
                setIssueSearch("");
                setIssueRepoId("");
              }}
            >
              Cancelar
            </Button>
            <Button
              onClick={async () => {
                if (!selectedIssue || !selectedRepoPath) return;
                await linkIssue.mutateAsync({
                  id: requirement.id,
                  issueNumber: selectedIssue,
                  repoFullPath: selectedRepoPath,
                });
                setShowLinkIssueDialog(false);
                setSelectedIssue(null);
                setIssueSearch("");
                setIssueRepoId("");
              }}
              disabled={linkIssue.isPending || !selectedIssue || !selectedRepoPath}
            >
              {linkIssue.isPending ? "Vinculando..." : "Vincular"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Request Clarification Dialog */}
      <Dialog open={showClarifDialog} onOpenChange={setShowClarifDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Solicitar aclaración</DialogTitle>
            <DialogDescription>
              Escribí tu consulta sobre {requirement.title || requirement.id}. Un analista la responderá
              a la brevedad.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="clarif-question">Tu consulta</Label>
            <Textarea
              id="clarif-question"
              rows={3}
              value={clarifQuestion}
              onChange={(e) => setClarifQuestion(e.target.value)}
              placeholder="¿Podrías aclarar...?"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowClarifDialog(false);
                setClarifQuestion("");
              }}
            >
              Cancelar
            </Button>
            <Button
              onClick={async () => {
                await requestClarif.mutateAsync({
                  id: requirement.id,
                  question: clarifQuestion,
                });
                setShowClarifDialog(false);
                setClarifQuestion("");
              }}
              disabled={requestClarif.isPending || !clarifQuestion.trim()}
            >
              {requestClarif.isPending ? "Enviando..." : "Enviar consulta"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
