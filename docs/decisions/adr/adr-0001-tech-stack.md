# ADR-0001: Stack tecnológico inicial

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Product Owner Técnico, Tech Lead

## Contexto

Se inicia la construcción de la plataforma interna de desarrollo asistido por IA descrita en `especificacion-plataforma-ia.md`. Es necesario definir un stack tecnológico base que permita avanzar con el MVP sin comprometer la extensibilidad futura, la intercambiabilidad de proveedores y el aislamiento entre organizaciones.

La especificación contractual exige una arquitectura basada en puertos y adaptadores, un monolito modular como punto de partida, y TypeScript estricto como lenguaje principal. Toda dependencia directa sobre servicios externos está prohibida fuera de las capas de infraestructura.

## Problema

Seleccionar un conjunto de tecnologías que cumplan simultáneamente:

1. **Productividad temprana:** permitir que un equipo pequeño entregue el MVP en semanas.
2. **Evolución hacia servicios aislados:** los módulos de memoria, sandbox, agentes, Graphify y SkillOpt deben poder extraerse a procesos independientes sin reescribir la lógica de negocio.
3. **Intercambiabilidad de proveedores:** todos los servicios externos (IA, almacenamiento, autenticación, GitHub) deben operar detrás de interfaces.
4. **Seguridad desde el día uno:** mínimo privilegio, secretos nunca en frontend, aislamiento entre organizaciones.
5. **Coherencia con las tecnologías aprobadas en AGENTS.md:** las decisiones ya documentadas son vinculantes salvo ADR en contrario.

## Alternativas consideradas

### Alternativa A: npm/yarn workspaces + Vite + React + Express + MongoDB

| Criterio | Evaluación |
|---|---|
| **Productividad** | Alta para prototipos rápidos, baja para tipado estricto y contratos |
| **Evolución a servicios** | Express no provee estructura modular comparable a NestJS; MongoDB sin esquemas dificulta contratos entre módulos |
| **Intercambiabilidad** | Posible pero requiere implementar todo el patrón port/adapter manualmente sin ayuda del framework |
| **Seguridad** | MongoDB carece de RLS nativo; la validación de esquemas es opcional y débil |
| **Coherencia con AGENTS.md** | **Rechazada:** AGENTS.md especifica Next.js + NestJS + PostgreSQL, no Express + MongoDB |

**Conclusión:** Descartada por inconsistencia con las decisiones ya aprobadas en AGENTS.md y por debilidad en seguridad multitenant.

### Alternativa B: Turborepo + Next.js (App Router) + NestJS + PostgreSQL + Prisma + Redis + BullMQ + Docker Compose

| Criterio | Evaluación |
|---|---|
| **Productividad** | Alta: Turborepo cachea builds y tests; NestJS provee módulos, guards, interceptores; Prisma genera tipos; Docker Compose levanta todo el entorno en un comando |
| **Evolución a servicios** | La estructura en apps/services/packages/jobs permite extraer cualquier módulo a un proceso independiente. NestJS soporta microservicios nativamente si se requiere. |
| **Intercambiabilidad** | NestJS fomenta providers inyectables (Port/Adapter natural). Los adaptadores de IA, almacenamiento, GitHub y sandbox se implementan como módulos inyectables. |
| **Seguridad** | PostgreSQL con RLS y pgvector; Prisma con migraciones SQL explícitas; validación con Zod + class-validator; guards en NestJS para RBAC/ABAC. |
| **Coherencia con AGENTS.md** | **Aceptada:** coincide exactamente con el stack aprobado en AGENTS.md. |

**Conclusión:** Seleccionada.

### Alternativa C: Python + FastAPI + Celery + PostgreSQL

| Criterio | Evaluación |
|---|---|
| **Productividad** | Alta en data science y AI, pero el ecosistema Python carece de la integración monorepo-tipado que provee TypeScript + Turborepo |
| **Evolución a servicios** | Celery es maduro, pero la división en paquetes compartidos con tipado estricto es más frágil en Python |
| **Intercambiabilidad** | FastAPI tiene sistema de dependencias, pero sin decoradores de módulo como NestJS la organización a gran escala depende de disciplina manual |
| **Coherencia con AGENTS.md** | **Rechazada:** AGENTS.md especifica TypeScript como lenguaje principal y NestJS como framework de backend |

**Conclusión:** Descartada. El ecosistema TypeScript fue elegido como lenguaje único para full-stack con tipado compartido entre frontend, backend, workers y paquetes de dominio.

### Alternativa D: Turborepo + Next.js + NestJS + PlanetScale/Neon

