import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CoachChatError, requestBusinessReport, sendCoachMessage, type CoachScope } from '../../src/services/coachChatService';
import { getBusinessMembers } from '../../src/services/businessMembersService';

export interface CoachMessage {
  id: number;
  role: 'user' | 'coach';
  text: string;
  recommendations?: string[];
  riskFlags?: string[];
  partial?: boolean;
  warnings?: string[];
}

interface CoachState {
  messages: CoachMessage[];
  sending: boolean;
  reporting: boolean;
  error: string;
  drawerOpen: boolean;
  noticeAccepted: boolean;
  organizationName: string;
  loadOrganization: () => void;
  send: (text: string, scope?: CoachScope) => Promise<void>;
  retry: () => Promise<void>;
  reset: () => void;
  downloadReport: () => Promise<void>;
  openDrawer: () => void;
  closeDrawer: () => void;
  acceptNotice: () => void;
}

const NOTICE_KEY = 'gtg_coach_notice_ok';
const CoachContext = createContext<CoachState | null>(null);

export const useCoach = (): CoachState => {
  const value = useContext(CoachContext);
  if (!value) throw new Error('useCoach requiere CoachProvider');
  return value;
};

const friendly = (err: unknown, fallback: string) => (err instanceof CoachChatError ? err.message : fallback);

export const CoachProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [noticeAccepted, setNoticeAccepted] = useState(() => {
    try { return window.localStorage.getItem(NOTICE_KEY) === '1'; } catch { return false; }
  });
  const [organizationName, setOrganizationName] = useState('');
  const organizationRequested = useRef(false);
  const scopeRef = useRef<CoachScope>('business');
  const conversationId = useRef('');
  const organizationId = useRef<number | null>(null);
  const newConversation = (scope: CoachScope) => { conversationId.current = `developers-${scope}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; };
  const lastText = useRef('');
  const nextId = useRef(1);

  const loadOrganization = useCallback(() => {
    if (organizationRequested.current) return;
    organizationRequested.current = true;
    getBusinessMembers().then(result => { organizationId.current = result.organizationId; setOrganizationName(result.organizationName); }).catch(() => { organizationRequested.current = false; });
  }, []);

  const send = useCallback(async (text: string, scope: CoachScope = 'business') => {
    const message = text.trim();
    if (!message || sending) return;
    if (scopeRef.current !== scope) {
      // Each coach keeps its own conversation: never carry a business session into the personal chat.
      scopeRef.current = scope;
      conversationId.current = '';
      setMessages([]);
    }
    lastText.current = message;
    setError('');
    setMessages(current => [...current, { id: nextId.current++, role: 'user', text: message }]);
    setSending(true);
    try {
      if (!conversationId.current) newConversation(scope);
      if (scope === 'business' && !organizationId.current) organizationId.current = (await getBusinessMembers()).organizationId;
      const reply = await sendCoachMessage(message, { conversationId: conversationId.current, organizationId: organizationId.current }, scope);
      setMessages(current => [...current, {
        id: nextId.current++,
        role: 'coach',
        text: reply.text || 'No hay información suficiente para responder esta consulta.',
        recommendations: reply.recommendations,
        riskFlags: reply.riskFlags,
        partial: reply.partial,
        warnings: reply.warnings,
      }]);
    } catch (err) {
      setError(friendly(err, 'No se pudo completar la consulta.'));
    } finally {
      setSending(false);
    }
  }, [sending]);

  const retry = useCallback(async () => {
    if (!lastText.current) return;
    // La consulta ya está en el historial: se vuelve a enviar sin duplicar el mensaje de la persona.
    setMessages(current => current.slice(0, -1));
    await send(lastText.current, scopeRef.current);
  }, [send]);

  const reset = useCallback(() => {
    setMessages([]);
    setError('');
    conversationId.current = '';
    lastText.current = '';
  }, []);

  const downloadReport = useCallback(async () => {
    if (reporting) return;
    setError('');
    setReporting(true);
    try {
      const { organizationId } = await getBusinessMembers();
      if (!organizationId) throw new CoachChatError('forbidden', 'No encontramos una organización asociada a tu cuenta.');
      const { blob, filename } = await requestBusinessReport(organizationId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(friendly(err, 'No se pudo generar el informe.'));
    } finally {
      setReporting(false);
    }
  }, [reporting]);

  const acceptNotice = useCallback(() => {
    setNoticeAccepted(true);
    try { window.localStorage.setItem(NOTICE_KEY, '1'); } catch { /* sin almacenamiento */ }
  }, []);

  const value = useMemo<CoachState>(() => ({
    messages, sending, reporting, error, drawerOpen, noticeAccepted, organizationName, loadOrganization,
    send, retry, reset, downloadReport, acceptNotice,
    openDrawer: () => setDrawerOpen(true),
    closeDrawer: () => setDrawerOpen(false),
  }), [messages, sending, reporting, error, drawerOpen, noticeAccepted, organizationName, loadOrganization, send, retry, reset, downloadReport, acceptNotice]);

  return <CoachContext.Provider value={value}>{children}</CoachContext.Provider>;
};
