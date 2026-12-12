import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {BusinessMembersSection} from '../../components/sections/BusinessMembersSection';
import {parseTeamCsv,draftErrors,blankDraft,teamStatus,roleLabel,normalizeTeamPhone,validTeamPhone,templateCsv,safeCsvCell,initialImportSelection,commitTeamImport,MAX_TEAM_IMPORT_ROWS,teamEditPayload,teamAction,previewTeamInvitation,previewTeamFile,sendTeamInvite} from '../services/teamDirectoryService';
import {api} from '../services/api';
jest.mock('../services/api',()=>({api:{get:jest.fn(),post:jest.fn()}}));
it('parses quoted CSV and preserves contact fields',()=>{const rows=parseTeamCsv('name,email,job_title\n"Ana, María",ana@example.test,Ventas');expect(rows[0].name).toBe('Ana, María');expect(rows[0].role).toBe('business_viewer');expect(draftErrors(rows,['business_viewer'])).toEqual(['']);});
it('rejects bad headers and unclosed quotes',()=>{expect(()=>parseTeamCsv('nombre,correo\nA,a@b.co')).toThrow();expect(()=>parseTeamCsv('name,email\n"A,a@b.co')).toThrow();});
it('flags duplicate rows and disallowed roles',()=>{const row={...blankDraft(),name:'Ana',email:'ana@example.test'};expect(draftErrors([row,{...row,email:'ANA@example.test'}],['business_viewer'])[1]).toBe('Correo duplicado');expect(draftErrors([{...row,role:'business_owner'}],['business_viewer'])[0]).toBe('Rol no permitido');});
it('does not confuse saved and active memberships',()=>{expect(teamStatus('saved')).toBe('Guardado');expect(teamStatus('pending_activation')).toBe('Por activar');expect(roleLabel('business_viewer')).toBe('Colaborador');});

it('includes explicit organization and rejects a mismatched mutation receipt',async()=>{(api.post as jest.Mock).mockResolvedValueOnce({data:{success:true,organization_id:2}});await expect(teamAction(1,{action:'add'})).rejects.toThrow();expect(api.post).toHaveBeenCalledWith('/api/business/team/directory/action/',{action:'add',org:1});});
it('previews invitation without confirming acceptance',async()=>{(api.post as jest.Mock).mockResolvedValueOnce({data:{success:true,organization_name:'QA',role:'business_viewer'}});expect(await previewTeamInvitation('test')).toEqual({name:'QA',role:'business_viewer'});expect(api.post).toHaveBeenCalledWith('/api/business/team/directory/accept/',{token:'test',preview:true});});

it('normalizes Colombian and international numbers without changing account identity',()=>{expect(normalizeTeamPhone('300 123 4567')).toBe('+573001234567');expect(normalizeTeamPhone('0055 11 99999-9999')).toBe('+5511999999999');expect(validTeamPhone('123')).toBe(false);});
it('provides Spanish import headings and neutralizes spreadsheet formula injection in review exports',()=>{expect(templateCsv()).toContain('Teléfono');expect(safeCsvCell('=1+1')).toBe('"\'=1+1"');});

it('previews a contact file for the explicit organization and rejects a foreign receipt',async()=>{
 const file=new File(['Nombre,Correo\nAna,ana@example.test'],'team.csv',{type:'text/csv'});
 (api.post as jest.Mock).mockResolvedValueOnce({data:{success:true,organization_id:2,rows:[],counts:{}}});
 await expect(previewTeamFile(1,file)).rejects.toThrow();
 const call=(api.post as jest.Mock).mock.calls.slice(-1)[0];
 expect(call[0]).toBe('/api/business/team/directory/import/');expect(call[1].get('org')).toBe('1');expect(call[1].get('file').name).toBe('team.csv');
});
it('passes a confirmed revision to the invitation endpoint without claiming delivery',async()=>{
 (api.post as jest.Mock).mockResolvedValueOnce({data:{success:true,organization_id:1,delivery:'unknown'}});
 const row={id:'e:1',revision:3,updated_at:'2026-12-11',status:'invited'} as Parameters<typeof sendTeamInvite>[1];
 await expect(sendTeamInvite(1,row)).resolves.toBe('unknown');
 expect(api.post).toHaveBeenCalledWith('/api/business/team/directory/send/',{org:1,id:'e:1',revision:3,updated_at:'2026-12-11',confirmed:true,resend:true});
});

it('edits only the invitation email of an unlinked entry and never posts linked identity',()=>{
 const draft={...blankDraft(),name:'Ana',email:'new@example.test',contact_email:'work@example.test'};
 const row={id:'m:1',membership_id:1,revision:2,updated_at:'2026-12-11'} as Parameters<typeof teamEditPayload>[0];
 expect(teamEditPayload(row,draft)).not.toHaveProperty('email');
 expect(teamEditPayload(row,draft)).toMatchObject({contact_email:'work@example.test',revision:2});
 expect(teamEditPayload({...row,id:'e:2',membership_id:null},draft)).toMatchObject({email:'new@example.test',id:'e:2'});
});
it('rejects a successful receipt that silently ignores an edited invitation email',async()=>{
 const payload={action:'edit',id:'e:1',revision:2,email:'new@example.test'};
 (api.post as jest.Mock).mockResolvedValueOnce({data:{success:true,organization_id:1,row:{id:'e:1',revision:3,email:'old@example.test'}}});
 await expect(teamAction(1,payload)).rejects.toThrow('El servidor no confirmó');
 (api.post as jest.Mock).mockResolvedValueOnce({data:{success:true,organization_id:1,row:{id:'e:1',revision:3,email:'new@example.test'}}});
 await expect(teamAction(1,payload)).resolves.toMatchObject({success:true});
});

