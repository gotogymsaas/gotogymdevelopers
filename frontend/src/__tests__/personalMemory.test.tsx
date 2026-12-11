import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PersonalMemorySection } from '../../components/sections/PersonalMemorySection';
import { memoryErrorMessage, parseMemory } from '../services/personalMemoryService';

jest.mock('../services/api', () => ({ api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));

jest.mock('../services/personalMemoryService', () => {
  const actual = jest.requireActual('../services/personalMemoryService');
  return {
    ...actual,
    getPersonalMemory: jest.fn(),
    setMemoryConsent: jest.fn(),
    saveMemoryFact: jest.fn(),
    forgetMemoryFact: jest.fn(),
    forgetAllMemory: jest.fn(),
  };
});
import * as service from '../services/personalMemoryService';

const off = { enabled: false, version: 0, facts: [] };
const on = { enabled: true, version: 1, facts: [] };
const withTime = { enabled: true, version: 2, facts: [{ factId: 'f1', predicate: 'training_time' as const, label: 'Horario', value: 'por las mañanas' }] };

afterEach(() => jest.resetAllMocks());

describe('Mi memoria', () => {
  it('desactivada: explica que no guarda nada, ofrece activarla y bloquea los campos', async () => {
    (service.getPersonalMemory as jest.Mock).mockResolvedValue(off);
    render(<PersonalMemorySection />);
    expect(await screen.findByText('La memoria está desactivada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Activar memoria' })).toBeEnabled();
    expect(screen.getByLabelText('Horario preferido para entrenar')).toBeDisabled();
  });

  it('activar usa la versión actual y desbloquea los campos', async () => {
    (service.getPersonalMemory as jest.Mock).mockResolvedValue(off);
    (service.setMemoryConsent as jest.Mock).mockResolvedValue(on);
    render(<PersonalMemorySection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Activar memoria' }));
    await screen.findByText('La memoria está activada');
    expect(service.setMemoryConsent).toHaveBeenCalledWith(true, 0);
    expect(screen.getByLabelText('Horario preferido para entrenar')).toBeEnabled();
  });

  it('guarda un dato nuevo, lo muestra y permite olvidarlo', async () => {
    (service.getPersonalMemory as jest.Mock).mockResolvedValue(on);
    (service.saveMemoryFact as jest.Mock).mockResolvedValue(withTime);
    (service.forgetMemoryFact as jest.Mock).mockResolvedValue({ ...on, version: 3 });
    render(<PersonalMemorySection />);
    const input = await screen.findByLabelText('Horario preferido para entrenar');
    fireEvent.change(input, { target: { value: 'por las mañanas' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]);
    await screen.findByText('por las mañanas');
    expect(service.saveMemoryFact).toHaveBeenCalledWith('training_time', 'por las mañanas', 1);
    fireEvent.click(screen.getByRole('button', { name: 'Olvidar horario preferido para entrenar' }));
    await waitFor(() => expect(screen.queryByText('por las mañanas')).toBeNull());
    expect(service.forgetMemoryFact).toHaveBeenCalledWith('f1', 2);
  });

  it('borrar todo pide confirmación antes de llamar al servidor', async () => {
    (service.getPersonalMemory as jest.Mock).mockResolvedValue(withTime);
    (service.forgetAllMemory as jest.Mock).mockResolvedValue({ ...on, version: 3 });
    render(<PersonalMemorySection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar toda mi memoria' }));
    expect(service.forgetAllMemory).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sí, borrar todo' }));
    await screen.findByText('Se borró toda tu memoria.');
    expect(service.forgetAllMemory).toHaveBeenCalledWith(2);
  });

  it('un conflicto de versión recarga y avisa; si la carga falla ofrece reintentar', async () => {
    (service.getPersonalMemory as jest.Mock).mockResolvedValueOnce(on).mockResolvedValueOnce(withTime);
    (service.saveMemoryFact as jest.Mock).mockRejectedValue({ response: { status: 409 } });
    render(<PersonalMemorySection />);
    fireEvent.change(await screen.findByLabelText('Horario preferido para entrenar'), { target: { value: 'de noche' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]);
    expect(await screen.findByRole('alert')).toHaveTextContent('cambió en otra pantalla');
    await screen.findByText('por las mañanas');
  });

  it('sin conexión muestra Reintentar y se recupera', async () => {
    (service.getPersonalMemory as jest.Mock).mockRejectedValueOnce(new Error('red')).mockResolvedValueOnce(on);
    render(<PersonalMemorySection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    await screen.findByText('La memoria está activada');
  });
});

describe('servicio de memoria', () => {
  it('ignora datos fuera de los cinco permitidos', () => {
    const parsed = parseMemory({ enabled: true, state_version: 4, facts: [
      { fact_id: 'a', predicate: 'training_goal', label: 'Meta', value: 'correr' },
      { fact_id: 'b', predicate: 'comida_favorita', label: 'x', value: 'ajiaco' },
    ] });
    expect(parsed.facts).toHaveLength(1);
    expect(parsed.version).toBe(4);
  });

  it('traduce los errores del servidor a mensajes claros', () => {
    expect(memoryErrorMessage({ response: { status: 409 } })).toMatch(/cambió/);
    expect(memoryErrorMessage({ response: { status: 401 } })).toMatch(/sesión/);
    expect(memoryErrorMessage(new Error('x'))).toMatch(/No pude conectar/);
  });
});
