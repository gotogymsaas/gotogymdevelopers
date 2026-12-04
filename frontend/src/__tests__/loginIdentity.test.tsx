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
test('universal button remains visible but disabled when backend is unavailable; legacy stays usable', async () => {
  available.mockResolvedValue(false);
  mount();
  await screen.findByText(/El acceso universal aún no está disponible/);
  expect(screen.getByRole('button',{name:'Continuar con GoToGym'})).toBeDisabled();
  expect(screen.getByRole('button',{name:'Iniciar sesión'})).toBeEnabled();
  fireEvent.click(screen.getByRole('button',{name:'Continuar con GoToGym'}));
  expect(start).not.toHaveBeenCalled();
});
test('universal button starts only when the backend reports ready', async () => {
  available.mockResolvedValue(true);
  mount();
  const button = screen.getByRole('button',{name:'Continuar con GoToGym'});
  await waitFor(()=>expect(button).toBeEnabled());
  fireEvent.click(button);
  expect(start).toHaveBeenCalledTimes(1);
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
