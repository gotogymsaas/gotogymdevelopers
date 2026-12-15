import { createHash, randomBytes, randomUUID } from 'crypto';
import { ApplicationRepository } from '../repositories/application.repository';
import { isDeveloperScope, type DeveloperScope } from '../types/developer-scopes';

/**
 * RFC 7591 dynamic registration for public clients (MCP hosts such as ChatGPT or Claude).
 * Public clients use Authorization Code + PKCE (S256); no secret is issued. Registration grants no data:
 * every user still has to consent to each scope, and scopes here are a small allowlist.
 */
const applications = new ApplicationRepository();
const DYNAMIC_OWNER = 'dynamic-clients';
const ALLOWED_SCOPES: DeveloperScope[] = ['profile.read', 'wellbeing.read', 'organization.read'];
export const DYNAMIC_CLIENT_SCOPES: readonly DeveloperScope[] = ALLOWED_SCOPES;
const MAX_REDIRECTS = 5;
const MAX_DYNAMIC_CLIENTS = 500;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 20;
const attempts = new Map<string, number[]>();

export class RegistrationError extends Error {
  constructor(readonly error: 'invalid_redirect_uri' | 'invalid_client_metadata' | 'rate_limited' | 'unavailable', message: string, readonly status = 400) {
    super(message);
  }
}

const loopback = (url: URL) => url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]');

const normalizeRedirect = (value: unknown): string => {
  if (typeof value !== 'string' || value.length > 2000) throw new RegistrationError('invalid_redirect_uri', 'redirect_uri inválida.');
  let url: URL;
  try { url = new URL(value); } catch { throw new RegistrationError('invalid_redirect_uri', 'redirect_uri inválida.'); }
  if ((url.protocol !== 'https:' && !loopback(url)) || url.hash || url.username || url.password) {
    throw new RegistrationError('invalid_redirect_uri', 'redirect_uri debe ser HTTPS (o loopback), sin fragmento ni credenciales.');
  }
  return url.toString();
};

const allow = (key: string, now: number): boolean => {
  const recent = (attempts.get(key) ?? []).filter(time => now - time < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) { attempts.set(key, recent); return false; }
  recent.push(now);
  attempts.set(key, recent);
  return true;
};

export const resetDynamicRegistrationLimits = () => attempts.clear();

export async function registerPublicClient(metadata: Record<string, unknown>, source: string, now = Date.now()) {
  if (!allow(source, now)) throw new RegistrationError('rate_limited', 'Demasiados registros. Inténtalo más tarde.', 429);
  const redirects = metadata.redirect_uris;
  if (!Array.isArray(redirects) || redirects.length === 0 || redirects.length > MAX_REDIRECTS) {
    throw new RegistrationError('invalid_redirect_uri', 'redirect_uris es obligatorio (máximo 5).');
  }
  const redirectUris = Array.from(new Set(redirects.map(normalizeRedirect)));
  const method = metadata.token_endpoint_auth_method ?? 'none';
  if (method !== 'none') throw new RegistrationError('invalid_client_metadata', 'Solo se admiten clientes públicos (token_endpoint_auth_method=none).');
  const grants = Array.isArray(metadata.grant_types) ? metadata.grant_types : ['authorization_code', 'refresh_token'];
  if (!grants.every(grant => grant === 'authorization_code' || grant === 'refresh_token')) {
    throw new RegistrationError('invalid_client_metadata', 'grant_types no admitido.');
  }
  // Hosts such as ChatGPT register without a `scope` field. They must not be left with only profile.read (which hides every
  // wellbeing tool): without a request they get the scopes this server advertises to dynamic clients. Consent is still
  // asked per scope at authorization time, so registering grants no data.
  const requested = typeof metadata.scope === 'string' && metadata.scope.trim() ? metadata.scope.trim().split(/\s+/) : [...ALLOWED_SCOPES];
  const named = requested.filter(scope => scope !== 'openid');
  if (!named.every(scope => isDeveloperScope(scope))) {
    throw new RegistrationError('invalid_client_metadata', `Scopes desconocidos. Permitidos: ${ALLOWED_SCOPES.join(' ')}.`);
  }
  // RFC 7591 lets the server replace requested metadata: hosts such as Codex ask for every scope the server advertises,
  // so known scopes a public client may not hold are dropped (never granted) instead of rejecting the registration.
  const scopes = (named as DeveloperScope[]).filter(scope => ALLOWED_SCOPES.includes(scope));
  const name = typeof metadata.client_name === 'string' ? metadata.client_name.trim().slice(0, 100) : '';
  const existing = (await applications.findByOrganization(DYNAMIC_OWNER)).length;
  if (existing >= MAX_DYNAMIC_CLIENTS) throw new RegistrationError('unavailable', 'Registro no disponible por el momento.', 503);

  const clientId = `gtg_dyn_${randomBytes(12).toString('hex')}`;
  const timestamp = new Date(now).toISOString();
  await applications.create({
    id: randomUUID(),
    name: name || 'Cliente MCP',
    description: 'Registro dinámico (RFC 7591)',
    ownerOrganizationId: DYNAMIC_OWNER,
    clientId,
    clientSecretHash: createHash('sha256').update(randomBytes(32)).digest('hex'), // never disclosed: public client
    redirectUris,
    authorizedScopes: scopes.length > 0 ? scopes : ['profile.read'],
    status: 'active',
    createdAt: timestamp,
    updatedAt: timestamp,
    createdByUserId: 'dynamic-registration',
  });

  return {
    client_id: clientId,
    client_id_issued_at: Math.floor(now / 1000),
    client_name: name || 'Cliente MCP',
    redirect_uris: redirectUris,
    token_endpoint_auth_method: 'none',
    grant_types: grants,
    response_types: ['code'],
    scope: (scopes.length > 0 ? scopes : ['profile.read']).join(' '),
  };
}
