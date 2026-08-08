import "reflect-metadata";
import helmet from "helmet";
import compression from "compression";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { PinoLoggerService } from "./common/pino-logger.service";
import { initTracer } from "@inverai/observability";
import { validateEnv } from "./common/validators/env-validation";

async function bootstrap(): Promise<void> {
  const startupLogger = new Logger("Bootstrap");

  validateEnv(startupLogger);

  initTracer("api-orchestrator");

  const logger = new PinoLoggerService();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger,
    rawBody: true,
    bodyParser: true,
  });

  app.use(helmet());
  app.use(compression());

  const allowedOrigins = (process.env["CORS_ORIGINS"] || "").split(",").filter(Boolean);
  if (allowedOrigins.length === 0 && process.env["NODE_ENV"] === "development") {
    allowedOrigins.push("http://localhost:3000");
  }
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-correlation-id"],
  });

  app.setGlobalPrefix("api/v1");

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const httpAdapter = app.getHttpAdapter();

  httpAdapter.use("/api/v1/docs", (req: any, res: any, next: any) => {
    const auth = req.headers["authorization"] as string | undefined;
    const cookie = req.headers.cookie as string | undefined;
    const cookieToken = cookie?.match(/inverai_token=([^;]+)/)?.[1];
    if (!auth?.startsWith("Bearer ") && !cookieToken) {
      res.setHeader("WWW-Authenticate", "Bearer");
      return res.status(401).json({ error: true, message: "Token requerido para acceder a la documentación" });
    }
    next();
  });

  httpAdapter.use("/api/v1/docs-json", (req: any, res: any, next: any) => {
    const auth = req.headers["authorization"] as string | undefined;
    const cookie = req.headers.cookie as string | undefined;
    const cookieToken = cookie?.match(/inverai_token=([^;]+)/)?.[1];
    if (!auth?.startsWith("Bearer ") && !cookieToken) {
      res.setHeader("WWW-Authenticate", "Bearer");
      return res.status(401).json({ error: true, message: "Token requerido para acceder a la documentación" });
    }
    next();
  });

  const config = new DocumentBuilder()
    .setTitle("InverAI API")
    .setVersion("0.0.1")
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api/v1/docs", app, document);

  const port = process.env["PORT"] ?? 4000;
  await app.listen(port);
  logger.log(`API running on port ${port}`);
  logger.log(`Swagger: /api/v1/docs`);
  logger.log(`Environment: ${process.env["NODE_ENV"] ?? "development"}`);

  const signals = ["SIGTERM", "SIGINT"];
  for (const signal of signals) {
    process.on(signal, async () => {
      logger.log(`Received ${signal} — initiating graceful shutdown...`);
      await app.close();
      logger.log(`Application shut down gracefully`);
      process.exit(0);
    });
  }
}

void bootstrap();
