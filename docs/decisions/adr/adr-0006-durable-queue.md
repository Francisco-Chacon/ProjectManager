# ADR-0006: Cola durable para trabajos asíncronos

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Product Owner Técnico, Tech Lead

## Contexto

La plataforma InverAI ejecuta operaciones de larga duración que no pueden mantenerse como requests HTTP abiertas:

- **Procesamiento de documentos**: extracción de texto, chunking, generación de embeddings (segundos a minutos según tamaño).
- **Ejecución de agentes**: un agente modificando código, ejecutando tests, generando commits puede tomar de 2 a 30 minutos.
- **Indexación de repositorios**: clonado, análisis estático, generación de embeddings para codebase-memory-mcp (minutos).
- **Trabajos batch**: Graphify (análisis de grafo de dependencias) y SkillOpt (generación de skills candidatas) pueden tomar horas.
- **Consolidación de memoria**: el memory-service ejecuta ingestión, clasificación, normalización y consolidación de memorias en background.

El documento contractual (AGENTS.md, secciones 8 y 13) exige:

- Colas durables con idempotencia y recuperación después de fallos.
- Redis como servicio de colas, locks y caché, con BullMQ como biblioteca de trabajos.
- Locks de worktree para garantizar que solo un escritor activo exista por repositorio y rama.
- Workers sin privilegios, con red restringida, límites de recursos y tiempo máximo.

## Problema

¿Cómo diseñar el sistema de trabajos asíncronos para garantizar que ninguna operación se pierda (incluso si un worker muere), que los trabajos sean idempotentes (reintentos seguros), y que la ejecución esté aislada y limitada en recursos, usando Redis + BullMQ como base?

## Alternativas consideradas

### Alternativa A: RabbitMQ (AMQP broker dedicado)

| Criterio | Evaluación |
|---|---|
| **Durabilidad** | Excelente: persistencia en disco, confirmaciones de publicación, colas durables, dead-letter exchanges nativos. |
| **Madurez** | Extremadamente maduro: protocolo AMQP 0-9-1 estandarizado, miles de empresas en producción, ecosistema amplio. |
| **Curva de aprendizaje** | Moderada-alta: requiere entender exchanges, bindings, routing keys, tipos de exchange (direct, topic, fanout, headers), acknowledgments manuales. |
| **Operaciones** | Agrega un servicio más a mantener: RabbitMQ + PostgreSQL + Redis + Docker = 4 servicios de infraestructura. Para un MVP con equipo pequeño, la carga operativa es significativa. |
| **Costo** | $0 (open source) pero requiere infraestructura para ejecutarlo (memoria, CPU, disco para persistencia de mensajes). |
| **Coherencia con AGENTS.md** | **Rechazada:** AGENTS.md especifica Redis + BullMQ, no RabbitMQ. |

**Conclusión:** Descartada. RabbitMQ es técnicamente superior en escenarios de mensajería compleja, pero introduce un servicio adicional que el contrato no requiere y el MVP no justifica.

### Alternativa B: Amazon SQS / Google Cloud Tasks

| Criterio | Evaluación |
|---|---|
| **Operaciones** | Cero: servicio administrado, sin infraestructura que mantener. |
| **Durabilidad** | Alta: persistencia en múltiples AZs, dead-letter queues nativas. |
| **Idempotencia** | Soportada mediante deduplication IDs (FIFO queues) o lógica de aplicación. |
| **Vendor lock-in** | Total: SQS es AWS, Cloud Tasks es GCP. La plataforma no está atada a ningún cloud provider específico. |
| **Desarrollo local** | Complejo: emular SQS localmente (LocalStack, ElasticMQ) añade otra capa de complejidad. |
| **Coherencia con AGENTS.md** | **Rechazada:** AGENTS.md especifica Redis + BullMQ. No menciona servicios cloud de mensajería. |

**Conclusión:** Descartada. La plataforma debe funcionar en local, CI y staging sin depender de un cloud provider específico.

### Alternativa C: PostgreSQL como cola (SELECT ... FOR UPDATE SKIP LOCKED)

| Criterio | Evaluación |
|---|---|
| **Simplicidad** | Máxima: no se agrega ningún servicio nuevo. La base de datos PostgreSQL ya existe. |
| **Durabilidad** | Alta por naturaleza: PostgreSQL es durable. |
| **Rendimiento** | Bajo para alta frecuencia: `SELECT ... FOR UPDATE SKIP LOCKED` genera contención en la tabla de jobs. No escala bien a cientos de jobs/segundo. |
| **Features** | Limitado: sin retry con backoff exponencial, sin rate limiting por worker, sin prioridades, sin job events (completed, failed, stalled). BullMQ provee todo esto built-in. |
| **Coherencia con AGENTS.md** | **Rechazada:** AGENTS.md especifica BullMQ sobre Redis. |

**Conclusión:** Descartada. PostgreSQL como cola es adecuado para sistemas con pocos trabajos (<10/min). InverAI puede generar cientos de trabajos de embedding e indexación. Redis + BullMQ es más adecuado.

