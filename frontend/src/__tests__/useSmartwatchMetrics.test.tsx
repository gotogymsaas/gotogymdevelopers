import { renderHook, waitFor } from '@testing-library/react';
import { useSmartwatchMetrics } from '../../hooks/useSmartwatchMetrics';

describe('useSmartwatchMetrics', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('usa datos de API cuando la respuesta es correcta', async () => {
    const apiData = [
      {
        id: 'heart_rate',
        title: 'Ritmo cardiaco',
        value: '72 bpm',
        note: 'Lectura API',
      },
    ];

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: apiData }),
    } as Response);

    window.sessionStorage.setItem('gotogym_session', JSON.stringify({
      token: 'valid-jwt',
      role: 'user',
    }));

    const { result } = renderHook(() => useSmartwatchMetrics());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.dataSource).toBe('api');
    expect(result.current.metrics).toEqual(apiData);
    expect(result.current.error).toBeNull();
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/smartwatch/metrics', {
      headers: {
        Authorization: 'Bearer valid-jwt',
      },
    });
  });

  test('no inventa datos cuando falla la API: muestra error y ninguna metrica', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useSmartwatchMetrics());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.metrics).toEqual([]);
    expect(result.current.error).toMatch(/No se pudieron cargar tus métricas/i);
  });

  test('una cuenta sin dispositivo conectado no tiene metricas', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: [] }) } as Response);

    const { result } = renderHook(() => useSmartwatchMetrics());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.metrics).toEqual([]);
    expect(result.current.error).toBeNull();
  });
});
