import { CoachChatError, parseCoachReply, sendCoachMessage } from '../services/coachChatService';
import { api } from '../services/api';

jest.mock('../services/api', () => ({ api: { post: jest.fn() } }));
const post = api.post as jest.Mock;

describe('coachChatService', () => {
  beforeEach(() => post.mockReset());

  it('parsea la respuesta del Agente Sabio', () => {
    const reply = parseCoachReply({
      output: 'Resumen', session_id: 7,
      recommendations: ['Aumentar pausas', { title: 'Medir adopción' }],
      risk_flags: [{ message: 'Muestra pequeña' }],
    });
    expect(reply).toEqual({ text: 'Resumen', sessionId: 7, recommendations: ['Aumentar pausas', 'Medir adopción'], riskFlags: ['Muestra pequeña'] });
  });

  it('envía mensaje y reutiliza la sesión', async () => {
    post.mockResolvedValue({ data: { output: 'ok', session_id: 3 } });
    await sendCoachMessage('  hola  ', 3);
    expect(post).toHaveBeenCalledWith('/api/agents/business/message/', { message: 'hola', page: 'developers-coach-rrhh', session_id: 3 });
  });

  it('rechaza mensajes vacíos sin llamar al servicio', async () => {
    await expect(sendCoachMessage('   ')).rejects.toMatchObject({ kind: 'empty' });
    expect(post).not.toHaveBeenCalled();
  });

  it.each([[401, 'unauthorized'], [403, 'forbidden'], [500, 'unavailable']])('mapea %s', async (status, kind) => {
    post.mockRejectedValue({ response: { status } });
    const err = await sendCoachMessage('hola').catch(e => e);
    expect(err).toBeInstanceOf(CoachChatError);
    expect(err.kind).toBe(kind);
  });
});
