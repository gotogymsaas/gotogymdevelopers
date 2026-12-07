import { api } from './api';

export type MemberStatus = 'active' | 'invited' | 'inactive';

export interface BusinessMember {
  membershipId: string;
  fullName: string;
  email: string;
  role: string;
  jobTitle: string;
  status: MemberStatus;
  joinedAt: string;
  lastLoginAt: string;
}

export interface BusinessMembersResult {
  organizationId: number | null;
  organizationName: string;
  members: BusinessMember[];
  counts: { active: number; invited: number; inactive: number; total: number };
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

export const mapMemberStatus = (status: unknown): MemberStatus => {
  const value = text(status);
  if (value === 'active') return 'active';
  if (value === 'invited' || value === 'pending_activation' || value === 'not_invited') return 'invited';
  return 'inactive';
};

export const parseMembers = (payload: unknown): BusinessMembersResult => {
  const data = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
  const rows = Array.isArray(data.members) ? data.members : [];
  const members: BusinessMember[] = rows
    .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
    .map(row => ({
      membershipId: String(row.membership_id ?? row.user_id ?? ''),
      fullName: text(row.full_name) || text(row.username) || 'Sin nombre',
      email: text(row.email),
      role: text(row.role),
      jobTitle: text(row.job_title),
      status: mapMemberStatus(row.status),
      joinedAt: text(row.joined_at),
      lastLoginAt: text(row.last_login),
    }));
  const organizationId = Number(data.organization_id);
  return {
    organizationId: Number.isFinite(organizationId) && organizationId > 0 ? organizationId : null,
    organizationName: text(data.organization_name).trim(),
    members,
    counts: {
      active: members.filter(member => member.status === 'active').length,
      invited: members.filter(member => member.status === 'invited').length,
      inactive: members.filter(member => member.status === 'inactive').length,
      total: members.length,
    },
  };
};

export const getBusinessMembers = async (): Promise<BusinessMembersResult> => {
  const response = await api.get('/api/business/team/members/');
  return parseMembers(response.data);
};
