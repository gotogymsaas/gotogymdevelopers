import { buildCentralSession } from '../../auth/rbac';

describe('buildCentralSession', () => {
  it('usa el token de la API central y deduce el rol empresarial', () => {
    const session = buildCentralSession({ access: 'jwt', refresh: 'r', user: { email: 'Ops@Empresa.com', username: 'ops', account_type: 'business' } });
    expect(session).toMatchObject({ token: 'jwt', refreshToken: 'r', role: 'gym', email: 'ops@empresa.com', username: 'ops' });
  });

  it('un usuario personal queda con rol user', () => {
    expect(buildCentralSession({ access: 'jwt', user: { email: 'a@b.co' } })?.role).toBe('user');
  });

  it('sin token de acceso no hay sesión', () => {
    expect(buildCentralSession({ user: { email: 'a@b.co' } })).toBeNull();
  });
});
