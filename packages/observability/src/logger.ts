import pino, { type Logger as PinoLoggerInstance } from "pino";

const SECRET_PATTERNS: ReadonlyArray<[RegExp, string]> = [
  [/(?:sk|sk-proj)-[a-zA-Z0-9]{20,}/g, "sk-[REDACTED]"],
  [/ghp_[a-zA-Z0-9]{36}/g, "ghp_[REDACTED]"],
  [/github_pat_[a-zA-Z0-9_]{40,}/g, "github_pat_[REDACTED]"],
  [/Bearer\s+[A-Za-z0-9\-_./+=]{20,}/g, "Bearer [REDACTED]"],
  [
    /-----BEGIN RSA PRIVATE KEY-----[\s\S]*?-----END RSA PRIVATE KEY-----/g,
    "[RSA PRIVATE KEY — REDACTED]",
  ],
  [
    /-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/g,
    "[PRIVATE KEY — REDACTED]",
  ],
  [/-----BEGIN EC PRIVATE KEY-----[\s\S]*?-----END EC PRIVATE KEY-----/g, "[EC PRIVATE KEY — REDACTED]"],
  [/password[:=]\s*["'][^"']+["']/gi, 'password="[REDACTED]"'],
  [/api_key[:=]\s*["'][^"']+["']/gi, 'api_key="[REDACTED]"'],
  [/secret[:=]\s*["'][^"']+["']/gi, 'secret="[REDACTED]"'],
  [
    /ebey[0-9a-zA-Z_-]{20,}/g,
    "ebey[REDACTED]",
  ],
  [/supabase_key_[a-zA-Z0-9._-]{20,}/g, "supabase_key_[REDACTED]"],
  [/eyJ[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}/g, "[JWT REDACTED]"],
];

function redactValue(value: string): string {
  let cleaned = value;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    cleaned = cleaned.replace(pattern, replacement);
  }
  return cleaned;
}

function deepRedact(obj: unknown, depth: number = 0): unknown {
  if (depth > 15) {
    return "[MAX DEPTH REACHED]";
  }

  if (typeof obj === "string") {
    return redactValue(obj);
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => deepRedact(item, depth + 1));
  }

  if (obj !== null && typeof obj === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      result[key] = deepRedact(value, depth + 1);
    }
    return result;
  }

  return obj;
}

export function redactSecrets(obj: unknown): unknown {
  return deepRedact(obj);
}

const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "apiKey",
  "api_key",
  "secret",
  "authorization",
  "accessToken",
  "access_token",
  "refreshToken",
  "refresh_token",
  "privateKey",
  "private_key",
  "appKey",
  "app_key",
  "signingKey",
  "signing_key",
  "serviceRoleKey",
  "service_role_key",
  "anonKey",
  "anon_key",
  "openrouter_api_key",
  "github_app_private_key",
  "jwt_secret",
]);

const REDACT_PATHS: string[] = [...SENSITIVE_KEYS];

for (const key of SENSITIVE_KEYS) {
  REDACT_PATHS.push(`*.${key}`);
  REDACT_PATHS.push(`headers.${key}`);
  REDACT_PATHS.push(`env.${key}`);
  REDACT_PATHS.push(`body.${key}`);
  REDACT_PATHS.push(`query.${key}`);
}

export interface CreateLoggerOptions {
  level?: string;
  pretty?: boolean;
  name?: string;
}

export function createLogger(options?: CreateLoggerOptions): PinoLoggerInstance {
  const isProduction =
    process.env["NODE_ENV"] === "production" &&
    options?.pretty !== true;

  const baseConfig = {
    level: options?.level ?? process.env["LOG_LEVEL"] ?? "info",
    name: options?.name ?? "inverai",
    serializers: {
      req: (req: Record<string, unknown>) => ({
        method: req["method"],
        url: req["url"],
        correlationId:
          typeof req["headers"] === "object" && req["headers"] !== null
            ? (req["headers"] as Record<string, unknown>)[
                "x-correlation-id"
              ]
            : undefined,
        contentLength:
          typeof req["headers"] === "object" && req["headers"] !== null
            ? (req["headers"] as Record<string, unknown>)["content-length"]
            : undefined,
      }),
      res: (res: Record<string, unknown>) => ({
        statusCode: res["statusCode"],
        contentLength:
          typeof res["headers"] === "object" && res["headers"] !== null
            ? (res["headers"] as Record<string, unknown>)["content-length"]
            : undefined,
      }),
      err: pino.stdSerializers.err,
      error: pino.stdSerializers.err,
    },
    redact: {
      paths: REDACT_PATHS,
      censor: "[REDACTED]",
      remove: false,
    },
  };

  if (!isProduction) {
    return pino({
      ...baseConfig,
      transport: {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:standard",
          ignore: "pid,hostname",
          messageFormat: "{msg}",
        },
      },
    });
  }

  return pino(baseConfig);
}

let defaultLogger: PinoLoggerInstance | null = null;

export { type PinoLoggerInstance as Logger };

export function getLogger(): PinoLoggerInstance {
  if (!defaultLogger) {
    defaultLogger = createLogger();
  }
  return defaultLogger;
}

export function resetLogger(): void {
  defaultLogger = null;
}
