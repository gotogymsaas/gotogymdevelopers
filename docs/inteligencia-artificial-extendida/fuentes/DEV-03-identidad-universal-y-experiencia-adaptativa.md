# DEV-03 — Identidad universal y experiencia adaptativa multicontexto

Microsoft Entra, autenticación B2C/B2B, UX y autorización verificable

03 diciembre 2026 | Manuscrito de diseño, no revisado por pares.

## 1. Resumen y diagnóstico reproducible

H1: separar identidad, contexto y autorización permite una experiencia única sin otorgar privilegios empresariales a usuarios personales. Método: inspección del flujo de login, rutas y servicios de Developers, contraste con documentación Microsoft y evidencias visuales de la interfaz. El tenant de Entra existe según las capturas; no se ha inspeccionado su configuración privada.

En Developers, Login.tsx solo muestra Continuar con GoToGym cuando identityAvailable devuelve true. frontend/auth/identity.ts exige VITE_IDENTITY_API_URL, distinta de api.gotogym.store. frontend/.env.production declara únicamente VITE_API_URL; el workflow de build no inyecta explícitamente el origen de identidad. Esto explica plausiblemente la ausencia del botón, pero requiere inspección del bundle y del endpoint real para confirmación productiva.

El backend identity.service.ts usa OIDC, PostgreSQL para flujos y tickets, y OIDC_BINDINGS_JSON para aprovisionar un sujeto issuer+oid explícitamente. auth.service.ts requiere organización y membresía incluso para el usuario personal. AppRouter.tsx restringe integraciones y aplicaciones a gym/admin; por otro lado los scopes OAuth incluyen end_user. La inconsistencia es real en código.

El token de Developers es local y firmado para su propio consumo; el frontend y el proxy corporativo envían credenciales a Django. No se ha confirmado aceptación del token OIDC local por Django. Nunca resolverlo compartiendo secretos o deshabilitando validación de audiencia. Mantener el login legacy durante el canario.

## 2. Modelo de identidad y autorización

Identidad I=(issuer, oid) verificada por Entra; la asociación con un usuario interno es una operación del servidor, no del navegador ni una coincidencia de email. Contexto C es PERSONAL(subject) o BUSINESS(subject, org, membership). Una identidad puede tener cero o varias membresías. Integración es una capacidad adicional, no un tercer dominio de datos. El espacio PERSONAL no requiere organizationId ficticio.

Política formal: Permit(I,C,T,R) = verified(I) AND linked(I) AND scope(T,R) AND audience(T,R) AND context_match(C,R) AND grant_current(C,R). Para BUSINESS se añade active_membership(I,org) AND role_permission AND cohort_policy. Para PERSONAL se exige resource.subject=subject. Denegar por defecto en ausencia de evidencia; validar de nuevo en la fuente. Los claims de rol no sustituyen la membresía canónica.

Persistencia propuesta: external_identity(issuer,oid,user_id), membership(user_id,org_id,role,status), grant(subject,context,client,scope,version,expires,revoked_at), session(subject,context,epoch,expiry). Restricción única issuer+oid; migraciones aditivas; vinculación de cuenta existente mediante prueba de posesión autenticada o flujo aprobado. JIT para nuevas cuentas personales solo si la política de registro y las pruebas de vinculación lo permiten. No sobrescribir perfiles ni planes.

UX: documentación pública; login universal preferente y alternativa legacy temporal; selector Personal/Organización tras login; nombre verificado del operador; Mis conexiones, Mis permisos, Coach, documentación y estado. En Business, indicadores y Coach RRHH. Si no hay datos, mostrar ausencia y fecha, no ejemplos disfrazados.

## 3. Implementación técnica y despliegue

P0 preflight: inventariar backend Node, DNS, TLS, CORS exacto y disponibilidad PostgreSQL; verificar registro independiente Developers en Entra, callback /api/v1/auth/identity/callback, user flow común y issuer exacto de discovery. Configurar credenciales por identidad administrada y Key Vault. No copiar secreto de Shop o App. Definir VITE_IDENTITY_API_URL en build, recompilar y verificar /api/v1/auth/identity/status. El botón solo se habilita con ready/enabled y un canario real.

Cambios Developers: backend/src/services/identity.service.ts y auth.service.ts: sustituir lista estática como fuente definitiva por consulta de identidad y membresías autorizadas, admitiendo PERSONAL sin organización; actualizar tipos, repositorios y JWT/validadores; frontend/auth/identity.ts, rbac.ts y AppRouter.tsx: roles por contexto, rutas de conexiones personales, nombre y selector. No otorgar permisos por fallback de frontend.

Puente Django: usar un token de acceso con audiencia específica emitido por un broker confiable, o una aserción interna de corta duración con issuer, subject, audience, context, exp, jti y validación/replay en Appdesplegada. El backend resuelve identidad y membresía antes de consultar datos. No reenviar un ID token, ni un token destinado al MCP, como credencial Django.

Secuencia: staging -> migraciones -> backend fuente -> backend consumidor -> frontend -> usuario canario -> dos usuarios y dos empresas -> activación gradual. Monitorear 401/403, callback fallido y latencia. Rollback: apagar flags de nueva ruta, preservar usuarios, migraciones, consentimientos y sesiones legacy válidas.

## 4. Pruebas, aceptación y referencias

Matriz mínima: usuario personal sin organización entra; usuario con dos empresas cambia contexto sin mezclar historial; usuario sin membresía recibe 403; miembro revocado pierde acceso; token de audiencia incorrecta o expirado se rechaza; callback repetido no emite sesión; correo coincidente con oid distinto no vincula; logout y cambio de cuenta limpian contexto; misma cuenta conserva planes y datos en App y Shop. Ejecutar pruebas negativas también contra la API, no solo UI.

Métrica: tasa de login = sesiones válidas / intentos elegibles; cobertura de migración = cuentas vinculadas y verificadas / cuentas elegibles; latencia p95 desde inicio hasta sesión disponible. Gates sugeridos: 100% de escenarios canario críticos, cero acceso cruzado en pruebas, evidencia de rollback y ausencia de regresión legacy. No inferir seguridad completa de los resultados.

Experimento de diseño: comparar una política basada solo en rol global con política por sujeto/contexto/membresía. Casos: personal propio (permitir), personal ajeno (denegar), Business propio activo (permitir), Business ajeno (denegar), membresía revocada (denegar). La política contextual especifica el resultado esperado; no se ejecutó contra producción.

Referencias: Microsoft Learn, External ID / customers / how-to-user-flow-add-application; concept-planning-your-solution. RFC 9700, OAuth 2.0 Security BCP, 2025: rfc-editor.org/rfc/rfc9700.html. RFC 8707, Resource Indicators. Developers docs/identity/DEPLOYMENT_IDENTITY.md y VALIDATION.md; frontend/auth/identity.ts; backend/src/services/identity.service.ts; AppRouter.tsx. Prime docs/identity/PRIME_PRODUCCION_RUNBOOK_2026_11_05.md. Limitación: no hay sesión Entra real verificada en esta investigación.
