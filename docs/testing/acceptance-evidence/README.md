# Acceptance Evidence — InverAI v0.5.0

## Criterio 1: Cliente crea solicitud con texto, audio, imagen y documento
- **Estado**: PENDIENTE
- **Evidencia**: Módulos conversations, messages, attachments implementados. Tests unitarios existen. E2E no ejecutado.

## Criterio 2: Requerimiento editable generado
- **Estado**: PENDIENTE
- **Evidencia**: Módulos requirements, ai implementados. Tests en test/ai/ai-orchestrator.spec.ts. Sin evidencia E2E grabada.

## Criterio 3: Usuario autorizado aprueba requerimiento y asigna repositorio
- **Estado**: PENDIENTE
- **Evidencia**: Flujo implementado (requirements → repositories). Sin captura de pantalla/video del flujo completo.

## Criterio 4: Agente crea rama, realiza cambio, abre PR sin tocar main
- **Estado**: PENDIENTE
- **Evidencia**: Tests en test/github/controlled-flow.spec.ts. Sin ejecución real contra GitHub documentada.

## Criterio 5: Agente genera estructura inicial de proyecto desde cero
- **Estado**: PENDIENTE
- **Evidencia**: Módulo scaffolding implementado. Sin evidencia de ejecución real.

## Criterio 6: PR incluye descripción, archivos, pruebas y advertencias
- **Estado**: PENDIENTE
- **Evidencia**: PullRequest model + template en github-adapter. Sin screenshot de PR real.

## Criterio 7: Reglas de GitHub bloquean merge sin aprobación/checks
- **Estado**: PENDIENTE
- **Evidencia**: Branch protection documentada en ADR-0008. Sin evidencia de configuración en repo piloto real.

## Criterio 8: Acciones relevantes en auditoría
- **Estado**: PENDIENTE
- **Evidencia**: AuditEvent model + AuditModule implementados. Sin query de auditoría verificada.

## Criterio 9: Proveedor/modelo cambiable por configuración
- **Estado**: PENDIENTE
- **Evidencia**: ModelProviderPort + adaptadores implementados. Sin evidencia de cambio en caliente documentada.

---

**Nota**: Todos los criterios tienen implementación de código, pero la evidencia de aceptación (screenshots, videos, logs de ejecución real) no ha sido recolectada. Se requiere ejecutar el flujo completo en un entorno de staging con repositorios piloto para capturar esta evidencia.
