import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { CoachContextResponse } from '../../src/services/wellbeingService';

interface AppGoToGymSectionProps {
  data: CoachContextResponse | null;
  loading: boolean;
  error: string | null;
  forbidden: boolean;
  onRefresh?: () => void;
  onOpenCoach?: () => void;
}

interface BmiCategory {
  label: string;
  range: string;
  min: number;
  max: number;
  color: string;
}

const bmiCategories: BmiCategory[] = [
  { label: 'Delgadez severa', range: '< 16.0', min: 0, max: 15.99, color: '#1495f7' },
  { label: 'Delgadez moderada', range: '16.0 - 16.9', min: 16, max: 16.99, color: '#46c6f0' },
  { label: 'Bajo peso', range: '17.0 - 18.4', min: 17, max: 18.49, color: '#9371dd' },
  { label: 'Normal', range: '18.5 - 24.9', min: 18.5, max: 24.99, color: '#24d98c' },
  { label: 'Sobrepeso', range: '25.0 - 29.9', min: 25, max: 29.99, color: '#ffc51d' },
  { label: 'Obesidad clase I', range: '30.0 - 34.9', min: 30, max: 34.99, color: '#ff5a40' },
  { label: 'Obesidad clase II', range: '35.0 - 39.9', min: 35, max: 39.99, color: '#f12c5f' },
  { label: 'Obesidad clase III', range: '40.0 <', min: 40, max: Number.POSITIVE_INFINITY, color: '#dd0038' },
];

const ifVariableMap: Record<string, { name: string; meaning: string }> = {
  s_steps: { name: 'Actividad física y pasos', meaning: 'Movimiento diario.' },
  s_sleep: { name: 'Horas de sueño', meaning: 'Duración del descanso.' },
  s_stress_inv: { name: 'Manejo del estrés', meaning: 'Capacidad de regular el estrés. Mientras más alto, mejor manejo.' },
  s_intensity: { name: 'Intensidad de entrenamiento', meaning: 'Nivel de esfuerzo físico percibido.' },
  s_emotional: { name: 'Estabilidad emocional', meaning: 'Balance emocional percibido.' },
  s_social: { name: 'Vida social y conexiones', meaning: 'Calidad de las conexiones sociales.' },
  s_hrv: { name: 'Recuperación / variabilidad cardiaca', meaning: 'Sensación de recuperación física.' },
  s_bio_age: { name: 'Vitalidad percibida', meaning: 'Energía o edad biológica percibida.' },
  s_sleep_quality: { name: 'Calidad del sueño', meaning: 'Qué tan reparador fue el descanso.' },
  s_circadian: { name: 'Rutina circadiana', meaning: 'Regularidad de horarios y ritmo diario.' },
  s_focus: { name: 'Capacidad de enfoque', meaning: 'Concentración y atención sostenida.' },
  s_mood_sust: { name: 'Estado de ánimo sostenido', meaning: 'Estabilidad del ánimo en el tiempo.' },
  s_flow: { name: 'Estado de flow', meaning: 'Frecuencia de momentos de concentración profunda.' },
  s_purpose: { name: 'Sentido de proposito', meaning: 'Claridad de sentido, motivación o dirección personal.' },
  s_hobbies: { name: 'Tiempo para hobbies', meaning: 'Tiempo dedicado a ocio saludable o restaurativo.' },
  s_prosocial: { name: 'Ayuda a otros', meaning: 'Conductas prosociales o de apoyo.' },
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.').replace(/[^\d.-]/g, ''));
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
};

const formatDecimal = (value: number, digits = 1): string =>
  new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);

const normalizeHeightMeters = (height: number | null): number | null => {
  if (!height || height <= 0) {
    return null;
  }

  return height > 3 ? height / 100 : height;
};

const getBmiCategory = (bmi: number | null): BmiCategory | null => {
  if (bmi === null) {
    return null;
  }

  return bmiCategories.find(category => bmi >= category.min && bmi <= category.max) ?? null;
};

