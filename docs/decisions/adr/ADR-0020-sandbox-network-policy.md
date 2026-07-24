# ADR-0020: Política de red para sandboxes de ejecución

**Estado:** Aceptado
**Fecha:** 2026-07-23
**Decisores:** Arquitecto Técnico, Seguridad
**Referencia:** D10 en `docs/decisions/pending-decisions.md`

## Contexto

Los sandboxes de ejecución (agentes de código) necesitan acceder a recursos externos: npm registry, GitHub API, OpenRouter API. Sin embargo, el sandbox no debe tener acceso irrestricto a internet por riesgo de exfiltración de datos, descarga de malware, o comunicación con C2.

## Problema

Definir la política de red para sandboxes: sin acceso, allowlist específica, o acceso irrestricto.

## Alternativas consideradas

### A) Sin acceso a internet (backend como proxy)

| Criterio | Evaluación |
|---|---|
| **Seguridad** | Máxima: cero conectividad externa desde el sandbox |
| **Complejidad** | Media: todo tráfico pasa por el backend, que aplica políticas |
| **Performance** | Buena: el backend cachea respuestas (npm packages, etc.) |
| **Control** | Total: cada solicitud se audita y autoriza |

### B) Allowlist específica (npm, GitHub, OpenRouter)

| Criterio | Evaluación |
|---|---|
| **Seguridad** | Alta: solo destinos autorizados |
| **Complejidad** | Media: mantener allowlist actualizada |
| **Riesgo** | Medio: un destino en la allowlist puede ser comprometido |

### C) Acceso irrestricto

| Criterio | Evaluación |
|---|---|
| **Seguridad** | Mínima: el sandbox tiene acceso completo a internet |
| **Riesgo** | Alto: exfiltración, descarga de malware, C2 |
| **Simplicidad** | Máxima: sin configuración de red |

**Descartada explícitamente por el spec como "NO recomendado".**

## Decisión

Se adopta **Alternativa A**: Sin acceso a internet desde el sandbox. Todo el tráfico externo se realiza a través del backend, que actúa como proxy autorizado.

Razones:
- Máxima seguridad: el sandbox no puede establecer conexiones externas
- Auditoría centralizada: todo el tráfico pasa por el backend
- Cacheo: el backend puede cachear respuestas de npm, GitHub, etc.
- Sin riesgo de exfiltración: el sandbox no tiene red
- El spec recomienda explícitamente esta alternativa

Flujo:
1. El agente dentro del sandbox necesita instalar un paquete npm
2. El sandbox-manager intercepta la solicitud y la envía al backend
3. El backend verifica el destino contra la política, descarga el paquete, lo escanea (Trivy), y lo entrega al sandbox via volumen montado

## Consecuencias

### Positivas
- Cero riesgo de exfiltración de datos desde el sandbox
- Auditoría completa de todo acceso externo
- Cacheo de dependencias reduce latencia y costo

### Negativas
- Mayor complejidad de implementación: el backend debe implementar proxies para cada tipo de recurso
- Dependencia del backend para operaciones que antes eran directas (npm install, git clone)
- Mayor latencia en la primera solicitud (subsecuentes con caché)

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Backend como proxy se convierte en cuello de botella | Baja | Medio | Cacheo agresivo + rate limiting por sandbox |
| Paquete npm malicioso supera escaneo | Baja | Alto | Escaneo con Trivy + allowlist de packages |
| Compatibilidad: algunos tools esperan conexión directa | Media | Medio | Proxificar las herramientas del sandbox |

## Seguridad

El sandbox corre con `network: none` en Docker. No tiene interfaz de red. Todo acceso a recursos externos se realiza mediante volúmenes montados por el sandbox-manager, que aplica políticas de allowlist y escaneo.

## Costo

Incremental: desarrollo de proxy services para npm, GitHub API, OpenRouter. Operativo: almacenamiento de caché de paquetes.

## Migración

Para sandboxes existentes: la política se aplica a nivel de configuración de Docker. Los sandboxes nuevos usan `network: none` por defecto.

## Rollback

Si el proxy del backend introduce latencia inaceptable, se puede migrar a Alternativa B (allowlist) manteniendo el backend como proxy transparente.
