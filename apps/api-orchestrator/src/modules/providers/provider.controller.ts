import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ForbiddenException } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { ProviderService } from "./provider.service";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";
import { CreateProviderDto, UpdateProviderDto } from "./dto/create-provider.dto";
import { getProviderPreset } from "./provider-presets";

@ApiTags("Providers")
@Controller("providers")
@Permissions("admin_providers:ver")
export class ProviderController {
  constructor(
    private readonly providerService: ProviderService,
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  @Post()
  @ApiOperation({ summary: "Create a provider" })
  create(
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: CreateProviderDto,
  ) {
    return this.providerService.create(orgId, dto.name, dto.baseUrl ?? "", dto.apiKey, dto.config);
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
    const registered = await this.providerService.findByName(orgId, provider);
    const providerName = provider.toLowerCase();
    const preset = getProviderPreset(providerName);

    const baseUrl = registered?.baseUrl?.trim() || preset?.baseUrl || "";
    if (!baseUrl) {
      return { error: `No hay baseUrl configurada para el proveedor "${provider}" y no existe preset conocido. Configurá la baseUrl en Proveedores.` };
    }

    const apiKey = registered?.apiKeyEncrypted
      ? this.crypto.decrypt(registered.apiKeyEncrypted)
      : null;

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
    const providers = await this.prisma.provider.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "asc" },
    });
    return providers.map((p) => ({
      id: p.id,
      key: p.id,
      label: p.name,
      provider: p.name,
      baseUrl: p.baseUrl,
      hasValue: !!p.apiKeyEncrypted,
      isSensitive: true,
    }));
  }

  @Post("keys")
  async addKey(@CurrentUser("organizationId") orgId: string, @Body() dto: { provider: string; label?: string; key: string }) {
    const name = dto.provider.trim();
    if (!name) throw new ForbiddenException("Provider requerido");

    const existing = await this.providerService.findByName(orgId, name);
    const preset = getProviderPreset(name);

    if (existing) {
      const updated = await this.prisma.provider.updateMany({
        where: { id: existing.id, organizationId: orgId },
        data: { apiKeyEncrypted: this.crypto.encrypt(dto.key) },
      });
      if (updated.count === 0) throw new ForbiddenException("No se pudo actualizar el proveedor");
      return { ok: true, provider: name };
    }

    const baseUrl = preset?.baseUrl ?? "";
    await this.prisma.provider.create({
      data: {
        organizationId: orgId,
        name,
        baseUrl,
        apiKeyEncrypted: this.crypto.encrypt(dto.key),
      },
    });
    return { ok: true, provider: name };
  }

  @Delete("keys/:key")
  async deleteKey(@CurrentUser("organizationId") orgId: string, @Param("key") key: string) {
    const provider = await this.prisma.provider.findFirst({
      where: { organizationId: orgId, OR: [{ id: key }, { name: key }] },
    });
    if (provider) {
      await this.providerService.remove(provider.id, orgId);
    }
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
