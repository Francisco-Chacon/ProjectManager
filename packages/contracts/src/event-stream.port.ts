import type { CorrelationId, ISODateTime } from "./common.types";

export interface TaskEvent {
  taskId: string;
  runId?: string;
  status: string;
  correlationId?: CorrelationId;
  error?: string;
  data?: Record<string, unknown>;
  timestamp: ISODateTime;
}

export interface EventStreamSubscription {
  unsubscribe(): void;
}

export interface EventStreamPort {
  emit(event: TaskEvent): void;
  on(taskId: string, handler: (event: TaskEvent) => void): EventStreamSubscription;
}
