import {sectionMetaFor} from '../../components/layout/experience';
import {EDITORIAL,editorialPageTitle,PAGE_EDITORIAL} from '../content/editorial';
describe('Sistema editorial GoToGym',()=>{
 it('conserva el propósito y distingue estados sin inventar datos',()=>{
  expect(EDITORIAL.brand.promise).toBe('Cada uno crea su bienestar.');
  expect(new Set([EDITORIAL.state.empty,EDITORIAL.state.protected,EDITORIAL.state.unavailable,EDITORIAL.state.forbidden,EDITORIAL.state.unconfirmed]).size).toBe(5);
  expect(EDITORIAL.state.paidUnknown).toContain('No se realizará ningún cobro');
 });
 it('identifica todas las rutas con títulos claros sin exponer datos privados',()=>{
  for(const [route,title] of Object.entries(PAGE_EDITORIAL))expect(editorialPageTitle(route)).toBe(title+' | GoToGym');
  expect(editorialPageTitle('/business-active-breaks/')).toBe('Pausas activas | GoToGym');
  expect(editorialPageTitle('/desconocida')).toBe('GoToGym');
 });
});

it('diferencia el beneficio personal del empresarial sin cambiar la navegación',()=>{
 expect(sectionMetaFor('personal','dashboard').desc).toContain('cómo estás');
 expect(sectionMetaFor('business','dashboard').desc).toContain('tu equipo');
 expect(sectionMetaFor('business','business-wellbeing').desc).toContain('sin exponer datos individuales');
 expect(sectionMetaFor('personal','consents').desc).toContain('Tú decides');
 expect(sectionMetaFor('business','business-billing').title).toBe('Mi organización');
});
