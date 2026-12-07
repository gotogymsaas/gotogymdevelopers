import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DocsPage from '../../pages/DocsPage';

describe('documentación pública', () => {
  it('se muestra sin sesión y lista el servidor MCP', () => {
    render(<MemoryRouter><DocsPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Documentación' })).toBeInTheDocument();
    expect(screen.getAllByText('Servidor MCP').length).toBeGreaterThan(0);
  });

  it('documenta qué herramientas aún no tienen datos reales y que no hay datos de ejemplo', () => {
    render(<MemoryRouter><DocsPage /></MemoryRouter>);
    expect(screen.getAllByText(/aún no están conectadas a datos reales/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/simulados/)).toBeNull();
  });
});
