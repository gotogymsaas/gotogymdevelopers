import React,{useEffect,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {acceptTeamInvitation,teamError} from '../src/services/teamDirectoryService';
export const PENDING_TEAM_INVITE='gtg_pending_team_invite';
const TeamInvitationPage:React.FC<{isAuthenticated:boolean}>=({isAuthenticated})=>{
 const navigate=useNavigate();
 const [token]=useState(()=>new URLSearchParams(window.location.hash.slice(1)).get('token')||sessionStorage.getItem(PENDING_TEAM_INVITE)||'');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[accepted,setAccepted]=useState('');
 useEffect(()=>{if(token){sessionStorage.setItem(PENDING_TEAM_INVITE,token);if(window.location.hash)window.history.replaceState(null,'',window.location.pathname);}},[token]);
 const accept=async()=>{if(busy||!token)return;setBusy(true);setError('');try{const name=await acceptTeamInvitation(token);sessionStorage.removeItem(PENDING_TEAM_INVITE);setAccepted(name);}catch(e){setError(teamError(e));}finally{setBusy(false);}};
 return <main className="gtg-team-center"><div className="gtg-team-panel"><h1>Invitación a GoToGym for Business</h1>{accepted?<><p>Te vinculaste a {accepted}.</p><Link to="/dashboard">Entrar a GoToGym</Link></>:!token?<p>Abre el enlace que te compartió tu organización.</p>:!isAuthenticated?<><p>Ingresa con la cuenta que corresponde al correo invitado. Si aún no tienes cuenta, regístrate primero y vuelve a abrir este enlace.</p><button className="gtg-btn gtg-btn-primary" onClick={()=>navigate('/login')}>Continuar con GoToGym</button></>:<><p>Confirma que deseas vincular tu cuenta a la organización que te invitó. Esta decisión no autoriza compartir datos individuales de salud ni activa un plan Premium.</p><button className="gtg-btn gtg-btn-primary" disabled={busy} onClick={()=>void accept()}>{busy?'Verificando…':'Aceptar vinculación'}</button></>}{error&&<p role="alert">{error}</p>}<button className="gtg-btn gtg-btn-secondary" disabled={busy} onClick={()=>{sessionStorage.removeItem(PENDING_TEAM_INVITE);navigate('/');}}>Cerrar</button></div></main>;
};
export default TeamInvitationPage;
