/** First-party OIDC client. It is deliberately separate from /oauth (third-party IdP). */
import { createHash, createHmac, createPublicKey, randomBytes, randomUUID, timingSafeEqual } from 'crypto';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { saveFlow, consumeFlow, saveTicket, consumeTicket, identityStoreReady } from '../repositories/identity.repository';
import { issueIdentitySession } from './auth.service';
import type { AuthUser } from '../types/auth';

export type IdentityFlow = { state: string; browserHash: string; verifier: string; nonce: string; challenge: string; expires: number };
export type IdentityTicket = { hash: string; subject: string; challenge: string; expires: number };
const digest = (value: string) => createHash('sha256').update(value).digest('base64url');
const random = () => randomBytes(32).toString('base64url');
const equal = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const enabled = () => process.env.OIDC_ENABLED === 'true';
const httpsUrl = (value: string | undefined) => {
  const u = new URL(value || '');
  if (u.protocol !== 'https:' || u.username || u.password || u.hash) throw new Error('identity_configuration');
  return u.toString();
};
export function config() {
  if (!enabled()) throw new Error('identity_disabled');
  if (process.env.NODE_ENV !== 'test' && !process.env.OIDC_DATABASE_URL) throw new Error('identity_database_not_configured');
  const issuer = process.env.OIDC_ISSUER || '';
  httpsUrl(issuer);
  const redirect = httpsUrl(process.env.OIDC_REDIRECT_URI);
  const frontend = httpsUrl(process.env.OIDC_FRONTEND_CALLBACK);
  const clientId = process.env.OIDC_CLIENT_ID;
  const secret = process.env.OIDC_CLIENT_SECRET;
  if (!clientId || !secret || secret.startsWith('@Microsoft.KeyVault')) throw new Error('identity_configuration');
  return { issuer, redirect, frontend, clientId, secret };
}
async function jsonFetch(url: string, init: RequestInit = {}) {
  const response = await fetch(httpsUrl(url), { ...init, redirect: 'error', signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('identity_provider_unavailable');
  return response.json() as Promise<any>;
}
async function metadata() {
  const c = config();
  const m = await jsonFetch(process.env.OIDC_DISCOVERY_URL || c.issuer.replace(/\/$/, '') + '/.well-known/openid-configuration');
  if (m.issuer !== c.issuer) throw new Error('identity_issuer');
  for (const k of ['authorization_endpoint', 'token_endpoint', 'jwks_uri']) httpsUrl(m[k]);
  return m;
}
/**
 * Fail closed before advertising SSO to browsers. A feature flag by itself is
 * not evidence that secrets, PostgreSQL migrations and the IdP are usable.
 * An abbreviated 15s cache and one in-flight promise prevent public status
 * polling from repeatedly contacting Entra or exhausting the DB pool.
 */
const readinessTtlMs = 15000;
let cachedReadiness: { key: string; until: number; ready: boolean } | undefined;
let pendingReadiness: { key: string; check: Promise<boolean> } | undefined;

export async function readiness(): Promise<boolean> {
  if (!enabled()) return false;
  // Avoid storing client secrets or connection strings in cache keys.
  const key = digest([
    process.env.NODE_ENV, process.env.OIDC_ENABLED, process.env.OIDC_ISSUER,
    process.env.OIDC_DISCOVERY_URL, process.env.OIDC_CLIENT_ID,
    process.env.OIDC_CLIENT_SECRET, process.env.OIDC_REDIRECT_URI,
    process.env.OIDC_FRONTEND_CALLBACK, process.env.OIDC_DATABASE_URL,
    process.env.OIDC_BINDINGS_JSON,
  ].join('\\0'));
  if (cachedReadiness?.key === key && cachedReadiness.until > Date.now()) {
    return cachedReadiness.ready;
  }
  if (pendingReadiness?.key === key) return pendingReadiness.check;
  const check = (async (): Promise<boolean> => {
    try {
      config();
      if (!process.env.OIDC_DATABASE_URL) return false;
      if (!Array.isArray(JSON.parse(process.env.OIDC_BINDINGS_JSON || '[]'))) return false;
      if (!(await identityStoreReady())) return false;
      await metadata(); // Exact issuer + HTTPS authorization, token and JWKS endpoints.
      return true;
    } catch {
      return false; // Never expose settings, tokens, connection strings or provider errors.
    }
  })();
  pendingReadiness = { key, check };
  try {
    const ready = await check;
    cachedReadiness = { key, until: Date.now() + readinessTtlMs, ready };
    return ready;
  } finally {
    if (pendingReadiness?.check === check) pendingReadiness = undefined;
  }
}

/** B2C: an individual has a personal context, not an artificial company membership. */
export const personalTenant = (userId: string) => ({
  tenantId: `personal-${userId}`,
  organizationId: `personal-${userId}`,
  membershipId: `personal-${userId}`,
});

// Provisioning is explicit by stable issuer+oid. Token roles, email and tenant hints are never authority.
export function binding(subject: string): AuthUser {
  const c = config();
  const list = JSON.parse(process.env.OIDC_BINDINGS_JSON || '[]');
  if (!Array.isArray(list)) throw new Error('identity_bindings');
  const matches = list.filter(x => x.issuer === c.issuer && x.oid === subject && x.active === true);
  if (matches.length !== 1) throw new Error('identity_not_provisioned');
  const entry = matches[0];
  const user = (entry.contextType === 'personal' && entry.user && !entry.user.tenant
    ? { ...entry.user, tenant: personalTenant(String(entry.user.id)) }
    : entry.user) as AuthUser;
  if (user?.tokenType !== 'user') throw new Error('identity_bindings');
  // Shared validation with local JWT consumer, no new privilege interpretation.
  issueIdentitySession(user);
  return user;
}
/**
 * Central API session. The identity is validated here (PKCE, nonce, signed id_token);
 * the central API only trusts a signed (issuer, oid) pair and the ExternalIdentityLink it already has.
 */
/**
 * Identity (oid) behind a Developers user id: personal sessions are `central-<oid>`, operators come from an explicit binding.
 * Used so an OAuth token granted by the person can reach their own central data, never anyone else's.
 */
export function subjectOfUserId(userId: string): string | null {
  if (userId.startsWith('central-') && userId.length > 8) return userId.slice(8);
  try {
    const list = JSON.parse(process.env.OIDC_BINDINGS_JSON || '[]');
    if (!Array.isArray(list)) return null;
    const matches = list.filter(x => x?.active === true && x?.user?.id === userId && typeof x?.oid === 'string');
    return matches.length === 1 ? matches[0].oid : null;
  } catch { return null; }
}
export const centralEnabled = () => Boolean(process.env.CENTRAL_SESSION_EXCHANGE_URL && (process.env.CENTRAL_SESSION_HMAC_KEY || '').length >= 32);
export async function centralSession(subject: string) {
  const issuer = config().issuer;
  const url = httpsUrl(process.env.CENTRAL_SESSION_EXCHANGE_URL);
  const body = JSON.stringify({ issuer, oid: subject, nonce: randomUUID() });
  const stamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', process.env.CENTRAL_SESSION_HMAC_KEY as string).update(stamp + '.' + body).digest('hex');
  const response = await fetch(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'application/json', 'X-GTG-Dev-Timestamp': stamp, 'X-GTG-Dev-Signature': signature },
    body,
  });
  // 403 is the central API's explicit answer for an identity with no ExternalIdentityLink; anything else is an outage or a key mismatch.
  if (response.status === 403) throw new Error('identity_central_not_linked');
  if (!response.ok) throw new Error('identity_central_unavailable');
  const payload = await response.json() as any;
  if (!payload || payload.success !== true || typeof payload.access !== 'string' || typeof payload.refresh !== 'string') throw new Error('identity_central_invalid');
  return { access: payload.access as string, refresh: payload.refresh as string, user: payload.user ?? {} };
}

