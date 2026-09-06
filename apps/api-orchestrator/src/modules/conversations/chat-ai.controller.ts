import { Controller, Post, Get, Param, Body, ForbiddenException, UploadedFile, UseInterceptors, BadRequestException, Res, Logger } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiTags, ApiConsumes, ApiBody } from "@nestjs/swagger";
import type { Response } from "express";
import { OpenRouterAdapter, OpenAIDirectAdapter } from "@inverai/provider-adapters";
import type { ChatMessage, ChatRole, ChatOptions, ChatResponse, CorrelationId, Result } from "@inverai/contracts";
import { PrismaService } from "../../common/database/prisma.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { SettingsService } from "../settings/settings.service";
import { BudgetService } from "../budgets/budget.service";
import { FileUploadService } from "./file-upload.service";

import { buildSystemPrompt } from "../ai/prompt-templates";
import { AI_DEFAULTS, getModelCostCents } from "../../common/ai-config";

interface ChatAdapter {
  chat(
    messages: ChatMessage[],
    options: ChatOptions,
    correlationId: CorrelationId,
  ): Promise<Result<ChatResponse>>;
}

function estimateMaxCostCents(model: string): number {
  return getModelCostCents(model);
}

const OLLAMA_DEFAULT_BASE = "https://ollama.com/v1";

@ApiTags("Chat")
@Controller("conversations")
export class ChatAIController {
  private readonly logger = new Logger(ChatAIController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
    private readonly budgetService: BudgetService,
    private readonly fileUploadService: FileUploadService,
  ) {}

  private async ollamaBaseUrl(orgId: string): Promise<string> {
    const provider = await this.prisma.provider.findFirst({
      where: { organizationId: orgId, name: { equals: "Ollama", mode: "insensitive" } },
      select: { baseUrl: true },
    });
    return provider?.baseUrl?.trim() || OLLAMA_DEFAULT_BASE;
  }

