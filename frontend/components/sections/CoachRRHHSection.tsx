import React from 'react';
import { getStoredSession } from '../../auth/rbac';
import { CoachPanel, firstNameOf } from '../coach/CoachPanel';

/** Inicio del espacio empresarial: la misma experiencia del Coach de la tienda, con información de RR. HH. */
export const CoachRRHHSection: React.FC = () => {
  const session = getStoredSession();
  return <CoachPanel variant="page" firstName={firstNameOf(session?.username ?? session?.email)} />;
};
