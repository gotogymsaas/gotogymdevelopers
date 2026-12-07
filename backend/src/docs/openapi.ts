type Op = { summary: string; tag: string; security?: 'oauth' | 'session' | 'none'; scopes?: string[]; body?: Record<string, unknown>; method?: 'get' | 'post' };

const ok = { description: 'Respuesta correcta' };
const errors = { '401': { description: 'Token ausente o inválido' }, '403': { description: 'Sin permiso o sin consentimiento' }, '503': { description: 'Fuente de datos no conectada a información real' } };

const operation = (op: Op) => ({
  tags: [op.tag],
  summary: op.summary,
  security: op.security === 'oauth' ? [{ oauth2: op.scopes ?? [] }] : op.security === 'session' ? [{ bearerAuth: [] }] : [],
  ...(op.body ? { requestBody: { required: true, content: { 'application/json': { schema: op.body } } } } : {}),
  responses: { '200': ok, ...(op.security === 'none' ? {} : errors) },
});

const path = (op: Op) => ({ [op.method ?? 'get']: operation(op) });

export const openApiDocument = (serverUrl: string) => ({
  openapi: '3.1.0',
  info: {
    title: 'GoToGym Developers API',
    version: '1.0.0',
    description: 'Integración de personas, empresas y sistemas (ERP, RR. HH., agentes de IA) con el Quantum Coach. Los endpoints de contexto y métricas agregadas por token OAuth aún no están conectados a datos reales y responden 503 DATA_SOURCE_UNAVAILABLE; los datos reales se consultan con la sesión GoToGym vía MCP.',
  },
  servers: [{ url: serverUrl }],
  tags: [{ name: 'Identidad' }, { name: 'OAuth' }, { name: 'Quantum Coach' }, { name: 'MCP' }],
  paths: {
    '/health': path({ summary: 'Estado del servicio', tag: 'Identidad', security: 'none' }),
    '/api/v1/auth/identity/status': path({ summary: 'Disponibilidad del acceso universal', tag: 'Identidad', security: 'none' }),
    '/api/v1/auth/identity/start': path({ summary: 'Inicia el acceso universal (redirige a Microsoft Entra)', tag: 'Identidad', security: 'none' }),
    '/api/v1/auth/identity/exchange': path({ summary: 'Canjea el ticket por la sesión', tag: 'Identidad', security: 'none', method: 'post', body: { type: 'object', required: ['ticket', 'verifier'], properties: { ticket: { type: 'string' }, verifier: { type: 'string' } } } }),
    '/oauth/authorize': path({ summary: 'Autorización OAuth 2.0 (Authorization Code con PKCE)', tag: 'OAuth', security: 'session' }),
    '/oauth/register': path({ summary: 'Registro dinámico de clientes públicos (RFC 7591)', tag: 'OAuth', security: 'none', method: 'post', body: { type: 'object', required: ['redirect_uris'], properties: { client_name: { type: 'string' }, redirect_uris: { type: 'array', items: { type: 'string' } }, scope: { type: 'string' }, token_endpoint_auth_method: { const: 'none' } } } }),
    '/.well-known/oauth-authorization-server': path({ summary: 'Metadatos del servidor de autorización (RFC 8414)', tag: 'OAuth', security: 'none' }),
    '/oauth/token': path({ summary: 'Emite tokens de acceso', tag: 'OAuth', security: 'none', method: 'post' }),
    '/oauth/introspect': path({ summary: 'Introspección de tokens', tag: 'OAuth', security: 'none', method: 'post' }),
    '/oauth/revoke': path({ summary: 'Revoca un token', tag: 'OAuth', security: 'none', method: 'post' }),
    '/oauth/.well-known/jwks.json': path({ summary: 'Claves públicas', tag: 'OAuth', security: 'none' }),
    '/api/v1/coach-integrations/capabilities': path({ summary: 'Capacidades del Quantum Coach', tag: 'Quantum Coach', security: 'oauth', scopes: ['profile.read'] }),
    '/api/v1/coach-integrations/context': path({ summary: 'Contexto autorizado (aún sin datos reales: 503 DATA_SOURCE_UNAVAILABLE)', tag: 'Quantum Coach', security: 'oauth', scopes: ['wellbeing.read'], method: 'post', body: { type: 'object', properties: { includeDocuments: { type: 'boolean' } } } }),
    '/api/v1/coach-integrations/qaf/execute': path({ summary: 'Ejecuta una experiencia QAF', tag: 'Quantum Coach', security: 'oauth', scopes: ['wellbeing.read'], method: 'post', body: { type: 'object' } }),
    '/api/v1/coach-integrations/metrics/aggregate': path({ summary: 'Métricas agregadas (aún sin datos reales: 503 DATA_SOURCE_UNAVAILABLE)', tag: 'Quantum Coach', security: 'oauth', scopes: ['analytics.read'] }),
    '/api/v1/business/wellbeing/corporate': path({ summary: 'Bienestar corporativo real de la organización', tag: 'Quantum Coach', security: 'session' }),
    '/.well-known/oauth-protected-resource': path({ summary: 'Metadatos del recurso protegido (MCP)', tag: 'MCP', security: 'none' }),
    '/mcp': path({ summary: 'Servidor MCP (Streamable HTTP, JSON-RPC 2.0)', tag: 'MCP', security: 'oauth', scopes: ['profile.read'], method: 'post', body: { type: 'object', required: ['jsonrpc', 'method'], properties: { jsonrpc: { const: '2.0' }, id: {}, method: { type: 'string' }, params: { type: 'object' } } } }),
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      oauth2: {
        type: 'oauth2',
        flows: { authorizationCode: { authorizationUrl: `${serverUrl}/oauth/authorize`, tokenUrl: `${serverUrl}/oauth/token`, scopes: { 'profile.read': 'Perfil y capacidades', 'wellbeing.read': 'Contexto de bienestar autorizado', 'analytics.read': 'Métricas agregadas' } } },
      },
    },
  },
});
