import { PrismaClient } from "@prisma/client";
import * as crypto from "crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

const DEV_PASSWORD = process.env["DEV_PASSWORD"] || "inverai-dev";
const DEV_HASH = hashPassword(DEV_PASSWORD);

async function main() {
  console.log("Seeding InverAI database...");

  const org = await prisma.organization.upsert({
    where: { slug: "inversiones-de-ingenieria" },
    update: {},
    create: {
      name: "Inversiones de Ingenieria S.A. de C.V.",
      slug: "inversiones-de-ingenieria",
      plan: "free",
      settings: { timezone: "America/Argentina/Buenos_Aires", locale: "es-AR" },
    },
  });
  console.log(`  Org: ${org.name}`);

  const orgB = await prisma.organization.upsert({
    where: { slug: "otra-empresa" },
    update: {},
    create: { name: "Otra Empresa S.A.", slug: "otra-empresa", plan: "free", settings: {} },
  });

  const userData = [
    { email: "admin@inverai.local", name: "Admin Demo", roles: ["Root", "Administrador"], orgId: org.id },
    { email: "dev@inverai.local", name: "Desarrollador Demo", roles: ["Desarrollador"], orgId: org.id },
    { email: "revisor@inverai.local", name: "Revisor Demo", roles: ["Revisor"], orgId: org.id },
    { email: "analista@inverai.local", name: "Analista Demo", roles: ["Analista"], orgId: org.id },
    { email: "cliente@inverai.local", name: "Cliente Demo", roles: ["Cliente"], orgId: org.id },
    { email: "admin@otraempresa.local", name: "Admin Otra Empresa", roles: ["Administrador"], orgId: orgB.id },
  ];

  const users = [];
  for (const u of userData) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { passwordHash: DEV_HASH },
      create: { organizationId: u.orgId, email: u.email, name: u.name, passwordHash: DEV_HASH, roles: u.roles, settings: { theme: "system" } },
    });
    users.push(user);
  }
  const [admin, dev, revisor, analista, cliente] = users;
  console.log(`  Users: ${users.length}`);

  const pd = [
    { name: "Piloto", slug: "piloto", desc: "Proyecto piloto de la plataforma InverAI", orgId: org.id },
    { name: "Web Corporativa", slug: "web-corp", desc: "Sitio web corporativo", orgId: org.id },
    { name: "Proyecto B", slug: "proyecto-b", desc: "Proyecto en otra empresa", orgId: orgB.id },
  ];
  const projects = [];
  for (const p of pd) {
    const project = await prisma.project.upsert({
      where: { organizationId_slug: { organizationId: p.orgId, slug: p.slug } },
      update: {},
      create: { organizationId: p.orgId, name: p.name, slug: p.slug, description: p.desc, status: "active", config: {} },
    });
    projects.push(project);
  }
  const [piloto, webCorp] = projects;
  console.log(`  Projects: ${projects.length}`);

  const rd = [
    { githubId: 1001, fullName: "inverai/piloto-api", url: "https://github.com/inverai/piloto-api", organizationId: org.id, projectId: piloto!.id },
    { githubId: 1002, fullName: "inverai/piloto-web", url: "https://github.com/inverai/piloto-web", organizationId: org.id, projectId: piloto!.id },
    { githubId: 1003, fullName: "inverai/web-corp", url: "https://github.com/inverai/web-corp", organizationId: org.id, projectId: webCorp!.id },
  ];
  for (const r of rd) {
    await prisma.repository.upsert({
      where: { organizationId_fullName: { organizationId: r.organizationId, fullName: r.fullName } },
      update: {},
      create: { ...r, isAuthorized: true, platform: "github", defaultBranch: "main" },
    });
  }
  console.log("  Repositories: 3");

  await prisma.skill.upsert({
    where: { id: "seed-skill-react" },
    update: {},
    create: {
      id: "seed-skill-react",
      organizationId: org.id,
      name: "React Component Generator",
      description: "Genera componentes React con TypeScript, tests y estilos Tailwind.",
      version: 1,
      source: "agent-skills",
      sourceUrl: "https://github.com/addyosmani/agent-skills",
      sourceCommit: "abc123def",
      status: "approved",
      tools: ["read_file", "write_file", "execute_command"],
      permissions: ["file:write", "command:execute:npm"],
      createdBy: admin!.id,
      reviewedBy: revisor!.id,
      approvedBy: admin!.id,
    },
  });
  console.log("  Skills: 1");

  // Skills de QA integradas de base (adaptadas a auditoría de código/repo,
  // que es lo que la plataforma puede ejecutar con la opción "Revisar código").
  const qaSkills = [
    {
      id: "seed-qa-security",
      name: "qa-security",
      description: "Auditoría de seguridad en el código: secretos expuestos, inyección, headers, CORS, autenticación y buenas prácticas OWASP. Devuelve puntuación de riesgo.",
      source: "agente-qa",
      sourceUrl: "https://forgejo.invering.com/INVERING/Agente-QA",
      tools: ["read_file", "search_code"],
      permissions: ["file:read"],
    },
    {
      id: "seed-qa-accessibility",
      name: "qa-accessibility",
      description: "Auditoría de accesibilidad en el código: contraste, labels, ARIA, navegación por teclado y lectores de pantalla, conforme a WCAG 2.1 AA.",
      source: "agente-qa",
      sourceUrl: "https://forgejo.invering.com/INVERING/Agente-QA",
      tools: ["read_file", "search_code"],
      permissions: ["file:read"],
    },
    {
      id: "seed-qa-performance",
      name: "qa-performance",
      description: "Auditoría de rendimiento del código: LCP, FCP, CLS, TTFB, peso de página, requests y optimizaciones de carga.",
      source: "agente-qa",
      sourceUrl: "https://forgejo.invering.com/INVERING/Agente-QA",
      tools: ["read_file", "search_code"],
      permissions: ["file:read"],
    },
    {
      id: "seed-qa-form-testing",
      name: "qa-form-testing",
      description: "Testing de formularios: validación, edge cases, estados vacíos, inyecciones y límites.",
      source: "agente-qa",
      sourceUrl: "https://forgejo.invering.com/INVERING/Agente-QA",
      tools: ["read_file", "search_code"],
      permissions: ["file:read"],
    },
    {
      id: "seed-qa-e2e",
      name: "qa-e2e",
      description: "Auditoría end-to-end del proyecto: mapeo de rutas, revisión de flujos, formularios y generación de reporte final.",
      source: "agente-qa",
      sourceUrl: "https://forgejo.invering.com/INVERING/Agente-QA",
      tools: ["read_file", "search_code"],
      permissions: ["file:read"],
    },
    {
      id: "seed-report-generator",
      name: "report-generator",
      description: "Genera un reporte profesional de QA en markdown con resumen ejecutivo, hallazgos, métricas, evidencias y conclusiones.",
      source: "agente-qa",
      sourceUrl: "https://forgejo.invering.com/INVERING/Agente-QA",
      tools: ["write_file"],
      permissions: ["file:write"],
    },
  ];

  for (const s of qaSkills) {
    await prisma.skill.upsert({
      where: { id: s.id },
      update: {},
      create: {
        id: s.id,
        organizationId: org.id,
        name: s.name,
        description: s.description,
        version: 1,
        source: s.source,
        sourceUrl: s.sourceUrl,
        sourceCommit: "integrated",
        status: "approved",
        tools: s.tools,
        permissions: s.permissions,
        createdBy: admin!.id,
        reviewedBy: revisor!.id,
        approvedBy: admin!.id,
      },
    });
  }
  console.log("  Skills: QA integradas");

  const provider = await prisma.provider.upsert({
    where: { id: "seed-openrouter" },
    update: {},
    create: {
      id: "seed-openrouter",
      organizationId: org.id,
      name: "OpenRouter",
      baseUrl: "https://openrouter.ai/api/v1",
      config: { apiKeyEnv: "OPENROUTER_API_KEY" },
      status: "active",
    },
  });

  await prisma.aIModel.upsert({
    where: { id: "seed-model-gpt4o" },
    update: {},
    create: {
      id: "seed-model-gpt4o",
      providerId: provider.id,
      name: "openai/gpt-4o",
      variant: "latest",
      type: "chat",
      config: { capabilities: ["chat", "function_calling", "vision"], maxTokens: 16384, contextWindow: 128000 },
      costPer1k: 0.005,
      status: "active",
    },
  });
  console.log("  Providers: 1, Models: 1");

  await prisma.budget.upsert({
    where: { id: "seed-budget-org" },
    update: {},
    create: {
      id: "seed-budget-org",
      organizationId: org.id,
      name: "Presupuesto mensual",
      amount: 5000,
      period: "monthly",
      used: 0,
      status: "active",
    },
  });
  console.log("  Budget: 1");

  const defaultSettings = [
    { group: "email", key: "host", value: "", label: "Servidor SMTP", type: "string", isSensitive: false },
    { group: "email", key: "port", value: "587", label: "Puerto", type: "string", isSensitive: false },
    { group: "email", key: "from_name", value: "InverAI Platform", label: "Nombre remitente", type: "string", isSensitive: false },
    { group: "email", key: "from_email", value: "", label: "Email remitente", type: "string", isSensitive: false },
    { group: "email", key: "ssl", value: "false", label: "SSL", type: "string", isSensitive: false },
    { group: "email", key: "username", value: "", label: "Usuario SMTP", type: "string", isSensitive: false },
    { group: "email", key: "password", value: "", label: "Contraseña SMTP", type: "string", isSensitive: true },
    { group: "api_keys", key: "openrouter_key", value: "", label: "OpenRouter API Key", type: "string", isSensitive: true },
    { group: "api_keys", key: "github_app_id", value: "", label: "GitHub App ID", type: "string", isSensitive: false },
  ];

  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { organizationId_group_key: { organizationId: org.id, group: s.group, key: s.key } },
      update: {},
      create: { organizationId: org.id, ...s },
    });
  }
  console.log(`  System Settings: ${defaultSettings.length}`);

  const conv = await prisma.conversation.create({
    data: {
      organizationId: org.id,
      projectId: piloto!.id,
      userId: cliente!.id,
      title: "Agregar endpoint de busqueda",
      status: "active",
    },
  });

  await prisma.message.createMany({
    data: [
      { conversationId: conv.id, role: "user", content: "Necesito agregar un endpoint para buscar productos por nombre y categoria en la API." },
      { conversationId: conv.id, role: "assistant", content: "Entendido. Voy a generar un requerimiento formal. Confirmas si la busqueda debe ser exacta o con coincidencia parcial (ILIKE)?" },
      { conversationId: conv.id, role: "user", content: "Coincidencia parcial, tipo ILIKE. Y que soporte paginacion." },
    ],
  });
  console.log("  Conversation: 1 with 3 messages");

  await prisma.requirement.create({
    data: {
      organizationId: org.id,
      projectId: piloto!.id,
      conversationId: conv.id,
      title: "Endpoint de busqueda de productos con filtros y paginacion",
      description: "Se requiere endpoint REST GET /api/products/search con parametros: q (busqueda parcial ILIKE), category (filtro exacto), page, limit.",
      acceptanceCriteria: [
        "GET /api/products/search?q=laptop&category=electronics devuelve productos filtrados",
        "Busqueda sin resultados devuelve array vacio con paginacion",
        "Paginacion: page y limit con valores por defecto (1, 20)",
        "Maximo 100 resultados por pagina",
        "Respuesta incluye total, page, limit, totalPages",
      ],
      priority: "medium",
      status: "draft",
      createdBy: analista!.id,
    },
  });
  console.log("  Requirement: 1");

  await prisma.auditEvent.createMany({
    data: [
      { organizationId: org.id, userId: admin!.id, action: "seed.created", resourceType: "organization", resourceId: org.id, metadata: { seed: true } },
      { organizationId: org.id, userId: admin!.id, action: "user.created", resourceType: "user", resourceId: admin!.id, metadata: { seed: true } },
    ],
  });
  console.log("  Audit events: 2");

  const memories: unknown[] = [];
  memories.push(await prisma.memory.upsert({
    where: { id: "seed-memory-episodic" },
    update: {},
    create: {
      id: "seed-memory-episodic",
      organizationId: org.id,
      projectId: piloto!.id,
      type: "episodic",
      title: "Migracion de autenticacion completada",
      content: "El equipo migro la autenticacion de JWT manual a Supabase Auth en el sprint 12.",
      source: "retrospective",
      sourceVersion: "sprint-12",
      author: dev!.id,
      classification: "internal",
      confidence: "high",
      status: "captured",
      searchText: "migracion autenticacion JWT Supabase Auth sprint 12",
    },
  }));
  memories.push(await prisma.memory.upsert({
    where: { id: "seed-memory-semantic" },
    update: {},
    create: {
      id: "seed-memory-semantic",
      organizationId: org.id,
      projectId: piloto!.id,
      type: "semantic",
      title: "Estructura del monolito modular",
      content: "El backend sigue un monolito modular con NestJS. Modulos: src/modules/{nombre}/.",
      source: "architecture-docs",
      sourceVersion: "commit-a1b2c3d",
      author: admin!.id,
      classification: "internal",
      confidence: "high",
      status: "captured",
      searchText: "monolito modular NestJS estructura",
    },
  }));
  console.log("  Memories: 2");

  console.log("\nSeed completed successfully.");
  console.log("  Dev password:", DEV_PASSWORD);
  console.log("  Accounts: admin@inverai.local, dev@inverai.local, revisor@inverai.local, analista@inverai.local, cliente@inverai.local");
  console.log("  Cross-org: admin@otraempresa.local");
}

main()
  .catch((error) => { console.error("Seed failed:", error); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
