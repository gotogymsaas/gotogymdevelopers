import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CoachProvider } from '../../components/coach/CoachContext';
import { CoachPanel, firstNameOf } from '../../components/coach/CoachPanel';
import { CoachDrawer } from '../../components/coach/CoachDrawer';
import { SectionTabs, tabsForSection } from '../../components/layout/SectionTabs';
import * as chat from '../services/coachChatService';

jest.mock('../services/api', () => ({ api: { post: jest.fn(), get: jest.fn() } }));
import { api as mockedApi } from '../services/api';
jest.mock('../services/businessMembersService', () => ({ getBusinessMembers: jest.fn(async () => ({ organizationId: 7, organizationName: 'Empresa Sabia', members: [], counts: {} })) }));

const wrap = (ui: React.ReactElement) => render(<MemoryRouter><CoachProvider>{ui}</CoachProvider></MemoryRouter>);
beforeEach(() => { window.localStorage.clear(); jest.restoreAllMocks(); });

describe('CoachPanel (experiencia de la tienda con RR. HH.)', () => {
  it('saluda por el nombre y ofrece cuatro accesos de empresa', () => {
    wrap(<CoachPanel variant="page" firstName="Ana" />);
    expect(screen.getByText('Estoy contigo, Ana.')).toBeInTheDocument();
    expect(screen.getByText(/Cada equipo tiene su propio ritmo/)).toBeInTheDocument();
    expect(screen.getAllByRole('button').filter(b => b.className.includes('gtg-coach__chip'))).toHaveLength(4);
    expect(screen.getByText(/Soy una inteligencia artificial. Puedo equivocarme/)).toBeInTheDocument();
  });

  it('el aviso de IA se oculta con Entendido y no vuelve', () => {
    wrap(<CoachPanel variant="page" />);
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByText(/Soy una inteligencia artificial/)).toBeNull();
    expect(window.localStorage.getItem('gtg_coach_notice_ok')).toBe('1');
  });

  it('envía una sugerencia, muestra el estado pensando y luego la respuesta con riesgos', async () => {
    let resolve!: (v: chat.CoachReply) => void;
    jest.spyOn(chat, 'sendCoachMessage').mockImplementation(() => new Promise(r => { resolve = r; }));
    wrap(<CoachPanel variant="page" />);
    fireEvent.click(screen.getByRole('button', { name: 'Reporte Bienestar empresarial' }));
    expect(await screen.findByText('Estoy preparando una respuesta…')).toBeInTheDocument();
    resolve({ text: 'El bienestar es 72/100.', sessionId: 5, recommendations: ['Más pausas'], riskFlags: ['Muestra pequeña'] });
    expect(await screen.findByText('El bienestar es 72/100.')).toBeInTheDocument();
    expect(screen.getByText('Muestra pequeña')).toBeInTheDocument();
    expect(screen.getByText('Más pausas')).toBeInTheDocument();
  });

  it('con un error ofrece reintentar sin duplicar el mensaje', async () => {
    const spy = jest.spyOn(chat, 'sendCoachMessage')
      .mockRejectedValueOnce(new chat.CoachChatError('unavailable', 'El Quantum Coach no está disponible.'))
      .mockResolvedValueOnce({ text: 'Listo', sessionId: 1, recommendations: [], riskFlags: [] });
    wrap(<CoachPanel variant="page" />);
    const input = screen.getByLabelText('Pregunta a Quantum Coach');
    fireEvent.change(input, { target: { value: 'Hola' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('no está disponible');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Listo')).toBeInTheDocument();
    expect(screen.getAllByText('Hola')).toHaveLength(1);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('la conversación nueva limpia el historial', async () => {
    jest.spyOn(chat, 'sendCoachMessage').mockResolvedValue({ text: 'Respuesta', sessionId: 1, recommendations: [], riskFlags: [] });
    wrap(<CoachPanel variant="page" firstName="Ana" />);
    fireEvent.click(screen.getByRole('button', { name: 'Reporte de Pausas activas' }));
    await screen.findByText('Respuesta');
    fireEvent.click(screen.getByRole('button', { name: 'Empezar una conversación nueva' }));
    expect(await screen.findByText('Estoy contigo, Ana.')).toBeInTheDocument();
  });

  it('el menú + ofrece descargar el informe y pide la organización', async () => {
    const report = jest.spyOn(chat, 'requestBusinessReport').mockResolvedValue({ blob: new Blob(['%PDF']), filename: 'informe.pdf' });
    (URL as unknown as { createObjectURL: () => string }).createObjectURL = () => 'blob:x';
    (URL as unknown as { revokeObjectURL: () => void }).revokeObjectURL = () => undefined;
    wrap(<CoachPanel variant="page" />);
    fireEvent.click(screen.getByRole('button', { name: 'Más herramientas' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Descargar informe ejecutivo/ }));
    await waitFor(() => expect(report).toHaveBeenCalledWith(7));
  });
});

describe('CoachDrawer', () => {
  it('no se muestra cerrado y se cierra con Escape', async () => {
    const Opener: React.FC = () => {
      const { useCoach } = jest.requireActual('../../components/coach/CoachContext') as typeof import('../../components/coach/CoachContext');
      const coach = useCoach();
      return <button onClick={coach.openDrawer}>abrir</button>;
    };
    wrap(<><Opener /><CoachDrawer /></>);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByText('abrir'));
    expect(screen.getByRole('dialog', { name: 'Quantum Coach' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('pestañas y utilidades', () => {
  it('Integraciones agrupa conexiones, aplicaciones y permisos', () => {
    const group = tabsForSection('consents', false)!;
    expect(group.tabs.map(t => t.label)).toEqual(['Marketplace', 'Mis integraciones', 'Seguridad y accesos']);
    render(<MemoryRouter initialEntries={['/consents']}><SectionTabs tabs={group.tabs} label={group.label} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Seguridad y accesos' })).toHaveClass('is-active');
  });

  it('Mi organización solo muestra Bienestar a gerentes y administradores', () => {
    expect(tabsForSection('business-members', false)).toBeNull();
    expect(tabsForSection('business-members', true)!.tabs.map(t => t.label)).toEqual(['Equipo', 'Bienestar', 'Pausas activas', 'Facturación']);
  });

  it('firstNameOf usa el primer nombre y descarta correos', () => {
    expect(firstNameOf('ana pérez')).toBe('Ana');
    expect(firstNameOf('ana@empresa.co')).toBeUndefined();
    expect(firstNameOf(undefined)).toBeUndefined();
  });
});


describe('Quantum Coach personal y nombre de la empresa', () => {
  it('el coach de empresa muestra el nombre de la organización en la cabecera', async () => {
    wrap(<CoachPanel variant="page" scope="business" />);
    expect(await screen.findByText(/Empresa Sabia/)).toBeInTheDocument();
  });

  it('el coach personal tiene sus propias sugerencias y no ofrece el informe de empresa', () => {
    wrap(<CoachPanel variant="page" scope="personal" firstName="Santiago" />);
    expect(screen.getByRole('button', { name: '¿Cómo voy esta semana?' })).toBeInTheDocument();
    expect(screen.getByText(/Hay días con más energía y otros con menos/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reporte Bienestar empresarial' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Más herramientas' })).toBeNull();
    expect(screen.queryByText(/Empresa Sabia/)).toBeNull();
  });

  it('el coach personal escribe a /api/chat/ con rol personal y conversación, y lee la respuesta', async () => {
    (mockedApi.post as jest.Mock).mockResolvedValue({ data: { response: 'Vas bien esta semana.' } });
    wrap(<CoachPanel variant="page" scope="personal" />);
    fireEvent.click(screen.getByRole('button', { name: '¿Cómo voy esta semana?' }));
    expect(await screen.findByText('Vas bien esta semana.')).toBeInTheDocument();
    expect(mockedApi.post).toHaveBeenCalledWith('/api/chat/', expect.objectContaining({ message: '¿Cómo voy esta semana?', ai_role: 'personal', conversation_id: expect.stringMatching(/^developers-personal-/) }));
  });

  it('muestra que la respuesta es parcial y los avisos de la fuente', async () => {
    (mockedApi.post as jest.Mock).mockResolvedValue({ data: { output: 'Datos de pausas.', partial: true, warnings: ['Sin datos de facturación.'] } });
    wrap(<CoachPanel variant="page" />);
    fireEvent.click(screen.getByRole('button', { name: 'Reporte de Pausas activas' }));
    expect(await screen.findByText(/Esta respuesta es parcial/)).toHaveTextContent('Sin datos de facturación.');
  });
});

describe('Aislamiento visual de conversaciones por espacio', () => {
  const reply = (text: string): chat.CoachReply => ({
    text, sessionId: null, recommendations: [], riskFlags: [], partial: false, warnings: [],
  });

  const Spaces = () => {
    const [scope, setScope] = React.useState<chat.CoachScope>('personal');
    return <>
      <button onClick={() => setScope('personal')}>Personal</button>
      <button onClick={() => setScope('business')}>Empresarial</button>
      <CoachPanel variant="page" scope={scope} />
    </>;
  };

  it('cambia inmediatamente la vista, conserva cada historial y usa identificadores separados', async () => {
    const spy = jest.spyOn(chat, 'sendCoachMessage')
      .mockResolvedValueOnce(reply('Respuesta personal privada'))
      .mockResolvedValueOnce(reply('Respuesta de empresa'))
      .mockResolvedValueOnce(reply('Continúa mi conversación'));
    wrap(<Spaces />);
    fireEvent.click(screen.getByRole('button', { name: '¿Cómo voy esta semana?' }));
    await screen.findByText('Respuesta personal privada');
    fireEvent.click(screen.getByRole('button', { name: 'Empresarial' }));
    expect(screen.queryByText('Respuesta personal privada')).toBeNull();
    expect(screen.getByRole('button', { name: 'Reporte Bienestar empresarial' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reporte Bienestar empresarial' }));
    await screen.findByText('Respuesta de empresa');
    fireEvent.click(screen.getByRole('button', { name: 'Personal' }));
    expect(screen.getByText('Respuesta personal privada')).toBeInTheDocument();
    expect(screen.queryByText('Respuesta de empresa')).toBeNull();
    fireEvent.change(screen.getByLabelText('Pregunta a Quantum Coach'), { target: { value: 'Continuemos' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    await screen.findByText('Continúa mi conversación');
    const [first, second, third] = spy.mock.calls;
    expect(first[2]).toBe('personal');
    expect(first[1].organizationId).toBeNull();
    expect(second[2]).toBe('business');
    expect(second[1].organizationId).toBe(7);
    expect(second[1].conversationId).not.toBe(first[1].conversationId);
    expect(third[1].conversationId).toBe(first[1].conversationId);
    fireEvent.click(screen.getByRole('button', { name: 'Empezar una conversación nueva' }));
    expect(screen.queryByText('Respuesta personal privada')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Empresarial' }));
    expect(screen.getByText('Respuesta de empresa')).toBeInTheDocument();
  });

  it('una respuesta tardía no aparece en el otro espacio y no bloquea su compositor', async () => {
    let resolvePersonal!: (v: chat.CoachReply) => void;
    jest.spyOn(chat, 'sendCoachMessage')
      .mockImplementationOnce(() => new Promise(r => { resolvePersonal = r; }))
      .mockResolvedValueOnce(reply('Respuesta empresarial inmediata'));
    wrap(<Spaces />);
    fireEvent.click(screen.getByRole('button', { name: '¿Cómo voy esta semana?' }));
    expect(screen.getByText('Estoy preparando una respuesta…')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Empresarial' }));
    expect(screen.queryByText('Estoy preparando una respuesta…')).toBeNull();
    expect(screen.getByLabelText('Pregunta a Quantum Coach')).not.toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Reporte Bienestar empresarial' }));
    await screen.findByText('Respuesta empresarial inmediata');
    await act(async () => { resolvePersonal(reply('Respuesta personal tardía')); });
    expect(screen.queryByText('Respuesta personal tardía')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Personal' }));
    expect(screen.getByText('Respuesta personal tardía')).toBeInTheDocument();
    expect(screen.queryByText('Respuesta empresarial inmediata')).toBeNull();
  });

  it('ignora respuestas de un hilo reiniciado y no arrastra borradores al otro espacio', async () => {
    let resolve!: (v: chat.CoachReply) => void;
    jest.spyOn(chat, 'sendCoachMessage').mockImplementationOnce(() => new Promise(r => { resolve = r; }));
    wrap(<Spaces />);
    fireEvent.change(screen.getByLabelText('Pregunta a Quantum Coach'), { target: { value: 'Borrador privado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Empresarial' }));
    expect(screen.getByLabelText('Pregunta a Quantum Coach')).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Personal' }));
    fireEvent.click(screen.getByRole('button', { name: '¿Cómo voy esta semana?' }));
    fireEvent.click(screen.getByRole('button', { name: 'Empezar una conversación nueva' }));
    await act(async () => { resolve(reply('Respuesta de hilo descartado')); });
    expect(screen.queryByText('Respuesta de hilo descartado')).toBeNull();
    expect(screen.getByRole('button', { name: '¿Cómo voy esta semana?' })).toBeEnabled();
  });
});
