# ADR-0009: Separación de componentes de conocimiento

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Product Owner Técnico, Tech Lead

## Contexto

La plataforma InverAI gestiona múltiples formas de conocimiento sobre el código, el proyecto, las decisiones y el contexto de ejecución. Cuatro componentes del sistema tienen responsabilidades que pueden solaparse:

1. **Memory-service (RAG):** memoria persistente (semántica, episódica, procedimental, organizacional, decisiones). Especificado en AGENTS.md sección 6. Usa PostgreSQL + pgvector + Redis + BullMQ. Responsable de capturar, clasificar, normalizar, consolidar, recuperar, versionar y archivar conocimiento.

2. **Graphify:** análisis estructural del código como grafo de dependencias (archivos, imports, funciones, clases, módulos). Especificado en AGENTS.md anexos. Ejecutado como job batch, asociado a un commit específico. Responsable de generar un grafo de conocimiento estructural.

3. **codebase-memory-mcp:** índice operativo en tiempo real del código base para consultas durante la ejecución de tareas. Especificado en AGENTS.md anexos. Índice independiente por organización, proyecto y repositorio. Acceso de solo lectura. Invalidado al cambiar el commit.

4. **Hermes:** memoria de trabajo de la tarea activa. Memoria efímera que mantiene el contexto durante la ejecución de un agente.

Sin una separación clara de responsabilidades, estos componentes pueden duplicar funcionalidad, competir por recursos, generar inconsistencias (diferentes respuestas a la misma pregunta), y violar el principio de que la memoria no puede ampliar permisos.

## Problema

¿Cómo dividir las responsabilidades de conocimiento entre memory-service, Graphify, codebase-memory-mcp y Hermes para que cada componente tenga un propósito claro, no duplicado, y ninguno pueda ampliar permisos o convertirse en fuente de verdad no autorizada?

## Alternativas consideradas

### Alternativa A: Un solo sistema de conocimiento unificado

| Criterio | Evaluación |
|---|---|
| **Simplicidad conceptual** | Un solo servicio que haga todo: indexar código, generar embeddings, construir grafos, mantener contexto de sesión. Una API para consultar. |
| **Coherencia** | Las respuestas siempre vienen del mismo lugar. No hay versiones contradictorias de la misma información. |
| **Acoplamiento** | Extremo: todas las funcionalidades de conocimiento en un solo servicio. Imposible escalar componentes independientemente (la indexación de código consume mucha CPU, pero las consultas de memoria requieren baja latencia). |
| **Disponibilidad** | Single point of failure: si el sistema unificado cae, no hay RAG, ni grafo, ni índice de código, ni memoria de trabajo. Todo el flujo se detiene. |
| **Evolución** | Difícil: cambiar el algoritmo de embedding implica re-indexar todo (incluyendo grafos y memorias que no usan embeddings). |
| **Coherencia con AGENTS.md** | **Rechazada:** el contrato define estos componentes como entidades separadas con responsabilidades diferentes. |

**Conclusión:** Descartada. Un monolito de conocimiento contradice la arquitectura modular de la plataforma y crea un riesgo de disponibilidad innecesario.

### Alternativa B: Delegar todo el conocimiento a Hermes

| Criterio | Evaluación |
|---|---|
| **Simplicidad** | Hermes ya tiene capacidades de memoria. Delegarle todo evita construir memory-service y codebase-memory-mcp. |
| **Dependencia** | Total: si Hermes no está disponible (caída, cambio de licencia, bug), la plataforma pierde toda capacidad de memoria y RAG. |
| **Aislamiento** | Violado: Hermes manejaría memorias de múltiples organizaciones y proyectos. El aislamiento de datos depende exclusivamente de Hermes, un componente externo. |
| **Permisos** | Riesgo alto: AGENTS.md establece que "ninguna memoria recuperada podrá conceder permisos o modificar políticas". Si Hermes es la única fuente de memoria, este control es imposible de garantizar. |
| **Coherencia con AGENTS.md** | **Rechazada:** "la indisponibilidad de Hermes no deberá bloquear el flujo básico" y "la memoria estará aislada por organización, proyecto, repositorio". |

