import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDeveloperDashboard } from '../hooks/useDeveloperDashboard';
import { AppHeader } from './layout/AppHeader';
import {DocsContent} from '../pages/DocsPage';
import {docsOrigin} from './layout/DocsLink';
import { AppSidebar } from './layout/AppSidebar';
import type { Section, Workspace } from './layout/AppSidebar';
import type { UserRole } from '../auth/rbac';
import { getRoleAccess, getRoleDisplayName, getStoredSession } from '../auth/rbac';
import { DashboardWelcomeSection } from './sections/DashboardWelcomeSection';
import { BusinessWellbeingSection } from './sections/BusinessWellbeingSection';
import { BusinessProgramSection, BusinessMarketplace, BusinessAccessSection, DeviceSharingSection, DeviceAdoptionPanel } from './sections/BusinessOperationalCenter';
import { BusinessMembersSection } from './sections/BusinessMembersSection';
import { CoachRRHHSection } from './sections/CoachRRHHSection';
import { CoachProvider, useCoach } from './coach/CoachContext';
import { CoachDrawer } from './coach/CoachDrawer';
import { CoachPanel, firstNameOf } from './coach/CoachPanel';
import { SectionTabs, tabsForSection } from './layout/SectionTabs';
import { EXPERIENCE_COPY, type Experience } from './layout/experience';
import { AppGoToGymSection, AppGoToGymWidgetsSection } from './sections/AppGoToGymSection';
import { CardsSection } from './sections/CardsSection';
import { IntegrationsMarketplaceSection } from './sections/IntegrationsMarketplaceSection';
import { ApplicationsSection } from './sections/ApplicationsSection';
import { ConsentsSection } from './sections/ConsentsSection';
import { PersonalMemorySection } from './sections/PersonalMemorySection';
import { ActionsSection } from './sections/ActionsSection';
import { ResultsPanel } from './sections/ResultsPanel';
import { NotificationsSection } from './sections/NotificationsSection';
import { SmartwatchSection } from './sections/SmartwatchSection';
import { useSmartwatchMetrics } from '../hooks/useSmartwatchMetrics';
import { useCoachContext } from '../hooks/useCoachContext';
import type { SmartwatchMetricId } from '../types/types';
import '../styles/GoToGymDeveloperConsole.css';

interface GoToGymDeveloperConsoleProps {
  onLogout: () => void;
  role: UserRole;
  initialSection?: Section;
  initialUserMetricId?: SmartwatchMetricId | null;
}

