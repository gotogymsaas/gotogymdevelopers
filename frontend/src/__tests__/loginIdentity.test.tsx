import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Login from '../../pages/Login';
import { identityAvailable, startIdentity, finishIdentity } from '../../auth/identity';
jest.mock('../../assets/gotogym-logo.jpg', () => 'logo.jpg');
jest.mock('../../auth/identity', () => ({
  identityAvailable: jest.fn(),
  startIdentity: jest.fn(),
  finishIdentity: jest.fn(),
}));
jest.mock('../../auth/rbac', () => ({loginWithApi: jest.fn()}));
const available = identityAvailable as jest.Mock;
const start = startIdentity as jest.Mock;
const finish = finishIdentity as jest.Mock;
beforeEach(() => {
  jest.clearAllMocks();
  finish.mockResolvedValue(false);
  start.mockResolvedValue(undefined);
});
function mount() {
  return render(<MemoryRouter><Login isAuthenticated={false} onLogin={jest.fn()} /></MemoryRouter>);
}
test('universal button starts the real server flow even if advisory status is unavailable', async () => {
  available.mockResolvedValue(false);
  mount();
  await screen.findByText(/Puedes intentar continuar con GoToGym/);
  expect(screen.getByRole('button',{name:'Continuar con GoToGym'})).toBeEnabled();
  fireEvent.click(screen.getByRole('button',{name:'Usar correo y contraseña'}));
  expect(screen.getByRole('button',{name:'Iniciar sesión'})).toBeEnabled();
  fireEvent.click(screen.getByRole('button',{name:'Continuar con GoToGym'}));
  await waitFor(()=>expect(start).toHaveBeenCalledTimes(1));
  expect(available).toHaveBeenCalledTimes(1);
});
test('universal button starts when the backend reports ready', async () => {
  available.mockResolvedValue(true);
  mount();
  const button = screen.getByRole('button',{name:'Continuar con GoToGym'});
  await waitFor(()=>expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(()=>expect(start).toHaveBeenCalledTimes(1));
});
test('failed universal start restores habitual access and reports an actionable error', async () => {
  available.mockResolvedValue(true);
  start.mockRejectedValue(new Error('offline'));
  mount();
  const button = screen.getByRole('button',{name:'Continuar con GoToGym'});
  await waitFor(()=>expect(button).toBeEnabled());
  fireEvent.click(button);
  await screen.findByText(/No pudimos iniciar sesión con GoToGym/);
  fireEvent.click(screen.getByRole('button',{name:'Usar correo y contraseña'}));
  expect(screen.getByRole('button',{name:'Iniciar sesión'})).toBeEnabled();
});

test('an unresolved readiness request does not block starting the real login flow', async () => {
  available.mockImplementation(()=>new Promise(()=>{}));
  mount();
  fireEvent.click(screen.getByRole('button',{name:'Continuar con GoToGym'}));
  await waitFor(()=>expect(start).toHaveBeenCalledTimes(1));
});

test('el acceso con correo y contraseña está recogido por defecto y se despliega a pedido', async () => {
  available.mockResolvedValue(true);
  mount();
  expect(screen.queryByLabelText('Correo electrónico')).toBeNull();
  expect(screen.getByRole('button',{name:'Continuar con GoToGym'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Usar correo y contraseña'}));
  expect(screen.getByLabelText('Correo electrónico')).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Ocultar correo y contraseña'})).toHaveAttribute('aria-expanded','true');
});
