import { identityApiOrigin } from '../../auth/identity';
import { getNodeToken, getStoredSession } from '../../auth/rbac';

export const SCOPE_LABELS: Record<string, string> = {
  'profile.read': 'Ver tu perfil básico de GoToGym',
  'wellbeing.read': 'Consultar tu información de bienestar, que puede incluir datos relacionados con tu salud (por ejemplo, rangos de edad, peso y estatura, objetivo, nivel de actividad y puntajes de bienestar). Es información sensible: tu autorización es voluntaria y puedes retirarla cuando quieras.',
  'analytics.read': 'Consultar métricas agregadas',
  'metrics.read': 'Consultar tus métricas',
  'devices.read': 'Ver tus dispositivos conectados',
  'documents.read': 'Ver resúmenes de tus documentos',
  'organization.read': 'Si eres operador de una empresa, consultar indicadores agregados y anónimos de tu organización (nunca datos individuales de empleados).',
};

export type AuthorizeOutcome =
  | { kind: 'redirect'; url: string }
  | { kind: 'consent'; consentId: string; scopes: string[]; redirectUri: string; state: string | null };

export class AuthorizeError extends Error {}
/** Signed in, but without a Developers token: saying the session expired would be wrong. */
export class UniversalLoginRequired extends AuthorizeError {}

const authHeaders = (): Record<string, string> => {
  const token = getNodeToken();
  if (!token) throw new AuthorizeError('Inicia sesión para continuar.');
  return { Authorization: `Bearer ${token}` };
};

export const REQUIRED_PARAMS = ['client_id', 'redirect_uri', 'scope', 'code_challenge', 'code_challenge_method'] as const;

export const hasRequiredParams = (params: URLSearchParams): boolean =>
  REQUIRED_PARAMS.every(name => Boolean(params.get(name)));

export async function requestAuthorization(params: URLSearchParams): Promise<AuthorizeOutcome> {
  const response = await fetch(`${identityApiOrigin()}/oauth/authorize?${params.toString()}`, { headers: authHeaders(), cache: 'no-store' });
  const session = response.status === 401 ? getStoredSession() : null;
  if (session?.refreshToken && !session.nodeToken) throw new UniversalLoginRequired('Para autorizar aplicaciones, entra con «Continuar con GoToGym».');
  if (response.status === 401) throw new AuthorizeError('Tu sesión expiró. Inicia sesión nuevamente.');
  if (!response.ok) throw new AuthorizeError('No pudimos autorizar la aplicación. Vuelve a abrir la solicitud original.');
  const body = await response.json();
  const data = body?.data ?? {};
  if (typeof data.redirectUrl === 'string') return { kind: 'redirect', url: data.redirectUrl };
  if (data.consentRequired === true && typeof data.consentId === 'string') {
    return { kind: 'consent', consentId: data.consentId, scopes: Array.isArray(data.requestedScopes) ? data.requestedScopes.map(String) : [], redirectUri: params.get('redirect_uri') ?? '', state: params.get('state') };
  }
  throw new AuthorizeError('No pudimos verificar la respuesta de autorización. Vuelve a abrir la solicitud.');
}

const decide = async (consentId: string, action: 'authorize' | 'reject'): Promise<void> => {
  const response = await fetch(`${identityApiOrigin()}/api/v1/consents/${encodeURIComponent(consentId)}/${action}`, {
    method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: '{}',
  });
  if (!response.ok) throw new AuthorizeError('No se pudo registrar tu decisión.');
};

export const approveConsent = (consentId: string) => decide(consentId, 'authorize');
export const rejectConsent = (consentId: string) => decide(consentId, 'reject');

export const deniedRedirect = (redirectUri: string, state: string | null): string => {
  const url = new URL(redirectUri);
  url.searchParams.set('error', 'access_denied');
  if (state) url.searchParams.set('state', state);
  return url.toString();
};
