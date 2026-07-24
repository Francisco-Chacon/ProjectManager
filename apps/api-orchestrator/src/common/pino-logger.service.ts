import { LoggerService, Injectable } from "@nestjs/common";
import { getLogger, type Logger } from "@inverai/observability";

@Injectable()
export class PinoLoggerService implements LoggerService {
  private readonly logger: Logger;

  constructor() {
    this.logger = getLogger();
  }

  log(message: unknown, context?: string): void {
    this.logger.info({ context }, message as string);
  }

  error(message: unknown, trace?: string, context?: string): void {
    if (trace) {
      this.logger.error({ err: { stack: trace }, context }, message as string);
    } else {
      this.logger.error({ context }, message as string);
    }
  }

  warn(message: unknown, context?: string): void {
    this.logger.warn({ context }, message as string);
  }

  debug(message: unknown, context?: string): void {
    this.logger.debug({ context }, message as string);
  }

  verbose(message: unknown, context?: string): void {
    this.logger.trace({ context }, message as string);
  }
}
