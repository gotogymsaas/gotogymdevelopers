import React, { useEffect, useRef, useState } from 'react';
import { DocsLink } from '../layout/DocsLink';
import { useCoach } from './CoachContext';
import { RichText } from './RichText';
import type { CoachScope } from '../../src/services/coachChatService';

type Suggestion = { label: string; prompt: string };
const plain = (text: string): Suggestion => ({ label: text, prompt: text });

const COPY: Record<CoachScope, { suggestions: Suggestion[]; intro: string; notice: string; hint: string }> = {
  business: {
    // Los mismos cuatro accesos de GoToGym for Business en la app; cada uno envía una consulta real al Coach.
    suggestions: [
      { label: 'Mensaje del agente sabio', prompt: 'Dame el mensaje del agente sabio para mi equipo esta semana' },
      { label: 'Reporte de Pausas activas', prompt: 'Muéstrame el reporte de pausas activas de mi empresa' },
      { label: 'Reporte Bienestar empresarial', prompt: 'Muéstrame el reporte de bienestar empresarial' },
      { label: 'Facturación', prompt: 'Muéstrame el estado de facturación de mi empresa' },
    ],
    intro: 'Cada equipo tiene su propio ritmo. Puedo ayudarte a comprender cómo participa el tuyo, encontrar oportunidades para acompañarlo y preparar informes autorizados. ¿Por dónde empezamos?',
    notice: 'En este espacio consulto información empresarial según tus permisos.',
    hint: 'Puedo orientarte y generar informes autorizados; no modifico tu organización.',
  },
  personal: {
    suggestions: [
      plain('¿Cómo voy esta semana?'),
      plain('¿Qué debería priorizar hoy?'),
      plain('Ayúdame a ajustar mi plan'),
    ],
    intro: 'Hay días con más energía y otros con menos. Cuéntame cómo estás. Podemos explorar tus hábitos, comprender tus registros y encontrar un siguiente paso que tenga sentido para ti.',
    notice: 'En este espacio consulto información autorizada de tu propia cuenta.',
    hint: 'No sustituyo a un profesional de la salud.',
  },
};

const Orb: React.FC<{ busy?: boolean }> = ({ busy }) => (
  <span className={`coach-orb coach-orb--sm${busy ? ' coach-orb--busy' : ''}`} aria-hidden="true" />
);

const icon = {
  plus: <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  close: <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" /></svg>,
  send: <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>,
};

interface CoachPanelProps {
  variant: 'drawer' | 'page';
  firstName?: string | undefined;
  scope?: CoachScope;
}

// Remount only local composer state when switching scope; the provider retains both threads.
export const CoachPanel: React.FC<CoachPanelProps> = props => (
  <ScopedCoachPanel key={props.scope ?? 'business'} {...props} />
);

