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

  it('documenta que los datos del coach son reales y no hay datos de ejemplo', () => {
    render(<MemoryRouter><DocsPage /></MemoryRouter>);
    expect(screen.getAllByText(/datos reales de la API central/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/simulados/)).toBeNull();
  });
});
