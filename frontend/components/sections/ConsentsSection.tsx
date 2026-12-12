import React, { useState } from 'react';
import { useConsents } from '../../hooks/useConsents';
import { RetryNotice } from '../RetryNotice';
import type { ConsentAuditAction, ConsentStatus, IntegrationConsent } from '../../types/types';

const statusLabels: Record<ConsentStatus, string> = { pending:'Por revisar', authorized:'Autorizado', rejected:'Rechazado', revoked:'Revocado' };
const actionLabels: Record<ConsentAuditAction, string> = { 'consent.requested':'Solicitud recibida', 'consent.authorized':'Acceso autorizado', 'consent.rejected':'Solicitud rechazada', 'consent.revoked':'Acceso retirado' };
const scopeLabels: Record<string, string> = {
  'profile.read':'Consultar tu perfil', 'wellbeing.read':'Consultar información de bienestar',
  'metrics.read':'Consultar tus indicadores', 'analytics.read':'Consultar análisis e indicadores agregados',
  'organization.read':'Consultar información de la organización', 'devices.read':'Consultar datos de dispositivos',
  'documents.read':'Consultar documentos autorizados', 'openid':'Identificar tu cuenta',
};
const scopeLabel = (scope: string) => Object.prototype.hasOwnProperty.call(scopeLabels,scope) ? scopeLabels[scope] : 'Permiso no reconocido: ' + scope;
const formatDate = (value?: string) => {
  if (!value || !Number.isFinite(Date.parse(value))) return 'Fecha no disponible';
  return new Intl.DateTimeFormat('es-CO',{year:'numeric',month:'short',day:'numeric',timeZone:/^\d{4}-\d{2}-\d{2}$/.test(value)?'UTC':'America/Bogota'}).format(new Date(value));
};
const statusDate = (c: IntegrationConsent) => c.status === 'authorized' ? c.authorizedAt : c.status === 'rejected' ? c.rejectedAt : c.status === 'revoked' ? c.revokedAt : c.requestedAt;
type Filter = 'all' | 'authorized' | 'pending' | 'inactive';
type Action = 'authorize' | 'reject' | 'revoke';
const filterLabels: Record<Filter,string> = { all:'Todos',authorized:'Autorizados',pending:'Por revisar',inactive:'Retirados o rechazados' };
const actionNames: Record<Action,string> = {authorize:'Autorizar acceso',reject:'Rechazar solicitud',revoke:'Retirar acceso'};

