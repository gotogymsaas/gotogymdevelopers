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

// Protect the actual brand direction without rewriting security or technical literals.
const brandChecks={
 'pages/Home.tsx':['cuidar de ti no siempre es sencillo'],
 'components/coach/CoachPanel.tsx':['Cada equipo tiene su propio ritmo','Hay días con más energía y otros con menos'],
 'components/sections/PersonalMemorySection.tsx':['Tu historia es tuya'],
 'components/sections/BusinessWellbeingSection.tsx':['Cuidar de un equipo empieza por comprenderlo'],
 'components/sections/DashboardWelcomeSection.tsx':['Pequeños pasos, a tu ritmo.'],
};
for(const [p,terms] of Object.entries(brandChecks)){const text=read(p);for(const term of terms)if(!text.includes(term))throw Error(p+': revisar coherencia de marca '+term);}
console.log('Tono de marca Cuidador–Mago: '+Object.keys(brandChecks).length+' guardas narrativas.');
