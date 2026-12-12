import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const router=read('router/AppRouter.tsx');
const copy=read('src/content/editorial.ts');
const routes=[...router.matchAll(/path="([^"]+)"/g)].map(x=>x[1]).filter(x=>x!=='*');
const covered=[...copy.matchAll(/^  '([^']+)': /gm)].map(x=>x[1]);
const gaps=routes.filter(p=>!covered.includes(p));
if(gaps.length)throw Error('Rutas sin título editorial: '+gaps.join(', '));
const guard={
 'pages/Home.tsx':['Mision','disena','automaticos','Bienestar inteligente, diseñado con criterio humano.'],
 'pages/Login.tsx':['Credenciales inválidas o servicio no disponible.'],
 'components/sections/BusinessWellbeingSection.tsx':['No se mostrarán ceros ni estimaciones de respaldo'],
 'components/sections/WellbeingContextSection.tsx':['backend con JWT'],
 'components/sections/AppGoToGymCardsSection.tsx':['scores disponibles en el endpoint'],
 'components/sections/ActionsSection.tsx':['Run Sync'],
 'components/sections/ResultsPanel.tsx':['Último Payload'],
 'components/ui/DataStatePanel.tsx':['Acceso prohibido. Verifica tu sesión o token'],
};
for(const [p,terms] of Object.entries(guard)){const text=read(p);for(const term of terms)if(text.includes(term))throw Error(p+': texto heredado '+term);}
console.log('Editorial: '+routes.length+' rutas cubiertas; '+Object.keys(guard).length+' superficies con guardas de regresión.');
