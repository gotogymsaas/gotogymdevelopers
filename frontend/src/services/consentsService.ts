import { getNodeToken } from '../../auth/rbac';
import type { ConsentWithHistory, IntegrationConsent } from '../../types/types';
import { identityApiOrigin } from '../../auth/identity';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

const CONSENTS_PATH = '/api/v1/consents';

/** Every call goes to the real API. A failure is reported as an error, never replaced with local sample data. */
const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  // These resources live in the Developers API, not in the central Coach API.
  const baseUrl = identityApiOrigin().replace(/\/$/, '');
  const token = getNodeToken();
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const payload = await response.json() as ApiEnvelope<T> | T;
  return payload && typeof payload === 'object' && 'data' in payload
    ? (payload as ApiEnvelope<T>).data
    : payload as T;
};

export const listConsents = (): Promise<IntegrationConsent[]> => request<IntegrationConsent[]>(CONSENTS_PATH);

export const authorizeConsent = (id: string): Promise<ConsentWithHistory> =>
  request<ConsentWithHistory>(`${CONSENTS_PATH}/${id}/authorize`, { method: 'POST' });

export const rejectConsent = (id: string): Promise<ConsentWithHistory> =>
  request<ConsentWithHistory>(`${CONSENTS_PATH}/${id}/reject`, { method: 'POST' });

export const revokeConsent = (id: string): Promise<ConsentWithHistory> =>
  request<ConsentWithHistory>(`${CONSENTS_PATH}/${id}/revoke`, { method: 'POST' });

export const getConsentHistory = (id: string): Promise<ConsentWithHistory> =>
  request<ConsentWithHistory>(`${CONSENTS_PATH}/${id}/history`);
