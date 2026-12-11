import { identityAvailable, startIdentity, finishIdentity, provisionIdentity, IdentityNotLinkedError, LINK_ACCOUNT_URL, type ProvisionOffer } from '../auth/identity';
import React, { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { loginWithApi } from '../auth/rbac';
import logoUrl from '../assets/gotogym-logo.jpg';

interface LoginProps {
  isAuthenticated: boolean;
  onLogin: () => void;
}

const wrapperStyle: React.CSSProperties = {
  minHeight: '100vh',
  display: 'flex',
  justifyContent: 'center',
  padding: '34px 22px',
  background: '#020303',
  color: '#ffffff',
};

const formCardStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: '520px',
  minHeight: 'calc(100vh - 68px)',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  background: 'transparent',
  padding: '0',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  marginTop: '8px',
  border: '1px solid rgba(15, 191, 176, 0.35)',
  borderRadius: '12px',
  padding: '13px 15px',
  fontSize: '0.98rem',
  color: '#ffffff',
  background: 'rgba(255, 255, 255, 0.045)',
  outline: 'none',
};

const Login: React.FC<LoginProps> = ({ isAuthenticated, onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [needsLinking, setNeedsLinking] = useState(false);
  const [provisionOffer, setProvisionOffer] = useState<ProvisionOffer | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showLegacy, setShowLegacy] = useState(false);
  const navigate = useNavigate();
  const [identityEnabled, setIdentityEnabled] = useState<boolean | null>(null);
  const [identityStarting, setIdentityStarting] = useState(false);
  const identityStarted = useRef(false);
  useEffect(() => {
    let active = true;
    void identityAvailable().then(enabled => { if (active) setIdentityEnabled(enabled); });
    if (!identityStarted.current) {
      identityStarted.current = true;
      void finishIdentity().then(done => { if (done) { onLogin(); navigate('/dashboard', { replace: true }); } }).catch(e => {
        const notLinked = e instanceof IdentityNotLinkedError;
        setNeedsLinking(notLinked);
        setProvisionOffer(notLinked ? (e.provision ?? null) : null);
        setErrorMessage(e.message);
      });
    }
    return () => { active = false; };
  }, [navigate, onLogin]);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleIdentityStart = async () => {
    if (identityStarting || isSubmitting) return;
    setErrorMessage('');
    setIdentityStarting(true);
    try {
      // Readiness is advisory in the UI. The start endpoint enforces the
      // feature flag, provider configuration and persistent PKCE flow.
      await startIdentity();
    } catch {
      setErrorMessage('No se pudo iniciar el acceso con GoToGym. Inténtalo nuevamente o utiliza tu acceso habitual.');
      setIdentityStarting(false);
    }
  };

  const handleCreateAccount = async () => {
    if (creatingAccount || !acceptedTerms) return;
    setCreatingAccount(true);
    try {
      await provisionIdentity(acceptedTerms);
      onLogin();
      navigate('/dashboard', { replace: true });
    } catch (e) {
      setProvisionOffer(null);
      setErrorMessage(e instanceof Error ? e.message : 'No se pudo crear tu cuenta.');
    } finally {
      setCreatingAccount(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (identityStarting || isSubmitting) return;
    setErrorMessage('');

    if (!email.trim() || !password.trim()) {
      setErrorMessage('Debes ingresar email y password.');
      return;
    }

    setIsSubmitting(true);

    try {
      const session = await loginWithApi(email, password);
      if (!session) {
        setErrorMessage('Credenciales inválidas o servicio no disponible.');
        return;
      }

      onLogin();
      navigate('/dashboard', { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section style={wrapperStyle}>
      <form style={formCardStyle} onSubmit={handleSubmit}>
        <div
          style={{
            width: '200px',
            height: '200px',
            borderRadius: '50%',
            border: '3px solid #0fbfb0',
            display: 'grid',
            placeItems: 'center',
            boxShadow: '0 0 36px rgba(15, 191, 176, 0.35), 0 0 80px rgba(15, 191, 176, 0.12)',
            marginTop: '2px',
            marginBottom: '78px',
          }}
        >
          <img
            src={logoUrl}
            alt="GoToGym"
            style={{
              width: '168px',
              height: '168px',
              borderRadius: '50%',
              objectFit: 'cover',
            }}
          />
        </div>

        <h1
          style={{
            margin: 0,
            color: '#ffffff',
            textAlign: 'center',
            fontSize: 'clamp(2rem, 6vw, 2.7rem)',
            lineHeight: 1.1,
            fontWeight: 900,
          }}
        >
          Bienvenido a GoToGym Developers
        </h1>
        <p
          style={{
            margin: '16px 0 12px',
            color: '#c7c7c7',
            textAlign: 'center',
            fontSize: '1.08rem',
            lineHeight: 1.5,
            maxWidth: '500px',
          }}
        >
          La plataforma inteligente para construir, integrar y evolucionar soluciones digitales de bienestar y salud.
        </p>
        <p style={{ margin: '0 0 34px', color: '#929292', textAlign: 'center', fontSize: '0.94rem' }}>
          Accede con tu cuenta GoToGym para comenzar.
        </p>

        <div style={{ width: '100%', maxWidth: '420px' }}>
          <button
            type="button"
            disabled={identityStarting || isSubmitting}
            onClick={() => { void handleIdentityStart(); }}
            aria-describedby="identity-status"
            style={{
              ...inputStyle, minHeight: '60px', borderRadius: '999px',
              border: '2px solid #0fbfb0', fontWeight: 800, color: '#ffffff',
              cursor: !identityStarting && !isSubmitting ? 'pointer' : 'not-allowed',
              opacity: identityStarting || isSubmitting ? 0.65 : 1,
              background: 'rgba(15, 191, 176, 0.09)',
            }}
          >
            {identityStarting ? 'Conectando...' : 'Continuar con GoToGym'}
          </button>
          <p id="identity-status" role="status" style={{ color: '#c7c7c7', textAlign: 'center', fontSize: '0.83rem', margin: '12px 0 24px' }}>
            {identityEnabled === null ? 'Verificando el acceso universal…' : identityEnabled ? 'Una cuenta para todo el ecosistema GoToGym.' : 'Pulsa Continuar con GoToGym para intentar el acceso universal. También puedes usar tu acceso habitual.'}
          </p>
          <button
            type="button"
            aria-expanded={showLegacy}
            aria-controls="legacy-login"
            onClick={() => setShowLegacy(open => !open)}
            style={{ display: 'block', margin: '0 auto 20px', padding: '8px 14px', background: 'transparent', border: 0, color: '#c7c7c7', fontSize: '0.9rem', textDecoration: 'underline', textUnderlineOffset: '3px', cursor: 'pointer' }}
          >
            {showLegacy ? 'Ocultar correo y contraseña' : 'Usar correo y contraseña'}
          </button>
          {showLegacy && (
          <div id="legacy-login">
          <label htmlFor="email" style={{ display: 'block', marginBottom: '14px', color: '#d9d9d9', fontWeight: 700 }}>
            Correo electrónico
            <input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="dev@gotogym.com"
              style={inputStyle}
              required
            />
          </label>

          <label htmlFor="password" style={{ display: 'block', marginBottom: '24px', color: '#d9d9d9', fontWeight: 700 }}>
            Contraseña
            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="********"
              style={inputStyle}
              required
            />
          </label>

          <button
            type="submit"
            disabled={isSubmitting || identityStarting}
            style={{
              width: '100%',
              minHeight: '60px',
              padding: '14px 18px',
              borderRadius: '999px',
              border: '2px solid #d4b46a',
              fontSize: '1rem',
              fontWeight: 800,
              background: isSubmitting ? 'rgba(212, 180, 106, 0.15)' : 'transparent',
              color: '#d4b46a',
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              boxShadow: '0 0 18px rgba(212, 180, 106, 0.22)',
            }}
          >
            {isSubmitting ? 'Iniciando...' : 'Iniciar sesión'}
          </button>
          </div>
          )}

          {errorMessage && (
            <p style={{ color: '#ff6b6b', marginTop: '16px', fontSize: '0.88rem', textAlign: 'center' }}>
              {errorMessage}
            </p>
          )}

          {needsLinking && provisionOffer && (
            <div id="create-account" style={{ marginTop: '12px', textAlign: 'center', color: '#c7c7c7', fontSize: '0.88rem' }}>
              <p style={{ margin: '0 0 10px' }}>Si es tu primera vez en GoToGym, crea tu cuenta con este mismo acceso.</p>
              <label style={{ display: 'inline-flex', gap: '8px', alignItems: 'flex-start', textAlign: 'left' }}>
                <input type="checkbox" checked={acceptedTerms} onChange={event => setAcceptedTerms(event.target.checked)} />
                <span>Acepto los <a href={provisionOffer.termsUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#0fbfb0' }}>términos y condiciones</a> de GoToGym.</span>
              </label>
              <div>
                <button type="button" disabled={!acceptedTerms || creatingAccount} onClick={() => { void handleCreateAccount(); }} className="gtg-btn gtg-btn-primary" style={{ marginTop: '12px' }}>
                  {creatingAccount ? 'Creando tu cuenta…' : 'Crear mi cuenta GoToGym y entrar'}
                </button>
              </div>
            </div>
          )}

          {needsLinking && (
            <p style={{ marginTop: '8px', fontSize: '0.88rem', textAlign: 'center', color: '#c7c7c7' }}>
              Entra una vez a la app de GoToGym con el mismo correo para vincularla y vuelve aquí.{' '}
              <a id="link-account" href={LINK_ACCOUNT_URL} style={{ color: '#0fbfb0' }}>Vincular mi cuenta</a>
            </p>
          )}

        </div>

        <a
          href="/"
          style={{
            marginTop: 'auto',
            paddingTop: '36px',
            color: '#9a9a9a',
            fontSize: '0.84rem',
            textDecoration: 'none',
          }}
        >
          Volver al inicio
        </a>
      </form>
    </section>
  );
};

export default Login;
