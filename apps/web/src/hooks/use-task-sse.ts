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

    const eventSource = new EventSource(`/api/v1/sse/tasks/${taskId}`);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as TaskStatusUpdate;
        onEventRef.current?.(data);
      } catch {
        return;
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [taskId]);
}
