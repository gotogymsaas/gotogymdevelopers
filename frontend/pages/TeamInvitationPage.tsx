import React,{useEffect,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {acceptTeamInvitation,previewTeamInvitation,roleLabel,teamError} from '../src/services/teamDirectoryService';
export const PENDING_TEAM_INVITE='gtg_pending_team_invite';
const TeamInvitationPage:React.FC<{isAuthenticated:boolean}>=({isAuthenticated})=>{
 const navigate=useNavigate();
 const [token]=useState(()=>new URLSearchParams(window.location.hash.slice(1)).get('token')||sessionStorage.getItem(PENDING_TEAM_INVITE)||'');
 const [preview,setPreview]=useState<{name:string;role:string}|null>(null),[previewLoading,setPreviewLoading]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[accepted,setAccepted]=useState('');
 useEffect(()=>{if(token){sessionStorage.setItem(PENDING_TEAM_INVITE,token);if(window.location.hash)window.history.replaceState(null,'',window.location.pathname);}},[token]);
 useEffect(()=>{if(!token||!isAuthenticated)return;let alive=true;setPreviewLoading(true);setPreview(null);setError('');previewTeamInvitation(token).then(v=>{if(alive)setPreview(v);}).catch(e=>{if(alive)setError(teamError(e));}).finally(()=>{if(alive)setPreviewLoading(false);});return()=>{alive=false;};},[token,isAuthenticated]);
 const accept=async()=>{if(busy||!token||!preview)return;setBusy(true);setError('');try{const name=await acceptTeamInvitation(token);sessionStorage.removeItem(PENDING_TEAM_INVITE);setAccepted(name);}catch(e){setError(teamError(e));}finally{setBusy(false);}};
 return <main className="gtg-team-center"><div className="gtg-team-panel"><h1>Invitación a GoToGym for Business</h1>{accepted?<><p>Ya formas parte de {accepted}. Ahora puedes entrar a tu espacio GoToGym.</p><Link to="/dashboard">Entrar a GoToGym</Link></>:!token?<p>Para continuar, abre el enlace de invitación que te compartió tu organización.</p>:!isAuthenticated?<><p>Tu organización te invita a formar parte de su programa. Entra con el correo de la invitación. Si aún no tienes una cuenta, créala y vuelve a abrir este enlace.</p><button className="gtg-btn gtg-btn-primary" onClick={()=>navigate('/login')}>Continuar con GoToGym</button></>:<><p>{previewLoading?'Verificando organización…':preview?'Te invita '+preview.name+' · Rol: '+roleLabel(preview.role)+'.':'No pudimos verificar la invitación. Pide a tu organización un enlace válido.'} Al aceptar, te vinculas a la organización. No autorizas datos de salud ni activas un plan Premium.</p><button className="gtg-btn gtg-btn-primary" disabled={busy||previewLoading||!preview} onClick={()=>void accept()}>{busy?'Verificando…':'Aceptar invitación'}</button></>}{error&&<p role="alert">{error}</p>}<button className="gtg-btn gtg-btn-secondary" disabled={busy} onClick={()=>{sessionStorage.removeItem(PENDING_TEAM_INVITE);navigate('/');}}>Cerrar</button></div></main>;
};
export default TeamInvitationPage;
