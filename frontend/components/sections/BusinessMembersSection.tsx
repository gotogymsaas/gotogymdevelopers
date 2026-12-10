import { RetryNotice } from '../RetryNotice';
import React, { useEffect, useMemo, useState } from 'react';
import { useCorporateWellbeing } from '../../hooks/useCorporateWellbeing';
import { getBusinessMembers, type BusinessMembersResult, type MemberStatus } from '../../src/services/businessMembersService';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const formatPercent = (value: unknown): string => {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? `${Math.round(number)}%` : '--';
};

const formatDate = (value: string): string => {
  if (!value) return 'Sin actividad';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es-CO', { month: 'short', day: 'numeric', year: 'numeric' });
};

const statusLabel: Record<MemberStatus, string> = { active: 'Activo', invited: 'Invitado', inactive: 'Inactivo' };

export const BusinessMembersSection: React.FC = () => {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | MemberStatus>('all');
  const [result, setResult] = useState<BusinessMembersResult | null>(null);
  const [membersLoading, setMembersLoading] = useState(true);
  const [membersError, setMembersError] = useState('');
  const { data, loading } = useCorporateWellbeing({ days: 30 });

  const [membersReload, setMembersReload] = useState(0);
  useEffect(() => {
    let active = true;
    setMembersLoading(true);
    setMembersError('');
    getBusinessMembers()
      .then(value => { if (active) setResult(value); })
      .catch(() => { if (active) setMembersError('No se pudo consultar el equipo de tu empresa. Verifica que tu cuenta sea operadora de una organización.'); })
      .finally(() => { if (active) setMembersLoading(false); });
    return () => { active = false; };
  }, [membersReload]);

  const workspace = data?.workspace ?? {};
  const sharingPolicy = data?.sharing_policy ?? {};
  const globalWellbeing = data?.global_wellbeing ?? {};
  const activeBreaks = data?.active_breaks_corporate ?? {};
  const coverage = isRecord(activeBreaks.coverage) ? activeBreaks.coverage : {};
  const members = result?.members ?? [];

  const filteredMembers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return members.filter(member => {
      const matchesStatus = status === 'all' || member.status === status;
      const matchesQuery = !normalizedQuery
        || member.fullName.toLowerCase().includes(normalizedQuery)
        || member.email.toLowerCase().includes(normalizedQuery)
        || member.jobTitle.toLowerCase().includes(normalizedQuery);
      return matchesStatus && matchesQuery;
    });
  }, [members, query, status]);

  return (
    <section className="gtg-business-members">
      <div className="gtg-business-members-hero">
        <div>
          <span className="gtg-business-kicker">Equipo empresa</span>
          <h1>{String(workspace.organization_name ?? 'Miembros empresariales')}</h1>
          <p>
            Directorio real de tu organización y lectura agregada de bienestar, sin exponer métricas sensibles individuales.
          </p>
          <div className="gtg-business-members-controls">
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nombre, correo o cargo..." />
            <select value={status} onChange={event => setStatus(event.target.value as 'all' | MemberStatus)}>
              <option value="all">Todos</option>
              <option value="active">Activos</option>
              <option value="invited">Invitados</option>
              <option value="inactive">Inactivos</option>
            </select>
          </div>
        </div>
        <aside className="gtg-business-command-card">
          <span>Privacidad</span>
          <strong>{sharingPolicy.cohort_protected ? 'Cohorte protegida' : 'Datos agregados'}</strong>
          <p>Directorio y bienestar agregado. Sin detalle clínico individual.</p>
        </aside>
      </div>

      {membersError && <RetryNotice message={membersError} onRetry={() => setMembersReload(key => key + 1)} busy={membersLoading} className="gtg-business-state" />}

      <div className="gtg-business-members-metrics">
        <article className="gtg-business-metric teal">
          <span>Miembros activos</span>
          <strong>{membersLoading ? '--' : result?.counts.active ?? '--'}</strong>
          <small>{result?.counts.total ?? 0} vinculados</small>
        </article>
        <article className="gtg-business-metric gold">
          <span>Invitaciones pendientes</span>
          <strong>{membersLoading ? '--' : result?.counts.invited ?? '--'}</strong>
          <small>Invitados o por activar</small>
        </article>
        <article className="gtg-business-metric violet">
          <span>Inactivos</span>
          <strong>{membersLoading ? '--' : result?.counts.inactive ?? '--'}</strong>
          <small>Suspendidos o archivados</small>
        </article>
        <article className="gtg-business-metric green">
          <span>Bienestar agregado</span>
          <strong>{loading ? '--' : formatPercent(globalWellbeing.wellbeing_index_0_100)}</strong>
          <small>{String(globalWellbeing.samples ?? coverage.members_with_activity_7d ?? '--')} muestras</small>
        </article>
      </div>

      <div className="gtg-business-members-layout">
        <article className="gtg-business-panel">
          <div className="gtg-business-panel-head"><span>Directorio</span><strong>Equipo</strong></div>
          <div className="gtg-business-members-table">
            <div className="gtg-business-members-row is-head">
              <span>Miembro</span><span>Cargo</span><span>Rol</span><span>Estado</span>
            </div>
            {!membersLoading && filteredMembers.length === 0 && !membersError && (
              <div className="gtg-business-members-row"><span>No hay miembros que coincidan.</span></div>
            )}
            {filteredMembers.map(member => (
              <div className="gtg-business-members-row" key={member.membershipId}>
                <span><b>{member.fullName}</b><small>{member.email} · último ingreso {formatDate(member.lastLoginAt)}</small></span>
                <span>{member.jobTitle || '—'}</span>
                <span>{member.role}</span>
                <span className={`gtg-business-member-pill is-${member.status}`}>{statusLabel[member.status]}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="gtg-business-panel">
          <div className="gtg-business-panel-head"><span>Nivel 3</span><strong>Bienestar agregado</strong></div>
          <div className="gtg-business-impact-grid">
            <span>Índice organizacional <b>{formatPercent(globalWellbeing.wellbeing_index_0_100)}</b></span>
            <span>Activación <b>{formatPercent(globalWellbeing.activation_rate_pct)}</b></span>
            <span>Recurrencia <b>{formatPercent(globalWellbeing.recurrent_rate_pct)}</b></span>
            <span>Muestra <b>{String(globalWellbeing.samples ?? sharingPolicy.member_sample_size ?? '--')}</b></span>
          </div>
          <p className="gtg-business-members-note">
            Esta zona se mantiene agregada. El detalle individual de salud o bienestar requiere consentimiento explícito, scopes y auditoría.
          </p>
        </article>
      </div>
    </section>
  );
};
