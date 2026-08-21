"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { ChatMessage } from "@/components/chat/chat-message";
import { ChatInput } from "@/components/chat/chat-input";
import { ModelSelector } from "@/components/shared/model-selector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus,
  Search,
  MessageSquare,
  RotateCw,
  PanelLeftClose,
  PanelLeft,
  AlertTriangle,
  Trash2,
  Pencil,
  FileText,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import {
  useConversations,
  useConversationMessages,
  useCreateConversation,
  useSendMessage,
  type ConversationAttachment,
  type ConversationMessage,
} from "@/hooks/use-conversations";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { apiClient, api } from "@/lib/api-client";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/shared/rich-text-editor";
import { useRepositories } from "@/hooks/use-repositories";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
function ConversationListSkeleton() {
  return (
    <div className="space-y-2 p-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full rounded-lg" />
      ))}
    </div>
  );
}

function MessagesSkeleton() {
  return (
    <div className="flex-1 space-y-4 px-6 py-4">
      <div className="flex items-start gap-3">
        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
        <Skeleton className="h-16 w-2/3 rounded-lg" />
      </div>
      <div className="flex items-start justify-end gap-3">
        <Skeleton className="h-12 w-1/2 rounded-lg" />
        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
      </div>
      <div className="flex items-start gap-3">
        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
        <Skeleton className="h-20 w-3/4 rounded-lg" />
      </div>
      <div className="flex items-start justify-end gap-3">
        <Skeleton className="h-10 w-1/3 rounded-lg" />
        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
      </div>
    </div>
  );
}

function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
        <MessageSquare className="h-8 w-8 text-muted-foreground" />
      </div>
      <div>
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

