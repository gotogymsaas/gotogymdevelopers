import { api } from './api';
export type TeamRow={id:string;membership_id:number|null;name:string;email:string;contact_email:string;phone?:string;email_delivery?:string;job_title:string;department:string;role:string;status:string;revision:number;updated_at:string;can_manage:boolean;invitation_status:string};
export type TeamDraft={name:string;email:string;job_title:string;department:string;contact_email:string;phone?:string;role:string};
export type TeamDirectory={success:true;organization_id:number;organization_name:string;role:string;allowed_roles:string[];contact_authorized:boolean;counts:Record<'total'|'active'|'saved'|'pending'|'inactive',number>;rows:TeamRow[];page:number;page_size:number;total:number};
export const roleLabel=(role:string)=>({business_owner:'Propietario',business_admin:'Administrador',business_hr:'Recursos Humanos',business_viewer:'Colaborador',business_analyst:'Analista',business_marketing:'Mercadeo',partner_manager:'Aliado'} as Record<string,string>)[role]||'Otro rol';
export const teamStatus=(status:string)=>({active:'Activo',saved:'Guardado',not_invited:'Por invitar',invited:'Invitado',pending_activation:'Por activar',suspended:'Suspendido',archived:'Archivado',revoked:'Revocado'} as Record<string,string>)[status]||'Estado no reconocido';
export const blankDraft=():TeamDraft=>({name:'',email:'',job_title:'',department:'',contact_email:'',phone:'',role:'business_viewer'});
export async function getTeamDirectory(org:number|null,q:string,status:string,page:number):Promise<TeamDirectory>{
 const {data}=await api.get('/api/business/team/directory/',{params:{...(org?{org}:{}),q,status,page}});
 if(data?.success!==true||!Array.isArray(data.rows)||!Number.isInteger(data.organization_id)||!data.counts||!Array.isArray(data.allowed_roles)||!Number.isInteger(data.total))throw new Error('No pudimos confirmar el directorio.');
 if(org&&data.organization_id!==org)throw new Error('La organización no coincide.');
 return data;
}
export function teamEditPayload(row:TeamRow,draft:TeamDraft):Record<string,unknown>{
 const {email,...fields}=draft;
 return {action:'edit',id:row.id,revision:row.revision,updated_at:row.updated_at,...fields,...(row.membership_id==null?{email}: {})};
}
export async function teamAction(org:number,payload:Record<string,unknown>){
 const {data}=await api.post('/api/business/team/directory/action/',{...payload,org});
 if(data?.success!==true||data.organization_id!==org)throw new Error('No pudimos confirmar el cambio.');
 if(payload.action==='edit'){
  const row=data.row;
  if(!row||row.id!==payload.id||!Number.isInteger(row.revision)||row.revision<=Number(payload.revision))throw new Error('No pudimos confirmar el cambio.');
  for(const key of ['name','email','contact_email','job_title','department','phone','role']){
   if(typeof payload[key]!=='string')continue;
   const v=String(payload[key]).trim();
   const expected=key==='phone'?normalizeTeamPhone(v):key.includes('email')?v.toLowerCase():v;
   if(row[key]!==expected)throw new Error('El servidor no confirmó todos los datos guardados.');
  }
 }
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
 if(!rows.length||rows.length>10000)throw new Error('Carga entre 1 y 10000 filas por archivo.');
 return rows.map(cells=>{if(cells.length!==headers.length)throw new Error('Las columnas no coinciden con el encabezado.');const draft=blankDraft();for(const key of Object.keys(draft) as (keyof TeamDraft)[]){const value=cells[headers.indexOf(key)];if(value)draft[key]=value;}return draft;});
}
export function draftErrors(rows:TeamDraft[],roles:string[]):string[]{
 const seen=new Set<string>();return rows.map(r=>{const email=r.email.trim().toLowerCase();const duplicate=seen.has(email);seen.add(email);
 return !r.name.trim()?'Falta el nombre':r.name.trim().length>160?'Nombre demasiado largo':!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)?'Correo inválido':duplicate?'Correo duplicado':!roles.includes(r.role)?'Rol no permitido':r.contact_email&&!/^\S+@[^\s@]+\.[^\s@]+$/.test(r.contact_email.trim())?'Correo alternativo inválido':(r.job_title||'').length>120||(r.department||'').length>120?'Cargo o departamento demasiado largo':!validTeamPhone(r.phone||'')?'Teléfono inválido':'';});
}

