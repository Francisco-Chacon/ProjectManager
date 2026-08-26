"use client";

import { useEffect, useRef } from "react";

export interface AgentStepLog {
  t: number;
  type: string;
  content: string;
}

interface TaskStatusUpdate {
  taskId: string;
  status: string;
  data?: {
    totalTokens?: number;
    costInCents?: number;
    steps?: AgentStepLog[];
    [key: string]: unknown;
  };
}

export function useTaskSSE(taskId: string | null, onEvent?: (event: TaskStatusUpdate) => void) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!taskId) return;

    let eventSource: EventSource | null = null;
    let closed = false;
    let retryTimeout: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (closed) return;
      eventSource = new EventSource(`/api/v1/sse/tasks/${taskId}`);

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as TaskStatusUpdate;
          onEventRef.current?.(data);
        } catch {
          return;
        }
      };

      // Si el SSE se corta (error o proxy timeout), reconectar con backoff.
      eventSource.onerror = () => {
        eventSource?.close();
        eventSource = null;
        if (!closed && !retryTimeout) {
          retryTimeout = setTimeout(() => {
            retryTimeout = null;
            connect();
          }, 3000);
        }
      };
    };

    connect();

    return () => {
      closed = true;
      if (retryTimeout) clearTimeout(retryTimeout);
      eventSource?.close();
    };
  }, [taskId]);
}
