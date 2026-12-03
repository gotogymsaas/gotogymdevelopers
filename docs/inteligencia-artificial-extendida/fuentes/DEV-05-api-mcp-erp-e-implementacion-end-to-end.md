# DEV-05 — API, MCP y ERP: implementación end to end de inteligencia extendida

Contratos, catálogo de herramientas, seguridad y plan de validación

03 diciembre 2026 | Manuscrito de diseño, no revisado por pares.

## 1. Resumen y arquitectura de interoperabilidad

H1: un catálogo de capacidades y adaptadores REST/MCP sobre las mismas políticas de acceso reduce divergencia y permite extender el Coach sin replicar datos. Método: inspección de rutas y servicios, revisión de especificaciones oficiales, propuesta de arquitectura y pruebas de conformidad. No se encontró servidor MCP operativo en el árbol Developers auditado; no se certifica ninguna integración externa.

Developers expone rutas /api/v1/coach-integrations/capabilities, /context, /qaf/execute y /metrics/aggregate. El orquestador actual contiene valores sintéticos; la sincronización del marketplace también es simulada. Hay OAuth, consentimientos y persistencia JSON para partes del proveedor. El bienestar corporativo consulta Appdesplegada mediante su endpoint real; la sesión y autorización productiva requieren pruebas. Separar sandbox con credenciales y fuente distintas.

Arquitectura objetivo: cliente ERP -> REST versionada; host IA -> cliente MCP -> servidor MCP; usuario -> portal Developers. Las tres superficies utilizan un Policy Enforcement Point, catálogo de capacidades y broker a Appdesplegada. La fuente sigue siendo autoridad sobre datos y permisos. PostgreSQL para grants, clientes, auditoría y tokens cuando corresponda; no confundir con las tablas ya existentes para tickets OIDC.

La revisión MCP 2026-07-28 sirve de base objetivo: JSON-RPC 2.0, descubrimiento server/discover, peticiones autocontenidas y Streamable HTTP. Mantener una matriz de compatibilidad explícita con hosts que usen 2025-11-25 (initialize, tools/list y tools/call); no mezclar contratos de versiones. Usar SDK compatible y fijar versión mediante pruebas de conformidad.

## 2. Catálogo, OAuth y contratos

Herramientas personales propuestas: personal_get_wellbeing, personal_get_training_summary, personal_get_nutrition_summary, personal_query_coach. Recursos: documentación pública y guías. Herramientas Business: business_get_wellbeing, business_get_adoption, business_get_active_breaks, business_query_coach, business_generate_report. Cada una registra schema de entrada y salida, scopes separados personal.* y business.*, fuente, sensibilidad, versión y política de cuota. Solo exponer capacidades verificadas.

REST piloto: GET /v2/personal/wellbeing y GET /v2/business/wellbeing?days=30, POST /v2/business/coach/turn. Rutas nuevas propuestas, no endpoints productivos. organization_id se resuelve desde contexto autorizado, o se valida explícitamente si se solicita. Respuestas contienen contract_version, source, as_of, sample_size cuando aplica, data_status y trace_id. El esquema OpenAPI documenta 401, 403, 429, 503 y valores ausentes.

MCP protegido: recurso remoto con OAuth 2.1 según revisión seleccionada; publicar protected resource metadata RFC 9728 y discovery de servidor de autorización; challenge 401 con resource_metadata y scopes; clientes públicos PKCE S256, redirect exacto y resource RFC 8707. Pre-registro inicial y compatibilidad con Client ID Metadata Documents según especificación; no exigir secreto a clientes públicos. Validar issuer, audiencia, expiración, contexto y consentimiento. No pasar token MCP a Django; emitir credencial interna separada.

ERP: primera prueba con sistema simulado que lee agregados por periodo. Para conexión desatendida, definir identidad de aplicación, contrato empresarial y autorización específica; no usar credenciales personales persistentes. Un webhook o sincronización futura requiere firma, idempotencia y política de reintentos. No afirmar compatibilidad con SAP/Odoo antes de pruebas.

## 3. Implementación, controles y operaciones

Fase A: inventario de API, retirar mocks de producción, unificar autorización personal/Business, persistencia transaccional de grants y revocaciones. Fase B: catálogo OpenAPI y una consulta personal/corporativa real. Fase C: adaptador MCP remoto sobre el mismo registro, discovery, listado y llamada a herramientas, challenge OAuth y consentimiento. Fase D: piloto ERP y cliente MCP compatibles, métricas y runbook. Fase E: reportes y conectores adicionales si la evidencia comercial lo justifica.

Cambios propuestos: backend/src/capabilities/registry.ts; policies/authorization.ts; adapters/appdesplegada.ts; api/routes/v2.ts; mcp/server.ts; oauth/resource-metadata.ts; storage/migrations; frontend/pages/ConnectionsPage.tsx y DocumentationPage.tsx. Reutilizar auth, oauth, consent y audit existentes, auditando que scopes no se expandan cruzando dominios. Actualizar tests y CI. No crear infraestructura adicional sin inventario de Azure y aprobación de costo.

Modelo: P = I * A * S * G * C * F, con cada factor booleano (identidad, audiencia, scope, grant vigente, contexto y permiso en fuente). Si cualquiera vale 0, P=0. En Business añadir cohorte válida para detalle sensible. Pruebas unitarias exhaustivas sobre seis factores: 64 combinaciones, solo una permite el acceso. Es una propiedad lógica del modelo, no evidencia de seguridad del servicio.

Amenazas: token passthrough, confused deputy, registro malicioso, SSRF en metadata, prompt injection, enumeración por consultas repetidas, fuga por logs y caché. Aplicar allowlist/validación URL, límites y saneamiento, separación por contexto, revocación y auditoría sin PII. Datos sensibles: mínimo necesario y consentimiento o base aplicable revisada jurídicamente. MVP de solo lectura; acciones irreversibles excluidas.

## 4. Pruebas end to end y bibliografía

Pipeline: lint y typecheck -> unitarios de políticas -> integración con DB real y fuentes sintéticas -> contratos OpenAPI/MCP -> pruebas de navegador -> staging con dos identidades y dos empresas -> canario con datos autorizados -> revisión y activación. Validar que el B2C sin empresa conecta, consulta y revoca; operador B2B consulta agregado y genera reporte; ERP simulado realiza una lectura; host MCP compatible descubre y llama; token incorrecto, scope ausente y org ajena fallan. Probar revocación durante sesión y descarga protegida.

Gates: ninguna respuesta sintética en modo real; evidencia y fecha visibles; cero cruces en pruebas; revocación efectiva en la siguiente consulta; límites de cuota y timeout verificados; compatibilidad de versión MCP documentada; rollback por flag y recuperación de datos. Publicar estado de cada capacidad: disponible, piloto, simulada o no disponible. Medir p95, tasa de errores, costo por operación y porcentaje de consultas verificables.

Referencias: MCP Specification 2026-07-28, modelcontextprotocol.io/specification/2026-07-28; Authorization, /basic/authorization; revisión 2025-11-25 para compatibilidad. RFC 9700 (2025), RFC 8707, RFC 9728, rfc-editor.org. OpenAPI Specification, spec.openapis.org/oas/ (fijar versión compatible). NIST AI RMF 1.0 (2023). Ley 1581/2012, arts. 5-6 y 9. Developers backend/src/coach-integrations/routes/coach-integrations.routes.ts y services/coach-context-orchestrator.service.ts; docs/INTEGRACIONES_ESCENARIO_REAL_2026-06-27.md. Limitación: no se ejecutó implementación, integración con ERP real ni auditoría de seguridad productiva.
