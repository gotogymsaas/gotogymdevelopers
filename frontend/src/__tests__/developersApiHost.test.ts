import { listConsents } from '../services/consentsService';
import { listApplications } from '../services/applicationsService';

jest.mock('../../auth/identity', () => ({ identityApiOrigin: () => 'https://developers-api.example' }));
jest.mock('../../auth/rbac', () => ({ getNodeToken: () => 'node-jwt' }));

describe('Permisos y Aplicaciones llaman a la API de Developers, no a la API central', () => {
  const fetchMock = jest.fn(async () => ({ ok: true, json: async () => ({ success: true, data: [] }) }));
  beforeEach(() => { fetchMock.mockClear(); (global as any).fetch = fetchMock; });

  it('consentimientos', async () => {
    await listConsents();
    expect(fetchMock).toHaveBeenCalledWith('https://developers-api.example/api/v1/consents', expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer node-jwt' }) }));
  });

  it('aplicaciones', async () => {
    await listApplications();
    expect(fetchMock).toHaveBeenCalledWith('https://developers-api.example/api/v1/applications', expect.anything());
  });
});
