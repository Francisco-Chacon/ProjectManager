"use client";

import { useEffect, useRef } from "react";

interface TaskStatusUpdate {
  taskId: string;
  status: string;
}

export function useTaskSSE(taskId: string | null, onEvent?: () => void) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!taskId) return;

    const eventSource = new EventSource(`/api/v1/sse/tasks/${taskId}`);

    eventSource.onmessage = (event) => {
      try {
        JSON.parse(event.data) as TaskStatusUpdate;
      } catch {
        return;
      }
      onEventRef.current?.();
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [taskId]);
}
