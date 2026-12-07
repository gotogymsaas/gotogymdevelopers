import { renderHook, waitFor } from '@testing-library/react';
import { useSmartwatchMetrics } from '../../hooks/useSmartwatchMetrics';
import * as devices from '../services/devicesService';

jest.mock('../services/api', () => ({ api: { post: jest.fn(), get: jest.fn() }, getApiBaseUrl: () => 'https://api.example' }));

describe('useSmartwatchMetrics con conectores reales', () => {
  afterEach(() => jest.restoreAllMocks());

  test('sincroniza el dispositivo conectado y muestra sus métricas', async () => {
    const metrics = [{ id: 'sleep' as const, title: 'Sueño', value: '7 h 30 min', note: 'Total de la última noche' }];
    jest.spyOn(devices, 'listDevices').mockResolvedValue({
      providers: [],
      connected: [{ provider: 'google_health', status: 'connected', lastSyncAt: null }],
    });
    const sync = jest.spyOn(devices, 'syncDevice').mockResolvedValue(metrics);

    const { result } = renderHook(() => useSmartwatchMetrics());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(sync).toHaveBeenCalledWith('google_health');
    expect(result.current.metrics).toEqual(metrics);
    expect(result.current.error).toBeNull();
  });

  test('sin dispositivo conectado no hay métricas ni error ni sincronización', async () => {
    jest.spyOn(devices, 'listDevices').mockResolvedValue({ providers: [], connected: [] });
    const sync = jest.spyOn(devices, 'syncDevice');

    const { result } = renderHook(() => useSmartwatchMetrics());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(sync).not.toHaveBeenCalled();
    expect(result.current.metrics).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  test('si la API falla muestra el motivo y ninguna métrica inventada', async () => {
    jest.spyOn(devices, 'listDevices').mockResolvedValue({
      providers: [],
      connected: [{ provider: 'whoop', status: 'connected', lastSyncAt: null }],
    });
    jest.spyOn(devices, 'syncDevice').mockRejectedValue(new devices.DeviceError('Requiere Premium para sincronizar'));

    const { result } = renderHook(() => useSmartwatchMetrics());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.metrics).toEqual([]);
    expect(result.current.error).toBe('Requiere Premium para sincronizar');
  });
});
