import request from 'supertest';
import app from '../src/app';

const oid = '11111111-2222-4333-8444-555555555555';
const origin = 'https://developers.gotogym.store';

beforeEach(() => {
  Object.assign(process.env, {
    OIDC_ENABLED: 'true', OIDC_ISSUER: 'https://idp.example/tenant/v2.0', OIDC_CLIENT_ID: 'developers', OIDC_CLIENT_SECRET: 'unit-test-secret',
    OIDC_REDIRECT_URI: 'https://api.example/api/v1/auth/identity/callback', OIDC_FRONTEND_CALLBACK: origin + '/login',
    CENTRAL_SESSION_EXCHANGE_URL: 'https://api.gotogym.store/api/identity/developers/session/', CENTRAL_SESSION_HMAC_KEY: 'k'.repeat(40),
    CENTRAL_COMPANY_ROLES: 'false',
  });
});
afterEach(() => { delete process.env.CENTRAL_SESSION_EXCHANGE_URL; delete process.env.CENTRAL_SESSION_HMAC_KEY; delete process.env.CENTRAL_COMPANY_ROLES; });

const post = (from = origin) => request(app).post('/api/v1/auth/identity/password-session').set('Origin', from).set('Authorization', 'Bearer aaa.bbb.ccc');
const central = (status: number, body: unknown = {}) => {
  const mock = jest.fn(async () => ({ ok: status === 200, status, json: async () => body }) as any);
  global.fetch = mock;
  return mock;
};

describe('sesión de Developers para acceso con contraseña', () => {
  it('emite un token que la API de Developers acepta', async () => {
    const fetchMock = central(200, { success: true, oid, email: 'a@b.c' });
    const response = await post();
    expect(response.status).toBe(200);
    expect((fetchMock.mock.calls[0] as any)[0]).toBe('https://api.gotogym.store/api/identity/developers/session/link/');
    expect((fetchMock.mock.calls[0] as any)[1].headers.Authorization).toBe('Bearer aaa.bbb.ccc');
    expect(response.body.data.user.id).toBe(`central-${oid}`);
    expect(response.body.data.central).toBeUndefined();
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${response.body.data.token}`);
    expect(me.status).toBe(200);
  });

  it('no abre sesión sin vínculo ni con un token rechazado', async () => {
    central(403);
    expect((await post()).status).toBe(409);
    central(401);
    expect((await post()).status).toBe(401);
  });

  it('solo atiende al origen del portal', async () => {
    const fetchMock = central(200, { success: true, oid });
    expect((await post('https://evil.example')).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
