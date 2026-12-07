import { createHash, generateKeyPairSync } from 'crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app';
import * as identity from '../src/services/identity.service';
import { resetIdentityTestStore } from '../src/repositories/identity.repository';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'key1', use: 'sig', alg: 'RS256' };
const issuer = 'https://idp.example/tenant/v2.0';
const metadata = { issuer, authorization_endpoint: 'https://idp.example/authorize', token_endpoint: 'https://idp.example/token', jwks_uri: 'https://idp.example/keys' };
const verifier = 'v'.repeat(43);
const challenge = createHash('sha256').update(verifier).digest('base64url');
const oid = '11111111-2222-4333-8444-555555555555';
const CENTRAL = 'https://api.gotogym.store/api/identity/developers/session/';
const PROVISION = 'https://api.gotogym.store/api/identity/developers/session/provision/';
const sessionPayload = { success: true, access: 'acc', refresh: 'ref', user: { email: 'nuevo@example.com' } };

let claimOverrides: Record<string, unknown> = {};
let central: { exchange: number; provision: number; provisionBody?: any };

const setEnv = (provisioning: boolean) => {
  Object.assign(process.env, {
    OIDC_ENABLED: 'true', OIDC_ISSUER: issuer, OIDC_CLIENT_ID: 'developers', OIDC_CLIENT_SECRET: 'unit-test-secret',
    OIDC_REDIRECT_URI: 'https://api.example/api/v1/auth/identity/callback', OIDC_FRONTEND_CALLBACK: 'https://developers.gotogym.store/login',
    CENTRAL_SESSION_EXCHANGE_URL: CENTRAL, CENTRAL_SESSION_HMAC_KEY: 'k'.repeat(40),
  });
  if (provisioning) Object.assign(process.env, { CENTRAL_PROVISION_ENABLED: 'true', CENTRAL_TERMS_VERSION: '2026-11-14' });
  else { delete process.env.CENTRAL_PROVISION_ENABLED; delete process.env.CENTRAL_TERMS_VERSION; }
};

beforeEach(() => {
  setEnv(true);
  resetIdentityTestStore();
  claimOverrides = {};
  central = { exchange: 0, provision: 0 };
  global.fetch = jest.fn(async (url: any, init: any) => {
    const target = String(url);
    let data: any = {};
    if (target === CENTRAL) { central.exchange++; return { ok: false, status: 403, json: async () => ({ error: 'not_linked' }) } as any; }
    if (target === PROVISION) {
      central.provision++; central.provisionBody = JSON.parse(init.body);
      return { ok: true, status: 200, json: async () => sessionPayload } as any;
    }
    if (target.includes('openid-configuration')) data = metadata;
    else if (target.endsWith('/keys')) data = { keys: [jwk] };
    else {
      const claims = { sub: 'pairwise', oid, nonce: (global as any).identityTestNonce, iss: issuer, aud: 'developers', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 300, email: 'Nuevo@Example.com', email_verified: true, given_name: 'Ana', ...claimOverrides };
      data = { id_token: jwt.sign(claims, privateKey, { algorithm: 'RS256', keyid: 'key1' }) };
    }
    return { ok: true, status: 200, json: async () => data } as any;
  });
});
afterEach(() => { jest.restoreAllMocks(); for (const k of ['CENTRAL_SESSION_EXCHANGE_URL', 'CENTRAL_SESSION_HMAC_KEY', 'CENTRAL_PROVISION_ENABLED', 'CENTRAL_TERMS_VERSION']) delete process.env[k]; });

async function login() {
  const flow = await identity.begin(challenge);
  const state = new URL(flow.url).searchParams.get('state')!;
  (global as any).identityTestNonce = new URL(flow.url).searchParams.get('nonce');
  const back = await identity.complete(state, 'code', flow.browser);
  const fragment = new URLSearchParams(new URL(back).hash.slice(1));
  return { ticket: fragment.get('sso_ticket')!, profile: fragment.get('sso_profile') };
}
async function unlinked() {
  const { ticket, profile } = await login();
  const failure = await identity.exchange(ticket, verifier).then(() => null, error => error);
  expect(failure).toBeInstanceOf(identity.IdentityNotLinked);
  return { profile: profile!, provisionTicket: (failure as identity.IdentityNotLinked).provisionTicket! };
}

