# Intercambio de sesión Developers a API central (implementado)

Problema: tras el login universal, Developers emitía su propio JWT, que `api.gotogym.store` (Django) no acepta. Con el intercambio, la API central entrega su propia sesión a la cuenta ya vinculada.

## Flujo
1. El backend Node de Developers valida el login de Entra (PKCE, nonce, id_token firmado con RS256).
2. Llama de servidor a servidor a `POST /api/identity/developers/session/` con cuerpo `{"issuer","oid","nonce"}` (exactamente esas tres claves).
3. Firma: `HMAC-SHA256(clave, timestamp + "." + cuerpo)` en hexadecimal, con encabezados `X-GTG-Dev-Timestamp` (segundos, ventana de 60 s) y `X-GTG-Dev-Signature`.
4. Django exige: servicio habilitado, HTTPS, emisor en la lista permitida, nonce de un solo uso (Redis) y un `ExternalIdentityLink(issuer, oid)` existente con usuario activo y sin 2FA local. Responde con el mismo formato del login de la app (`access`, `refresh`, `user`).
5. Developers guarda esa sesión: la consola y el Coach RRHH usan el token de Django.

Reglas: sin vínculo no hay sesión (nunca por correo); no crea usuarios ni cambia contraseñas o permisos; sin 2FA local; cada intercambio se registra en la telemetría de identidad.

## Configuración
Django (`appdesplegada`, desactivado por defecto):
- `DEVELOPERS_SESSION_ENABLED=true`
- `DEVELOPERS_SESSION_HMAC_KEY`: al menos 32 caracteres, desde Key Vault.
- `DEVELOPERS_SESSION_ALLOWED_ISSUERS`: el emisor de Entra, idéntico a `GOTOGYM_OIDC.ISSUER`.

Node (`api-gotogym-developers`):
- `CENTRAL_SESSION_EXCHANGE_URL=https://api.gotogym.store/api/identity/developers/session/`
- `CENTRAL_SESSION_HMAC_KEY`: la misma clave, desde Key Vault.
- `OIDC_ISSUER` debe coincidir con el emisor permitido en Django.

Con el intercambio activo, `OIDC_BINDINGS_JSON` ya no es obligatorio: la vinculación existente en la API central decide quién entra. Una persona queda vinculada la primera vez que inicia sesión en la App con su cuenta universal.
