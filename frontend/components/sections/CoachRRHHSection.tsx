import React, { useRef, useState } from 'react';
import { CoachChatError, requestBusinessReport, sendCoachMessage } from '../../src/services/coachChatService';
import { getBusinessMembers } from '../../src/services/businessMembersService';

interface ChatMessage {
  id: number;
  role: 'user' | 'coach';
  text: string;
  recommendations?: string[];
  riskFlags?: string[];
}

const SUGGESTIONS = [
  'Analiza el bienestar de mi empresa',
  'Qué estrategias podemos aplicar para aumentar la adopción',
  'Prepara un resumen para la Junta Directiva',
  'Muéstrame el avance de las pausas activas',
];

const palette = {
  border: 'rgba(0, 214, 203, 0.35)',
  panel: 'rgba(255, 255, 255, 0.04)',
  accent: '#00d6cb',
  gold: '#e3c269',
  muted: '#b8b8b8',
};

export const CoachRRHHSection: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sessionId, setSessionId] = useState<number | null>(null);
  const nextId = useRef(1);
  const [reporting, setReporting] = useState(false);

  const downloadReport = async () => {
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
      setError(err instanceof CoachChatError ? err.message : 'No se pudo generar el informe.');
    } finally {
      setReporting(false);
    }
  };

  const submit = async (text: string) => {
    const message = text.trim();
    if (!message || sending) {
      return;
    }
    setError('');
    setDraft('');
    setMessages(current => [...current, { id: nextId.current++, role: 'user', text: message }]);
    setSending(true);
    try {
      const reply = await sendCoachMessage(message, sessionId);
      if (reply.sessionId) {
        setSessionId(reply.sessionId);
      }
      setMessages(current => [
        ...current,
        {
          id: nextId.current++,
          role: 'coach',
          text: reply.text || 'No hay información suficiente para responder esta consulta.',
          recommendations: reply.recommendations,
          riskFlags: reply.riskFlags,
        },
      ]);
    } catch (err) {
      setError(err instanceof CoachChatError ? err.message : 'No se pudo completar la consulta.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section aria-labelledby="coach-rrhh-title" style={{ display: 'grid', gap: '16px', maxWidth: '860px' }}>
      <header>
        <h2 id="coach-rrhh-title" style={{ margin: 0 }}>Quantum Coach de Recursos Humanos</h2>
        <p style={{ margin: '6px 0 0', color: palette.muted }}>
          Consulta el bienestar de tu organización. Es un espacio de consulta: no ejecuta cambios y solo usa
          información agregada y autorizada de tu empresa.
        </p>
      </header>

      <div
        role="log"
        aria-live="polite"
        aria-label="Conversación con el Quantum Coach"
        style={{ border: `1px solid ${palette.border}`, borderRadius: '14px', background: palette.panel, padding: '16px', minHeight: '260px', display: 'grid', gap: '12px', alignContent: 'start' }}
      >
        {messages.length === 0 && (
          <div>
            <p style={{ margin: '0 0 10px', color: palette.muted }}>Empieza con una de estas consultas:</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {SUGGESTIONS.map(suggestion => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={sending}
                  onClick={() => { void submit(suggestion); }}
                  style={{ border: `1px solid ${palette.border}`, background: 'transparent', color: '#fff', borderRadius: '999px', padding: '8px 14px', cursor: 'pointer' }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(message => (
          <article
            key={message.id}
            style={{
              justifySelf: message.role === 'user' ? 'end' : 'start',
              maxWidth: '88%',
              padding: '10px 14px',
              borderRadius: '12px',
              border: `1px solid ${message.role === 'user' ? palette.gold : palette.border}`,
              whiteSpace: 'pre-wrap',
            }}
          >
            <strong style={{ display: 'block', fontSize: '0.78rem', color: message.role === 'user' ? palette.gold : palette.accent }}>
              {message.role === 'user' ? 'Tú' : 'Quantum Coach RRHH'}
            </strong>
            {message.text}
            {message.riskFlags && message.riskFlags.length > 0 && (
              <ul style={{ margin: '10px 0 0', paddingLeft: '18px', color: palette.gold }}>
                {message.riskFlags.map(flag => <li key={flag}>{flag}</li>)}
              </ul>
            )}
            {message.recommendations && message.recommendations.length > 0 && (
              <div style={{ marginTop: '10px' }}>
                <span style={{ fontSize: '0.78rem', color: palette.accent }}>Recomendaciones</span>
                <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
                  {message.recommendations.map(item => <li key={item}>{item}</li>)}
                </ul>
              </div>
            )}
          </article>
        ))}

        {sending && <p role="status" style={{ margin: 0, color: palette.muted }}>El Quantum Coach está analizando…</p>}
      </div>

      {error && <p role="alert" style={{ margin: 0, color: '#ff8a8a' }}>{error}</p>}

      <form
        onSubmit={event => { event.preventDefault(); void submit(draft); }}
        style={{ display: 'flex', gap: '10px' }}
      >
        <label htmlFor="coach-draft" style={{ position: 'absolute', left: '-9999px' }}>Consulta para el Quantum Coach</label>
        <input
          id="coach-draft"
          value={draft}
          onChange={event => setDraft(event.target.value)}
          placeholder="Pregúntale al Quantum Coach…"
          disabled={sending}
          style={{ flex: 1, minHeight: '48px', borderRadius: '999px', border: `1px solid ${palette.border}`, background: 'transparent', color: '#fff', padding: '0 18px' }}
        />
        <button
          type="button"
          onClick={() => { void downloadReport(); }}
          disabled={reporting}
          style={{ minHeight: '48px', padding: '0 18px', borderRadius: '999px', border: `1px solid ${palette.gold}`, background: 'transparent', color: palette.gold, cursor: 'pointer' }}
        >
          {reporting ? 'Generando…' : 'Informe PDF'}
        </button>
        <button
          type="submit"
          disabled={sending || draft.trim().length === 0}
          style={{ minHeight: '48px', padding: '0 22px', borderRadius: '999px', border: 'none', background: palette.gold, color: '#111', fontWeight: 800, cursor: 'pointer' }}
        >
          Enviar
        </button>
      </form>
    </section>
  );
};
