export const INTEGRATION_DOC_TOPICS = ['overview', 'authentication', 'oauth', 'coach_api', 'mcp', 'data_status'] as const;
export type IntegrationDocTopic = (typeof INTEGRATION_DOC_TOPICS)[number];

export const INTEGRATION_DOCS: Record<IntegrationDocTopic, string> = {
  overview: [
    'GoToGym Developers es la plataforma de interoperabilidad del ecosistema GoToGym.',
    'Permite que personas y organizaciones conecten el Quantum Coach con otras aplicaciones y asistentes de IA.',
    'Contextos: personal (usuario sin empresa), empresarial (organización verificada) e integrador (aplicaciones externas).',
  ].join('\n'),
  authentication: [
    'Los usuarios ingresan con su cuenta GoToGym (Microsoft Entra External ID) o con su acceso habitual.',
    'La identidad se vincula por emisor y oid, nunca por correo. Los permisos los define GoToGym, no el proveedor de identidad.',
  ].join('\n'),
  oauth: [
    'Las aplicaciones externas usan OAuth 2.0 Authorization Code con PKCE.',
    'Endpoints: /oauth/authorize, /oauth/token, /oauth/introspect, /oauth/revoke. Claves públicas en /oauth/.well-known/jwks.json.',
    'Scopes de integración: profile.read, wellbeing.read, analytics.read. El usuario debe consentir cada uno.',
  ].join('\n'),
  coach_api: [
    'GET  /api/v1/coach-integrations/capabilities  (profile.read)',
    'POST /api/v1/coach-integrations/context        (wellbeing.read)',
    'POST /api/v1/coach-integrations/qaf/execute    (wellbeing.read)',
    'GET  /api/v1/coach-integrations/metrics/aggregate (analytics.read)',
  ].join('\n'),
  mcp: [
    'Servidor MCP (Streamable HTTP, JSON-RPC 2.0) en POST /mcp. Requiere token OAuth en el encabezado Authorization.',
    'Descubrimiento de autorización: /.well-known/oauth-protected-resource.',
    'Con token OAuth (profile.read): get_integration_documentation y get_coach_capabilities. get_coach_context y get_aggregate_metrics aún no están conectadas a datos reales, por eso no se ofrecen todavía.',
    'Con token OAuth que incluya wellbeing.read: además get_corporate_wellbeing, get_happiness_aggregate, get_adoption_metrics, get_active_breaks_report, query_quantum_coach_rrhh y get_my_coach_context (resumen por defecto; detail="full" para el detalle completo). Usan la sesión central de la persona que dio el consentimiento: solo operadores de una empresa reciben datos de su organización (agregados), el resto recibe un error de permiso.',
    'Con sesión GoToGym (MCP_ACCEPT_CENTRAL_TOKENS=true): las mismas más generate_business_report.',
  ].join('\n'),
  data_status: [
    "Data status: with a personal consent (profile.read and wellbeing.read) the MCP returns only the connected person's own Quantum Coach context through get_my_coach_context. Organization-level indicators are not offered to this kind of connection, and no sample or simulated data exists in the product.",
    'Estado de los datos: con un consentimiento personal el MCP solo entrega el contexto propio de la persona conectada (get_my_coach_context). Los indicadores de empresa no se ofrecen a este tipo de conexión y no existen datos de ejemplo en el producto.',
    'No deben usarse para decisiones sobre personas.',
  ].join('\n'),
};