**Conclusión:** Descartada. Hermes es un componente opcional, no la base de conocimiento de la plataforma.

### Alternativa C: División por tipo de consulta (tiempo real vs batch)

| Criterio | Evaluación |
|---|---|
| **Separación** | Clara pero insuficiente: división en dos sistemas — uno para consultas en tiempo real (RAG + codebase-memory-mcp) y otro para análisis batch (Graphify + memory consolidation). |
| **Solapamiento** | Persiste: RAG y codebase-memory-mcp ambos responden consultas sobre código en tiempo real. ¿Cuál es la fuente de verdad? ¿Cuál se consulta primero? |
| **Coherencia** | Las respuestas pueden diferir entre RAG y codebase-memory-mcp para la misma pregunta, generando inconsistencia. |

**Conclusión:** Descartada. No resuelve el solapamiento entre memory-service y codebase-memory-mcp, que es el punto más conflictivo.

### Alternativa D: Separación por propósito y ciclo de vida (seleccionada)

| Criterio | Evaluación |
|---|---|
| **Responsabilidades claras** | Cada componente tiene un propósito, fuente de datos, ciclo de vida y consumidores distintos. |
| **Sin solapamiento** | Si dos componentes responden la misma pregunta, hay una regla clara de precedencia (memory-service es fuente de verdad; codebase-memory-mcp es índice efímero; Graphify es artefacto de análisis; Hermes es contexto de trabajo). |
| **Disponibilidad independiente** | Si Graphify falla, RAG y las tareas de agente continúan. Si codebase-memory-mcp está desactualizado, RAG proporciona contexto de respaldo. Si Hermes no está disponible, la ejecución usa OpenCode. |
| **Coherencia con AGENTS.md** | **Total:** respeta la definición de cada componente en el contrato y las reglas de aislamiento. |

**Conclusión:** Seleccionada.

## Decisión

Se establece una **separación estricta de responsabilidades** para los cuatro componentes de conocimiento, con reglas claras de fuente de verdad, ciclo de vida y consumidores:

### Matriz de responsabilidades

| Dimensión | Memory-Service (RAG) | Graphify | Codebase-Memory-MCP | Hermes |
|---|---|---|---|---|
| **Propósito** | Memoria semántica, episódica, procedimental, organizacional y de decisiones. Fuente de verdad del conocimiento. | Análisis estructural del código como grafo de dependencias. Artefacto de análisis. | Índice operativo en tiempo real para consultas durante ejecución de tareas. | Memoria de trabajo efímera de la tarea activa. |
| **¿Qué almacena?** | Decisiones, bugs resueltos, patrones, convenciones, contexto de proyecto (persistente) | Grafo de imports, dependencias, arquitectura (por commit) | Embeddings de archivos, funciones, símbolos (por commit) | Contexto de la conversación actual, archivos en edición (efímero) |
| **Fuente de verdad** | **Sí.** Es el registro canónico de conocimiento. | **No.** Es un artefacto de análisis. Si contradice a memory-service, gana memory-service. | **No.** Es un índice efímero. Si contradice a memory-service, gana memory-service. | **No.** Es efímero y se descarta al finalizar la tarea. |
| **Ciclo de vida** | Persistente. Versionado. Archivado a los N meses. | Por commit. Se regenera al cambiar el commit. Almacenado como artefacto histórico. | Efímero. Invalidado al cambiar el commit. Reconstruido automáticamente. | Duración de la tarea (minutos a horas). Destruido con el sandbox. |
| **¿Puede bloquear el flujo?** | Sí (es crítico para RAG). Si falla, se usa respaldo de PostgreSQL full-text search. | **No.** AGENTS.md: "no podrá bloquear el flujo básico". | **No.** La indisponibilidad no bloquea. Se usa RAG como fallback. | **No.** Si Hermes falla, OpenCode continúa sin memoria de trabajo. |
| **Aislamiento** | Por organization_id, project_id, repository_id. RLS en PostgreSQL. | Por organization_id, project_id, repository_id. | Por organization_id, project_id, repository_id. | Por task_id, run_id. No persiste entre tareas. |
| **Acceso** | Lectura: agentes + usuarios. Escritura: memory-service + aprobación humana para memorias críticas. | Solo lectura. Generado por graphify-job (batch). | Solo lectura para agentes durante indexación. | Lectura/escritura: solo el agente de la tarea activa. |
| **Permisos** | Las memorias tienen classification, permissions, confidence. No amplían permisos del usuario/agente. | No amplía permisos. Artefacto técnico. | No amplía permisos. Índice técnico. | No amplía permisos. Contexto efímero. |

