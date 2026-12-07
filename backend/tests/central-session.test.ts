import { createHmac } from 'crypto';
import * as identity from '../src/services/identity.service';

const issuer = 'https://idp.example/tenant/v2.0';
const key = 'k'.repeat(40);
const oid = '11111111-2222-4333-8444-555555555555';

beforeEach(() => {
  Object.assign(process.env, {
    OIDC_ENABLED: 'true', OIDC_ISSUER: issuer, OIDC_CLIENT_ID: 'developers', OIDC_CLIENT_SECRET: 'unit-test-secret',
    OIDC_REDIRECT_URI: 'https://api.example/api/v1/auth/identity/callback', OIDC_FRONTEND_CALLBACK: 'https://developers.gotogym.store/login',
    CENTRAL_SESSION_EXCHANGE_URL: 'https://api.gotogym.store/api/identity/developers/session/', CENTRAL_SESSION_HMAC_KEY: key,
  });
});
afterEach(() => { delete process.env.CENTRAL_SESSION_EXCHANGE_URL; delete process.env.CENTRAL_SESSION_HMAC_KEY; });

describe('intercambio de sesión central', () => {
  it('firma la solicitud con HMAC y devuelve la sesión central', async () => {
    let captured: any;
    global.fetch = jest.fn(async (url: any, init: any) => {
      captured = { url, init };
      return { ok: true, json: async () => ({ success: true, access: 'acc', refresh: 'ref', user: { email: 'a@b.c' } }) } as any;
    });
    const session = await identity.centralSession(oid);
    expect(session).toEqual({ access: 'acc', refresh: 'ref', user: { email: 'a@b.c' } });
    const { 'X-GTG-Dev-Timestamp': stamp, 'X-GTG-Dev-Signature': signature } = captured.init.headers;
    expect(signature).toBe(createHmac('sha256', key).update(`${stamp}.${captured.init.body}`).digest('hex'));
    const sent = JSON.parse(captured.init.body);
    expect(Object.keys(sent).sort()).toEqual(['issuer', 'nonce', 'oid']);
    expect(sent.issuer).toBe(issuer);
    expect(captured.init.redirect).toBe('error');
  });

  it('falla cerrado cuando la cuenta no está vinculada', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, status: 403, json: async () => ({}) }) as any);
    await expect(identity.centralSession(oid)).rejects.toThrow('identity_central_not_linked');
  });

  it('un fallo del servidor central no se confunde con cuenta sin vincular', async () => {
    for (const status of [401, 500, 503]) {
      global.fetch = jest.fn(async () => ({ ok: false, status, json: async () => ({}) }) as any);
      await expect(identity.centralSession(oid)).rejects.toThrow('identity_central_unavailable');
    }
  });

  it('rechaza respuestas sin tokens', async () => {
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ success: true }) }) as any);
    await expect(identity.centralSession(oid)).rejects.toThrow('identity_central_invalid');
  });

  it('solo se habilita con URL y clave de al menos 32 caracteres', () => {
    expect(identity.centralEnabled()).toBe(true);
    process.env.CENTRAL_SESSION_HMAC_KEY = 'corta';
    expect(identity.centralEnabled()).toBe(false);
  });
});
