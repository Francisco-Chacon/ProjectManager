# ADR-0003: Proveedor de IA intercambiable

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Product Owner Técnico, Especialista en Seguridad

## Contexto

La plataforma InverAI depende de modelos de lenguaje (LLMs), modelos de embeddings, transcripción de audio y procesamiento multimodal para ejecutar sus flujos principales: interpretar solicitudes, generar código, indexar repositorios, recuperar contexto y asistir en revisiones.

El documento contractual (AGENTS.md, sección 10) exige:

- Una interfaz `ModelProviderPort` que desacople la lógica de negocio de cualquier proveedor concreto.
- La capacidad de cambiar de proveedor por organización, proyecto, tarea, clasificación de datos, costo, latencia y disponibilidad.
- Registro obligatorio de modelo, proveedor, tokens, costo, latencia, errores, reintentos y fallback.
- Prohibición de hardcodear nombres de modelos en la lógica de negocio.

El ecosistema de LLMs evoluciona rápidamente: nuevos modelos, cambios de precios, depreciaciones, interrupciones de servicio y restricciones geopolíticas. Acoplarse a un solo proveedor representa un riesgo existencial para la plataforma.

## Problema

¿Cómo diseñar la capa de integración con modelos de IA para que sea intercambiable sin modificar la lógica de negocio, permitiendo selección dinámica de proveedor/modelo según criterios operativos y de negocio, y manteniendo la capacidad de auditar cada invocación?

## Alternativas consideradas

### Alternativa A: Acoplamiento directo a OpenAI SDK

| Criterio | Evaluación |
|---|---|
| **Simplicidad inicial** | Máxima: `import OpenAI from 'openai'`, llamar `chat.completions.create()`. Cero abstracción. |
| **Intercambiabilidad** | Nula: cada cambio de proveedor requiere reescribir todas las llamadas. |
| **Configuración por tenant** | Inexistente: todos los clientes usan el mismo modelo. |
| **Auditoría** | Manual: cada llamada debe envolverse en código de logging/auditoría. |
| **Fallback** | Inexistente: si OpenAI está caído, la plataforma se cae. |
| **Coherencia con AGENTS.md** | **Rechazada:** viola explícitamente la exigencia de `ModelProviderPort` y la prohibición de hardcodear modelos. |

**Conclusión:** Descartada. Es exactamente el anti-patrón que el documento contractual busca evitar.

### Alternativa B: LangChain / LangGraph como capa de abstracción

| Criterio | Evaluación |
|---|---|
| **Intercambiabilidad** | Alta: LangChain ofrece wrappers para 50+ proveedores de LLM, embeddings, vector stores y tools. |
| **Madurez** | Alta: ecosistema amplio, comunidad activa, integraciones mantenidas. |
| **Acoplamiento** | Alto pero oculto: LangChain impone su propio modelo mental (Chains, Agents, Tools, Memory). La lógica de negocio de InverAI quedaría acoplada a las abstracciones de LangChain, no a las del dominio. |
| **Peso** | Elevado: el paquete `langchain` y sus dependencias añaden cientos de MB al proyecto. Incluye código que InverAI no necesita (web scraping, PDF parsing, etc.). |
| **Estabilidad de API** | Baja: LangChain tiene historial de breaking changes frecuentes entre versiones menores. |
| **Auditoría** | Difícil: las llamadas quedan encapsuladas en callbacks y chains. Extraer métricas de costo/token requiere instrumentación custom. |
| **Coherencia con AGENTS.md** | Parcial: aunque cumple con intercambiabilidad, AGENTS.md exige interfaces propias (`ModelProviderPort`), no dependencia de un framework externo para la abstracción. |

**Conclusión:** Rechazada. LangChain resuelve el problema de intercambiabilidad pero introduce un acoplamiento arquitectónico a su framework que contradice el principio de puertos propios. Es adecuado para prototipos y experimentación, no para la capa de negocio de una plataforma.

### Alternativa C: Vercel AI SDK

| Criterio | Evaluación |
|---|---|
| **Intercambiabilidad** | Alta: soporta OpenAI, Anthropic, Mistral, Google, Groq y proveedores custom. |
| **Streaming** | Excelente: soporte nativo para streaming con React Server Components. |
| **Acoplamiento frontend** | Excesivo: el SDK está diseñado como una capa full-stack acoplada a Next.js. Inyectar lógica de negocios, autorización multitenant y auditoría en el medio es complejo. |
| **Backend NestJS** | Incompatibilidad conceptual: Vercel AI SDK espera un modelo de handlers de ruta de Next.js. Integrarlo con NestJS (controladores, guards, interceptores) requiere adaptadores que anulan los beneficios del SDK. |
| **Coherencia con AGENTS.md** | Parcial: AGENTS.md especifica NestJS como backend, no Next.js API routes. Vercel AI SDK está optimizado para el modelo de Next.js. |

