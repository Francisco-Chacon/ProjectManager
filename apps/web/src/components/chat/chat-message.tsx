import { cn } from "@/lib/utils";
import { Bot, User, FileText, Image, Music, ExternalLink } from "lucide-react";
import type { ConversationAttachment } from "@/hooks/use-conversations";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
  attachments?: ConversationAttachment[];
  isPending?: boolean;
}

function AttachmentPreview({ attachment }: { attachment: ConversationAttachment }) {
  const isImage = attachment.mimeType?.startsWith("image/");
  const isAudio = attachment.mimeType?.startsWith("audio/");

  if (attachment.status === "uploading") {
    return (
      <div className="flex items-center gap-2 rounded border p-2 text-xs animate-pulse">
        <FileText className="h-4 w-4" />
        <span className="text-muted-foreground">{attachment.filename}</span>
        <span className="text-muted-foreground">Subiendo...</span>
      </div>
    );
  }

  if (attachment.status === "error") {
    return (
      <div className="flex items-center gap-2 rounded border border-destructive/50 p-2 text-xs text-destructive">
        <FileText className="h-4 w-4" />
        <span>{attachment.filename}</span>
        <span>Error</span>
      </div>
    );
  }

  if (isImage) {
    return (
      <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="block">
        <img
          src={attachment.url}
          alt={attachment.filename}
          className="max-h-48 max-w-full rounded border object-contain"
        />
        <span className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Image className="h-3 w-3" />
          {attachment.filename}
        </span>
      </a>
    );
  }

  if (isAudio) {
    return (
      <div className="space-y-1">
        <audio controls className="h-8 w-full max-w-xs">
          <source src={attachment.url} type={attachment.mimeType} />
        </audio>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Music className="h-3 w-3" />
          {attachment.filename}
        </span>
      </div>
    );
  }

  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 rounded border p-2 text-xs hover:bg-accent"
    >
      <FileText className="h-4 w-4" />
      <span className="flex-1 truncate">{attachment.filename}</span>
      <ExternalLink className="h-3 w-3" />
    </a>
  );
}

export function ChatMessage({ role, content, timestamp, attachments, isPending }: ChatMessageProps) {
  const isUser = role === "user";

  return (
    <div
      className={cn("flex gap-3 py-4", isUser ? "justify-end" : "justify-start", isPending && "opacity-70")}
      role="listitem"
      aria-label={`Mensaje de ${isUser ? "usuario" : "asistente"}`}
    >
      {!isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Bot className="h-5 w-5 text-primary" />
        </div>
      )}
      <div className={cn("flex flex-col gap-1 max-w-[80%]", isUser ? "items-end" : "items-start")}>
        <div
          className={cn(
            "rounded-lg px-4 py-2 text-sm",
            isUser
              ? "bg-primary text-primary-foreground"
              : "bg-muted",
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-all overflow-hidden">{content}</p>
          ) : (
            <div className="prose prose-sm dark:prose-invert max-w-none [&_pre]:bg-secondary [&_pre]:rounded [&_pre]:p-2 [&_code]:bg-secondary [&_code]:px-1 [&_code]:rounded [&_table]:text-xs [&_th]:border [&_th]:px-2 [&_td]:border [&_td]:px-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {content}
              </ReactMarkdown>
            </div>
          )}
        </div>
        {attachments && attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {attachments.map((att) => (
              <AttachmentPreview key={att.id} attachment={att} />
            ))}
          </div>
        )}
        {(timestamp || isPending) && (
          <span className="text-xs text-muted-foreground">
            {isPending ? "Enviando..." : timestamp}
          </span>
        )}
      </div>
      {isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary">
          <User className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}
