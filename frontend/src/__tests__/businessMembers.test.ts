jest.mock('../services/api', () => ({ api: { get: jest.fn() } }));
import { mapMemberStatus, parseMembers } from '../services/businessMembersService';

describe('businessMembersService', () => {
  it('mapea los estados de membresía del backend', () => {
    expect(mapMemberStatus('active')).toBe('active');
    expect(['invited', 'pending_activation', 'not_invited'].map(mapMemberStatus)).toEqual(['invited', 'invited', 'invited']);
    expect(['suspended', 'revoked', 'archived', undefined].map(mapMemberStatus)).toEqual(['inactive', 'inactive', 'inactive', 'inactive']);
  });

  it('convierte la respuesta real y calcula conteos', () => {
    const result = parseMembers({
      organization_id: 7,
      members: [
        { membership_id: 1, full_name: 'Ana Pérez', email: 'ana@empresa.co', role: 'business_hr', status: 'active', job_title: 'RRHH', last_login: '2026-12-01T10:00:00Z' },
        { membership_id: 2, username: 'luis', email: 'luis@empresa.co', role: 'business_viewer', status: 'invited' },
      ],
    });
    expect(result.organizationId).toBe(7);
    expect(result.members[1]?.fullName).toBe('luis');
    expect(result.counts).toEqual({ active: 1, invited: 1, inactive: 0, total: 2 });
  });

  it('tolera respuestas vacías o inválidas', () => {
    expect(parseMembers(null).counts.total).toBe(0);
    expect(parseMembers({ members: 'x' }).members).toEqual([]);
  });
});
