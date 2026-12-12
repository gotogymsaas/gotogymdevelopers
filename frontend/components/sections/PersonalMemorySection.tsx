import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RetryNotice } from '../RetryNotice';
import {
  MEMORY_FIELDS, forgetAllMemory, forgetMemoryFact, getPersonalMemory, getMemoryConversations,
  memoryErrorMessage, saveMemoryFact, setMemoryConsent,
  type MemoryPredicate, type PersonalMemory, type MemoryConversation,
} from '../../src/services/personalMemoryService';
import type { CoachContextResponse } from '../../src/services/wellbeingService';

type View = 'knowledge' | 'evidence' | 'privacy';
type Props = { context?: CoachContextResponse | null; contextLoading?: boolean; contextError?: string | null; contextForbidden?: boolean; onRefreshContext?: () => void; onOpenCoach?: () => void };
const obj = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (v: unknown) => typeof v === 'string' ? v : '';
const arr = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
const date = (v: unknown) => {
  const text = str(v);
  if (!text || !Number.isFinite(Date.parse(text))) return 'No disponible';
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(text);
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: dayOnly ? 'UTC' : 'America/Bogota' }).format(new Date(text));
};
const names: Record<string, string> = {
  'exp-001_calories':'Calorías Inteligentes', 'exp-002_meal_coherence':'Coherencia Nutricional',
  'exp-002_goal_coherence':'Coherencia Nutricional', 'exp-003_metabolic_profile':'Perfil Metabólico',
  'exp-004_meal_plan':'Menú Semanal', 'exp-005_body_trend':'Tendencia corporal',
  'exp-006_posture':'Corrección de postura', 'exp-007_lifestyle':'Estado de Hoy',
  'exp-007_lifestyle_intelligence':'Estado de Hoy', 'exp-008_motivation':'Motivación',
  'exp-009_progression':'Evolución de entrenamiento', 'exp-010_muscle_measure':'Progreso muscular',
  'exp-011_skin_health':'Vitalidad de la piel', 'exp-012_shape_presence':'Alta Costura Inteligente',
  'exp-013_body_architecture':'Arquitectura Corporal', 'exp-014_work_productivity':'Productividad laboral',
  'exp-015_hypertension':'Presión Inteligente', 'exp-014_tennis_intelligence':'Tenis',
  'exp-015_swimming_intelligence':'Natación', 'exp-016_cycling_intelligence':'Ciclismo',
  'exp-017_running_intelligence':'Running', 'exp-018_football_intelligence':'Fútbol',
  'exp-020_squash_intelligence':'Squash', 'exp-019_osteoarthritis':'Osteoartritis',
};
const own = (o: object, key: string) => Object.prototype.hasOwnProperty.call(o, key);
type Category = 'Nutrición' | 'Entrenamiento y cuerpo' | 'Bienestar' | 'Deporte' | 'Productividad';
const categoryOf = (id: string): Category => {
  if (/_intelligence$/.test(id) && !id.includes('lifestyle')) return 'Deporte';
  if (/^exp-00[1-4]_/.test(id)) return 'Nutrición';
  if (/^exp-00[569]_|^exp-01[023]_/.test(id)) return 'Entrenamiento y cuerpo';
  if (id === 'exp-014_work_productivity') return 'Productividad';
  return 'Bienestar';
};
type ExperienceEvidence = { label: string; updated: string; interpreted: boolean; category: Category; summary: string; savedRuns: number | null };
export function personalExperienceEvidence(context: CoachContextResponse | null | undefined) {
  const results = new Map<string, ExperienceEvidence>();
  for (const raw of arr(context?.wellbeing_experience_value_v1?.experience_value_pack)) {
    const row = obj(raw), id = str(row.experience_id);
    if (own(names, id)) results.set(names[id], { label: names[id], updated: str(row.updated_at), interpreted: false, category: categoryOf(id), summary: '', savedRuns: null });
  }
  // Only known personal experiences with actual persisted result objects. Never dump coach_state.
  const state = obj(obj(context?.profile).coach_state);
  for (const [id, raw] of Object.entries(obj(state.qaf_experiences))) {
    const row = obj(raw), result = obj(row.latest_result);
    if (!own(names, id) || !Object.keys(result).length) continue;
    const receipt = obj(result.mini_saper_interpretation);
    const latestRun = str(row.latest_run_id);
    const previous = results.get(names[id]);
    const saved = arr(row.history).map(obj).find(entry => str(entry.run_id) === latestRun);
    const interpreted = Boolean(latestRun && receipt.schema === 'mini_saper_result_receipt.v1' && receipt.status === 'interpreted' && receipt.experience_id === id && receipt.run_id === latestRun && /^[a-f0-9]{64}$/i.test(str(receipt.result_sha256)));
    const historyIds = new Set(arr(row.history).map(obj).filter(entry => Object.keys(obj(entry.result)).length > 0).map(entry => str(entry.run_id)).filter(Boolean));
    if (latestRun) historyIds.add(latestRun);
    // Only the published narrative from this result, never raw payloads, photos or inputs.
    const summary = interpreted ? str(row.latest_summary || saved?.summary).trim() : '';
    const updated = str(row.updated_at) || str(saved?.saved_at) || previous?.updated || '';
    if (previous && previous.updated && updated && Date.parse(previous.updated) > Date.parse(updated)) continue;
    results.set(names[id], { label: names[id], updated, interpreted, category: categoryOf(id), summary, savedRuns: historyIds.size || null });
  }
  return Array.from(results.values()).sort((a,b) => b.updated.localeCompare(a.updated) || a.label.localeCompare(b.label));
}
const amount = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? String(v) : 'Sin información';
const source = (v?: string) => v === 'conversation_explicit' ? 'Declarado en conversación' : v === 'user_explicit' ? 'Declarado por ti' : 'Origen no detallado';

