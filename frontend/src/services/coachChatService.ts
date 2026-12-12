import { api } from './api';

// Both coaches answer through the same central chat (with the person's memory); the role decides which one.
export const COACH_CHAT_PATH = '/api/chat/';
export const PERSONAL_COACH_PATH = COACH_CHAT_PATH;
export const BUSINESS_COACH_PATH = COACH_CHAT_PATH;

/** Which Quantum Coach answers: the organization's HR coach or the person's own coach. */
export type CoachScope = 'business' | 'personal';

export interface CoachReply {
  text: string;
  sessionId: number | null;
  recommendations: string[];
  riskFlags: string[];
  /** True when part of the evidence was unavailable: the answer must say so instead of filling the gap. */
  partial: boolean;
  warnings: string[];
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
    text: asText(data.output) || asText(data.answer) || asText(data.response),
    sessionId: Number.isFinite(sessionId) && sessionId > 0 ? sessionId : null,
    recommendations: asTextList(data.recommendations),
    riskFlags: asTextList(data.risk_flags),
    partial: data.partial === true,
    warnings: asTextList(data.warnings),
  };
};

export interface CoachSendOptions {
  /** Stable id of the conversation so the central coach keeps the thread and the person's memory. */
  conversationId: string;
  /** Required for the HR coach: the organization whose aggregated data it may use. */
  organizationId?: number | null;
}

export const sendCoachMessage = async (
  message: string,
  options: CoachSendOptions,
  scope: CoachScope = 'business',
): Promise<CoachReply> => {
  const trimmed = message.trim();
  if (!trimmed) {
    throw new CoachChatError('empty', 'Escribe una consulta para el Quantum Coach.');
  }
  if (scope === 'business' && !options.organizationId) {
    throw new CoachChatError('forbidden', 'No encontramos una organización asociada a tu cuenta.');
  }

  try {
    const response = await api.post(COACH_CHAT_PATH, scope === 'personal'
      ? { message: trimmed, conversation_id: options.conversationId, ai_role: 'personal' }
      : {
        message: trimmed,
        conversation_id: options.conversationId,
        ai_role: 'business',
        organization_id: options.organizationId,
        business_context: { workspace: { organization_id: options.organizationId } },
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
        scope === 'personal'
          ? 'Tu cuenta no tiene permiso para usar el Quantum Coach personal.'
          : 'Tu cuenta no tiene permiso de operador en una empresa. Solicita acceso a tu administrador.',
      );
    }
    throw new CoachChatError('unavailable', 'El Quantum Coach no está disponible en este momento. Inténtalo de nuevo.');
  }
};

export const BUSINESS_REPORT_PATH = '/api/business/reports/generate/';

/** Generates the authorized executive report in the central API and returns the PDF. */
export const requestBusinessReport = async (organizationId: number): Promise<{ blob: Blob; filename: string }> => {
  try {
    const response = await api.post(BUSINESS_REPORT_PATH, {
      organization_id: organizationId,
      report_type: 'hr_monthly',
      artifact_format: 'pdf',
    }, { responseType: 'blob' });
    const disposition = String(response.headers?.['content-disposition'] ?? '');
    return {
      blob: response.data as Blob,
      filename: /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? 'informe-rrhh.pdf',
    };
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 401) throw new CoachChatError('unauthorized', 'Tu sesión expiró. Inicia sesión nuevamente.');
    if (status === 403) throw new CoachChatError('forbidden', 'Tu cuenta no tiene permiso para generar informes de esta organización.');
    throw new CoachChatError('unavailable', 'No pudimos generar el informe. Inténtalo de nuevo.');
  }
};
