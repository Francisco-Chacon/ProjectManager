import { Controller, Post, Headers, Body, Req, Logger, HttpCode } from "@nestjs/common";
import { Public } from "../../common/decorators/public.decorator";
import { WebhooksService } from "./webhooks.service";
import type { Request } from "express";

@Controller("webhooks")
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(private readonly webhooksService: WebhooksService) {}

  @Public()
  @Post("github")
  @HttpCode(200)
  async handleGitHubWebhook(
    @Headers("x-github-event") event: string,
    @Headers("x-hub-signature-256") signature: string,
    @Headers("x-github-delivery") deliveryId: string,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    const rawBody = (req as any).rawBody as string | undefined;

    if (!rawBody) {
      this.logger.warn(`[${deliveryId}] Missing raw body for signature verification`);
      return { ok: true };
    }

    if (signature && !this.webhooksService.verifySignature(rawBody, signature)) {
      this.logger.warn(`[${deliveryId}] Invalid signature for event: ${event}`);
      return { ok: true };
    }

    if (!event) {
      this.logger.warn(`[${deliveryId}] Missing x-github-event header`);
      return { ok: true };
    }

    this.webhooksService.processEvent(
      { event: event as any, signature, deliveryId: deliveryId ?? "unknown" },
      (body ?? {}) as Record<string, unknown>,
    );

    return { ok: true };
  }
}
