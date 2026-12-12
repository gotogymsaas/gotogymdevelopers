import { api, getApiBaseUrl } from './api';
import { getAuthToken } from '../../auth/rbac';
import type { Integration, IntegrationCategory, SmartwatchMetric } from '../../types/types';

/** Real device connectors of the central GoToGym API (`/api/devices/...`). Nothing here is simulated. */
export interface DeviceProvider {
  provider: string;
  label: string;
  enabled: boolean;
  disabledReason: string;
}

export interface DeviceConnection {
  provider: string;
  status: string;
  lastSyncAt: string | null;
}

export interface DevicesState {
  providers: DeviceProvider[];
  connected: DeviceConnection[];
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const record = (value: unknown): Record<string, unknown> =>
  (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;

export const parseDevices = (payload: unknown): DevicesState => {
  const data = record(payload);
  const providers = (Array.isArray(data.providers) ? data.providers : []).map(record)
    .filter(row => text(row.provider))
    .map(row => ({
      provider: text(row.provider),
      label: text(row.label) || text(row.provider),
      enabled: row.enabled === true,
      disabledReason: text(row.disabled_reason),
    }));
  const connected = (Array.isArray(data.connected) ? data.connected : []).map(record)
    .filter(row => text(row.provider))
    .map(row => ({
      provider: text(row.provider),
      status: text(row.status),
      lastSyncAt: text(row.last_sync_at) || null,
    }));
  return { providers, connected };
};

const CATEGORY: Record<string, IntegrationCategory> = {
  apple_health: 'Salud',
  google_health: 'Salud',
  garmin: 'Wearables',
  whoop: 'Wearables',
};

const DESCRIPTION: Record<string, string> = {
  apple_health: 'Datos de Apple Health. Requiere la app nativa de iOS.',
  google_health: 'Actividad, sueño y frecuencia cardiaca desde Google Health.',
  garmin: 'Actividad, entrenamiento y recuperación desde Garmin.',
  whoop: 'Recuperación, esfuerzo y sueño desde WHOOP.',
};

/** Marketplace cards built from the providers the central API really offers. */
export const toIntegrations = (state: DevicesState): Integration[] =>
  state.providers.map(provider => {
    const connection = state.connected.find(item => item.provider === provider.provider);
    return {
      id: provider.provider,
      name: provider.label,
      status: connection?.status === 'connected' ? 'connected' : 'disconnected',
      lastSync: connection?.lastSyncAt ?? null,
      category: CATEGORY[provider.provider] ?? 'Actividad',
      description: provider.enabled
        ? (DESCRIPTION[provider.provider] ?? `Conecta ${provider.label} a tu cuenta GoToGym.`)
        : (provider.disabledReason || 'Este proveedor aún no está disponible.'),
      providerKey: provider.provider,
      configurable: false,
      available: provider.enabled,
      disabledReason: provider.disabledReason,
    };
  });

const minutesLabel = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return hours > 0 ? `${hours} h ${rest} min` : `${rest} min`;
};

const positive = (value: unknown): number | null => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

/** Converts the metrics returned by a real sync into cards. Metrics the provider did not report are omitted. */
export const metricsFromSync = (payload: unknown): SmartwatchMetric[] => {
  const metrics = record(record(payload).metrics);
  const result: SmartwatchMetric[] = [];

  const resting = positive(metrics.resting_heart_rate_bpm);
  if (resting) {
    result.push({ id: 'heart_rate', title: 'Frecuencia cardiaca en reposo', value: `${Math.round(resting)} bpm`, note: 'Último dato del proveedor' });
  }
  const sleep = positive(metrics.sleep_minutes);
  if (sleep) {
    result.push({ id: 'sleep', title: 'Sueño', value: minutesLabel(sleep), note: 'Total de la última noche' });
  }
  const steps = positive(metrics.steps);
  if (steps) {
    const calories = positive(metrics.calories);
    const distance = positive(metrics.distance_m);
    const extra = [
      calories ? `${Math.round(calories)} kcal` : '',
      distance ? `${(distance / 1000).toFixed(1)} km` : '',
    ].filter(Boolean).join(' · ');
    result.push({ id: 'physical_activity', title: 'Actividad diaria', value: `${Math.round(steps).toLocaleString('es-CO')} pasos`, note: extra || 'Último dato del proveedor' });
  }
  const hrv = positive(metrics.hrv_ms);
  if (hrv) {
    result.push({ id: 'health_tracking', title: 'Variabilidad cardiaca (HRV)', value: `${Math.round(hrv)} ms`, note: 'Último dato del proveedor' });
  }
  return result;
};

export class DeviceError extends Error {
  constructor(message: string, public readonly status?: number, public readonly code?: string) { super(message); }
}

const friendlyError = (error: unknown, fallback: string): DeviceError => {
  const data = record(record(record(error).response).data);
  const status = record(record(error).response).status;
  return new DeviceError(text(data.error) || text(data.detail) || fallback, typeof status === 'number' ? status : undefined, text(data.error));
};

export const listDevices = async (): Promise<DevicesState> => {
  try {
    const data = (await api.get('/api/devices/')).data;
    if (!Array.isArray(data?.providers) || !Array.isArray(data?.connected)) throw new Error('Invalid devices response');
    return parseDevices(data);
  } catch (error) {
    throw friendlyError(error, 'No se pudieron cargar tus dispositivos en este momento.');
  }
};

export const syncDevice = async (provider: string): Promise<SmartwatchMetric[]> => {
  try {
    const data = (await api.post(`/api/devices/${encodeURIComponent(provider)}/sync/`)).data;
    if (data?.ok === false) throw new DeviceError('El proveedor no completó la sincronización.');
    return metricsFromSync(data);
  } catch (error) {
    if (error instanceof DeviceError) throw error;
    throw friendlyError(error, 'No se pudo sincronizar el dispositivo.');
  }
};

/**
 * Starts the provider's real OAuth flow. The central API answers with its authorize path;
 * only a relative `/oauth/...` path is accepted so the browser never leaves for an unexpected address.
 */
export const connectDevice = async (provider: string): Promise<string> => {
  try {
    const response = record((await api.post(`/api/devices/${encodeURIComponent(provider)}/connect/`)).data);
    const path = text(response.redirect_url);
    const token = getAuthToken();
    if (!/^\/oauth\/[a-z_]+\/authorize\/$/.test(path) || !token) throw new DeviceError('No se pudo iniciar la conexión.');
    return `${getApiBaseUrl().replace(/\/$/, '')}${path}?token=${encodeURIComponent(token)}`;
  } catch (error) {
    if (error instanceof DeviceError) throw error;
    throw friendlyError(error, 'No se pudo iniciar la conexión.');
  }
};

/** Disconnects only the selected provider in the authenticated central account. */
export const disconnectDevice = async (provider: string): Promise<void> => {
  try {
    const data = record((await api.post(`/api/devices/${encodeURIComponent(provider)}/disconnect/`)).data);
    if (data.status !== 'disconnected' || data.provider !== provider) throw new DeviceError('No pudimos confirmar la desconexión.');
  } catch (error) {
    if (error instanceof DeviceError) throw error;
    throw friendlyError(error, 'No se pudo desconectar el dispositivo.');
  }
};
export const deviceProviderName = (provider: string) => ({apple_health:'Apple Health',google_health:'Google Health',garmin:'Garmin',whoop:'WHOOP',fitbit:'Fitbit'} as Record<string,string>)[provider] || 'Dispositivo conectado';
export const deviceSyncDate = (value?: string | null) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('es-CO',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Bogota'}).format(new Date(value)) : 'Sin fecha registrada';
