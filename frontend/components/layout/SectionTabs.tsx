import React from 'react';
import { NavLink } from 'react-router-dom';

export interface SectionTab { to: string; label: string; }

/** Pestañas de una sección: reemplazan entradas sueltas del menú para bajar la carga cognitiva. */
export const SectionTabs: React.FC<{ tabs: SectionTab[]; label: string }> = ({ tabs, label }) => (
  <nav className="gtg-tabs" aria-label={label}>
    {tabs.map(tab => (
      <NavLink key={tab.to} to={tab.to} className={({ isActive }) => `gtg-tabs__tab${isActive ? ' is-active' : ''}`} end>
        {tab.label}
      </NavLink>
    ))}
  </nav>
);

export const tabsForSection = (section: string, canSeeBusinessWellbeing: boolean, experience: 'personal' | 'business' = 'business'): { label: string; tabs: SectionTab[] } | null => {
  if (section === 'integrations' || section === 'applications' || section === 'consents') {
    // Developer applications (OAuth clients, credentials) are a business tool: people only manage their own connections and permissions.
    return experience === 'personal'
      ? { label: 'Mis conexiones', tabs: [{ to: '/integrations', label: 'Conexiones' }, { to: '/consents', label: 'Permisos' }] }
      : { label: 'Integraciones y API', tabs: [{ to: '/integrations', label: 'Marketplace' }, { to: '/applications', label: 'Mis integraciones' }, { to: '/consents', label: 'Seguridad y accesos' }] };
  }
  if (canSeeBusinessWellbeing && (['business-members','business-wellbeing','business-active-breaks','business-billing'].includes(section))) {
    return {
      label: 'Mi organización',
      tabs: [
        { to: '/business-members', label: 'Equipo' },
        { to: '/business-wellbeing', label: 'Bienestar' },
        { to: '/business-active-breaks', label: 'Pausas activas' },
        { to: '/business-billing', label: 'Facturación' },
      ],
    };
  }
  return null;
};
