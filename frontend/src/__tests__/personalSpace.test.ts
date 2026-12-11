import { isPersonalSpaceSession } from '../../auth/rbac';

describe('espacio personal de una cuenta de empresa', () => {
  afterEach(() => window.sessionStorage.clear());

  it('una persona siempre ve su espacio personal', () => {
    expect(isPersonalSpaceSession('user')).toBe(true);
  });

  it('una cuenta de empresa solo lo ve si cambió al espacio personal', () => {
    expect(isPersonalSpaceSession('gym')).toBe(false);
    window.sessionStorage.setItem('gtg_workspace', 'business');
    expect(isPersonalSpaceSession('gym')).toBe(false);
    window.sessionStorage.setItem('gtg_workspace', 'personal');
    expect(isPersonalSpaceSession('gym')).toBe(true);
  });

  it('sin rol o con rol admin no abre el espacio personal', () => {
    window.sessionStorage.setItem('gtg_workspace', 'personal');
    expect(isPersonalSpaceSession(null)).toBe(false);
    expect(isPersonalSpaceSession('admin')).toBe(false);
  });
});