const getBmiNeedleRotation = (bmi: number | null): number => {
  if (bmi === null) {
    return -120;
  }

  const min = 12;
  const max = 42;
  const clamped = Math.min(max, Math.max(min, bmi));
  return -120 + ((clamped - min) / (max - min)) * 240;
};

const getHappinessValue = (data: CoachContextResponse | null): number | null => {
  const profile = data?.profile;
  const wellbeing = data?.wellbeing_experience_value_v1?.global_wellbeing;

  const profileValue = isRecord(profile) ? readNumber(profile.happiness_index) : null;
  const wellbeingValue = isRecord(wellbeing) ? readNumber(wellbeing.happiness_index) : null;
  const value = profileValue ?? wellbeingValue;

  if (value === null) {
    return null;
  }

  if (value <= 1) {
    return value * 100;
  }

  if (value <= 10) {
    return value * 10;
  }

  return Math.min(100, value);
};

const getHappinessMessage = (value: number | null): string => {
  if (value === null) {
    return 'Esperando tu índice de bienestar';
  }

  if (value >= 80) {
    return 'Tu registro refleja bienestar alto';
  }

  if (value >= 60) {
    return 'Tu registro refleja bienestar favorable';
  }

  if (value >= 40) {
    return 'Puedes explorar espacios de recuperación';
  }

  return 'Exploremos qué puede ayudarte';
};

const formatBadges = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value
      .map(item => {
        if (typeof item === 'string') {
          return item;
        }

        if (isRecord(item)) {
          const label = item.label ?? item.name ?? item.title ?? item.id;
          return typeof label === 'string' ? label : null;
        }

        return null;
      })
      .filter((item): item is string => Boolean(item?.trim()))
      .slice(0, 4);
  }

  if (typeof value === 'string' && value.trim()) {
    return [value.trim()];
  }

  if (isRecord(value)) {
    return Object.entries(value)
      .filter(([, enabled]) => Boolean(enabled))
      .map(([key]) => key)
      .slice(0, 4);
  }

  return [];
};

const describeActiveBreaks = (value: unknown): string => {
  if (!value) {
    return 'Aún no hay registros de pausas activas.';
  }

  if (typeof value === 'string') {
    return value.trim() || 'Aún no hay registros de pausas activas.';
  }

  if (isRecord(value)) {
    const candidates = [
      value.summary,
      value.last_recommendation,
      value.last_action,
      value.status,
      value.preference,
    ];
    const found = candidates.find(candidate => typeof candidate === 'string' && candidate.trim());

    if (typeof found === 'string') {
      return found;
    }

    const keys = Object.keys(value);
    return keys.length
      ? `Memoria activa con ${keys.length} datos guardados.`
      : 'Aún no hay registros de pausas activas.';
  }

  return 'Consulta tus registros de pausas activas.';
};