export const MAX_TEAM_IMPORT_ROWS=10000;
export const MAX_TEAM_IMPORT_BYTES=20*1024*1024;
export const TEAM_IMPORT_ACCEPT='.xlsx,.csv,.pdf,.png,.jpg,.jpeg,.webp';
export type ImportRow={source?:{page:number;line:number;method:'pdf_text'|'ocr'};review_required?:boolean;line:number;status:'valid'|'existing'|'duplicate'|'invalid';errors:string[];warnings:string[];member:TeamDraft};
export type ImportPreview={organization_id:number;rows:ImportRow[];counts:Record<ImportRow['status'],number>};
export async function previewTeamFile(org:number,file:File):Promise<ImportPreview>{
 const form=new FormData();form.append('org',String(org));form.append('file',file);
 const {data}=await api.post('/api/business/team/directory/import/',form,{headers:{'Content-Type':'multipart/form-data'},timeout:110000});
 if(data?.success!==true||data.organization_id!==org||!Array.isArray(data.rows)||data.rows.length>MAX_TEAM_IMPORT_ROWS||!data.counts)throw new Error('No pudimos verificar el archivo.');
 return data;
}
export function initialImportSelection(rows:ImportRow[]):number[]{
 return rows.filter(r=>r.status==='valid'&&!r.review_required&&!r.source).map(r=>r.line);
}
export async function commitTeamImport(org:number,members:TeamDraft[]){
 if(!members.length||members.length>MAX_TEAM_IMPORT_ROWS)throw new Error('Selecciona entre 1 y 10000 contactos.');
 const form=new FormData();
 form.append('org',String(org));form.append('action','import');
 const blob=new Blob([JSON.stringify(members)],{type:'application/json'});
 if(blob.size>16*1024*1024)throw new Error('El lote supera 16 MB. Divide los contactos en dos lotes.');
 form.append('members_file',blob,'members.json');
 const {data}=await api.post('/api/business/team/directory/action/',form,{headers:{'Content-Type':'multipart/form-data'},timeout:110000});
 if(data?.success!==true||data.organization_id!==org||data.created!==members.length||!Array.isArray(data.ids)||data.ids.length!==members.length||new Set(data.ids).size!==members.length)throw new Error('No pudimos confirmar todos los contactos guardados. Actualiza el directorio antes de reintentar.');
 return data;
}
export async function sendTeamInvite(org:number,row:TeamRow){
 const {data}=await api.post('/api/business/team/directory/send/',{org,id:row.id,revision:row.revision,updated_at:row.updated_at,confirmed:true,resend:row.status==='invited'});
 if(data?.success!==true||data.organization_id!==org||!['accepted','failed','unknown'].includes(data.delivery))throw new Error('Envío no confirmado.');
 return data.delivery as 'accepted'|'failed'|'unknown';
}
export const normalizeTeamPhone=(value:string)=>{
 let v=value.trim().replace(/[\s().-]/g,'');if(!v)return '';
 if(v.startsWith('00'))v='+'+v.slice(2);
 if(/^3\d{9}$/.test(v))v='+57'+v;
 if(/^573\d{9}$/.test(v))v='+'+v;
 return v;
};
export const validTeamPhone=(value:string)=>!value.trim()||/^\+[1-9]\d{7,14}$/.test(normalizeTeamPhone(value));
export function templateCsv(){return '\uFEFFNombre completo;Correo electrónico;Teléfono;Cargo;Departamento;Correo de contacto;Rol\r\n';}
export function downloadTeamFile(filename:string,content:string){
 const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export const safeCsvCell=(value:unknown)=>'"'+String(value??'').replace(/^[\s]*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"';
