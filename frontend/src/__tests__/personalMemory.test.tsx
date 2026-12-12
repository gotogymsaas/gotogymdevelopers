import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PersonalMemorySection, personalExperienceEvidence } from '../../components/sections/PersonalMemorySection';
import { parseMemory, memoryErrorMessage } from '../services/personalMemoryService';
jest.mock('../services/api', () => ({ api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));
jest.mock('../services/personalMemoryService', () => ({ ...jest.requireActual('../services/personalMemoryService'), getPersonalMemory: jest.fn(), getMemoryConversations: jest.fn(), setMemoryConsent: jest.fn(), saveMemoryFact: jest.fn(), forgetMemoryFact: jest.fn(), forgetAllMemory: jest.fn() }));
import * as service from '../services/personalMemoryService';
const off = { enabled:false, version:0, facts:[] };
const on = { enabled:true, version:1, facts:[] };
const withTime = { enabled:true, version:2, facts:[{ factId:'f1', predicate:'training_time' as const, label:'Horario', value:'por las mañanas', sourceType:'conversation_explicit', recordedAt:'2026-12-11T18:00:00Z', expiresAt:'2027-06-09T18:00:00Z' }] };
beforeEach(() => { jest.resetAllMocks(); (service.getPersonalMemory as jest.Mock).mockResolvedValue(withTime); (service.getMemoryConversations as jest.Mock).mockResolvedValue([]); });
const open = (name: string) => fireEvent.click(screen.getByRole('button',{name,exact:true}));
describe('Mi memoria', () => {
  it('shows compact preferences with origin and dates, not open forms', async () => {
    render(<PersonalMemorySection />);
    await screen.findByText('por las mañanas');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText('Declarado en conversación')).toBeNull();
    expect(screen.getByRole('button',{name:'Ver evidencia'})).toHaveAttribute('aria-expanded','false');
    open('Ver evidencia');
    expect(screen.getByText('Declarado en conversación')).toBeInTheDocument();
    expect(screen.getByText('Vigente hasta')).toBeInTheDocument();
  });
  it('enables preferences only, not global memory', async () => {
    (service.getPersonalMemory as jest.Mock).mockResolvedValue(off);
    (service.setMemoryConsent as jest.Mock).mockResolvedValue(on);
    render(<PersonalMemorySection />);
    await screen.findByText(/0 de 5/);
    open('Privacidad');
    expect(screen.getByText(/no borra los datos guardados ni desactiva el historial/)).toBeInTheDocument();
    open('Activar preferencias');
    await screen.findByText('Preferencias autorizadas');
    expect(service.setMemoryConsent).toHaveBeenCalledWith(true,0);
  });
  it('saves a preference and confirms forgetting only its lineage', async () => {
    (service.getPersonalMemory as jest.Mock).mockResolvedValue(on);
    (service.saveMemoryFact as jest.Mock).mockResolvedValue(withTime);
    (service.forgetMemoryFact as jest.Mock).mockResolvedValue({...on,version:3});
    render(<PersonalMemorySection />);
    fireEvent.click((await screen.findAllByRole('button',{name:/^Añadir /}))[0]);
    fireEvent.change(screen.getByLabelText('Horario preferido para entrenar'),{target:{value:'por las mañanas'}});
    open('Guardar'); await screen.findByText('por las mañanas');
    expect(service.saveMemoryFact).toHaveBeenCalledWith('training_time','por las mañanas',1);
    open('Ver evidencia');
    open('Olvidar horario preferido para entrenar');
    expect(service.forgetMemoryFact).not.toHaveBeenCalled();
    open('Confirmar olvido');
    await waitFor(() => expect(screen.queryByText('por las mañanas')).toBeNull());
    expect(service.forgetMemoryFact).toHaveBeenCalledWith('f1',2);
  });
  it('requires scoped purge confirmation even if no active facts are visible', async () => {
    (service.getPersonalMemory as jest.Mock).mockResolvedValue({...on,observationCount:1});
    (service.forgetAllMemory as jest.Mock).mockResolvedValue({...on,version:3,observationCount:0});
    render(<PersonalMemorySection />);
    await screen.findByText(/0 de 5/); open('Privacidad');
    expect(screen.getByText(/No elimina conversaciones, perfil, documentos, experiencias/)).toBeInTheDocument();
    open('Borrar preferencias y observaciones'); expect(service.forgetAllMemory).not.toHaveBeenCalled();
    open('Confirmar borrado'); await screen.findByText('Preferencias y observaciones eliminadas.');
    expect(service.forgetAllMemory).toHaveBeenCalledWith(1);
  });
  it('reloads after a version conflict', async () => {
    (service.getPersonalMemory as jest.Mock).mockResolvedValueOnce(on).mockResolvedValueOnce(withTime);
    (service.saveMemoryFact as jest.Mock).mockRejectedValue({response:{status:409}});
    render(<PersonalMemorySection />);
    fireEvent.click((await screen.findAllByRole('button',{name:/^Añadir /}))[0]);
    fireEvent.change(screen.getByLabelText('Horario preferido para entrenar'),{target:{value:'de noche'}});
    open('Guardar'); expect(await screen.findByRole('alert')).toHaveTextContent('cambió en otra pantalla');
    await screen.findByText('por las mañanas');
  });
  it('retries on failed load', async () => {
    (service.getPersonalMemory as jest.Mock).mockRejectedValueOnce(new Error('red')).mockResolvedValueOnce(on);
    render(<PersonalMemorySection />); fireEvent.click(await screen.findByRole('button',{name:'Reintentar'}));
    await screen.findByText(/0 de 5/);
  });
  it('only exposes known personal results, real history and counts; hides raw data and unavailable context', async () => {
    (service.getMemoryConversations as jest.Mock).mockResolvedValue([{id:'a',title:'Mi conversación',updatedAt:'2026-12-11'}]);
    const context = {profile:{coach_state:{qaf_experiences:{'exp-014_tennis_intelligence':{latest_result:{raw:'PRIVADO',mini_saper_interpretation:{schema:'mini_saper_result_receipt.v1',status:'interpreted',experience_id:'exp-014_tennis_intelligence',run_id:'run',result_sha256:'a'.repeat(64)}},latest_run_id:'run',latest_summary:'Resumen guardado de tenis.'},'exp-015_swimming_intelligence':{latest_result:{}},unknown:{latest_result:{secret:'PRIVADO'}}}}},business:{name:'EMPRESA_PRIVADA'},documents:{count:2,summary:[{extracted_text:'DOCUMENTO_PRIVADO'}]},wellbeing_experience_value_v1:{if_variable_payload:{answered_questions:16},experience_value_pack:[{experience_id:'exp-002_goal_coherence',updated_at:'2026-12-11'}]}};
    const {rerender}=render(<PersonalMemorySection context={context} />);
    open('Evidencias'); await screen.findByText('Mi conversación');
    expect(screen.getByText('Tenis')).toBeInTheDocument();
    expect(screen.getByText('Interpretación registrada')).toBeInTheDocument();
    expect(screen.queryByText('Resumen guardado de tenis.')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:/Tenis.*Interpretación registrada/}));
    expect(screen.getByText('Resumen guardado de tenis.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filtrar experiencias'),{target:{value:'Nutrición'}});
    expect(screen.queryByText('Tenis')).toBeNull();
    expect(screen.getByText('Coherencia Nutricional')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filtrar experiencias'),{target:{value:'all'}});
    expect(screen.getByText('Coherencia Nutricional')).toBeInTheDocument();
    expect(screen.queryByText('Natación')).toBeNull();
    expect(document.body.textContent).not.toMatch(/PRIVADO|exp-014/);
    rerender(<PersonalMemorySection context={context} contextForbidden />);
    expect(screen.queryByText('Tenis')).toBeNull();
    expect(screen.getByText('Información de experiencias no disponible.')).toBeInTheDocument();
  });
  it('does not treat missing history as empty on request failure', async () => {
    (service.getMemoryConversations as jest.Mock).mockRejectedValue(new Error('red'));
    render(<PersonalMemorySection />); open('Evidencias');
    await screen.findByText('No pudimos consultar el historial.');
    expect(screen.queryByText('No encontramos conversaciones en el historial consultado. Puedes iniciar una cuando quieras.')).toBeNull();
  });
});
describe('memory service', () => {
  it('preserves evidence metadata and ignores unknown predicates', () => {
    const p=parseMemory({enabled:true,state_version:4,feature_mode:'active',facts:[{fact_id:'a',predicate:'training_goal',value:'correr',source_type:'conversation_explicit',recorded_at:'2026-12-11',expires_at:'2027-06-09',supersedes:'old'},{fact_id:'b',predicate:'unknown',value:'x'}],observations:[{occurred_on:'2026-12-10',completed:true}]});
    expect(p.facts).toHaveLength(1);expect(p.version).toBe(4);expect(p.facts[0]).toMatchObject({sourceType:'conversation_explicit',recordedAt:'2026-12-11',expiresAt:'2027-06-09',corrected:true});expect(p.observationCount).toBe(1);
  });
  it('translates errors',()=>{expect(memoryErrorMessage({response:{status:409}})).toMatch(/cambió/);expect(memoryErrorMessage({response:{status:401}})).toMatch(/sesión/);});
  it('does not claim interpretation without matching receipt',()=>{expect(personalExperienceEvidence({profile:{coach_state:{qaf_experiences:{'exp-006_posture':{latest_result:{mini_saper_interpretation:{status:'interpreted',run_id:'old'}},latest_run_id:'new'}}}}})[0].interpreted).toBe(false);});
});

it('opens only one preference evidence at a time and keeps destructive actions hidden until requested', async () => {
  (service.getPersonalMemory as jest.Mock).mockResolvedValue({...withTime, facts:[...withTime.facts,{factId:'f2',predicate:'training_goal',label:'Meta',value:'Correr',sourceType:'user_explicit'}]});
  render(<PersonalMemorySection />);
  await screen.findByText('Correr');
  expect(screen.queryByRole('button',{name:/Olvidar horario/})).toBeNull();
  fireEvent.click(screen.getAllByRole('button',{name:'Ver evidencia'})[0]);
  expect(screen.getByText('Declarado en conversación')).toBeInTheDocument();
  open('Ver evidencia');
  expect(screen.queryByText('Declarado en conversación')).toBeNull();
  expect(screen.getByText('Declarado por ti')).toBeInTheDocument();
});
it('preserves calendar-only dates without shifting to the previous day', () => {
  const r=personalExperienceEvidence({wellbeing_experience_value_v1:{experience_value_pack:[{experience_id:'exp-002_goal_coherence',updated_at:'2026-12-11'}]}});
  expect(r[0].updated).toBe('2026-12-11');
});