**Conclusión:** Descartada. Vercel AI SDK compite conceptualmente con la arquitectura NestJS del backend. Es adecuado para aplicaciones Next.js puras, pero InverAI tiene un backend NestJS que debe orquestar autorización, presupuestos y auditoría antes de llegar al modelo.

### Alternativa D: Patrón Port/Adapter con interfaz propia (`ModelProviderPort`)

| Criterio | Evaluación |
|---|---|
| **Intercambiabilidad** | Máxima: el dominio solo conoce `ModelProviderPort`. Los adaptadores concretos (OpenRouter, OpenAI directo, local) implementan el puerto. Cambiar proveedor es cambiar una inyección de dependencia. |
| **Acoplamiento** | Mínimo: el dominio depende de una interfaz definida en `packages/domain`, no de una biblioteca externa. |
| **Flexibilidad de selección** | Implementable: un `ModelRouter` puede seleccionar el adaptador según tenant, task, clasificación de datos, presupuesto y disponibilidad, usando el Strategy pattern. |
| **Auditoría** | Centralizada: el puerto define un contrato que incluye metadatos de ejecución (provider, model, tokens, costo, latencia, errores). Todos los adaptadores deben reportar estas métricas. |
| **Fallback** | Configurable por política: si el proveedor primario falla, el router intenta el secundario según reglas definidas por tenant. |
| **Coherencia con AGENTS.md** | **Total:** es exactamente lo que exige la especificación. |

**Conclusión:** Seleccionada.

## Decisión

Se implementa el patrón **Port/Adapter (Hexagonal Architecture)** para la capa de integración con proveedores de IA:

### Puerto: `ModelProviderPort`

```typescript
interface ModelProviderPort {
  complete(request: CompletionRequest): Promise<CompletionResponse>;
  embed(request: EmbeddingRequest): Promise<EmbeddingResponse>;
  transcribe(request: TranscriptionRequest): Promise<TranscriptionResponse>;
  processMultimodal(request: MultimodalRequest): Promise<MultimodalResponse>;
}

interface CompletionRequest {
  messages: Message[];
  model: ModelIdentifier;
  options: ModelOptions;
  metadata: ExecutionMetadata;
}

interface CompletionResponse {
  content: string;
  usage: TokenUsage;
  metadata: ProviderMetadata;
}
```

### Adaptadores iniciales

1. **OpenRouterAdapter (principal):** gateway unificado a 100+ modelos. Permite cambiar de modelo sin cambiar de proveedor. Provee latencia, costo y disponibilidad por modelo en tiempo real.
2. **DirectProviderAdapter:** integración directa con OpenAI, Anthropic o Google cuando se requiera (menor latencia, SLA directo, datos no pasan por OpenRouter).
3. **LocalModelAdapter:** para modelos self-hosted (via Ollama, vLLM, llama.cpp) en escenarios donde los datos no pueden salir de la infraestructura propia.
4. **EmbeddingProviderAdapter:** específico para embeddings (OpenAI, Cohere, modelo local). Separado porque los requisitos de embeddings difieren de completions (sin streaming, batch processing).

### Router: `ModelRouter`

- Selecciona el adaptador y modelo según `ExecutionMetadata` (organization_id, project_id, task_id, data_classification, budget_remaining).
- Implementa fallback configurable: si el primario falla, intenta secundario (ej: OpenRouter → OpenAI directo → local).
- Registra la decisión en la auditoría (qué modelo se seleccionó y por qué).

### Registro de modelos

Cada modelo disponible se registra en base de datos (`model_registry`):

| Campo | Descripción |
|---|---|
| `model_id` | Identificador único (ej: `<proveedor>/<modelo>`) |
| `provider` | Proveedor (OpenRouter, OpenAI, Anthropic) |
| `variant` | Variante específica (`gpt-4o-2024-08-06`) |
| `capabilities` | `completion`, `embedding`, `transcription`, `multimodal` |
| `cost_per_1k_input_tokens` | Costo en USD |
| `cost_per_1k_output_tokens` | Costo en USD |
| `max_context_window` | Tokens máximos de contexto |
| `data_classification_allowed` | Clasificaciones de datos permitidas (`public`, `internal`, `confidential`) |
| `enabled` | Booleano para deshabilitar modelos sin borrar registros |
| `min_latency_ms` / `max_latency_ms` | SLA de latencia |

## Consecuencias

### Positivas