export default function ChatPage() {
  const queryClient = useQueryClient();
  const { user, can } = useAuth();
  const isAdminOrRoot = can("admin_users:ver");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedModel, setSelectedModel] = useState("openai/gpt-4o");
  const [selectedProvider, setSelectedProvider] = useState("openrouter");
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: providerKeys } = useQuery({
    queryKey: ["provider-keys"],
    queryFn: () => api.get<{ provider: string; hasValue: boolean }[]>("/providers/keys"),
    enabled: isAdminOrRoot,
  });

  const configuredProviders = useMemo(() => {
    if (!providerKeys) return ["openrouter"];
    const active = providerKeys.filter((k) => k.hasValue).map((k) => k.provider);
    return active.length > 0 ? active : ["openrouter"];
  }, [providerKeys]);

  const {
    data: conversations,
    isLoading: convLoading,
    isError: convError,
    refetch: refetchConvs,
  } = useConversations();

  const {
    data: messages,
    isLoading: msgsLoading,
    isError: msgsError,
    refetch: refetchMsgs,
  } = useConversationMessages(selectedId ?? "");

  const createConv = useCreateConversation();
  const sendMsg = useSendMessage();

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (messages) scrollToBottom();
  }, [messages, scrollToBottom]);

  const filteredConversations = conversations?.filter(
    (c) =>
      !search ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.lastMessage?.toLowerCase().includes(search.toLowerCase()),
  );

  const selectedConversation = conversations?.find((c) => c.id === selectedId);

  const handleNewConversation = async () => {
    try {
      const conv = await createConv.mutateAsync({
        title: "Nueva conversación",
        message: "",
      });
      setSelectedId(conv.id);
    } catch {
      // Error handled by mutation state
    }
  };

  const handleSend = async (content: string, files: File[]) => {
    let conversationId = selectedId;

    if (!conversationId) {
      try {
        const conv = await createConv.mutateAsync({
          title: content.slice(0, 60) || "Nueva conversación",
          message: content,
        });
        conversationId = conv.id;
        setSelectedId(conv.id);
      } catch {
        return;
      }
    }

    if (!conversationId) return;

    if (files.length > 0) {
      for (const file of files) {
        try {
          const formData = new FormData();
          formData.append("file", file);
          await fetch(`/api/v1/conversations/${conversationId}/upload`, {
            method: "POST",
            body: formData,
          });
        } catch (err) {
          console.error("Upload error:", err);
        }
      }
    }

    if (content.trim()) {
      setIsSending(true);
      const optimisticMsg: ConversationMessage = {
        id: `temp-${Date.now()}`,
        role: "user",
        content,
        type: "text",
        createdAt: new Date().toISOString(),
      };
      const optimisticFiles = files.map((f) => ({
        id: `temp-file-${f.name}-${Date.now()}`,
        filename: f.name,
        mimeType: f.type,
        size: f.size,
        url: "",
        status: "uploading" as const,
      }));
      queryClient.setQueryData<ConversationMessage[]>(
        ["conversations", conversationId, "messages"],
        (old) => [...(old ?? []), { ...optimisticMsg, attachments: optimisticMsg.attachments || (optimisticFiles.length > 0 ? optimisticFiles : undefined) }],
      );
      try {
        const response = await fetch(`/api/v1/conversations/${conversationId}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider: selectedProvider, model: selectedModel || "openai/gpt-4o", message: content }),
        });
        const result = await response.json();
        if (result.error) {
          console.error("AI Error:", result.error);
          const errorMsg: ConversationMessage = {
            id: `err-${Date.now()}`,
            role: "assistant",
            content: `No pude responder: ${result.error}`,
            type: "text",
            createdAt: new Date().toISOString(),
          };
          queryClient.setQueryData<ConversationMessage[]>(
            ["conversations", conversationId, "messages"],
            (old) => [...(old ?? []), errorMsg],
          );
        }
      } catch (err) {
        console.error("Chat error:", err);
        const errorMsg: ConversationMessage = {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Ocurrió un error de conexión al intentar contactar la IA. Intentalo de nuevo.",
          type: "text",
          createdAt: new Date().toISOString(),
        };
        queryClient.setQueryData<ConversationMessage[]>(
          ["conversations", conversationId, "messages"],
          (old) => [...(old ?? []), errorMsg],
        );
      } finally {
        setIsSending(false);
      }
    } else {
      const optimisticFiles = files.map((f) => ({
        id: `temp-file-${f.name}-${Date.now()}`,
        filename: f.name,
        mimeType: f.type,
        size: f.size,
        url: "",
        status: "uploading" as const,
      }));
      queryClient.setQueryData<ConversationMessage[]>(
        ["conversations", conversationId, "messages"],
        (old) => [...(old ?? []), { id: `temp-file-${Date.now()}`, role: "user", content: "", type: "text", attachments: optimisticFiles, createdAt: new Date().toISOString() }],
      );
    }

    refetchMsgs();
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
  };

  const handleModelChange = async (model: string) => {
    setSelectedModel(model);
    if (selectedId) {
      try {
        await apiClient(`/conversations/${selectedId}`, {
          method: "PATCH",
          body: { model },
        });
      } catch {}
    }
  };

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    // Load saved model for this conversation
    const conv = conversations?.find((c) => c.id === id);
    if (conv?.model) setSelectedModel(conv.model);
  };

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const handleDeleteConv = (convId: string) => {
    setDeleteTarget(convId);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    apiClient(`/conversations/${deleteTarget}`, { method: "DELETE" }).then(() => {
      if (selectedId === deleteTarget) setSelectedId(null);
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setDeleteTarget(null);
    });
  };

  const router = useRouter();
  const [reqOpen, setReqOpen] = useState(false);
  const [reqTitle, setReqTitle] = useState("");
  const [reqDesc, setReqDesc] = useState("");
  const [reqPriority, setReqPriority] = useState("medium");
  const [reqCriteria, setReqCriteria] = useState("");
  const [reqRepoId, setReqRepoId] = useState("");
  const { data: repositories } = useRepositories();

  const createReq = useMutation({
    mutationFn: (data: { conversationId: string; title: string; description: string; priority: string; acceptanceCriteria: string[]; repositoryId?: string }) =>
      api.post("/requirements", data),
    onSuccess: (data: any) => {
      toast({ title: "Requerimiento creado", description: `ID: ${data.id.slice(0, 8)}...` });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setReqOpen(false);
      router.push(`/requirements/${data.id}`);
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err?.message || "No se pudo crear el requerimiento", variant: "destructive" });
    },
  });

  const handleOpenReqDialog = () => {
    const lastAssistant = messages?.filter((m) => m.role === "assistant").pop();
    if (lastAssistant) {
      const content = lastAssistant.content;
      const titleMatch = content.match(/(?:FASE|Título|titulo)[:*\s]+(.+?)(?:\*\*|\n|$)/i);
      setReqTitle(titleMatch?.[1]?.trim()?.replace(/\*+$/, "") || selectedConversation?.title || "");
      setReqDesc(content);
    } else {
      setReqTitle(selectedConversation?.title || "");
      setReqDesc("");
    }
    setReqPriority("medium");
    setReqCriteria("");
    setReqRepoId("");
    setReqOpen(true);
  };

  const handleCreateReq = () => {
    if (!selectedId || !reqTitle) return;
    const criteria = reqCriteria
      .split("\n")
      .map((c) => c.replace(/^[\s\-*•\d.]+/, "").trim())
      .filter(Boolean);

    createReq.mutate({
      conversationId: selectedId,
      title: reqTitle,
      description: reqDesc,
      priority: reqPriority,
      acceptanceCriteria: criteria.length > 0 ? criteria : [],
      repositoryId: reqRepoId || undefined,
    });
  };

  return (
    <div className="flex h-full -m-6">
      {/* Sidebar */}
      <div
        className={cn(
          "flex flex-col border-r bg-background transition-all duration-300",
          sidebarOpen ? "w-72" : "w-0 overflow-hidden border-r-0",
        )}
      >
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar conversaciones..."
              className="pl-7 h-8 text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleNewConversation}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {convLoading ? (
            <ConversationListSkeleton />
          ) : convError ? (
            <div className="flex flex-col items-center gap-3 p-6 text-center">
              <AlertTriangle className="h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">Error al cargar conversaciones</p>
              <Button variant="outline" size="sm" onClick={() => refetchConvs()}>
                <RotateCw className="mr-2 h-3 w-3" />
                Reintentar
              </Button>
            </div>
          ) : filteredConversations && filteredConversations.length > 0 ? (
            filteredConversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => handleSelectConversation(conv.id)}
                className={cn(
                  "flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-accent transition-colors",
                  selectedId === conv.id && "bg-accent",
                )}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <MessageSquare className="h-4 w-4 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{conv.title}</p>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {new Date(conv.updatedAt).toLocaleDateString("es-AR")}
                    </span>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{conv.lastMessage}</p>
                </div>
                <Trash2
                    className="h-4 w-4 shrink-0 text-muted-foreground hover:text-destructive cursor-pointer"
                    onClick={(e) => { e.stopPropagation(); handleDeleteConv(conv.id); }}
                  />
              </button>
            ))
          ) : (
            <div className="p-6 text-center">
              <p className="text-sm text-muted-foreground">
                {search ? "No se encontraron conversaciones" : "No hay conversaciones aún"}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 border-b px-4 py-3">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeft className="h-4 w-4" />
            )}
          </Button>

          {selectedConversation ? (
            <ConversationTitle
              convId={selectedConversation.id}
              title={selectedConversation.title}
              onUpdate={() => {
                refetchConvs();
                queryClient.invalidateQueries({ queryKey: ["conversations", selectedId] });
              }}
            />
          ) : (
            <div className="flex-1">
              <h2 className="text-sm font-semibold text-muted-foreground">
                Selecciona una conversación
              </h2>
            </div>
          )}

          {selectedId && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenReqDialog}
                title="Convertir a requerimiento formal"
              >
                <FileText className="mr-1 h-4 w-4" />
                Requerimiento
              </Button>
              {configuredProviders.length > 1 && (
                <div className="w-36">
                  <Select value={selectedProvider} onValueChange={setSelectedProvider}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Proveedor" />
                    </SelectTrigger>
                    <SelectContent>
                      {configuredProviders.map((p) => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="w-56">
                <ModelSelector
                  value={selectedModel}
                  onChange={handleModelChange}
                  provider={selectedProvider}
                />
              </div>
            </div>
          )}
        </div>

        {/* Messages */}
        {!selectedId ? (
          <EmptyState
            title="Tus Conversaciones"
            description="Selecciona una conversación o inicia una nueva para comenzar."
            action={
              <Button onClick={handleNewConversation} disabled={createConv.isPending}>
                <Plus className="mr-2 h-4 w-4" />
                {createConv.isPending ? "Creando..." : "Nueva conversación"}
              </Button>
            }
          />
        ) : msgsLoading ? (
          <MessagesSkeleton />
        ) : msgsError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <AlertTriangle className="h-12 w-12 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">Error al cargar mensajes</p>
            <Button variant="outline" size="sm" onClick={() => refetchMsgs()}>
              <RotateCw className="mr-2 h-4 w-4" />
              Reintentar
            </Button>
          </div>
        ) : messages && messages.length > 0 ? (
          <div className="flex-1 overflow-y-auto px-6">
            {messages.map((msg) => (
              <ChatMessage
                key={msg.id}
                role={msg.role}
                content={msg.content}
                timestamp={new Date(msg.createdAt).toLocaleTimeString("es-AR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                attachments={msg.attachments as ConversationAttachment[] | undefined}
                isPending={msg.id.startsWith("temp-")}
              />
            ))}
            {isSending && (
              <div className="flex items-center gap-2 px-4 py-3">
                <div className="flex items-center gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary" />
                </div>
                <span className="text-xs text-muted-foreground">IA generando respuesta...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        ) : (
          <EmptyState
            title="Inicia la conversación"
            description="Escribe tu primer mensaje para comenzar a trabajar en tus requerimientos."
          />
        )}

        {/* Input */}
        {selectedId && (
          <ChatInput
            onSend={handleSend}
            disabled={sendMsg.isPending || createConv.isPending}
          />
        )}
      </div>

      <Dialog open={reqOpen} onOpenChange={setReqOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Convertir a requerimiento formal</DialogTitle>
            <DialogDescription>
              La conversación se vinculará a este requerimiento.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="req-title">Título</Label>
              <Input
                id="req-title"
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="Título del requerimiento"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="req-desc">Descripción</Label>
              <RichTextEditor
                content={reqDesc}
                onChange={setReqDesc}
                placeholder="Descripción detallada"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="req-priority">Prioridad</Label>
              <Select value={reqPriority} onValueChange={setReqPriority}>
                <SelectTrigger id="req-priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Baja</SelectItem>
                  <SelectItem value="medium">Media</SelectItem>
                  <SelectItem value="high">Alta</SelectItem>
                  <SelectItem value="critical">Crítica</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="req-repo">Repositorio destino</Label>
              <Select value={reqRepoId} onValueChange={setReqRepoId}>
                <SelectTrigger id="req-repo">
                  <SelectValue placeholder="Seleccioná un repositorio" />
                </SelectTrigger>
                <SelectContent>
                  {(repositories ?? []).map((r) => (
                    <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Se creará un issue automáticamente al aprobar el requerimiento.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="req-criteria">Criterios de aceptación (uno por línea)</Label>
              <Textarea
                id="req-criteria"
                value={reqCriteria}
                onChange={(e) => setReqCriteria(e.target.value)}
                placeholder="- El usuario puede...&#10;- El sistema debe..."
                rows={4}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setReqOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleCreateReq} disabled={!reqTitle || createReq.isPending}>
              <FileText className="mr-2 h-4 w-4" />
              {createReq.isPending ? "Creando..." : "Crear requerimiento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Eliminar conversación</DialogTitle>
            <DialogDescription>
              ¿Estás seguro? Esta acción no se puede deshacer. La conversación se archivará.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={confirmDelete}>Eliminar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ConversationTitle({
  convId,
  title,
  onUpdate,
}: {
  convId: string;
  title: string;
  onUpdate: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(title);

  const save = async () => {
    if (value.trim() && value !== title) {
      await apiClient(`/conversations/${convId}`, {
        method: "PATCH",
        body: { title: value.trim() },
      }).catch(() => {});
      onUpdate();
    }
    setEditing(false);
  };

  return editing ? (
    <div className="flex flex-1 items-center gap-2">
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") setEditing(false); }}
        className="h-7 text-sm"
        autoFocus
      />
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={save}>
        <FileText className="h-3 w-3" />
      </Button>
    </div>
  ) : (
    <div className="flex flex-1 items-center gap-2 cursor-pointer" onClick={() => { setValue(title); setEditing(true); }}>
      <h2 className="text-sm font-semibold">{title}</h2>
      <Pencil className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100" />
    </div>
  );
}
