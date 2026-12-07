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
    expect(names).toEqual(expect.arrayContaining(['get_happiness_aggregate', 'get_adoption_metrics', 'get_active_breaks_report', 'get_corporate_wellbeing', 'query_quantum_coach_rrhh', 'generate_business_report', 'get_my_coach_context', 'get_integration_documentation']));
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

  it('las vistas de felicidad, adopción y pausas activas proyectan solo su sección de la respuesta real', async () => {
    process.env.MCP_ACCEPT_CENTRAL_TOKENS = 'true';
    const full = {
      contract: 'wellbeing_corporativo_business_v1', generated_at: '2026-12-06T10:00:00Z', requested_window_days: 30,
      workspace: { organization_name: 'Empresa Sabia' }, sharing_policy: { aggregate_only: true, minimum_cohort_size: 5 },
      global_wellbeing: { samples: 40 }, if_variable_aggregate: { dimensions: ['sueño'] },
      experience_intelligence: { total_events: 10 }, active_breaks_corporate: { coverage: { members_total: 12 } },
      risk_map: { secret: 'no debe salir' },
    };
    const fetchMock = jest.fn(async () => ({ ok: true, json: async () => full }) as any);
    global.fetch = fetchMock as any;
    const call = async (name: string) => (await rpc({ id: 7, method: 'tools/call', params: { name, arguments: { days: 30 } } })).body.result.structuredContent;
    const happiness = await call('get_happiness_aggregate');
    expect(Object.keys(happiness).sort()).toEqual(['contract', 'generated_at', 'global_wellbeing', 'if_variable_aggregate', 'requested_window_days', 'sharing_policy', 'workspace']);
    const adoption = await call('get_adoption_metrics');
    expect(adoption.experience_intelligence).toEqual({ total_events: 10 });
    expect(adoption.active_breaks_corporate).toBeUndefined();
    const breaks = await call('get_active_breaks_report');
    expect(breaks.active_breaks_corporate).toEqual({ coverage: { members_total: 12 } });
    for (const result of [happiness, adoption, breaks]) expect(result.risk_map).toBeUndefined();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, any];
    expect(url).toMatch(/\/api\/business\/wellbeing\/corporate\/\?days=30$/);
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
