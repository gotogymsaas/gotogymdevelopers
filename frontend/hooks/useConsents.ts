import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ConsentWithHistory, IntegrationConsent } from '../types/types';
import { authorizeConsent, getConsentHistory, listConsents, rejectConsent, revokeConsent } from '../src/services/consentsService';

export function useConsents() {
  const [consents, setConsents] = useState<IntegrationConsent[]>([]);
  const [selectedHistory, setSelectedHistory] = useState<ConsentWithHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [historyLoadingId, setHistoryLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const lock = useRef(false);
  const loadGeneration = useRef(0);
  const historyGeneration = useRef(0);

  const closeHistory = useCallback(() => {
    historyGeneration.current++;
    setSelectedHistory(null); setHistoryLoadingId(null); setHistoryError(null);
  }, []);
  const load = useCallback(async () => {
    if (lock.current) return;
    const generation = ++loadGeneration.current;
    setLoading(true); setError(null); setActionError(null); setNotice(null);
    closeHistory();
    try {
      const rows = await listConsents();
      if (!Array.isArray(rows)) throw new Error('Invalid list');
      if (generation === loadGeneration.current) setConsents(rows);
    } catch {
      if (generation === loadGeneration.current) {
        setConsents([]);
        setError('No pudimos consultar tus permisos. Reintenta la consulta.');
      }
    } finally {
      if (generation === loadGeneration.current) setLoading(false);
    }
  }, [closeHistory]);

  useEffect(() => { void load(); return () => { loadGeneration.current++; historyGeneration.current++; }; }, [load]);

  const runAction = async (id: string, action: (id: string) => Promise<ConsentWithHistory>) => {
    if (lock.current || loading || error) return false;
    lock.current = true;
    setSavingId(id); setActionError(null); setNotice(null);
    closeHistory();
    try {
      const updated = await action(id);
      if (!updated || updated.id !== id || !Array.isArray(updated.history)) throw new Error('Invalid response');
      setConsents(current => current.map(consent => consent.id === updated.id ? updated : consent));
      setSelectedHistory(updated);
      setNotice('Permiso actualizado.');
      return true;
    } catch {
      setActionError('No pudimos confirmar el cambio. Actualiza los permisos antes de volver a intentarlo.');
      return false;
    } finally {
      lock.current = false; setSavingId(null);
    }
  };
  const authorize = (id: string) => runAction(id, authorizeConsent);
  const reject = (id: string) => runAction(id, rejectConsent);
  const revoke = (id: string) => runAction(id, revokeConsent);

  const loadHistory = async (id: string) => {
    if (lock.current || loading || error) return;
    const generation = ++historyGeneration.current;
    setHistoryLoadingId(id); setSelectedHistory(null); setHistoryError(null);
    try {
      const result = await getConsentHistory(id);
      if (!result || result.id !== id || !Array.isArray(result.history)) throw new Error('Invalid history');
      if (generation === historyGeneration.current) setSelectedHistory(result);
    } catch {
      if (generation === historyGeneration.current) setHistoryError('No pudimos consultar el historial.');
    } finally {
      if (generation === historyGeneration.current) setHistoryLoadingId(null);
    }
  };

  const counts = useMemo(() => ({
    authorized: consents.filter(c => c.status === 'authorized').length,
    pending: consents.filter(c => c.status === 'pending').length,
    inactive: consents.filter(c => c.status === 'rejected' || c.status === 'revoked').length,
  }), [consents]);

  return { authorize, consents, counts, error, actionError, historyError, notice, historyLoadingId,
    loadHistory, closeHistory, loading, reload: load, reject, revoke, savingId, selectedHistory };
}
