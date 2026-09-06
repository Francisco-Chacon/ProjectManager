import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";

const ALWAYS_SENSITIVE_KEYS = new Set([
  "forgejo_token",
  "password",
  "openrouter_key",
  "openai_key",
  "anthropic_key",
  "google_key",
  "mistral_key",
  "groq_key",
  "deepseek_key",
  "ollama_key",
  "github_private_key",
  "github_app_client_secret",
  "github_webhook_secret",
  "github_org_pat",
  "smtp_password",
]);

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async getAll(orgId: string, group?: string) {
    const where: any = { organizationId: orgId };
    if (group) where.group = group;
    const settings = await this.prisma.systemSetting.findMany({
      where,
      orderBy: { group: "asc" },
    });
    return settings.map((s) => ({
      ...s,
      value: s.isSensitive || ALWAYS_SENSITIVE_KEYS.has(s.key) ? "••••••••" : s.value,
    }));
  }

  async getRawValue(
    orgId: string,
    group: string,
    key: string,
  ): Promise<string | null> {
    const setting = await this.prisma.systemSetting.findUnique({
      where: {
        organizationId_group_key: { organizationId: orgId, group, key },
      },
    });
    if (!setting) return null;
    if (setting.isSensitive && setting.encryptedValue) {
      return this.crypto.decrypt(setting.encryptedValue);
    }
    return setting.value;
  }

  async _isSensitive(orgId: string, group: string, key: string): Promise<boolean> {
    const existing = await this.prisma.systemSetting.findUnique({
      where: { organizationId_group_key: { organizationId: orgId, group, key } },
      select: { isSensitive: true },
    });
    return existing?.isSensitive ?? false;
  }

  async updateGroup(
    orgId: string,
    group: string,
    values: Record<string, string>,
  ) {
    const results = [];
    for (const [key, value] of Object.entries(values)) {
      if (value.match(/^[••]+$/)) continue;

      const sensitive = await this._isSensitive(orgId, group, key) || ALWAYS_SENSITIVE_KEYS.has(key);
      const data: any = {};
      if (sensitive) {
        data.encryptedValue = this.crypto.encrypt(value);
        data.value = "••••••••";
      } else {
        data.value = value;
      }

      const setting = await this.prisma.systemSetting.upsert({
        where: {
          organizationId_group_key: { organizationId: orgId, group, key },
        },
        update: data,
        create: {
          organizationId: orgId,
          group,
          key,
          value: sensitive ? "••••••••" : value,
          encryptedValue: sensitive ? this.crypto.encrypt(value) : undefined,
          isSensitive: sensitive,
          type: "string",
        },
      });
      results.push(setting);
    }
    return results;
  }

  async seedDefaults(orgId: string) {
    const defaults = [
      {
        group: "email",
        key: "host",
        value: "",
        label: "Servidor SMTP",
        type: "string",
        isSensitive: false,
      },
      {
        group: "email",
        key: "port",
        value: "587",
        label: "Puerto",
        type: "number",
        isSensitive: false,
      },
      {
        group: "email",
        key: "username",
        value: "",
        label: "Usuario",
        type: "string",
        isSensitive: false,
      },
      {
        group: "email",
        key: "password",
        value: "",
        label: "Contraseña",
        type: "string",
        isSensitive: true,
      },
      {
        group: "email",
        key: "from_name",
        value: "InverAI Platform",
        label: "Nombre remitente",
        type: "string",
        isSensitive: false,
      },
      {
        group: "email",
        key: "from_email",
        value: "",
        label: "Email remitente",
        type: "string",
        isSensitive: false,
      },
      {
        group: "email",
        key: "ssl",
        value: "false",
        label: "SSL",
        type: "boolean",
        isSensitive: false,
      },
      {
        group: "email",
        key: "tls",
        value: "true",
        label: "TLS",
        type: "boolean",
        isSensitive: false,
      },
      {
        group: "email",
        key: "auth",
        value: "true",
        label: "Autenticación",
        type: "boolean",
        isSensitive: false,
      },
      {
        group: "api_keys",
        key: "openrouter_key",
        value: "",
        label: "OpenRouter API Key",
        type: "string",
        isSensitive: true,
      },
      {
        group: "api_keys",
        key: "openai_key",
        value: "",
        label: "OpenAI API Key",
        type: "string",
        isSensitive: true,
      },
      {
        group: "api_keys",
        key: "ollama_key",
        value: "",
        label: "Ollama API Key",
        description: "API Key de Ollama Cloud (https://ollama.com). Dejar vacío para instancia local.",
        type: "string",
        isSensitive: true,
      },
      {
        group: "api_keys",
        key: "github_app_id",
        value: "",
        label: "GitHub App ID",
        type: "string",
        isSensitive: false,
      },
      {
        group: "api_keys",
        key: "github_private_key",
        value: "",
        label: "GitHub Private Key",
        type: "string",
        isSensitive: true,
      },
      {
        group: "api_keys",
        key: "github_app_client_id",
        value: "",
        label: "GitHub App Client ID",
        type: "string",
        isSensitive: false,
      },
      {
        group: "api_keys",
        key: "github_app_client_secret",
        value: "",
        label: "GitHub App Client Secret",
        type: "string",
        isSensitive: true,
      },
      {
        group: "api_keys",
        key: "github_webhook_secret",
        value: "",
        label: "GitHub Webhook Secret",
        type: "string",
        isSensitive: true,
      },
      {
        group: "api_keys",
        key: "github_org_pat",
        value: "",
        label: "GitHub PAT de la organización",
        description: "Personal Access Token org-level. Se usa cuando el usuario no tiene token propio.",
        type: "string",
        isSensitive: true,
      },
      {
        group: "git_hosting",
        key: "forgejo_url",
        value: "",
        label: "Forgejo URL",
        description: "URL base de la instancia Forgejo (ej: https://git.tudominio.com)",
        type: "string",
        isSensitive: false,
      },
      {
        group: "git_hosting",
        key: "forgejo_token",
        value: "",
        label: "Forgejo Token",
        description: "Personal Access Token de Forgejo con permisos repo + pull_request + issue",
        type: "string",
        isSensitive: true,
      },
      {
        group: "sandbox",
        key: "cpu_limit",
        value: "2.0",
        label: "CPU cores máximos",
        type: "number",
        isSensitive: false,
      },
      {
        group: "sandbox",
        key: "memory_limit_mb",
        value: "2048",
        label: "Memoria máxima (MB)",
        type: "number",
        isSensitive: false,
      },
      {
        group: "sandbox",
        key: "disk_limit_mb",
        value: "4096",
        label: "Disco máximo (MB)",
        type: "number",
        isSensitive: false,
      },
      {
        group: "sandbox",
        key: "process_limit",
        value: "50",
        label: "Procesos máximos",
        type: "number",
        isSensitive: false,
      },
      {
        group: "sandbox",
        key: "timeout_seconds",
        value: "600",
        label: "Timeout máximo (segundos)",
        type: "number",
        isSensitive: false,
      },
      {
        group: "sandbox",
        key: "max_files",
        value: "1000",
        label: "Archivos máximos modificados",
        type: "number",
        isSensitive: false,
      },
      {
        group: "sandbox",
        key: "max_lines",
        value: "50000",
        label: "Líneas máximas modificadas",
        type: "number",
        isSensitive: false,
      },
      {
        group: "sandbox",
        key: "network_allowlist",
        value: "npmjs.org,registry.npmjs.org,github.com,api.github.com",
        label: "Destinos de red permitidos",
        description: "Lista separada por comas de dominios a los que el sandbox puede conectarse",
        type: "string",
        isSensitive: false,
      },
    ];

    for (const d of defaults) {
      await this.prisma.systemSetting.upsert({
        where: {
          organizationId_group_key: {
            organizationId: orgId,
            group: d.group,
            key: d.key,
          },
        },
        update: {},
        create: { organizationId: orgId, ...d },
      });
    }
  }

  async sendTestEmail(orgId: string, to: string) {
    const host = await this.getRawValue(orgId, "email", "host");
    const port = await this.getRawValue(orgId, "email", "port");
    const user = await this.getRawValue(orgId, "email", "username");
    const pass = await this.getRawValue(orgId, "email", "password");
    const fromName = await this.getRawValue(orgId, "email", "from_name");
    const fromEmail = await this.getRawValue(orgId, "email", "from_email");
    const ssl = await this.getRawValue(orgId, "email", "ssl");
    const auth = await this.getRawValue(orgId, "email", "auth");

    if (!host || !port) {
      throw new Error(
        "SMTP no configurado. Configurá host y puerto en Ajustes → Email.",
      );
    }

    const { default: nodemailer } = await import("nodemailer");
    const transporter = nodemailer.createTransport({
      host,
      port: parseInt(port),
      secure: ssl === "true" || parseInt(port) === 465,
      // Autentica cuando hay usuario y contraseña configurados, o cuando el
      // toggle auth está activo. No depende del toggle (que puede no existir).
      auth: user && pass && (auth === "true" || !auth)
        ? { user, pass }
        : undefined,
    });

    await transporter.sendMail({
      from: `"${fromName || "InverAI"}" <${fromEmail || user || "no-reply@invering.com"}>`,
      to,
      subject: "InverAI — Test Email",
      html: "<h1>InverAI Platform</h1><p>Email de prueba enviado correctamente.</p>",
    });

    return { success: true, message: `Test email sent to ${to}` };
  }
}
