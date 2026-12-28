import { linkPasswordSession } from '../../auth/identity';
import { setStoredSession } from '../../auth/rbac';

jest.mock('../../auth/rbac', () => ({ setStoredSession: jest.fn(), buildCentralSession: jest.fn() }));
const store = setStoredSession as jest.Mock;
const session = { token: 'central', refreshToken: 'ref', role: 'user' as const, email: 'a@b.c', permissions: [] };

beforeEach(() => { store.mockReset(); window.__APP_ENV__ = { VITE_IDENTITY_API_URL: 'https://api.example' } as never; });

describe('linkPasswordSession', () => {
  it('agrega el token de Developers a la sesión de contraseña', async () => {
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ data: { token: 'node' } }) })) as never;
    await linkPasswordSession(session);
    expect(store).toHaveBeenCalledWith({ ...session, nodeToken: 'node' });
  });

  it('si no se puede, deja el acceso como estaba', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, json: async () => ({}) })) as never;
    await linkPasswordSession(session);
    expect(store).not.toHaveBeenCalled();
  });
});
