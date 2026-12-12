import React from 'react';
import type { SmartwatchMetric, SmartwatchMetricId } from '../../types/types';
import { SmartwatchGrid } from './SmartwatchGrid';
import type { DeviceConnection } from '../../src/services/devicesService';
import { deviceProviderName, deviceSyncDate } from '../../src/services/devicePresentation';
interface SmartwatchSectionProps {
  metrics: SmartwatchMetric[]; loading?: boolean; error?: string|null; onRetry?: (provider?:string)=>void;
  preferredMetricId?: SmartwatchMetricId|null; connections?:DeviceConnection[]|null; connectedProvider?:string|null;
  errorKind?:'premium'|'reauth'|'list'|'sync'|null;
}
export const SmartwatchSection:React.FC<SmartwatchSectionProps>=({metrics,loading=false,error=null,onRetry,preferredMetricId=null,connections=null,connectedProvider=null,errorKind=null})=>{
  const active=connections?.find(p=>p.provider===connectedProvider);
  const premium=errorKind==='premium'||Boolean(error&&/requiere premium/i.test(error));
  return <section className="gtg-device-center" aria-labelledby="device-title">
    <header className="gtg-device-header"><div><h2 id="device-title">Mis dispositivos</h2><p>Tu actividad y tu descanso cuentan parte de tu historia. Explora los indicadores que has autorizado compartir.</p></div><a className="gtg-btn gtg-btn-secondary" href="/integrations">Gestionar conexiones</a></header>
    {active&&<article className="gtg-device-source"><div><span className="gtg-device-kicker">Fuente de información</span><h3>{deviceProviderName(active.provider)}</h3><p>Conexión registrada · Última sincronización registrada: {deviceSyncDate(active.lastSyncAt)}</p></div>
      {connections&&connections.length>1&&<label>Elegir fuente <select value={connectedProvider??''} disabled={loading} onChange={e=>onRetry?.(e.target.value)}>{connections.map(p=><option key={p.provider} value={p.provider}>{deviceProviderName(p.provider)}</option>)}</select></label>}
      {onRetry&&!premium&&<button type="button" className="gtg-btn gtg-btn-secondary" disabled={loading} onClick={()=>onRetry(connectedProvider??undefined)}>{loading?'Sincronizando…':'Sincronizar ahora'}</button>}
    </article>}
    {loading&&<p role="status" className="gtg-device-state">Consultando tus dispositivos e indicadores…</p>}
    {!loading&&premium&&<article className="gtg-device-state"><h3>Sincronización con Premium</h3><p>{active?'Tu dispositivo está conectado.':'La sincronización requiere acceso habilitado.'} Para consultar nuevos datos de tu dispositivo necesitas Premium o un periodo de prueba activo. Tus conexiones se administran por separado.</p><div className="gtg-device-actions"><a className="gtg-btn gtg-btn-primary" href="https://app.gotogym.store/pages/plans/Planes.html">Ver planes GoToGym</a><button type="button" className="gtg-btn gtg-btn-secondary" onClick={()=>onRetry?.(connectedProvider??undefined)}>Comprobar nuevamente</button></div></article>}
    {!loading&&error&&!premium&&<article className="gtg-device-state" role="alert"><h3>{errorKind==='reauth'?'Renueva la conexión':errorKind==='list'?'No pudimos consultar tus dispositivos':'No pudimos sincronizar tus datos'}</h3><p>{errorKind==='reauth'?'Vuelve a conectar el dispositivo desde Mis conexiones.':'Vuelve a intentarlo. Solo mostramos los indicadores que recibimos.'}</p><div className="gtg-device-actions">{onRetry&&<button type="button" className="gtg-btn gtg-btn-secondary" onClick={()=>onRetry(connectedProvider??undefined)}>Reintentar</button>}<a href="/integrations" className="gtg-btn gtg-btn-secondary">Mis conexiones</a></div></article>}
    {!loading&&!error&&metrics.length===0&&<article className="gtg-device-state"><h3>{active?'Aún no recibimos indicadores':'Aún no tienes dispositivos conectados'}</h3><p>{active?'Tu conexión está registrada, pero todavía no recibimos indicadores para mostrar.':'Si quieres conocer más sobre tu actividad y descanso, puedes conectar un servicio de salud disponible.'}</p><a className="gtg-btn gtg-btn-primary" href="/integrations">{active?'Revisar conexión':'Explorar conexiones'}</a></article>}
    {!loading&&!error&&metrics.length>0&&<><h3>Mis indicadores</h3><SmartwatchGrid metrics={metrics} detailsByMetric={{}} preferredMetricId={preferredMetricId}/></>}
    <details className="gtg-device-help"><summary>¿Qué información puedo consultar?</summary><p>Según el proveedor y los permisos que concedas, GoToGym puede recibir datos de actividad, sueño, frecuencia cardiaca y recuperación. No todos los dispositivos ofrecen todos los indicadores. Estos datos no sustituyen una valoración médica.</p><a href="/consents">Consultar permisos de aplicaciones</a></details>
  </section>;
};
