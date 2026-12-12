import {parseTeamCsv,draftErrors,blankDraft,teamStatus,roleLabel,normalizeTeamPhone,validTeamPhone,templateCsv,safeCsvCell,teamAction,previewTeamInvitation,previewTeamFile,sendTeamInvite} from '../services/teamDirectoryService';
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
