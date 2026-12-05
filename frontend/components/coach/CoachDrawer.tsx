import React, { useEffect, useRef } from 'react';
import { CoachPanel } from './CoachPanel';
import { useCoach } from './CoachContext';

export const CoachDrawer: React.FC<{ firstName?: string | undefined }> = ({ firstName }) => {
  const { drawerOpen, closeDrawer } = useCoach();
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closeDrawer(); };
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen, closeDrawer]);

  if (!drawerOpen) return null;
  return (
    <>
      <div className="gtg-coach-scrim" onClick={closeDrawer} aria-hidden="true" />
      <aside ref={ref} className="gtg-coach-drawer" role="dialog" aria-modal="true" aria-label="Quantum Coach" tabIndex={-1}>
        <CoachPanel variant="drawer" firstName={firstName} />
      </aside>
    </>
  );
};
