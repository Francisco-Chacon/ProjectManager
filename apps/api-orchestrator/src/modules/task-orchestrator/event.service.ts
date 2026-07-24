import { Injectable } from "@nestjs/common";
import { Subject, Observable, filter } from "rxjs";
import type {
  ISODateTime,
  TaskEvent,
  EventStreamPort,
  EventStreamSubscription,
} from "@inverai/contracts";

export type { TaskEvent } from "@inverai/contracts";

@Injectable()
export class EventService implements EventStreamPort {
  private events = new Subject<TaskEvent>();

  emit(event: Omit<TaskEvent, "timestamp">): void {
    this.events.next({ ...event, timestamp: new Date().toISOString() as ISODateTime });
  }

  observe(taskId: string): Observable<TaskEvent> {
    return this.events.pipe(filter((e) => e.taskId === taskId));
  }

  on(taskId: string, handler: (event: TaskEvent) => void): EventStreamSubscription {
    const subscription = this.events
      .pipe(filter((e) => e.taskId === taskId))
      .subscribe({ next: handler });
    return {
      unsubscribe: () => subscription.unsubscribe(),
    };
  }
}
