/**
 * Calls to the central GoToGym API on behalf of a user, with that user's own bearer.
 * The central API authorizes every call (membership, role, organization); nothing here grants access.
 */
const DEFAULT_API_BASE_URL = 'https://api.gotogym.store';
const MAX_REPORT_BYTES = 5 * 1024 * 1024;

const baseUrl = () => (process.env.GOTOGYM_API_BASE_URL ?? DEFAULT_API_BASE_URL).replace(/\/+$/, '');

export class CentralApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'CentralApiError';
  }
}

const friendly = (status: number): string => {
  if (status === 401) return 'La sesión de GoToGym no es válida o expiró.';
  if (status === 403) return 'Tu cuenta no tiene permiso para esta información. Se requiere ser operador de una empresa.';
  if (status === 404) return 'El recurso no existe.';
  return 'La API central no está disponible en este momento.';
};

async function request(bearer: string, path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(`${baseUrl()}${path}`, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${bearer}`, ...(init.headers ?? {}) },
  });
  if (!response.ok) throw new CentralApiError(response.status, friendly(response.status));
  return response;
}

export const centralGetJson = async (bearer: string, path: string): Promise<unknown> =>
  (await request(bearer, path)).json();

export const centralPostJson = async (bearer: string, path: string, body: unknown): Promise<unknown> =>
  (await request(bearer, path, { method: 'POST', body: JSON.stringify(body) })).json();

export async function centralPostBinary(bearer: string, path: string, body: unknown) {
  const response = await request(bearer, path, { method: 'POST', body: JSON.stringify(body) });
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_REPORT_BYTES) throw new CentralApiError(413, 'El informe supera el tamaño permitido para MCP.');
  const disposition = response.headers.get('content-disposition') ?? '';
  return {
    filename: /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'informe.pdf',
    contentType: response.headers.get('content-type') ?? 'application/pdf',
    sha256: response.headers.get('x-business-report-sha256') ?? undefined,
    base64: buffer.toString('base64'),
    bytes: buffer.length,
  };
}
