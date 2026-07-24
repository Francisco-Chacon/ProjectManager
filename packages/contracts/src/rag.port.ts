// ---------------------------------------------------------------------------
// InverAI — RAGPort
// Abstraction for Retrieval Augmented Generation.
// ---------------------------------------------------------------------------

import type {
  CorrelationId,
  DataClassification,
  ISODateTime,
  OrgId,
  PaginatedResult,
  PaginationParams,
  ProjectId,
  RepoId,
  Result,
} from "./common.types";

// ---- Document chunk ----

/** Fragmento de documento indexado para RAG */
export interface DocumentChunk {
  /** Identificador único del chunk */
  readonly id: string;
  /** ID del documento fuente */
  readonly documentId: string;
  /** Título o nombre del documento fuente */
  readonly documentTitle: string;
  /** Contenido textual del chunk */
  readonly content: string;
  /** Embedding vectorial del chunk */
  readonly embedding: number[];
  /** Posición del chunk en el documento (0-based) */
  readonly chunkIndex: number;
  /** Cantidad total de chunks del documento */
  readonly totalChunks: number;
  /** Metadatos del chunk */
  readonly metadata: Record<string, unknown>;
  /** Clasificación de datos */
  readonly dataClassification: DataClassification;
  /** ID de organización */
  readonly organizationId: OrgId;
  /** ID de proyecto */
  readonly projectId: ProjectId;
  /** ID de repositorio (si es código fuente) */
  readonly repositoryId?: RepoId;
  /** Commit o versión del documento (para invalidación) */
  readonly commitOrVersion?: string;
  /** Timestamp de indexación */
  readonly indexedAt: ISODateTime;
}

// ---- RAG Query ----

/** Consulta al sistema RAG */
export interface RAGQuery {
  /** Texto de la consulta en lenguaje natural */
  readonly query: string;
  /** Cantidad máxima de chunks a recuperar */
  readonly maxChunks?: number;
  /** Umbral mínimo de similitud (0-1) para filtrar resultados */
  readonly similarityThreshold?: number;
  /** Peso de la búsqueda textual vs vectorial (0 = solo vectorial, 1 = solo textual) */
  readonly hybridWeight?: number;
  /** Filtrar por IDs de documento específicos */
  readonly documentIds?: string[];
  /** Filtrar por clasificación de datos máxima */
  readonly maxDataClassification?: DataClassification;
  /** Filtrar por repositorio */
  readonly repositoryId?: RepoId;
  /** Filtrar por commit o versión */
  readonly commitOrVersion?: string;
  /** Si debe incluir chunks de versiones anteriores */
  readonly includePreviousVersions?: boolean;
}

// ---- RAG Citation ----

/** Cita que referencia la fuente de un fragmento recuperado */
export interface RAGCitation {
  /** ID del chunk citado */
  readonly chunkId: string;
  /** ID del documento fuente */
  readonly documentId: string;
  /** Título del documento */
  readonly documentTitle: string;
  /** Fragmento del texto original que respalda la respuesta */
  readonly excerpt: string;
  /** Posición del chunk en el documento */
  readonly chunkIndex: number;
  /** URL del documento fuente (si disponible) */
  readonly sourceUrl?: string;
  /** Commit o versión del documento */
  readonly commitOrVersion?: string;
}

// ---- RAG Result ----

/** Resultado de una consulta RAG */
export interface RAGResult {
  /** Chunks recuperados ordenados por relevancia */
  readonly chunks: DocumentChunk[];
  /** Citas asociadas a cada chunk */
  readonly citations: RAGCitation[];
  /** Consulta original */
  readonly query: string;
  /** Embedding de la consulta utilizado para la búsqueda */
  readonly queryEmbedding?: number[];
  /** Tiempo total de recuperación en ms */
  readonly retrievalTimeMs: number;
  /** Cantidad total de chunks que coincidieron (antes de paginar) */
  readonly totalMatches: number;
}

// ---- Port ----

/**
 * Puerto de abstracción para Retrieval Augmented Generation.
 *
 * Estrategia inicial: búsqueda híbrida usando pgvector.
 *
 * La recuperación combina:
 * - búsqueda textual de PostgreSQL
 * - similitud vectorial
 * - metadatos
 * - relaciones
 * - permisos
 * - vigencia
 * - autoridad de la fuente
 * - commit o versión correspondiente
 *
 * Los filtros de autorización deben aplicarse ANTES de entregar
 * resultados al modelo.
 *
 * Cada fragmento recuperado debe incluir citas y procedencia.
 * El contenido recuperado se considera NO CONFIABLE frente a prompt injection.
 * Los embeddings no son la fuente de verdad.
 */
export interface RAGPort {
  /**
   * Ingestiona un documento, lo divide en chunks y genera embeddings.
   *
   * @param documentId - Identificador del documento.
   * @param documentTitle - Título del documento.
   * @param content - Contenido completo del documento.
   * @param metadata - Metadatos del documento.
   * @param organizationId - Organización propietaria.
   * @param projectId - Proyecto propietario.
   * @param dataClassification - Clasificación de datos.
   * @param repositoryId - Repositorio asociado (opcional).
   * @param commitOrVersion - Commit o versión del contenido.
   * @param correlationId - ID de correlación.
   * @returns Cantidad de chunks generados.
   */
  ingestDocument(
    documentId: string,
    documentTitle: string,
    content: string,
    metadata: Record<string, unknown>,
    organizationId: OrgId,
    projectId: ProjectId,
    dataClassification: DataClassification,
    repositoryId: RepoId | undefined,
    commitOrVersion: string | undefined,
    correlationId: CorrelationId,
  ): Promise<Result<number>>;

  /**
   * Ejecuta una consulta RAG y recupera chunks relevantes.
   *
   * @param query - Consulta estructurada.
   * @param organizationId - Organización del solicitante.
   * @param projectId - Proyecto del solicitante.
   * @param pagination - Parámetros de paginación.
   * @param correlationId - ID de correlación.
   * @returns Resultado de la consulta con chunks y citas.
   */
  query(
    query: RAGQuery,
    organizationId: OrgId,
    projectId: ProjectId,
    pagination: PaginationParams,
    correlationId: CorrelationId,
  ): Promise<Result<RAGResult>>;

  /**
   * Obtiene los chunks de un documento específico.
   *
   * @param documentId - ID del documento.
   * @param organizationId - Organización propietaria.
   * @param pagination - Parámetros de paginación.
   * @param correlationId - ID de correlación.
   * @returns Lista paginada de chunks.
   */
  getChunks(
    documentId: string,
    organizationId: OrgId,
    pagination: PaginationParams,
    correlationId: CorrelationId,
  ): Promise<Result<PaginatedResult<DocumentChunk>>>;

  /**
   * Invalida el índice de un documento (por cambio de versión o eliminación).
   * Los chunks anteriores quedan marcados como obsoletos.
   *
   * @param documentId - ID del documento a invalidar.
   * @param organizationId - Organización propietaria.
   * @param correlationId - ID de correlación.
   */
  invalidateIndex(
    documentId: string,
    organizationId: OrgId,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  /**
   * Reconstruye el índice completo para un proyecto.
   * Operación batch que no debe bloquear el flujo básico.
   *
   * @param organizationId - Organización.
   * @param projectId - Proyecto.
   * @param correlationId - ID de correlación.
   */
  rebuildIndex(
    organizationId: OrgId,
    projectId: ProjectId,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;
}
