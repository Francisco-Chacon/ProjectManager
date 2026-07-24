# ADR-0005: Supabase/PostgreSQL como plataforma de datos

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Product Owner Técnico, Especialista en Seguridad

## Contexto

La plataforma InverAI requiere una base de datos que soporte simultáneamente:

1. **Modelo relacional tradicional:** organizaciones, proyectos, repositorios, tareas, usuarios, roles, permisos, auditoría.
2. **Búsqueda vectorial:** para RAG (retrieval-augmented generation) usando embeddings de código, documentos y conversaciones.
3. **Row-Level Security (RLS):** aislamiento obligatorio entre organizaciones, proyectos y repositorios. Cada query debe filtrar por `organization_id` como mínimo.
4. **Autenticación integrada:** JWT validation, roles, políticas de acceso.
5. **Almacenamiento de objetos:** archivos (documentos, imágenes, artefactos) fuera de la base de datos pero con metadatos en PostgreSQL.
6. **Triggers y funciones:** para auditoría automática, contadores, validaciones complejas.

El documento contractual (AGENTS.md, sección 4) designa PostgreSQL como base de datos principal y Supabase como plataforma administrada inicial, con Prisma como ORM. Exige que las capacidades no soportadas por Prisma (RLS, pgvector, funciones, triggers, políticas) se implementen mediante migraciones SQL explícitas y versionadas.

## Problema

Seleccionar la plataforma de datos que ofrezca el mejor equilibrio entre productividad (managed service), control (acceso a PostgreSQL nativo) y las capacidades específicas requeridas (vector search, RLS, Auth), manteniendo la arquitectura de puertos y adaptadores para evitar vendor lock-in.

## Alternativas consideradas

### Alternativa A: PostgreSQL vanilla autohospedado (sin Supabase)

| Criterio | Evaluación |
|---|---|
| **Control total** | Acceso completo a PostgreSQL, pgvector, RLS, funciones, triggers. Sin limitaciones de plataforma. |
| **Carga operativa** | Alta: el equipo debe gestionar backups, alta disponibilidad, actualizaciones, monitoreo, escalado, seguridad de red. Esto desvía recursos del desarrollo del core. |
| **Auth integrada** | Inexistente: se debe implementar autenticación desde cero o integrar un servicio externo (Auth0, Keycloak, Clerk). |
| **Storage** | Inexistente: se debe integrar S3/MinIO manualmente. |
| **Tiempo al MVP** | Mayor: ~2-4 semanas adicionales para configurar y asegurar la infraestructura de datos. |
| **Coherencia con AGENTS.md** | Parcial: AGENTS.md menciona PostgreSQL como fuente de verdad, pero designa Supabase como plataforma administrada inicial. |

**Conclusión:** Rechazada para staging/MVP. El costo operativo de gestionar PostgreSQL en producción es injustificable para un equipo pequeño. Se mantiene PostgreSQL vanilla en Docker para desarrollo local.

### Alternativa B: PlanetScale (MySQL-compatible)

| Criterio | Evaluación |
|---|---|
| **Productividad** | Alta: serverless, branching de bases de datos para development, migraciones sin downtime. |
| **Vector search** | **No soportado.** PlanetScale es MySQL (Vitess) y no tiene pgvector ni equivalente. Requeriría un servicio externo (Pinecone, Weaviate, Qdrant) para búsqueda vectorial. |
| **RLS** | **Limitado.** MySQL no tiene RLS nativo como PostgreSQL. Las políticas deben implementarse a nivel de aplicación, lo cual es frágil y viola el principio de defensa en profundidad. |
| **Triggers y funciones** | Soporte limitado en MySQL vs PostgreSQL. pgvector usa funciones PL/pgSQL que no tienen equivalente en MySQL. |
| **Coherencia con AGENTS.md** | **Rechazada.** AGENTS.md especifica PostgreSQL, no MySQL. El ecosistema de extensiones (pgvector, pg_cron, pgaudit) es crítico para los requisitos. |

**Conclusión:** Descartada. La falta de soporte vectorial nativo y RLS la inhabilita para los requisitos del contrato.

### Alternativa C: Neon (PostgreSQL serverless)

| Criterio | Evaluación |
|---|---|
| **Productividad** | Alta: serverless PostgreSQL con branching de bases de datos (similar a PlanetScale pero con PostgreSQL real). |
| **Vector search** | Soportado: Neon soporta pgvector. |
| **RLS** | Soportado: es PostgreSQL standard, RLS funciona. |
| **Auth integrada** | No: Neon no incluye autenticación. Se requiere Auth0, Clerk o similar. |
| **Storage** | No: Neon no incluye almacenamiento de objetos. Se requiere S3/MinIO. |
| **Costo** | Moderado: plan gratuito limitado (0.5GB RAM, 10GB storage). Escalar a producción aumenta el costo significativamente. |
| **Coherencia** | Parcial: es PostgreSQL, cumple con los requisitos técnicos de base de datos, pero no ofrece la plataforma integrada (Auth + Storage + RLS UI) que Supabase sí provee. |

