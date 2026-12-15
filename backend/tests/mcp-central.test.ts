import request from 'supertest';
import app from '../src/app';
import * as OAuthService from '../src/services/oauth.service';
import { clearCentralAccessCache } from '../src/mcp/central-session-cache';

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
    for (const tool of res.body.result.tools) {
      expect(tool.annotations).toEqual({
        readOnlyHint: !['query_quantum_coach_rrhh', 'generate_business_report'].includes(tool.name),
        destructiveHint: false,
        openWorldHint: false,
      });
    }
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

  describe('get_my_coach_context', () => {
    const personal = {
      contract: 'quantum_coach.context.v1', generated_at: '2026-12-14T10:00:00Z',
      profile: { username: 'ana', email: 'ana@example.com', full_name: 'Ana Pérez', sex: 'F', age: 34, weight: 61.5, height: 168, age_range: '30-34', weight_range: '60-64', height_range: '165-169', goal_type: 'resistencia', plan: 'premium', scores: { sleep: 7 }, daily_target_kcal_override: 2100 },
      qaf_video_context: { name: 'Ana' },
      documents: { summary: [{ doc_type: 'lab', file_name: 'examen.pdf', extracted_text: 'GLUCOSA 98 mg/dl' }], types: ['lab'], count: 1 },
      devices: { connected_providers: ['fitbit'], devices: [{ provider: 'fitbit', status: 'connected' }], fitness: { fitbit: { steps: 9000 } } },
      if_snapshot: { week_id: '2026-W50', scores: { sleep: 7 }, qualitative_interpretation: 'bien', answers: [{ value: 3 }] },
      business: { has_business_workspace: true, workspaces: [{ organization_id: 12, organization_name: 'Empresa Sabia', organization_slug: 'sabia', role: 'member', module_access: { x: 1 } }] },
    };
    const callContext = async (args: object) => {
      process.env.MCP_ACCEPT_CENTRAL_TOKENS = 'true';
      const fetchMock = jest.fn(async () => ({ ok: true, json: async () => personal }) as any);
      global.fetch = fetchMock as any;
      const res = await rpc({ id: 8, method: 'tools/call', params: { name: 'get_my_coach_context', arguments: args } });
      return { content: res.body.result.structuredContent, url: (fetchMock.mock.calls[0] as unknown as [string])[0] };
    };

    it('por defecto devuelve un resumen sin datos exactos, correo ni texto de documentos', async () => {
      const { content, url } = await callContext({});
      expect(url).toMatch(/include_text=false&sync=0$/);
      const text = JSON.stringify(content);
      for (const secret of ['ana@example.com', 'Ana Pérez', 'GLUCOSA', 'examen.pdf', '61.5', 'organization_id', 'sabia', 'qaf_video_context', 'steps']) expect(text).not.toContain(secret);
      expect(content.profile).toMatchObject({ age_range: '30-34', weight_range: '60-64', height_range: '165-169', goal_type: 'resistencia' });
      expect(content.documents).toEqual({ types: ['lab'], count: 1 });
      expect(content.business.workspaces).toEqual([{ organization_name: 'Empresa Sabia', role: 'member' }]);
      expect(content.detail).toBe('summary');
    });

    it('con detail="full" devuelve valores exactos pero nunca el texto de los documentos', async () => {
      const { content, url } = await callContext({ detail: 'full' });
      expect(url).toMatch(/include_text=false&sync=0$/);
      expect(content.profile.email).toBe('ana@example.com');
      expect(JSON.stringify(content)).not.toContain('GLUCOSA 98 mg/dl');
      expect(content.documents.summary[0].extracted_text).toBeUndefined();
      expect(JSON.stringify(content)).not.toMatch(/"(plan|organization_plan)"/);
    });

    it('trata un detail desconocido como resumen, nunca como detalle completo', async () => {
      process.env.MCP_ACCEPT_CENTRAL_TOKENS = 'true';
      global.fetch = jest.fn(async () => ({ ok: true, json: async () => personal }) as any) as any;
      const res = await rpc({ id: 9, method: 'tools/call', params: { name: 'get_my_coach_context', arguments: { detail: 'todo' } } });
      expect(res.body.result.structuredContent.detail).toBe('summary');
    });
  });

  it('las vistas de felicidad, adopción y pausas activas proyectan solo su sección de la respuesta real', async () => {
    process.env.MCP_ACCEPT_CENTRAL_TOKENS = 'true';
    const full = {
      contract: 'wellbeing_corporativo_business_summary_v1', generated_at: '2026-12-06T10:00:00Z', requested_window_days: 30,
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
    expect(url).toMatch(/\/api\/business\/wellbeing\/corporate\/summary\/\?days=30$/);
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
      // Sin datos reales, estas herramientas no se listan ni se pueden llamar.
      const list = await rpc({ id: 4, method: 'tools/list' }, 'oauth-token');
      const names = list.body.result.tools.map((t: { name: string }) => t.name);
      expect(names).not.toContain('get_aggregate_metrics');
      expect(names).not.toContain('get_coach_context');
      const res = await rpc({ id: 5, method: 'tools/call', params: { name: 'get_aggregate_metrics', arguments: {} } }, 'oauth-token');
      expect(res.status).toBe(403);
      expect(res.body.result).toBeUndefined();
    } finally {
      (process.env as Record<string, string>).NODE_ENV = previous as string;
    }
  });
});

