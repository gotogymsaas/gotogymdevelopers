import { api } from './api';
export type TeamRow={id:string;membership_id:number|null;name:string;email:string;contact_email:string;job_title:string;department:string;role:string;status:string;revision:number;updated_at:string;can_manage:boolean;invitation_status:string};
export type TeamDraft={name:string;email:string;job_title:string;department:string;contact_email:string;role:string};
export type TeamDirectory={success:true;organization_id:number;organization_name:string;role:string;allowed_roles:string[];contact_authorized:boolean;counts:Record<'total'|'active'|'saved'|'pending'|'inactive',number>;rows:TeamRow[];page:number;page_size:number;total:number};
export const roleLabel=(role:string)=>({business_owner:'Propietario',business_admin:'Administrador',business_hr:'Recursos Humanos',business_viewer:'Colaborador',business_analyst:'Analista',business_marketing:'Mercadeo',partner_manager:'Aliado'} as Record<string,string>)[role]||'Otro rol';
export const teamStatus=(status:string)=>({active:'Activo',saved:'Guardado',not_invited:'Por invitar',invited:'Invitado',pending_activation:'Por activar',suspended:'Suspendido',archived:'Archivado',revoked:'Revocado'} as Record<string,string>)[status]||'Estado no reconocido';
export const blankDraft=():TeamDraft=>({name:'',email:'',job_title:'',department:'',contact_email:'',role:'business_viewer'});
export async function getTeamDirectory(org:number|null,q:string,status:string,page:number):Promise<TeamDirectory>{
 const {data}=await api.get('/api/business/team/directory/',{params:{...(org?{org}:{}),q,status,page}});
 if(data?.success!==true||!Array.isArray(data.rows)||!Number.isInteger(data.organization_id)||!data.counts||!Array.isArray(data.allowed_roles)||!Number.isInteger(data.total))throw new Error('No pudimos confirmar el directorio.');
 if(org&&data.organization_id!==org)throw new Error('La organización no coincide.');
 return data;
}
export async function teamAction(org:number,payload:Record<string,unknown>){
 const {data}=await api.post('/api/business/team/directory/action/',{...payload,org});
 if(data?.success!==true||data.organization_id!==org)throw new Error('No pudimos confirmar el cambio.');
 return data;
}
export async function previewTeamInvitation(token:string){
 const {data}=await api.post('/api/business/team/directory/accept/',{token,preview:true});
 if(data?.success!==true||typeof data.organization_name!=='string'||typeof data.role!=='string')throw new Error('No pudimos verificar la invitación.');
 return {name:data.organization_name as string,role:data.role as string};
}
export async function acceptTeamInvitation(token:string){
 const {data}=await api.post('/api/business/team/directory/accept/',{token,confirmed:true});
 if(data?.success!==true||typeof data.organization_name!=='string')throw new Error('No pudimos confirmar la vinculación.');
 return data.organization_name as string;
}
export function teamError(error:unknown):string{
 const e=error as {response?:{data?:{error?:unknown};status?:number};message?:string};
 return typeof e?.response?.data?.error==='string'?e.response.data.error:e?.response?.status===403?'No tienes permiso para esta operación.':'No pudimos confirmar la operación. Actualiza antes de volver a intentarlo.';
}
/** CSV: header name,email,job_title,department,contact_email,role; supports quoted cells and escaped quotes. */
export function parseTeamCsv(raw:string):TeamDraft[]{
 const rows:string[][]=[];let row:string[]=[],cell='',quoted=false,closed=false;
 const finish=()=>{row.push(cell.trim());cell='';closed=false;};
 for(let i=0;i<raw.length;i++){const c=raw[i];if(quoted){if(c==='"'&&raw[i+1]==='"'){cell+='"';i++;}else if(c==='"'){quoted=false;closed=true;}else cell+=c;continue;}
 if(c==='"'&&!cell&&!closed){quoted=true;continue;}if(c===','||c==='\n'||c==='\r'){finish();if(c!==','){if(c==='\r'&&raw[i+1]==='\n')i++;if(row.some(Boolean))rows.push(row);row=[];}continue;}
 if(closed&&c.trim())throw new Error('Formato CSV inválido.');if(!closed)cell+=c;}
 if(quoted)throw new Error('Hay una comilla sin cerrar.');finish();if(row.some(Boolean))rows.push(row);
 const headers=(rows.shift()||[]).map(v=>v.replace(/^\uFEFF/,'').toLowerCase());
 if(!headers.includes('name')||!headers.includes('email')||new Set(headers).size!==headers.length)throw new Error('El archivo debe incluir las columnas name y email.');
 if(!rows.length||rows.length>100)throw new Error('Carga entre 1 y 100 filas por archivo.');
 return rows.map(cells=>{if(cells.length!==headers.length)throw new Error('Las columnas no coinciden con el encabezado.');const draft=blankDraft();for(const key of Object.keys(draft) as (keyof TeamDraft)[]){const value=cells[headers.indexOf(key)];if(value)draft[key]=value;}return draft;});
}
export function draftErrors(rows:TeamDraft[],roles:string[]):string[]{
 const seen=new Set<string>();return rows.map(r=>{const email=r.email.trim().toLowerCase();const duplicate=seen.has(email);seen.add(email);
 return !r.name.trim()?'Falta el nombre':!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)?'Correo inválido':duplicate?'Correo duplicado':!roles.includes(r.role)?'Rol no permitido':'';});
}