const ScopedCoachPanel: React.FC<CoachPanelProps> = ({ variant, firstName, scope = 'business' }) => {
  const coach = useCoach(scope);
  const copy = COPY[scope];
  const [draft, setDraft] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const logEnd = useRef<HTMLDivElement | null>(null);

  useEffect(() => { if (scope === 'business') coach.loadOrganization(); }, [scope, coach.loadOrganization]);
  useEffect(() => { logEnd.current?.scrollIntoView?.({ block: 'end' }); }, [coach.messages.length, coach.sending]);

  const submit = (text: string) => {
    const value = text.trim();
    if (!value) return;
    setDraft('');
    void coach.send(value);
  };

  return (
    <section className={`gtg-coach${variant === 'page' ? ' gtg-coach-page' : ''}`} aria-labelledby={`coach-title-${variant}`}>
      <header className="gtg-coach__head">
        <span className="gtg-coach__mark" aria-hidden="true">G</span>
        <h2 id={`coach-title-${variant}`} className="gtg-coach__title"><b>GoToGym</b> · Quantum Coach{scope === 'business' && coach.organizationName ? <span className="gtg-coach__org"> · {coach.organizationName}</span> : null}</h2>
        <button type="button" className="gtg-coach__icon" onClick={coach.reset} aria-label="Empezar una conversación nueva" title="Conversación nueva">{icon.plus}</button>
        {variant === 'drawer' && (
          <button type="button" className="gtg-coach__icon" onClick={coach.closeDrawer} aria-label="Cerrar Quantum Coach">{icon.close}</button>
        )}
      </header>

      {!coach.noticeAccepted && (
        <div className="gtg-coach__notice">
          <p>Soy una inteligencia artificial. Puedo equivocarme; verifica la información antes de tomar decisiones importantes. {copy.notice} <DocsLink hash="#data-status">Cómo tratamos tus datos</DocsLink>.</p>
          <button type="button" className="gtg-coach__quiet" onClick={coach.acceptNotice}>Entendido</button>
        </div>
      )}

      <div className="gtg-coach__log" role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversación con Quantum Coach" tabIndex={0}>
        {coach.messages.length === 0 && (
          <div className="gtg-coach__welcome">
            <span className="gtg-coach__orbit" aria-hidden="true" />
            <h3 className="gtg-coach__greeting">{firstName ? `Estoy contigo, ${firstName}.` : 'Estoy contigo.'}</h3>
            <p className="gtg-coach__intro">{copy.intro}</p>
            <div className="gtg-coach__chips" role="group" aria-label="Sugerencias para empezar">
              {copy.suggestions.map(suggestion => (
                <button key={suggestion.label} type="button" className="gtg-coach__chip" disabled={coach.sending} onClick={() => submit(suggestion.prompt)}>{suggestion.label}</button>
              ))}
            </div>
            <p className="gtg-coach__hint">{copy.hint}</p>
          </div>
        )}

        {coach.messages.map(message => message.role === 'user' ? (
          <div key={message.id} className="gtg-coach__msg gtg-coach__msg--user"><span className="sr-only">Tú: </span><p>{message.text}</p></div>
        ) : (
          <div key={message.id} className="gtg-coach__row">
            <Orb />
            <div className="gtg-coach__msg gtg-coach__msg--bot">
              <span className="gtg-coach__label">Quantum Coach</span>
              <RichText text={message.text} />
              {(message.partial || (message.warnings && message.warnings.length > 0)) && (
                <p className="gtg-coach__partial" role="note">
                  {message.partial ? 'Esta respuesta es parcial: no pude consultar toda la información.' : 'Ten en cuenta:'}{' '}{(message.warnings ?? []).join(' ')}
                </p>
              )}
              {message.riskFlags && message.riskFlags.length > 0 && (
                <ul className="gtg-coach__list gtg-coach__list--risk">{message.riskFlags.map(flag => <li key={flag}>{flag}</li>)}</ul>
              )}
              {message.recommendations && message.recommendations.length > 0 && (
                <div>
                  <span className="gtg-coach__label" style={{ marginTop: 10 }}>Recomendaciones</span>
                  <ul className="gtg-coach__list">{message.recommendations.map(item => <li key={item}>{item}</li>)}</ul>
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={logEnd} />
      </div>

      {coach.sending && (
        <p className="gtg-coach__status" role="status"><Orb busy /><span>Estoy preparando una respuesta…</span></p>
      )}

      {coach.error && (
        <div className="gtg-coach__error" role="alert">
          <p>{coach.error}</p>
          <button type="button" className="gtg-coach__quiet" onClick={() => { void coach.retry(); }}>Reintentar</button>
        </div>
      )}

      <form className="gtg-coach__form" onSubmit={event => { event.preventDefault(); submit(draft); }}>
        {menuOpen && scope === 'business' && (
          <div className="gtg-coach__menu" role="menu">
            <button type="button" role="menuitem" disabled={coach.reporting} onClick={() => { setMenuOpen(false); void coach.downloadReport(); }}>
              {coach.reporting ? 'Generando informe…' : 'Descargar informe ejecutivo (PDF)'}
            </button>
          </div>
        )}
        <div className="gtg-coach__composer">
          {scope === 'business' && (
            <button type="button" className="gtg-coach__tool" aria-label="Más herramientas" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}>{icon.plus}</button>
          )}
          <label htmlFor={`coach-draft-${variant}`} className="sr-only">Pregunta a Quantum Coach</label>
          <textarea
            id={`coach-draft-${variant}`}
            rows={1}
            value={draft}
            placeholder="Escribe tu consulta"
            disabled={coach.sending}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(draft); } }}
          />
          <button type="submit" className="gtg-coach__send" aria-label="Enviar" disabled={coach.sending || draft.trim().length === 0}>{icon.send}</button>
        </div>
      </form>
    </section>
  );
};

export const firstNameOf = (name: string | undefined | null): string | undefined => {
  const value = (name ?? '').trim();
  if (!value || value.includes('@')) return undefined;
  const first = value.split(/\s+/)[0] ?? '';
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : undefined;
};
