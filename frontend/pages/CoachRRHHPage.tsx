import React from 'react';
import { useNavigate } from 'react-router-dom';
import { GoToGymDeveloperConsole } from '../components/GoToGymDeveloperConsole';
import { getUserRole } from '../auth/rbac';

interface CoachRRHHPageProps {
  onLogout: () => void;
}

const CoachRRHHPage: React.FC<CoachRRHHPageProps> = ({ onLogout }) => {
  const navigate = useNavigate();
  const role = getUserRole() ?? 'user';

  const handleLogout = () => {
    onLogout();
    navigate('/', { replace: true });
  };

  return (
    <GoToGymDeveloperConsole
      onLogout={handleLogout}
      role={role}
      initialSection="coach-rrhh"
    />
  );
};

export default CoachRRHHPage;
