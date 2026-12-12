import React,{useEffect} from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Home from '../pages/Home';
import { editorialPageTitle } from '../src/content/editorial';
import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import CardsPage from '../pages/CardsPage';
import SmartwatchPage from '../pages/SmartwatchPage';
import AppGoToGymPage from '../pages/AppGoToGymPage';
import MemoryPage from '../pages/MemoryPage';
import BusinessWellbeingPage from '../pages/BusinessWellbeingPage';
import BusinessMembersPage from '../pages/BusinessMembersPage';
import CoachRRHHPage from '../pages/CoachRRHHPage';
import IntegrationsPage from '../pages/IntegrationsPage';
import ApplicationsPage from '../pages/ApplicationsPage';
import ConsentsPage from '../pages/ConsentsPage';
import DocsPage from '../pages/DocsPage';
import AuthorizePage, { PENDING_AUTHORIZE_KEY } from '../pages/AuthorizePage';
import ProtectedRoute from './ProtectedRoute';
import TeamInvitationPage,{PENDING_TEAM_INVITE} from '../pages/TeamInvitationPage';

/** After a login that started from an OAuth authorization request, return to it. */
const ResumePendingAuthorize: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const pending = sessionStorage.getItem(PENDING_AUTHORIZE_KEY);
  if (pending && pending.startsWith('/authorize?')) {
    sessionStorage.removeItem(PENDING_AUTHORIZE_KEY);
    return <Navigate to={pending} replace />;
  }
  if (sessionStorage.getItem(PENDING_TEAM_INVITE)) return <Navigate to="/team-invitation" replace />;
  return children;
};

interface AppRouterProps {
  isAuthenticated: boolean;
  onLogin: () => void;
  onLogout: () => void;
}

const AppRouter: React.FC<AppRouterProps> = ({ isAuthenticated, onLogin, onLogout }) => {
  const {pathname}=useLocation();
  useEffect(()=>{document.title=editorialPageTitle(pathname);},[pathname]);
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/docs" element={isAuthenticated ? <ProtectedRoute><Dashboard onLogout={onLogout}/></ProtectedRoute> : <DocsPage />} />
      <Route path="/authorize" element={<AuthorizePage />} />
      <Route path="/team-invitation" element={<TeamInvitationPage isAuthenticated={isAuthenticated} />} />
      <Route
        path="/login"
        element={<Login isAuthenticated={isAuthenticated} onLogin={onLogin} />}
      />
      <Route
        path="/dashboard"
        element={(
          <ProtectedRoute>
            <ResumePendingAuthorize>
              <Dashboard onLogout={onLogout} />
            </ResumePendingAuthorize>
          </ProtectedRoute>
        )}
      />
      <Route
        path="/smartwatch"
        element={(
          <ProtectedRoute allowedRoles={['user', 'gym']}>
            <SmartwatchPage onLogout={onLogout} />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/app-gotogym"
        element={(
          <ProtectedRoute allowedRoles={['user', 'gym']}>
            <AppGoToGymPage onLogout={onLogout} />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/memory"
        element={(
          <ProtectedRoute allowedRoles={['user', 'gym']}>
            <MemoryPage onLogout={onLogout} />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/business-wellbeing"
        element={(
          <ProtectedRoute allowedRoles={['user', 'gym', 'admin']}>
            <BusinessMembersPage onLogout={onLogout} />
          </ProtectedRoute>
        )}
      />
      <Route path="/business-active-breaks" element={<ProtectedRoute allowedRoles={['user','gym','admin']}><BusinessMembersPage onLogout={onLogout}/></ProtectedRoute>}/>
      <Route path="/business-billing" element={<ProtectedRoute allowedRoles={['user','gym','admin']}><BusinessMembersPage onLogout={onLogout}/></ProtectedRoute>}/>
      <Route
        path="/business-members"
        element={(
          <ProtectedRoute allowedRoles={['user', 'gym', 'admin']}>
            <BusinessMembersPage onLogout={onLogout} />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/coach-rrhh"
        element={(
          <ProtectedRoute allowedRoles={['user', 'gym', 'admin']}>
            <CoachRRHHPage onLogout={onLogout} />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/integrations"
        element={(
          <ProtectedRoute allowedRoles={['user', 'gym', 'admin']}>
            <IntegrationsPage onLogout={onLogout} />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/applications"
        element={(
          <ProtectedRoute allowedRoles={['user', 'gym', 'admin']}>
            <ApplicationsPage onLogout={onLogout} />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/consents"
        element={(
          <ProtectedRoute allowedRoles={['user', 'gym', 'admin']}>
            <ConsentsPage onLogout={onLogout} />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/cards"
        element={(
          <ProtectedRoute allowedRoles={['user', 'gym']}>
            <CardsPage onLogout={onLogout} />
          </ProtectedRoute>
        )}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default AppRouter;
