import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { AppSidebar } from '../../components/layout/AppSidebar';
import { ServiceStatusPanel } from '../../components/sections/ServiceStatusPanel';

const baseProps = { active: 'dashboard' as const, onNavigate: jest.fn(), isCollapsed: false, onToggle: jest.fn(), adminModules: [], roleLabel: 'Usuario', role: 'user' as const };

describe('navegación por espacio de trabajo', () => {
  it('sin empresa solo muestra el espacio personal y no ofrece selector', () => {
    render(<AppSidebar {...baseProps} />);
    expect(screen.queryByRole('group', { name: 'Espacio de trabajo' })).toBeNull();
    expect(screen.queryByText('Mi organización')).toBeNull();
    expect(screen.getByText('Mis conexiones')).toBeInTheDocument();
    // Vocabulario de desarrollador fuera de la experiencia personal.
    expect(screen.queryByText('Documentación')).toBeNull();
    expect(screen.queryByText('Integraciones y API')).toBeNull();
    expect(screen.queryByText('Developers')).toBeNull();
    expect(screen.getByText('Mi bienestar')).toBeInTheDocument();
  });

  it('con empresa permite cambiar y muestra el coach en el espacio empresarial', () => {
    const onWorkspaceChange = jest.fn();
    const { rerender } = render(<AppSidebar {...baseProps} hasBusinessAccess workspace="personal" onWorkspaceChange={onWorkspaceChange} />);
    expect(screen.queryByText('Mi organización')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Empresarial' }));
    expect(onWorkspaceChange).toHaveBeenCalledWith('business');
    rerender(<AppSidebar {...baseProps} hasBusinessAccess workspace="business" onWorkspaceChange={onWorkspaceChange} />);
    expect(screen.getByText('Mi organización')).toBeInTheDocument();
    expect(screen.getByText('Integraciones y API')).toBeInTheDocument();
    expect(screen.getByText('Documentación')).toBeInTheDocument();
    expect(screen.getByText('for Business')).toBeInTheDocument();
    expect(screen.queryByText('Smartwatch')).toBeNull();
    expect(screen.queryByText('Mis dispositivos')).toBeNull();
    expect(screen.queryByText('Coach RRHH')).toBeNull();
  });

  it('el nombre del usuario reemplaza al texto fijo', () => {
    render(<AppSidebar {...baseProps} userName="ana@empresa.co" />);
    expect(screen.getByText('ana@empresa.co')).toBeInTheDocument();
    expect(screen.queryByText('Dev User')).toBeNull();
  });
});

describe('estado de los servicios', () => {
  it('distingue disponible y pendiente, sin datos simulados', () => {
    render(<ServiceStatusPanel />);
    expect(screen.getAllByText('Disponible').length).toBeGreaterThan(0);
    expect(screen.queryByText('Simulado')).toBeNull();
    expect(screen.getAllByText('Pendiente').length).toBeGreaterThan(0);
  });
});

describe('encabezado', () => {
  it('muestra las iniciales del usuario real', () => {
    const { AppHeader } = jest.requireActual('../../components/layout/AppHeader') as typeof import('../../components/layout/AppHeader');
    render(<AppHeader section="dashboard" integrations={[]} onNavigateToIntegration={jest.fn()} onToggleSidebar={jest.fn()} sidebarCollapsed={false} showSidebarToggle onLogout={jest.fn()} userName="ana@empresa.co" />);
    expect(screen.getByTitle('ana@empresa.co')).toHaveTextContent('AN');
  });
});
