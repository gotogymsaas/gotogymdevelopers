import React,{useEffect,useId,useRef} from 'react';
import type {IntegrationAlert,NotificationState} from '../../hooks/useNotifications';
import type {Experience} from '../layout/experience';
interface Props {count:number;alerts:IntegrationAlert[];isOpen:boolean;onToggle:()=>void;onClose:()=>void;onNavigate:(id:string)=>void;state?:NotificationState;experience?:Experience;onRetry?:()=>void;}
export const NotificationBell:React.FC<Props>=({count,alerts,isOpen,onToggle,onClose,onNavigate,state='ready',experience='personal',onRetry})=>{
 const wrapper=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null);
 const id=useId();
 const closeRef=useRef(onClose);closeRef.current=onClose;
 const close=()=>{onClose();trigger.current?.focus();};
 useEffect(()=>{if(!isOpen)return;closeButton.current?.focus();
 const outside=(e:PointerEvent)=>{if(!wrapper.current?.contains(e.target as Node))closeRef.current();};
 const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();closeRef.current();trigger.current?.focus();}};
 document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
 return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[isOpen]);
 return <div className="gtg-notif-wrapper gtg-notif-v2" ref={wrapper}>
  <button ref={trigger} type="button" className={'gtg-notif-trigger'+(count?' has-alerts':'')+(isOpen?' is-open':'')} onClick={onToggle} aria-label={'Notificaciones'+(count?', '+count+' por revisar':'')} aria-expanded={isOpen} aria-controls={isOpen?id:undefined} aria-haspopup="dialog" title="Notificaciones">
   <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>{count>0&&<span className="gtg-notif-badge" aria-hidden="true">{count>99?'99+':count}</span>}
  </button>
  {isOpen&&<section className="gtg-notif-panel" id={id} role="dialog" aria-labelledby={id+'-title'}>
   <header className="gtg-notif-panel-header"><div><h2 id={id+'-title'}>Notificaciones</h2><p>{experience==='business'?'Espacio empresarial':'Espacio personal'}{count>0?' · '+count+' por revisar':''}</p></div><button ref={closeButton} type="button" className="gtg-notif-close-btn" onClick={close} aria-label="Cerrar notificaciones">✕</button></header>
   <div className="gtg-notif-panel-body">
    {state==='loading'?<div className="gtg-notif-empty" role="status"><strong>Consultando tus conexiones…</strong></div>:state==='error'?<div className="gtg-notif-empty" role="alert"><strong>No pudimos consultar tus conexiones</strong><p>Actualiza para conocer su estado.</p>{onRetry&&<button className="gtg-btn gtg-btn-secondary" onClick={onRetry}>Reintentar</button>}</div>:state==='unavailable'?<div className="gtg-notif-empty"><strong>Avisos empresariales</strong><p>Este espacio aún no tiene una fuente de notificaciones empresariales conectada. Los avisos de tus dispositivos son personales.</p></div>:alerts.length===0?<div className="gtg-notif-empty"><svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg><strong>No hay conexiones que requieran atención</strong><p>Según la información disponible. Los servicios no conectados no generan alertas por sí solos.</p></div>:<ul className="gtg-notif-list">{alerts.map(a=><li key={a.id}><button type="button" className="gtg-notif-item" onClick={()=>{onClose();onNavigate(a.integrationId);}}><span className="gtg-notif-item-body"><span className="gtg-notif-item-row-top"><strong>{a.integrationName}</strong><span className="gtg-notif-item-type-badge">{a.label}</span></span><span className="gtg-notif-item-msg">{a.message}</span><span className="gtg-notif-item-cta">Revisar conexión →</span></span></button></li>)}</ul>}
   </div>
   <footer className="gtg-notif-panel-footer"><button type="button" className="gtg-notif-view-all" onClick={()=>{onClose();onNavigate('');}}>{experience==='business'?'Ver integraciones y API':'Ver mis conexiones'} <span aria-hidden="true">→</span></button></footer>
  </section>}
 </div>;
};
