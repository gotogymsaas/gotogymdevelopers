import { identityApiOrigin } from '../../auth/identity';
import { getNodeToken } from '../../auth/rbac';
import type {
  ApplicationFormInput,
  DeveloperApplication,
  DeveloperApplicationWithSecret,
} from '../../types/types';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

const APPLICATIONS_PATH = '/api/v1/applications';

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

export interface ApplicationAccess {id:string;name:string;status:string;authorizedScopes:string[];authorized:number;pending:number;revoked:number;rejected:number;}
export const listApplicationAccess = (): Promise<ApplicationAccess[]> => request<ApplicationAccess[]>(`${APPLICATIONS_PATH}/access-summary`);
export const listApplications = (): Promise<DeveloperApplication[]> =>
  request<DeveloperApplication[]>(APPLICATIONS_PATH);

export const createApplication = (input: ApplicationFormInput): Promise<DeveloperApplicationWithSecret> =>
  request<DeveloperApplicationWithSecret>(APPLICATIONS_PATH, { method: 'POST', body: JSON.stringify(input) });

export const updateApplication = (id: string, input: ApplicationFormInput): Promise<DeveloperApplication> =>
  request<DeveloperApplication>(`${APPLICATIONS_PATH}/${id}`, { method: 'PUT', body: JSON.stringify(input) });

export const disableApplication = (id: string): Promise<DeveloperApplication> =>
  request<DeveloperApplication>(`${APPLICATIONS_PATH}/${id}/disable`, { method: 'POST' });

export const regenerateClientSecret = (id: string): Promise<DeveloperApplicationWithSecret> =>
  request<DeveloperApplicationWithSecret>(`${APPLICATIONS_PATH}/${id}/regenerate-secret`, { method: 'POST' });