| Criterio | Evaluación |
|---|---|
| **Productividad** | Alta, similar a B |
| **Stack vectorial** | PlanetScale no soporta pgvector. Neon lo soporta pero no ofrece RLS administrado ni Auth integrado |
| **Coherencia** | AGENTS.md designa Supabase como plataforma administrada inicial. Cambiar requiere ADR adicional |
| **Conclusión** | Pospuesta para reevaluación futura si Supabase se vuelve inviable |

## Decisión

Se adopta el stack definido en AGENTS.md como base tecnológica del MVP:

- **Orquestación:** Turborepo + pnpm workspaces
- **Lenguaje:** TypeScript con modo estricto (`strict: true`)
- **Frontend:** Next.js con App Router, React, Tailwind CSS, Radix UI/shadcn/ui, React Hook Form, Zod, TanStack Query
- **Backend:** NestJS con API REST, OpenAPI/Swagger, class-validator, Pino
- **Base de datos:** PostgreSQL administrado vía Supabase (staging), autohospedado en Docker (local/dev)
- **ORM:** Prisma con migraciones SQL explícitas para pgvector, RLS, funciones y triggers
- **Colas:** BullMQ sobre Redis
- **Caché y locks:** Redis (no como almacenamiento permanente)
- **Entorno:** Docker Compose para desarrollo local
- **CI:** GitHub Actions

## Consecuencias

### Positivas

- **Tipado de extremo a extremo:** los contratos definidos en `packages/contracts` se comparten entre frontend, backend y workers, eliminando desincronización de esquemas.
- **Cacheo de builds y tests:** Turborepo evita re-ejecutar tareas cuyos inputs no cambiaron, reduciendo tiempos de CI.
- **Modularidad forzada:** NestJS obliga a organizar la lógica en módulos inyectables, lo que facilita extraer servicios a procesos independientes cuando la carga lo requiera.
- **RLS y vector search en la misma base:** pgvector evita la complejidad de sincronizar PostgreSQL con Pinecone/Weaviate/Qdrant.
- **Un solo ecosistema de testing:** Jest/Vitest comparten configuración y tipos en todo el monorepo.

### Negativas

- **Curva de aprendizaje de NestJS:** decoradores, módulos, providers, guards, interceptores, pipes y filtros requieren familiarización, especialmente para desarrolladores que vienen de Express.
- **Complejidad inicial del monorepo:** Turborepo, pnpm workspaces y múltiples tsconfig requieren configuración cuidadosa desde el día uno.
- **Prisma + SQL manual:** cuando Prisma no soporta pgvector o RLS nativamente, se requieren migraciones SQL explícitas que Prisma no valida, creando un punto de fricción en el flujo de migraciones.
- **Supabase vendor lock-in moderado:** aunque se abstrae detrás de interfaces, migrar RLS de Supabase a PostgreSQL vanilla requiere reimplementar políticas.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Prisma no soporta adecuadamente pgvector o RLS en versiones futuras | Media | Alto | Implementar migraciones SQL explícitas desde el inicio; mantenerlas versionadas y probadas |
| Supabase cambia su modelo de precios o limita características | Baja | Alto | La arquitectura de puertos mantiene Supabase detrás de interfaces; migrar a PostgreSQL vanilla es posible |
| Turborepo introduce breaking changes en versión mayor | Baja | Medio | Fijar versión exacta en package.json; lockfile en repo |

## Seguridad

- TypeScript estricto reduce vulnerabilidades de tipo a nivel de compilación.
- Zod + class-validator validan toda entrada en runtime, no solo en compilación.
- Pino redacta secretos mediante serializers configurados (no por inspección manual).
- NestJS guards centralizan la autorización; no se delega en el frontend.
- Los secretos nunca se incluyen en el bundle de frontend (Next.js server components vs client components).

## Costo

| Componente | Estimación MVP (3 meses) | Observaciones |
|---|---|---|
| Supabase (plan gratuito/Pro) | $0-$25/mes | 2 proyectos, 500MB DB, 2GB storage |
| Redis (autohospedado en Docker) | $0 | Docker Compose local |
| Docker Compose (local) | $0 | Hardware del equipo |
| GitHub Actions (plan gratuito) | $0 | 2000 min/mes, suficiente para MVP |
| **Total estimado MVP** | **$0-$25/mes** | Costo de infraestructura mínimo |

El costo de modelos de IA se contabiliza por separado mediante el sistema de presupuestos y no forma parte del stack base.

## Migración

No aplica. Esta es la decisión fundacional del proyecto. No hay stack previo que migrar.

## Rollback

No aplica para la decisión fundacional. Si se decidiera cambiar el stack en el futuro, cada componente se reemplazaría mediante un ADR específico que detalle el plan de migración.
