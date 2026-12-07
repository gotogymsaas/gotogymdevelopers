import React from 'react';
import { Link } from 'react-router-dom';

interface DocBlock { id: string; title: string; lines: string[]; }

const BLOCKS: DocBlock[] = [
  {
    id: 'overview',
    title: 'Qué es GoToGym Developers',
    lines: [
      'Es la plataforma de interoperabilidad del ecosistema GoToGym, para personas y para organizaciones.',
      'Contextos: personal (sin empresa), empresarial (organización verificada) e integrador (aplicaciones externas).',
    ],
  },
  {
    id: 'authentication',
    title: 'Acceso e identidad',
    lines: [
      'Ingresa con tu cuenta GoToGym (Microsoft Entra External ID) o con tu acceso habitual.',
      'La identidad se vincula por emisor y oid, nunca por correo. Los permisos los define GoToGym.',
    ],
  },
  {
    id: 'oauth',
    title: 'OAuth 2.0 para aplicaciones externas',
    lines: [
      'Authorization Code con PKCE. Endpoints: /oauth/authorize, /oauth/token, /oauth/introspect, /oauth/revoke.',
      'Scopes: profile.read, wellbeing.read, analytics.read. Cada persona debe consentir y puede revocar.',
      'Asistentes de IA: registro dinámico en POST /oauth/register y metadatos en /.well-known/oauth-authorization-server.',
    ],
  },
  {
    id: 'coach-api',
    title: 'API del Quantum Coach',
    lines: [
      'GET /api/v1/coach-integrations/capabilities (profile.read)',
      'POST /api/v1/coach-integrations/context (wellbeing.read)',
      'POST /api/v1/coach-integrations/qaf/execute (wellbeing.read)',
      'GET /api/v1/coach-integrations/metrics/aggregate (analytics.read)',
    ],
  },
  {
    id: 'mcp',
    title: 'Servidor MCP',
    lines: [
      'POST /mcp (Streamable HTTP, JSON-RPC 2.0) con token OAuth en Authorization.',
      'Descubrimiento: /.well-known/oauth-protected-resource.',
      'Con token OAuth: get_integration_documentation y get_coach_capabilities (get_coach_context y get_aggregate_metrics aún sin datos reales).',
      'Con tu sesión GoToGym (si está habilitado): get_corporate_wellbeing, get_happiness_aggregate, get_adoption_metrics, get_active_breaks_report, query_quantum_coach_rrhh, generate_business_report y get_my_coach_context.',
    ],
  },
  {
    id: 'erp',
    title: 'Integración con ERP y RR. HH.',
    lines: [
      'Hoy se integra por API REST o MCP; los conectores nativos (SAP, Odoo, otros) están pendientes.',
      'Pasos: registra tu aplicación, obtén un token con Authorization Code y PKCE, y llama a la API con Bearer.',
      'GET /api/v1/docs/openapi.json (especificación OpenAPI 3.1)',
    ],
  },
  {
    id: 'data-status',
    title: 'Estado de los datos',
    lines: [
      'get_coach_context y get_aggregate_metrics (token OAuth) aún no están conectadas a datos reales y responden DATA_SOURCE_UNAVAILABLE; para datos reales usa tu sesión GoToGym.',
      'El bienestar corporativo se consulta con el Quantum Coach RRHH y la API central, siempre con tu autorización.',
    ],
  },
];

const DocsPage: React.FC = () => (
  <div style={{ background: '#070d0d', minHeight: '100vh' }}>
  <main style={{ maxWidth: '860px', margin: '0 auto', padding: '40px 20px', color: '#f1f1f1' }}>
    <p><Link to="/" style={{ color: '#00d6cb' }}>← GoToGym Developers</Link></p>
    <h1>Documentación</h1>
    <p style={{ color: '#b8b8b8' }}>Pública: no necesitas iniciar sesión para consultarla.</p>
    <nav aria-label="Contenido">
      <ul>{BLOCKS.map(block => <li key={block.id}><a href={`#${block.id}`} style={{ color: '#e3c269' }}>{block.title}</a></li>)}</ul>
    </nav>
    {BLOCKS.map(block => (
      <section key={block.id} id={block.id} aria-labelledby={`${block.id}-t`}>
        <h2 id={`${block.id}-t`}>{block.title}</h2>
        {block.lines.map(line => <p key={line} style={{ fontFamily: line.startsWith('GET') || line.startsWith('POST') ? 'monospace' : 'inherit' }}>{line}</p>)}
      </section>
    ))}
  </main>
  </div>
);

export default DocsPage;
