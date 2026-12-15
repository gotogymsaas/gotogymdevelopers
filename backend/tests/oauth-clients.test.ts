import request from 'supertest';
import app from '../src/app';
import { resetDynamicRegistrationLimits } from '../src/services/dynamic-client.service';
import { personalUser } from '../src/services/identity.service';
import { issueIdentitySession } from '../src/services/auth.service';

const registration = { client_name: 'ChatGPT', redirect_uris: ['https://chatgpt.com/connector/oauth/callback'], scope: 'profile.read wellbeing.read', token_endpoint_auth_method: 'none' };

beforeEach(() => resetDynamicRegistrationLimits());

describe('registro dinámico (RFC 7591) y metadatos', () => {
  it('anuncia el endpoint de registro en ambos documentos de metadatos', async () => {
    for (const path of ['/.well-known/oauth-authorization-server', '/.well-known/openid-configuration']) {
      const res = await request(app).get(path);
      expect(res.body.registration_endpoint).toMatch(/\/oauth\/register$/);
      expect(res.body.code_challenge_methods_supported).toEqual(['S256']);
    }
  });

  it('registra un cliente público y no emite secreto', async () => {
    const res = await request(app).post('/oauth/register').send(registration);
    expect(res.status).toBe(201);
    expect(res.body.client_id).toMatch(/^gtg_dyn_/);
    expect(res.body.client_secret).toBeUndefined();
    expect(res.body.token_endpoint_auth_method).toBe('none');
  });

  it('rechaza redirecciones inseguras, secretos y scopes no permitidos', async () => {
    const bad = (body: object) => request(app).post('/oauth/register').send({ ...registration, ...body });
    expect((await bad({ redirect_uris: ['http://evil.example/cb'] })).body.error).toBe('invalid_redirect_uri');
    expect((await bad({ redirect_uris: ['https://x.example/cb#frag'] })).status).toBe(400);
    expect((await bad({ token_endpoint_auth_method: 'client_secret_post' })).body.error).toBe('invalid_client_metadata');
    expect((await bad({ scope: 'profile.read inventado.read' })).body.error).toBe('invalid_client_metadata');
    expect((await request(app).post('/oauth/register').send({})).status).toBe(400);
  });

  it('un host que pide todos los scopes anunciados (Codex) se registra con solo los que puede tener', async () => {
    const res = await request(app).post('/oauth/register').send({ ...registration, scope: 'openid profile.read wellbeing.read metrics.read analytics.read organization.read devices.read documents.read' });
    expect(res.status).toBe(201);
    expect(res.body.scope).toBe('profile.read wellbeing.read organization.read');
    const only = await request(app).post('/oauth/register').send({ ...registration, scope: 'analytics.read' });
    expect(only.status).toBe(201);
    expect(only.body.scope).toBe('profile.read');
  });

  it('un host que se registra sin pedir scopes (ChatGPT) recibe los que el servidor anuncia, no solo profile.read', async () => {
    const res = await request(app).post('/oauth/register').send(registration);
    expect(res.status).toBe(201);
    expect(res.body.scope).toBe('profile.read wellbeing.read');
    // Un registro que pide explícitamente menos sigue recibiendo solo eso.
    const explicit = await request(app).post('/oauth/register').send({ ...registration, scope: 'profile.read' });
    expect(explicit.body.scope).toBe('profile.read');
  });

  it('el recurso protegido solo anuncia los scopes que un cliente dinámico puede obtener', async () => {
    const res = await request(app).get('/.well-known/oauth-protected-resource');
    expect(res.body.scopes_supported).toEqual(expect.arrayContaining(['profile.read', 'wellbeing.read']));
    expect(res.body.scopes_supported).not.toContain('analytics.read');
  });

  it('acepta loopback para clientes locales y limita el ritmo de registros', async () => {
    expect((await request(app).post('/oauth/register').send({ ...registration, redirect_uris: ['http://127.0.0.1:8123/cb'] })).status).toBe(201);
    let last = 0;
    for (let i = 0; i < 25; i += 1) last = (await request(app).post('/oauth/register').send(registration)).status;
    expect(last).toBe(429);
  });
});

