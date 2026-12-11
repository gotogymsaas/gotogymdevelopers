import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppGoToGymSection } from '../../components/sections/AppGoToGymSection';
import type { CoachContextResponse } from '../services/wellbeingService';

const show = (data: CoachContextResponse | null, props: Partial<React.ComponentProps<typeof AppGoToGymSection>> = {}) =>
  render(<MemoryRouter><AppGoToGymSection data={data} loading={false} forbidden={false} error={null} {...props} /></MemoryRouter>);

describe('Panel personal: bienestar en lenguaje humano', () => {
  it('muestra datos reales, los 16 aspectos conocidos y la estructura anidada del resumen sin exponer metadatos', () => {
    show({
      profile: { full_name: 'Juan Manuel', email: 'correo-privado@example.com', current_streak: 0 },
      business: { organization_name: 'EMPRESA_PRIVADA' },
      documents: { count: 2, summary: [{ extracted_text: 'TEXTO_PRIVADO' }] },
      devices: { connected_providers: ['garmin'] },
      wellbeing_experience_value_v1: {
        contract: 'wellbeing_experience_value_v1',
        generated_at: '2026-12-11T23:46:00Z',
        global_wellbeing: { happiness_index: 0.66, avg_7d: 0.5, delta_7d: -0.05 },
        if_variable_payload: { answered_questions: 2, responses: [{ question_id: 's_focus', score: 5 }, { question_id: 's_purpose', score: 8 }], summary: { top_scores: [{ question_id: 's_purpose', score: 8 }], low_scores: [{ question_id: 's_focus', score: 5 }] } },
        portfolio_summary: { experiences_tracked: 1 },
        experience_value_pack: [{ experience_id: 'exp-008_motivation', decision: 'accepted' }],
        guardrails: { internal: 'REGLAS_INTERNAS' },
      },
    });
    expect(screen.getByRole('heading', { name: 'Hola, Juan.' })).toBeInTheDocument();
    expect(screen.getByText('66%')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText(/−5,0 puntos porcentuales/)).toBeInTheDocument();
    expect(screen.getByText('Racha actual: 0 días')).toBeInTheDocument();
    expect(screen.getByText(/Información consultada:/)).toBeInTheDocument();
    const strengths = screen.getByRole('heading', { name: 'Tus fortalezas' }).closest('article')!;
    expect(within(strengths).getByText('8/10')).toBeInTheDocument();
    const opportunities = screen.getByRole('heading', { name: 'Oportunidades para crecer' }).closest('article')!;
    expect(within(opportunities).getByText('5/10')).toBeInTheDocument();
    expect(screen.getByText('Mis respuestas de bienestar').closest('details')).not.toHaveAttribute('open');
    expect(document.body.textContent).not.toMatch(/wellbeing_experience_value_v1|EMPRESA_PRIVADA|TEXTO_PRIVADO|correo-privado|REGLAS_INTERNAS|s_purpose/);
  });

  it('no inventa índices ni tendencias y diferencia ausencia de información de cero real', () => {
    show({ wellbeing_experience_value_v1: { global_wellbeing: { happiness_index: 0, avg_7d: null, delta_7d: null } } });
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getAllByText('Sin datos').length).toBeGreaterThan(0);
    expect(screen.getByText('Sin historial suficiente')).toBeInTheDocument();
    expect(screen.queryByText(/tiempo real/i)).toBeNull();
  });

  it('ofrece acciones utilizables y oculta datos ante un error de permisos', () => {
    const onRefresh = jest.fn(), onOpenCoach = jest.fn();
    const data = { profile: { full_name: 'Ana Privada' }, wellbeing_experience_value_v1: { global_wellbeing: { happiness_index: 0.8 } } };
    const { rerender } = show(data, { onRefresh, onOpenCoach });
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar información' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conversar con mi Coach' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onOpenCoach).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Gestionar mis permisos' })).toHaveAttribute('href', '/consents');
    rerender(<MemoryRouter><AppGoToGymSection data={data} loading={false} forbidden error={null} /></MemoryRouter>);
    expect(screen.getByRole('alert')).toHaveTextContent('No tienes acceso');
    expect(screen.queryByText('80%')).toBeNull();
    expect(screen.queryByText('Hola, Ana.')).toBeNull();
  });

  it('ofrece un estado vacío y evita interpretar texto, null o valores fuera de escala como porcentajes', () => {
    show({ wellbeing_experience_value_v1: { global_wellbeing: { happiness_index: '', avg_7d: 70, delta_7d: 'abc' } } });
    expect(screen.getByRole('status')).toHaveTextContent('Aún no tenemos información suficiente');
    expect(screen.queryByRole('meter')).toBeNull();
    expect(screen.getAllByText('Sin datos')).toHaveLength(4);
  });
});
