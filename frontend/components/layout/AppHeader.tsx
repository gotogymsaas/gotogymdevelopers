import React, {useEffect,useState} from 'react';
import {AccountMenu} from './AccountMenu';
import type { Integration } from '../../types/types';
import { useNotifications } from '../../hooks/useNotifications';
import { NotificationBell } from '../notifications/NotificationBell';
import type { Section } from './AppSidebar';
import { EXPERIENCE_COPY, sectionMetaFor, type Experience } from './experience';

interface AppHeaderProps {
  section: Section;
  integrations: Integration[];
  onNavigateToIntegration: (integrationId: string) => void;
  onToggleSidebar: () => void;
  sidebarCollapsed: boolean;
  showSidebarToggle: boolean;
  onLogout: () => void;
  userName?: string | undefined;
  email?:string;
  notificationsLoading?:boolean;
  notificationsError?:string|null;
  onRetryNotifications?:()=>void;
  coachVisible?: boolean;
  coachOpen?: boolean;
  onToggleCoach?: (() => void) | undefined;
  experience?: Experience;
  organizationName?: string | undefined;
  /** Reflects the phone drawer so the toggle announces its state. */
  menuExpanded?: boolean | undefined;
}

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
  userName,email,notificationsLoading,notificationsError,onRetryNotifications,
  coachVisible = false,
  coachOpen = false,
  onToggleCoach,
  experience = 'business',
  organizationName,
  menuExpanded,
}) => {
  const { title, desc } = sectionMetaFor(experience, section);
  const brand = experience === 'business' ? (organizationName || EXPERIENCE_COPY.business.consoleName) : EXPERIENCE_COPY.personal.consoleName;
  const { alerts, count, isOpen, toggle, close, state } = useNotifications(integrations,experience,notificationsLoading,notificationsError);
  const [accountOpen,setAccountOpen]=useState(false);
  useEffect(()=>setAccountOpen(false),[experience,section,userName,email]);

  return (
    <header className="gtg-header" data-experience={experience}>
      {showSidebarToggle && (
        <button
          className="gtg-header-toggle"
          onClick={onToggleSidebar}
          aria-controls="gtg-sidebar"
          aria-expanded={menuExpanded}
          title={sidebarCollapsed ? 'Expandir menú' : 'Colapsar menú'}
          aria-label={sidebarCollapsed ? 'Expandir menú lateral' : 'Colapsar menú lateral'}
        >
          <MenuIcon collapsed={sidebarCollapsed} />
        </button>
      )}

      <div className="gtg-header-breadcrumb">
        <div>
          <span className="gtg-header-brand">{brand}</span>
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
            aria-label={coachOpen ? "Cerrar Quantum Coach" : "Abrir Quantum Coach, la IA de GoToGym"}
            onClick={onToggleCoach}
          >
            <span className="coach-orb coach-orb--sm" aria-hidden="true" />
            <span>Quantum Coach</span>
            
          </button>
        )}
        <NotificationBell
          count={count}
          alerts={alerts}
          isOpen={isOpen}
          onToggle={()=>{setAccountOpen(false);toggle();}}
          state={state} experience={experience} onRetry={onRetryNotifications}
          onClose={close}
          onNavigate={onNavigateToIntegration}
        />
        <AccountMenu userName={userName} email={email} experience={experience} organizationName={organizationName} open={accountOpen} onToggle={()=>{close();setAccountOpen(v=>!v);}} onClose={()=>setAccountOpen(false)} onLogout={onLogout}/>
      </div>
    </header>
  );
};
