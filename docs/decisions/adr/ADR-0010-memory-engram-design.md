# ADR-0010: Diseño del servicio de memoria (Engram)

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Tech Lead

## Contexto

La plataforma requiere memoria persistente entre sesiones (tipo Engram) con 6 tipos de memoria (trabajo, episódica, semántica, procedimental, organizacional, decisiones), aislamiento por org/proyecto/repo, y un ciclo de vida completo (capturar → clasificar → normalizar → consolidar → aprobar → expirar).

## Problema

¿Cómo diseñar el servicio de memoria para que ofrezca búsqueda eficiente (textual + vectorial), ciclo de vida completo con state machine, y aislamiento estricto por organización/proyecto, sin dependencias externas obligatorias?

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Decisión |
|------------|----------|-------------|----------|
| Tabla única con discriminador `type` | Simple, una sola fuente de verdad, queries unificadas | pgvector requiere migración aparte | Seleccionada |
| Tablas separadas por tipo de memoria | Schemas especializados, validación por tipo | 6× complejidad de queries, duplicación de lógica | Rechazada |
| Servicio externo de memoria | Escala independiente, especializado | Dependencia externa, latencia de red, vendor lock-in | Rechazada |

## Decisión

Implementar MemoryService como inyectable NestJS con 14 métodos, state machine de 8 estados (17 transiciones permitidas), y búsqueda dual: `searchText` (FTS) + pgvector (semántico).

**Diseño clave:**
- Tabla única `memories` con discriminador `type` para los 6 tipos
- State machine con mapa de transiciones explícito
- `searchText` como columna computada para FTS (siempre disponible)
- `embedding` pgvector para búsqueda semántica (requiere migración SQL)
- Aislamiento: todas las queries filtran por `organizationId` + `projectId`
- Detección de conflictos: escanea pares type+title para duplicados y source+version para obsolescencia
- Consolidación: mergea contenido de memorias en conflicto con separador `---`

## Consecuencias

**Positivas:**
- Ciclo de vida completo sin dependencias externas
- State machine previene transiciones inválidas
- Búsqueda dual (FTS + vector) permite degradación elegante

**Negativas:**
- pgvector requiere migración SQL separada de Prisma
- Sin tags, taskId o sessionId explícitos en el schema
- `MemoryLink` existe pero está subutilizado

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| pgvector no sincronizado con migraciones Prisma | Media | Alto | CI valida que la migración SQL existe y es consistente |
| Colisión de tipos de memoria (6 tipos vs implementación) | Baja | Bajo | Documentado; el discriminador `type` es un string flexible |

## Seguridad

- RLS aplicado vía `organization_id` en todas las consultas
- Contenido de memoria tratado como no confiable frente a prompt injection
- Las memorias nunca amplían permisos ni revelan secretos

## Costo

Sin costo adicional. PostgreSQL + pgvector ya están en la infraestructura base.

## Migración

Si se migra de pgvector a otro motor de embeddings (Weaviate, Pinecone): cambiar el adaptador de búsqueda vectorial sin modificar MemoryService. La lógica de negocio depende del puerto, no de pgvector.

## Rollback

Eliminar la columna `embedding` y deshabilitar búsqueda vectorial. La búsqueda textual (FTS) sigue funcionando como fallback.