**Conclusión:** Opción viable pero pospuesta. Neon es atractivo para el futuro por su modelo serverless y branching. Para el MVP, Supabase ofrece más valor integrado (Auth + Storage + RLS management). Si Supabase se vuelve problemático, Neon es el candidato de migración.

### Alternativa D: Supabase (PostgreSQL administrado + Auth + Storage + RLS)

| Criterio | Evaluación |
|---|---|
| **PostgreSQL nativo** | Acceso completo a la base de datos. pgvector, RLS, funciones, triggers, extensiones. Conexión directa vía `DATABASE_URL` como cualquier PostgreSQL. |
| **Auth integrado** | Supabase Auth maneja registro, login, JWT, OAuth (GitHub, Google), MFA, recuperación de contraseña. Los JWTs son validados por el backend de NestJS, no confiados ciegamente. |
| **Storage** | Supabase Storage para archivos. Compatible con S3 (APIs similares). URLs firmadas, políticas de acceso RLS. |
| **RLS UI** | Dashboard para crear y probar políticas RLS visualmente, aunque las políticas productivas se definen en migraciones SQL. |
| **Vendor lock-in** | Moderado: aunque es PostgreSQL estándar, Auth y Storage son APIs propietarias de Supabase. Mitigado mediante `AuthPort` y `StoragePort` en la arquitectura hexagonal. |
| **Coherencia con AGENTS.md** | **Total:** es exactamente la plataforma designada. |

**Conclusión:** Seleccionada.

## Decisión

Se adopta **Supabase** como plataforma de datos administrada para staging, y **PostgreSQL en Docker** para desarrollo local:

### Stack de datos

| Capa | Producción/Staging | Desarrollo local |
|---|---|---|
| **Base de datos** | Supabase PostgreSQL (managed) | PostgreSQL 16 en Docker |
| **Vector search** | pgvector (extensión en Supabase) | pgvector en Docker |
| **Auth** | Supabase Auth | Supabase Auth local (Docker) o mock |
| **Storage** | Supabase Storage | MinIO (compatible S3) |
| **ORM** | Prisma | Prisma |
| **Migraciones** | `prisma migrate` + migraciones SQL manuales | Mismas migraciones |

### Estrategia de ORM + SQL

Prisma gestiona:

- Esquema de tablas, columnas, índices básicos.
- Relaciones (foreign keys, cascadas).
- Migraciones automáticas para cambios estructurales simples.

Migraciones SQL explícitas gestionan:

- Instalación de extensiones (`CREATE EXTENSION vector`).
- Políticas RLS (`CREATE POLICY ... USING (organization_id = ...)`).
- Funciones y triggers (`CREATE FUNCTION`, `CREATE TRIGGER`).
- Índices vectoriales (`CREATE INDEX ... USING ivfflat`).
- Vistas materializadas y funciones de búsqueda híbrida.

Las migraciones SQL se versionan en `infra/database/migrations/` con el mismo timestamp que la migración Prisma correspondiente, y se ejecutan secuencialmente.

### Arquitectura hexagonal

Supabase se consume exclusivamente a través de puertos:

| Puerto | Adaptador Staging | Adaptador Local |
|---|---|---|
| `DatabasePort` | Conexión directa PostgreSQL (URL de Supabase) | Conexión a PostgreSQL Docker |
| `AuthPort` | Supabase Auth JS SDK (solo en backend) | Mock o Supabase local |
| `StoragePort` (ObjectStoragePort) | Supabase Storage SDK | MinIO SDK |

La lógica de negocio en `packages/domain` y `apps/api` nunca importa `@supabase/supabase-js` directamente. Solo los adaptadores en `packages/provider-adapters/` y `packages/storage-adapters/` conocen a Supabase.

## Consecuencias

### Positivas

- **Productividad inmediata:** Auth, Storage, RLS y base de datos en una sola plataforma. Se evita integrar 4 servicios separados.
- **PostgreSQL estándar:** si se decide migrar de Supabase a PostgreSQL vanilla o Neon, la base de datos es la misma. Solo cambia el adaptador de Auth y Storage.
- **RLS como defensa en profundidad:** incluso si la capa de aplicación (NestJS guards) comete un error, PostgreSQL rechaza queries que no filtran por `organization_id`. Dos capas de seguridad independientes.
- **Vector search sin servicio externo:** pgvector evita la necesidad de sincronizar PostgreSQL con Pinecone/Weaviate, eliminando problemas de consistencia eventual.
- **Entorno local idéntico:** Docker Compose levanta PostgreSQL + pgvector + MinIO, permitiendo desarrollar y testear con el mismo comportamiento que staging.

