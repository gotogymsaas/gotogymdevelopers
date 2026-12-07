# Integración con ERP y sistemas de RR. HH.

Hoy los ERP (SAP, Odoo, Oracle, sistemas de nómina) se integran por **API REST** o **MCP**. No hay conectores nativos certificados todavía. Especificación completa: `GET /api/v1/docs/openapi.json`.

## 1. Registrar la aplicación
En Developers > Mis Aplicaciones se crea la aplicación (Client ID y secreto) con los scopes `profile.read`, `wellbeing.read` y `analytics.read` que necesite. Cada persona u organización debe consentir; puede revocar en Consentimientos.

## 2. Obtener un token (Authorization Code con PKCE)
Si tu cliente es un asistente de IA que soporta registro dinámico (RFC 7591), basta con apuntar a `/.well-known/oauth-authorization-server`: se registra solo y la persona autoriza en una pantalla de consentimiento. Para un ERP, registra la aplicación manualmente.

1. Redirige al usuario a `/oauth/authorize` con `code_challenge` (S256) y `state`.
2. Canjea el código en `POST /oauth/token` con `code_verifier`.
3. Usa `Authorization: Bearer <access_token>` en las llamadas.

## 3. Ejemplos
```bash
curl -s https://api-gotogym-developers.azurewebsites.net/api/v1/coach-integrations/capabilities \
  -H "Authorization: Bearer $TOKEN"
```

```python
import requests
BASE = "https://api-gotogym-developers.azurewebsites.net"
r = requests.get(f"{BASE}/api/v1/coach-integrations/metrics/aggregate",
                 params={"period": "30d"}, headers={"Authorization": f"Bearer {TOKEN}"}, timeout=30)
r.raise_for_status()
print(r.json())
```

Las métricas agregadas y el contexto del coach de terceros devuelven `dataSource: "simulated"` y están **apagados en producción** (503 `DATA_SOURCE_UNAVAILABLE`) hasta conectarse a datos reales. Para bienestar corporativo real use el MCP con sesión GoToGym o la API central.

## 4. MCP
`POST /mcp` (JSON-RPC 2.0). Con token OAuth: `get_integration_documentation` y `get_coach_capabilities` (`get_coach_context` y `get_aggregate_metrics` existen pero aún no están conectadas a datos reales y responden `DATA_SOURCE_UNAVAILABLE`). Con una sesión GoToGym (si el administrador activa `MCP_ACCEPT_CENTRAL_TOKENS=true`): `get_corporate_wellbeing`, `get_happiness_aggregate`, `get_adoption_metrics`, `get_active_breaks_report`, `query_quantum_coach_rrhh`, `generate_business_report` y `get_my_coach_context`. La API central autoriza cada llamada según la membresía y el rol.

```bash
curl -s -X POST $BASE/mcp -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## 5. Buenas prácticas
Reintentos con retroceso exponencial, tiempo de espera de 30 s, no almacenar tokens en registros, usar solo datos agregados para decisiones de equipo y respetar la revocación de consentimientos.

## Prueba de un cliente externo

`scripts/external-client-demo.mjs` recorre lo que hace un integrador (ERP o agente de IA) contra Developers: descubrimiento OAuth (RFC 8414), registro dinámico opcional (RFC 7591), el desafío 401 del servidor MCP sin credenciales y, con `--token`, `initialize`, `tools/list` y una llamada de documentación por MCP. No escribe nada salvo con `--register`, que crea un cliente OAuth de prueba.

```bash
node scripts/external-client-demo.mjs --base https://api-gotogym-developers.azurewebsites.net
node scripts/external-client-demo.mjs --base https://api-gotogym-developers.azurewebsites.net --token <token>
```
