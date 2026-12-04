import request from 'supertest';
import app from '../src/app';
import * as OAuthService from '../src/services/oauth.service';

const introspect = jest.spyOn(OAuthService, 'introspectToken');
const jwtLike = 'aaa.bbb.ccc';
const rpc = (body: object, token = jwtLike) => request(app).post('/mcp').set('Authorization', `Bearer ${token}`).send({ jsonrpc: '2.0', ...body });

describe('MCP con sesión GoToGym', () => {
  beforeEach(() => { introspect.mockResolvedValue({ active: false } as never); delete process.env.MCP_ACCEPT_CENTRAL_TOKENS; });
  afterAll(() => { delete process.env.MCP_ACCEPT_CENTRAL_TOKENS; });

  it('rechaza sesiones GoToGym mientras no se habiliten', async () => {
    expect((await rpc({ id: 1, method: 'tools/list' })).status).toBe(401);
  });

  it('lista las herramientas de datos reales cuando está habilitado', async () => {
    process.env.MCP_ACCEPT_CENTRAL_TOKENS = 'true';
    const res = await rpc({ id: 2, method: 'tools/list' });
    const names = res.body.result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual(expect.arrayContaining(['get_corporate_wellbeing', 'query_quantum_coach_rrhh', 'generate_business_report', 'get_my_coach_context', 'get_integration_documentation']));
    expect(names).not.toContain('get_aggregate_metrics');
  });

  it('reenvía la consulta a la API central con el token del usuario', async () => {
    process.env.MCP_ACCEPT_CENTRAL_TOKENS = 'true';
    const fetchMock = jest.fn(async () => ({ ok: true, json: async () => ({ output: 'resumen', session_id: 9 }) }) as any);
    global.fetch = fetchMock as any;
    const res = await rpc({ id: 3, method: 'tools/call', params: { name: 'query_quantum_coach_rrhh', arguments: { message: 'hola' } } });
    expect(res.body.result.isError).toBe(false);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, any];
    expect(url).toMatch(/\/api\/agents\/business\/message\/$/);
    expect(init.headers.Authorization).toBe(`Bearer ${jwtLike}`);
  });

  it('traduce un 403 de la API central a un error de herramienta', async () => {
    process.env.MCP_ACCEPT_CENTRAL_TOKENS = 'true';
    global.fetch = jest.fn(async () => ({ ok: false, status: 403 }) as any) as any;
    const res = await rpc({ id: 4, method: 'tools/call', params: { name: 'get_corporate_wellbeing', arguments: { days: 30 } } });
    expect(res.body.result.isError).toBe(true);
    expect(res.body.result.content[0].text).toContain('permiso');
  });

  it('los datos simulados quedan apagados en producción', async () => {
    const previous = process.env.NODE_ENV;
    introspect.mockResolvedValue({ active: true, scope: 'wellbeing.read analytics.read', sub: 'u', tenant_id: 't', organization_id: 'o', client_id: 'c' } as never);
    (process.env as Record<string, string>).NODE_ENV = 'production';
    try {
      const res = await rpc({ id: 5, method: 'tools/call', params: { name: 'get_aggregate_metrics', arguments: {} } }, 'oauth-token');
      expect(res.body.result.isError).toBe(true);
      expect(res.body.result.content[0].text).toContain('no está conectada');
    } finally {
      (process.env as Record<string, string>).NODE_ENV = previous as string;
    }
  });
});
