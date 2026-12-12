import React from 'react';
import {render,screen,fireEvent,within,waitFor} from '@testing-library/react';
import {SmartwatchSection} from '../../components/sections/SmartwatchSection';
import {IntegrationsMarketplaceSection} from '../../components/sections/IntegrationsMarketplaceSection';
import {parseDevices,toIntegrations,disconnectDevice,syncDevice} from '../services/devicesService';
import {api} from '../services/api';
jest.mock('../services/api',()=>({api:{post:jest.fn(),get:jest.fn()},getApiBaseUrl:()=> 'https://api.example'}));
const connections=[{provider:'google_health',status:'connected',lastSyncAt:'2026-11-30T12:00:00Z'}];
const integrations=toIntegrations(parseDevices({providers:[{provider:'google_health',label:'Google Health',enabled:true},{provider:'garmin',label:'Garmin',enabled:false,disabled_reason:'Próximamente'},{provider:'whoop',label:'WHOOP',enabled:true}],connected:[{provider:'google_health',status:'connected',last_sync_at:'2026-11-30T12:00:00Z'}]}));
const props={integrations,selectedSource:null,uiState:'initial',onSelect:jest.fn(),onConnect:jest.fn(),experience:'personal' as const};
it('shows premium separately from a real connection and provides a plan link',()=>{
 render(<SmartwatchSection metrics={[]} connections={connections} connectedProvider="google_health" error="Requiere Premium para sincronizar" errorKind="premium"/>);
 expect(screen.getByText('Google Health')).toBeInTheDocument();expect(screen.getByText('Sincronización con Premium')).toBeInTheDocument();
 expect(screen.getByRole('link',{name:'Ver planes GoToGym'})).toHaveAttribute('href','https://app.gotogym.store/pages/plans/Planes.html');
 expect(screen.queryByText('Aún no tienes dispositivos conectados')).toBeNull();
});
it('distinguishes a connected source without readings from no connection',()=>{
 render(<SmartwatchSection metrics={[]} connections={connections} connectedProvider="google_health"/>);
 expect(screen.getByText('Aún no recibimos indicadores')).toBeInTheDocument();
});
it('selects the actual source without mixing readings',()=>{
 const retry=jest.fn();render(<SmartwatchSection metrics={[]} connections={[...connections,{provider:'whoop',status:'connected',lastSyncAt:null}]} connectedProvider="google_health" onRetry={retry}/>);
 fireEvent.change(screen.getByRole('combobox'),{target:{value:'whoop'}});expect(retry).toHaveBeenCalledWith('whoop');
});
it('shows enabled and disabled providers separately, without fake buttons',()=>{
 render(<IntegrationsMarketplaceSection {...props}/>);
 const garmin=screen.getByText('Garmin').closest('article')!;expect(within(garmin).getByText('No habilitada')).toBeInTheDocument();expect(within(garmin).queryByRole('button',{name:'Conectar'})).toBeNull();
 expect(screen.getByText('Disponibles para conectar')).toBeInTheDocument();
});
it('separates sync, reconnect and confirmed disconnect',async()=>{
 const manage=jest.fn().mockResolvedValue(true);render(<IntegrationsMarketplaceSection {...props} onManage={manage}/>);
 fireEvent.click(screen.getByRole('button',{name:'Sincronizar'}));await waitFor(()=>expect(manage).toHaveBeenCalledWith('google_health','sync'));
 fireEvent.click(screen.getByRole('button',{name:'Volver a conectar'}));await waitFor(()=>expect(manage).toHaveBeenCalledWith('google_health','connect'));
 fireEvent.click(screen.getByRole('button',{name:'Desconectar'}));expect(manage).not.toHaveBeenCalledWith('google_health','disconnect');
 fireEvent.click(screen.getByRole('button',{name:'Confirmar desconexión'}));await waitFor(()=>expect(manage).toHaveBeenCalledWith('google_health','disconnect'));
});
it('does not claim empty state during a list error',()=>{
 render(<IntegrationsMarketplaceSection {...props} integrations={[]} devicesError="fallo"/>);expect(screen.getByRole('alert')).toHaveTextContent('No pudimos consultar');expect(screen.queryByText('No hay fuentes en esta categoría.')).toBeNull();
});
it('uses authenticated disconnect endpoint and verifies status',async()=>{
 (api.post as jest.Mock).mockResolvedValueOnce({data:{provider:'google_health',status:'disconnected'}});
 await disconnectDevice('google_health');expect(api.post).toHaveBeenCalledWith('/api/devices/google_health/disconnect/');
 (api.post as jest.Mock).mockResolvedValueOnce({data:{provider:'google_health',status:'connected'}});await expect(disconnectDevice('google_health')).rejects.toThrow('No pudimos confirmar');
});
it('rejects false success from provider and preserves payment status',async()=>{
 (api.post as jest.Mock).mockResolvedValueOnce({data:{ok:false,metrics:{steps:10}}});await expect(syncDevice('google_health')).rejects.toThrow('no completó');
 (api.post as jest.Mock).mockRejectedValueOnce({response:{status:402,data:{error:'Requiere Premium para sincronizar'}}});await expect(syncDevice('google_health')).rejects.toMatchObject({status:402});
});
