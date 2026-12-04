# DEV-04 — Quantum Coach RRHH: transferencia del aprendizaje de Shop

Puente de inteligencia contextual, experiencia conversacional y reportes

03 diciembre 2026 | Manuscrito de diseño, no revisado por pares.

## 1. Resumen y evidencia de transferencia

H1: reutilizar el runtime Business de Appdesplegada a través de un puente autenticado produce respuestas equivalentes a las de la App para el mismo usuario, empresa y evidencia, sin duplicar agentes. H2: un contrato versionado y degradación controlada reducen errores y cruces de contexto. Método: análisis de arquitectura comparativa de Shop, Developers y Appdesplegada; se propone validación mediante pruebas pareadas, no se reportan resultados productivos.

Shop aporta una experiencia concreta. Prime #64 y Appdesplegada #884 se citan en COGNITIVE_COMMERCE_BRIDGE_RUNBOOK (14 nov 2026): contrato v2, identidad vinculada en ambas aplicaciones, consentimientos explícitos, estado de personalización y pruebas de revocación/cambio de usuario. coach_client.py implementa cliente con timeout, circuito, respuestas de error tipificadas y endpoints separados de visión/voz. El runbook distingue CI, despliegue y prueba real. No se asume que todos los casos estén operativos hoy.

Transferible a Developers: identificación estable, autenticación de servicio, permisos en fuente, contrato versionado, procedencia, separación de conversaciones, estados claros, rollback por flags. No transferible automáticamente: scopes de comercio, datos de medidas, memoria de ventas, secreto de servicio o rol vendedor. El Coach RRHH requiere dominio BUSINESS explícito.

Appdesplegada documenta AsistenteRRHH.html, business_rrhh_v1, roles PERSONAL/BUSINESS/ADMIN, memoria por organización y recursos de equipo, bienestar y reportes. El estudio del 10 sep 2026 advierte posibles brechas del runtime; deben revalidarse en código actual. El objetivo es reutilizar las capacidades autorizadas, no crear un asistente nuevo.

## 2. Arquitectura de puente y experiencia

Flujo: usuario autenticado -> Developers BFF -> decisión de contexto -> puente autenticado -> Appdesplegada / runtime Business -> catálogo de evidencia -> Quantum Coach RRHH -> respuesta estructurada -> interfaz. El BFF no invoca una URL arbitraria elegida por el usuario. La fuente revalida el sujeto, membresía, roles y permisos. Los datos corporativos se consultan en servidor, no se copian masivamente al prompt.

Contrato nuevo propuesto business_coach_turn_v1: request_id, conversation_id, actor_subject (derivado en servidor), context=BUSINESS, organization_id validado, message, requested_capability, locale. Aserción de servicio de corta vigencia con aud, exp, jti y versión; no enviar tokens en URL. Respuesta: answer, evidence_refs, generated_at, organization_id, partial, warnings, report_handle opcional, trace_id. Errores 401 sesión, 403 permiso, 429 cuota, 503 fuente. No mostrar detalles internos al cliente.

Experiencia: replicar patrones de App y Shop, no el personaje comercial. Inicio con preguntas sugeridas de bienestar, adopción, pausas activas y reportes. Conversación persistente por (subject, context, org, conversation); cambio de contexto rota epoch y descarta caché incompatible. Estado de fuente y datos insuficientes explícitos. El usuario puede volver a su espacio personal sin heredar la conversación de empresa.

Privacidad: consultas agregadas, umbral de cohorte definido por fuente, supresión de detalles y protección contra reidentificación mediante consultas repetidas. No acceso a conversaciones privadas, respuestas individuales IF o salud de empleados. Los casos laborales, envío, nómina y modificaciones quedan fuera del piloto. No usar bienestar para decisiones automatizadas de contratación, despido o rendimiento.

## 3. Diseño técnico de implementación

Developers: crear frontend/pages/QuantumCoachPage.tsx, components/coach/CoachShell.tsx y hooks/useCoachConversation.ts; adaptar AppRouter y sidebar por permisos y contexto. Backend: agregar routes/coach-turn.routes.ts, services/coach-bridge.service.ts, policy/context-authorizer.ts, clients/appdesplegada-client.ts. Los nombres son propuestos; reutilizar módulos existentes tras inventario. Incorporar flags por organización y modo de solo lectura.

Appdesplegada: localizar runtime canónico y su función de autorización; exponer un adaptador interno versionado si no existe contrato compatible. Resolver actor por identidad estable, consultar membresía en cada turno y fijar AIRole.BUSINESS. Reutilizar providers existentes: /api/business/team/overview/, /analytics/, /active_breaks/ y /api/business/wellbeing/corporate/. Generar reportes mediante capacidad autorizada existente; si no está disponible, devolver informe estructurado sin prometer PDF.

Pseudocódigo: session = authenticate(request); ctx = resolve_context(session, requested_org); require_permission(ctx,'coach.business.read'); proof = issue_audience_bound_assertion(ctx); result = coach.turn(proof,message,conversation); verify_result_context(result,ctx); return redact_and_audit(result). En App: verify proof, consume jti atomically, lookup actor, check active membership, resolve runtime Business, fetch permitted evidence, reason and return.

Presupuesto de latencia propuesto: p95 identidad/autorización 400 ms, evidencia 1500 ms, razonamiento hasta 8000 ms, transporte 600 ms; medir fases, no sumar percentiles como garantía. Paralelizar fuentes independientes con límites; evitar reintentos de operaciones no idempotentes; circuito por dependencia. Reportes largos usan estado/handle con autorización en descarga. Fallback: respuesta parcial con fuente ausente, nunca cifras simuladas.

## 4. Experimento y referencias

Comparación pareada: 30 preguntas sintéticas, 10 de bienestar, 10 de adopción/pausas, 10 de reportes y límites. Ejecutar en App y Developers con misma organización, ventana y fuente congelada. Evaluar exactitud numérica, congruencia de contexto, cobertura de evidencia, utilidad por dos revisores y p50/p95 de latencia. No exigir igualdad textual; exigir igualdad de hechos y permisos. Registrar discrepancias y versión. Criterio inicial: 100% de hechos numéricos coincidentes en conjunto de prueba, cero fuga, respuesta explícita a evidencia ausente.

Pruebas negativas: dos usuarios y dos empresas; org ajena; membresía revocada; replay jti; firma/audiencia incorrecta; cambio de cuenta en misma pestaña; timeout y 429; petición de informe individual; intento de acceder al ámbito ADMIN; instrucción maliciosa dentro de un documento; descarga de reporte por usuario ajeno. Prueba funcional: reporte agregado con fuente, periodo, muestra y fecha. Rollback por flag, sin borrar memoria o cuentas.

Referencias internas: Prime, docs/identity/COGNITIVE_COMMERCE_BRIDGE_RUNBOOK.md; COMMERCE_OMNICHANNEL_V2_FOUNDATION.md; gotogym/vendedor/coach_client.py (main dac4e38). Appdesplegada, docs/architecture/QUANTUM_COACH_RRHH_BUSINESS_KNOWLEDGE_RESOURCE_ADMINISTRATION_PLAN_2026-09-10.md; backend/api/urls.py. Developers docs/COACH_CONTEXT_BUSINESS_ENDPOINT_MAP.md. Externas: RFC 9700; NIST AI RMF 1.0; Colombia Ley 1581/2012. Limitación: arquitectura y protocolo propuestos, no una implementación ejecutada ni un estudio de eficacia del Coach.
