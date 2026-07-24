import { Logger } from "@nestjs/common";

export interface EnvVar {
  name: string;
  required: boolean;
  description: string;
  validate?: (value: string) => boolean;
}

const REQUIRED_VARS: EnvVar[] = [
  { name: "DATABASE_URL", required: true, description: "PostgreSQL connection string" },
  { name: "REDIS_URL", required: false, description: "Redis connection string" },
  { name: "JWT_SECRET", required: true, description: "JWT signing secret (min 32 chars)", validate: (v) => v.length >= 32 },
  { name: "ENCRYPTION_KEY", required: true, description: "AES-256 encryption key (64 hex chars)", validate: (v) => v.length === 64 },
  { name: "GITHUB_APP_ID", required: false, description: "GitHub App ID" },
  { name: "GITHUB_APP_PRIVATE_KEY", required: false, description: "GitHub App private key" },
  { name: "CORS_ORIGINS", required: false, description: "Comma-separated allowed origins" },
  { name: "OPENROUTER_API_KEY", required: false, description: "OpenRouter API key" },
  { name: "SMTP_HOST", required: false, description: "SMTP host for email" },
  { name: "SMTP_PORT", required: false, description: "SMTP port" },
  { name: "SMTP_USER", required: false, description: "SMTP username" },
  { name: "SMTP_PASS", required: false, description: "SMTP password" },
  { name: "STORAGE_ENDPOINT", required: false, description: "S3/MinIO endpoint" },
  { name: "STORAGE_ACCESS_KEY", required: false, description: "Storage access key" },
  { name: "STORAGE_SECRET_KEY", required: false, description: "Storage secret key" },
  { name: "WEB_URL", required: false, description: "Frontend URL" },
  { name: "API_URL", required: false, description: "API URL" },
  { name: "OTEL_EXPORTER_OTLP_ENDPOINT", required: false, description: "OpenTelemetry endpoint" },
  { name: "REQUEST_TIMEOUT_MS", required: false, description: "Request timeout in ms" },
  { name: "DATABASE_POOL_SIZE", required: false, description: "Prisma connection pool size" },
  { name: "DATABASE_TIMEOUT_MS", required: false, description: "Database query timeout" },
  { name: "LOG_LEVEL", required: false, description: "Log level (trace/debug/info/warn/error)" },
];

export function validateEnv(logger: Logger): boolean {
  let valid = true;
  const missing: string[] = [];
  const invalid: string[] = [];

  for (const v of REQUIRED_VARS) {
    const value = process.env[v.name];
    if (!value || value.trim() === "") {
      if (v.required) {
        missing.push(v.name);
        valid = false;
      }
      continue;
    }
    if (v.validate && !v.validate(value)) {
      invalid.push(v.name);
      valid = false;
    }
  }

  if (missing.length > 0) {
    logger.error({ missing }, `Faltan variables de entorno requeridas: ${missing.join(", ")}`);
  }
  if (invalid.length > 0) {
    logger.error({ invalid }, `Variables de entorno con formato inválido: ${invalid.join(", ")}`);
  }

  if (valid) {
    logger.log("Environment variables validated successfully");
  }

  return valid;
}
