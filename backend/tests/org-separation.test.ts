import request from 'supertest';
import app from '../src/app';
import { issueIdentitySession } from '../src/services/auth.service';
import { personalUser } from '../src/services/identity.service';
import { resetDynamicRegistrationLimits } from '../src/services/dynamic-client.service';
import type { AuthUser } from '../src/types/auth';

const manager = (orgId: string, userId: string): AuthUser => ({
  id: userId, email: `${userId}@empresa.co`, role: 'company_manager',
  scopes: ['applications:manage:organization', 'corporate_wellbeing:read:organization', 'integrations:read:organization'],
  permissions: ['applications:manage:organization', 'corporate_wellbeing:read:organization', 'integrations:read:organization'],
  tenant: { tenantId: `tenant-${orgId}`, organizationId: orgId, membershipId: `m-${userId}` }, tokenType: 'user',
});
const auth = (user: AuthUser) => ({ Authorization: `Bearer ${issueIdentitySession(user).token}` });

beforeEach(() => resetDynamicRegistrationLimits());

describe('separación entre organizaciones', () => {
  const orgA = manager('org-a-sep', 'mgr-a');
  const orgB = manager('org-b-sep', 'mgr-b');

  it('una organización no ve ni modifica las aplicaciones de otra', async () => {
    const created = await request(app).post('/api/v1/applications').set(auth(orgA))
      .send({ name: 'ERP A', redirectUris: ['https://erp-a.example/cb'], authorizedScopes: ['profile.read'] });
    expect(created.status).toBeLessThan(300);
    const id = created.body.data.id;

    const listB = await request(app).get('/api/v1/applications').set(auth(orgB));
    expect(JSON.stringify(listB.body)).not.toContain(id);

    for (const [method, path] of [['put', `/api/v1/applications/${id}`], ['post', `/api/v1/applications/${id}/disable`], ['post', `/api/v1/applications/${id}/regenerate-secret`]] as const) {
      const res = await (request(app) as any)[method](path).set(auth(orgB)).send({ name: 'x', redirectUris: ['https://x.example/cb'], authorizedScopes: ['profile.read'] });
      expect([403, 404]).toContain(res.status);
    }
  });

  it('un operador no puede consultar el bienestar de otra organización', async () => {
    const res = await request(app).get('/api/v1/business/wellbeing/corporate?org=org-a-sep').set(auth(orgB));
    expect(res.status).toBe(403);
  });

  it('una persona sin empresa no accede a recursos organizacionales', async () => {
    const person = issueIdentitySession(personalUser('persona-1', 'p@x.co'));
    const headers = { Authorization: `Bearer ${person.token}` };
    expect((await request(app).get('/api/v1/applications').set(headers)).status).toBe(403);
    expect((await request(app).get('/api/v1/business/wellbeing/corporate').set(headers)).status).toBe(403);
  });

  it('nadie puede decidir el consentimiento de otra persona', async () => {
    const verifier = 'v'.repeat(64);
    const challenge = require('crypto').createHash('sha256').update(verifier).digest('base64url');
    const redirect = 'https://chatgpt.com/connector/oauth/callback';
    const client = (await request(app).post('/oauth/register').send({ redirect_uris: [redirect], scope: 'profile.read' })).body;
    const owner = issueIdentitySession(personalUser('duena', 'duena@x.co'));
    const other = issueIdentitySession(personalUser('intruso', 'intruso@x.co'));
    const query = new URLSearchParams({ client_id: client.client_id, redirect_uri: redirect, scope: 'profile.read', code_challenge: challenge, code_challenge_method: 'S256' });
    const pending = await request(app).get(`/oauth/authorize?${query}`).set('Authorization', `Bearer ${owner.token}`);
    const consentId = pending.body.data.consentId;
    expect(consentId).toBeTruthy();
    const attack = await request(app).post(`/api/v1/consents/${consentId}/authorize`).set('Authorization', `Bearer ${other.token}`).send({});
    expect([403, 404]).toContain(attack.status);
    const reject = await request(app).post(`/api/v1/consents/${consentId}/reject`).set('Authorization', `Bearer ${other.token}`).send({});
    expect([403, 404]).toContain(reject.status);
  });

  it('un token de otra persona no sirve como sesión sin firma válida', async () => {
    const res = await request(app).get('/api/v1/applications').set('Authorization', 'Bearer eyJhbGciOiJub25lIn0.e30.');
    expect(res.status).toBe(401);
  });
});
