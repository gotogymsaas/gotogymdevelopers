import React, { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { clearStoredSession, getNodeToken } from '../auth/rbac';
import { startIdentity } from '../auth/identity';
import {
  AuthorizeError, UniversalLoginRequired, SCOPE_LABELS, approveConsent, deniedRedirect, hasRequiredParams, rejectConsent, requestAuthorization,
  type AuthorizeOutcome,
} from '../src/services/oauthConsentService';

export const PENDING_AUTHORIZE_KEY = 'gtg_pending_authorize';

const AuthorizePage: React.FC = () => {
  const [outcome, setOutcome] = useState<Extract<AuthorizeOutcome, { kind: 'consent' }> | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsUniversal, setNeedsUniversal] = useState(false);
  const started = useRef(false);
  const params = new URLSearchParams(window.location.search);
  const signedIn = Boolean(getNodeToken());
  const valid = hasRequiredParams(params);

  useEffect(() => {
    if (!signedIn || !valid || started.current) return;
    started.current = true;
    requestAuthorization(params)
      .then(result => { if (result.kind === 'redirect') window.location.assign(result.url); else setOutcome(result); })
      .catch(err => { setNeedsUniversal(err instanceof UniversalLoginRequired); setError(err instanceof AuthorizeError ? err.message : 'No pudimos completar la autorización. Vuelve a abrir la solicitud.'); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, valid]);

  if (!valid) return <main style={shell}><h1>No pudimos verificar la solicitud</h1><p>Falta información para autorizar esta aplicación. Vuelve a abrir la conexión desde la aplicación que solicitó el acceso.</p></main>;
  if (!signedIn) {
    sessionStorage.setItem(PENDING_AUTHORIZE_KEY, window.location.pathname + window.location.search);
    return <Navigate to="/login" replace />;
  }

  const continueWithGoToGym = () => {
    sessionStorage.setItem(PENDING_AUTHORIZE_KEY, window.location.pathname + window.location.search);
    clearStoredSession();
    void startIdentity().catch(() => setError('No pudimos iniciar sesión con GoToGym. Vuelve a abrir la solicitud original.'));
  };

  const decide = async (approve: boolean) => {
    if (!outcome || busy) return;
    setBusy(true);
    setError('');
    try {
      if (approve) {
        await approveConsent(outcome.consentId);
        const next = await requestAuthorization(params);
        if (next.kind !== 'redirect') throw new AuthorizeError('No pudimos completar la autorización. Vuelve a abrir la solicitud.');
        window.location.assign(next.url);
      } else {
        await rejectConsent(outcome.consentId);
        window.location.assign(deniedRedirect(outcome.redirectUri, outcome.state));
      }
    } catch (err) {
      setError(err instanceof AuthorizeError ? err.message : 'No pudimos confirmar tu decisión. Revisa tus permisos antes de volver a intentarlo.');
      setBusy(false);
    }
  };

  return (
    <main style={shell}>
      <h1>Revisa quién tendrá acceso</h1>
      {error && <p role="alert" style={{ color: '#ff8a8a' }}>{error}</p>}
      {needsUniversal && <button type="button" onClick={continueWithGoToGym} style={{ ...button, background: '#d4b46a', color: '#111' }}>Continuar con GoToGym</button>}
      {!outcome && !error && <p role="status">Verificando la solicitud…</p>}
      {outcome && (
        <>
          <p>Antes de conectar una aplicación, conoce qué información solicita. Tú decides si quieres conceder estos permisos:</p>
          <ul>{outcome.scopes.map(scope => <li key={scope}>{SCOPE_LABELS[scope] ?? scope}</li>)}</ul>
          <p style={{ color: '#b8b8b8' }}>Puedes retirar el acceso desde Personal → Mis conexiones → Permisos. Retirarlo no elimina los datos que la aplicación ya recibió.</p>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="button" disabled={busy} onClick={() => { void decide(true); }} style={{ ...button, background: '#d4b46a', color: '#111' }}>Autorizar</button>
            <button type="button" disabled={busy} onClick={() => { void decide(false); }} style={{ ...button, background: 'transparent', color: '#fff', border: '1px solid #0fbfb0' }}>Cancelar</button>
          </div>
        </>
      )}
    </main>
  );
};

const shell: React.CSSProperties = { maxWidth: '520px', margin: '0 auto', padding: '48px 20px', color: '#f1f1f1', minHeight: '100vh', background: '#101012', boxShadow: '0 0 0 100vmax #101012', clipPath: 'inset(0 -100vmax)' };
const button: React.CSSProperties = { minHeight: '46px', padding: '0 24px', borderRadius: '999px', border: 'none', fontWeight: 800, cursor: 'pointer' };

export default AuthorizePage;
