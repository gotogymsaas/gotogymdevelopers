import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { GoToGymDeveloperConsole } from '../components/GoToGymDeveloperConsole';
import { getUserRole, isPersonalSpaceSession } from '../auth/rbac';

interface MemoryPageProps {
  onLogout: () => void;
}

const MemoryPage: React.FC<MemoryPageProps> = ({ onLogout }) => {
  const navigate = useNavigate();
  const role = getUserRole() ?? 'user';

  const handleLogout = () => {
    onLogout();
    navigate('/', { replace: true });
  };

  if (!isPersonalSpaceSession(role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <GoToGymDeveloperConsole onLogout={handleLogout} role={role} initialSection="memory" />;
};

export default MemoryPage;
