import { Test, TestingModule } from "@nestjs/testing";
import { EventService } from "./event.service";
import type { TaskEvent } from "@inverai/contracts";

type EmitInput = Omit<TaskEvent, "timestamp">;

describe("EventService", () => {
  let service: EventService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EventService],
    }).compile();

    service = module.get<EventService>(EventService);
  });

  it("emits events and observes them by taskId", (done) => {
    const event: EmitInput = {
      taskId: "task-1",
      runId: "run-1",
      status: "running",
    };

    service.observe("task-1").subscribe({
      next: (received) => {
        expect(received).toMatchObject(event);
        done();
      },
    });

    service.emit(event);
  });

  it("filters events by taskId", (done) => {
    const receivedEvents: TaskEvent[] = [];

    service.observe("task-1").subscribe({
      next: (e) => {
        receivedEvents.push(e);
        if (receivedEvents.length === 2) {
          expect(receivedEvents).toHaveLength(2);
          expect(receivedEvents[0]!.status).toBe("preparing");
          expect(receivedEvents[1]!.status).toBe("running");
          expect(receivedEvents.every((e) => e.taskId === "task-1")).toBe(true);
          done();
        }
      },
    });

    service.emit({ taskId: "task-1", status: "preparing" });
    service.emit({ taskId: "task-2", status: "running" });
    service.emit({ taskId: "task-1", status: "running" });
  });

  it("observer does not receive events for other taskIds", (done) => {
    const receivedEvents: TaskEvent[] = [];

    service.observe("task-1").subscribe({
      next: (e) => receivedEvents.push(e),
    });

    service.emit({ taskId: "task-2", status: "preparing" });
    service.emit({ taskId: "task-2", status: "running" });

    setTimeout(() => {
      expect(receivedEvents).toHaveLength(0);
      done();
    }, 50);
  });

  it("handles multiple observers for the same taskId", (done) => {
    let observer1Count = 0;
    let observer2Count = 0;

    service.observe("task-1").subscribe({ next: () => observer1Count++ });
    service.observe("task-1").subscribe({ next: () => observer2Count++ });

    service.emit({ taskId: "task-1", status: "running" });
    service.emit({ taskId: "task-1", status: "success" });

    setTimeout(() => {
      expect(observer1Count).toBe(2);
      expect(observer2Count).toBe(2);
      done();
    }, 50);
  });

  it("includes error and data fields when provided", (done) => {
    const event: EmitInput = {
      taskId: "task-1",
      status: "failed",
      error: "Something went wrong",
      data: { key: "value" },
    };

    service.observe("task-1").subscribe({
      next: (received) => {
        expect(received.error).toBe("Something went wrong");
        expect(received.data).toEqual({ key: "value" });
        done();
      },
    });

    service.emit(event);
  });
});