export const ConsentsSection: React.FC = () => {
  const { authorize, consents, counts, error, actionError, historyError, notice, reload, historyLoadingId, loadHistory, closeHistory, loading, reject, revoke, savingId, selectedHistory } = useConsents();
  const [filter,setFilter] = useState<Filter>('all');
  const [historyId,setHistoryId] = useState<string|null>(null);
  const [confirm,setConfirm] = useState<{id:string;action:Action}|null>(null);
  const blocked = loading || Boolean(savingId) || Boolean(error) || Boolean(actionError);
  const visible = consents.filter(c => filter === 'all' || (filter === 'inactive' ? c.status === 'rejected' || c.status === 'revoked' : c.status === filter));
  const refresh = () => { setConfirm(null); setHistoryId(null); void reload(); };
  const toggleHistory = (id:string) => {
    if (historyId === id) { setHistoryId(null); closeHistory(); return; }
    setHistoryId(id); void loadHistory(id);
  };
  const execute = async (id:string,action:Action) => {
    if (blocked) return;
    const fn = {authorize,reject,revoke}[action];
    const ok = await fn(id);
    setConfirm(null);
    setHistoryId(ok?id:null);
  };
  return <section className="gtg-consents-section gtg-permission-center" aria-labelledby="permissions-title">
    <header className="gtg-permission-header">
      <div><h2 id="permissions-title">Mis permisos</h2><p>Decide qué aplicaciones pueden consultar tu información y retira su acceso cuando lo necesites.</p></div>
      <button type="button" className="gtg-btn gtg-btn-secondary" disabled={loading || Boolean(savingId)} onClick={refresh}><span aria-hidden="true">↻</span><span>{loading?' Consultando…':' Actualizar permisos'}</span></button>
    </header>
    {loading && <p role="status">Consultando tus permisos…</p>}
    {error && <RetryNotice message={error} onRetry={refresh} busy={loading}/>}
    {actionError && <RetryNotice message={actionError} onRetry={refresh} busy={loading}/>}
    {notice && <p className="gtg-permission-notice" role="status">{notice}</p>}
    {!loading && !error && <>
      {consents.length === 0 ? <div className="gtg-permission-empty">
        <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-3.8 8-11V5l-8-3-8 3v6c0 7.2 8 11 8 11z"/><path d="m9 12 2 2 4-4"/></svg>
        <h3>Aún no tienes permisos registrados</h3><p>Cuando una aplicación solicite acceso a tu información a través de Developers, podrás revisar aquí sus permisos y el historial de tus decisiones.</p>
        <a className="gtg-btn gtg-btn-primary" href="/integrations">Explorar conexiones</a>
        <small>Esta lista no incluye necesariamente los permisos administrados por otros servicios, como los de tus dispositivos.</small>
      </div> : <>
        <div className="gtg-permission-summary" aria-label="Resumen de permisos">
          {([['authorized',counts.authorized,'Autorizados'],['pending',counts.pending,'Por revisar'],['inactive',counts.inactive,'Retirados o rechazados']] as const).map(([key,count,label])=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>{setFilter(filter===key?'all':key);setConfirm(null);}}><strong>{count}</strong><span>{label}</span></button>)}
        </div>
        <div className="gtg-permission-filter"><label htmlFor="permission-filter">Mostrar permisos</label><select id="permission-filter" value={filter} onChange={e=>{setFilter(e.target.value as Filter);setConfirm(null);}}>{Object.entries(filterLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
        {visible.length===0 && <p role="status">No hay permisos en esta categoría. <button type="button" className="gtg-btn gtg-btn-secondary" onClick={()=>setFilter('all')}>Ver todos</button></p>}
        <div className="gtg-consents-grid">
          {visible.map(c => {
            const isConfirm = confirm?.id===c.id;
            const isHistory = historyId===c.id;
            const knownScopes = c.requestedScopes.every(scope=>Object.prototype.hasOwnProperty.call(scopeLabels,scope));
            const history = selectedHistory?.id===c.id ? selectedHistory.history : null;
            return <article key={c.id} className={'gtg-consent-card '+c.status}>
              <div className="gtg-consent-card-head"><div><h3>{c.integrationName}</h3><p className="gtg-consent-owner">{c.ownerCompany}</p></div><span className={'gtg-consent-status '+c.status}>{statusLabels[c.status]}</span></div>
              <p className="gtg-permission-date">{statusLabels[c.status]} · {formatDate(statusDate(c))}</p>
              <div><h4>{c.status==='authorized'?'Permisos autorizados':'Permisos solicitados'}</h4>
                {c.requestedScopes.length ? <ul className="gtg-permission-scopes">{c.requestedScopes.map(scope=><li key={scope}>{scopeLabel(scope)}</li>)}</ul> : <p>No se recibió el detalle de los permisos.</p>}
              </div>
              {!knownScopes && <p role="status">Hay permisos que no reconocemos. Revisa la solicitud original antes de autorizar.</p>}
              <div className="gtg-consent-actions">
                {c.status!=='authorized' && <button type="button" className="gtg-btn gtg-btn-primary" disabled={blocked || !knownScopes || !c.requestedScopes.length} onClick={()=>setConfirm({id:c.id,action:'authorize'})}>{c.status==='pending'?'Revisar y autorizar':'Volver a autorizar'}</button>}
                {c.status==='pending' && <button type="button" className="gtg-btn gtg-btn-secondary" disabled={blocked} onClick={()=>setConfirm({id:c.id,action:'reject'})}>Rechazar</button>}
                {c.status==='authorized' && <button type="button" className="gtg-btn gtg-btn-secondary" disabled={blocked} onClick={()=>setConfirm({id:c.id,action:'revoke'})}>Retirar acceso</button>}
                <button type="button" className="gtg-btn gtg-btn-secondary" aria-expanded={isHistory} aria-controls={'history-'+c.id} disabled={Boolean(savingId)} onClick={()=>toggleHistory(c.id)}>{isHistory?'Ocultar historial':'Ver historial'}</button>
              </div>
              {isConfirm && confirm && <div className="gtg-permission-confirm" role="group" aria-label="Confirmar decisión"><h4>{actionNames[confirm.action]} a {c.integrationName}</h4>
                <p>{confirm.action==='authorize'?'La aplicación podrá solicitar acceso a los datos indicados arriba, según los permisos y políticas aplicables.':confirm.action==='revoke'?'Retirarás la autorización en Developers. La aplicación podría conservar información que ya recibió.':'La solicitud no quedará autorizada.'}</p>
                <div className="gtg-consent-actions"><button type="button" className={'gtg-btn '+(confirm.action==='authorize'?'gtg-btn-primary':'gtg-btn-danger')} disabled={blocked} onClick={()=>void execute(c.id,confirm.action)}>{savingId===c.id?'Procesando…':'Confirmar '+actionNames[confirm.action].toLowerCase()}</button><button type="button" className="gtg-btn gtg-btn-secondary" disabled={Boolean(savingId)} onClick={()=>setConfirm(null)}>Cancelar</button></div>
              </div>}
              {isHistory && <div id={'history-'+c.id} className="gtg-permission-history"><h4>Historial de decisiones</h4>
                {historyLoadingId===c.id?<p role="status">Consultando historial…</p>:historyError?<RetryNotice message={historyError} onRetry={()=>void loadHistory(c.id)}/>:history && (history.length?<ol className="gtg-permission-timeline">{history.map(event=><li key={event.id}><strong>{actionLabels[event.action]??'Cambio registrado'}</strong><small>{formatDate(event.createdAt)}</small></li>)}</ol>:<p>No hay eventos de historial disponibles.</p>)}
              </div>}
            </article>;
          })}
        </div>
      </>}
      <details className="gtg-permission-help"><summary>¿Cómo funcionan los permisos?</summary><p>Las aplicaciones externas solicitan acceso a categorías específicas de datos. Puedes revisar y retirar las autorizaciones registradas en Developers. Retirar un permiso no elimina necesariamente la información que una aplicación recibió antes.</p><p>Los permisos de tus dispositivos y otras fuentes se administran en sus secciones correspondientes.</p><a href="/smartwatch">Ver mis dispositivos</a></details>
    </>}
  </section>;
};
