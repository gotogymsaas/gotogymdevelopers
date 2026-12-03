import { api } from './api';

export const BUSINESS_COACH_PATH = '/api/agents/business/message/';

export interface CoachReply {
  text: string;
  sessionId: number | null;
  recommendations: string[];
  riskFlags: string[];
}

export class CoachChatError extends Error {
  readonly kind: 'unauthorized' | 'forbidden' | 'empty' | 'unavailable';

  constructor(kind: CoachChatError['kind'], message: string) {
    super(message);
    this.name = 'CoachChatError';
    this.kind = kind;
  }
}

const asText = (value: unknown): string => {
  if (typeof value === 'string') {
    return value;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['text', 'title', 'message', 'label', 'summary']) {
      if (typeof record[key] === 'string') {
        return record[key] as string;
      }
    }
  }
  return '';
};

const asTextList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(asText).filter(item => item.length > 0) : [];

export const parseCoachReply = (payload: unknown): CoachReply => {
  const data = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
  const sessionId = Number(data.session_id);
  return {
    text: asText(data.output),
    sessionId: Number.isFinite(sessionId) && sessionId > 0 ? sessionId : null,
    recommendations: asTextList(data.recommendations),
    riskFlags: asTextList(data.risk_flags),
  };
};

export const sendCoachMessage = async (message: string, sessionId?: number | null): Promise<CoachReply> => {
  const trimmed = message.trim();
  if (!trimmed) {
    throw new CoachChatError('empty', 'Escribe una consulta para el Quantum Coach.');
  }

  try {
    const response = await api.post(BUSINESS_COACH_PATH, {
      message: trimmed,
      page: 'developers-coach-rrhh',
      ...(sessionId ? { session_id: sessionId } : {}),
    });
    return parseCoachReply(response.data);
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 401) {
      throw new CoachChatError('unauthorized', 'Tu sesión expiró. Inicia sesión nuevamente.');
    }
    if (status === 403) {
      throw new CoachChatError(
        'forbidden',
        'Tu cuenta no tiene permiso de operador en una empresa. Solicita acceso a tu administrador.',
      );
    }
    throw new CoachChatError('unavailable', 'El Quantum Coach no está disponible en este momento. Inténtalo de nuevo.');
  }
};
