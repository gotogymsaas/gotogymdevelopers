import { api } from '../services/api';
import { connectDevice, metricsFromSync, parseDevices, toIntegrations } from '../services/devicesService';

jest.mock('../services/api', () => ({ api: { post: jest.fn(), get: jest.fn() }, getApiBaseUrl: () => 'https://api.example' }));
jest.mock('../../auth/rbac', () => ({ getAuthToken: jest.fn(() => 'central-token') }));

const payload = {
  providers: [
    { provider: 'google_health', label: 'Google Health', enabled: true, disabled_reason: '' },
    { provider: 'garmin', label: 'Garmin', enabled: false, disabled_reason: 'Próximamente (Garmin en configuración).' },
  ],
  connected: [{ provider: 'google_health', status: 'connected', last_sync_at: '2026-12-05T10:00:00Z' }],
};

describe('devicesService', () => {
  test('construye el marketplace solo con los proveedores reales de la API central', () => {
    const integrations = toIntegrations(parseDevices(payload));
    expect(integrations.map(item => item.id)).toEqual(['google_health', 'garmin']);
    expect(integrations[0]).toMatchObject({ status: 'connected', lastSync: '2026-12-05T10:00:00Z' });
    expect(integrations[1]).toMatchObject({ status: 'disconnected', description: 'Próximamente (Garmin en configuración).' });
    expect(integrations.every(item => item.configurable === false)).toBe(true);
  });

  test('convierte solo las métricas que el proveedor reportó', () => {
    const cards = metricsFromSync({ metrics: { steps: 8450, calories: 2100.4, distance_m: 6200, sleep_minutes: 450, resting_heart_rate_bpm: null, hrv_ms: 0 } });
    expect(cards.map(card => card.id)).toEqual(['sleep', 'physical_activity']);
    expect(cards[0]?.value).toBe('7 h 30 min');
    expect(cards[1]?.note).toBe('2100 kcal · 6.2 km');
    expect(metricsFromSync({ metrics: {} })).toEqual([]);
    expect(metricsFromSync(null)).toEqual([]);
  });

  test('conectar devuelve la URL de autorización del proveedor con la sesión', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: { redirect_url: '/oauth/google_health/authorize/' } });
    expect(await connectDevice('google_health')).toBe('https://api.example/oauth/google_health/authorize/?token=central-token');
  });

  test('rechaza una redirección que no sea la ruta de autorización esperada', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: { redirect_url: 'https://evil.example/steal' } });
    await expect(connectDevice('google_health')).rejects.toThrow('No se pudo iniciar la conexión.');
  });

  test('un proveedor no habilitado muestra el motivo que da la API', async () => {
    (api.post as jest.Mock).mockRejectedValue({ response: { data: { detail: 'Próximamente (WHOOP en configuración).' } } });
    await expect(connectDevice('whoop')).rejects.toThrow('Próximamente (WHOOP en configuración).');
  });
});