describe('alta de cuentas nuevas con términos aceptados', () => {
  it('un login nuevo recibe un perfil firmado y, tras el rechazo central, un ticket de alta', async () => {
    const { profile, provisionTicket } = await unlinked();
    expect(profile).toBeTruthy();
    expect(provisionTicket).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('con términos aceptados crea la cuenta central y abre la misma sesión que el intercambio', async () => {
    const { profile, provisionTicket } = await unlinked();
    const session = await identity.provision(provisionTicket, verifier, profile, true);
    expect(session.central).toEqual({ access: 'acc', refresh: 'ref', user: { email: 'nuevo@example.com' } });
    expect(central.provision).toBe(1);
    expect(central.provisionBody).toMatchObject({ issuer, oid, email: 'nuevo@example.com', email_verified: true, terms_version: '2026-11-14', given_name: 'Ana' });
  });

  it('sin aceptar los términos no se llama a la API central', async () => {
    const { profile, provisionTicket } = await unlinked();
    await expect(identity.provision(provisionTicket, verifier, profile, false)).rejects.toThrow('identity_provision_not_allowed');
    expect(central.provision).toBe(0);
  });

  it('el ticket de alta es de un solo uso y exige la prueba PKCE del mismo navegador', async () => {
    const { profile, provisionTicket } = await unlinked();
    await expect(identity.provision(provisionTicket, 'x'.repeat(43), profile, true)).rejects.toThrow();
    await identity.provision(provisionTicket, verifier, profile, true);
    await expect(identity.provision(provisionTicket, verifier, profile, true)).rejects.toThrow();
    expect(central.provision).toBe(1);
  });

  it('un perfil alterado o de otra identidad se rechaza', async () => {
    const { profile, provisionTicket } = await unlinked();
    const [payload, signature] = profile.split('.');
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload!, 'base64url').toString()), email: 'otra@example.com' })).toString('base64url') + '.' + signature;
    await expect(identity.provision(provisionTicket, verifier, forged, true)).rejects.toThrow('identity_profile');
    expect(central.provision).toBe(0);
  });

  it('el correo ya existente en la API central no se adjunta: queda el vínculo con contraseña', async () => {
    const { profile, provisionTicket } = await unlinked();
    (global.fetch as jest.Mock).mockImplementationOnce(async () => ({ ok: false, status: 409, json: async () => ({ error: 'account_exists' }) }) as any);
    await expect(identity.provision(provisionTicket, verifier, profile, true)).rejects.toThrow('identity_account_exists');
  });

  it('la ruta responde 409 con el ticket de alta y /provision acepta solo desde el origen de Developers', async () => {
    const { ticket } = await login();
    const first = await request(app).post('/api/v1/auth/identity/exchange').set('Origin', 'https://developers.gotogym.store').send({ ticket, verifier });
    expect(first.status).toBe(409);
    expect(first.body).toMatchObject({ error: 'identity_not_linked', provision: { termsVersion: '2026-11-14' } });
    const blocked = await request(app).post('/api/v1/auth/identity/provision').set('Origin', 'https://evil.example').send({ ticket: first.body.provision.ticket, verifier, profile: 'x', acceptTerms: true });
    expect(blocked.status).toBe(403);
  });

  it('apagado por defecto: sin la bandera no hay perfil, ni ticket de alta, ni alta', async () => {
    setEnv(false);
    const { ticket, profile } = await login();
    expect(profile).toBeNull();
    const failure = await identity.exchange(ticket, verifier).then(() => null, error => error);
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(identity.IdentityNotLinked);
    await expect(identity.provision('a'.repeat(43), verifier, 'x.y', true)).rejects.toThrow('identity_provision_not_allowed');
  });
});