/**
 * Account creation for a brand-new identity. Opt-in on both sides: this process needs
 * CENTRAL_PROVISION_ENABLED=true and CENTRAL_TERMS_VERSION, and the central API needs
 * DEVELOPERS_SESSION_PROVISION_ENABLED. The person must tick the terms in the browser first.
 */
export const provisionEnabled = () => centralEnabled() && process.env.CENTRAL_PROVISION_ENABLED === 'true' && Boolean(process.env.CENTRAL_TERMS_VERSION);
export const termsVersion = () => process.env.CENTRAL_TERMS_VERSION || '';
export const termsUrl = () => process.env.CENTRAL_TERMS_URL || 'https://app.gotogym.store/pages/auth/Terminos_y_Condiciones_2026-10-05.pdf';
const provisionUrl = () => httpsUrl(process.env.CENTRAL_PROVISION_URL || new URL('provision/', httpsUrl(process.env.CENTRAL_SESSION_EXCHANGE_URL)).toString());

export type IdentityProfile = { oid: string; email: string; verified: boolean | null; given?: string; family?: string; exp: number };
const sealKey = () => createHmac('sha256', process.env.CENTRAL_SESSION_HMAC_KEY as string).update('developers-profile-seal').digest();
const sign = (payload: string) => createHmac('sha256', sealKey()).update(payload).digest('base64url');
/** Signed, short-lived profile carried by the browser so no database column is needed. Tampering or reuse for another oid fails closed. */
export const sealProfile = (profile: IdentityProfile): string => {
  const payload = Buffer.from(JSON.stringify(profile)).toString('base64url');
  return payload + '.' + sign(payload);
};
export function openProfile(seal: string, expectedOid: string): IdentityProfile {
  const [payload = '', signature = ''] = String(seal).split('.');
  if (!payload || !signature || !equal(signature, sign(payload))) throw new Error('identity_profile');
  const profile = JSON.parse(Buffer.from(payload, 'base64url').toString()) as IdentityProfile;
  if (profile.oid !== expectedOid || typeof profile.email !== 'string' || !profile.email || profile.exp <= Date.now()) throw new Error('identity_profile');
  return profile;
}
export const profileFromClaims = (claims: JwtPayload): IdentityProfile | null => {
  const emails = Array.isArray(claims.emails) ? claims.emails : [];
  const candidate = claims.email || emails[0] || (String(claims.preferred_username || '').includes('@') ? claims.preferred_username : '');
  const email = typeof candidate === 'string' ? candidate.trim().toLowerCase() : '';
  if (!email || !claims.oid) return null;
  const clean = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 100) : undefined);
  const given = clean(claims.given_name); const family = clean(claims.family_name);
  return {
    oid: String(claims.oid), email, verified: typeof claims.email_verified === 'boolean' ? claims.email_verified : null,
    ...(given ? { given } : {}), ...(family ? { family } : {}), exp: Date.now() + 15 * 60000,
  };
};

