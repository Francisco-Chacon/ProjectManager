import { Controller, Get, Post, Patch, Delete, Body, Param, Query } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { ProviderService } from "./provider.service";
import { SettingsService } from "../settings/settings.service";
import { PrismaService } from "../../common/database/prisma.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";
import { CreateProviderDto, UpdateProviderDto } from "./dto/create-provider.dto";

@ApiTags("Providers")
@Controller("providers")
@Permissions("admin_providers:ver")
export class ProviderController {
  constructor(
    private readonly providerService: ProviderService,
    private readonly settingsService: SettingsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  @ApiOperation({ summary: "Create a provider" })
  create(
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: CreateProviderDto,
  ) {
    return this.providerService.create(orgId, dto.name, dto.baseUrl, dto.apiKey, dto.config);
  }

  @Get()
  @ApiOperation({ summary: "List all providers" })
  findAll(@CurrentUser("organizationId") orgId: string) {
    return this.providerService.findAll(orgId);
  }

  @Get("discover-models")
  @ApiOperation({ summary: "Discover available models from a provider's API" })
  async discoverModels(
    @CurrentUser("organizationId") orgId: string,
    @Query("provider") provider: string,
  ) {
    const apiKey = await this.settingsService.getRawValue(orgId, "api_keys", `${provider}_key`);

    const registered = await this.providerService.findByName(orgId, provider);
    const providerName = provider.toLowerCase();
    const defaultBaseUrl: Record<string, string> = {
      openrouter: "https://openrouter.ai/api/v1",
      openai: "https://api.openai.com/v1",
      anthropic: "https://api.anthropic.com/v1",
      google: "https://generativelanguage.googleapis.com/v1beta",
      ollama: "https://ollama.com/v1",
    };
    const baseUrl = registered?.baseUrl || defaultBaseUrl[providerName] || "https://openrouter.ai/api/v1";

    if (providerName === "ollama") {
      return this.discoverOllamaModels(baseUrl, apiKey);
    }

    if (!apiKey) {
      return { error: "API key no configurada. Agregala en Ajustes → API Keys." };
    }

    const url = `${baseUrl.replace(/\/$/, "")}/models`;

    const response = await fetch(url, { headers: { Authorization: `Bearer ${apiKey}` } });
    if (!response.ok) {
      return { error: `Proveedor respondió con status ${response.status}. Verificá la baseUrl.` };
    }

    const data = (await response.json()) as { data?: any[] };

    // Para providers directos (openai, anthropic, etc.) los IDs ya vienen sin prefijo.
    // Solo OpenRouter devuelve IDs con prefijo (vendor/model). No filtramos por
    // prefijo excepto en OpenRouter, para no descartar modelos reales.
    return (data.data || [])
      .filter((m: any) => providerName !== "openrouter" || !m.id || m.id.includes("/"))
      .map((m: any) => ({
      id: m.id,
      name: m.name || m.id,
      contextLength: m.context_length,
      pricing: m.pricing,
    }));
  }

  private async discoverOllamaModels(baseUrl: string, apiKey: string | null): Promise<unknown> {
    const root = baseUrl.trim().replace(/\/v1\/?$/, "").replace(/\/$/, "");
    const url = `${root}/api/tags`;
    const headers: Record<string, string> = {};
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

    const response = await fetch(url, { headers });
    if (!response.ok) {
      return { error: `Ollama respondió con status ${response.status}. Verificá la baseUrl (debe apuntar a https://ollama.com, sin /v1) y la API key.` };
    }

    const data = (await response.json()) as { models?: Array<{ name: string; model: string }> };
    return (data.models || []).map((m) => ({
      id: m.model || m.name,
      name: m.name || m.model,
      contextLength: undefined,
      pricing: undefined,
    }));
  }

  @Get("keys")
  async listKeys(@CurrentUser("organizationId") orgId: string) {
    const settings = await this.prisma.systemSetting.findMany({
      where: { organizationId: orgId, group: "api_keys" },
    });
    return settings.map((s) => ({
      id: s.id, key: s.key, label: s.label || s.key,
      provider: s.key.replace(/_key$/, ""),
      hasValue: !!s.value, isSensitive: s.isSensitive,
    }));
  }

  @Post("keys")
  async addKey(@CurrentUser("organizationId") orgId: string, @Body() dto: { provider: string; label: string; key: string }) {
    const settingKey = `${dto.provider}_key`;
    await this.prisma.systemSetting.upsert({
      where: { organizationId_group_key: { organizationId: orgId, group: "api_keys", key: settingKey } },
      update: { value: dto.key, label: dto.label },
      create: { organizationId: orgId, group: "api_keys", key: settingKey, value: dto.key, label: dto.label, type: "string", isSensitive: true },
    });
    return { ok: true, provider: dto.provider };
  }

  @Delete("keys/:key")
  async deleteKey(@CurrentUser("organizationId") orgId: string, @Param("key") key: string) {
    await this.prisma.systemSetting.deleteMany({ where: { organizationId: orgId, group: "api_keys", key } });
    return { ok: true };
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a provider by ID" })
  findOne(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.providerService.findOne(id, orgId);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update a provider" })
  update(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: UpdateProviderDto,
  ) {
    return this.providerService.update(id, orgId, dto as Record<string, unknown>);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Disable a provider" })
  remove(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.providerService.remove(id, orgId);
  }
}