  private async resolveChatAdapter(
    orgId: string,
    providerName: string,
  ): Promise<{ adapter: ChatAdapter; keyId: string } | null> {
    const provider = providerName.toLowerCase();
    const ollamaBase = provider === "ollama" ? await this.ollamaBaseUrl(orgId) : "";

    const configs: Record<string, { keyId: string; makeAdapter: (key: string) => ChatAdapter }> = {
      openrouter: {
        keyId: "openrouter_key",
        makeAdapter: (apiKey) => new OpenRouterAdapter({ apiKey }),
      },
      openai: {
        keyId: "openai_key",
        makeAdapter: (apiKey) => new OpenAIDirectAdapter({ apiKey }),
      },
      ollama: {
        keyId: "ollama_key",
        makeAdapter: (apiKey) => new OpenAIDirectAdapter({ apiKey, baseUrl: ollamaBase }),
      },
    };

    const cfg = configs[provider];
    if (!cfg) return null;

    const apiKey = await this.settingsService.getRawValue(orgId, "api_keys", cfg.keyId);
    // Ollama puede funcionar sin API key (instancia local) — solo validamos si no es ollama
    if (!apiKey && provider !== "ollama") return null;

    return { adapter: cfg.makeAdapter(apiKey ?? ""), keyId: cfg.keyId };
  }
  @Post(":id/upload")
  @UseInterceptors(FileInterceptor("file"))
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { file: { type: "string", format: "binary" } },
    },
  })
  async uploadFile(
    @Param("id") id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser("id") userId: string,
  ) {
    if (!file) throw new BadRequestException("Archivo requerido");

    const allowedMimes = ["image/", "audio/", "application/pdf", "text/plain", "application/vnd.openxmlformats-officedocument"];
    if (!allowedMimes.some((m) => file.mimetype.startsWith(m))) {
      throw new BadRequestException("Formato no permitido");
    }
    if (file.size > 20 * 1024 * 1024) throw new BadRequestException("Archivo muy grande (máx 20MB)");

    const { filename, size } = this.fileUploadService.save(file.buffer, file.originalname);

    const type = file.mimetype.startsWith("image/") ? "image" : file.mimetype.startsWith("audio/") ? "audio" : "document";

    const msg = await this.prisma.message.create({
      data: {
        conversationId: id,
        role: "user",
        content: "",
        metadata: {
          uploadedBy: userId,
          uploadedAt: new Date().toISOString(),
        },
        attachments: {
          create: {
            fileName: file.originalname,
            mimeType: file.mimetype,
            size,
            storageKey: filename,
            status: "ready",
          },
        },
      },
    });

    return { id: msg.id, fileName: file.originalname, size, type };
  }

  @Get(":id/files/:filename")
  async getFile(
    @Param("id") id: string,
    @Param("filename") filename: string,
    @Res() res: Response,
  ) {
    const filepath = this.fileUploadService.getPath(filename);
    if (!this.fileUploadService.exists(filename)) {
      return res.status(404).json({ error: "Archivo no encontrado" });
    }
    return res.sendFile(filepath);
  }

  @Post(":id/chat")
  async chatWithAI(
    @Param("id") id: string,
    @Body() dto: { model: string; message: string; provider?: string },
    @CurrentUser("organizationId") orgId: string,
  ) {
    const conversation = await this.prisma.conversation.findUnique({ where: { id } });
    if (!conversation) return { error: "Conversación no encontrada" };
    if (conversation.organizationId !== orgId) throw new ForbiddenException("No tienes acceso a esta conversación");

    const existingMessageCount = await this.prisma.message.count({ where: { conversationId: id } });

    if (dto.model && dto.model !== conversation.model) {
      await this.prisma.conversation.update({ where: { id }, data: { model: dto.model } });
    }

    const user = await this.prisma.user.findUnique({ where: { id: conversation.userId } });
    const roles = (user?.roles as string[]) || [];
    const systemPrompt = buildSystemPrompt();

    const roleIds = await this.prisma.role.findMany({
      where: { organizationId: user?.organizationId ?? "", name: { in: roles } },
      select: { id: true },
    }).then(r => r.map(x => x.id));

    const hasAI = roleIds.length > 0 ? await this.prisma.rolePermission.count({
      where: {
        roleId: { in: roleIds },
        granted: true,
        OR: [
          { module: "*" },
          { module: "chat", permission: "*" },
          { module: "chat", permission: "usar_ia" },
        ],
      },
    }) > 0 : false;

    if (!hasAI) {
      const msg = await this.prisma.message.create({
        data: { conversationId: id, role: "user", content: dto.message },
      });

      // Check if conversation has enough info to auto-generate a requirement
      const msgCount = await this.prisma.message.count({ where: { conversationId: id } });
      const lastMessages = await this.prisma.message.findMany({
        where: { conversationId: id, role: "user" },
        orderBy: { createdAt: "desc" },
        take: 3,
      });
      const combinedContent = lastMessages.map((m) => m.content).join("\n");
      
      // Simple heuristic: if the user has sent 3+ messages with substantial content, try to formalize
      if (msgCount >= 3 && combinedContent.length > 100 && !conversation.title?.startsWith("[REQ]")) {
        // Mark conversation for analyst review
        await this.prisma.conversation.update({
          where: { id },
          data: { title: `[REQ] ${dto.message.slice(0, 50)}` },
        });

        // Try to generate a draft requirement
        try {
          const reqProvider = (conversation.model?.split("/")[0] ?? "openrouter").toLowerCase();
          const resolved = await this.resolveChatAdapter(conversation.organizationId, reqProvider);
          if (resolved) {
            const { adapter } = resolved;
            const result = await adapter.chat(
              [
                { role: "system", content: `Eres un analista de requerimientos. Convierte solicitudes informales en requerimientos formales. Responde SOLO con JSON válido:\n{\n  "title": "título corto",\n  "description": "descripción detallada",\n  "scope": "alcance incluido y excluido",\n  "acceptanceCriteria": ["criterio 1", "criterio 2"],\n  "priority": "low|medium|high|critical",\n  "pendingQuestions": ["pregunta si falta info"],\n  "confidence": "high|medium|low"\n}` },
                { role: "user", content: `Genera un requerimiento formal basado en estas solicitudes del cliente:\n\n${combinedContent}` },
              ],
              { model: AI_DEFAULTS.requirementGeneration.model, maxTokens: AI_DEFAULTS.requirementGeneration.maxTokens, temperature: AI_DEFAULTS.requirementGeneration.temperature },
              id as CorrelationId,
            );
            if (!result.ok) throw new Error(result.error.message);
            const aiText = result.value.choices[0]?.message?.content;
            if (aiText) {
              try {
                const req = JSON.parse(aiText.replace(/```json\n?/g, "").replace(/```/g, "").trim());
                const requirement = await this.prisma.requirement.create({
                  data: {
                    organizationId: conversation.organizationId,
                    projectId: conversation.projectId,
                    conversationId: id,
                    title: req.title || dto.message.slice(0, 80),
                    description: req.description || combinedContent,
                    scope: req.scope || "",
                    acceptanceCriteria: req.acceptanceCriteria || [],
                    priority: req.priority || "medium",
                    status: "draft",
                    createdBy: conversation.userId,
                  },
                });
                return { 
                  userMessage: msg, 
                  generatedRequirement: requirement,
                  note: "Se generó un requerimiento preliminar. Un analista lo revisará." 
                };
              } catch {
                // handled gracefully
              }
            }
          }
        } catch {
          // handled gracefully
        }
      }

      return { userMessage: msg, note: "Tu mensaje fue guardado. Un analista lo revisará pronto." };
    }

    // Save user message
    const userMsg = await this.prisma.message.create({
      data: { conversationId: id, role: "user", content: dto.message },
    });

    const provider = (dto.provider ?? "openrouter").toLowerCase();

    const resolved = await this.resolveChatAdapter(orgId, provider);
    if (!resolved) {
      return { error: `Proveedor "${dto.provider}" no soportado o key no configurada.`, userMessage: userMsg };
    }
    const { adapter, keyId } = resolved;

    let generatedTitle: string | undefined;
    if (existingMessageCount === 0) {
      try {
        const titleResult = await adapter.chat(
          [
            { role: "system", content: "Eres un experto en nombrar conversaciones. Genera un título corto y descriptivo (máximo 6 palabras, sin puntuación final, en el idioma del usuario) para esta conversación. Responde SOLO con el título, sin comillas ni texto extra." },
            { role: "user", content: dto.message },
          ],
          { model: dto.model || AI_DEFAULTS.chat, maxTokens: 20, temperature: 0.3 },
          id as CorrelationId,
        );
        if (titleResult.ok) {
          const t = titleResult.value.choices[0]?.message?.content?.trim().replace(/^["']|["']$/g, "");
          if (t && t.length > 0) {
            generatedTitle = t.slice(0, 60);
            await this.prisma.conversation.update({
              where: { id },
              data: { title: generatedTitle },
            });
          } else {
            this.logger.warn(`Title generation returned empty for conversation ${id}`);
          }
        } else {
          this.logger.warn(
            `Title generation failed for conversation ${id}: ${titleResult.error?.message ?? titleResult.error}`,
          );
        }
      } catch (err) {
        // Title generation is best-effort; keep default title on failure
        this.logger.warn(
          `Title generation error for conversation ${id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      // Fallback determinístico: si la IA no generó título (límite de proveedor,
      // error, etc.), derivarlo del primer mensaje para no dejar "Nueva conversación".
      if (!generatedTitle) {
        const fallback = dto.message
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 60);
        if (fallback) {
          generatedTitle = fallback;
          await this.prisma.conversation.update({
            where: { id },
            data: { title: fallback },
          }).catch((e) => this.logger.warn(`Title fallback save failed: ${String(e)}`));
        }
      }
    }

    // Get last 5 messages for context only
    const history = await this.prisma.message.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: "asc" },
      take: 20,
    });

    const activeModel = dto.model || AI_DEFAULTS.chat;
    const maxCost = estimateMaxCostCents(activeModel);

    const budgetCheck = await this.budgetService.checkBudget(orgId, maxCost);
    if (!budgetCheck.fits) {
      return { error: "Presupuesto insuficiente para usar la IA.", userMessage: userMsg };
    }

    const chatMessages: ChatMessage[] = [
      { role: "system", content: systemPrompt },
      ...history.map((m) => ({ role: m.role as ChatRole, content: m.content })),
    ];

    try {
      const result = await adapter.chat(
        chatMessages,
        { model: activeModel, maxTokens: 4096, temperature: 0.7 },
        id as CorrelationId,
      );
      if (!result.ok) return { error: `${provider}: ${result.error.message}`, userMessage: userMsg };

      const usage = result.value.usage;
      if (usage?.totalTokens) {
        const actualCost = Math.max(1, Math.round(usage.totalTokens * maxCost / 1024));
        try {
          await this.budgetService.recordUsage(orgId, actualCost);
        } catch {
          // Budget exceeded mid-call — message sent but budget exhausted
        }
      }

      const aiContent = result.value.choices[0]?.message?.content;
      if (!aiContent) return { error: "Respuesta vacía", userMessage: userMsg };

      const aiMsg = await this.prisma.message.create({
        data: { conversationId: id, role: "assistant", content: aiContent },
      });

      return { userMessage: userMsg, assistantMessage: aiMsg, model: activeModel, usage, generatedTitle };
    } catch (err: unknown) {
      return { error: `Error: ${err instanceof Error ? err.message : String(err)}`, userMessage: userMsg };
    }
  }
}
