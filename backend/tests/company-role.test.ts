import * as identity from '../src/services/identity.service';
import { verifyAccessToken } from '../src/services/auth.service';

const central = { access: 'central-access', refresh: 'r', user: { email: 'ana@example.com' } };
const env = { ...process.env };
const bootstrap = (workspace: Record<string, unknown> | null, ok = true) => {
  global.fetch = jest.fn(async (url: any) => {
    if (String(url).includes('/api/identity/developers/session')) return { ok: true, status: 200, json: async () => ({ success: true, ...central }) } as Response;
    return { ok, status: ok ? 200 : 403, json: async () => ({ success: true, workspace }) } as Response;
  }) as any;
};
const run = async () => {
  const mod = identity as any;
  // finishCentral is private: exercise it through the public exchange with a stubbed ticket store.
  return mod.__finishCentralForTest ? mod.__finishCentralForTest('oid-1', central) : null;
};

describe('Rol de empresa desde la membresía central', () => {
  beforeEach(() => {
    process.env = { ...env, OIDC_ENABLED: 'true', OIDC_ISSUER: 'https://idp.example/', OIDC_BINDINGS_JSON: '[]', GOTOGYM_API_BASE_URL: 'https://api.example' };
  });
  afterEach(() => { process.env = { ...env }; });

  it('un dueño de empresa activa recibe rol company_owner ligado a su organización', async () => {
    bootstrap({ organization_id: 8, organization_status: 'trial', role: 'business_owner' });
    const out = await run();
    const user = verifyAccessToken(out.token)!;
    expect(user.role).toBe('company_owner');
    expect(user.tenant.organizationId).toBe('org-8');
    expect(out.user.id).toBe('central-oid-1');
  });

  it.each([
    ['rol de operador menor', { organization_id: 8, organization_status: 'active', role: 'hr_viewer' }],
    ['organización suspendida', { organization_id: 8, organization_status: 'suspended', role: 'business_owner' }],
    ['sin organización', { organization_status: 'active', role: 'business_owner' }],
  ])('%s: sesión personal', async (_name, workspace) => {
    bootstrap(workspace as any);
    const user = verifyAccessToken((await run()).token)!;
    expect(user.role).toBe('end_user');
  });

  it('si la API central responde error o está apagado el interruptor: sesión personal', async () => {
    bootstrap(null, false);
    expect(verifyAccessToken((await run()).token)!.role).toBe('end_user');
    bootstrap({ organization_id: 8, organization_status: 'active', role: 'business_owner' });
    process.env.CENTRAL_COMPANY_ROLES = 'false';
    expect(verifyAccessToken((await run()).token)!.role).toBe('end_user');
  });
});
