# Activación del login universal en Developers

Estado: lista de verificación para quien administra Azure y Entra. El código ya está en main; lo que sigue es configuración. Nada de esto se puede completar solo desde el repositorio.

## 1. Entra (directorio GoToGym Universal Identity)
- [x] Registro "GoToGym Developers" creado (tipo: solo este directorio).
- [x] Asociado al flujo GoToGym-SignUpSignIn junto a App y Shop.
- [x] Plataforma Web con URI exacta: `https://api-gotogym-developers.azurewebsites.net/api/v1/auth/identity/callback`.
- [ ] Verificar que el flujo emite el claim `oid` (el backend lo exige) y, si se emite, `email_verified=true`.

## 2. Azure App Service `api-gotogym-developers`
Variables (Configuración > Variables de entorno), aplicar todas juntas para un solo reinicio:

| Variable | Valor |
|---|---|
| `OIDC_ENABLED` | `false` hasta completar la sección 5 |
| `OIDC_ISSUER` | emisor exacto del metadato de Entra External ID (`https://<tenant>.ciamlogin.com/<tenant-id>/v2.0`) |
| `OIDC_CLIENT_ID` | ID de aplicación del registro Developers |
| `OIDC_CLIENT_SECRET` | referencia a Key Vault, nunca el valor |
| `OIDC_REDIRECT_URI` | la URI de callback de arriba |
| `OIDC_FRONTEND_CALLBACK` | `https://developers.gotogym.store/login` |
| `OIDC_DATABASE_URL` | cadena PostgreSQL (desde Key Vault) |
| `OIDC_BINDINGS_JSON` | vinculaciones autorizadas (sección 4) |
| `JWT_SECRET` | secreto largo y aleatorio (desde Key Vault) |
| `CORS_ORIGINS` | `https://developers.gotogym.store` |
| `MCP_PUBLIC_BASE_URL` | origen público HTTPS del backend, sin ruta |
| `OAUTH_ISSUER` | origen público HTTPS del backend, sin ruta (por defecto apunta al frontend y los metadatos OAuth quedarían mal) |
| `OAUTH_CONSENT_URL` | `https://developers.gotogym.store/authorize` (página de consentimiento) |
| `GTG_DATA_FILE` | `/home/data/gotogym-developers-store.json` para que aplicaciones, consentimientos y claves OAuth persistan entre reinicios |
| `MCP_ACCEPT_CENTRAL_TOKENS` | `true` solo si se quiere que clientes MCP usen la sesión GoToGym (bienestar real, coach e informes); por defecto `false` |
| `ALLOW_SIMULATED_COACH_DATA` | no definir: los datos simulados no existen en el producto |
| `CENTRAL_SESSION_EXCHANGE_URL` | `https://api.gotogym.store/api/identity/developers/session/` |
| `CENTRAL_SESSION_HMAC_KEY` | clave compartida de 32+ caracteres, desde Key Vault |

Actualizar el entorno de ejecución a Node 22 LTS (Node 20 está en desuso). El Dockerfile ya usa Node 22.

## 3. Key Vault: `OIDC_CLIENT_SECRET` en `AccessToKeyVaultDenied`
El rol "Key Vault Secrets User" a nivel de secreto es correcto. Si persiste el error:
1. Confirmar que la asignación apunta al ID de objeto de la identidad del App Service (Identidad > Asignado por el sistema > Activado).
2. Esperar la propagación RBAC (hasta 10 minutos) y reiniciar el App Service.
3. Revisar Redes del Key Vault: si el acceso público está restringido, permitir "servicios de confianza de Microsoft" o la salida del App Service.
4. Forzar la actualización de referencias con el comando de Cloud Shell del diagnóstico de Azure.
5. Verificar el estado en `config/configreferences/appsettings/OIDC_CLIENT_SECRET` hasta ver `Resolved`.

## 4. Vinculaciones (`OIDC_BINDINGS_JSON`)
La identidad se vincula por `issuer` + `oid`, nunca por correo, y cada usuario debe estar aprovisionado de forma explícita. Persona sin empresa (B2C), sin membresía ficticia:

```json
[{"issuer":"<OIDC_ISSUER>","oid":"<oid de Entra>","active":true,"contextType":"personal",
  "user":{"id":"usr-123","email":"ana@example.com","role":"end_user",
  "scopes":["profile:read:self","coach_context:read:self"],"permissions":["profile:read:self","coach_context:read:self"],"tokenType":"user"}}]
```

Con `contextType: "personal"` el backend crea el contexto `personal-<id>`. Empresa: incluir `tenant` con `organizationId` y `membershipId` reales. Con el intercambio de sesión central activo (ver `DJANGO_TOKEN_EXCHANGE_CONTRACT.md`) estas vinculaciones dejan de ser obligatorias: decide el vínculo de la API central.

## 5. Activación
1. Definir en GitHub la variable de Actions `VITE_IDENTITY_API_URL` (origen del backend, sin ruta) y desplegar el frontend (PR #9).
2. Desplegar el backend actual (el último despliegue anterior es del 21 de abril).
3. `GET /api/v1/auth/identity/status` debe devolver `ready: true` con `OIDC_ENABLED=true` en un entorno de prueba.
4. Probar con una cuenta vinculada: ingreso, conservación de datos y salida.
5. Solo entonces `OIDC_ENABLED=true` en producción. Rollback: volver a `false`.

## 6. Pendiente de otros equipos
- Rotar el secreto de cliente de Entra si su valor llegó a mostrarse en pantalla o capturas.
- API central: activar `DEVELOPERS_SESSION_ENABLED`, definir la clave HMAC y el emisor permitido, y desplegar la rama `feat/developers-session-exchange` de `appdesplegada`.

## 7. Conexión de clientes MCP (ChatGPT, Claude y similares)
- El servidor anuncia `/.well-known/oauth-authorization-server` con `registration_endpoint` (`POST /oauth/register`, RFC 7591). Los clientes se registran solos como clientes públicos con PKCE; solo pueden pedir `profile.read` y `wellbeing.read`.
- `GET /oauth/authorize` desde un navegador redirige a `OAUTH_CONSENT_URL`; la persona inicia sesión, ve los permisos y autoriza o cancela. Al volver, el cliente canjea el código en `/oauth/token`.
- Limitación conocida: el almacén OAuth es un archivo JSON local (una sola instancia del App Service). Para varias instancias o alta disponibilidad hay que migrarlo a PostgreSQL.
- Probado localmente de punta a punta: registro, consentimiento en el navegador, código, token y herramientas MCP.

## Alta automática de cuentas nuevas (opcional, apagada por defecto)

Permite que una identidad universal nueva cree su cuenta central desde Developers, después de aceptar los términos en pantalla. Requiere ambos lados:

| Dónde | Variable | Valor |
|---|---|---|
| API de Developers | `CENTRAL_PROVISION_ENABLED` | `true` |
| API de Developers | `CENTRAL_TERMS_VERSION` | igual a `OIDC_TERMS_VERSION` de la API central (hoy `2026-11-14`) |
| API de Developers | `CENTRAL_TERMS_URL` (opcional) | PDF de términos vigente |
| API central | `DEVELOPERS_SESSION_PROVISION_ENABLED` | `true` (PR appdesplegada#949) |

Reglas: la versión de términos debe coincidir o no se crea nada; un correo que ya tiene cuenta nunca se adjunta (la persona usa "Vincular mi cuenta" con su contraseña de siempre); el perfil viaja firmado y de corta duración, y el ticket de alta es de un solo uso. Con las variables apagadas el comportamiento es el anterior (mensaje guiado para vincular).

## Rol de empresa desde la membresía central

Al iniciar sesión, si la cuenta central es business_owner o business_admin de una organización activa (o en prueba), la sesión de Developers recibe el rol company_owner ligado a esa organización (consulta a /api/business/bootstrap/ con la propia sesión central de la persona). Cualquier error o dato faltante deja la sesión personal. Interruptor: CENTRAL_COMPANY_ROLES=false lo apaga. Los bindings explícitos (OIDC_BINDINGS_JSON) siguen ganando.
