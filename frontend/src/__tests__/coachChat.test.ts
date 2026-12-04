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

describe('requestBusinessReport', () => {
  it('pide el PDF a la API central y extrae el nombre del archivo', async () => {
    const { requestBusinessReport } = await import('../services/coachChatService');
    post.mockResolvedValue({ data: new Blob(['x']), headers: { 'content-disposition': 'attachment; filename="rrhh.pdf"' } });
    const result = await requestBusinessReport(7);
    expect(result.filename).toBe('rrhh.pdf');
    expect(post).toHaveBeenCalledWith('/api/business/reports/generate/', { organization_id: 7, report_type: 'hr_monthly', artifact_format: 'pdf' }, { responseType: 'blob' });
  });
});