const uiRow={id:'m:1',membership_id:1,name:'Ana QA',email:'identity@example.test',contact_email:'',phone:'',job_title:'Ventas',department:'',role:'business_viewer',status:'pending_activation',revision:0,updated_at:'2026-12-11',can_manage:true,invitation_status:''};
const uiDirectory=(row:typeof uiRow)=>({data:{success:true,organization_id:1,organization_name:'QA',role:'business_owner',allowed_roles:['business_viewer'],contact_authorized:true,counts:{total:1,active:0,saved:0,pending:1,inactive:0},rows:[row],page:1,page_size:25,total:1}});
it('allows editing the linked member contact and retains the draft on a server conflict',async()=>{
 (api.get as jest.Mock).mockResolvedValue(uiDirectory(uiRow));
 (api.post as jest.Mock).mockRejectedValueOnce({response:{status:409,data:{error:'El registro cambió.'}}});
 render(<BusinessMembersSection/>);
 fireEvent.click(await screen.findByRole('button',{name:'Editar Ana QA'}));
 expect((screen.getByLabelText(/Correo de inicio de sesión/) as HTMLInputElement).readOnly).toBe(true);
 const contact=screen.getByLabelText(/Correo laboral \/ de contacto/) as HTMLInputElement;
 fireEvent.change(contact,{target:{value:'work@example.test'}});
 fireEvent.click(screen.getByRole('button',{name:'Guardar cambios'}));
 await screen.findByText('El registro cambió.');
 expect(contact.value).toBe('work@example.test');
 expect(screen.getByRole('button',{name:'Guardar cambios'})).toBeTruthy();
 const sent=(api.post as jest.Mock).mock.calls.slice(-1)[0][1];
 expect(sent).toMatchObject({id:'m:1',contact_email:'work@example.test'});
 expect(sent).not.toHaveProperty('email');
});
it('lets an unlinked collaborator correct the invitation email and confirms persistence',async()=>{
 const row={...uiRow,id:'e:1',membership_id:null,status:'saved',email:'old@example.test'} as unknown as typeof uiRow;
 (api.get as jest.Mock).mockResolvedValue(uiDirectory(row));
 (api.post as jest.Mock).mockResolvedValueOnce({data:{success:true,organization_id:1,row:{...row,email:'new@example.test',revision:1}}});
 render(<BusinessMembersSection/>);
 fireEvent.click(await screen.findByRole('button',{name:'Editar Ana QA'}));
 const email=screen.getByLabelText(/Correo de invitación/) as HTMLInputElement;
 expect(email.readOnly).toBe(false);
 fireEvent.change(email,{target:{value:'new@example.test'}});
 fireEvent.click(screen.getByRole('button',{name:'Guardar cambios'}));
 await screen.findByText('Cambio guardado en GoToGym.');
 await waitFor(()=>expect(screen.queryByRole('button',{name:'Guardar cambios'})).toBeNull());
 expect((api.post as jest.Mock).mock.calls.slice(-1)[0][1]).toMatchObject({id:'e:1',email:'new@example.test'});
});

it('supports 10000 selected rows without silently approving OCR candidates',()=>{
 const member={...blankDraft(),name:'Ana',email:'ana@example.test'};
 const rows=Array.from({length:MAX_TEAM_IMPORT_ROWS},(_,i)=>({line:i+1,status:'valid' as const,member,errors:[],warnings:[],...(i===0?{review_required:true}: {})}));
 expect(initialImportSelection(rows)).toHaveLength(9999);
 expect(initialImportSelection(rows)).not.toContain(1);
});
it('commits an approved 10000-contact batch as a multipart file and checks the receipt',async()=>{
 const rows=Array.from({length:MAX_TEAM_IMPORT_ROWS},(_,i)=>({...blankDraft(),name:'Persona '+i,email:'mass'+i+'@example.test'}));
 (api.post as jest.Mock).mockResolvedValueOnce({data:{success:true,organization_id:1,created:rows.length,ids:rows.map((_,i)=>i+1)}});
 await expect(commitTeamImport(1,rows)).resolves.toMatchObject({created:10000});
 const [url,form]=(api.post as jest.Mock).mock.calls.slice(-1)[0];
 expect(url).toBe('/api/business/team/directory/action/');expect(form.get('action')).toBe('import');expect(form.get('org')).toBe('1');expect(form.get('members_file').name).toBe('members.json');
 (api.post as jest.Mock).mockResolvedValueOnce({data:{success:true,organization_id:1,created:1,ids:[1]}});
 await expect(commitTeamImport(1,rows)).rejects.toThrow();
});
