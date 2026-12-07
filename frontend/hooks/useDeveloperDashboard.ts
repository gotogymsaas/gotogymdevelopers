import { useState, useEffect } from 'react';
import type { Integration, BodyGraphData, IntegrationStatus } from '../types/types';
import { DeviceError, connectDevice, listDevices, syncDevice, toIntegrations, type DevicesState } from '../src/services/devicesService';

const API_URL = import.meta.env.VITE_API_URL ?? '';

/** Estados posibles al hacer Sync (nunca "connected") */
export const NON_CONNECTED_STATUSES: IntegrationStatus[] = [
  'disconnected',
  'syncing_error',
  'timeout',
  'pending_review',
  'failed',
  'unauthorized',
  'error',
];

type UIState = 'initial' | 'loading' | 'success' | 'error';

type ApiResponse<T> = { success: boolean; data: T };

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  // Desenvolver {success, data} si existe
  return (json && typeof json === 'object' && 'data' in json)
    ? (json as ApiResponse<T>).data
    : json as T;
}

export function useDeveloperDashboard() {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [uiState, setUiState] = useState<UIState>('initial');
  const [bodyGraph, setBodyGraph] = useState<BodyGraphData | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** ID de la integración que está procesando su Sync local */
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const [devices, setDevices] = useState<DevicesState | null>(null);

  const loadDevices = () => listDevices()
    .then(state => { setDevices(state); setIntegrations(toIntegrations(state)); })
    .catch(e => setError(e instanceof DeviceError ? e.message : 'Error al cargar integraciones.'));

  useEffect(() => { void loadDevices(); }, []);

  const handleSelectSource = (id: string) => setSelectedSource(id);

  /**
   * Connects the provider through its real OAuth flow, or syncs it when it is already connected.
   * Providers the central API has not enabled explain why instead of failing silently.
   */
  const syncIntegration = (id: string) => {
    setSelectedSource(id);
    setError(null);
    const provider = devices?.providers.find(item => item.provider === id);
    if (provider && !provider.enabled) {
      setError(provider.disabledReason || 'Este proveedor aún no está disponible.');
      return;
    }
    const connected = integrations.find(item => item.id === id)?.status === 'connected';
    setSyncingId(id);
    const run = connected
      ? syncDevice(id).then(() => loadDevices())
      : connectDevice(id).then(url => { window.location.assign(url); });
    run
      .catch(e => setError(e instanceof DeviceError ? e.message : 'No se pudo completar la acción.'))
      .finally(() => setSyncingId(null));
  };

  const handleSync = async () => {
    if (!selectedSource) return;
    setUiState('loading');
    setError(null);
    try {
      await apiFetch(`${API_URL}/api/integrations/${selectedSource}/sync`, { method: 'POST' });
      const data = await apiFetch<BodyGraphData>(`${API_URL}/api/bodygraph/${selectedSource}`);
      setBodyGraph(data);
      setUiState('success');
    } catch {
      setError('Error al sincronizar la fuente.');
      setUiState('error');
    }
  };

  return {
    integrations,
    selectedSource,
    setSelectedSource: handleSelectSource,
    uiState,
    bodyGraph,
    error,
    handleSync,
    syncIntegration,
    syncingId,
  };
}
