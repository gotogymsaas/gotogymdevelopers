import { ServiceStatusPanel } from './ServiceStatusPanel';
import React, { useEffect, useRef, useState } from 'react';
import { deviceSyncDate } from '../../src/services/devicePresentation';
import type { Integration } from '../../types/types';
import { useIntegrationsMarketplace } from '../../hooks/useIntegrationsMarketplace';

interface IntegrationsMarketplaceSectionProps {
  integrations: Integration[];
  selectedSource: string | null;
  uiState: string;
  onSelect: (id: string) => void;
  onConnect: (id: string) => void;
  notice?: string | null;
  syncingId?: string | null;
  highlightedId?: string | null;
  /** Personal: only the person's own devices, in plain words. Business: service status, API and integrations. */
  experience?: 'personal' | 'business';
  devicesLoading?:boolean; devicesError?:string|null; deviceNotice?:string|null; deviceActionError?:string|null;
  onRefresh?:()=>void; onManage?:(id:string,action:'connect'|'sync'|'disconnect')=>Promise<boolean>;
}

const providerInitial = (name: string): string =>
  name
    .split(/\s+/)
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const statusLabel: Record<Integration['status'], string> = {
  connected: 'Conectada',
  disconnected: 'Desconectada',
  syncing: 'Sincronizando',
  error: 'Error',
  syncing_error: 'Error de sync',
  timeout: 'Timeout',
  pending_review: 'En revision',
  failed: 'Fallida',
  unauthorized: 'Sin autorización',
};