export const AppGoToGymWidgetsSection: React.FC<AppGoToGymSectionProps> = ({
  data,
  loading,
  error,
  forbidden,
}) => {
  const profile = isRecord(data?.profile) ? data?.profile : {};

  const wellness = useMemo(() => {
    const weight = readNumber(profile.weight);
    const heightMeters = normalizeHeightMeters(readNumber(profile.height));
    const bmi = weight !== null && heightMeters !== null
      ? weight / (heightMeters * heightMeters)
      : null;
    const category = getBmiCategory(bmi);
    const happiness = getHappinessValue(data);
    const streak = readNumber(profile.current_streak);
    const badges = formatBadges(profile.badges);
    const activeBreaks = describeActiveBreaks(profile.active_breaks_memory);

    return {
      weight,
      heightMeters,
      bmi,
      category,
      happiness,
      happinessMessage: getHappinessMessage(happiness),
      streak,
      badges,
      activeBreaks,
    };
  }, [data, profile]);

  return (
    <section className="gtg-wellness-widgets-section">
      <div className="gtg-section-header">
        <h2 className="gtg-section-title">APP GOTO GYM</h2>
      </div>

      {loading && (
        <div className="gtg-app-gym-status">Cargando información de bienestar...</div>
      )}

      {!loading && forbidden && (
        <div className="gtg-app-gym-status is-error">Tu cuenta no tiene acceso a esta información.</div>
      )}

      {!loading && !forbidden && error && (
        <div className="gtg-app-gym-status is-error">{error}</div>
      )}

      {!loading && !forbidden && !error && (
        <div className="gtg-wellness-widgets-grid">
          <article className="gtg-bmi-widget">
            <h3>Calculadora de IMC</h3>

            <div className="gtg-bmi-input-row">
              <div className="gtg-bmi-input-card">
                <strong>{wellness.weight !== null ? `${formatDecimal(wellness.weight, 1)} kg` : 'Sin dato'}</strong>
                <span>Peso</span>
              </div>
              <div className="gtg-bmi-input-card">
                <strong>{wellness.heightMeters !== null ? `${Math.round(wellness.heightMeters * 100)} cm` : 'Sin dato'}</strong>
                <span>Estatura</span>
              </div>
            </div>

            <div className="gtg-bmi-gauge" style={{ '--bmi-needle-rotation': `${getBmiNeedleRotation(wellness.bmi)}deg` } as React.CSSProperties}>
              <div className="gtg-bmi-arc" aria-hidden="true" />
              <div className="gtg-bmi-person" aria-hidden="true" />
              <div className="gtg-bmi-needle" aria-hidden="true" />
              <div className="gtg-bmi-value">
                <strong>{wellness.bmi !== null ? formatDecimal(wellness.bmi, 1) : '--'}</strong>
                <span>IMC</span>
              </div>
            </div>

            <ul className="gtg-bmi-scale" aria-label="Clasificación IMC">
              {bmiCategories.map(category => (
                <li
                  className={wellness.category?.label === category.label ? 'is-active' : ''}
                  key={category.label}
                >
                  <span className="gtg-bmi-dot" style={{ backgroundColor: category.color }} />
                  <span className="gtg-bmi-label">{category.label}</span>
                  <strong>{category.range}</strong>
                </li>
              ))}
            </ul>
          </article>

          <article className="gtg-happiness-widget">
            <div>
              <h3>Índice de felicidad</h3>
              <p>{wellness.happinessMessage}</p>
            </div>
            <div
              className="gtg-happiness-ring"
              style={{ '--happiness-value': `${wellness.happiness ?? 0}%` } as React.CSSProperties}
              aria-label={`Índice de felicidad ${wellness.happiness !== null ? Math.round(wellness.happiness) : 0}%`}
            >
              <div className="gtg-happiness-heart" aria-hidden="true" />
              <strong>{wellness.happiness !== null ? `${Math.round(wellness.happiness)}%` : '--'}</strong>
            </div>
            <span className="gtg-happiness-source">happiness_index</span>
          </article>

          <article className="gtg-progress-widget">
            <div className="gtg-progress-header">
              <span>Progreso personal</span>
              <strong>{wellness.streak !== null ? `${Math.round(wellness.streak)} días` : 'Sin racha'}</strong>
            </div>

            <div className="gtg-progress-main">
              <div className="gtg-progress-stat">
                <span>Racha actual</span>
                <strong>{wellness.streak !== null ? Math.round(wellness.streak) : '--'}</strong>
                <small>días consecutivos</small>
              </div>
              <div className="gtg-progress-breaks">
                <span>Pausas activas</span>
                <p>{wellness.activeBreaks}</p>
              </div>
            </div>

            <div className="gtg-progress-badges">
              <span>Insignias y logros</span>
              {wellness.badges.length > 0 ? (
                <div className="gtg-progress-badge-list">
                  {wellness.badges.map(badge => (
                    <strong key={badge}>{badge}</strong>
                  ))}
                </div>
              ) : (
                <p>Aún no hay insignias registradas.</p>
              )}
            </div>
          </article>
        </div>
      )}
    </section>
  );
};

