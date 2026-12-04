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
test('universal button stays clickable and reports a failed retry without starting an unavailable service', async () => {
  available.mockResolvedValue(false);
  mount();
  await screen.findByText(/Pulsa Continuar con GoToGym/);
  expect(screen.getByRole('button',{name:'Continuar con GoToGym'})).toBeEnabled();
  expect(screen.getByRole('button',{name:'Iniciar sesión'})).toBeEnabled();
  fireEvent.click(screen.getByRole('button',{name:'Continuar con GoToGym'}));
  await screen.findByText(/El servicio de acceso universal no está disponible/);
  expect(start).not.toHaveBeenCalled();
  expect(available).toHaveBeenCalledTimes(2);
});
test('universal button starts only when the backend reports ready', async () => {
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
  await screen.findByText(/No se pudo iniciar el acceso con GoToGym/);
  expect(screen.getByRole('button',{name:'Iniciar sesión'})).toBeEnabled();
});

test('a later click can recover when readiness changes from false to true', async () => {
  available.mockResolvedValueOnce(false).mockResolvedValue(true);
  mount();
  await screen.findByText(/Pulsa Continuar con GoToGym/);
  fireEvent.click(screen.getByRole('button',{name:'Continuar con GoToGym'}));
  await waitFor(()=>expect(start).toHaveBeenCalledTimes(1));
});
