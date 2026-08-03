import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { tap } from "rxjs/operators";
import { startSpan, type TracerSpan } from "@inverai/observability";

interface RequestWithContext {
  correlationId?: string;
  taskId?: string;
  runId?: string;
  method?: string;
  url?: string;
}

@Injectable()
export class TracingInterceptor implements NestInterceptor {
  intercept(executionContext: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = executionContext.switchToHttp().getRequest<RequestWithContext>();
    const span = this.startSpanForRequest(request);

    return next.handle().pipe(
      tap({
        next: () => span.setStatusOk(),
        error: (err: Error) => {
          span.recordException(err);
          span.setStatusError(err.message);
        },
      }),
    );
  }

  private startSpanForRequest(request: RequestWithContext): TracerSpan {
    const method = request.method ?? "UNKNOWN";
    const url = request.url ?? "/";

    const span = startSpan(`${method} ${url}`);

    span.setAttribute("http.method", method);
    span.setAttribute("http.url", url);
    span.setAttribute("service.name", "api-orchestrator");

    if (request.correlationId) {
      span.setAttribute("correlation_id", request.correlationId);
    }
    if (request.taskId) {
      span.setAttribute("task_id", request.taskId);
    }
    if (request.runId) {
      span.setAttribute("run_id", request.runId);
    }

    return span;
  }
}
