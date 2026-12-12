import React from 'react';
import { fireEvent,render,screen,waitFor,within,act } from '@testing-library/react';
import { ConsentsSection } from '../../components/sections/ConsentsSection';
import * as api from '../services/consentsService';
import type { IntegrationConsent, ConsentWithHistory } from '../../types/types';
jest.mock('../services/consentsService',()=>({listConsents:jest.fn(),authorizeConsent:jest.fn(),rejectConsent:jest.fn(),revokeConsent:jest.fn(),getConsentHistory:jest.fn()}));
const base:IntegrationConsent={id:'a',userId:'private-id',integrationId:'app',integrationName:'Aplicación A',ownerCompany:'Empresa A',requestedScopes:['profile.read','wellbeing.read'],status:'authorized',requestedAt:'2026-10-01',authorizedAt:'2026-10-02',updatedAt:'2026-10-02'};
const pending:IntegrationConsent={...base,id:'b',integrationName:'Aplicación B',status:'pending'};
const withHistory=(c:IntegrationConsent):ConsentWithHistory=>({...c,history:[{id:'event',consentId:c.id,action:'consent.authorized',actorUserId:'PRIVATE_ACTOR',status:'authorized',createdAt:'2026-10-02'}]});
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name,exact:true}));
beforeEach(()=>{jest.resetAllMocks();(api.listConsents as jest.Mock).mockResolvedValue([]);});
it('shows useful empty state only after a successful list, not fake metrics or history',async()=>{
  render(<ConsentsSection/>);expect(await screen.findByText('Aún no tienes permisos registrados')).toBeInTheDocument();
  expect(screen.getByRole('link',{name:'Explorar conexiones'})).toHaveAttribute('href','/integrations');
  expect(screen.queryByText('Historial de decisiones')).toBeNull();
});
it('separates failure from an empty state and retries',async()=>{
  (api.listConsents as jest.Mock).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce([]);
  render(<ConsentsSection/>);expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos consultar');
  expect(screen.queryByText('Aún no tienes permisos registrados')).toBeNull();click('Reintentar');
  await screen.findByText('Aún no tienes permisos registrados');
});
it('filters real consents and confirms authorization before mutating',async()=>{
  (api.listConsents as jest.Mock).mockResolvedValue([base,pending]);
  (api.authorizeConsent as jest.Mock).mockResolvedValue(withHistory({...pending,status:'authorized'}));
  render(<ConsentsSection/>);await screen.findByText('Aplicación B');
  fireEvent.change(screen.getByLabelText('Mostrar permisos'),{target:{value:'pending'}});
  expect(screen.queryByText('Aplicación A')).toBeNull();click('Revisar y autorizar');
  expect(api.authorizeConsent).not.toHaveBeenCalled();click('Cancelar');expect(api.authorizeConsent).not.toHaveBeenCalled();
  click('Revisar y autorizar');click('Confirmar autorizar acceso');
  await screen.findByText('Permiso actualizado.');expect(api.authorizeConsent).toHaveBeenCalledWith('b');
});
it('revokes only after confirmation, displays the server history without internal actor IDs',async()=>{
  (api.listConsents as jest.Mock).mockResolvedValue([base]);
  (api.revokeConsent as jest.Mock).mockResolvedValue(withHistory({...base,status:'revoked',revokedAt:'2026-12-11'}));
  render(<ConsentsSection/>);await screen.findByText('Aplicación A');click('Retirar acceso');
  expect(api.revokeConsent).not.toHaveBeenCalled();expect(screen.getByText(/podría conservar información/)).toBeInTheDocument();
  click('Confirmar retirar acceso');await screen.findByText('Revocado');
  expect(api.revokeConsent).toHaveBeenCalledTimes(1);expect(screen.getByText('Historial de decisiones')).toBeInTheDocument();
  expect(document.body.textContent).not.toContain('PRIVATE_ACTOR');
});
it('does not present a failed mutation as success and requires refresh',async()=>{
  (api.listConsents as jest.Mock).mockResolvedValue([base]);(api.revokeConsent as jest.Mock).mockRejectedValue(new Error('network'));
  render(<ConsentsSection/>);await screen.findByText('Aplicación A');click('Retirar acceso');click('Confirmar retirar acceso');
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos confirmar el cambio');
  expect(screen.getByRole('button',{name:'Retirar acceso'})).toBeDisabled();expect(screen.queryByText('Permiso actualizado.')).toBeNull();
});
it('ignores late history replies when another card is selected',async()=>{
  let resolve!: (value:ConsentWithHistory)=>void;
  (api.listConsents as jest.Mock).mockResolvedValue([base,pending]);
  (api.getConsentHistory as jest.Mock).mockImplementationOnce(()=>new Promise(r=>{resolve=r;})).mockResolvedValueOnce({...pending,history:[]});
  render(<ConsentsSection/>);await screen.findByText('Aplicación B');
  const cards=screen.getAllByRole('article');fireEvent.click(within(cards[0]).getByRole('button',{name:'Ver historial'}));fireEvent.click(within(cards[1]).getByRole('button',{name:'Ver historial'}));
  await screen.findByText('No hay eventos de historial disponibles.');
  await act(async()=>{resolve(withHistory(base));});expect(screen.queryByText('Acceso autorizado')).toBeNull();
});
it('blocks authorizing a request with unrecognized permissions',async()=>{
  (api.listConsents as jest.Mock).mockResolvedValue([{...pending,requestedScopes:['unexpected.write']}]);
  render(<ConsentsSection/>);await screen.findByText('Aplicación B');expect(screen.getByRole('button',{name:'Revisar y autorizar'})).toBeDisabled();
  expect(screen.getByText('Permiso no reconocido: unexpected.write')).toBeInTheDocument();
});
