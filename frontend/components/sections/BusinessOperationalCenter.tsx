import {DocsLink} from '../layout/DocsLink';
import React,{useEffect,useState} from 'react';
import { EDITORIAL } from '../../src/content/editorial';
import {Link} from 'react-router-dom';
import {api} from '../../src/services/api';
import {listApplicationAccess,disableApplication,type ApplicationAccess} from '../../src/services/applicationsService';
import {listConsents} from '../../src/services/consentsService';
type Row=Record<string,unknown>;
const record=(v:unknown):Row=>v&&typeof v==='object'&&!Array.isArray(v)?v as Row:{};
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.map(record):[];
const fmt=(v:unknown,suffix='')=>typeof v==='number'&&Number.isFinite(v)?new Intl.NumberFormat('es-CO',{maximumFractionDigits:1}).format(v)+suffix:EDITORIAL.state.unavailable;
const refreshIcon=<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M20 7v5h-5M4 17v-5h5M5 9a8 8 0 0 1 14-3l1 6M19 15a8 8 0 0 1-14 3l-1-6"/></svg>;
const Refresh:React.FC<{run:()=>void;busy:boolean}>=({run,busy})=><button className="gtg-team-icon" title="Actualizar" aria-label="Actualizar" disabled={busy} onClick={run}>{refreshIcon}</button>;
function useLoad<T>(loader:()=>Promise<T>){
 const [version,setVersion]=useState(0),[data,setData]=useState<T|null>(null),[error,setError]=useState(false),[loading,setLoading]=useState(true);
 useEffect(()=>{let live=true;setLoading(true);setError(false);setData(null);loader().then(v=>{if(live)setData(v);}).catch(()=>{if(live)setError(true);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[version,loader]);
 return {data,error,loading,reload:()=>setVersion(v=>v+1)};
}
const central=async(path:string,contract?:string)=>{
 const {data}=await api.get(path);
 if(!data||data.success===false||(contract&&(data.success!==true||data.contract!==contract||!data.workspace?.organization_id)))throw new Error('Invalid central contract');
 return data as Row;
};
const loadBreaks=()=>central('/api/business/program/active-breaks/','business_program_breaks_v1');
const loadDevices=()=>central('/api/business/program/device-adoption/','business_device_adoption_v1');
const loadSharing=()=>central('/api/business/program/device-sharing/');
const loadBilling=()=>central('/api/business/program/billing/','business_program_billing_v1');
const Metric:React.FC<{label:string;value:unknown;suffix?:string}>=({label,value,suffix})=><article className="gtg-wb-card gtg-wb-metric"><h3>{label}</h3><strong>{fmt(value,suffix)}</strong></article>;
const State:React.FC<{loading:boolean;error:boolean;reload:()=>void}>=({loading,error,reload})=>loading?<p role="status">Consultando la información disponible…</p>:error?<div role="alert" className="gtg-wb-card">No pudimos consultar la información. <button className="gtg-btn gtg-btn-secondary" onClick={reload}>Reintentar</button></div>:null;
const routineNames:Record<string,string>={mobility:'Movilidad',stretch:'Estiramiento',stretching:'Estiramiento',visual:'Descanso visual',breath:'Respiración',selfmassage:'Automasaje',neck:'Cuello',back:'Espalda',hands:'Manos',legs:'Piernas'};
export const BusinessProgramSection:React.FC<{kind:'breaks'|'billing'}>=({kind})=>{
 const state=useLoad(kind==='breaks'?loadBreaks:loadBilling);
 const data=state.data,k=record(data?.kpis),coverage=record(data?.coverage),policy=record(data?.policy),workspace=record(data?.workspace);
 const [period,setPeriod]=useState<'month'|'week'>('month');
 const exportCsv=()=>{
  if(!data)return;
  const cells=(values:unknown[])=>values.map(v=>'"'+String(v??'No disponible').replace(/"/g,'""')+'"').join(';');
  const text=[cells(['Indicador','Valor']),...Object.entries(k).map(([key,v])=>cells([key,v])),cells(['Fecha','Completadas','Omitidas','Total']),...rows(data.calendar).map(r=>cells([r.date,r.done,r.skipped,r.total]))].join('\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='pausas-activas-agregadas.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 return <section className="gtg-wb-center"><header className="gtg-wb-hero"><div><small>GoToGym for Business</small><h1>{kind==='breaks'?'Pausas activas':'Facturación de tu organización'}</h1><p>{kind==='breaks'?'Un momento para moverse también es una forma de cuidarnos. Conoce la participación de tu equipo y reúne evidencia complementaria para el SG-SST.':'Conoce los cargos de tu equipo y el periodo al que corresponden. Aquí solo consultas la facturación existente.'}</p></div><Refresh run={state.reload} busy={state.loading}/></header><State {...state}/>
 {data&&!state.loading&&!state.error&&(kind==='breaks'?<>
 <p>{String(workspace.organization_name||'Tu organización')} · Datos agregados · Actualización: {String(data.generated_at||'No disponible')}</p>
 <div className="gtg-team-actions"><button aria-pressed={period==='month'} className="gtg-btn gtg-btn-secondary" onClick={()=>setPeriod('month')}>Mes calendario</button><button aria-pressed={period==='week'} className="gtg-btn gtg-btn-secondary" onClick={()=>setPeriod('week')}>Últimos 7 días</button><button className="gtg-btn gtg-btn-secondary" onClick={exportCsv}>Descargar CSV agregado</button><Link to="/coach-rrhh">Consultar al Quantum Coach</Link></div>
 <div className="gtg-wb-metrics">{period==='month'?<><Metric label="Pausas completadas" value={k.month_done_total}/><Metric label="Pausas omitidas" value={k.month_skipped_total}/><Metric label="Personas con actividad" value={coverage.with_activity_month}/><Metric label="Asistencia mensual" value={k.avg_attendance_month_pct} suffix="%"/></>:<><Metric label="Pausas completadas" value={k.completed_pauses_7d_total}/><Metric label="Personas con actividad" value={coverage.with_activity_7d}/><Metric label="Adherencia" value={k.avg_adherence_7d} suffix="%"/><Metric label="Minutos acumulados" value={typeof k.total_duration_seconds_7d==='number'?k.total_duration_seconds_7d/60:null}/></>}</div>
 <div className="gtg-wb-card"><h2>Calidad de los registros</h2><p>Registros completos en 7 días: {fmt(k.avg_legal_event_completeness_pct,'%')} · Duración prevista en el mes: {fmt(k.avg_month_duration_in_range_pct,'%')}.</p><p>Para proteger la privacidad se requieren al menos {fmt(policy.minimum_cohort_size)} personas por grupo. Los porcentajes requieren actividad suficiente. Este reporte no certifica cumplimiento normativo.</p></div>
 <div className="gtg-wb-card"><h2>Calendario del mes</h2>{rows(data.calendar).length?<div className="gtg-team-table-wrap"><table><thead><tr><th>Fecha</th><th>Completadas</th><th>Omitidas</th></tr></thead><tbody>{rows(data.calendar).map(r=><tr key={String(r.date)}><td>{String(r.date)}</td><td>{fmt(r.done)}</td><td>{fmt(r.skipped)}</td></tr>)}</tbody></table></div>:<p>Aún no hay suficientes registros por día para mostrar el calendario.</p>}</div>
 <div className="gtg-wb-card"><h2>Rutinas realizadas recientemente</h2>{rows(data.routines).length?rows(data.routines).map(r=><p key={String(r.routine)}>{routineNames[String(r.routine)]||'Otra rutina'} · {fmt(r.count)}</p>):<p>Aún no hay suficientes registros por rutina.</p>}</div>
 </>:<div className="gtg-wb-card"><h2>Facturación registrada · {String(record(data.summary).period_month||"Periodo no disponible")}</h2><p>{String(workspace.organization_name||"Tu organización")} · Cálculo según el uso del periodo.</p><div className="gtg-wb-metrics"><Metric label="Usuarios facturables" value={record(data.summary).active_users}/><Metric label="Tarifa por usuario" value={record(data.summary).variable_per_active_cop} suffix=" COP"/><Metric label="IVA" value={record(data.summary).iva_amount_cop} suffix=" COP"/><Metric label="Total del periodo" value={record(data.summary).total_amount_cop} suffix=" COP"/></div><p>Este resumen no es un comprobante de pago.</p><a href="https://app.gotogym.store/pages/business/DashboardEmployees.html">Administrar facturación en GoToGym</a><p>La contratación adicional de MCP y API aún no está disponible.</p></div>)}
 </section>;
};
export const DeviceAdoptionPanel:React.FC=()=>{
 const state=useLoad(loadDevices);const d=state.data;
 return <article className="gtg-wb-card"><div className="gtg-team-actions"><h2>Conexiones de tu equipo</h2><Refresh run={state.reload} busy={state.loading}/></div><p>Conoce cómo se conectan al programa los colaboradores activos que autorizaron compartir estadísticas. Una conexión puede ser una aplicación de salud, no necesariamente un reloj.</p><State {...state}/>{d&&!state.loading&&!state.error&&<div className="gtg-wb-metrics"><Metric label="Personas autorizadas" value={d.eligible}/><Metric label="Personas con conexión" value={d.people_connected}/><Metric label="Conexiones registradas" value={d.connections}/><Metric label="Sincronización reciente (7 días)" value={d.people_recent_sync}/><Metric label="Adopción entre autorizados" value={d.adoption_pct} suffix="%"/></div>}<p>Cada persona administra sus dispositivos desde su propio espacio.</p></article>;
};
export const DeviceSharingSection:React.FC=()=>{
 const state=useLoad(loadSharing);const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const change=async(org:number,enabled:boolean)=>{setBusy(true);setError('');try{const {data}=await api.post('/api/business/program/device-sharing/',{org,enabled});if(data?.success!==true||!data.memberships?.some((m:Row)=>m.organization_id===org&&m.enabled===enabled))throw new Error();state.reload();}catch{setError('No pudimos confirmar tu decisión.');}finally{setBusy(false);}};
 return <section className="gtg-wb-card"><h2>Compartir estadísticas de conexión</h2><p>Es voluntario. Tu organización solo podrá conocer cifras agregadas, nunca tus datos de salud ni tus credenciales. Puedes retirar la autorización.</p><State {...state}/>{error&&<p role="alert">{error}</p>}{rows(state.data?.memberships).map(m=><div key={String(m.organization_id)}><label><input type="checkbox" checked={m.enabled===true} disabled={busy||state.loading} onChange={e=>void change(Number(m.organization_id),e.target.checked)}/> {String(m.organization_name)}</label></div>)}</section>;
};
export const BusinessMarketplace:React.FC=()=>{
 const personal=useLoad(listConsents);const apps=useLoad(listApplicationAccess);
 return <section className="gtg-wb-center"><header className="gtg-wb-hero"><div><small>Integraciones empresariales</small><h1>Marketplace</h1><p>El bienestar puede acompañar al equipo en sus herramientas de todos los días. Explora las integraciones y revisa por separado sus permisos, contratación y funcionamiento.</p></div></header>
 <div className="gtg-wb-grid"><article className="gtg-wb-card"><h2>Asistentes de IA · MCP</h2><p>Acerca Quantum Coach a asistentes compatibles mediante MCP. Cada persona autoriza su acceso; las consultas corporativas requieren permisos empresariales adicionales.</p><State {...personal}/>{personal.data&&<><p>Autorizaciones de tu cuenta: {personal.data.filter(c=>c.status==='authorized').length}.</p>{personal.data.filter(c=>c.status==='authorized').map(c=><p key={c.id}>{c.integrationName} · autorización registrada; uso no verificado</p>)}</>}<DocsLink hash="#mcp">Consultar configuración MCP</DocsLink></article>
 <article className="gtg-wb-card"><h2>API y sistemas empresariales</h2><p>Registra una aplicación para integrar tus sistemas y configura sus permisos. El registro no confirma una contratación ni una prueba de funcionamiento.</p><State {...apps}/>{apps.data&&<p>Clientes técnicos habilitados: {apps.data.filter(a=>a.status==='active').length}</p>}<Link to="/applications">Administrar integraciones</Link></article>
 <article className="gtg-wb-card"><h2>ERP y sistemas de RR. HH.</h2><p>Integración personalizada mediante API o MCP. Conectores nativos no certificados.</p><DocsLink hash="#erp">Ver opciones técnicas</DocsLink></article>
 <article className="gtg-wb-card"><h2>Contratación de servicios</h2><p>{EDITORIAL.state.paidUnknown}</p><Link to="/business-billing">Consultar facturación existente</Link></article></div></section>;
};
export const BusinessAccessSection:React.FC=()=>{
 const state=useLoad(listApplicationAccess);const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const disable=async(id:string)=>{if(!window.confirm('¿Deshabilitar esta aplicación y retirar el acceso de sus credenciales?'))return;setBusy(true);setError('');try{const result=await disableApplication(id);if(result.id!==id||result.status!=='disabled')throw new Error();state.reload();}catch{setError('No se pudo confirmar la revocación.');}finally{setBusy(false);}};
 return <section className="gtg-wb-center"><header className="gtg-wb-hero"><div><h1>Seguridad y accesos</h1><p>La confianza empieza por saber quién tiene acceso. Revisa las aplicaciones registradas y sus permisos. Cada persona controla sus autorizaciones personales.</p></div><Refresh run={state.reload} busy={state.loading||busy}/></header><State {...state}/>{error&&<p role="alert">{error}</p>}
 {state.data&&!state.loading&&!state.error&&<><div className="gtg-wb-metrics"><Metric label="Aplicaciones habilitadas" value={state.data.filter(a=>a.status==='active').length}/><Metric label="Aplicaciones deshabilitadas" value={state.data.filter(a=>a.status==='disabled').length}/><Metric label="Autorizaciones registradas" value={state.data.reduce((n,a)=>n+a.authorized,0)}/></div>{!state.data.length&&<p>Aún no hay aplicaciones registradas en este espacio. <Link to="/applications">Registrar integración técnica</Link></p>}{state.data.map(a=><article className="gtg-wb-card" key={a.id}><h2>{a.name}</h2><p>{a.status==='active'?'Habilitado':'Deshabilitado'} · {a.authorized} autorizaciones registradas · {a.pending} pendientes · {a.revoked} retiradas</p><p>Permisos configurados: {a.authorizedScopes.join(', ')}</p>{a.status==='active'&&<button className="gtg-btn gtg-btn-danger" disabled={busy} onClick={()=>void disable(a.id)}>Retirar acceso del cliente</button>}</article>)}</>}
 <article className="gtg-wb-card"><h2>Política de acceso</h2><p>Los permisos y el rol determinan qué información agregada puede consultar la organización. Registrar una aplicación no concede acceso a datos personales.</p><Link to="/business-members">Administrar roles del equipo</Link><p>Para retirar tus propias autorizaciones MCP cambia al espacio Personal y abre Mis conexiones → Permisos.</p></article></section>;
};
