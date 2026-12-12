import React,{useState} from 'react';
import { EDITORIAL } from '../../src/content/editorial';
import {useCorporateWellbeing} from '../../hooks/useCorporateWellbeing';
type Row=Record<string,unknown>;
const record=(v:unknown):Row=>v&&typeof v==='object'&&!Array.isArray(v)?v as Row:{};
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)):[];
const text=(v:unknown,fallback='')=>typeof v==='string'&&v.trim()?v.trim():fallback;
export const numberValue=(v:unknown):number|null=>typeof v==='number'&&Number.isFinite(v)?v:null;
const fmt=(v:unknown,suffix='')=>{const n=numberValue(v);return n===null?'No disponible':new Intl.NumberFormat('es-CO',{maximumFractionDigits:1}).format(n)+suffix;};
const date=(v:unknown)=>{const d=new Date(text(v));return Number.isNaN(d.getTime())?'Fecha no disponible':d.toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'});};
const riskNames:Record<string,string>={global_wellbeing_low:'Bienestar por fortalecer',low_recurrent_engagement:'Participación semanal baja',cold_segments_detected:'Grupos con baja participación'};
const riskDetails:Record<string,string>={global_wellbeing_low:'El promedio de bienestar registrado está por debajo de 6,5 de 10.',low_recurrent_engagement:'La recurrencia semanal es inferior al umbral de seguimiento del programa (45%).',cold_segments_detected:'El sistema identifica grupos por rol con baja actividad en los últimos 30 días.'};
const Bar:React.FC<{value:unknown;max:number;label:string}>=({value,max,label})=>{const n=numberValue(value);return n===null||n<0||n>max?null:<div className="gtg-wb-bar" role="meter" aria-label={label} aria-valuenow={n} aria-valuemin={0} aria-valuemax={max}><span style={{width:(n/max*100)+'%'}}/></div>;};
const Metric:React.FC<{label:string;value:unknown;suffix?:string;detail:string;max?:number}>=({label,value,suffix='',detail,max})=><article className="gtg-wb-card gtg-wb-metric"><h3>{label}</h3><strong className={numberValue(value)===null?'gtg-wb-unavailable':''}>{fmt(value,suffix)}</strong>{max&&<Bar value={value} max={max} label={label}/>}<p>{detail}</p></article>;
const Panel:React.FC<{title:string;description?:string;children:React.ReactNode}>=({title,description,children})=><article className="gtg-wb-card"><h2>{title}</h2>{description&&<p>{description}</p>}{children}</article>;
const Dimension:React.FC<{row:Row}>=({row})=><div className="gtg-wb-dimension"><div><strong>{text(row.question_label,'Aspecto de bienestar')}</strong><b>{fmt(row.avg_score_0_10,' / 10')}</b></div><Bar value={row.avg_score_0_10} max={10} label={text(row.question_label,'Aspecto de bienestar')}/><small>{fmt(row.sample_size)} respuestas válidas</small></div>;
const Facts:React.FC<{items:[string,string][]}>=({items})=><div className="gtg-wb-facts">{items.map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>;
export const BusinessWellbeingSection:React.FC=()=>{
 const [days,setDays]=useState(30),[allDimensions,setAllDimensions]=useState(false);
 const {data,loading,error,reload}=useCorporateWellbeing({days});
 const workspace=record(data?.workspace),policy=record(data?.sharing_policy),global=record(data?.global_wellbeing),ifData=record(data?.if_variable_aggregate),breaks=record(data?.active_breaks_corporate),coverage=record(breaks.coverage),kpis=record(breaks.kpis),experience=record(data?.experience_intelligence),analysis=record(data?.corporate_wellbeing_analysis);
 const valid=data?.contract==='wellbeing_corporativo_business_summary_v1'&&data.success===true&&policy.aggregate_only===true;
 const protectedCohort=policy.cohort_protected!==false;
 const minimum=numberValue(policy.minimum_cohort_size);
 const safe=(v:unknown)=>protectedCohort||minimum===null?[]:rows(v).filter(r=>numberValue(r.sample_size)!==null&&Number(r.sample_size)>=minimum&&numberValue(r.avg_score_0_10)!==null);
 const dimensions=safe(ifData.dimensions),strengths=safe(ifData.strength_dimensions),priorities=safe(ifData.risk_dimensions);
 const kind=text(global.measurement_kind);
 const showIndex=!protectedCohort&&(kind==='reported'||kind==='estimate');
 const risks=rows(record(data?.risk_map).watchlist).filter(r=>riskNames[text(r.code)]&&(!protectedCohort||r.code==='low_recurrent_engagement'));
 const actions=Array.isArray(analysis.recommended_actions)?analysis.recommended_actions.filter((x):x is string=>typeof x==='string'&&!!x.trim()):[];
 const actualDays=numberValue(data?.requested_window_days);
 const statusLabel=({saludable:'Activación alta',estable:'Activación intermedia',riesgo:'Activación baja'} as Record<string,string>)[text(analysis.status_program)]||'Sin clasificación';
 const selectedDay=(e:React.ChangeEvent<HTMLSelectElement>)=>{const n=Number(e.target.value);setDays(n);setAllDimensions(false);reload({days:n});};
 return <section className="gtg-wb-center" aria-labelledby="gtg-wb-title" aria-busy={loading}>
  <header className="gtg-wb-hero"><div><small>GoToGym for Business</small><h1 id="gtg-wb-title">Bienestar de mi equipo</h1><p>{valid&&!loading&&!error?text(workspace.organization_name,'Tu organización')+' · ':''}Cuidar de un equipo empieza por comprenderlo. Explora sus indicadores agregados y encuentra oportunidades para acompañarlo.</p></div><div className="gtg-wb-controls"><label htmlFor="gtg-wb-period">Periodo de análisis<select id="gtg-wb-period" value={days} onChange={selectedDay} disabled={loading}>{[7,30,90,180].map(n=><option key={n} value={n}>{n} días</option>)}</select></label><button type="button" className="gtg-team-icon" title="Actualizar bienestar" aria-label="Actualizar bienestar" disabled={loading} onClick={()=>reload()}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20 7v5h-5M4 17v-5h5M5 9a8 8 0 0 1 14-3l1 6M19 15a8 8 0 0 1-14 3l-1-6"/></svg></button></div></header>
  {loading?<p className="gtg-wb-card" role="status">Consultando los indicadores de tu organización…</p>:error||!valid?<div className="gtg-wb-card" role="alert"><h2>No pudimos consultar el bienestar empresarial</h2><p>No recibimos los indicadores. Actualiza para volver a consultarlos. Un dato no disponible no significa cero.</p><button className="gtg-btn gtg-btn-secondary" onClick={()=>reload()}>Reintentar</button></div>:<>
   <div className="gtg-wb-context"><span>Datos del equipo · sin información individual</span><small>Actualizado: {date(data?.generated_at)}</small></div>
   <div className="gtg-wb-metrics">
    <Metric label={kind==='estimate'?'Índice estimado del programa':'Índice corporativo'} value={showIndex?global.wellbeing_index_0_100:null} suffix=" / 100" max={100} detail={kind==='estimate'?'Estimación basada en el programa. No mide la felicidad directamente.':showIndex?fmt(global.samples)+' muestras de bienestar · incluye recurrencia.':'Aún no hay suficientes registros para mostrar este indicador.'}/>
    <Metric label="Activación" value={global.activation_rate_pct} suffix="%" max={100} detail="Membresías activas sobre las registradas en la fuente analítica."/>
    <Metric label="Recurrencia semanal" value={global.recurrent_rate_pct} suffix="%" max={100} detail="Participación durante los últimos 7 días."/>
    <Metric label="Pausas completadas" value={kpis.month_done_total} detail={'Mes calendario actual · '+fmt(kpis.completed_pauses_7d_total)+' en los últimos 7 días.'}/>
   </div>
   <div className="gtg-wb-grid"><Panel title="Dónde podemos avanzar" description="Cada indicador puede abrir una conversación. Estas ideas se basan en el programa; tú decides cuáles aplicar. No son diagnósticos.">
    {actions.length?<ol className="gtg-wb-action-list">{actions.map((action,i)=><li key={i}><span>{i+1}</span><p>{action}</p></li>)}</ol>:<p>Aún no hay recomendaciones para mostrar.</p>}
   </Panel><Panel title="Participación del equipo" description="Indicadores de incorporación y continuidad, independientes del periodo de experiencias."><Facts items={[['Estado de activación',statusLabel],['Colaboradores en seguimiento de pausas',fmt(coverage.members_in_scope_legal)],['Con actividad de pausas en 7 días',fmt(coverage.members_with_activity_7d)]]}/>
    <h3>Aspectos que requieren atención</h3>{risks.length?<ul className="gtg-wb-risks">{risks.map((r,i)=><li key={i}><strong>{riskNames[text(r.code)]}</strong><span>{text(r.severity)==='high'?'Prioridad alta':'Por revisar'}</span><p>{riskDetails[text(r.code)]}</p></li>)}</ul>:<p>No hay señales prioritarias disponibles para mostrar.</p>}</Panel></div>
   <Panel title="Cómo describe su bienestar el equipo" description="Índice de Felicidad (IF): respuestas actuales del perfil. No corresponde a una serie histórica del periodo seleccionado.">
    {protectedCohort||minimum===null?<p role="status">{EDITORIAL.state.protected}</p>:<>
     <div className="gtg-wb-coverage"><div><strong>{fmt(ifData.coverage_pct,'%')}</strong><span>Cobertura de respuestas disponibles</span></div><Bar value={ifData.coverage_pct} max={100} label="Cobertura de respuestas"/></div>
     <p>Solo se muestran aspectos con al menos {minimum} respuestas válidas. Una puntuación describe respuestas declaradas, no una condición clínica.</p>
     {dimensions.length===0?<p>Aún no hay suficientes respuestas por aspecto.</p>:<><div className="gtg-wb-grid gtg-wb-dimensions"><div><h3>Fortalezas · puntuaciones más altas</h3>{strengths.map((r,i)=><Dimension key={i} row={r}/>)}</div><div><h3>Prioridades · puntuaciones más bajas</h3>{priorities.map((r,i)=><Dimension key={i} row={r}/>)}</div></div><button className="gtg-btn gtg-btn-secondary" aria-expanded={allDimensions} onClick={()=>setAllDimensions(v=>!v)}>{allDimensions?'Ocultar detalle':'Explorar '+dimensions.length+' aspectos de bienestar'}</button>{allDimensions&&<div className="gtg-wb-all">{dimensions.map((r,i)=><Dimension key={i} row={r}/>)}</div>}</>}
    </>}
   </Panel>
   <div className="gtg-wb-grid"><Panel title="Pausas activas" description="Seguimiento del programa SG-SST · mes calendario y últimos 7 días. No certifica cumplimiento normativo.">
    <Facts items={[['Completadas en el mes',fmt(kpis.month_done_total)],['Adherencia · 7 días',fmt(kpis.avg_adherence_7d,'%')],['Asistencia · mes actual',fmt(kpis.avg_attendance_month_pct,'%')],['Registros con información completa',fmt(kpis.avg_legal_event_completeness_pct,'%')],['Pausas dentro de la duración prevista',fmt(kpis.avg_month_duration_in_range_pct,'%')]]}/>
    {numberValue(coverage.members_with_activity_month)===0&&<p>No se registró actividad mensual de pausas en la fuente disponible. Sin actividad no se interpreta un porcentaje de cumplimiento.</p>}
   </Panel><Panel title="Experiencias de bienestar" description={actualDays!==null?'Uso registrado durante los últimos '+actualDays+' días.':'Periodo no disponible.'}><Facts items={[['Registros de experiencias',fmt(experience.total_events)],['Personas con actividad',fmt(experience.active_users)]]}/>{numberValue(experience.total_events)===0&&<p>No se registraron eventos de experiencias en este periodo.</p>}</Panel></div>
   <details className="gtg-wb-card gtg-wb-method"><summary>Cómo interpretamos los indicadores y protegemos la información</summary><p>El índice corporativo combina 60% del promedio de bienestar (convertido a escala 0–100) y 40% de recurrencia semanal. El cálculo puede utilizar registros históricos o el índice actual del perfil cuando faltan registros en el periodo.</p><p>Cuando faltan autorreportes, el cálculo central puede usar una estimación operacional. No equivale a felicidad ni a una medición clínica.</p><p>El periodo modifica la consulta de experiencias y del bienestar global; las respuestas IF son actuales, la activación refleja el estado de las membresías y la recurrencia utiliza siete días. Las pausas utilizan el mes calendario y siete días.</p><p>Se aplica una muestra mínima de {minimum??'tamaño definido por la organización'} respuestas por aspecto y se excluyen fichas individuales del resumen. Las preinscripciones del nuevo directorio no se incluyen todavía en los denominadores de membresía del cálculo central.</p></details>
  </>}
 </section>;
};