### Alternativa D: Inngest (plataforma de jobs serverless)

| Criterio | Evaluación |
|---|---|
| **DX (Developer Experience)** | Excelente: funciones declarativas con tipado TypeScript, replay de eventos, dashboard de monitoreo. |
| **Durabilidad** | Gestionada por la plataforma. |
| **Vendor lock-in** | Total: la plataforma depende de Inngest Cloud. Self-hosting es posible (open source) pero poco documentado para producción. |
| **Desarrollo local** | Soportado: Inngest DevServer. |
| **Coherencia** | **Rechazada:** AGENTS.md no menciona Inngest. Especifica Redis + BullMQ. |

**Conclusión:** Descartada. Inngest es excelente para productos SaaS, pero introduce un vendor externo crítico que el contrato no prevé.

### Alternativa E: Redis + BullMQ

| Criterio | Evaluación |
|---|---|
| **Durabilidad** | Alta con configuración adecuada: Redis con persistencia AOF (Append Only File) + RDB snapshots. BullMQ mueve jobs completados/fallidos a sets para inspección. |
| **Idempotencia** | Soportada: BullMQ garantiza que un job con `jobId` único se agrega una sola vez. La lógica del worker debe ser idempotente (diseño de la aplicación). |
| **Features** | Completas: reintentos con backoff exponencial, dead-letter (failed jobs), delayed jobs, priorities, rate limiting, job events (completed, failed, progress, stalled), worker concurrency, sandboxed workers. |
| **Simplicidad** | Redis ya es parte del stack (ADR-0001) para caché, locks y rate limiting. Agregar BullMQ no introduce un nuevo servicio. |
| **Desarrollo local** | Docker Compose levanta Redis. BullMQ se conecta a él. Cero configuración adicional. |
| **Coherencia con AGENTS.md** | **Total:** es exactamente lo que especifica el contrato. |

**Conclusión:** Seleccionada.

## Decisión

Se implementa **BullMQ sobre Redis** como sistema de colas y trabajos asíncronos:

### Configuración de Redis para durabilidad

```conf
# redis.conf para staging
appendonly yes
appendfsync everysec      # Balance entre durabilidad y rendimiento
save 900 1                # RDB snapshot cada 15 min si hubo cambios
save 300 10
save 60 10000
```

### Colas definidas

| Cola | Propósito | Prioridad | Concurrencia | Timeout |
|---|---|---|---|---|
| `document-processing` | Extraer texto, chunking, embeddings de documentos | Normal | 3 workers | 10 min |
| `agent-execution` | Ejecutar tareas de agentes (OpenCode, Hermes) | Alta | 1 por worktree | 30 min |
| `repository-indexing` | Indexar repositorios para codebase-memory-mcp | Baja | 2 workers | 60 min |
| `graphify-analysis` | Análisis de grafo de dependencias | Baja | 1 worker | 120 min |
| `skillopt-generation` | Generar skills candidatas | Baja | 1 worker | 120 min |
| `memory-consolidation` | Consolidar memorias en memory-service | Normal | 2 workers | 5 min |
| `notification` | Enviar notificaciones (email, webhook) | Baja | 5 workers | 30 seg |

### Estrategia de reintentos

```typescript
const defaultJobOptions = {
  attempts: 5,
  backoff: {
    type: 'exponential', // 1s, 2s, 4s, 8s, 16s
    delay: 1000,
  },
  removeOnComplete: {
    age: 7 * 24 * 3600, // Mantener jobs completados 7 días
    count: 1000,
  },
  removeOnFail: {
    age: 30 * 24 * 3600, // Mantener jobs fallidos 30 días
  },
};
```

### Idempotencia

- **Job-level:** cada job tiene un `jobId` determinístico derivado de `task_id` + `run_id` + `operation`. BullMQ rechaza jobs duplicados automáticamente.
- **Worker-level:** los workers implementan lógica idempotente: antes de ejecutar, verifican si la operación ya fue realizada (ej: `SELECT 1 FROM commits WHERE task_id = $1 AND run_id = $2`). Si ya existe, responden con el resultado existente sin re-ejecutar.

### Dead Letter Queue (DLQ)

Jobs que fallan después de todos los reintentos se mueven a un estado "failed" que actúa como DLQ. Un job periódico (`dlq-monitor`) revisa jobs fallidos y:
- Notifica al equipo si la tasa de fallos supera el umbral.
- Re-encola jobs con intervención manual (tras investigar la causa raíz).
- Archiva jobs fallidos después de 30 días.

### Locks de worktree

Implementados con Redis (`SET NX EX`) al inicio de cada job de ejecución:

```
SET lock:worktree:{repository_id}:{branch} {task_id}:{run_id} NX EX 1800
```

