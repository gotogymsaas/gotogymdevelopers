import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { RichText } from '../../components/coach/RichText';

const html = (text: string) => render(<RichText text={text} />).container.innerHTML;

describe('RichText (Markdown del Coach como texto normal)', () => {
  it('muestra títulos, negritas y cursivas sin símbolos', () => {
    render(<RichText text={'## Resumen ejecutivo\n\nEl índice es **94 sobre 100** y *estable*.'} />);
    expect(screen.getByRole('heading', { name: 'Resumen ejecutivo' })).toBeInTheDocument();
    expect(screen.getByText('94 sobre 100').tagName).toBe('STRONG');
    expect(screen.getByText('estable').tagName).toBe('EM');
    expect(document.body.textContent).not.toMatch(/\*\*|##/);
  });

  it('convierte listas con viñetas, numeradas y anidadas', () => {
    const out = html('1. Contexto\n2. Indicadores\n   - Bienestar: 94\n   - Activación: 100%\n\n- Uno\n* Dos');
    expect(out).toContain('<ol>');
    expect(out).toContain('<ul>');
    expect(out.match(/<li>/g)?.length).toBe(6);
    expect(out).not.toMatch(/>\s*[-*]\s/);
  });

  it('muestra enlaces seguros y descarta los peligrosos', () => {
    render(<RichText text={'Mira [la guía](https://developers.gotogym.store/docs) y [trampa](javascript:alert(1)), o https://gotogym.store.'} />);
    const link = screen.getByRole('link', { name: 'la guía' });
    expect(link).toHaveAttribute('href', 'https://developers.gotogym.store/docs');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByRole('link', { name: 'trampa' })).toBeNull();
    expect(document.body.textContent).toContain('trampa');
    expect(document.body.innerHTML).not.toContain('javascript:');
    expect(screen.getByRole('link', { name: 'https://gotogym.store' })).toHaveAttribute('href', 'https://gotogym.store');
  });

  it('no interpreta HTML crudo ni ejecuta scripts', () => {
    const out = html('<img src=x onerror=alert(1)> y <script>alert(2)</script>');
    expect(out).not.toContain('<img');
    expect(out).not.toContain('<script');
  });

  it('muestra tablas', () => {
    render(<RichText text={'| Dominio | Valor |\n| --- | --- |\n| Bienestar | 94 |\n| Pausas | 0 |'} />);
    expect(screen.getByRole('columnheader', { name: 'Dominio' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '94' })).toBeInTheDocument();
  });

  it('no confunde nombres con guion bajo con cursiva', () => {
    render(<RichText text={'Usa get_corporate_wellbeing y get_my_coach_context.'} />);
    expect(screen.getByText('Usa get_corporate_wellbeing y get_my_coach_context.')).toBeInTheDocument();
  });

  it('mantiene saltos de línea simples, citas, código y separadores', () => {
    const out = html('Línea uno\nLínea dos\n\n> Nota\n\n`ids`\n\n```\nbloque\n```\n\n---');
    expect(out).toContain('<br>');
    expect(out).toContain('<blockquote>');
    expect(out).toContain('<pre>');
    expect(out).toContain('<hr>');
  });
});
