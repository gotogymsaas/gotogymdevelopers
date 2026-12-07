import { finishIdentity, identityAvailable, IdentityNotLinkedError, provisionIdentity } from '../../auth/identity';
import { getStoredSession } from '../../auth/rbac';
beforeEach(()=> {
  sessionStorage.clear();
  localStorage.clear();
  history.replaceState(null,'','/login');
  // Keep the old Django API unchanged. SSO must use the dedicated Node backend.
  window.__APP_ENV__ = {
    VITE_API_URL: 'https://api.gotogym.store',
    VITE_IDENTITY_API_URL: 'https://developers-api.example',
  };
});
afterEach(()=>{ jest.restoreAllMocks(); delete window.__APP_ENV__; });
test('no callback means no exchange',async()=>{expect(await finishIdentity()).toBe(false);});
test('ticket without tab proof is rejected and removed from URL',async()=>{history.replaceState(null,'','/login#sso_ticket=abc');await expect(finishIdentity()).rejects.toThrow();expect(location.hash).toBe('');});
test('exchange installs only permissions returned by local backend',async()=>{
 history.replaceState(null,'','/login#sso_ticket=abc');sessionStorage.setItem('gtg_identity_verifier','proof');
 global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>({data:{token:'local-jwt',role:'end_user',user:{email:'ana@example.com',tenant:{tenantId:'personal'},scopes:['profile:read:self']}}})});
 expect(await finishIdentity()).toBe(true);expect(getStoredSession()?.role).toBe('user');expect(getStoredSession()?.permissions).toEqual([]);expect(sessionStorage.getItem('gtg_identity_verifier')).toBeNull();
});
test('failed exchange does not create a session',async()=>{
 history.replaceState(null,'','/login#sso_ticket=abc');sessionStorage.setItem('gtg_identity_verifier','proof');global.fetch=jest.fn().mockResolvedValue({ok:false});await expect(finishIdentity()).rejects.toThrow();expect(getStoredSession()).toBeNull();
});
test('discovery failure keeps button unavailable',async()=>{global.fetch=jest.fn().mockRejectedValue(new Error('offline'));expect(await identityAvailable()).toBe(false);});

test('identity status uses the dedicated Developers Node API, not the Coach API',async()=>{
  global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>({enabled:true})});
  expect(await identityAvailable()).toBe(true);
  expect(global.fetch).toHaveBeenCalledWith('https://developers-api.example/api/v1/auth/identity/status', {cache:'no-store'});
});

test('identity is unavailable when the dedicated backend is not configured',async()=>{
  delete window.__APP_ENV__!.VITE_IDENTITY_API_URL;
  global.fetch=jest.fn();
  expect(await identityAvailable()).toBe(false);
  expect(global.fetch).not.toHaveBeenCalled();
});

test.each([
  'https://api.gotogym.store',
  'http://developers-api.example',
  'https://user:pass@developers-api.example',
  'https://developers-api.example/unexpected-path',
  'https://developers-api.example/?state=foo',
  'https://developers-api.example/#fragment',
  'javascript:alert(1)',
])('identity rejects an unsafe or wrong backend: %s',async(origin)=>{
  window.__APP_ENV__!.VITE_IDENTITY_API_URL=origin;
  global.fetch=jest.fn();
  expect(await identityAvailable()).toBe(false);
  expect(global.fetch).not.toHaveBeenCalled();
});

test('identity exchange refuses a wrong backend without creating a session',async()=>{
  window.__APP_ENV__!.VITE_IDENTITY_API_URL='https://api.gotogym.store';
  history.replaceState(null,'','/login#sso_ticket=abc');
  sessionStorage.setItem('gtg_identity_verifier','proof');
  global.fetch=jest.fn();
  await expect(finishIdentity()).rejects.toThrow('identity_backend_invalid');
  expect(getStoredSession()).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
  expect(location.hash).toBe('');
});

test('local development may use localhost without exposing production to plain HTTP',async()=>{
  window.__APP_ENV__!.VITE_IDENTITY_API_URL='http://localhost:4000';
  global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>({enabled:false})});
  expect(await identityAvailable()).toBe(false);
  expect(global.fetch).toHaveBeenCalledWith('http://localhost:4000/api/v1/auth/identity/status', {cache:'no-store'});
});


