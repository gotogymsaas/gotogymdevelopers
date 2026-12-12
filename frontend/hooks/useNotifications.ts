import {useEffect,useMemo,useState} from 'react';
import type {Integration,IntegrationStatus} from '../types/types';
import type {Experience} from '../components/layout/experience';
export interface IntegrationAlert {id:string;integrationId:string;integrationName:string;message:string;status:IntegrationStatus;label:string;}
export type NotificationState='ready'|'loading'|'error'|'unavailable';
const issues:Partial<Record<IntegrationStatus,{label:string;message:string}>>={
 error:{label:'Requiere revisión',message:'No se pudo completar la operación. Revisa la conexión.'},
 syncing_error:{label:'Sincronización fallida',message:'No se pudieron actualizar los datos. Revisa la conexión e inténtalo nuevamente.'},
 timeout:{label:'Sin respuesta',message:'El servicio no respondió a tiempo. Intenta nuevamente.'},
 failed:{label:'Operación fallida',message:'La última operación no se completó. Revisa la conexión.'},
 unauthorized:{label:'Permiso requerido',message:'Revisa la autorización de esta fuente.'},
 pending_review:{label:'Por revisar',message:'La integración requiere una revisión antes de continuar.'},
};
/** The current device endpoint is personal and lists connected devices only.
 * Never interpret catalog entries, optional connections, or syncing as failures.
 * No enterprise incident feed is connected; do not infer business health. */
export function deriveIntegrationAlerts(integrations:Integration[],experience:Experience='personal'):IntegrationAlert[]{
 if(experience==='business')return [];
 return integrations.flatMap(i=>{
  const issue=i.available===false?(i.status==='connected'?{label:'Servicio no habilitado',message:'La conexión sigue registrada, pero el proveedor no está habilitado para nuevas operaciones.'}:undefined):issues[i.status];
  return issue?[{id:'alert-'+i.id,integrationId:i.id,integrationName:i.name,status:i.status,...issue}]:[];
 });
}
export function useNotifications(integrations:Integration[],experience:Experience='personal',loading=false,error?:string|null){
 const [openScope,setOpenScope]=useState<Experience|null>(null);
 const state:NotificationState=experience==='business'?'unavailable':loading?'loading':error?'error':'ready';
 const alerts=useMemo(()=>state==='ready'?deriveIntegrationAlerts(integrations,experience):[],[integrations,experience,state]);
 useEffect(()=>{setOpenScope(null);},[experience]);
 return {alerts,count:alerts.length,state,isOpen:openScope===experience,toggle:()=>setOpenScope(v=>v===experience?null:experience),close:()=>setOpenScope(null)};
}
