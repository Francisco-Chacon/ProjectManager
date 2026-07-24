import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";

export interface SuccessResponse<T> {
  error: false;
  data: T;
  meta?: Record<string, unknown>;
  correlationId: string;
  timestamp: string;
}

export interface ErrorResponse {
  error: true;
  statusCode: number;
  message: string;
  details?: unknown;
  correlationId: string;
  timestamp: string;
  path: string;
}

export type ApiResponse<T> = SuccessResponse<T> | ErrorResponse;

@Injectable()
export class ResponseFormatInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    const request = context.switchToHttp().getRequest();
    const correlationId = (request as any).correlationId ?? "unknown";

    return next.handle().pipe(
      map((data) => {
        if (data && typeof data === "object" && "error" in data) {
          return data as unknown as ApiResponse<T>;
        }
        const response: SuccessResponse<T> = {
          error: false,
          data: data as T,
          correlationId,
          timestamp: new Date().toISOString(),
        };
        if (data && typeof data === "object" && "meta" in data) {
          response.meta = (data as any).meta;
          response.data = (data as any).data;
        }
        return response;
      }),
    );
  }
}