// The public-facing panel uses an explicit allowlist of personal wellbeing fields.
const field = (source: unknown, key: string): unknown => isRecord(source) ? source[key] : undefined;
const rows = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const numberIn = (value: unknown, min: number, max: number): number | null => {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const ratio = (value: unknown) => numberIn(value, 0, 1);
const count = (value: unknown) => {
  const n = numberIn(value, 0, Number.MAX_SAFE_INTEGER);
  return n !== null && Number.isInteger(n) ? n : null;
};
const percent = (n: number | null) => n === null ? 'Sin datos' : `${Math.round(n * 100)}%`;
const textOf = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const dateOf = (value: unknown) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

type PersonalScore = { id: string; label: string; score: number };
const toScore = (id: unknown, value: unknown): PersonalScore | null => {
  if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(ifVariableMap, id)) return null;
  const variable = ifVariableMap[id];
  const score = numberIn(value, 1, 10);
  return variable && score !== null ? { id, label: variable.name, score } : null;
};
const scoreFromRow = (row: unknown) => toScore(field(row, 'question_id'), field(row, 'score') ?? field(row, 'value') ?? field(row, 'answer'));
const scoresFrom = (source: unknown): PersonalScore[] => {
  const candidates = Array.isArray(source) ? source.map(scoreFromRow)
    : isRecord(source) ? Object.entries(source).map(([id, value]) => toScore(id, value)) : [];
  return candidates.filter((item): item is PersonalScore => item !== null);
};
const experienceNames: Record<string, string> = {
  'exp-002_goal_coherence': 'Alimentación y objetivos',
  'exp-003_metabolic_profile': 'Perfil metabólico',
  'exp-007_lifestyle_intelligence': 'Estilo de vida',
  'exp-008_motivation': 'Motivación',
  'exp-009_progression': 'Progreso de entrenamiento y hábitos',
  'exp-005_body_trend': 'Tendencia corporal',
};
const providerNames: Record<string, string> = {
  google_fit: 'Google Fit', google_health: 'Google Health', fitbit: 'Fitbit',
  garmin: 'Garmin', whoop: 'WHOOP', apple_health: 'Apple Health', health_connect: 'Health Connect',
};
const knownProviders = (value: unknown): string[] => rows(value).flatMap(item => {
  const key = textOf(item).toLowerCase();
  return Object.prototype.hasOwnProperty.call(providerNames, key) ? [providerNames[key]!] : [];
});