describe('flujo del navegador', () => {
  it('redirige la navegación sin cabecera a la página de consentimiento conservando la consulta', async () => {
    const res = await request(app).get('/oauth/authorize?client_id=abc&state=xyz&code_challenge=c');
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/^https:\/\/developers\.gotogym\.store\/authorize\?/);
    expect(res.headers.location).toContain('client_id=abc');
    expect(res.headers.location).toContain('state=xyz');
  });

  it('con cabecera pero sin sesión válida responde 401 y no redirige', async () => {
    const res = await request(app).get('/oauth/authorize?client_id=abc').set('Authorization', 'Bearer invalido');
    expect(res.status).toBe(401);
  });
});

describe('sesión personal para cuentas centrales', () => {
  it('solo tiene permisos propios y contexto personal', () => {
    const user = personalUser('11111111-2222-4333-8444-555555555555', 'ana@empresa.co');
    const session = issueIdentitySession(user);
    expect(session.role).toBe('end_user');
    expect(session.user.scopes.every(scope => scope.endsWith(':self'))).toBe(true);
    expect(session.user.tenant.organizationId).toBe(user.tenant.organizationId);
    expect(session.user.tenant.organizationId.startsWith('personal-')).toBe(true);
  });

  it('no concede acceso a otra organización', () => {
    const { tenant } = personalUser('abc');
    expect(tenant.organizationId).not.toBe('org-1');
  });
});

describe('flujo completo: registro, consentimiento, token y MCP', () => {
  it('un cliente MCP registrado obtiene un token y usa las herramientas permitidas', async () => {
    const verifier = 'v'.repeat(64);
    const challenge = require('crypto').createHash('sha256').update(verifier).digest('base64url');
    const redirect = 'https://chatgpt.com/connector/oauth/callback';
    const client = (await request(app).post('/oauth/register').send({ client_name: 'Prueba', redirect_uris: [redirect], scope: 'profile.read wellbeing.read' })).body;
    const session = issueIdentitySession(personalUser('11111111-2222-4333-8444-555555555555', 'ana@empresa.co'));
    const bearer = { Authorization: `Bearer ${session.token}` };
    const query = new URLSearchParams({ client_id: client.client_id, redirect_uri: redirect, scope: 'profile.read wellbeing.read', code_challenge: challenge, code_challenge_method: 'S256', state: 'st' });

    const first = await request(app).get(`/oauth/authorize?${query}`).set(bearer);
    expect(first.status).toBe(200);
    expect(first.body.data.consentRequired).toBe(true);

    const approved = await request(app).post(`/api/v1/consents/${first.body.data.consentId}/authorize`).set(bearer).send({});
    expect(approved.status).toBeLessThan(300);

    const second = await request(app).get(`/oauth/authorize?${query}`).set(bearer);
    expect(second.body.data.redirectUrl).toContain('code=');
    expect(second.body.data.redirectUrl).toContain('state=st');
    const code = new URL(second.body.data.redirectUrl).searchParams.get('code');

    const tokens = await request(app).post('/oauth/token').send({ grant_type: 'authorization_code', client_id: client.client_id, code, redirect_uri: redirect, code_verifier: verifier });
    expect(tokens.status).toBe(200);
    expect(tokens.body.access_token).toBeTruthy();

    const reuse = await request(app).post('/oauth/token').send({ grant_type: 'authorization_code', client_id: client.client_id, code, redirect_uri: redirect, code_verifier: verifier });
    expect(reuse.status).toBeGreaterThanOrEqual(400);

    const list = await request(app).post('/mcp').set('Authorization', `Bearer ${tokens.body.access_token}`).send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    const names = list.body.result.tools.map((tool: { name: string }) => tool.name);
    expect(names).toEqual(expect.arrayContaining(['get_integration_documentation', 'get_coach_capabilities']));
    // Las herramientas que solo sirven datos simulados no se ofrecen a los clientes (ChatGPT, Codex, Claude).
    expect(names).not.toContain('get_coach_context');
    expect(names).not.toContain('get_aggregate_metrics');
  });

  it('un cliente de otro registro no puede usar una redirección distinta', async () => {
    const client = (await request(app).post('/oauth/register').send({ redirect_uris: ['https://app.example/cb'] })).body;
    const session = issueIdentitySession(personalUser('abc', 'a@b.co'));
    const res = await request(app).get(`/oauth/authorize?${new URLSearchParams({ client_id: client.client_id, redirect_uri: 'https://evil.example/cb', scope: 'profile.read', code_challenge: 'c'.repeat(43), code_challenge_method: 'S256' })}`).set('Authorization', `Bearer ${session.token}`);
    expect(res.status).toBe(400);
  });
});