export async function centralProvision(profile: IdentityProfile) {
  const body = JSON.stringify({
    issuer: config().issuer, oid: profile.oid, nonce: randomUUID(), email: profile.email,
    ...(profile.verified === null ? {} : { email_verified: profile.verified }),
    terms_version: termsVersion(),
    ...(profile.given ? { given_name: profile.given } : {}), ...(profile.family ? { family_name: profile.family } : {}),
  });
  const stamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', process.env.CENTRAL_SESSION_HMAC_KEY as string).update(stamp + '.' + body).digest('hex');
  const response = await fetch(provisionUrl(), {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
    headers: { 'Content-Type': 'application/json', 'X-GTG-Dev-Timestamp': stamp, 'X-GTG-Dev-Signature': signature }, body,
  });
  if (response.status === 409) {
    const detail = await response.json().catch(() => ({})) as any;
    throw new Error(detail?.error === 'account_exists' ? 'identity_account_exists' : 'identity_provision_rejected');
  }
  if (response.status === 403) throw new Error('identity_provision_rejected');
  if (!response.ok) throw new Error('identity_central_unavailable');
  const payload = await response.json() as any;
  if (!payload || payload.success !== true || typeof payload.access !== 'string' || typeof payload.refresh !== 'string') throw new Error('identity_central_invalid');
  return { access: payload.access as string, refresh: payload.refresh as string, user: payload.user ?? {} };
}
const PERSONAL_SCOPES = ['profile:read:self', 'coach_context:read:self', 'smartwatch:read:self', 'bodygraph:read:self'] as AuthUser['scopes'];
export function personalUser(subject: string, email?: unknown): AuthUser {
  const id = `central-${subject}`;
  return { id, email: typeof email === 'string' ? email : '', role: 'end_user', scopes: [...PERSONAL_SCOPES], permissions: [...PERSONAL_SCOPES], tenant: personalTenant(id), tokenType: 'user' };
}
export async function begin(challenge: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(challenge)) throw new Error('identity_challenge');
  const m = await metadata(); const c = config();
  const browser = random();
  const flow: IdentityFlow = { state: random(), browserHash: digest(browser), verifier: random(), nonce: random(), challenge, expires: Date.now() + 600000 };
  await saveFlow(flow);
  const url = new URL(m.authorization_endpoint);
  url.search = new URLSearchParams({ client_id: c.clientId, response_type: 'code', redirect_uri: c.redirect, scope: 'openid profile email', state: flow.state, nonce: flow.nonce, code_challenge: digest(flow.verifier), code_challenge_method: 'S256' }).toString();
  return { url: url.toString(), browser };
}
export async function complete(state: string, code: string, browser: string) {
  const f = await consumeFlow(state, digest(browser));
  const m = await metadata(); const c = config();
  const tokens = await jsonFetch(m.token_endpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', client_id: c.clientId, client_secret: c.secret, code, redirect_uri: c.redirect, code_verifier: f.verifier }).toString() });
  if (typeof tokens.id_token !== 'string') throw new Error('identity_token');
  const decoded = jwt.decode(tokens.id_token, { complete: true });
  if (!decoded || decoded.header.alg !== 'RS256' || !decoded.header.kid) throw new Error('identity_algorithm');
  const jwks = await jsonFetch(m.jwks_uri);
  const keys = (jwks.keys || []).filter((k: any) => k.kid === decoded.header.kid && k.kty === 'RSA' && (!k.use || k.use === 'sig') && (!k.alg || k.alg === 'RS256'));
  if (keys.length !== 1) throw new Error('identity_key');
  const claims = jwt.verify(tokens.id_token, createPublicKey({ key: keys[0], format: 'jwk' }), { algorithms: ['RS256'], issuer: c.issuer, audience: c.clientId, clockTolerance: 60 }) as JwtPayload;
  if (typeof claims.exp !== 'number' || typeof claims.iat !== 'number' || claims.iat > Date.now() / 1000 + 60 || typeof claims.sub !== 'string' || !claims.sub || typeof claims.oid !== 'string' || !equal(String(claims.nonce || ''), f.nonce)) throw new Error('identity_claims');
  if ((Array.isArray(claims.aud) && claims.aud.length > 1 && claims.azp !== c.clientId) || (claims.azp && claims.azp !== c.clientId)) throw new Error('identity_azp');
  // When emitted, email_verified must be a real boolean true; strings and null are not proof.
  // Entra External ID may omit the claim, so deployment must separately verify the user flow.
  if (claims.email_verified !== undefined && claims.email_verified !== true) throw new Error('identity_email');
  // With a central exchange the central API decides whether the account is linked; otherwise explicit bindings apply.
  if (!centralEnabled()) binding(claims.oid);
  const ticket = random();
  await saveTicket({ hash: digest(ticket), subject: claims.oid, challenge: f.challenge, expires: Date.now() + 60000 });
  const profile = provisionEnabled() ? profileFromClaims(claims) : null;
  return c.frontend + '#sso_ticket=' + encodeURIComponent(ticket) + (profile ? '&sso_profile=' + encodeURIComponent(sealProfile(profile)) : '');
}
/** Valid identity with no central account. When provisioning is enabled the browser gets one more single-use ticket. */
export class IdentityNotLinked extends Error {
  constructor(readonly provisionTicket?: string) { super('identity_central_not_linked'); }
}
const COMPANY_SCOPES = [
  'organization:read:organization', 'organization:update:organization', 'organization_members:read:organization',
  'organization_members:invite:organization', 'corporate_wellbeing:read:organization', 'integrations:read:organization',
  'integrations:sync:organization', 'applications:manage:organization', 'api_credentials:manage:organization', 'billing:manage:organization',
] as AuthUser['scopes'];
/** Central roles that own the company workspace. Other operator roles keep a personal session here. */
const COMPANY_OWNER_ROLES = new Set(['business_owner', 'business_admin']);
/**
 * Company role from the canonical membership in the central API (DEV-03: memberships, not a static list).
 * It uses the person's own central session, accepts only an active owner/admin of an active organization and is
 * fail-closed: any error, missing field or CENTRAL_COMPANY_ROLES=false leaves the personal session.
 */
async function companyUser(subject: string, central: { access: string; user?: { email?: unknown } }): Promise<AuthUser | null> {
  if (process.env.CENTRAL_COMPANY_ROLES === 'false') return null;
  try {
    const base = (process.env.GOTOGYM_API_BASE_URL || 'https://api.gotogym.store').replace(/\/+$/, '');
    const response = await fetch(`${base}/api/business/bootstrap/`, {
      redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json', Authorization: `Bearer ${central.access}` },
    });
    if (!response.ok) return null;
    const payload = await response.json() as { success?: boolean; workspace?: { organization_id?: unknown; organization_status?: unknown; role?: unknown } };
    const w = payload?.workspace;
    const orgId = Number(w?.organization_id);
    if (payload?.success !== true || !Number.isInteger(orgId) || orgId <= 0) return null;
    if (!COMPANY_OWNER_ROLES.has(String(w?.role)) || !['active', 'trial'].includes(String(w?.organization_status))) return null;
    const id = `central-${subject}`;
    const scopes = [...PERSONAL_SCOPES, ...COMPANY_SCOPES] as AuthUser['scopes'];
    return {
      id, email: typeof central.user?.email === 'string' ? central.user.email : '', role: 'company_owner',
      scopes, permissions: [...scopes],
      tenant: { tenantId: `org-${orgId}`, organizationId: `org-${orgId}`, workspaceId: `workspace-${orgId}`, membershipId: `membership-${subject}` },
      tokenType: 'user',
    };
  } catch { return null; }
}
async function finishCentral(subject: string, central: Awaited<ReturnType<typeof centralSession>>) {
  // Explicit binding (organization roles) wins; otherwise a self-scoped personal session, never organization privileges.
  let local: ReturnType<typeof issueIdentitySession>;
  try { local = issueIdentitySession(binding(subject)); } catch {
    local = issueIdentitySession(await companyUser(subject, central) ?? personalUser(subject, central.user?.email));
  }
  return { ...local, central };
}
/** @internal Test hook for the central session finishing step. */
export const __finishCentralForTest = (subject: string, central: Awaited<ReturnType<typeof centralSession>>) => finishCentral(subject, central);
export async function exchange(ticket: string, verifier: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(ticket) || !/^[A-Za-z0-9_-]{43,128}$/.test(verifier)) throw new Error('identity_ticket');
  const subject = await consumeTicket(digest(ticket), digest(verifier));
  if (!centralEnabled()) return issueIdentitySession(binding(subject));
  let central: Awaited<ReturnType<typeof centralSession>>;
  try {
    central = await centralSession(subject);
  } catch (error) {
    if (error instanceof Error && error.message === 'identity_central_not_linked' && provisionEnabled()) {
      const next = random();
      await saveTicket({ hash: digest(next), subject, challenge: digest(verifier), expires: Date.now() + 15 * 60000 });
      throw new IdentityNotLinked(next);
    }
    throw error;
  }
  return finishCentral(subject, central);
}
/** Creates the central account after the person accepted the terms in the browser, then opens the same session as exchange. */
export async function provision(ticket: string, verifier: string, seal: string, acceptTerms: boolean) {
  if (!provisionEnabled() || acceptTerms !== true) throw new Error('identity_provision_not_allowed');
  if (!/^[A-Za-z0-9_-]{43}$/.test(ticket) || !/^[A-Za-z0-9_-]{43,128}$/.test(verifier)) throw new Error('identity_ticket');
  const subject = await consumeTicket(digest(ticket), digest(verifier));
  const profile = openProfile(seal, subject);
  return finishCentral(subject, await centralProvision(profile));
}
/**
 * Developers session for a person who signed in with email and password against the central API.
 * The central API validates their bearer and answers which identity is linked; email is never used to match.
 */
export async function passwordSession(access: string) {
  if (!centralEnabled() || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(access)) throw new Error('identity_password_session');
  const url = httpsUrl(new URL('link/', httpsUrl(process.env.CENTRAL_SESSION_EXCHANGE_URL)).toString());
  const body = JSON.stringify({ issuer: config().issuer, nonce: randomUUID() });
  const stamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', process.env.CENTRAL_SESSION_HMAC_KEY as string).update(stamp + '.' + body).digest('hex');
  const response = await fetch(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}`, 'X-GTG-Dev-Timestamp': stamp, 'X-GTG-Dev-Signature': signature },
    body,
  });
  if (response.status === 403) throw new Error('identity_central_not_linked');
  if (response.status === 401) throw new Error('identity_central_token');
  if (!response.ok) throw new Error('identity_central_unavailable');
  const payload = await response.json() as any;
  if (!payload || payload.success !== true || typeof payload.oid !== 'string' || !payload.oid) throw new Error('identity_central_invalid');
  const { central: _central, ...local } = await finishCentral(payload.oid, { access, refresh: '', user: { email: payload.email } });
  return local;
}
export function frontendOrigin() { return new URL(config().frontend).origin; }