### Negativas

- **Vendor lock-in parcial en Auth y Storage:** aunque abstraídos detrás de puertos, migrar de Supabase Auth a Auth0 o Keycloak requiere reimplementar el adaptador y migrar usuarios (o forzar re-login).
- **Prisma + SQL manual: doble fuente de verdad:** Prisma genera migraciones que pueden entrar en conflicto con las migraciones SQL manuales si no se coordinan cuidadosamente.
- **Límites del plan gratuito:** 500MB de base de datos, 2 proyectos, 50,000 usuarios mensuales, pausa después de inactividad. Puede no ser suficiente para staging con múltiples organizaciones de prueba.
- **Supabase Auth en SSR:** la integración de Supabase Auth con Next.js App Router (server components + middleware) requiere configuración cuidadosa para evitar fugas de sesión entre tenants.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Supabase cambia precios o limita el plan gratuito significativamente | Media | Medio | La arquitectura de puertos permite migrar Auth y Storage a alternativas. La base de datos PostgreSQL es portable. |
| Las migraciones SQL manuales y las de Prisma se desincronizan | Media | Alto | CI ejecuta `prisma migrate status` + validación de migraciones SQL en cada PR. Tests de integración verifican que RLS y pgvector funcionan. |
| pgvector tiene rendimiento insuficiente para índices grandes (>1M vectores) | Baja | Medio | pgvector con índices IVFFlat/HNSW escala bien hasta decenas de millones. Monitorear tiempo de búsqueda. Si se degrada, evaluar índices especializados (Pinecone) como complemento, no reemplazo. |
| Un error en RLS expone datos entre organizaciones | Baja | Catastrófico | Tests automáticos obligatorios que intentan acceder a datos de otra organización (ver AGENTS.md sección 15). RLS como última línea de defensa, no la única. |
| Supabase Auth tiene una vulnerabilidad de seguridad | Baja | Alto | El backend de NestJS valida JWTs independientemente (sin confiar en claims del navegador). Seguimiento de advisories de seguridad de Supabase. |

## Seguridad

- **RLS obligatorio:** toda tabla con `organization_id` o `project_id` tendrá políticas RLS que filtran por el `auth.uid()` del usuario autenticado y su pertenencia a la organización.
- **Service role key solo en backend:** la `service_role` key de Supabase (que bypassea RLS) solo existe en el backend de NestJS y nunca se expone al frontend ni a workers.
- **Conexiones TLS:** todas las conexiones a Supabase usan TLS 1.3.
- **IP allowlist:** en staging, restringir acceso a Supabase a las IPs del backend y CI.
- **Auditoría de accesos:** triggers de PostgreSQL registran cada INSERT, UPDATE, DELETE en tablas de auditoría, incluyendo `auth.uid()`, timestamp y datos modificados.
- **Row-Level Security probado:** tests de integración intentan queries sin `organization_id` y verifican que RLS las rechaza.

## Costo

| Concepto | Plan gratuito | Plan Pro ($25/mes) |
|---|---|---|
| Base de datos | 500MB | 8GB |
| Auth | 50,000 MAU | 100,000 MAU |
| Storage | 1GB | 100GB |
| Transferencia | 5GB | 250GB |
| Proyectos | 2 | Múltiples |
| Pausa por inactividad | Sí | No |
| **Estimado MVP** | Suficiente (1 proyecto staging, 1 dev) | Recomendado para staging activo |

## Migración

No aplica. El proyecto nace con Supabase/PostgreSQL.

### Plan de migración futura (Supabase → PostgreSQL vanilla + Auth0 + S3)

Si se decidiera abandonar Supabase:

1. **Base de datos:** `pg_dump` de Supabase PostgreSQL, restore en PostgreSQL vanilla. Cero cambios en esquema o datos. Tiempo: 1-2 horas.
2. **Auth:** implementar `Auth0Adapter` (o Keycloak, Clerk) cumpliendo `AuthPort`. Migrar usuarios. Forzar re-login o migrar sesiones. Tiempo: 2-3 semanas.
3. **Storage:** Migrar archivos de Supabase Storage a S3/MinIO mediante scripts. Actualizar `StoragePort` al adaptador S3. Tiempo: 1 semana.
4. Tiempo total estimado: 4-6 semanas.

## Rollback

No se anticipa rollback de esta decisión durante el MVP. Si en staging se detectan problemas con Supabase, el plan de migración a PostgreSQL vanilla + alternativas está documentado arriba.