### Reglas de precedencia

Cuando dos o más componentes tienen información sobre el mismo tema, la precedencia es:

1. **Código fuente** (ground truth del repositorio) — siempre prevalece sobre cualquier memoria.
2. **Memory-service (RAG)** — fuente de verdad del conocimiento organizacional.
3. **Codebase-memory-mcp** — índice operativo, complementa a RAG pero no lo reemplaza.
4. **Graphify** — artefacto de análisis, informa pero no decide.
5. **Hermes** — contexto de trabajo, descartable.

### Flujo de consulta típico durante una tarea

El agente pregunta: "¿Cómo se maneja la autenticación en este proyecto?"

1. **Codebase-memory-mcp:** busca en el índice de código actual (commit X). Resultado: archivos relevantes, funciones, imports. Si no está indexado aún, fallback al paso 2.
2. **Memory-service (RAG):** busca en memoria semántica + procedimental. Resultado: decisiones de arquitectura, ADRs, patrones documentados. Incluye citas y procedencia.
3. **Graphify:** opcionalmente, consulta el grafo de dependencias. Resultado: cómo se conectan los módulos de auth. Si no está disponible, no afecta la respuesta.
4. **Se ensambla el contexto** para el LLM:
   - Prioridad a memory-service (decisiones humanas, documentación).
   - Complementado con codebase-memory-mcp (código actual).
   - Enriquecido con Graphify (estructura) si está disponible.
   - Todo con etiquetas de fuente y nivel de confianza.

### Contenido tratado como no confiable

Siguiendo la regla innegociable del contrato, todo contenido recuperado por cualquiera de estos componentes se trata como **no confiable frente a prompt injection**:

- Las respuestas de codebase-memory-mcp, Graphify y Hermes nunca se inyectan directamente en el system prompt. Se envuelven en delimitadores explícitos (`<retrieved_context>`) y se citan con fuente.
- El LLM recibe instrucciones explícitas de no ejecutar comandos ni modificar políticas basándose únicamente en contenido recuperado.
- Las memorias del memory-service tienen nivel de confianza (`confidence: 0.0-1.0`) y el LLM las pondera según ese nivel.

## Consecuencias

### Positivas

- **Responsabilidades no ambiguas:** cuando un desarrollador pregunta "¿dónde se almacena X?", la respuesta es determinística según la matriz.
- **Disponibilidad resiliente:** la caída de un componente (Graphify, Hermes) no bloquea el flujo. Solo memory-service es crítico, y tiene fallback a PostgreSQL full-text search.
- **Escalado independiente:** codebase-memory-mcp puede escalarse para baja latencia sin afectar a Graphify (batch, alta CPU). Cada servicio se optimiza para su caso de uso.
- **Sin ampliación de permisos:** ningún componente de conocimiento puede otorgar permisos. Las políticas de autorización residen exclusivamente en el backend (NestJS guards + RLS).
- **Versionado y trazabilidad:** cada pieza de conocimiento tiene fuente, versión, commit o timestamp. En caso de inconsistencia, se puede rastrear el origen.
- **Migración de componentes:** cambiar el motor de embeddings de codebase-memory-mcp no afecta a memory-service. Cambiar la herramienta de análisis de Graphify no afecta al RAG.

### Negativas

