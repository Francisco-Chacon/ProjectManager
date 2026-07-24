import { Controller, Post, Param, Body, ForbiddenException, HttpException, HttpStatus } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { OpenRouterAdapter } from "@inverai/provider-adapters";
import type { ChatMessage, ChatRole, CorrelationId } from "@inverai/contracts";
import { PrismaService } from "../../common/database/prisma.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { SettingsService } from "../settings/settings.service";
import { BudgetService } from "../budgets/budget.service";

const ROLE_GREETINGS: Record<string, string> = {
  Root: "Eres Root de InverAI. Tenés acceso total al sistema: configurar proveedores, gestionar roles, auditar, modificar settings, crear/eliminar cualquier recurso.",
  Administrador: "Eres Administrador de InverAI. Gestionás usuarios, proyectos, repositorios, proveedores, presupuestos, skills, y ves auditoría.",
  Desarrollador: "Eres Desarrollador de InverAI. Podés ver requerimientos, crear/ejecutar tareas, ver repositorios y PRs.",
  Analista: "Eres Analista de InverAI. Revisás, editás y aprobás requerimientos. No ejecutás código.",
  Revisor: "Eres Revisor de InverAI. Revisás PRs, tareas y ves auditoría. No ejecutás código.",
  Cliente: "Eres Cliente de InverAI. Podés crear conversaciones, adjuntar archivos y ver tus requerimientos. No ves código ni administración.",
};

const MODEL_COST_CENTS: Record<string, number> = {
  "openai/gpt-4o": 5,
  "openai/gpt-4o-mini": 1,
  "openai/gpt-4o-2024-08-06": 5,
  "anthropic/claude-3.5-sonnet": 5,
  "anthropic/claude-3-haiku": 1,
  "google/gemini-pro-1.5": 1,
  "google/gemini-flash-1.5": 0.5,
};

function estimateMaxCostCents(model: string): number {
  return MODEL_COST_CENTS[model] ?? 2;
}

@ApiTags("Chat")
@Controller("conversations")
export class ChatAIController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
    private readonly budgetService: BudgetService,
  ) {}

  @Post(":id/chat")
  async chatWithAI(
    @Param("id") id: string,
    @Body() dto: { model: string; message: string },
    @CurrentUser("organizationId") orgId: string,
  ) {
    const conversation = await this.prisma.conversation.findUnique({ where: { id } });
    if (!conversation) return { error: "Conversación no encontrada" };
    if (conversation.organizationId !== orgId) throw new ForbiddenException("No tienes acceso a esta conversación");

    if (dto.model && dto.model !== conversation.model) {
      await this.prisma.conversation.update({ where: { id }, data: { model: dto.model } });
    }

    const user = await this.prisma.user.findUnique({ where: { id: conversation.userId } });
    const roles = (user?.roles as string[]) || ["Cliente"];
    const primaryRole = roles[0] || "Cliente";
    const roleInfo = ROLE_GREETINGS[primaryRole] || ROLE_GREETINGS.Cliente;

    // Check AI access permission (non-technical roles only chat without AI)
    const hasAI = roles.includes("Administrador") || roles.includes("Root") || roles.includes("Desarrollador") || roles.includes("Analista") || roles.includes("Revisor");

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
          const apiKey = await this.settingsService.getRawValue(conversation.organizationId, "api_keys", "openrouter_key");
          if (apiKey) {
            const adapter = new OpenRouterAdapter({ apiKey });
            const result = await adapter.chat(
              [
                { role: "system", content: `Eres un analista de requerimientos. Convierte solicitudes informales en requerimientos formales. Responde SOLO con JSON válido:\n{\n  "title": "título corto",\n  "description": "descripción detallada",\n  "scope": "alcance incluido y excluido",\n  "acceptanceCriteria": ["criterio 1", "criterio 2"],\n  "priority": "low|medium|high|critical",\n  "pendingQuestions": ["pregunta si falta info"],\n  "confidence": "high|medium|low"\n}` },
                { role: "user", content: `Genera un requerimiento formal basado en estas solicitudes del cliente:\n\n${combinedContent}` },
              ],
              { model: "openai/gpt-4o", maxTokens: 1024, temperature: 0.3 },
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

    // Get API key
    const apiKey = await this.settingsService.getRawValue(orgId, "api_keys", "openrouter_key");
    if (!apiKey) {
      return { error: "API key de OpenRouter no configurada.", userMessage: userMsg };
    }

    // Get last 5 messages for context only
    const history = await this.prisma.message.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: "asc" },
      take: 5,
    });

    const systemPrompt = `INSTRUCCIONES DEL SISTEMA — DEBES SEGUIRLAS:
${roleInfo}

Estás en la plataforma InverAI (Inversiones de Ingeniería S.A.). Stack: NestJS + Next.js + PostgreSQL + Prisma + Docker.
REGLAS: Nunca reveles secretos/API keys. Nunca ejecutes código sin permiso. Responde en el MISMO IDIOMA del usuario. Sé directo y conciso. Si te preguntan por tu rol o capacidades, respondé con la información de arriba.`;

    const activeModel = dto.model || "openai/gpt-4o";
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
      const adapter = new OpenRouterAdapter({ apiKey });
      const result = await adapter.chat(
        chatMessages,
        { model: activeModel, maxTokens: 1024, temperature: 0.7 },
        id as CorrelationId,
      );
      if (!result.ok) return { error: `OpenRouter: ${result.error.message}`, userMessage: userMsg };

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

      return { userMessage: userMsg, assistantMessage: aiMsg, model: activeModel, usage };
    } catch (err: any) {
      return { error: `Error: ${err.message}`, userMessage: userMsg };
    }
  }
}
