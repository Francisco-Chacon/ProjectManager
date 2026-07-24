import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { RedisContainer, type StartedRedisContainer } from "@testcontainers/redis";
import { execSync } from "node:child_process";
import * as path from "node:path";

export interface Containers {
  pg: StartedPostgreSqlContainer;
  redis: StartedRedisContainer;
  stop: () => Promise<void>;
}

export async function startTestContainers(): Promise<Containers> {
  const pg = await new PostgreSqlContainer("pgvector/pgvector:0.8.0-pg16")
    .withDatabase("inverai_test")
    .start();
  const redis = await new RedisContainer("redis:7-alpine").start();

  const dbUrl = pg.getConnectionUri();

  process.env["DATABASE_URL"] = dbUrl;
  process.env["REDIS_HOST"] = redis.getHost();
  process.env["REDIS_PORT"] = String(redis.getPort());

  const { Client } = await import("pg");
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  await client.query("CREATE EXTENSION IF NOT EXISTS vector");
  await client.end();

  const schemaPath = path.resolve(
    process.cwd(),
    "../../infra/database/prisma/schema.prisma",
  );
  execSync(`npx prisma db push --schema="${schemaPath}" --skip-generate --accept-data-loss`, {
    env: { ...process.env, DATABASE_URL: dbUrl },
    stdio: "pipe",
  });

  return {
    pg,
    redis,
    stop: async () => {
      await redis.stop({ timeout: 5_000 });
      await pg.stop({ timeout: 10_000 });
    },
  };
}