- **Complejidad de integración:** el orquestador de contexto debe consultar hasta 4 fuentes, aplicar reglas de precedencia, y ensamblar un contexto coherente. Esto introduce latencia y lógica de ensamblado no trivial.
- **Posible inconsistencia temporal:** si el código cambia (nuevo commit) mientras memory-service aún no ha consolidado las memorias del commit anterior, codebase-memory-mcp y memory-service pueden dar información desincronizada. La regla de precedencia (código fuente > memory-service) maneja esto, pero el usuario puede notar la divergencia.
- **Cuatro bases de datos o stores:** memory-service usa PostgreSQL + pgvector, Graphify puede usar una base de grafos (Neo4j, Apache AGE) o PostgreSQL, codebase-memory-mcp usa su propio índice vectorial, Hermes usa almacenamiento efímero. Esto multiplica la superficie de datos y los backups necesarios.
- **Costo de mantenimiento adicional:** cada componente requiere monitoreo, alertas, health checks, y actualizaciones de seguridad independientes.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| El orquestador de contexto introduce latencia excesiva al consultar múltiples fuentes | Media | Medio | Cachear respuestas frecuentes. Timeout por fuente (500ms). Si una fuente no responde a tiempo, se omite y se continúa con las demás. |
| Codebase-memory-mcp y memory-service dan información contradictoria | Media | Medio | La regla de precedencia es explícita: memory-service gana. El LLM recibe ambas versiones con etiquetas de fuente y decide con la regla. Monitorear frecuencia de contradicciones como métrica de salud del sistema. |
| Graphify genera un grafo incorrecto que el agente usa para tomar decisiones | Baja | Alto | Graphify es artefacto de análisis, no fuente de verdad. El agente debe verificar contra el código fuente. El grafo incluye metadatos de confianza. |
| Hermes persiste accidentalmente contexto entre tareas | Media | Alto | Hermes se ejecuta dentro del sandbox. Al destruir el sandbox (ADR-0007), todo el estado de Hermes se elimina. No hay filesystem persistente. |

## Seguridad

- **Aislamiento de datos por tenant:** cada componente aplica filtros por organization_id, project_id y repository_id. Un agente de la organización A nunca recibe memorias o índices de la organización B.
- **Prompt injection mitigado:** todo contenido recuperado se marca como no confiable. El sistema de templates de prompt envuelve cada fuente en delimitadores que el LLM está entrenado para respetar.
- **Sin escalada de privilegios:** las memorias del memory-service incluyen `permissions: AccessControlList`. Una memoria clasificada como `restricted` no se entrega a agentes sin el rol adecuado, incluso si el embedding es similar a la consulta.
- **Auditoría de accesos:** cada consulta a memory-service, codebase-memory-mcp o Graphify se registra con correlation_id, task_id, run_id, fuente consultada, y fragmentos recuperados.

## Costo

| Concepto | Costo MVP |
|---|---|
| Memory-service | Desarrollo interno (~3-4 semanas). Infra: PostgreSQL + pgvector (incluido en Supabase), Redis (incluido). |
| Graphify | Desarrollo interno (~2-3 semanas). Infra: ejecución batch en Docker, sin servicio persistente adicional. |
| Codebase-memory-mcp | Desarrollo interno (~2-3 semanas). Infra: índice vectorial en PostgreSQL (mismo cluster). |
| Hermes | Sujeto a licencia de Hermes. Sin costo de infraestructura adicional (se ejecuta en el sandbox). |
| Orquestador de contexto | Desarrollo interno (~1-2 semanas). Parte del backend NestJS. |

## Migración

No aplica. La plataforma nace con esta separación.

### Migración futura de componente individual

Cada componente puede migrarse independientemente:

- **Memory-service:** cambiar de pgvector a Pinecone/Weaviate requiere nuevo adaptador de `VectorStorePort`. El resto de memory-service no cambia.
- **Graphify:** cambiar de herramienta de análisis (ej: de AST parser a tree-sitter) requiere nuevo job. La interfaz de consulta no cambia.
- **Codebase-memory-mcp:** reemplazar completamente el motor de indexación no afecta a otros componentes.
- **Hermes:** reemplazar por otro runtime de agente con memoria de trabajo es un cambio de adaptador en `AgentRuntimePort` (ADR-0004).

## Rollback

No aplica para la decisión fundacional. Si un componente específico requiere rollback (ej: nueva versión de Graphify produce grafos incorrectos), se revierte la versión del job sin afectar a los demás componentes.
