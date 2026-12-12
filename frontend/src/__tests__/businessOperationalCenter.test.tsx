import React from 'react';
import {MemoryRouter} from 'react-router-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {BusinessMarketplace,BusinessProgramSection,DeviceAdoptionPanel,DeviceSharingSection,BusinessAccessSection} from '../../components/sections/BusinessOperationalCenter';
import {api} from '../services/api';
import {listApplicationAccess,disableApplication} from '../services/applicationsService';
import {listConsents} from '../services/consentsService';
jest.mock('../services/api',()=>({api:{get:jest.fn(),post:jest.fn()}}));
jest.mock('../services/applicationsService',()=>({listApplicationAccess:jest.fn(),disableApplication:jest.fn()}));
jest.mock('../services/consentsService',()=>({listConsents:jest.fn()}));
const wrap=(el:React.ReactElement)=>render(<MemoryRouter>{el}</MemoryRouter>);
beforeEach(()=>{jest.resetAllMocks();});
it('empresa no puede conectar relojes; distingue autorización de operación y pago',async()=>{
 (listApplicationAccess as jest.Mock).mockResolvedValue([]);(listConsents as jest.Mock).mockResolvedValue([{id:'c',status:'authorized',integrationName:'MCP QA'}]);
 wrap(<BusinessMarketplace/>);await screen.findByText(/MCP QA · autorización registrada/);
 expect(screen.queryByRole('button',{name:/conectar|reconectar/i})).toBeNull();
 expect(screen.getByText(/No se realizará ningún cobro/)).toBeInTheDocument();
 expect(api.get).not.toHaveBeenCalled();
});
it('pausas respeta valores protegidos y cambia entre periodos sin inventar',async()=>{
 (api.get as jest.Mock).mockResolvedValue({data:{success:true,contract:'business_program_breaks_v1',workspace:{organization_id:1},kpis:{month_done_total:10,completed_pauses_7d_total:null},coverage:{},policy:{minimum_cohort_size:5},calendar:[],routines:[]}});
 wrap(<BusinessProgramSection kind="breaks"/>);
 await screen.findByText('10');fireEvent.click(screen.getByRole('button',{name:'Últimos 7 días'}));
 expect(screen.getAllByText('No disponible').length).toBeGreaterThan(0);
 expect(api.get).toHaveBeenCalledWith('/api/business/program/active-breaks/');
});
it('adopción no muestra ceros inventados',async()=>{
 (api.get as jest.Mock).mockResolvedValue({data:{success:true,contract:'business_device_adoption_v1',workspace:{organization_id:1},connections:null}});
 wrap(<DeviceAdoptionPanel/>);await screen.findByText('Conexiones registradas');expect(screen.getAllByText('No disponible').length).toBe(5);
});
it('solo la persona puede autorizar compartir estadística de conexiones',async()=>{
 (api.get as jest.Mock).mockResolvedValue({data:{success:true,memberships:[{organization_id:1,organization_name:'QA',enabled:false}]}});
 (api.post as jest.Mock).mockResolvedValue({data:{success:true,memberships:[{organization_id:1,enabled:true}]}});
 wrap(<DeviceSharingSection/>);fireEvent.click(await screen.findByRole('checkbox',{name:'QA'}));
 await waitFor(()=>expect(api.post).toHaveBeenCalledWith('/api/business/program/device-sharing/',{org:1,enabled:true}));
});
it('retira el acceso del cliente y vuelve a consultar el estado',async()=>{
 const row={id:'a',name:'QA API',status:'active',authorizedScopes:['organization.read'],authorized:1,pending:0,revoked:0,rejected:0};
 (listApplicationAccess as jest.Mock).mockResolvedValueOnce([row]).mockResolvedValueOnce([{...row,status:'disabled'}]);
 (disableApplication as jest.Mock).mockResolvedValue({id:'a',status:'disabled'});
 const confirm=jest.spyOn(window,'confirm').mockReturnValue(true);
 wrap(<BusinessAccessSection/>);fireEvent.click(await screen.findByRole('button',{name:'Retirar acceso del cliente'}));
 await screen.findByText(/Deshabilitado · 1 autorizaciones/);expect(disableApplication).toHaveBeenCalledWith('a');confirm.mockRestore();
});
