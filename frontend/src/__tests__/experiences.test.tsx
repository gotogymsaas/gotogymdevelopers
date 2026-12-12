import React from 'react';
jest.mock('../services/api',()=>({api:{get:jest.fn(),post:jest.fn()}}));
jest.mock('../services/applicationsService',()=>({listApplicationAccess:jest.fn(),disableApplication:jest.fn()}));
jest.mock('../services/consentsService',()=>({listConsents:jest.fn()}));
import { MemoryRouter } from 'react-router-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import { AppHeader } from '../../components/layout/AppHeader';
import { AppSidebar } from '../../components/layout/AppSidebar';
import { SectionTabs, tabsForSection } from '../../components/layout/SectionTabs';
import { sectionMetaFor, navLabelFor } from '../../components/layout/experience';

const header = (experience: 'personal' | 'business', section: any = 'dashboard', organizationName?: string) => render(
  <AppHeader section={section} integrations={[]} onNavigateToIntegration={jest.fn()} onToggleSidebar={jest.fn()} sidebarCollapsed={false} showSidebarToggle onLogout={jest.fn()} experience={experience} organizationName={organizationName} />,
);

describe('experiencias separadas: Personal y Business', () => {
  it('el encabezado personal habla de bienestar y nunca de "Developer Console"', () => {
    header('personal');
    expect(screen.getByText('Mi bienestar')).toBeInTheDocument();
    expect(screen.queryByText(/Developer/i)).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Mi cuenta'}));
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
  });

  it('el encabezado de empresa muestra el nombre de la organización y marca el espacio', () => {
    const { container } = header('business', 'business-members', 'Empresa Sabia');
    expect(screen.getByText('Empresa Sabia')).toBeInTheDocument();
    expect(container.querySelector('[data-experience="business"]')).not.toBeNull();
    expect(screen.getAllByText('Mi organización').length).toBeGreaterThan(0);
  });

  it('sin nombre todavía, la empresa muestra un nombre genérico en vez de quedar vacía', () => {
    header('business');
    expect(screen.getByText('Panel de empresa')).toBeInTheDocument();
  });

  it('cada experiencia tiene su propio texto para la misma sección', () => {
    expect(sectionMetaFor('personal', 'integrations').title).toBe('Mis conexiones');
    expect(sectionMetaFor('business', 'integrations').title).toBe('Integraciones y API');
    expect(navLabelFor('personal', 'integrations', 'x')).toBe('Mis conexiones');
    expect(navLabelFor('business', 'smartwatch', 'Smartwatch')).toBe('Smartwatch');
  });

  it('las aplicaciones de desarrollador son solo de la experiencia de empresa', () => {
    const personal = tabsForSection('integrations', false, 'personal')!;
    expect(personal.tabs.map(tab => tab.label)).toEqual(['Conexiones', 'Permisos']);
    const business = tabsForSection('integrations', true, 'business')!;
    expect(business.tabs.map(tab => tab.label)).toEqual(['Marketplace', 'Mis integraciones', 'Seguridad y accesos']);
    render(<MemoryRouter><SectionTabs tabs={personal.tabs} label={personal.label} /></MemoryRouter>);
    expect(screen.queryByText('Aplicaciones')).toBeNull();
  });

  it('la barra lateral marca su experiencia y la página activa', () => {
    const base = { active: 'dashboard' as const, onNavigate: jest.fn(), isCollapsed: false, onToggle: jest.fn(), adminModules: [], roleLabel: 'Mi cuenta' };
    const { container, rerender } = render(<AppSidebar {...base} role="user" />);
    expect(container.querySelector('aside')?.getAttribute('data-experience')).toBe('personal');
    expect(screen.getByRole('button', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');
    rerender(<AppSidebar {...base} role="gym" />);
    expect(container.querySelector('aside')?.getAttribute('data-experience')).toBe('business');
    expect(screen.queryByText('Producción')).toBeNull();
    expect(screen.getByText('Espacio empresarial')).toBeInTheDocument();
  });
});

describe('Mis conexiones (personal) sin jerga de desarrollador', () => {
  it('no muestra el estado de servicios técnicos y usa palabras de bienestar', () => {
    const { IntegrationsMarketplaceSection } = jest.requireActual('../../components/sections/IntegrationsMarketplaceSection') as typeof import('../../components/sections/IntegrationsMarketplaceSection');
    const props = { integrations: [], selectedSource: null, uiState: 'idle', onSelect: jest.fn(), onConnect: jest.fn() };
    const { unmount } = render(<IntegrationsMarketplaceSection {...props} experience="personal" />);
    expect(screen.queryByText('Estado de los servicios')).toBeNull();
    expect(screen.queryByText(/OAuth|PKCE|MCP|ERP/)).toBeNull();
    expect(screen.getByText('Conecta tus apps de salud')).toBeInTheDocument();
    unmount();
    // Business marketplace is independently tested against real service adapters.
  });
});

describe('menú en teléfonos', () => {
  const base = { active: 'dashboard' as const, onNavigate: jest.fn(), isCollapsed: false, onToggle: jest.fn(), adminModules: [], roleLabel: 'Mi cuenta', role: 'user' as const };

  it('el cajón se abre con la clase móvil y ofrece cerrar sesión', () => {
    const onLogout = jest.fn();
    const { container } = render(<AppSidebar {...base} mobileOpen onLogout={onLogout} />);
    expect(container.querySelector('aside')?.classList.contains('is-mobile-open')).toBe(true);
    screen.getByRole('button', { name: 'Cerrar sesión' }).click();
    expect(onLogout).toHaveBeenCalled();
  });

  it('sin cajón abierto y en escritorio no muestra cerrar sesión dentro del menú', () => {
    const { container } = render(<AppSidebar {...base} />);
    expect(container.querySelector('aside')?.classList.contains('is-mobile-open')).toBe(false);
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });

  it('el botón del menú anuncia si está expandido', () => {
    render(<AppHeader section="dashboard" integrations={[]} onNavigateToIntegration={jest.fn()} onToggleSidebar={jest.fn()} sidebarCollapsed={false} showSidebarToggle onLogout={jest.fn()} experience="personal" menuExpanded />);
    expect(screen.getByRole('button', { name: /menú lateral/i })).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('una cuenta de empresa también tiene su espacio personal', () => {
  const base = { active: 'dashboard' as const, onNavigate: jest.fn(), isCollapsed: false, onToggle: jest.fn(), adminModules: [], roleLabel: 'Cuenta de empresa' };

  it('con rol de empresa ofrece el selector y abre en el espacio empresarial', () => {
    const onChange = jest.fn();
    render(<AppSidebar {...base} role="gym" hasBusinessAccess canSwitchSpaces workspace="business" onWorkspaceChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Espacio de trabajo' })).toBeInTheDocument();
    expect(screen.getByText('Mi organización')).toBeInTheDocument();
    screen.getByRole('button', { name: 'Personal' }).click();
    expect(onChange).toHaveBeenCalledWith('personal');
  });

  it('en el espacio personal la misma cuenta ve el menú de una persona', () => {
    // La consola entrega el rol efectivo "user" cuando una cuenta de empresa elige su espacio personal.
    render(<AppSidebar {...base} role="user" hasBusinessAccess canSwitchSpaces workspace="personal" onWorkspaceChange={jest.fn()} />);
    expect(screen.getByText('Mis dispositivos')).toBeInTheDocument();
    expect(screen.queryByText('Mi organización')).toBeNull();
    expect(screen.queryByText('Integraciones y API')).toBeNull();
    expect(screen.getByRole('button', { name: 'Personal' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('un administrador de plataforma no recibe el selector', () => {
    render(<AppSidebar {...base} role="admin" />);
    expect(screen.queryByRole('group', { name: 'Espacio de trabajo' })).toBeNull();
  });
});

it('documentación usa navegación de la consola y conserva el menú de cada espacio',()=>{
 const onNavigate=jest.fn();
 const base={active:'docs' as const,onNavigate,isCollapsed:false,onToggle:jest.fn(),adminModules:[],roleLabel:'Cuenta'};
 const {rerender}=render(<AppSidebar {...base} role="gym" workspace="business"/>);
 const docs=screen.getByRole('button',{name:'Documentación'});
 expect(docs).toHaveAttribute('aria-current','page');
 fireEvent.click(docs);
 expect(onNavigate).toHaveBeenCalledWith('docs');
 expect(screen.getByRole('button',{name:'Mi organización'})).toBeInTheDocument();
 rerender(<AppSidebar {...base} role="user" workspace="personal"/>);
 expect(screen.getByRole('button',{name:'Documentación'})).toHaveAttribute('aria-current','page');
 expect(screen.getByRole('button',{name:'Mis dispositivos'})).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Mi organización'})).toBeNull();
});
