import { useState, useEffect, useRef, useCallback } from 'react';
import type { Integration, BodyGraphData, IntegrationStatus } from '../types/types';
import { DeviceError, connectDevice, disconnectDevice, listDevices, syncDevice, toIntegrations, type DevicesState } from '../src/services/devicesService';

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

export function useDeveloperDashboard(enabled=true) {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [uiState, setUiState] = useState<UIState>('initial');
  const [bodyGraph, setBodyGraph] = useState<BodyGraphData | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** ID de la integración que está procesando su Sync local */
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const [devices, setDevices] = useState<DevicesState | null>(null);

  const [devicesLoading,setDevicesLoading] = useState(true);
  const [devicesError,setDevicesError] = useState<string|null>(null);
  const [deviceNotice,setDeviceNotice] = useState<string|null>(null);
  const [deviceActionError,setDeviceActionError] = useState<string|null>(null);
  const actionLock = useRef(false);
  const loadGeneration = useRef(0);
  const loadDevices = useCallback(async () => {
    const generation=++loadGeneration.current;
    if(!enabled){setDevices(null);setIntegrations([]);setDevicesLoading(false);setDevicesError(null);return false;}
    setDevicesLoading(true);setDevicesError(null);
    try {
      const state=await listDevices();
      if(generation!==loadGeneration.current)return false;
      setDevices(state);setIntegrations(toIntegrations(state));return true;
    } catch {
      if(generation===loadGeneration.current){setDevices(null);setIntegrations([]);setDevicesError('No pudimos consultar tus conexiones.');setError('No pudimos consultar tus conexiones.');}
      return false;
    } finally {if(generation===loadGeneration.current)setDevicesLoading(false);}
  }, [enabled]);
  useEffect(() => {void loadDevices(); return ()=>{loadGeneration.current++;};}, [loadDevices]);
  const handleSelectSource = (id: string) => setSelectedSource(id);
  const manageDevice = async (id:string,action:'connect'|'sync'|'disconnect') => {
    if(!enabled || actionLock.current || devicesLoading || devicesError)return false;
    const provider=devices?.providers.find(p=>p.provider===id);
    const connected=devices?.connected.some(p=>p.provider===id&&p.status==='connected');
    if(!provider || (action!=='disconnect'&&!provider.enabled) || (action!=='connect'&&!connected))return false;
    actionLock.current=true;setSelectedSource(id);setSyncingId(id);setError(null);setDeviceNotice(null);setDeviceActionError(null);
    try {
      if(action==='connect'){const url=await connectDevice(id);window.location.assign(url);return true;}
      if(action==='disconnect'){await disconnectDevice(id);setDeviceNotice('Conexión retirada de GoToGym.');}
      else {const readings=await syncDevice(id);setDeviceNotice(readings.length?'Sincronización completada. Consulta tus indicadores en Mis dispositivos.':'Sincronización completada sin indicadores disponibles.');}
      await loadDevices();return true;
    } catch(e) {
      const message=e instanceof DeviceError && e.status===402?'La sincronización requiere Premium o un periodo de prueba activo.':e instanceof DeviceError && e.code==='google_health_reauthentication_required'?'Renueva el permiso de Google Health con Volver a conectar.':'No pudimos confirmar la operación. Actualiza las conexiones y vuelve a intentarlo.';
      setError(message);setDeviceActionError(message);return false;
    } finally {actionLock.current=false;setSyncingId(null);}
  };
  const syncIntegration = (id:string) => {void manageDevice(id,integrations.some(p=>p.id===id&&p.status==='connected')?'sync':'connect');};
  const refreshDevices = async () => {if(actionLock.current)return;setDeviceActionError(null);setDeviceNotice(null);setError(null);await loadDevices();};

  const handleSync = async () => {
    if (!enabled || !selectedSource) return;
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
    syncingId, devicesLoading, devicesError, deviceNotice, deviceActionError, manageDevice, refreshDevices,
  };
}
