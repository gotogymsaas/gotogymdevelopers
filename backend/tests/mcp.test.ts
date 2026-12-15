process.env.ALLOW_SIMULATED_COACH_DATA = 'true'; // contract tests only; the product never serves simulated data.
import request from 'supertest';
import app from '../src/app';
import * as OAuthService from '../src/services/oauth.service';
import { personalTenant } from '../src/services/identity.service';

const introspect = jest.spyOn(OAuthService, 'introspectToken');
const active = (scope: string) => introspect.mockResolvedValue({ active: true, scope, sub: 'u1', client_id: 'c1', tenant_id: 't1', organization_id: 'o1' } as never);
const rpc = (body: object, token = 'tok') => request(app).post('/mcp').set('Authorization', `Bearer ${token}`).send({ jsonrpc: '2.0', ...body });

describe('MCP server', () => {
  beforeEach(() => introspect.mockReset());

  it('exige token y anuncia los metadatos de autorización', async () => {
    const res = await request(app).post('/mcp').send({ jsonrpc: '2.0', id: 1, method: 'ping' });
    expect(res.status).toBe(401);
    expect(res.headers['www-authenticate']).toContain('/.well-known/oauth-protected-resource');
  });

  it('rechaza tokens inactivos', async () => {
    introspect.mockResolvedValue({ active: false } as never);
    expect((await rpc({ id: 1, method: 'ping' })).status).toBe(401);
  });

  describe('verificación de dominio de OpenAI', () => {
    afterEach(() => { delete process.env.OPENAI_APPS_CHALLENGE_TOKEN; });

    it('no existe mientras no se configure el token', async () => {
      delete process.env.OPENAI_APPS_CHALLENGE_TOKEN;
      expect((await request(app).get('/.well-known/openai-apps-challenge')).status).toBe(404);
    });

    it('sirve solo el token como texto plano', async () => {
      process.env.OPENAI_APPS_CHALLENGE_TOKEN = '  abcDEF123-_token.value~99  ';
      const res = await request(app).get('/.well-known/openai-apps-challenge');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/^text\/plain/);
      expect(res.text).toBe('abcDEF123-_token.value~99');
      expect(res.headers['cache-control']).toBe('no-store');
    });

    it('rechaza valores con espacios, saltos de línea o demasiado cortos', async () => {
      for (const bad of ['corto', 'con espacios dentro del token', 'linea1\nlinea2xxxx', 'x'.repeat(600)]) {
        process.env.OPENAI_APPS_CHALLENGE_TOKEN = bad;
        expect((await request(app).get('/.well-known/openai-apps-challenge')).status).toBe(404);
      }
    });
  });

  it('publica metadatos de recurso protegido', async () => {
    const res = await request(app).get('/.well-known/oauth-protected-resource');
    expect(res.body.scopes_supported).toEqual(['profile.read', 'wellbeing.read', 'organization.read']);
    expect(res.body.resource).toMatch(/\/mcp$/);
  });

  it('initialize y tools/list filtran por scope', async () => {
    active('profile.read');
    const init = await rpc({ id: 1, method: 'initialize', params: {} });
    expect(init.body.result.serverInfo.name).toBe('gotogym-developers');
    const list = await rpc({ id: 2, method: 'tools/list' });
    expect(list.body.result.tools.map((t: { name: string }) => t.name).sort()).toEqual(['get_coach_capabilities', 'get_integration_documentation']);
  });

  it('las capacidades no anuncian indicadores de empresa sin organization.read', async () => {
    active('profile.read wellbeing.read');
    const personal = await rpc({ id: 20, method: 'tools/call', params: { name: 'get_coach_capabilities', arguments: {} } });
    const textoPersonal = JSON.stringify(personal.body.result);
    expect(textoPersonal).not.toContain('aggregate_metrics');
    expect(textoPersonal).not.toContain('corporate_wellbeing_summary');
    expect(textoPersonal).toContain('quantum_coach.context.v1');

    active('profile.read organization.read');
    const empresa = await rpc({ id: 21, method: 'tools/call', params: { name: 'get_coach_capabilities', arguments: {} } });
    expect(JSON.stringify(empresa.body.result)).toContain('corporate_wellbeing_summary');
  });

  it('ejecuta herramientas permitidas y marca datos simulados', async () => {
    active('profile.read wellbeing.read analytics.read');
    const docs = await rpc({ id: 3, method: 'tools/call', params: { name: 'get_integration_documentation', arguments: { topic: 'mcp' } } });
    expect(docs.body.result.isError).toBe(false);
    const metrics = await rpc({ id: 4, method: 'tools/call', params: { name: 'get_aggregate_metrics', arguments: {} } });
    expect(metrics.body.result.structuredContent.dataSource).toBe('simulated');
  });

  it('niega herramientas sin scope', async () => {
    active('profile.read');
    const res = await rpc({ id: 5, method: 'tools/call', params: { name: 'get_aggregate_metrics', arguments: {} } });
    expect(res.status).toBe(403);
  });

  it('rechaza lotes, métodos desconocidos y GET', async () => {
    active('profile.read');
    expect((await request(app).post('/mcp').set('Authorization', 'Bearer t').send([{}])).status).toBe(400);
    expect((await rpc({ id: 6, method: 'nope' })).body.error.code).toBe(-32601);
    expect((await request(app).get('/mcp')).status).toBe(405);
  });
});

describe('contexto personal B2C', () => {
  it('genera un tenant personal sin membresía empresarial', () => {
    expect(personalTenant('ana')).toEqual({ tenantId: 'personal-ana', organizationId: 'personal-ana', membershipId: 'personal-ana' });
  });
});

describe('OpenAPI', () => {
  it('publica el documento sin autenticación y declara OAuth y MCP', async () => {
    const res = await request(app).get('/api/v1/docs/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.1.0');
    expect(Object.keys(res.body.paths)).toEqual(expect.arrayContaining(['/mcp', '/oauth/token', '/api/v1/coach-integrations/capabilities']));
    expect(res.body.components.securitySchemes.oauth2.flows.authorizationCode.scopes['wellbeing.read']).toBeDefined();
  });
});
