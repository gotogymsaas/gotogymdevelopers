import { useCallback, useEffect, useRef, useState } from 'react';
import type { SmartwatchMetric } from '../types/types';
import { DeviceError, listDevices, syncDevice, type DeviceConnection } from '../src/services/devicesService';
interface UseSmartwatchMetricsOptions { enabled?: boolean; }
export function useSmartwatchMetrics({enabled=true}:UseSmartwatchMetricsOptions={}) {
  const [metrics,setMetrics]=useState<SmartwatchMetric[]>([]);
  const [loading,setLoading]=useState(enabled);
  const [error,setError]=useState<string|null>(null);
  const [errorKind,setErrorKind]=useState<'premium'|'reauth'|'list'|'sync'|null>(null);
  const [connections,setConnections]=useState<DeviceConnection[]|null>(null);
  const [connectedProvider,setConnectedProvider]=useState<string|null>(null);
  const generation=useRef(0);
  const loadMetrics=useCallback(async (preferred?:string)=>{
    if(!enabled)return;
    const current=++generation.current;
    setLoading(true);setError(null);setErrorKind(null);setMetrics([]);
    let stage:'list'|'sync'='list';
    try {
      const state=await listDevices();
      if(current!==generation.current)return;
      const connected=state.connected.filter(p=>p.status==='connected');
      setConnections(connected);
      const active=connected.find(p=>p.provider===preferred)||connected[0];
      setConnectedProvider(active?.provider??null);
      if(active){stage='sync';const readings=await syncDevice(active.provider);if(current===generation.current)setMetrics(readings);}
    }catch(e){
      if(current!==generation.current)return;
      const message=e instanceof DeviceError?e.message:'No se pudieron cargar tus métricas en este momento. Inténtalo de nuevo.';
      if(stage==='list'){setConnections(null);setConnectedProvider(null);}
      setError(message);
      setErrorKind(stage==='list'?'list':e instanceof DeviceError&&(e.status===402||/requiere premium/i.test(message))?'premium':e instanceof DeviceError&&e.code==='google_health_reauthentication_required'?'reauth':'sync');
    }finally{if(current===generation.current)setLoading(false);}
  },[enabled]);
  useEffect(()=>{if(!enabled){setLoading(false);setMetrics([]);setConnections(null);setConnectedProvider(null);return;}void loadMetrics();return()=>{generation.current++;};},[enabled,loadMetrics]);
  return {metrics,loading,error,errorKind,connections,connectedProvider,reloadMetrics:loadMetrics};
}
