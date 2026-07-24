"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient, uploadFile } from "@/lib/api-client";

export interface ConversationAttachment {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  url: string;
  status: "uploading" | "ready" | "error";
}

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  type: "text" | "audio" | "image" | "document";
  attachments?: ConversationAttachment[];
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  lastMessage: string;
  model?: string;
  status: "active" | "archived";
  messages?: ConversationMessage[];
  createdAt: string;
  updatedAt: string;
}

export function useConversations() {
  return useQuery<Conversation[]>({
    queryKey: ["conversations"],
    queryFn: async () => {
      const res = await apiClient<Conversation[]>("/conversations");
      return Array.isArray(res) ? res : [];
    },
  });
}

export function useConversation(id: string) {
  return useQuery({
    queryKey: ["conversations", id],
    queryFn: () => apiClient<Conversation>(`/conversations/${id}`),
    enabled: !!id,
  });
}

export function useConversationMessages(id: string) {
  return useQuery({
    queryKey: ["conversations", id, "messages"],
    queryFn: () => apiClient<ConversationMessage[]>(`/conversations/${id}/messages`),
    enabled: !!id,
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { title: string; message: string }) =>
      apiClient<Conversation>("/conversations", { method: "POST", body: data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      conversationId,
      content,
    }: {
      conversationId: string;
      content: string;
    }) =>
      apiClient<ConversationMessage>(`/conversations/${conversationId}/messages`, {
        method: "POST",
        body: { role: "user", content },
      }),
    onSuccess: (_data, { conversationId }) => {
      queryClient.invalidateQueries({ queryKey: ["conversations", conversationId, "messages"] });
      queryClient.invalidateQueries({ queryKey: ["conversations", conversationId] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}

export function useUploadAttachment() {
  return useMutation({
    mutationFn: ({
      messageId,
      file,
    }: {
      messageId: string;
      file: File;
    }) =>
      uploadFile<ConversationAttachment>(
        `/messages/${messageId}/attachments/upload`,
        file,
      ),
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiClient<void>(`/conversations/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}