/** A read-only personal knowledge overview plus the existing scoped preference controls. */
export const PersonalMemorySection: React.FC<Props> = ({ context, contextLoading, contextError, contextForbidden, onRefreshContext, onOpenCoach }) => {
  const [view, setView] = useState<View>('knowledge');
  const [expandedFact, setExpandedFact] = useState<MemoryPredicate | null>(null);
  const [expandedExperience, setExpandedExperience] = useState<string | null>(null);
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [historyLimit, setHistoryLimit] = useState(6);
  const [memory, setMemory] = useState<PersonalMemory | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [editing, setEditing] = useState<MemoryPredicate | null>(null);
  const [draft, setDraft] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [history, setHistory] = useState<MemoryConversation[] | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setLoadError(null);
    try { setMemory(await getPersonalMemory()); }
    catch (error) { setMemory(null); setLoadError(memoryErrorMessage(error)); }
    finally { setLoading(false); }
  }, []);
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true); setHistoryError(false);
    try { setHistory(await getMemoryConversations()); }
    catch { setHistory(null); setHistoryError(true); }
    finally { setHistoryLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (view === 'evidence') void loadHistory(); }, [view, loadHistory]);
  const run = async (action: (current: PersonalMemory) => Promise<PersonalMemory>, success: string) => {
    if (!memory || locked.current || loadError || loading) return;
    locked.current = true; setBusy(true); setActionError(null); setNotice(null);
    try { setMemory(await action(memory)); setNotice(success); setEditing(null); setDraft(''); setConfirming(null); }
    catch (error) {
      setActionError(memoryErrorMessage(error));
      if ((error as { response?: { status?: number } })?.response?.status === 409) {
        setEditing(null); setDraft(''); setConfirming(null); await load();
      }
    } finally { locked.current = false; setBusy(false); }
  };
  const disabled = busy || loading || Boolean(loadError);
  const available = memory?.enabled && memory.featureMode === 'active';
  const usable = Boolean(context && !contextLoading && !contextError && !contextForbidden);
  const experiences = usable ? personalExperienceEvidence(context) : [];
  const variables = obj(context?.wellbeing_experience_value_v1?.if_variable_payload);
  const changeView = (next: View) => { setView(next); setEditing(null); setDraft(''); setConfirming(null); setExpandedFact(null); setExpandedExperience(null); };
  const factRows = memory?.facts ?? [];
  const categories = Array.from(new Set(experiences.map(row => row.category))).sort();
  const visibleExperiences = category === 'all' ? experiences : experiences.filter(row => row.category === category);
  const interpretedCount = experiences.filter(row => row.interpreted).length;
  const currentDate = Date.now();
  return <section className="gtg-memory gtg-knowledge" aria-labelledby="knowledge-title">
    <header className="gtg-knowledge-header">
      <h1 id="knowledge-title">Mi memoria</h1>
      <p>Tu historia es tuya. Revisa lo que has compartido con Quantum Coach y elige qué preferencias quieres conservar.</p>
    </header>
    <nav className="gtg-knowledge-nav" aria-label="Secciones de mi memoria">
      {([['knowledge','Conocimiento'],['evidence','Evidencias'],['privacy','Privacidad']] as const).map(([id,label]) =>
        <button type="button" key={id} aria-pressed={view === id} onClick={() => changeView(id)}>{label}</button>)}
    </nav>
    {actionError && <div className="gtg-retry" role="alert">{actionError}</div>}
    {notice && <p className="gtg-memory__notice" role="status">{notice}</p>}
    {loading && <p role="status">Consultando tus preferencias…</p>}
    {loadError && <RetryNotice message={loadError} onRetry={() => void load()} busy={loading} />}
    {view === 'knowledge' && <>
      {memory && <>
        <div className="gtg-memory__consent">
          <div><h3>Lo que has compartido</h3><p>{factRows.length} de 5 preferencias guardadas. {available ? 'Personalización autorizada.' : memory.enabled ? 'Permiso concedido; uso activo no confirmado.' : 'Personalización de preferencias desactivada.'}</p></div>
          <button className="gtg-btn gtg-btn-secondary" onClick={() => changeView('privacy')}>Gestionar preferencias</button>
        </div>
        <ul className="gtg-memory__list gtg-knowledge-preferences" aria-label="Preferencias de entrenamiento">
          {MEMORY_FIELDS.map(field => {
            const fact = factRows.find(row => row.predicate === field.predicate);
            const inputId = 'memory-' + field.predicate;
            const expanded = expandedFact === field.predicate;
            const expiration = fact?.expiresAt ? Date.parse(fact.expiresAt) : NaN;
            const validity = !Number.isFinite(expiration) ? 'Vigencia no disponible' : expiration <= currentDate ? 'Vigencia vencida' : 'Vigente hasta ' + date(fact?.expiresAt);
            return <li className="gtg-memory__item" key={field.predicate}>
              <div className="gtg-knowledge-row"><div><h3>{field.label}</h3><p className="gtg-memory__value">{fact?.value ?? 'Sin dato guardado'}</p></div>
                {editing !== field.predicate && <button type="button" className="gtg-btn gtg-btn-secondary" disabled={disabled || !memory.enabled || memory.featureMode === 'off'} aria-label={(fact ? 'Corregir ' : 'Añadir ') + field.label.toLowerCase()} onClick={() => { setEditing(field.predicate); setDraft(fact?.value ?? ''); setConfirming(null); setExpandedFact(null); }}>{fact ? 'Corregir' : 'Añadir'}</button>}
              </div>
              {fact && <div className="gtg-knowledge-fact-meta">
                <small>{validity}</small>
                <button type="button" className="gtg-knowledge-disclosure" aria-expanded={expanded} aria-controls={inputId + '-evidence'} onClick={() => { setExpandedFact(expanded ? null : field.predicate); setConfirming(null); }}> {expanded ? 'Ocultar evidencia' : 'Ver evidencia'}<span aria-hidden="true">{expanded ? ' −' : ' +'}</span></button>
              </div>}
              {fact && expanded && <div id={inputId + '-evidence'} className="gtg-knowledge-evidence">
                <dl><dt>Origen</dt><dd>{source(fact.sourceType)}</dd><dt>Declarado</dt><dd>{date(fact.observedAt)}</dd><dt>Guardado</dt><dd>{date(fact.recordedAt)}</dd><dt>Vigente hasta</dt><dd>{date(fact.expiresAt)}</dd>{fact.corrected && <><dt>Corrección</dt><dd>Reemplaza una preferencia anterior.</dd></>}</dl>
              </div>}
              {editing === field.predicate && <form className="gtg-memory__edit" onSubmit={event => { event.preventDefault(); if (draft.trim().length >= 2) void run(current => saveMemoryFact(field.predicate, draft.trim(), current.version), fact ? 'Preferencia actualizada.' : 'Preferencia guardada.'); }}>
                <label className="gtg-knowledge-sr" htmlFor={inputId}>{field.label}</label><input id={inputId} value={draft} maxLength={240} placeholder={field.placeholder} onChange={e => setDraft(e.target.value)} disabled={disabled} />
                <button type="submit" className="gtg-btn gtg-btn-primary" disabled={disabled || !memory.enabled || draft.trim().length < 2}>Guardar</button><button type="button" className="gtg-btn gtg-btn-secondary" onClick={() => { setEditing(null); setDraft(''); }}>Cancelar</button>
              </form>}
              {fact && expanded && confirming !== fact.factId && <button type="button" className="gtg-knowledge-forget" disabled={disabled || !fact.factId} aria-label={'Olvidar ' + field.label.toLowerCase()} onClick={() => setConfirming(fact.factId)}>Olvidar preferencia</button>}
              {fact && expanded && confirming === fact.factId && <div className="gtg-memory__confirm"><span>Se eliminarán las versiones de esta preferencia, no los mensajes originales.</span><button className="gtg-btn gtg-btn-danger" disabled={disabled} onClick={() => void run(current => forgetMemoryFact(fact.factId, current.version), 'Preferencia eliminada.')}>Confirmar olvido</button><button className="gtg-btn gtg-btn-secondary" onClick={() => setConfirming(null)}>Cancelar</button></div>}
            </li>;
          })}
        </ul>
      </>}
      <div className="gtg-knowledge-card gtg-knowledge-next"><div><h3>Tus aprendizajes registrados</h3><p>{usable ? experiences.length + ' tipos de experiencias con resultados disponibles.' : 'Vuelve a tus resultados y descubre qué preguntas quieres explorar con tu Coach.'}</p></div><button className="gtg-btn gtg-btn-secondary" onClick={() => changeView('evidence')}>Explorar evidencias</button></div>
      {onOpenCoach && <aside className="gtg-knowledge-card"><h3>Quantum Coach</h3><p>Conversemos sobre tus preferencias y el siguiente paso de tu bienestar.</p><button className="gtg-btn gtg-btn-primary" onClick={onOpenCoach}>Conversar con mi Coach</button></aside>}
    </>}
    {view === 'evidence' && <>
      <div className="gtg-knowledge-card">
        <div className="gtg-knowledge-row gtg-knowledge-full"><div><h3>Mis experiencias y aprendizajes</h3><p>Cada experiencia puede aportar una perspectiva. Aquí encuentras su último resultado disponible.</p></div>{onRefreshContext && <button className="gtg-btn gtg-btn-secondary" disabled={contextLoading} onClick={() => { onRefreshContext(); void loadHistory(); void load(); }}>Actualizar evidencias</button>}</div>
        {usable && <div className="gtg-knowledge-overview"><div><strong>{experiences.length}</strong><span>Tipos de experiencias</span></div><div><strong>{interpretedCount}</strong><span>Con interpretación registrada</span></div><div><strong>{experiences.length - interpretedCount}</strong><span>Sin constancia de interpretación</span></div></div>}
        {usable && experiences.length > 0 && <div className="gtg-knowledge-filter"><label htmlFor="memory-category">Filtrar experiencias</label><select id="memory-category" value={category} onChange={event => { setCategory(event.target.value as Category | 'all'); setExpandedExperience(null); }}><option value="all">Todas</option>{categories.map(item => <option key={item} value={item}>{item}</option>)}{category !== 'all' && !categories.includes(category) && <option value={category}>{category}</option>}</select></div>}
        {contextLoading ? <p role="status">Consultando experiencias…</p> : !usable ? <p>Información de experiencias no disponible.</p> : !experiences.length ? <p>No encontramos resultados de experiencias en las fuentes consultadas.</p> : !visibleExperiences.length ? <p>No hay resultados en esta categoría.</p> : <ul className="gtg-knowledge-results">{visibleExperiences.map((row,index) => {
          const expanded = expandedExperience === row.label;
          return <li key={row.label}><button type="button" className="gtg-knowledge-result-toggle" aria-expanded={expanded} aria-controls={'memory-result-' + index} onClick={() => setExpandedExperience(expanded ? null : row.label)}><span><strong>{row.label}</strong><small>{row.category} · {date(row.updated)}</small></span><span className="gtg-knowledge-result-state">{row.interpreted ? 'Interpretación registrada' : 'Resultado guardado'} <span aria-hidden="true">{expanded ? '−' : '+'}</span></span></button>
          {expanded && <div id={'memory-result-' + index} className="gtg-knowledge-result-detail"><h4>{row.interpreted ? 'Lo que interpretó Quantum Coach' : 'Evidencia disponible'}</h4>{row.summary ? <p className="gtg-knowledge-summary">{row.summary}</p> : <p>{row.interpreted ? 'Hay una interpretación registrada, pero no recibimos su resumen.' : 'Hay un resultado guardado. No pudimos verificar una interpretación del Coach.'}</p>}{row.savedRuns !== null && <small>Ejecuciones identificadas en el historial disponible: {row.savedRuns}.</small>}<small>Que un resultado esté guardado no significa que el Coach lo haya usado en una conversación reciente.</small></div>}</li>;
        })}</ul>}
      </div>
      <div className="gtg-knowledge-card"><h3>Nuestras conversaciones</h3><p>Tus conversaciones guardadas en GoToGym. No indican qué recuerdos utilizó el Coach.</p>
        {historyLoading ? <p role="status">Consultando historial…</p> : historyError ? <RetryNotice message="No pudimos consultar el historial." onRetry={() => void loadHistory()} busy={historyLoading} /> : history && (history.length ? <details className="gtg-knowledge-evidence"><summary>{history.length} conversaciones disponibles</summary><ul className="gtg-knowledge-results">{history.slice(0,historyLimit).map(row => <li key={row.id}><strong>{row.title}</strong><small>Actualizada: {date(row.updatedAt)}</small></li>)}</ul>{history.length > historyLimit && <button className="gtg-btn gtg-btn-secondary" onClick={() => setHistoryLimit(n => n+6)}>Ver más conversaciones</button>}</details> : <p>No encontramos conversaciones en el historial consultado. Puedes iniciar una cuando quieras.</p>)}
        <a href="https://app.gotogym.store/">Abrir GoToGym para consultar el historial</a>
      </div>
      <div className="gtg-knowledge-card"><h3>Mi evolución y fuentes</h3><p>Observaciones de bienestar y fuentes de información; no son diagnósticos ni conclusiones del Coach.</p>
        {usable ? <dl className="gtg-knowledge-stats"><dt>Aspectos de bienestar respondidos</dt><dd>{amount(variables.answered_questions)}</dd><dt>Tipos de documentos disponibles</dt><dd>{amount(obj(context?.documents).count)}</dd><dt>Dispositivos o servicios conectados</dt><dd>{Array.isArray(obj(context?.devices).connected_providers) ? arr(obj(context?.devices).connected_providers).length : 'Sin información'}</dd></dl> : <p>Fuentes de bienestar no disponibles.</p>}
        {memory?.observationCount !== undefined && <p>Observaciones voluntarias de entrenamiento disponibles: {memory.observationCount} (últimos 90 días).</p>}
        {Boolean(memory?.observations?.length) && <details className="gtg-knowledge-evidence"><summary>Ver observaciones voluntarias</summary><ul className="gtg-knowledge-results">{memory?.observations?.map((row,i) => <li key={row.id || i}><strong>{row.completed ? 'Actividad realizada' : 'Actividad no realizada'}</strong><small>{row.occurredOn}</small></li>)}</ul></details>}
        <div className="gtg-knowledge-links"><a href="/app-gotogym">Ver mi progreso</a><a href="/smartwatch">Ver mis dispositivos</a></div>
      </div>
      <details className="gtg-knowledge-card gtg-knowledge-evidence"><summary>¿Qué otras fuentes utiliza el Coach?</summary><p>Existen otras fuentes, como recuerdos de conversaciones e interpretaciones de video. Aquí aún no podemos mostrar su detalle ni confirmar si se usaron en una respuesta.</p></details>
    </>}
    {view === 'privacy' && <>
      {memory && <>
        <div className={'gtg-memory__consent' + (available ? ' is-on' : '')}><div><h3>{memory.enabled ? 'Preferencias autorizadas' : 'Preferencias desactivadas'}</h3><p>{available ? 'El Coach puede usar tus preferencias de entrenamiento.' : 'Las preferencias no están habilitadas para personalizar tus conversaciones.'} Desactivar este permiso no borra los datos guardados ni desactiva el historial, los resultados de experiencias u otras fuentes.</p></div>
          <button type="button" className="gtg-btn gtg-btn-secondary" disabled={disabled || (!memory.enabled && memory.featureMode === 'off')} onClick={() => void run(current => setMemoryConsent(!current.enabled, current.version), memory.enabled ? 'Permiso de preferencias desactivado.' : 'Permiso de preferencias activado.')}>{memory.enabled ? 'Desactivar preferencias' : 'Activar preferencias'}</button></div>
        <div className="gtg-memory__danger"><h3>Borrar preferencias y observaciones</h3><p>Elimina las preferencias prácticas y las observaciones de este módulo, incluidas sus versiones anteriores. No elimina conversaciones, perfil, documentos, experiencias ni otras memorias. No se puede deshacer.</p>
          {confirming === 'all' ? <div className="gtg-memory__confirm"><span>¿Confirmas el borrado de preferencias y observaciones?</span><button className="gtg-btn gtg-btn-danger" disabled={disabled} onClick={() => void run(current => forgetAllMemory(current.version), 'Preferencias y observaciones eliminadas.')}>Confirmar borrado</button><button className="gtg-btn gtg-btn-secondary" onClick={() => setConfirming(null)}>Cancelar</button></div> : <button className="gtg-btn gtg-btn-danger" disabled={disabled} onClick={() => setConfirming('all')}>Borrar preferencias y observaciones</button>}
        </div>
      </>}
      <div className="gtg-knowledge-card"><h3>Mis otras fuentes y permisos</h3><p>Los resultados y documentos pueden incluir información sensible. Cada fuente tiene sus propios controles. No existe aquí un botón que elimine todo el conocimiento del Coach.</p><a href="/consents">Gestionar permisos de aplicaciones</a><a href="/smartwatch">Gestionar dispositivos</a><a href="https://app.gotogym.store/">Abrir mi cuenta GoToGym</a></div>
    </>}
  </section>;
};
