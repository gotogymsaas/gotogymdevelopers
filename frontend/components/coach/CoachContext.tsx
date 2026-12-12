import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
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

interface ConversationState {
  messages: CoachMessage[];
  sending: boolean;
  error: string;
  send: (text: string) => Promise<void>;
  retry: () => Promise<void>;
  reset: () => void;
}

interface CoachState extends ConversationState {
  reporting: boolean;
  drawerOpen: boolean;
  noticeAccepted: boolean;
  organizationName: string;
  loadOrganization: () => void;
  downloadReport: () => Promise<void>;
  openDrawer: () => void;
  closeDrawer: () => void;
  acceptNotice: () => void;
}

type SharedCoachState = Omit<CoachState, keyof ConversationState>;
interface CoachContextValue extends SharedCoachState {
  conversations: Record<CoachScope, ConversationState>;
}

const NOTICE_KEY = 'gtg_coach_notice_ok';
const CoachContext = createContext<CoachContextValue | null>(null);

export const useCoach = (scope: CoachScope = 'business'): CoachState => {
  const value = useContext(CoachContext);
  if (!value) throw new Error('useCoach requiere CoachProvider');
  const { conversations, ...shared } = value;
  return { ...shared, ...conversations[scope] };
};

const friendly = (err: unknown, fallback: string) => (err instanceof CoachChatError ? err.message : fallback);

/** A separate thread per scope, independent of the currently visible panel.
 * An in-flight answer can only update the thread that requested it.
 */
const useConversation = (scope: CoachScope, getOrganizationId: () => Promise<number | null>) => {
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const conversationId = useRef('');
  const lastText = useRef('');
  const pending = useRef(false);
  const generation = useRef(0);
  const nextId = useRef(1);

  const transmit = useCallback(async (text: string, append: boolean) => {
    const message = text.trim();
    if (!message || pending.current) return;
    pending.current = true;
    const requestGeneration = generation.current;
    lastText.current = message;
    setError('');
    if (append) {
      const userMessage: CoachMessage = { id: nextId.current++, role: 'user', text: message };
      setMessages(current => [...current, userMessage]);
    }
    setSending(true);
    if (!conversationId.current) {
      conversationId.current = `developers-${scope}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    }
    const threadId = conversationId.current;
    try {
      const organizationId = scope === 'business' ? await getOrganizationId() : null;
      if (generation.current !== requestGeneration) return;
      const reply = await sendCoachMessage(message, { conversationId: threadId, organizationId }, scope);
      if (generation.current !== requestGeneration) return;
      const coachMessage: CoachMessage = {
        id: nextId.current++,
        role: 'coach',
        text: reply.text || 'No encontré información suficiente para responder. Puedes reformular tu consulta.',
        recommendations: reply.recommendations,
        riskFlags: reply.riskFlags,
        partial: reply.partial,
        warnings: reply.warnings,
      };
      setMessages(current => [...current, coachMessage]);
    } catch (err) {
      if (generation.current === requestGeneration) setError(friendly(err, 'No se pudo completar la consulta.'));
    } finally {
      if (generation.current === requestGeneration) {
        pending.current = false;
        setSending(false);
      }
    }
  }, [scope, getOrganizationId]);

  const send = useCallback((text: string) => transmit(text, true), [transmit]);
  const retry = useCallback(async () => {
    if (lastText.current && error) await transmit(lastText.current, false);
  }, [transmit, error]);

  const reset = useCallback(() => {
    // Ignore replies from a conversation that the user explicitly reset.
    generation.current++;
    pending.current = false;
    conversationId.current = '';
    lastText.current = '';
    setMessages([]);
    setError('');
    setSending(false);
  }, []);

  return { messages, sending, error, send, retry, reset };
};

export const CoachProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [reporting, setReporting] = useState(false);
  const [reportError, setReportError] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [noticeAccepted, setNoticeAccepted] = useState(() => {
    try { return window.localStorage.getItem(NOTICE_KEY) === '1'; } catch { return false; }
  });
  const [organizationName, setOrganizationName] = useState('');
  const organizationId = useRef<number | null>(null);
  const organizationRequest = useRef<Promise<number | null> | null>(null);

  const getOrganizationId = useCallback(() => {
    if (organizationId.current) return Promise.resolve(organizationId.current);
    if (!organizationRequest.current) {
      organizationRequest.current = getBusinessMembers().then(result => {
        organizationId.current = result.organizationId;
        setOrganizationName(result.organizationName);
        return result.organizationId;
      }).finally(() => { organizationRequest.current = null; });
    }
    return organizationRequest.current;
  }, []);

  const loadOrganization = useCallback(() => { void getOrganizationId().catch(() => undefined); }, [getOrganizationId]);
  const personal = useConversation('personal', getOrganizationId);
  const business = useConversation('business', getOrganizationId);
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const downloadReport = useCallback(async () => {
    if (reporting) return;
    setReportError('');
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
      setReportError(friendly(err, 'No se pudo generar el informe.'));
    } finally {
      setReporting(false);
    }
  }, [reporting]);

  const acceptNotice = useCallback(() => {
    setNoticeAccepted(true);
    try { window.localStorage.setItem(NOTICE_KEY, '1'); } catch { /* sin almacenamiento */ }
  }, []);

  const value: CoachContextValue = {
    conversations: {
      personal,
      business: {
        ...business,
        error: business.error || reportError,
        send: (text) => { setReportError(''); return business.send(text); },
        reset: () => { setReportError(''); business.reset(); },
        retry: () => business.error ? business.retry() : downloadReport(),
      },
    },
    reporting, drawerOpen, noticeAccepted, organizationName, loadOrganization,
    downloadReport, acceptNotice, openDrawer, closeDrawer,
  };

  return <CoachContext.Provider value={value}>{children}</CoachContext.Provider>;
};
