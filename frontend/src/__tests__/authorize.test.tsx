import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AuthorizePage, { PENDING_AUTHORIZE_KEY } from '../../pages/AuthorizePage';
import * as service from '../services/oauthConsentService';

jest.mock('../../auth/rbac', () => ({ getNodeToken: jest.fn(), getStoredSession: jest.fn(), clearStoredSession: jest.fn() }));
jest.mock('../../auth/identity', () => ({ identityApiOrigin: () => 'https://api.example' }));
const rbac = jest.requireMock('../../auth/rbac') as { getNodeToken: jest.Mock; getStoredSession: jest.Mock };

const query = '?client_id=c1&redirect_uri=https%3A%2F%2Fapp.example%2Fcb&scope=profile.read&code_challenge=abc&code_challenge_method=S256&state=st';
const renderPage = () => render(<MemoryRouter initialEntries={['/authorize']}><Routes><Route path="/authorize" element={<AuthorizePage />} /><Route path="/login" element={<p>pantalla de login</p>} /></Routes></MemoryRouter>);

beforeEach(() => { sessionStorage.clear(); window.history.pushState({}, '', '/authorize' + query); rbac.getNodeToken.mockReset(); rbac.getStoredSession.mockReset(); });

describe('AuthorizePage', () => {
  it('sin sesión guarda la solicitud y envía al login', () => {
    rbac.getNodeToken.mockReturnValue(null);
    renderPage();
    expect(screen.getByText('pantalla de login')).toBeInTheDocument();
    expect(sessionStorage.getItem(PENDING_AUTHORIZE_KEY)).toBe('/authorize' + query);
  });

  it('con una solicitud incompleta no consulta nada', () => {
    window.history.pushState({}, '', '/authorize?client_id=c1');
    rbac.getNodeToken.mockReturnValue('tok');
    const spy = jest.spyOn(service, 'requestAuthorization');
    renderPage();
    expect(screen.getByText('No pudimos verificar la solicitud')).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('muestra los permisos solicitados para que la persona decida', async () => {
    rbac.getNodeToken.mockReturnValue('tok');
    global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ data: { consentRequired: true, consentId: 'k1', requestedScopes: ['profile.read', 'wellbeing.read'] } }) })) as never;
    renderPage();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Autorizar' })).toBeInTheDocument());
    expect(screen.getByText('Ver tu perfil básico de GoToGym')).toBeInTheDocument();
    expect(screen.getByText(/Consultar tu información de bienestar, que puede incluir datos relacionados con tu salud/)).toBeInTheDocument();
  });

  it('muestra un error claro cuando la sesión expiró', async () => {
    rbac.getNodeToken.mockReturnValue('tok');
    global.fetch = jest.fn(async () => ({ ok: false, status: 401, json: async () => ({}) })) as never;
    renderPage();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Tu sesión expiró'));
  });

  it('con sesión de contraseña sin token de Developers pide el acceso universal', async () => {
    rbac.getNodeToken.mockReturnValue('tok');
    rbac.getStoredSession.mockReturnValue({ token: 'tok', refreshToken: 'ref' });
    global.fetch = jest.fn(async () => ({ ok: false, status: 401, json: async () => ({}) })) as never;
    renderPage();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Continuar con GoToGym'));
    expect(screen.getByRole('button', { name: 'Continuar con GoToGym' })).toBeInTheDocument();
  });
});

describe('oauthConsentService', () => {
  it('devuelve la redirección cuando el servidor emite el código', async () => {
    rbac.getNodeToken.mockReturnValue('tok');
    const fetchMock = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ data: { redirectUrl: 'https://app.example/cb?code=x&state=st' } }) }));
    global.fetch = fetchMock as never;
    const result = await service.requestAuthorization(new URLSearchParams(query));
    expect(result).toEqual({ kind: 'redirect', url: 'https://app.example/cb?code=x&state=st' });
    expect((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toEqual({ Authorization: 'Bearer tok' });
  });

  it('al rechazar vuelve al cliente con access_denied y el state', () => {
    expect(service.deniedRedirect('https://app.example/cb', 'st')).toBe('https://app.example/cb?error=access_denied&state=st');
  });
});
