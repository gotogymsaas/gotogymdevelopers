import React,{useEffect} from 'react';
import { Link,useLocation } from 'react-router-dom';
import {docsReturn} from '../components/layout/DocsLink';
import logoUrl from '../assets/gotogym-logo.jpg';
import { isAuthenticated } from '../auth/rbac';

interface DocBlock { id: string; title: string; lines: string[]; }

const BLOCKS: DocBlock[] = [
  {
    id: 'overview',
    title: 'Qué puedes integrar',
    lines: [
      'Acerca el bienestar a las herramientas que las personas ya utilizan. Integra las capacidades de GoToGym en tus productos y sistemas con acceso personal o empresarial autorizado.',
      'Distingue los datos de la persona, los datos agregados de la organización y los permisos de la aplicación externa.',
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
      'Permisos (scopes): profile.read, wellbeing.read, analytics.read y otros según el cliente y su rol. La persona concede y puede retirar su autorización.',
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
      'Con OAuth: get_integration_documentation, get_coach_capabilities y, si el puente central está habilitado y autorizado, get_my_coach_context. Para herramientas corporativas de lectura se requieren permisos explícitos de organización y una organización vinculada.',
      'Con tu sesión GoToGym (si está habilitado): get_corporate_wellbeing, get_happiness_aggregate, get_adoption_metrics, get_active_breaks_report, query_quantum_coach_rrhh, generate_business_report y get_my_coach_context.',
    ],
  },
  {
    id: 'erp',
    title: 'Integración con ERP y RR. HH.',
    lines: [
      'Puedes evaluar una integración por API REST o MCP. Los conectores nativos de SAP, Odoo y otros sistemas aún no están certificados.',
      'Pasos: registra tu aplicación, obtén un token con Authorization Code y PKCE, y llama a la API con Bearer.',
      'GET /api/v1/docs/openapi.json (especificación OpenAPI 3.1)',
    ],
  },
  {
    id: 'data-status',
    title: 'Datos disponibles y límites',
    lines: [
      'get_coach_context y get_aggregate_metrics (token OAuth) aún no están conectadas a datos reales y responden DATA_SOURCE_UNAVAILABLE; para datos reales usa tu sesión GoToGym.',
      'El bienestar corporativo se consulta con el Quantum Coach RRHH y la API central, siempre con tu autorización.',
    ],
  },
];

const ENDPOINT = /^(GET|POST|PUT|PATCH|DELETE)\s+(\S+)(?:\s+(.*))?$/;

const renderLine = (line: string) => {
  const match = ENDPOINT.exec(line);
  if (!match) return <p key={line}>{line}</p>;
  const [, method, path, note] = match;
  return (
    <p key={line} className="gtg-docs-endpoint">
      <span className={`gtg-docs-method gtg-docs-method--${method.toLowerCase()}`}>{method}</span>
      <code>{path}</code>
      {note ? <span className="gtg-docs-endpoint__note">{note}</span> : null}
    </p>
  );
};

export const DocsContent: React.FC<{embedded?:boolean}> = ({embedded=false}) => {
  const location=useLocation();
  const back=docsReturn(location.state,embedded);
  const section=BLOCKS.find(b=>'#'+b.id===location.hash)?.id;
  useEffect(()=>{
    if(section){
      const target=document.getElementById(section);
      target?.scrollIntoView?.({block:'start'});
      document.getElementById(section+'-t')?.focus({preventScroll:true});
    }
  },[section]);
  return (
    <div className={`gtg-docs-shell${embedded?' gtg-docs-shell--embedded':''}`}>
      <div className="gtg-docs-toolbar">
        <Link className="gtg-docs-back" to={back} replace={embedded}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5m7 7-7-7 7-7"/></svg>
          {embedded?(back==='/dashboard'?'Volver a mi espacio':'Volver a la sección anterior'):'Volver al inicio'}
        </Link>
        {embedded&&<Link className="gtg-docs-home-link" to="/dashboard">Ir a mi espacio</Link>}
      </div>
      <aside className="gtg-docs-aside">
        <nav aria-label="Contenido de la documentación" className="gtg-docs-nav">
          <p className="gtg-docs-nav__title">En esta página</p>
          <ul>{BLOCKS.map(block=><li key={block.id}><Link to={{pathname:'/docs',hash:'#'+block.id}} state={location.state} replace aria-current={section===block.id?'location':undefined}>{block.title}</Link></li>)}</ul>
        </nav>
      </aside>
      <div className="gtg-docs-main">
        <p className="gtg-home-kicker">Integra GoToGym en tu producto</p>
        <h1 id="docs-top" tabIndex={-1}>Documentación</h1>
        <p className="gtg-docs-lead">De una idea a una integración: esta guía te acompaña desde la autenticación y los permisos hasta el uso de la API y MCP.{!embedded&&' Puedes consultarla sin iniciar sesión.'}</p>
        {BLOCKS.map(block=>(
          <section key={block.id} id={block.id} aria-labelledby={block.id+'-t'} className="gtg-docs-card">
            <h2 id={block.id+'-t'} tabIndex={-1}>{block.title}</h2>
            {block.lines.map(renderLine)}
          </section>
        ))}
        <div className="gtg-docs-footer">
          <button type="button" className="gtg-docs-back" onClick={()=>{const heading=document.getElementById('docs-top');heading?.scrollIntoView?.({block:'start'});heading?.focus({preventScroll:true});}}>Volver arriba</button>
          <Link className="gtg-docs-back" to={back} replace={embedded}>{embedded?'Volver a mi espacio de trabajo':'Volver al inicio'}</Link>
        </div>
      </div>
    </div>
  );
};

const DocsPage: React.FC = () => {
  const signedIn = isAuthenticated();
  return (
    <div className="gtg-docs">
      <header className="gtg-home-nav gtg-docs-topbar" aria-label="Navegación de la documentación">
        <Link className="gtg-home-brand" to="/" aria-label="GoToGym Developers, inicio">
          <img src={logoUrl} alt="" className="gtg-home-brand-logo" />
          <span>GoToGym <small>Developers</small></span>
        </Link>
        <nav className="gtg-home-nav-links" aria-label="Accesos">
          <Link to="/">Inicio</Link>
          <Link className="gtg-home-login" to={signedIn?'/dashboard':'/login'}>{signedIn?'Ir a mi espacio':'Iniciar sesión'}</Link>
        </nav>
      </header>
      <main><DocsContent/></main>
    </div>
  );
};
export default DocsPage;
