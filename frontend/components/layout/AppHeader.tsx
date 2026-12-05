import React from 'react';
import type { Integration } from '../../types/types';
import { useNotifications } from '../../hooks/useNotifications';
import { NotificationBell } from '../notifications/NotificationBell';
import type { Section } from './AppSidebar';

interface AppHeaderProps {
  section: Section;
  integrations: Integration[];
  onNavigateToIntegration: (integrationId: string) => void;
  onToggleSidebar: () => void;
  sidebarCollapsed: boolean;
  showSidebarToggle: boolean;
  onLogout: () => void;
  userName?: string | undefined;
  coachVisible?: boolean;
  coachOpen?: boolean;
  onToggleCoach?: (() => void) | undefined;
}

const sectionMeta: Record<Section, { title: string; desc: string }> = {
  dashboard: { title: 'Inicio', desc: 'Tu espacio de trabajo en GoToGym' },
  'business-wellbeing': { title: 'Mi organización', desc: 'Panel ejecutivo agregado para empresarios y RRHH' },
  'business-members': { title: 'Mi organización', desc: 'Tu equipo y el bienestar agregado de tu empresa' },
  'coach-rrhh': { title: 'Inicio', desc: 'Consulta el bienestar de tu organización con Quantum Coach' },
  smartwatch: { title: 'Smartwatch', desc: 'Tarjetas de datos de wearables y salud conectada' },
  'app-gotogym': { title: 'APP GOTO GYM', desc: 'Informacion dinamica del servicio de bienestar del usuario' },
  cards: { title: 'Cards', desc: 'Resumen de estadisticas clave de la plataforma' },
  integrations: { title: 'Integraciones', desc: 'Conecta, revisa y configura tus fuentes y aplicaciones' },
  applications: { title: 'Integraciones', desc: 'Gestiona credenciales, permisos y auditoría de tus aplicaciones' },
  consents: { title: 'Integraciones', desc: 'Autoriza, rechaza o revoca el acceso de terceros a tu información' },
  actions: { title: 'Acciones', desc: 'Ejecuta operaciones y gestiona conexiones manualmente' },
  results: { title: 'Panel de Resultados', desc: 'Visualiza respuestas del sistema y datos sincronizados' },
  notifications: { title: 'Notificaciones', desc: 'Alertas de integraciones desconectadas y eventos criticos' },
};

const MenuIcon = ({ collapsed }: { collapsed: boolean }) => (
  collapsed ? (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  ) : (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <line x1="21" y1="6" x2="9" y2="6" />
      <line x1="21" y1="12" x2="9" y2="12" />
      <line x1="21" y1="18" x2="9" y2="18" />
      <polyline points="4 9 1 12 4 15" />
    </svg>
  )
);

export const AppHeader: React.FC<AppHeaderProps> = ({
  section,
  integrations,
  onNavigateToIntegration,
  onToggleSidebar,
  sidebarCollapsed,
  showSidebarToggle,
  onLogout,
  userName,
  coachVisible = false,
  coachOpen = false,
  onToggleCoach,
}) => {
  const { title, desc } = sectionMeta[section];
  const { alerts, count, isOpen, toggle, close } = useNotifications(integrations);

  return (
    <header className="gtg-header">
      {showSidebarToggle && (
        <button
          className="gtg-header-toggle"
          onClick={onToggleSidebar}
          title={sidebarCollapsed ? 'Expandir menu' : 'Colapsar menu'}
          aria-label={sidebarCollapsed ? 'Expandir menu lateral' : 'Colapsar menu lateral'}
        >
          <MenuIcon collapsed={sidebarCollapsed} />
        </button>
      )}

      <div className="gtg-header-breadcrumb">
        <div>
          <span className="gtg-header-brand">GoToGym Developer Console</span>
          <span className="gtg-header-sep">/</span>
          <span className="gtg-header-page">{title}</span>
        </div>
        <p className="gtg-header-desc">{desc}</p>
      </div>

      <div className="gtg-header-actions">
        {coachVisible && (
          <button
            type="button"
            className="gtg-coach-toggle"
            aria-expanded={coachOpen}
            aria-label="Abrir Quantum Coach, la IA de GoToGym"
            onClick={onToggleCoach}
          >
            <span className="coach-orb coach-orb--sm" aria-hidden="true" />
            <span>Quantum Coach</span>
            <span className="gtg-coach-toggle__ai" aria-hidden="true">IA</span>
          </button>
        )}
        <button className="gtg-header-btn" onClick={onLogout} title="Cerrar sesion" aria-label="Cerrar sesion">
          Cerrar sesion
        </button>
        <NotificationBell
          count={count}
          alerts={alerts}
          isOpen={isOpen}
          onToggle={toggle}
          onClose={close}
          onNavigate={onNavigateToIntegration}
        />
        <div className="gtg-header-avatar" title={userName || 'Mi cuenta'}>{(userName || 'GG').trim().slice(0, 2).toUpperCase()}</div>
      </div>
    </header>
  );
};
