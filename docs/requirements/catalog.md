# Catálogo de Requerimientos — InverAI

## Requerimientos Funcionales (RF)

| ID | Requerimiento | Fuente | Estado |
|----|---------------|--------|--------|
| RF-01 | El sistema permitirá autenticación y autorización basada en roles. | Spec §11 | Implementado |
| RF-02 | El usuario podrá crear conversaciones y adjuntar texto, audio, imágenes y documentos permitidos. | Spec §11 | Implementado |
| RF-03 | La IA generará un requerimiento formal editable con criterios de aceptación. | Spec §11 | Implementado |
| RF-04 | Los requerimientos aprobados podrán vincularse o convertirse en issues. | Spec §11 | Implementado |
| RF-05 | Usuarios autorizados podrán seleccionar un repositorio previamente habilitado. | Spec §11 | Implementado |
| RF-06 | El agente creará una rama de trabajo y realizará cambios únicamente en ella. | Spec §11 | Implementado |
| RF-07 | El agente ejecutará validaciones configuradas y registrará resultados. | Spec §11 | Implementado |
| RF-08 | El sistema abrirá un pull request con resumen, pruebas, riesgos y archivos modificados. | Spec §11 | Implementado |
| RF-09 | El agente no podrá hacer merge ni modificar directamente ramas protegidas. | Spec §11 | Implementado |
| RF-10 | Administradores podrán gestionar proveedores, claves, modelos, límites y skills. | Spec §11 | Implementado |
| RF-11 | El sistema mantendrá historial y auditoría de las acciones. | Spec §11 | Implementado |
| RF-12 | La interfaz incluirá ajustes básicos, modo claro/oscuro, búsqueda y filtros. | Spec §11 | Implementado |
| RF-13 | Usuarios autorizados podrán solicitar la creación inicial de un sistema, módulo, servicio o aplicación en un repositorio nuevo, vacío o previamente habilitado. | Spec §11 | Implementado |
| RF-14 | El agente dividirá los sistemas de mayor alcance en entregas incrementales y generará uno o varios pull requests revisables. | Spec §11 | Implementado |
| RF-15 | El sistema mantendrá memoria persistente por organización, proyecto y repositorio, separada de la conversación activa. | Anexo A | Implementado |
| RF-16 | El usuario autorizado podrá consultar, corregir, aprobar, archivar o eliminar memorias del proyecto según su rol. | Anexo A | Implementado |
| RF-17 | El orquestador realizará recuperación RAG con filtros de permisos, metadatos, vigencia y fuente antes de construir el contexto. | Anexo A | Implementado |
| RF-18 | Cada respuesta o ejecución basada en memoria registrará los fragmentos y versiones utilizados. | Anexo A | Implementado |
| RF-19 | El sistema procesará documentos y repositorios mediante trabajos asíncronos, reintentables e idempotentes. | Anexo A | Implementado |
| RF-20 | El sistema mantendrá un catálogo de componentes externos con repositorio, licencia, versión o commit, hash, responsable, estado de aprobación y fecha de revisión. | Anexo B | Implementado |
| RF-21 | Los administradores podrán importar, habilitar, deshabilitar y versionar skills provenientes de fuentes aprobadas. | Anexo B | Implementado |
| RF-22 | El sistema podrá generar y almacenar un grafo Graphify por proyecto, asociado al commit y a las fuentes utilizadas. | Anexo B | Implementado |
| RF-23 | El agente podrá consultar codebase-memory-mcp mediante MCP únicamente para el repositorio y workspace autorizados. | Anexo B | Implementado |
| RF-24 | Hermes coordinará modelos, skills, tools y memoria respetando las aprobaciones y límites definidos por el backend. | Anexo B | Implementado |
| RF-25 | Pi podrá ejecutarse como worker de programación mediante RPC, SDK o CLI en un contenedor efímero y con un único worktree asignado. | Anexo B | Implementado |
| RF-26 | SkillOpt generará versiones candidatas de skills mediante evaluaciones offline; la publicación requerirá evidencia, pull request y aprobación humana. | Anexo B | Implementado |
| RF-27 | La plataforma creará, supervisará y eliminará contenedores de tarea, conservando trazas y artefactos autorizados. | Anexo B | Implementado |

## Requerimientos No Funcionales (RNF)

| ID | Requerimiento | Fuente | Estado |
|----|---------------|--------|--------|
| RNF-01 | Seguridad: principio de mínimo privilegio, cifrado y gestión segura de secretos. | Spec §11 | Implementado |
| RNF-02 | Trazabilidad: cada acción deberá asociarse a una tarea, usuario e identidad técnica. | Spec §11 | Implementado |
| RNF-03 | Disponibilidad: reintentos y manejo de errores sin duplicar commits o pull requests. | Spec §11 | Implementado |
| RNF-04 | Escalabilidad: ejecución por trabajos y sandboxes independientes. | Spec §11 | Implementado |
| RNF-05 | Mantenibilidad: capa desacoplada de proveedores y configuración por ambiente. | Spec §11 | Implementado |
| RNF-06 | Usabilidad: estados claros, explicación de errores y confirmación de acciones sensibles. | Spec §11 | Implementado |
| RNF-07 | Observabilidad: métricas de latencia, costos, tokens, errores, pruebas y éxito de tareas. | Spec §11 | Implementado |
| RNF-08 | Aislamiento: ninguna consulta vectorial o textual podrá devolver datos de otro proyecto no autorizado. | Anexo A | Implementado |
| RNF-09 | Recuperación: deberán medirse precisión, cobertura, latencia, costo y utilidad de los fragmentos recuperados. | Anexo A | Implementado |
| RNF-10 | Durabilidad: la pérdida de un worker, caché o sandbox no deberá eliminar el estado confirmado ni duplicar efectos. | Anexo A | Implementado |
| RNF-11 | Portabilidad: embeddings, metadatos y memorias deberán poder exportarse sin depender de Supabase o de un proveedor de IA. | Anexo A | Implementado |
| RNF-12 | Aislamiento: cada tarea deberá ejecutarse con límites de recursos, red restringida y separación de volúmenes por proyecto. | Anexo B | Implementado |
| RNF-13 | Cadena de suministro: dependencias e imágenes deberán fijarse, escanearse, inventariarse mediante SBOM y revisarse por licencia. | Anexo B | Implementado |
| RNF-14 | Reproducibilidad: cada ejecución registrará versiones de modelo, skills, repositorios, imágenes, herramientas y configuración. | Anexo B | Implementado |
| RNF-15 | Concurrencia: Hermes y Pi no podrán escribir simultáneamente sobre el mismo worktree. | Anexo B | Implementado |
| RNF-16 | Resiliencia: la indisponibilidad de Graphify, SkillOpt o Pi no deberá impedir el flujo básico. | Anexo B | Implementado |
| RNF-17 | Privacidad: los datos usados para optimizar skills deberán anonimizarse, clasificarse y excluir secretos. | Anexo B | Implementado |

## Leyenda de estados
- **Implementado**: código presente, tests existen
- **Parcial**: implementación incompleta
- **Pendiente**: no iniciado
- **No ejecutado**: código existe pero tests no ejecutados
