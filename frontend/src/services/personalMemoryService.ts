import { api } from './api';

/** Preferencias prácticas gestionadas por el registro personal; no representa toda la memoria del Coach. */
export type MemoryPredicate = 'training_time' | 'available_days' | 'preferred_activity' | 'training_goal' | 'training_barrier';

export interface MemoryFact {
  factId: string;
  predicate: MemoryPredicate;
  label: string;
  value: string;
  sourceType?: string;
  observedAt?: string;
  recordedAt?: string;
  expiresAt?: string;
  corrected?: boolean;
}

export interface PersonalMemory {
  enabled: boolean;
  version: number;
  facts: MemoryFact[];
  featureMode?: string;
  observationCount?: number;
  observations?: MemoryObservation[];
}

export interface MemoryObservation {
  id: string;
  occurredOn: string;
  completed: boolean;
}
const record = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (v: unknown): string => typeof v === 'string' ? v : '';
export interface MemoryConversation { id: string; title: string; updatedAt: string; }
export const getMemoryConversations = async (): Promise<MemoryConversation[]> => {
  const data = record((await api.get('/api/chat-conversations/')).data);
  if (!Array.isArray(data.conversations)) throw new Error('Historial no disponible');
  return data.conversations.map(record).filter(row => str(row.id)).slice(0, 80)
    .map(row => ({ id: str(row.id), title: str(row.title).slice(0, 160) || 'Conversación sin título', updatedAt: str(row.updated_at) }));
};

export const MEMORY_FIELDS: ReadonlyArray<{ predicate: MemoryPredicate; label: string; placeholder: string }> = [
  { predicate: 'training_time', label: 'Horario preferido para entrenar', placeholder: 'Por las mañanas' },
  { predicate: 'available_days', label: 'Días disponibles', placeholder: 'Lunes, miércoles y viernes' },
  { predicate: 'preferred_activity', label: 'Actividad preferida', placeholder: 'Caminar' },
  { predicate: 'training_goal', label: 'Meta de entrenamiento', placeholder: 'Correr cinco kilómetros' },
  { predicate: 'training_barrier', label: 'Barrera para entrenar', placeholder: 'Falta de tiempo entre semana' },
];

const PATH = '/api/knowledge/personal/';
const isPredicate = (value: unknown): value is MemoryPredicate => MEMORY_FIELDS.some(field => field.predicate === value);

export const parseMemory = (payload: unknown): PersonalMemory => {
  const data = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
  const rows = Array.isArray(data.facts) ? data.facts : [];
  const facts: MemoryFact[] = rows
    .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
    .filter(row => isPredicate(row.predicate) && typeof row.value === 'string')
    .map(row => ({
      factId: String(row.fact_id ?? ''),
      predicate: row.predicate as MemoryPredicate,
      label: typeof row.label === 'string' ? row.label : '',
      value: row.value as string,
      sourceType: str(row.source_type), observedAt: str(row.observed_at), recordedAt: str(row.recorded_at),
      expiresAt: str(row.expires_at), corrected: Boolean(row.supersedes),
    }));
  return {
    enabled: data.enabled === true,
    version: typeof data.state_version === 'number' ? data.state_version : 0,
    facts,
    featureMode: str(data.feature_mode),
    observationCount: Array.isArray(data.observations) ? data.observations.length : undefined,
    observations: Array.isArray(data.observations) ? data.observations.map(record).filter(row => typeof row.completed === 'boolean' && str(row.occurred_on)).map(row => ({ id: str(row.observation_id), occurredOn: str(row.occurred_on), completed: row.completed as boolean })) : undefined,
  };
};

/** Clave idempotente de cada cambio: un reintento del mismo clic no duplica el dato. */
const eventKey = (): string => {
  const cryptoApi = typeof globalThis !== 'undefined' ? (globalThis as { crypto?: { randomUUID?: () => string } }).crypto : undefined;
  return cryptoApi?.randomUUID ? cryptoApi.randomUUID() : `evt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export const getPersonalMemory = async (): Promise<PersonalMemory> => parseMemory((await api.get(PATH)).data);

export const setMemoryConsent = async (enabled: boolean, version: number): Promise<PersonalMemory> =>
  parseMemory((await api.patch(PATH, { enabled, expected_version: version, event_key: eventKey() })).data);

export const saveMemoryFact = async (predicate: MemoryPredicate, value: string, version: number): Promise<PersonalMemory> =>
  parseMemory((await api.post(PATH, { predicate, value, expected_version: version, event_key: eventKey() })).data);

export const forgetMemoryFact = async (factId: string, version: number): Promise<PersonalMemory> =>
  parseMemory((await api.delete(`${PATH}${factId}/`, { data: { expected_version: version, event_key: eventKey() } })).data);

export const forgetAllMemory = async (version: number): Promise<PersonalMemory> =>
  parseMemory((await api.delete(PATH, { data: { confirm_forget_all: true, expected_version: version, event_key: eventKey() } })).data);

/** Mensaje claro para la persona según lo que respondió el servidor. */
export const memoryErrorMessage = (error: unknown): string => {
  const response = (error as { response?: { status?: number; data?: { detail?: unknown } } })?.response;
  if (response?.status === 409) return 'Tu memoria cambió en otra pantalla. La actualicé: revisa e inténtalo de nuevo.';
  if (response?.status === 400) {
    const detail = typeof response.data?.detail === 'string' ? response.data.detail : '';
    return detail || 'Ese dato no se puede guardar. Usa una frase corta sobre tu entrenamiento, sin datos de salud ni personales.';
  }
  if (response?.status === 401 || response?.status === 403) return 'Tu sesión terminó. Inicia sesión de nuevo.';
  return 'No pude conectar con tu memoria. Inténtalo de nuevo.';
};
