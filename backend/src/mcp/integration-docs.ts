export const INTEGRATION_DOC_TOPICS = ['overview', 'authentication', 'oauth', 'coach_api', 'mcp', 'data_status'] as const;
export type IntegrationDocTopic = (typeof INTEGRATION_DOC_TOPICS)[number];

export const INTEGRATION_DOCS: Record<IntegrationDocTopic, string> = {
  overview: [
    'GoToGym Developers connects the GoToGym ecosystem with other apps and AI assistants. Through the GoToGym Quantum Coach plugin a person can see, from ChatGPT, a summary of their own wellbeing context.',
    'GoToGym Developers es la plataforma de interoperabilidad del ecosistema GoToGym. Permite que una persona consulte su propio contexto de bienestar desde un asistente de IA.',
  ].join('\n'),
  authentication: [
    'You sign in with your GoToGym account (Microsoft Entra External ID) and review the permissions before connecting. GoToGym decides what each permission allows; you can withdraw access at any time from Personal > My connections.',
    'Ingresas con tu cuenta GoToGym, revisas los permisos antes de conectar y puedes retirar el acceso cuando quieras.',
  ].join('\n'),
  oauth: [
    'External apps use OAuth 2.0 Authorization Code with PKCE. Endpoints: /oauth/authorize, /oauth/token, /oauth/introspect, /oauth/revoke. Public keys: /oauth/.well-known/jwks.json. Dynamic client registration: /oauth/register.',
    'Scopes for personal connections: profile.read (basic profile) and wellbeing.read (your own authorized wellbeing information). You consent to each one.',
    'Scope for company operators: organization.read (aggregated, anonymous indicators of your own organization). It is only granted to users who are operators of an organization, it never includes individual employee data, and it is consented separately.',
  ].join('\n'),
  coach_api: [
    'GET  /api/v1/coach-integrations/capabilities  (profile.read)',
    'POST /api/v1/coach-integrations/context        (wellbeing.read)',
    'POST /api/v1/coach-integrations/qaf/execute    (wellbeing.read)',
    'GET  /api/v1/coach-integrations/metrics/aggregate (analytics.read)',
  ].join('\n'),
  mcp: [
    'MCP server (Streamable HTTP, JSON-RPC 2.0) at POST /mcp. It requires an OAuth token in the Authorization header. Authorization discovery: /.well-known/oauth-protected-resource.',
    'With profile.read: get_integration_documentation and get_coach_capabilities.',
    'With wellbeing.read (personal consent): also get_my_coach_context, which returns the connected person\'s own Quantum Coach context (a summary by default; detail="full" only when the person explicitly asks).',
    'With organization.read (company operators only): also get_corporate_wellbeing, get_happiness_aggregate, get_adoption_metrics and get_active_breaks_report. They return aggregated, anonymous indicators with a minimum group size of 5 people; individual employee data is never returned.',
    'Organization-level tools are offered only to connections that were explicitly granted organization access. They are not part of a personal consent.',
    'Servidor MCP con OAuth. Con consentimiento personal solo se entrega el contexto propio de la persona conectada.',
  ].join('\n'),
  data_status: [
    "Data status: with a personal consent (profile.read and wellbeing.read) the MCP returns only the connected person's own Quantum Coach context through get_my_coach_context. Organization-level indicators are not offered to this kind of connection, and no sample or simulated data exists in the product. Company operators who additionally grant organization.read get only aggregated, anonymous indicators of their own organization.",
    'Estado de los datos: con un consentimiento personal el MCP solo entrega el contexto propio de la persona conectada (get_my_coach_context). Los indicadores de empresa no se ofrecen a este tipo de conexión y no existen datos de ejemplo en el producto.',
    'No deben usarse para decisiones sobre personas.',
  ].join('\n'),
};
