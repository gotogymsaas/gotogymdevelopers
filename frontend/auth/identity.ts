import { buildCentralSession, setStoredSession, type AuthSession, type AppPermission, type UserRole } from './rbac';
const verifierKey = 'gtg_identity_verifier';
// Developers identity endpoints are served by its own Node API, never by Coach's Django API.
// The legacy API may continue using VITE_API_URL while SSO remains opt-in.
const base = (): string => {
  const configured = window.__APP_ENV__?.VITE_IDENTITY_API_URL?.trim();
  if (!configured) throw new Error('identity_backend_unconfigured');
  let url: URL;
  try { url = new URL(configured); }
  catch { throw new Error('identity_backend_invalid'); }
  const localDevelopment = (url.hostname === 'localhost' || url.hostname === '127.0.0.1') && url.protocol === 'http:';
  if ((!localDevelopment && url.protocol !== 'https:')
    || url.username || url.password || url.search || url.hash || url.pathname !== '/'
    || url.hostname === 'api.gotogym.store') {
    throw new Error('identity_backend_invalid');
  }
  return url.origin + '/api/v1/auth/identity';
};
/** Origin of the Developers API (OAuth, consents). Same validation as the identity base URL. */
export const identityApiOrigin = (): string => base().replace(/\/api\/v1\/auth\/identity$/, '');
export async function identityAvailable(): Promise<boolean> {
  try { const r = await fetch(base() + '/status', { cache: 'no-store' }); return r.ok && (await r.json()).enabled === true; } catch { return false; }
}
export async function startIdentity() {
  const endpoint = base(); // Refuse to initiate a flow before configuration is valid.
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const encode = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const verifier = encode(bytes);
  const challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(verifierKey, verifier);
  window.location.assign(endpoint + '/start?challenge=' + encodeURIComponent(challenge));
}
/** The identity is valid but has no GoToGym account linked yet (central API answered not_linked). */
export interface ProvisionOffer { termsVersion: string; termsUrl: string }
export class IdentityNotLinkedError extends Error {
  constructor(readonly provision?: ProvisionOffer) { super('Tu acceso universal es válido, pero aún no está vinculado a tu cuenta de GoToGym.'); this.name = 'IdentityNotLinkedError'; }
}
export const LINK_ACCOUNT_URL = 'https://app.gotogym.store/pages/auth/indexInicioDeSesion.html';
const profileKey = 'gtg_identity_profile';
const provisionKey = 'gtg_identity_provision_ticket';

const roles: Record<string, UserRole> = { end_user: 'user', company_owner: 'gym', company_manager: 'gym', integrator: 'user', gotogym_admin: 'admin' };
const mapping: Record<string, AppPermission> = { 'integrations:read:self': 'integrations:read', 'integrations:read:organization': 'integrations:read', 'integrations:sync:organization': 'integrations:sync', 'bodygraph:read:self': 'bodygraph:read', 'smartwatch:read:self': 'smartwatch:read', 'corporate_wellbeing:read:organization': 'business:wellbeing:read', 'admin_console:manage:platform': 'admin:modules:read' };

function installSession(payload: { data?: any }): boolean {
  const d = payload.data;
  // The central API is the authority for data and the coach: prefer its session when the backend obtained one.
  if (d?.central) {
    const central = buildCentralSession(d.central, typeof d.token === 'string' ? d.token : undefined);
    if (!central) throw new Error('Respuesta de identidad inválida.');
    setStoredSession(central); return true;
  }
  if (!d?.token || !roles[d.role] || !Array.isArray(d.user?.scopes)) throw new Error('Respuesta de identidad inválida.');
  const session: AuthSession = { token: d.token, role: roles[d.role] as UserRole, email: d.user.email, tenant: d.user.tenant, permissions: d.user.scopes.map((s: string) => mapping[s]).filter(Boolean) };
  setStoredSession(session); return true;
}

export async function finishIdentity(): Promise<boolean> {
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  const ticket = fragment.get('sso_ticket');
  if (!ticket) return false;
  const profile = fragment.get('sso_profile');
  history.replaceState(null, '', location.pathname + location.search);
  const verifier = sessionStorage.getItem(verifierKey);
  if (profile) sessionStorage.setItem(profileKey, profile);
  if (!verifier) throw new Error('Inicia nuevamente el acceso con GoToGym en esta pestaña.');
  const response = await fetch(base() + '/exchange', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket, verifier }) });
  if (response.status === 409) {
    const body = await response.json().catch(() => ({})) as { error?: string; provision?: { ticket?: string; termsVersion?: string; termsUrl?: string } };
    if (body.error === 'identity_not_linked') {
      const offer = body.provision;
      // Keep the proof and the single-use ticket in this tab only, to finish if the person accepts the terms.
      if (offer?.ticket && sessionStorage.getItem(profileKey)) {
        sessionStorage.setItem(provisionKey, offer.ticket);
        throw new IdentityNotLinkedError({ termsVersion: String(offer.termsVersion || ''), termsUrl: String(offer.termsUrl || '') });
      }
      sessionStorage.removeItem(verifierKey); sessionStorage.removeItem(profileKey);
      throw new IdentityNotLinkedError();
    }
  }
  sessionStorage.removeItem(verifierKey); sessionStorage.removeItem(profileKey);
  if (!response.ok) throw new Error('No se pudo completar el acceso. Verifica que tu cuenta tenga acceso a Developers.');
  return installSession(await response.json());
}

/** Creates the central account after the person accepted the terms, then signs them in. Never called without an explicit tick. */
export async function provisionIdentity(acceptedTerms: boolean): Promise<boolean> {
  const ticket = sessionStorage.getItem(provisionKey);
  const verifier = sessionStorage.getItem(verifierKey);
  const profile = sessionStorage.getItem(profileKey);
  if (!acceptedTerms) throw new Error('Debes aceptar los términos y condiciones para crear tu cuenta.');
  if (!ticket || !verifier || !profile) throw new Error('Inicia nuevamente el acceso con GoToGym en esta pestaña.');
  const response = await fetch(base() + '/provision', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket, verifier, profile, acceptTerms: true }),
  });
  sessionStorage.removeItem(provisionKey); sessionStorage.removeItem(verifierKey); sessionStorage.removeItem(profileKey);
  if (response.status === 409) throw new Error('Ya existe una cuenta GoToGym con este correo. Vincúlala con tu contraseña de siempre.');
  if (!response.ok) throw new Error('No se pudo crear tu cuenta en este momento. Inténtalo de nuevo.');
  return installSession(await response.json());
}

/**
 * A password login only yields the central API token, which Developers (OAuth, consents) rejects.
 * Adds the Developers token to that session. Fail soft: the login itself stays valid.
 */
export async function linkPasswordSession(session: AuthSession): Promise<void> {
  if (!session.refreshToken) return; // Only central API sessions carry a refresh token here.
  try {
    const response = await fetch(base() + '/password-session', { method: 'POST', headers: { Authorization: `Bearer ${session.token}` }, cache: 'no-store' });
    if (!response.ok) return;
    const token = (await response.json())?.data?.token;
    if (typeof token === 'string' && token) setStoredSession({ ...session, nodeToken: token });
  } catch { /* The authorization page explains what to do without a Developers token. */ }
}
