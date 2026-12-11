import React, { useCallback, useEffect, useState } from 'react';
import { RetryNotice } from '../RetryNotice';
import {
  MEMORY_FIELDS,
  forgetAllMemory,
  forgetMemoryFact,
  getPersonalMemory,
  memoryErrorMessage,
  saveMemoryFact,
  setMemoryConsent,
  type MemoryPredicate,
  type PersonalMemory,
} from '../../src/services/personalMemoryService';

/** "Mi memoria": la persona decide si Quantum Coach recuerda sus datos de entrenamiento, los corrige y los borra. */
export const PersonalMemorySection: React.FC = () => {
  const [memory, setMemory] = useState<PersonalMemory | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Partial<Record<MemoryPredicate, string>>>({});
  const [confirmingForgetAll, setConfirmingForgetAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setMemory(await getPersonalMemory());
    } catch (error) {
      setLoadError(memoryErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  /** Ejecuta un cambio; ante un conflicto de versión recarga para que la persona vea el estado real. */
  const run = async (action: (current: PersonalMemory) => Promise<PersonalMemory>, success: string) => {
    if (!memory || busy) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      setMemory(await action(memory));
      setNotice(success);
    } catch (error) {
      setActionError(memoryErrorMessage(error));
      if ((error as { response?: { status?: number } })?.response?.status === 409) {
        try { setMemory(await getPersonalMemory()); } catch { /* el aviso ya explica el conflicto */ }
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading && !memory) {
    return <section className="gtg-memory" aria-busy="true"><p className="gtg-section-desc">Cargando tu memoria…</p></section>;
  }

  if (!memory) {
    return (
      <section className="gtg-memory">
        <RetryNotice message={loadError ?? 'No pude cargar tu memoria.'} onRetry={() => void load()} busy={loading} />
      </section>
    );
  }

  const valueOf = (predicate: MemoryPredicate) => memory.facts.find(fact => fact.predicate === predicate);

  return (
    <section className="gtg-memory">
      <div className="gtg-section-header">
        <div>
          <p className="gtg-section-kicker">Privacidad y personalización</p>
          <h2 className="gtg-section-title">Mi memoria</h2>
          <p className="gtg-section-desc">
            Si lo activas, Quantum Coach recuerda estos cinco datos de entrenamiento entre conversaciones. Tú decides qué se guarda y puedes cambiarlo o borrarlo cuando quieras.
          </p>
        </div>
      </div>

      {loadError && <RetryNotice message={loadError} onRetry={() => void load()} busy={loading} />}
      {actionError && <div className="gtg-retry" role="alert"><span>{actionError}</span></div>}
      {notice && <p className="gtg-memory__notice" role="status">{notice}</p>}

      <div className={`gtg-memory__consent${memory.enabled ? ' is-on' : ''}`}>
        <div>
          <h3>{memory.enabled ? 'La memoria está activada' : 'La memoria está desactivada'}</h3>
          <p>
            {memory.enabled
              ? 'Quantum Coach guarda lo que le cuentes con frases como «Recuerda que prefiero entrenar por la mañana» y lo usa para adaptarse a ti.'
              : 'Mientras esté desactivada, Quantum Coach no guarda nada de lo que le cuentes y empieza cada conversación desde cero.'}
          </p>
        </div>
        <button
          type="button"
          className={`gtg-btn ${memory.enabled ? 'gtg-btn-secondary' : 'gtg-btn-primary'}`}
          disabled={busy}
          onClick={() => void run(current => setMemoryConsent(!current.enabled, current.version), memory.enabled ? 'Memoria desactivada. Tus datos siguen guardados hasta que los borres.' : 'Memoria activada.')}
        >
          {memory.enabled ? 'Desactivar memoria' : 'Activar memoria'}
        </button>
      </div>

      <ul className="gtg-memory__list" aria-label="Datos que Quantum Coach recuerda">
        {MEMORY_FIELDS.map(field => {
          const fact = valueOf(field.predicate);
          const draft = drafts[field.predicate] ?? '';
          const inputId = `memory-${field.predicate}`;
          return (
            <li key={field.predicate} className="gtg-memory__item">
              <label htmlFor={inputId} className="gtg-memory__label">{field.label}</label>
              <p className={`gtg-memory__value${fact ? '' : ' is-empty'}`}>{fact ? fact.value : 'Sin dato guardado'}</p>
              <div className="gtg-memory__edit">
                <input
                  id={inputId}
                  type="text"
                  maxLength={240}
                  value={draft}
                  placeholder={fact ? 'Escribe el nuevo valor' : field.placeholder}
                  disabled={busy || !memory.enabled}
                  onChange={event => setDrafts(previous => ({ ...previous, [field.predicate]: event.target.value }))}
                />
                <button
                  type="button"
                  className="gtg-btn gtg-btn-primary"
                  disabled={busy || !memory.enabled || draft.trim().length < 2}
                  onClick={() => void run(
                    async current => {
                      const next = await saveMemoryFact(field.predicate, draft.trim(), current.version);
                      setDrafts(previous => ({ ...previous, [field.predicate]: '' }));
                      return next;
                    },
                    fact ? 'Dato actualizado.' : 'Dato guardado.',
                  )}
                >
                  {fact ? 'Actualizar' : 'Guardar'}
                </button>
                {fact && (
                  <button
                    type="button"
                    className="gtg-btn gtg-btn-danger"
                    disabled={busy}
                    aria-label={`Olvidar ${field.label.toLowerCase()}`}
                    onClick={() => void run(current => forgetMemoryFact(fact.factId, current.version), 'Dato olvidado.')}
                  >
                    Olvidar
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {!memory.enabled && <p className="gtg-memory__hint">Activa la memoria para poder guardar o cambiar estos datos.</p>}

      <div className="gtg-memory__danger">
        <h3>Borrar todo</h3>
        <p>Elimina todos los datos que Quantum Coach recuerda de ti. No se puede deshacer.</p>
        {confirmingForgetAll ? (
          <div className="gtg-memory__confirm" role="group" aria-label="Confirmar el borrado de tu memoria">
            <span>¿Seguro que quieres borrar toda tu memoria?</span>
            <button
              type="button"
              className="gtg-btn gtg-btn-danger"
              disabled={busy}
              onClick={() => { setConfirmingForgetAll(false); void run(current => forgetAllMemory(current.version), 'Se borró toda tu memoria.'); }}
            >
              Sí, borrar todo
            </button>
            <button type="button" className="gtg-btn gtg-btn-secondary" onClick={() => setConfirmingForgetAll(false)}>Cancelar</button>
          </div>
        ) : (
          <button type="button" className="gtg-btn gtg-btn-danger" disabled={busy || memory.facts.length === 0} onClick={() => setConfirmingForgetAll(true)}>
            Borrar toda mi memoria
          </button>
        )}
      </div>

      <p className="gtg-memory__hint">
        Solo se guardan estos cinco datos, nunca información de salud, clínica, financiera ni de contacto. Los datos de otras personas o de tu empresa no se mezclan con tu memoria personal.
      </p>
    </section>
  );
};
