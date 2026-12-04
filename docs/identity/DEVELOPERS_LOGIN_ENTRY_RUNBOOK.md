# Developers: acceso universal visible y activación controlada

2026-12-03. Registro Entra Developers y asociación al flujo compartido confirmados por operador. App Service y Static Web App existentes localizados en Azure. No se presupone dominio ni configuración privada.

- La portada dirige a /login. El botón universal se presenta visible pero deshabilitado hasta que /api/v1/auth/identity/status devuelve enabled=true. El acceso habitual sigue operativo.
- En GitHub Settings > Secrets and variables > Actions > Variables definir VITE_IDENTITY_API_URL con el origen HTTPS real y verificado del backend Node (sin ruta). No introducir secretos ni cambiar VITE_API_URL.
- Registrar en Entra, plataforma Web, el callback exacto ORIGEN_NODE/api/v1/auth/identity/callback. No registrar una URL hipotética. Mantener OIDC_FRONTEND_CALLBACK=https://developers.gotogym.store/login.
- Seguir DEPLOYMENT_IDENTITY.md para credenciales en Key Vault, PostgreSQL, configuración y pruebas aisladas. Mantener OIDC_ENABLED=false en producción hasta verificar canario, vinculación y acceso a APIs Django; un status positivo no garantiza compatibilidad de sesión.
- Activación global posterior requiere pruebas de conservación de datos, B2C sin membresía artificial y B2B con organización validada. No relajar audiencia de tokens ni compartir secretos.
- Rollback: desactivar OIDC_ENABLED y/o retirar variable de build y reconstruir; mantener acceso habitual y registros de usuarios.

Este cambio prepara la interfaz y el build, no activa el proveedor ni modifica Azure.