test('disabled or non-success status does not permit universal login', async () => {
  global.fetch = jest.fn().mockResolvedValue({ok:true,json:async()=>({enabled:false,ready:true})});
  expect(await identityAvailable()).toBe(false);
  global.fetch = jest.fn().mockResolvedValue({ok:false,status:503});
  expect(await identityAvailable()).toBe(false);
});

test('a valid identity without a central link raises a specific, actionable error',async()=>{
  history.replaceState(null,'','/login#sso_ticket=abc');sessionStorage.setItem('gtg_identity_verifier','proof');
  global.fetch=jest.fn().mockResolvedValue({ok:false,status:409,json:async()=>({error:'identity_not_linked'})});
  await expect(finishIdentity()).rejects.toBeInstanceOf(IdentityNotLinkedError);expect(getStoredSession()).toBeNull();
});
test('a plain 409 without the not-linked code stays a generic failure',async()=>{
  history.replaceState(null,'','/login#sso_ticket=abc');sessionStorage.setItem('gtg_identity_verifier','proof');
  global.fetch=jest.fn().mockResolvedValue({ok:false,status:409,json:async()=>({error:'other'})});
  await expect(finishIdentity()).rejects.not.toBeInstanceOf(IdentityNotLinkedError);
});

describe('alta con términos aceptados', () => {
  const offer = { ok: false, status: 409, json: async () => ({ error: 'identity_not_linked', provision: { ticket: 't'.repeat(43), termsVersion: '2026-11-14', termsUrl: 'https://terms.example/t.pdf' } }) };
  const arrive = () => {
    history.replaceState(null, '', '/login#sso_ticket=abc&sso_profile=payload.sig');
    sessionStorage.setItem('gtg_identity_verifier', 'proof');
  };

  test('una identidad nueva con perfil firmado recibe la oferta de crear cuenta y conserva la prueba solo en la pestaña', async () => {
    arrive();
    global.fetch = jest.fn().mockResolvedValue(offer);
    const error = await finishIdentity().catch(e => e);
    expect(error).toBeInstanceOf(IdentityNotLinkedError);
    expect(error.provision).toEqual({ termsVersion: '2026-11-14', termsUrl: 'https://terms.example/t.pdf' });
    expect(location.hash).toBe('');
    expect(sessionStorage.getItem('gtg_identity_profile')).toBe('payload.sig');
  });

  test('sin perfil firmado no hay oferta: solo la guía para vincular', async () => {
    history.replaceState(null, '', '/login#sso_ticket=abc');
    sessionStorage.setItem('gtg_identity_verifier', 'proof');
    global.fetch = jest.fn().mockResolvedValue(offer);
    const error = await finishIdentity().catch(e => e);
    expect(error).toBeInstanceOf(IdentityNotLinkedError);
    expect(error.provision).toBeUndefined();
  });

  test('aceptar los términos crea la cuenta, envía la prueba y abre la sesión', async () => {
    arrive();
    global.fetch = jest.fn().mockResolvedValueOnce(offer);
    await finishIdentity().catch(() => null);
    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: { token: 'local-jwt', role: 'end_user', user: { email: 'nuevo@example.com', tenant: { tenantId: 'personal' }, scopes: [] } } }) });
    expect(await provisionIdentity(true)).toBe(true);
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('https://developers-api.example/api/v1/auth/identity/provision');
    expect(JSON.parse(init.body)).toEqual({ ticket: 't'.repeat(43), verifier: 'proof', profile: 'payload.sig', acceptTerms: true });
    expect(getStoredSession()?.email).toBe('nuevo@example.com');
    expect(sessionStorage.getItem('gtg_identity_profile')).toBeNull();
  });

  test('sin marcar los términos no se llama al servidor', async () => {
    arrive();
    global.fetch = jest.fn().mockResolvedValueOnce(offer);
    await finishIdentity().catch(() => null);
    global.fetch = jest.fn();
    await expect(provisionIdentity(false)).rejects.toThrow(/aceptar los términos/);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('si ya existe una cuenta con ese correo explica que debe vincularla', async () => {
    arrive();
    global.fetch = jest.fn().mockResolvedValueOnce(offer);
    await finishIdentity().catch(() => null);
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 409, json: async () => ({ error: 'identity_account_exists' }) });
    await expect(provisionIdentity(true)).rejects.toThrow(/Ya existe una cuenta GoToGym/);
  });
});