export const AppGoToGymSection: React.FC<AppGoToGymSectionProps> = ({
  data, loading, error, forbidden, onRefresh, onOpenCoach,
}) => {
  const wellbeing = data?.wellbeing_experience_value_v1;
  const global = wellbeing?.global_wellbeing;
  const variables = wellbeing?.if_variable_payload;
  const snapshot = data?.if_snapshot;
  const latest = field(snapshot, 'latest_record');
  const portfolio = wellbeing?.portfolio_summary;
  const profile = data?.profile;
  const devices = data?.devices;
  const usable = !loading && !forbidden && !error;
  const fullName = textOf(field(profile, 'full_name'));
  const firstName = fullName && !fullName.includes('@') ? fullName.split(/\s+/)[0] : '';
  // generated_at is the response generation time, not the time the person answered.
  const consultedAt = dateOf(wellbeing?.generated_at);
  const happiness = ratio(field(global, 'happiness_index')) ?? ratio(field(profile, 'happiness_index')) ?? ratio(field(latest, 'value'));
  const average = ratio(field(global, 'avg_7d'));
  const delta = numberIn(field(global, 'delta_7d'), -1, 1);
  const streak = count(field(profile, 'current_streak'));
  const scoreMap = new Map<string, PersonalScore>();
  // Prefer the documented presentation contract; fall back to older personal snapshots.
  for (const source of [field(profile, 'scores'), field(latest, 'scores'), field(snapshot, 'scores'), field(snapshot, 'answers'), field(variables, 'responses')]) {
    for (const score of scoresFrom(source)) scoreMap.set(score.id, score);
  }
  const scores = Array.from(scoreMap.values());
  const answered = count(field(variables, 'answered_questions')) ?? (scores.length > 0 ? scores.length : null);
  const summary = field(variables, 'summary');
  const strengths = scoresFrom(field(summary, 'top_scores') ?? field(variables, 'top_scores')).slice(0, 4);
  const priorities = scoresFrom(field(summary, 'low_scores') ?? field(variables, 'low_scores')).slice(0, 4);
  const tracked = count(field(portfolio, 'experiences_tracked'));
  const providers = Array.isArray(field(devices, 'connected_providers')) ? field(devices, 'connected_providers') as unknown[] : null;
  const connected = providers === null ? null : providers.length;
  const experiences = rows(wellbeing?.experience_value_pack).flatMap(item => {
    const id = textOf(field(item, 'experience_id'));
    if (!Object.prototype.hasOwnProperty.call(experienceNames, id)) return [];
    return [{ id, label: experienceNames[id]!, updated: dateOf(field(item, 'updated_at')) }];
  });
  const docCount = count(field(data?.documents, 'count'));
  const records = count(field(global, 'records_14d'));
  const hasData = happiness !== null || average !== null || delta !== null || streak !== null || answered !== null || tracked !== null || connected !== null || scores.length > 0 || strengths.length > 0 || priorities.length > 0 || experiences.length > 0 || docCount !== null || records !== null;
  const trend = delta === null ? 'Sin historial suficiente' : delta === 0 ? 'Sin cambio' : `${delta > 0 ? '+' : '−'}${formatDecimal(Math.abs(delta) * 100, 1)} puntos porcentuales`;
  const scoreList = (items: PersonalScore[], empty: string) => items.length
    ? <ul className="gtg-personal-scores">{items.map(item => <li key={item.id}><span>{item.label}</span><strong>{formatDecimal(item.score, Number.isInteger(item.score) ? 0 : 1)}/10</strong></li>)}</ul>
    : <p className="gtg-personal-muted">{empty}</p>;

  return (
    <section className="gtg-app-gym-section gtg-app-gym-dynamic gtg-personal-panel" aria-labelledby="personal-progress-title">
      <header className="gtg-personal-header">
        <div>
          <span className="gtg-personal-eyebrow">Mi progreso</span>
          <h1 id="personal-progress-title">{usable && firstName ? `Hola, ${firstName}.` : 'Mi bienestar'}</h1>
          <p>No todos los días se sienten igual. Tus registros te ayudan a reconocer patrones y elegir qué cuidar hoy.</p>
        </div>
        <div className="gtg-personal-statusline">
          {usable && consultedAt && <small>Información consultada: {consultedAt}</small>}
          {onRefresh && <button type="button" className="gtg-personal-action" disabled={loading} onClick={onRefresh}>{loading ? 'Actualizando…' : 'Actualizar información'}</button>}
        </div>
      </header>

      {loading && <p className="gtg-app-gym-status" role="status">Estamos consultando tu bienestar…</p>}
      {!loading && forbidden && <p className="gtg-app-gym-status is-error" role="alert">No tienes acceso a esta información. Revisa los permisos de tu cuenta.</p>}
      {!loading && !forbidden && error && <p className="gtg-app-gym-status is-error" role="alert">No pudimos consultar tu información. Actualiza para volver a intentarlo.</p>}

      {usable && <>
        {!hasData && <p className="gtg-personal-empty" role="status">Aún no hay suficientes registros para mostrar tu progreso. No necesitas tener todo resuelto para empezar: registra cómo te sientes en GoToGym.</p>}
        <section aria-labelledby="personal-summary-title">
          <h2 id="personal-summary-title" className="gtg-personal-section-title">¿Cómo estás?</h2>
          <div className="gtg-personal-metrics">
            <article className="gtg-personal-card gtg-personal-primary">
              <h3>Índice de felicidad</h3>
              <strong className="gtg-personal-number">{percent(happiness)}</strong>
              {happiness !== null && <div className="gtg-personal-track" role="meter" aria-label="Índice de felicidad" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(happiness * 100)}><span style={{ width: `${happiness * 100}%` }} /></div>}
              <p>{happiness === null ? 'Aún no hay un índice disponible.' : 'Un indicador de bienestar basado en tus registros.'}</p>
            </article>
            <article className="gtg-personal-card">
              <h3>Mi semana</h3>
              <strong className="gtg-personal-number">{percent(average)}</strong>
              <p>Promedio de los últimos 7 días.</p>
              <small>{trend}</small>
            </article>
            <article className="gtg-personal-card">
              <h3>Mis registros</h3>
              <strong className="gtg-personal-number">{answered === null ? 'Sin datos' : answered}</strong>
              <p>Aspectos de bienestar respondidos.</p>
              {streak !== null && <small>Racha actual: {streak} {streak === 1 ? 'día' : 'días'}</small>}
            </article>
            <article className="gtg-personal-card">
              <h3>Mis experiencias</h3>
              <strong className="gtg-personal-number">{tracked === null ? 'Sin datos' : tracked}</strong>
              <p>Experiencias con información registrada.</p>
              <small>{connected === null ? 'Sin información de dispositivos' : `${connected} ${connected === 1 ? 'dispositivo o servicio conectado' : 'dispositivos o servicios conectados'}`}</small>
            </article>
          </div>
        </section>

        <section aria-labelledby="personal-insights-title">
          <h2 id="personal-insights-title" className="gtg-personal-section-title">Conoce tu bienestar</h2>
          <div className="gtg-personal-insights">
            <article className="gtg-personal-card"><h3>Tus fortalezas</h3><p>Los aspectos que mejor valoraste en tus respuestas.</p>{scoreList(strengths, 'Aún no hay fortalezas registradas.')}</article>
            <article className="gtg-personal-card"><h3>Oportunidades para crecer</h3><p>Son aspectos que puedes explorar a tu ritmo, sin compararte con otras personas. No son un diagnóstico.</p>{scoreList(priorities, 'Aún no hay información suficiente para identificar prioridades.')}</article>
          </div>
        </section>

        <aside className="gtg-personal-coach" aria-label="Acompañamiento de Quantum Coach">
          <div><h2>Quantum Coach</h2><p>Un dato puede abrir una pregunta. Conversemos sobre tus hábitos y lo que quieres cuidar a partir de tus registros.</p></div>
          {onOpenCoach ? <button type="button" className="gtg-personal-action is-primary" onClick={onOpenCoach}>Conversar con mi Coach</button> : <Link className="gtg-personal-action is-primary" to="/dashboard">Conversar con mi Coach</Link>}
        </aside>

        <section aria-labelledby="personal-details-title">
          <h2 id="personal-details-title" className="gtg-personal-section-title">Explora tus datos</h2>
          <details className="gtg-personal-details"><summary>Mis respuestas de bienestar</summary>
            <p>Consulta los aspectos que has registrado, en una escala de 1 a 10.</p>{scoreList(scores, 'No hay respuestas disponibles todavía.')}
            {records !== null && <p>Registros de los últimos 14 días: {records}.</p>}
          </details>
          <details className="gtg-personal-details"><summary>Mis experiencias y aprendizajes</summary>
            {experiences.length ? <ul className="gtg-personal-scores">{experiences.map((item, index) => <li key={`${item.id}-${index}`}><span>{item.label}</span>{item.updated && <small>{item.updated}</small>}</li>)}</ul> : <p>No hay experiencias detalladas disponibles todavía.</p>}
            {docCount !== null && <p>Tipos de documentos registrados: {docCount}.</p>}
            <Link to="/memory">Consultar mi memoria</Link>
          </details>
          <details className="gtg-personal-details"><summary>Mis dispositivos</summary>
            <p>{connected === null ? 'No contamos con información sobre tus conexiones.' : connected === 0 ? 'No tienes dispositivos conectados.' : 'Consulta las fuentes de información que tienes conectadas.'}</p>
            {providers !== null && knownProviders(providers).length > 0 && <p>{knownProviders(providers).join(' · ')}</p>}
            <Link to="/smartwatch">Ver mis dispositivos</Link>
          </details>
        </section>
      </>}

      <footer className="gtg-personal-privacy"><span>Tus datos y permisos, bajo tu control.</span><Link to="/consents">Gestionar mis permisos</Link></footer>
    </section>
  );
};
