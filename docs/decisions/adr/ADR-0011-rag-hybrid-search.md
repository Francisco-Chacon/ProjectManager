# ADR-0011: RAG con búsqueda híbrida

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Tech Lead

## Contexto

El RAG requiere recuperar fragmentos de contexto relevantes de documentos, código y memorias. La especificación exige búsqueda híbrida combinando FTS de PostgreSQL, similitud vectorial (pgvector), filtros de metadatos y filtros de permisos.

## Problema

¿Cómo diseñar el servicio RAG para que ofrezca recuperación precisa con búsqueda híbrida, respetando permisos por organización/proyecto, y con capacidad de degradación elegante si pgvector no está disponible?

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Decisión |
|------------|----------|-------------|----------|
| Búsqueda híbrida (FTS + vector + metadata) | Precisión máxima, combina fortalezas de ambos métodos | Mayor complejidad de implementación | Seleccionada |
| Solo vectorial (pgvector) | Simple, rápido para similitud semántica | Fallos en búsquedas por keywords exactas; sin FTS ciego si pgvector falla | Rechazada |
| Solo textual (PostgreSQL FTS) | Simple, sin dependencia de embeddings | No captura similitud semántica; resultados literales | Rechazada |

## Decisión

Implementar RAGService con búsqueda en dos niveles:
1. **Primario**: PostgreSQL `tsquery` sobre `document_chunks.content` con `ts_rank` para ordenamiento
2. **Secundario**: similitud vectorial vía pgvector (`<=>` operator) para enriquecer resultados
3. **Filtros**: metadatos (tipo, idioma, clasificación) + permisos (`organization_id`, `project_id`) aplicados antes de entregar al modelo
4. **Reordenamiento**: priorizar vigencia, autoridad de la fuente, cercanía al repositorio, utilidad previa
5. **Degradación**: si pgvector no está disponible, solo FTS; los resultados se marcan como "sin enriquecimiento vectorial"

## Consecuencias

**Positivas:**
- Precisión mejorada al combinar dos estrategias de búsqueda
- Degradación elegante sin pgvector
- Filtros de autorización aplicados temprano (antes de la similitud)
- Cada fragmento recuperado incluye citas y procedencia

**Negativas:**
- Mayor latencia que búsqueda simple (dos queries + merge)
- Dependencia de que los embeddings estén actualizados con el contenido
- El reordenamiento es heurístico, no garantiza optimalidad

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| pgvector indisponible (extensión no cargada) | Baja | Medio | Degradación a solo FTS; métrica de fallback registrada |
| Embeddings desactualizados tras cambios en documentos | Media | Medio | Invalidación de índice por commit; reindexación asíncrona vía BullMQ |
| Fuga de datos entre organizaciones en búsqueda vectorial | Baja | Crítico | WHERE organization_id antes del operador vectorial; testeado en cross-org spec |
| Fragmentos irrelevantes por reordenamiento deficiente | Media | Bajo | Retroalimentación vía `was_useful` en RetrievalEvent; ajuste continuo |

## Seguridad

- Filtros de permisos y organización aplicados antes de cualquier operación de similitud
- Contenido recuperado marcado como no confiable frente a prompt injection
- Cada fragmento incluye fuente, versión, fecha y nivel de confianza

## Costo

Sin costo adicional. PostgreSQL FTS + pgvector incluidos en la infraestructura. Costo de embeddings incluido en el presupuesto de proveedor IA.

## Migración

Si se cambia el motor de embeddings: reindexar todos los documentos con el nuevo modelo de embeddings. La lógica de búsqueda híbrida permanece; solo cambia el adaptador de similitud vectorial.

## Rollback

Deshabilitar búsqueda vectorial. El sistema funciona solo con FTS. Reindexar si se reactiva.