describe('MCP con token OAuth y puente a la sesión central', () => {
  const oauthToken = { active: true, sub: 'central-oid-123', scope: 'profile.read wellbeing.read organization.read', organization_id:'org-42', client_id: 'gtg_org_42' };
  const env = { ...process.env };
  beforeEach(() => {
    clearCentralAccessCache();
    introspect.mockResolvedValue(oauthToken as never);
    process.env.CENTRAL_SESSION_EXCHANGE_URL = 'https://api.example.test/api/identity/developers/session/';
    process.env.CENTRAL_SESSION_HMAC_KEY = 'x'.repeat(40);
    Object.assign(process.env, {
      OIDC_ENABLED: 'true', OIDC_ISSUER: 'https://issuer.example.test/', OIDC_REDIRECT_URI: 'https://api.example.test/cb',
      OIDC_FRONTEND_CALLBACK: 'https://app.example.test/cb', OIDC_CLIENT_ID: 'client', OIDC_CLIENT_SECRET: 'secret',
    });
  });
  afterEach(() => { process.env = { ...env }; });

  it('lista herramientas de empresa con organización vinculada y autorización explícita', async () => {
    const res = await rpc({ id: 1, method: 'tools/list' }, 'opaque-oauth-token');
    const names = res.body.result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual(expect.arrayContaining(['get_corporate_wellbeing', 'get_happiness_aggregate', 'get_adoption_metrics', 'get_active_breaks_report']));
    expect(names).not.toContain('generate_business_report');
  });

  it('no expone herramientas de empresa con consentimiento personal',async()=>{introspect.mockResolvedValue({...oauthToken,scope:'profile.read wellbeing.read',organization_id:'personal-1'} as never);const names=(await rpc({id:1,method:'tools/list'},'opaque-oauth-token')).body.result.tools.map((t:{name:string})=>t.name);expect(names).not.toContain('get_corporate_wellbeing');expect(names).toContain('get_my_coach_context');});

  it('sin el puente configurado solo ofrece las herramientas OAuth', async () => {
    delete process.env.CENTRAL_SESSION_EXCHANGE_URL;
    const names = (await rpc({ id: 1, method: 'tools/list' }, 'opaque-oauth-token')).body.result.tools.map((t: { name: string }) => t.name);
    expect(names).not.toContain('get_corporate_wellbeing');
  });

  it('no ofrece las herramientas de empresa a un token sin wellbeing.read', async () => {
    introspect.mockResolvedValue({ ...oauthToken, scope: 'profile.read' } as never);
    const names = (await rpc({ id: 1, method: 'tools/list' }, 'opaque-oauth-token')).body.result.tools.map((t: { name: string }) => t.name);
    expect(names).not.toContain('get_corporate_wellbeing');
  });

  it('llama a la API central con la sesión de la persona, no con el token OAuth', async () => {
    const fetchMock = jest.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, access: 'central-access', refresh: 'r', user: {} }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ contract: 'c', global_wellbeing: { samples: 1 } }) });
    global.fetch = fetchMock as any;
    const res = await rpc({ id: 2, method: 'tools/call', params: { name: 'get_happiness_aggregate', arguments: { days: 30 } } }, 'opaque-oauth-token');
    expect(res.body.result.isError).toBe(false);
    const [exchangeUrl, exchangeInit] = fetchMock.mock.calls[0] as unknown as [string, any];
    expect(exchangeUrl).toMatch(/identity\/developers\/session\/$/);
    expect(JSON.parse(exchangeInit.body).oid).toBe('oid-123');
    const [, dataInit] = fetchMock.mock.calls[1] as unknown as [string, any];
    expect(dataInit.headers.Authorization).toBe('Bearer central-access');
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('org=42');
  });

  it('si la cuenta no está vinculada devuelve un error claro y no datos', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 403, json: async () => ({}) }) as any;
    const res = await rpc({ id: 3, method: 'tools/call', params: { name: 'get_corporate_wellbeing', arguments: {} } }, 'opaque-oauth-token');
    expect(res.body.result.isError).toBe(true);
    expect(res.body.result.content[0].text).toContain('identity_central_not_linked');
  });

  it('reutiliza la sesión central durante unos segundos en vez de pedir una por llamada', async () => {
    const fetchMock = jest.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, access: 'a1', refresh: 'r', user: {} }) })
      .mockResolvedValue({ ok: true, status: 200, json: async () => ({ contract: 'c' }) });
    global.fetch = fetchMock as any;
    for (const id of [4, 5]) await rpc({ id, method: 'tools/call', params: { name: 'get_active_breaks_report', arguments: {} } }, 'opaque-oauth-token');
    const exchanges = fetchMock.mock.calls.filter(call => /identity\/developers\/session/.test(String(call[0])));
    expect(exchanges).toHaveLength(1);
  });
});

describe('Cabeceras de seguridad de la API', () => {
  it('no anuncia Express y envía las cabeceras defensivas', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['strict-transport-security']).toContain('max-age=31536000');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
  });
});
