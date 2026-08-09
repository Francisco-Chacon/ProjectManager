"use client";

import { useState, useRef, useEffect, type KeyboardEvent, type ChangeEvent, useCallback } from "react";
import { Send, Paperclip, X, FileText, Music, Loader2, AlertCircle, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api-client";

const ALLOWED_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "mp3", "wav", "pdf", "docx", "txt"];
const ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "audio/mpeg",
  "audio/wav",
  "audio/mp3",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB

export interface SelectedFile {
  id: string;
  file: File;
  preview: string;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
}

function getFileCategory(file: File): "image" | "audio" | "document" {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("audio/")) return "audio";
  return "document";
}

function FilePreview({ sf, onRemove }: { sf: SelectedFile; onRemove: () => void }) {
  const category = getFileCategory(sf.file);
  const isProcessing = sf.status === "uploading";

  return (
    <div
      className={cn(
        "relative group flex items-center gap-2 rounded-lg border bg-background p-2 text-xs",
        sf.status === "error" && "border-destructive/50 bg-destructive/5",
        isProcessing && "border-primary/30 bg-primary/5",
      )}
    >
      {isProcessing && (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-background/60">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      )}

      {category === "image" && sf.preview ? (
        <img
          src={sf.preview}
          alt={sf.file.name}
          className="h-10 w-10 rounded object-cover border"
        />
      ) : category === "audio" ? (
        <Music className="h-5 w-5 text-muted-foreground shrink-0" />
      ) : (
        <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
      )}

      <div className="flex-1 min-w-0">
        <p className="truncate font-medium">{sf.file.name}</p>
        <p className="text-muted-foreground">
          {sf.status === "error" ? (
            <span className="text-destructive flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              {sf.error ?? "Error"}
            </span>
          ) : isProcessing ? (
            "Subiendo..."
          ) : (
            `${(sf.file.size / 1024).toFixed(0)} KB`
          )}
        </p>
      </div>

      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={onRemove}
        disabled={isProcessing}
      >
        <X className="h-3 w-3" />
      </Button>
    </div>
  );
}

interface ChatInputProps {
  onSend: (content: string, files: File[]) => void;
  disabled?: boolean;
}

export function ChatInput({ onSend, disabled = false }: ChatInputProps) {
  const [message, setMessage] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const totalSize = selectedFiles.reduce((sum, sf) => sum + sf.file.size, 0);

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const newFiles: SelectedFile[] = [];
    for (const file of files) {
      if (totalSize + file.size > MAX_FILE_SIZE && newFiles.length === 0) continue;

      const extension = file.name.split(".").pop()?.toLowerCase();
      if (!extension || !ALLOWED_EXTENSIONS.includes(extension)) continue;
      if (!ALLOWED_MIME_TYPES.some((m) => file.type === m || file.type.startsWith(m.replace("*", "")))) continue;

      const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : "";
      if (preview) previewUrlsRef.current.add(preview);
      newFiles.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        preview,
        status: "pending",
      });
    }

    setSelectedFiles((prev) => [...prev, ...newFiles].slice(0, 5));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (id: string) => {
    setSelectedFiles((prev) => {
      const sf = prev.find((f) => f.id === id);
      if (sf?.preview) {
        URL.revokeObjectURL(sf.preview);
        previewUrlsRef.current.delete(sf.preview);
      }
      return prev.filter((f) => f.id !== id);
    });
  };

  const setFileStatus = (id: string, status: SelectedFile["status"], error?: string) => {
    setSelectedFiles((prev) =>
      prev.map((sf) => (sf.id === id ? { ...sf, status, error } : sf)),
    );
  };

  const handleSend = () => {
    const trimmed = message.trim();
    if ((!trimmed && selectedFiles.length === 0) || disabled) return;

    const pendingFiles = selectedFiles.filter((f) => f.status === "pending" || f.status === "error");
    const filesToSend = pendingFiles.map((sf) => {
      setFileStatus(sf.id, "uploading");
      return sf.file;
    });

    if (trimmed || filesToSend.length > 0) {
      onSend(trimmed, filesToSend);
    }

    setMessage("");
    setSelectedFiles([]);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const hasContent = message.trim().length > 0 || selectedFiles.length > 0;

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (chunksRef.current.length === 0) return;
        setTranscribing(true);
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const form = new FormData();
        form.append("file", blob, "recording.webm");
        form.append("language", "es");
        try {
          const result = await api.post<{ text: string }>("/audio/transcribe", form);
          if (result?.text) setMessage((prev) => prev + (prev ? " " : "") + result.text);
        } catch { /* transcription failed silently */ }
        setTranscribing(false);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
    } catch { /* permission denied */ }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  }, []);

  return (
    <div className="border-t bg-background">
      {selectedFiles.length > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pt-3">
          {selectedFiles.map((sf) => (
            <FilePreview
              key={sf.id}
              sf={sf}
              onRemove={() => removeFile(sf.id)}
            />
          ))}
        </div>
      )}

      <div className="flex items-end gap-2 p-4">
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileSelect}
          multiple
          accept={ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",")}
        />
        <Button
          variant="ghost"
          size="icon"
          className={cn("shrink-0", recording && "text-red-500 animate-pulse")}
          disabled={disabled || transcribing}
          onClick={recording ? stopRecording : startRecording}
        >
          {recording ? <Square className="h-5 w-5" /> : transcribing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mic className="h-5 w-5" />}
          <span className="sr-only">{recording ? "Detener grabación" : "Grabar audio"}</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="shrink-0"
          disabled={disabled || selectedFiles.length >= 5}
          onClick={() => fileInputRef.current?.click()}
        >
          <Paperclip className="h-5 w-5" />
          <span className="sr-only">Adjuntar archivo</span>
        </Button>

        <div className="flex-1">
          <Textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (textareaRef.current) {
                textareaRef.current.style.height = "auto";
                textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder="Escribí tu mensaje o usá el micrófono para dictar..."
            className="min-h-[48px] max-h-[200px] resize-none border-0 bg-transparent text-base placeholder:text-muted-foreground/60 focus-visible:ring-0 focus-visible:ring-offset-0 p-2 overflow-y-auto"
            rows={1}
            disabled={disabled}
          />
          {selectedFiles.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {selectedFiles.length} archivo{selectedFiles.length > 1 ? "s" : ""} seleccionado
              {selectedFiles.length > 1 ? "s" : ""}
              {" · "}{totalSize > MAX_FILE_SIZE ? (
              <span className="text-destructive font-medium">
                Excede el límite de 20MB
              </span>
            ) : (
              `${(totalSize / (1024 * 1024)).toFixed(1)} MB / 20 MB`
            )}
            </p>
          )}
        </div>

        <Button
          size="icon"
          className={cn("shrink-0", !hasContent && "opacity-50")}
          onClick={handleSend}
          disabled={disabled || !hasContent || totalSize > MAX_FILE_SIZE}
        >
          <Send className="h-5 w-5" />
          <span className="sr-only">Enviar</span>
        </Button>
      </div>
    </div>
  );
}
