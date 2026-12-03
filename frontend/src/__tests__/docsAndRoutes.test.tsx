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

  it('advierte que los datos del coach son simulados', () => {
    render(<MemoryRouter><DocsPage /></MemoryRouter>);
    expect(screen.getAllByText(/simulados/).length).toBeGreaterThan(0);
  });
});