- **Independencia de proveedor:** cambiar de OpenAI a Anthropic o a un modelo local es un cambio de configuración (base de datos o variable de entorno), no de código.
- **Estrategia por tenant:** una organización puede usar un modelo potente para tareas públicas y un modelo local para código propietario confidencial.
- **Negociación de precios:** al no estar acoplado a un proveedor, InverAI puede negociar tarifas con múltiples proveedores y seleccionar el más económico por tipo de tarea.
- **Resiliencia:** si OpenRouter está caído, el `ModelRouter` puede fallback a OpenAI directo o a un modelo local, manteniendo la plataforma operativa.
- **Auditoría granular:** cada llamada registra `organization_id`, `project_id`, `task_id`, `provider`, `model`, `tokens`, `cost_usd`, `latency_ms`, `success`, `error`, `retry_count`.
- **Control de costos:** los presupuestos por organización se verifican antes de cada llamada contra el `model_registry` y el `billing_service`.

### Negativas

- **Sobrecarga de abstracción:** para una llamada simple a GPT-4o, el código atraviesa `ModelRouter → OpenRouterAdapter → HTTP client → OpenRouter API`. Esto añade ~2-5ms de overhead.
- **Mantenimiento de adaptadores:** cada nuevo proveedor requiere implementar el puerto completo. Si un proveedor añade una capacidad que el puerto no modela (ej: audio output), el puerto debe evolucionar.
- **Testing más complejo:** cada adaptador necesita tests de integración con el proveedor real (o mocks que simulen su API con fidelidad). Los tests de contrato verifican que todos los adaptadores cumplen el mismo `ModelProviderPort`.
- **Caché de modelos:** el `model_registry` debe mantenerse actualizado. OpenRouter añade/quita modelos frecuentemente. Se requiere un job de sincronización periódica.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| El puerto no modela una capacidad nueva que un proveedor ofrece (ej: structured outputs, tool calling avanzado) | Alta | Medio | Diseñar el puerto con `options: ModelOptions` extensible (discriminated union). Los adaptadores que no soporten una opción lanzan error controlado. |
| OpenRouter sufre una interrupción prolongada | Media | Alto | Los adaptadores directos (OpenAI, Anthropic) son el fallback inmediato. El `LocalModelAdapter` es el último recurso. |
| La latencia del `ModelRouter` se vuelve significativa bajo alta carga | Baja | Medio | El router es esencialmente un lookup en memoria (caché del `model_registry`). Menos de 1ms en condiciones normales. |
| El `model_registry` queda desactualizado y se intenta usar un modelo depreciado | Media | Medio | Job de sincronización diario contra APIs de proveedores. Marcar modelos como `deprecated` en lugar de borrarlos. Alertar si un modelo en uso activo está marcado como `deprecated`. |

## Seguridad

- **Clasificación de datos:** el `model_registry.data_classification_allowed` impide que datos clasificados como `confidential` se envíen a proveedores externos (OpenRouter, OpenAI). Solo modelos locales pueden procesar datos `confidential`.
- **API keys nunca en dominio:** las API keys existen solo en los adaptadores de infraestructura, inyectadas vía `SecretManagerPort`. El `ModelRouter` y los casos de uso nunca ven una API key.
- **Rate limiting por tenant:** el `ModelRouter` aplica rate limiting por `organization_id` antes de llamar al proveedor, evitando que una organización consuma todo el presupuesto compartido.
- **Prompt injection mitigado:** los mensajes del usuario se tratan como contenido no confiable. Los system prompts y el contexto RAG se ensamblan en el backend, no en el frontend.

## Costo

| Concepto | Costo |
|---|---|
| OpenRouter API | Sin costo fijo; se paga por token consumido, igual que llamar al proveedor directamente |
| Modelos locales | Costo de infraestructura (GPU/CPU) para self-hosting |
| Desarrollo de adaptadores | ~2 semanas por adaptador (OpenRouter, OpenAI directo, local, embeddings) |
| Mantenimiento del `model_registry` | ~1 día/mes para job de sincronización y actualizaciones |

## Migración

No aplica. La plataforma nace con esta abstracción. No hay código acoplado a un proveedor que migrar.

### Migración futura de proveedor

Si se decide cambiar el proveedor primario de OpenRouter a otro (ej: Groq, Together AI):

1. Implementar nuevo adaptador que cumpla `ModelProviderPort`.
2. Registrar modelos del nuevo proveedor en `model_registry`.
3. Actualizar reglas de routing en `ModelRouter` para preferir el nuevo proveedor.
4. Monitorear latencia, costo y tasa de error durante período de transición (semanas).
5. Deshabilitar modelos de OpenRouter progresivamente.
6. Tiempo estimado: 2-3 semanas.

## Rollback

El rollback de un cambio de proveedor es trivial: revertir las reglas de routing en `ModelRouter` al proveedor anterior. No requiere migración de datos ni cambios en la lógica de negocio.
