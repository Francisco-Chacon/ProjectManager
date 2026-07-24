"use client";

import { useEffect, useState } from "react";

interface TaskStatusUpdate {
  taskId: string;
  status: string;
}

export function useTaskSSE(taskId: string | null) {
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!taskId) return;

    const eventSource = new EventSource(`/api/v1/sse/tasks/${taskId}`);

    eventSource.onmessage = (event) => {
      const data: TaskStatusUpdate = JSON.parse(event.data);
      setStatus(data.status);
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [taskId]);

  return status;
}