const BusinessMarketplaceSection: React.FC<IntegrationsMarketplaceSectionProps> = ({
  integrations,
  selectedSource,
  uiState,
  onSelect,
  onConnect,
  notice = null,
  syncingId,
  highlightedId,
  experience = 'business',
}) => {
  const personal = experience === 'personal';
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const marketplace = useIntegrationsMarketplace({
    integrations,
    selectedSource,
    onSelect,
    onConnect,
  });

  useEffect(() => {
    if (!highlightedId) {
      return;
    }

    cardRefs.current.get(highlightedId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlightedId]);

  return (
    <section className="gtg-integrations-marketplace">
      {!personal && <ServiceStatusPanel />}
      {notice && <p role="alert" className="gtg-smartwatch-error">{notice}</p>}
      <div className="gtg-section-header gtg-integrations-header">
        <div>
          <p className="gtg-section-kicker">{personal ? 'Mis dispositivos' : 'Integraciones'}</p>
          <h2 className="gtg-section-title">{personal ? 'Conecta tus apps de salud' : 'Marketplace'}</h2>
          <p className="gtg-section-desc">
            {personal
              ? 'Conecta tu reloj o tu app de salud para que tu Quantum Coach te conozca mejor. Puedes desconectarlos cuando quieras.'
              : 'Catálogo operativo para conectar fuentes de salud, actividad y bienestar con GoToGym Developers.'}
          </p>
        </div>
        <div className="gtg-integrations-summary" aria-label="Resumen de integraciones">
          <span>{marketplace.connectedCount} conectadas</span>
          <span>{integrations.length} disponibles</span>
        </div>
      </div>

      <div className="gtg-integrations-toolbar" aria-label="Filtros de integraciones">
        <button
          className={`gtg-filter-chip${marketplace.activeFilter === 'all' ? ' active' : ''}`}
          onClick={() => marketplace.setActiveFilter('all')}
        >
          Todas
        </button>
        {marketplace.categories.map(category => (
          <button
            key={category}
            className={`gtg-filter-chip${marketplace.activeFilter === category ? ' active' : ''}`}
            onClick={() => marketplace.setActiveFilter(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="gtg-integrations-grid">
        {marketplace.visibleIntegrations.map(integration => {
          const isSyncing = syncingId === integration.id || integration.status === 'syncing';
          const isSelected = selectedSource === integration.id;
          const isConfigured = marketplace.configuredId === integration.id;

          return (
            <article
              key={integration.id}
              ref={el => {
                if (el) {
                  cardRefs.current.set(integration.id, el);
                } else {
                  cardRefs.current.delete(integration.id);
                }
              }}
              className={[
                'gtg-integration-card',
                isSelected ? ' selected' : '',
                highlightedId === integration.id ? ' highlighted' : '',
              ].filter(Boolean).join(' ')}
            >
              <div className="gtg-integration-card-head">
                <div className="gtg-integration-provider">
                  <span className="gtg-integration-provider-mark">{providerInitial(integration.name)}</span>
                  <div>
                    <h3>{integration.name}</h3>
                    <span>{integration.providerKey ?? integration.id}</span>
                  </div>
                </div>
                <span className={`gtg-badge ${integration.status}`}>
                  <span className={`status-dot ${integration.status}`} />
                  {statusLabel[integration.status]}
                </span>
              </div>

              <p className="gtg-integration-description">{integration.description}</p>

              <div className="gtg-integration-meta">
                <span>{integration.category}</span>
                <span>
                  {integration.lastSync
                    ? new Date(integration.lastSync).toLocaleDateString('es-CO', {
                        month: 'short',
                        day: 'numeric',
                      })
                    : 'Sin sincronizar'}
                </span>
              </div>

              <div className="gtg-integration-actions">
                <button
                  className="gtg-btn gtg-btn-primary"
                  disabled={isSyncing || uiState === 'loading'}
                  onClick={() => marketplace.connectIntegration(integration.id)}
                >
                  {isSyncing ? 'Conectando...' : integration.status === 'connected' ? 'Reconectar' : 'Conectar'}
                </button>
                <button
                  className="gtg-btn gtg-btn-secondary"
                  disabled={!integration.configurable}
                  onClick={() => marketplace.configureIntegration(integration.id)}
                >
                  {isConfigured ? 'Configurada' : 'Configurar'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

const PersonalConnections:React.FC<IntegrationsMarketplaceSectionProps>=({integrations,devicesLoading=false,devicesError,deviceNotice,deviceActionError,onRefresh,onManage,onConnect,syncingId,highlightedId})=>{
 const [confirm,setConfirm]=useState<string|null>(null);
 const personalCards=useRef(new Map<string,HTMLElement>());
 useEffect(()=>{if(highlightedId){setFilter('all');const timer=setTimeout(()=>personalCards.current.get(highlightedId)?.scrollIntoView?.({block:'center',behavior:'auto'}),50);return()=>clearTimeout(timer);}},[highlightedId]);
 const [filter,setFilter]=useState<'all'|'connected'|'available'|'soon'>('all');
 const connected=integrations.filter(p=>p.status==='connected');
 const available=integrations.filter(p=>p.available===true&&p.status!=='connected');
 const soon=integrations.filter(p=>p.available!==true&&p.status!=='connected');
 const rows=(filter==='connected'?connected:filter==='available'?available:filter==='soon'?soon:[...connected,...available,...soon]);
 const busy=devicesLoading||Boolean(syncingId)||Boolean(devicesError)||Boolean(deviceActionError);
 const manage=async(id:string,action:'connect'|'sync'|'disconnect')=>{if(busy)return;if(onManage){await onManage(id,action);}else if(action!=='disconnect')onConnect(id);setConfirm(null);};
 return <section className="gtg-device-center" aria-labelledby="connections-title">
  <header className="gtg-device-header"><div><h2 id="connections-title">Conecta tus apps de salud</h2><p>Elige qué fuentes comparten información con GoToGym. Consulta tus indicadores en Mis dispositivos.</p></div><button type="button" className="gtg-btn gtg-btn-secondary" disabled={devicesLoading||Boolean(syncingId)} onClick={()=>{setConfirm(null);onRefresh?.();}}>Actualizar conexiones</button></header>
  {devicesLoading&&<p role="status">Consultando conexiones…</p>}
  {devicesError&&<div className="gtg-device-state" role="alert"><h3>No pudimos consultar tus conexiones</h3><button className="gtg-btn gtg-btn-secondary" onClick={onRefresh}>Reintentar</button></div>}
  {deviceActionError&&<div role="alert" className="gtg-device-state"><p>{deviceActionError}</p><button className="gtg-btn gtg-btn-secondary" onClick={onRefresh}>Actualizar conexiones</button></div>}
  {deviceNotice&&<p role="status" className="gtg-device-notice">{deviceNotice}</p>}
  {!devicesLoading&&!devicesError&&<>
   <div className="gtg-device-counts">{([['connected',connected.length,'Conectadas'],['available',available.length,'Disponibles para conectar'],['soon',soon.length,'No habilitadas']] as const).map(([id,n,label])=><button key={id} type="button" aria-pressed={filter===id} onClick={()=>{setFilter(filter===id?'all':id);setConfirm(null);}}><strong>{n}</strong><span>{label}</span></button>)}</div>
   <div className="gtg-device-actions"><h3>{filter==='all'?'Tus fuentes de información':filter==='connected'?'Conexiones activas':filter==='available'?'Servicios disponibles':'Servicios no habilitados'}</h3>{filter!=='all'&&<button className="gtg-btn gtg-btn-secondary" onClick={()=>setFilter('all')}>Ver todas</button>}</div>
   {!rows.length&&<p className="gtg-device-state" role="status">No hay fuentes en esta categoría.</p>}
   <div className="gtg-device-provider-grid">{rows.map(p=>{
     const active=p.status==='connected', ready=p.available===true, working=syncingId===p.id;
     return <article className={"gtg-device-provider"+(highlightedId===p.id?" gtg-device-highlight":"")} key={p.id} ref={el=>{if(el)personalCards.current.set(p.id,el);else personalCards.current.delete(p.id);}}><div className="gtg-device-actions"><h3>{p.name}</h3><span className={'gtg-device-label '+(active?'is-active':'')}>{active?'Conectada':ready?'Disponible':'No habilitada'}</span></div>
      <p>{p.description}</p>{active&&<p>Última sincronización registrada: {deviceSyncDate(p.lastSync)}</p>}
      {active&&!ready&&<p>La conexión está registrada, pero este proveedor no está habilitado para nuevas operaciones.</p>}
      <div className="gtg-device-actions">{active?<><button type="button" className="gtg-btn gtg-btn-primary" disabled={busy||!ready} onClick={()=>void manage(p.id,'sync')}>{working?'Procesando…':'Sincronizar'}</button><button type="button" className="gtg-btn gtg-btn-secondary" disabled={busy||!ready} onClick={()=>void manage(p.id,'connect')}>Volver a conectar</button>{onManage&&<button type="button" className="gtg-btn gtg-btn-secondary" disabled={busy} onClick={()=>setConfirm(p.id)}>Desconectar</button>}<a href="/smartwatch">Ver mis indicadores</a></>:ready?<button type="button" className="gtg-btn gtg-btn-primary" disabled={busy} onClick={()=>void manage(p.id,'connect')}>{working?'Conectando…':'Conectar'}</button>:<span className="gtg-device-muted">Todavía no se puede conectar.</span>}</div>
      {confirm===p.id&&<div className="gtg-device-confirm"><h4>¿Desconectar {p.name}?</h4><p>GoToGym retirará las credenciales guardadas para esta fuente. Esto no elimina necesariamente los datos anteriores ni cancela permisos en el proveedor externo.</p><div className="gtg-device-actions"><button className="gtg-btn gtg-btn-danger" disabled={busy} onClick={()=>void manage(p.id,'disconnect')}>Confirmar desconexión</button><button className="gtg-btn gtg-btn-secondary" disabled={Boolean(syncingId)} onClick={()=>setConfirm(null)}>Cancelar</button></div></div>}
     </article>;
   })}</div>
  </>}
  <details className="gtg-device-help"><summary>Conexiones y privacidad</summary><p>Conectar una fuente no garantiza que todos los indicadores estén disponibles. La sincronización depende de los permisos, el proveedor y tu plan. Puedes retirar cada conexión cuando quieras.</p><a href="/consents">Gestionar permisos de aplicaciones</a></details>
 </section>;
};
export const IntegrationsMarketplaceSection:React.FC<IntegrationsMarketplaceSectionProps>=props=>props.experience==='personal'?<PersonalConnections {...props}/>:<BusinessMarketplaceSection {...props}/>;