const GoToGymDeveloperConsoleInner: React.FC<GoToGymDeveloperConsoleProps> = ({
  onLogout,
  role,
  initialSection = 'dashboard',
  initialUserMetricId = null,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const coach = useCoach();
  const [activeSection, setActiveSection] = useState<Section>(initialSection);
  const [highlightedIntegrationId, setHighlightedIntegrationId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  // Phones (768 px or less): the sidebar becomes a drawer instead of a 62 px rail that does not fit.
  const [isPhone, setIsPhone] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 768px)').matches);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia('(max-width: 768px)');
    const onChange = () => { setIsPhone(query.matches); if (!query.matches) setMobileNavOpen(false); };
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);
  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileNavOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen]);
  // A company account (role gym) opens in its business space and can also open its personal one (DEV-06, hallazgo 12):
  // in the personal space it behaves exactly like a person's account.
  const [workspace, setWorkspaceState] = useState<Workspace>(() => {
    const stored = typeof window !== 'undefined' ? window.sessionStorage.getItem('gtg_workspace') : null;
    if (stored === 'business' || stored === 'personal') return stored;
    return role === 'gym' ? 'business' : 'personal';
  });
  const changeWorkspace = (next: Workspace) => {
    setMobileNavOpen(false);
    coach.closeDrawer();
    setWorkspaceState(next);
    window.sessionStorage.setItem('gtg_workspace', next);
    navigate('/dashboard');
  };
  const personalSpace = role === 'gym' && workspace === 'personal';
  const isUser = role === 'user' || personalSpace;
  const isGym = role === 'gym' && !personalSpace;
  const roleAccess = getRoleAccess(role);
  const isAdmin = roleAccess.canViewSidebar;
  const showSidebar = isAdmin || isUser || isGym;
  const brandedSections: Section[] = ['business-active-breaks','business-billing','dashboard', 'smartwatch', 'app-gotogym', 'business-wellbeing', 'business-members', 'coach-rrhh'];

  const {
    data: coachContext,
    loading: coachLoading,
    error: coachError,
    forbidden: coachForbidden,
    reload: reloadCoachContext,
  } = useCoachContext(undefined, isUser, 30000);
  const businessContext = coachContext?.business;
  const hasBusinessWorkspace = Boolean(
    isGym
    || isAdmin
    || (
      businessContext
      && typeof businessContext === 'object'
      && !Array.isArray(businessContext)
      && (
        businessContext.has_business_workspace === true
        || (Array.isArray(businessContext.workspaces) && businessContext.workspaces.length > 0)
        || Boolean(businessContext.active_workspace)
      )
    ),
  );
  const programPath = location.pathname === '/business-active-breaks' || location.pathname === '/business-billing';
  const currentSection: Section = location.pathname === '/docs' ? 'docs' : programPath && hasBusinessWorkspace && (isGym || isAdmin || workspace==='business')
    ? (location.pathname === '/business-active-breaks' ? 'business-active-breaks' : 'business-billing') : isUser
      ? location.pathname === '/smartwatch' || location.pathname === '/cards'
        ? 'smartwatch'
      : location.pathname === '/app-gotogym'
        ? 'app-gotogym'
        : location.pathname === '/memory'
          ? 'memory'
        : location.pathname === '/consents'
          ? 'consents'
        : location.pathname === '/integrations'
          ? 'integrations'
        : location.pathname === '/applications'
          ? 'applications'
        : location.pathname === '/business-wellbeing' && hasBusinessWorkspace && workspace==='business'
          ? 'business-wellbeing'
        : location.pathname === '/business-members' && hasBusinessWorkspace
          ? 'business-members'
          : location.pathname === '/coach-rrhh' && hasBusinessWorkspace
            ? 'coach-rrhh'
            : 'dashboard'
    : isGym
      ? location.pathname === '/business-wellbeing'
        ? 'business-wellbeing'
        : location.pathname === '/business-members'
          ? 'business-members'
          : location.pathname === '/coach-rrhh'
            ? 'coach-rrhh'
          : location.pathname === '/integrations'
            ? 'integrations'
            : location.pathname === '/applications'
              ? 'applications'
              : location.pathname === '/consents'
                ? 'consents'
          : 'dashboard'
      : location.pathname === '/coach-rrhh'
        ? 'coach-rrhh'
      : location.pathname === '/integrations'
        ? 'integrations'
        : location.pathname === '/applications'
          ? 'applications'
          : location.pathname === '/consents'
            ? 'consents'
        : activeSection;
  useEffect(() => {
    // Operadores de empresa entran directo a su espacio empresarial, salvo que ya hayan elegido otro.
    if (isUser && hasBusinessWorkspace && window.sessionStorage.getItem('gtg_workspace') === null) {
      setWorkspaceState('business');
    }
  }, [isUser, hasBusinessWorkspace]);
  const isBusinessContext = isGym || isAdmin || (isUser && hasBusinessWorkspace && workspace === 'business');
  const isCoachHome = isBusinessContext && (currentSection === 'dashboard' || currentSection === 'coach-rrhh');
  const experience: Experience = isBusinessContext ? 'business' : 'personal';
  const { loadOrganization } = coach;
  useEffect(() => { if (isBusinessContext) loadOrganization(); }, [isBusinessContext, loadOrganization]);
  const isPersonalCoachHome = isUser && !isBusinessContext && currentSection === 'dashboard';
  const isBrandedSection = brandedSections.includes(currentSection) && !isCoachHome && !isPersonalCoachHome;

  const {
    metrics: smartwatchMetrics,
    loading: smartwatchLoading,
    error: smartwatchError,
    reloadMetrics, connections: deviceConnections, connectedProvider, errorKind: deviceErrorKind,
  } = useSmartwatchMetrics({ enabled: isUser && !isBusinessContext && ['smartwatch','cards'].includes(currentSection) });

  useEffect(() => {
    if (isGym) {
      setActiveSection('dashboard');
      setSidebarCollapsed(false);
    }
  }, [isGym]);

  const {
    integrations,
    selectedSource,
    setSelectedSource,
    uiState,
    bodyGraph,
    error,
    handleSync,
    syncIntegration,
    syncingId, devicesLoading, devicesError, deviceNotice, deviceActionError, manageDevice, refreshDevices,
  } = useDeveloperDashboard(!isBusinessContext);

  const activeIntegrations = integrations.filter(i => i.status === 'connected').length;
  const connectedSources = integrations.filter(i => i.status !== 'disconnected').length;
  const lastSync =
    integrations
      .map(i => i.lastSync)
      .filter((s): s is string => s !== null)
      .sort()
      .reverse()[0] ?? 'N/A';

  const handleSidebarNavigate = (section: Section) => {
    setMobileNavOpen(false);
    if (section==='docs') {
      if(location.pathname!=='/docs')navigate('/docs',{state:docsOrigin(location.pathname)});
      return;
    }
    if (isUser) {
      if (section === 'smartwatch') {
        navigate('/smartwatch');
        return;
      }

      if (section === 'app-gotogym') {
        navigate('/app-gotogym');
        return;
      }

      if (section === 'memory') {
        navigate('/memory');
        return;
      }

      if (section === 'business-members' && hasBusinessWorkspace) {
        navigate('/business-members');
        return;
      }

      if (section === 'coach-rrhh' && hasBusinessWorkspace) {
        navigate('/coach-rrhh');
        return;
      }

      if (section === 'consents') {
        navigate('/consents');
        return;
      }

      if (section === 'integrations' || section === 'applications') {
        navigate(`/${section}`);
        return;
      }

      navigate('/dashboard');
      return;
    }

    if (isGym) {
      if (section === 'business-wellbeing') {
        navigate('/business-wellbeing');
        return;
      }

      if (section === 'business-members') {
        navigate('/business-members');
        return;
      }

      if (section === 'coach-rrhh') {
        navigate('/coach-rrhh');
        return;
      }

      if (section === 'integrations') {
        navigate('/integrations');
        return;
      }

      if (section === 'applications') {
        navigate('/applications');
        return;
      }

      if (section === 'consents') {
        navigate('/consents');
        return;
      }

      navigate('/dashboard');
      return;
    }

    if (isAdmin && section === 'coach-rrhh') {
      navigate('/coach-rrhh');
      return;
    }

    if (isAdmin && section === 'integrations') {
      navigate('/integrations');
      return;
    }

    if (isAdmin && section === 'applications') {
      navigate('/applications');
      return;
    }

    if (isAdmin && section === 'consents') {
      navigate('/consents');
      return;
    }

    setActiveSection(section);
  };

  const handleNavigateToIntegration = (integrationId: string) => {
    if (!showSidebar) return;

    setActiveSection('integrations');
    navigate('/integrations');
    if (integrationId) {
      setHighlightedIntegrationId(integrationId);
      setTimeout(() => setHighlightedIntegrationId(null), 3000);
    }
  };

  const renderSectionBody = () => {
    switch (currentSection) {
      case 'docs':
        return <DocsContent embedded/>;
      case 'dashboard':
        if (isCoachHome) {
          return <CoachRRHHSection />;
        }

        if (isPersonalCoachHome) {
          const session = getStoredSession();
          return <CoachPanel variant="page" scope="personal" firstName={firstNameOf(session?.username ?? session?.email)} />;
        }

        if (isUser) {
          return (
            <>
              <DashboardWelcomeSection />
              <SmartwatchSection
                metrics={smartwatchMetrics}
                loading={smartwatchLoading}
                error={smartwatchError}
                onRetry={reloadMetrics}
            connections={deviceConnections} connectedProvider={connectedProvider} errorKind={deviceErrorKind}
                preferredMetricId={initialUserMetricId}
              />
              <AppGoToGymWidgetsSection
                data={coachContext}
                loading={coachLoading}
                error={coachError}
                forbidden={coachForbidden}
              />
            </>
          );
        }

        return <DashboardWelcomeSection />;

      case 'business-active-breaks':
        return isBusinessContext ? <BusinessProgramSection kind="breaks"/> : null;
      case 'business-billing':
        return isBusinessContext ? <BusinessProgramSection kind="billing"/> : null;
      case 'business-wellbeing':
        if (!isBusinessContext) {
          return null;
        }

        return <><BusinessWellbeingSection /><DeviceAdoptionPanel/></>;

      case 'business-members':
        if (!hasBusinessWorkspace || !isBusinessContext) {
          return null;
        }

        return <BusinessMembersSection />;

      case 'coach-rrhh':
        if (!hasBusinessWorkspace || !isBusinessContext) {
          return null;
        }

        return <CoachRRHHSection />;

      case 'smartwatch':
        if (!isUser) {
          return null;
        }

        return (
          <SmartwatchSection
            metrics={smartwatchMetrics}
            loading={smartwatchLoading}
            error={smartwatchError}
            onRetry={reloadMetrics}
            connections={deviceConnections} connectedProvider={connectedProvider} errorKind={deviceErrorKind}
            preferredMetricId={initialUserMetricId}
          />
        );

      case 'app-gotogym':
        if (!isUser) {
          return null;
        }

        return (
          <AppGoToGymSection
            data={coachContext}
            loading={coachLoading}
            error={coachError}
            forbidden={coachForbidden}
            onRefresh={() => { void reloadCoachContext(); }}
            onOpenCoach={() => changeWorkspace('personal')}
          />
        );

      case 'memory':
        return isUser ? <PersonalMemorySection context={coachContext} contextLoading={coachLoading} contextError={coachError} contextForbidden={coachForbidden} onRefreshContext={() => { void reloadCoachContext(); }} onOpenCoach={() => changeWorkspace('personal')} /> : null;

      case 'cards':
        if (isUser) {
          return (
            <SmartwatchSection
              metrics={smartwatchMetrics}
              loading={smartwatchLoading}
              error={smartwatchError}
              onRetry={reloadMetrics}
            connections={deviceConnections} connectedProvider={connectedProvider} errorKind={deviceErrorKind}
              preferredMetricId={initialUserMetricId}
            />
          );
        }

        return (
          <CardsSection
            activeIntegrations={activeIntegrations}
            connectedSources={connectedSources}
            lastSync={lastSync}
          />
        );

      case 'integrations':
        if(isBusinessContext)return <BusinessMarketplace/>;
        return (
          <IntegrationsMarketplaceSection
            integrations={integrations}
            selectedSource={selectedSource}
            uiState={uiState}
            onSelect={setSelectedSource}
            onConnect={syncIntegration}
            notice={error}
            syncingId={syncingId}
            highlightedId={highlightedIntegrationId}
            devicesLoading={devicesLoading} devicesError={devicesError} deviceNotice={deviceNotice} deviceActionError={deviceActionError} onRefresh={refreshDevices} onManage={manageDevice}
            experience={experience}
          />
        );

      case 'applications':
        return isBusinessContext ? <ApplicationsSection /> : <ConsentsSection/>;

      case 'consents':
        return isBusinessContext ? <BusinessAccessSection/> : <><ConsentsSection/><DeviceSharingSection/></>;

      case 'actions':
        return (
          <ActionsSection
            integrations={integrations}
            selectedSource={selectedSource}
            uiState={uiState}
            onSelect={setSelectedSource}
            onSync={handleSync}
          />
        );

      case 'results':
        return (
          <ResultsPanel
            uiState={uiState}
            bodyGraph={bodyGraph}
            error={error}
          />
        );

      case 'notifications':
        return (
          <NotificationsSection
            experience={experience} loading={devicesLoading} error={devicesError}
            integrations={integrations}
            onNavigateToIntegration={handleNavigateToIntegration}
          />
        );
    }
  };

  const renderSection = () => {
    const body = renderSectionBody();
    const tabs = tabsForSection(currentSection, isBusinessContext, experience);
    if (!tabs) return body;
    return (
      <>
        <div className="gtg-subnav"><SectionTabs tabs={tabs.tabs} label={tabs.label} /></div>
        {body}
      </>
    );
  };

  return (
    <div
      className={`gtg-app${showSidebar && sidebarCollapsed && !isPhone ? ' sidebar-collapsed' : ''}${!showSidebar ? ' no-sidebar' : ''}${mobileNavOpen ? ' mobile-nav-open' : ''}`}
      data-experience={experience}
    >
      {showSidebar && (
        <AppSidebar
          active={currentSection}
          onNavigate={handleSidebarNavigate}
          isCollapsed={sidebarCollapsed && !isPhone}
          onToggle={() => setSidebarCollapsed(c => !c)}
          mobileOpen={mobileNavOpen}
          onLogout={isPhone ? onLogout : undefined}
          adminModules={roleAccess.adminModules}
          roleLabel={showSidebar ? EXPERIENCE_COPY[experience].roleLabel : getRoleDisplayName(role)}
          role={personalSpace ? 'user' : role}
          canSwitchSpaces={role === 'gym' || (role === 'user' && hasBusinessWorkspace)}
          hasBusinessAccess={hasBusinessWorkspace || role === 'gym'}
          userName={getStoredSession()?.username || getStoredSession()?.email || undefined}
          organizationName={experience==='business'?coach.organizationName:undefined}
          workspace={workspace}
          onWorkspaceChange={changeWorkspace}
        />
      )}
      {mobileNavOpen && <div className="gtg-nav-backdrop" role="presentation" onClick={() => setMobileNavOpen(false)} />}
      <div className={`gtg-main-area${isBrandedSection ? ' gtg-main-area-dashboard-home' : ''}`}>
        <AppHeader
          section={currentSection}
          integrations={integrations}
          onNavigateToIntegration={handleNavigateToIntegration}
          onToggleSidebar={() => (isPhone ? setMobileNavOpen(open => !open) : setSidebarCollapsed(c => !c))}
          sidebarCollapsed={sidebarCollapsed}
          menuExpanded={isPhone ? mobileNavOpen : undefined}
          showSidebarToggle={showSidebar}
          onLogout={onLogout}
          userName={getStoredSession()?.username || getStoredSession()?.email || undefined}
          email={getStoredSession()?.email}
          notificationsLoading={devicesLoading} notificationsError={devicesError} onRetryNotifications={()=>void refreshDevices()}
          experience={experience}
          organizationName={experience === 'business' ? coach.organizationName : undefined}
          coachVisible={isBusinessContext && !isCoachHome}
          coachOpen={coach.drawerOpen}
          onToggleCoach={coach.drawerOpen ? coach.closeDrawer : coach.openDrawer}
        />
        <main className={`gtg-content${isBrandedSection ? ' gtg-dashboard-home-content' : ''}${isCoachHome || isPersonalCoachHome ? ' gtg-content--coach' : ''}`}>
          {renderSection()}
        </main>
      </div>
      {isBusinessContext && <CoachDrawer firstName={firstNameOf(getStoredSession()?.username ?? getStoredSession()?.email)} />}
    </div>
  );
};

export const GoToGymDeveloperConsole: React.FC<GoToGymDeveloperConsoleProps> = props => (
  <CoachProvider>
    <GoToGymDeveloperConsoleInner {...props} />
  </CoachProvider>
);