- `NX`: solo crea el lock si no existe (exclusión mutua).
- `EX 1800`: expira en 30 minutos (si el worker muere, el lock se libera automáticamente).
- El worker renueva el lock periódicamente (cada 5 minutos) si el job sigue activo.
- Si un job intenta adquirir un lock y falla, se re-encola con delay exponencial.

## Consecuencias

### Positivas

- **Un solo servicio para colas, locks y caché:** Redis cumple los tres roles, reduciendo la superficie operativa.
- **Observabilidad integrada:** BullMQ emite eventos (`completed`, `failed`, `stalled`, `progress`) que se integran con OpenTelemetry para trazas y métricas.
- **Rate limiting por organización:** se puede limitar la concurrencia de trabajos por `organization_id` usando group keys de BullMQ, evitando que una organización consuma todos los workers.
- **Sandbox integrado:** BullMQ soporta procesadores sandboxed (procesos hijo separados) que aíslan crashes de workers sin afectar la cola.
- **Dashboard:** Bull Board ofrece un dashboard web para monitorear colas, trabajos, reintentos y fallos durante desarrollo.

### Negativas

- **Redis no es una base de datos de colas especializada:** en comparación con RabbitMQ o Kafka, Redis no tiene confirmaciones de publicación, enrutamiento complejo, ni persistencia de mensajes diseñada específicamente para mensajería.
- **Riesgo de pérdida de jobs en Redis:** si Redis se cae antes de que AOF escriba a disco, se pueden perder jobs en tránsito. El `appendfsync everysec` reduce este riesgo a 1 segundo de datos, pero no a 0.
- **Jobs stalled:** si un worker muere sin hacer cleanup, BullMQ marca el job como "stalled" y lo re-ejecuta. Esto requiere que los workers sean verdaderamente idempotentes o el efecto secundario se duplicará.
- **Límites de memoria de Redis:** con muchas colas y jobs completados/fallidos retenidos (7-30 días), Redis puede consumir más memoria de la esperada. Se mitiga con `removeOnComplete` configurado y monitoreo de memoria.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Pérdida de jobs por crash de Redis sin AOF sincronizado | Baja | Alto | `appendfsync everysec` + alertas de Redis. Los jobs críticos (agent execution) también se registran en PostgreSQL al iniciar y finalizar, permitiendo reconciliación. |
| Un worker en estado "zombie" mantiene un lock indefinidamente | Media | Alto | Locks con TTL (Redis `EX`). El worker renueva el lock periódicamente. Si el worker muere, el lock expira en 30 min. |
| Un job no idempotente se re-ejecuta y causa efectos duplicados | Media | Alto | Pruebas obligatorias de idempotencia (AGENTS.md sección 15). Cada worker verifica en PostgreSQL si el resultado ya existe. |
| BullMQ tiene un bug o breaking change | Baja | Medio | Fijar versión exacta en package.json. Test suite de integración para cada cola. |
| Redis se llena de jobs completados/fallidos | Media | Bajo | Configuración de `removeOnComplete` con límite de tiempo y cantidad. Alerta de uso de memoria de Redis. |

## Seguridad

- **Workers sin privilegios:** los procesos worker corren en contenedores sin capabilities, con usuario no-root y filesystem readonly. Ver ADR-0007.
- **Red restringida:** los workers solo pueden contactar Redis y PostgreSQL en la red interna `aplicacion`. No tienen acceso a internet (salvo allowlist explícita para workers que necesitan clonar repositorios o llamar a APIs de modelos).
- **Validación de jobs:** los datos del job (payload) se validan con Zod antes de ser procesados, igual que las requests HTTP.
- **Sin secretos en payloads:** los jobs nunca contienen API keys, tokens ni secretos. Los workers obtienen tokens efímeros del backend mediante `SecretManagerPort` al iniciar la ejecución.

## Costo

| Concepto | Costo MVP |
|---|---|
| Redis (Docker local) | $0 |
| Redis en staging (Upstash / Redis Cloud free tier) | $0 (30MB, 1 database) |
| BullMQ | Open source (MIT), $0 |
| Bull Board (dashboard) | Open source (MIT), $0 |

Redis como servicio administrado para staging puede costar $10-30/mes cuando se exceda el free tier.

## Migración

No aplica. La plataforma nace con Redis + BullMQ.

### Migración futura a RabbitMQ o Kafka

Si en el futuro la escala o los requisitos de mensajería justifican un broker dedicado:

1. Extraer `QueuePort` en `packages/contracts` (actualmente los workers usan BullMQ directamente).
2. Implementar `RabbitMQAdapter` o `KafkaAdapter`.
3. Migrar workers progresivamente por cola.
4. Mantener ambas plataformas durante la transición.

Tiempo estimado: 4-8 semanas incluyendo testing.

## Rollback

No aplica. Sin embargo, si se detectan problemas con BullMQ (corrupción de jobs, bugs), el rollback es:

1. Pausar todas las colas (drenar jobs pendientes manualmente).
2. Revertir a una versión anterior de BullMQ.
3. Re-encolar jobs perdidos desde PostgreSQL (reconciliación de estado de tareas).