describe('host que pide todos los scopes anunciados (Codex)', () => {
  it('se autoriza con los scopes que el cliente tiene y el token los refleja', async () => {
    const verifier = 'w'.repeat(64);
    const challenge = require('crypto').createHash('sha256').update(verifier).digest('base64url');
    const redirect = 'http://127.0.0.1:50934/callback/abc';
    const all = 'openid profile.read wellbeing.read metrics.read analytics.read organization.read devices.read documents.read';
    const client = (await request(app).post('/oauth/register').send({ client_name: 'Codex', redirect_uris: [redirect], scope: all })).body;
    expect(client.scope).toBe('profile.read wellbeing.read organization.read');
    const session = issueIdentitySession(personalUser('22222222-3333-4444-8555-666666666666', 'ana@empresa.co'));
    const bearer = { Authorization: `Bearer ${session.token}` };
    const query = new URLSearchParams({ client_id: client.client_id, redirect_uri: redirect, scope: all, code_challenge: challenge, code_challenge_method: 'S256', state: 'st' });
    const first = await request(app).get(`/oauth/authorize?${query}`).set(bearer);
    expect(first.status).toBe(200);
    expect(first.body.data.consentRequired).toBe(true);
    await request(app).post(`/api/v1/consents/${first.body.data.consentId}/authorize`).set(bearer).send({});
    const second = await request(app).get(`/oauth/authorize?${query}`).set(bearer);
    const code = new URL(second.body.data.redirectUrl).searchParams.get('code');
    const tokens = await request(app).post('/oauth/token').send({ grant_type: 'authorization_code', client_id: client.client_id, code, redirect_uri: redirect, code_verifier: verifier });
    expect(tokens.status).toBe(200);
    expect(tokens.body.scope).toBe('profile.read wellbeing.read');
  });

  it('un operador de empresa recibe también organization.read; una persona sin empresa, no, y sin error', async () => {
    const redirect = 'https://chatgpt.com/connector/oauth/callback';
    const all = 'openid profile.read wellbeing.read organization.read';
    const client = (await request(app).post('/oauth/register').send({ client_name: 'ChatGPT', redirect_uris: [redirect], scope: all })).body;
    const grant = async (user: ReturnType<typeof personalUser>, tag: string) => {
      const verifier = tag.repeat(64).slice(0, 64);
      const challenge = require('crypto').createHash('sha256').update(verifier).digest('base64url');
      const bearer = { Authorization: `Bearer ${issueIdentitySession(user).token}` };
      const query = new URLSearchParams({ client_id: client.client_id, redirect_uri: redirect, scope: all, code_challenge: challenge, code_challenge_method: 'S256', state: 'st' });
      const first = await request(app).get(`/oauth/authorize?${query}`).set(bearer);
      expect(first.status).toBe(200);
      await request(app).post(`/api/v1/consents/${first.body.data.consentId}/authorize`).set(bearer).send({});
      const second = await request(app).get(`/oauth/authorize?${query}`).set(bearer);
      const code = new URL(second.body.data.redirectUrl).searchParams.get('code');
      const tokens = await request(app).post('/oauth/token').send({ grant_type: 'authorization_code', client_id: client.client_id, code, redirect_uri: redirect, code_verifier: verifier });
      expect(tokens.status).toBe(200);
      return tokens.body.scope as string;
    };
    const persona = personalUser('44444444-5555-4666-8777-888888888888', 'ana@empresa.co');
    expect(await grant(persona, 'p')).toBe('profile.read wellbeing.read');
    const operador = { ...personalUser('55555555-6666-4777-8888-999999999999', 'op@empresa.co'), role: 'company_owner' as const };
    expect(await grant(operador, 'o')).toBe('profile.read wellbeing.read organization.read');
  });

  it('una aplicación registrada que pide scopes de más sigue siendo rechazada', async () => {
    const session = issueIdentitySession(personalUser('33333333-4444-4555-8666-777777777777', 'ana@empresa.co'));
    const res = await request(app).get(`/oauth/authorize?${new URLSearchParams({ client_id: 'gtg_org_gym_001_portal', redirect_uri: 'https://client.example/callback', scope: 'documents.read', code_challenge: 'c'.repeat(43), code_challenge_method: 'S256' })}`).set('Authorization', `Bearer ${session.token}`);
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
