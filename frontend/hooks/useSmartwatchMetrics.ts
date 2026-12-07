import { useCallback, useEffect, useState } from 'react';
import type { SmartwatchMetric } from '../types/types';
import { DeviceError, listDevices, syncDevice } from '../src/services/devicesService';

interface UseSmartwatchMetricsOptions {
  enabled?: boolean;
}

/**
 * Metrics come only from a provider the person has really connected: the hook lists their
 * connected devices in the central API and syncs the first one. No connected device means
 * no metrics (an empty list), never invented readings.
 */
export function useSmartwatchMetrics(options: UseSmartwatchMetricsOptions = {}) {
  const { enabled = true } = options;
  const [metrics, setMetrics] = useState<SmartwatchMetric[]>([]);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);
  const [connectedProvider, setConnectedProvider] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    try {
      const { connected } = await listDevices();
      const active = connected.find(item => item.status === 'connected');
      setConnectedProvider(active?.provider ?? null);
      setMetrics(active ? await syncDevice(active.provider) : []);
    } catch (e) {
      setMetrics([]);
      setError(e instanceof DeviceError ? e.message : 'No se pudieron cargar tus métricas en este momento. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void loadMetrics();
  }, [enabled, loadMetrics]);

  return { metrics, loading, error, connectedProvider, reloadMetrics: loadMetrics };
}
