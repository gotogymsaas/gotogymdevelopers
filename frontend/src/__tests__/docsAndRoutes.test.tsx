import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import DocsPage,{DocsContent} from '../../pages/DocsPage';
import {DocsLink,docsReturn} from '../../components/layout/DocsLink';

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

describe('documentación contextual',()=>{
 it('conserva el origen al navegar por el índice y vuelve a la misma sección',()=>{
  render(<MemoryRouter initialEntries={['/applications']}><Routes><Route path="/applications" element={<DocsLink hash="#mcp">Abrir guía</DocsLink>}/><Route path="/docs" element={<DocsContent embedded/>}/></Routes></MemoryRouter>);
  fireEvent.click(screen.getByRole('link',{name:'Abrir guía'}));
  expect(screen.getByRole('heading',{name:'Documentación'})).toBeInTheDocument();
  expect(screen.getByRole('link',{name:'Servidor MCP'})).toHaveAttribute('aria-current','location');
  fireEvent.click(screen.getByRole('link',{name:'Acceso e identidad'}));
  expect(screen.getByRole('link',{name:'Acceso e identidad'})).toHaveAttribute('aria-current','location');
  expect(screen.getByRole('link',{name:'Volver a la sección anterior'})).toHaveAttribute('href','/applications');
  fireEvent.click(screen.getByRole('link',{name:'Volver a la sección anterior'}));
  expect(screen.getByRole('link',{name:'Abrir guía'})).toBeInTheDocument();
 });
 it('una apertura directa tiene regreso seguro y no acepta destinos externos',()=>{
  render(<MemoryRouter initialEntries={['/docs']}><DocsContent embedded/></MemoryRouter>);
  expect(screen.getByRole('link',{name:'Volver a mi espacio',exact:true})).toHaveAttribute('href','/dashboard');
  expect(docsReturn({docsFrom:'https://otro.example'},true)).toBe('/dashboard');
  expect(docsReturn({docsFrom:'//otro.example'},true)).toBe('/dashboard');
  expect(docsReturn({docsFrom:'/applications'},false)).toBe('/');
 });
 it('el visitante mantiene acceso público con regreso al inicio',()=>{
  render(<MemoryRouter><DocsPage/></MemoryRouter>);
  expect(screen.getAllByRole('link',{name:'Volver al inicio'}).every(a=>a.getAttribute('href')==='/')).toBe(true);
  expect(screen.getByRole('link',{name:'Iniciar sesión'})).toBeInTheDocument();
 });
});
